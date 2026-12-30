import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  CallRoomRole,
  ensureCallRoomAccessInFirestore,
  isFirestoreAvailable,
  leaveCallParticipantInFirestore,
  sendCallSignalInFirestore,
  subscribeCallParticipantsFromFirestore,
  subscribeIncomingCallSignalsFromFirestore,
  upsertCallParticipantInFirestore,
} from '../lib/firestoreStore';

export interface RtcSignalEvent {
  type: 'rtc:peers' | 'rtc:peer_joined' | 'rtc:peer_left' | 'rtc:offer' | 'rtc:answer' | 'rtc:ice' | 'rtc:error';
  roomId?: string;
  peers?: Array<{ userId: string; displayName: string; role: string }>;
  peer?: { userId: string; displayName: string; role: string };
  userId?: string;
  fromUserId?: string;
  fromName?: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  message?: string;
}

interface RemotePeerStream {
  userId: string;
  displayName: string;
  stream: MediaStream | null;
  micEnabled?: boolean;
  camEnabled?: boolean;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export function CourseLiveCallRoom({
  courseId,
  courseTitle,
  mode,
  myUserId,
  myDisplayName,
  myRole = 'student',
  isTrainerOrAdmin = false,
  enrollmentId,
  sendWs,
  subscribeRtc,
  onClose,
  onNotify,
}: {
  courseId: string;
  courseTitle: string;
  mode: 'voz' | 'video' | 'conferencia';
  myUserId: string;
  myDisplayName: string;
  myRole?: CallRoomRole;
  isTrainerOrAdmin?: boolean;
  enrollmentId?: string;
  sendWs: (payload: any) => void;
  subscribeRtc: (listener: (ev: RtcSignalEvent) => void) => () => void;
  onClose: () => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}) {
  const effectiveUserId = auth?.currentUser?.uid || myUserId;
  const useFirestoreSignaling = isFirestoreAvailable() && Boolean(auth?.currentUser?.uid);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const peerConnsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const joinedAtRef = useRef<string>(new Date().toISOString());
  const cleanedUpRef = useRef<boolean>(false);

  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(mode !== 'voz');
  const [sharingScreen, setSharingScreen] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [remotePeers, setRemotePeers] = useState<RemotePeerStream[]>([]);

  const micEnabledRef = useRef(true);
  const camEnabledRef = useRef(mode !== 'voz');
  const sharingScreenRef = useRef(false);

  const sendSignal = (
    targetUserId: string,
    type: 'offer' | 'answer' | 'ice',
    data: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }
  ) => {
    if (useFirestoreSignaling) {
      sendCallSignalInFirestore({
        courseId,
        toUserId: targetUserId,
        fromName: myDisplayName || 'Participante',
        type,
        sdp: data.sdp,
        candidate: data.candidate,
      }).catch(() => {});
      return;
    }
    sendWs({
      type: `rtc:${type}`,
      targetUserId,
      ...(data.sdp ? { sdp: data.sdp } : {}),
      ...(data.candidate ? { candidate: data.candidate } : {}),
    });
  };

  const syncMyParticipantState = () => {
    if (!useFirestoreSignaling) return;
    upsertCallParticipantInFirestore({
      courseId,
      displayName: myDisplayName || 'Participante',
      role: myRole,
      mode,
      micEnabled: micEnabledRef.current,
      camEnabled: camEnabledRef.current,
      sharingScreen: sharingScreenRef.current,
      joinedAt: joinedAtRef.current,
    }).catch(() => {});
  };

  const cleanupRoom = () => {
    if (cleanedUpRef.current) return;
    cleanedUpRef.current = true;
    if (useFirestoreSignaling) {
      leaveCallParticipantInFirestore(courseId).catch(() => {});
    } else {
      sendWs({ type: 'rtc:leave', courseId });
    }
    for (const pc of peerConnsRef.current.values()) {
      try {
        pc.close();
      } catch {}
    }
    peerConnsRef.current.clear();
    pendingIceRef.current.clear();
    if (screenTrackRef.current) {
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
  };

  const upsertRemotePeer = (
    userId: string,
    displayName: string,
    stream: MediaStream | null,
    meta?: { micEnabled?: boolean; camEnabled?: boolean }
  ) => {
    setRemotePeers((prev) => {
      const idx = prev.findIndex((p) => p.userId === userId);
      if (idx === -1) {
        return [
          ...prev,
          {
            userId,
            displayName,
            stream,
            micEnabled: meta?.micEnabled,
            camEnabled: meta?.camEnabled,
          },
        ];
      }
      const next = [...prev];
      next[idx] = {
        userId,
        displayName: displayName || next[idx].displayName,
        stream: stream ?? next[idx].stream,
        micEnabled: meta?.micEnabled ?? next[idx].micEnabled,
        camEnabled: meta?.camEnabled ?? next[idx].camEnabled,
      };
      return next;
    });
  };

  const flushPendingIce = async (peerId: string, pc: RTCPeerConnection) => {
    const queue = pendingIceRef.current.get(peerId);
    if (!queue || queue.length === 0) return;
    pendingIceRef.current.delete(peerId);
    for (const cand of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {}
    }
  };

  const createPeerConnection = (targetUserId: string, targetName: string) => {
    const existing = peerConnsRef.current.get(targetUserId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    peerConnsRef.current.set(targetUserId, pc);

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }
    if (screenTrackRef.current && localStreamRef.current) {
      const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (videoSender) {
        videoSender.replaceTrack(screenTrackRef.current).catch(() => {});
      } else {
        pc.addTrack(screenTrackRef.current, localStreamRef.current);
      }
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        sendSignal(targetUserId, 'ice', { candidate: e.candidate.toJSON() });
      }
    };

    pc.ontrack = (e) => {
      const stream = e.streams[0] || new MediaStream([e.track]);
      upsertRemotePeer(targetUserId, targetName, stream);
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        peerConnsRef.current.delete(targetUserId);
      }
    };

    return pc;
  };

  const initiateOfferToPeer = async (targetUserId: string, targetName: string) => {
    const pc = createPeerConnection(targetUserId, targetName);
    if (pc.signalingState !== 'stable') return;
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendSignal(targetUserId, 'offer', { sdp: offer });
    } catch {}
  };

  const handleOffer = async (
    fromUserId: string,
    fromName: string,
    sdp: RTCSessionDescriptionInit
  ) => {
    const pc = createPeerConnection(fromUserId, fromName);
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      await flushPendingIce(fromUserId, pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sendSignal(fromUserId, 'answer', { sdp: answer });
    } catch {}
  };

  const handleAnswer = async (fromUserId: string, sdp: RTCSessionDescriptionInit) => {
    const pc = peerConnsRef.current.get(fromUserId);
    if (!pc) return;
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      await flushPendingIce(fromUserId, pc);
    } catch {}
  };

  const handleIce = async (fromUserId: string, candidate: RTCIceCandidateInit) => {
    const pc = peerConnsRef.current.get(fromUserId);
    if (!pc || !pc.remoteDescription) {
      const list = pendingIceRef.current.get(fromUserId) || [];
      list.push(candidate);
      pendingIceRef.current.set(fromUserId, list.slice(-60));
      return;
    }
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {}
  };

  useEffect(() => {
    let cancelled = false;
    cleanedUpRef.current = false;
    joinedAtRef.current = new Date().toISOString();

    let unsubWs = () => {};
    let unsubParticipants = () => {};
    let unsubSignals = () => {};
    let heartbeatTimer: number | null = null;

    const handleBeforeUnload = () => {
      if (useFirestoreSignaling) {
        leaveCallParticipantInFirestore(courseId).catch(() => {});
      } else {
        sendWs({ type: 'rtc:leave', courseId });
      }
    };
    window.addEventListener('pagehide', handleBeforeUnload);
    window.addEventListener('beforeunload', handleBeforeUnload);

    const startRoom = async () => {
      // 1) Request local media first (non-blocking listen-only fallback on denial)
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: mode !== 'voz',
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch (err: any) {
        if (!cancelled) {
          setMediaError(
            err?.message ||
              'Não foi possível aceder à câmara ou microfone. A entrar em modo de escuta.'
          );
        }
      }

      if (cancelled) return;

      // 2) Connect signaling transport
      if (useFirestoreSignaling) {
        const access = await ensureCallRoomAccessInFirestore({
          courseId,
          isTrainerOrAdmin,
          enrollmentId,
        });
        if (!access.ok) {
          if (!cancelled) {
            setMediaError(
              access.error || 'Acesso à sala exclusivo para alunos aprovados, formadores e admins.'
            );
          }
          return;
        }
        if (cancelled) return;

        await upsertCallParticipantInFirestore({
          courseId,
          displayName: myDisplayName || 'Participante',
          role: myRole,
          mode,
          micEnabled: micEnabledRef.current,
          camEnabled: camEnabledRef.current,
          sharingScreen: sharingScreenRef.current,
          joinedAt: joinedAtRef.current,
        });

        heartbeatTimer = window.setInterval(() => {
          syncMyParticipantState();
        }, 15_000);

        unsubSignals = subscribeIncomingCallSignalsFromFirestore(
          courseId,
          (sig) => {
            if (cancelled || !sig.fromUserId || sig.fromUserId === effectiveUserId) return;
            if (sig.type === 'offer' && sig.sdp) {
              void handleOffer(sig.fromUserId, sig.fromName, sig.sdp).catch(() => {});
            } else if (sig.type === 'answer' && sig.sdp) {
              void handleAnswer(sig.fromUserId, sig.sdp).catch(() => {});
            } else if (sig.type === 'ice' && sig.candidate) {
              void handleIce(sig.fromUserId, sig.candidate).catch(() => {});
            }
          },
          () => {
            if (!cancelled) {
              setMediaError(
                'Sem permissão para ler sinalização desta sala. Confirme as regras do Firestore.'
              );
            }
          }
        );

        unsubParticipants = subscribeCallParticipantsFromFirestore(
          courseId,
          (participants) => {
            if (cancelled) return;
            const others = participants.filter((p) => p.userId !== effectiveUserId);
            const activeIds = new Set(others.map((p) => p.userId));

            // Remove peers who left
            for (const [peerId, pc] of peerConnsRef.current.entries()) {
              if (!activeIds.has(peerId)) {
                try {
                  pc.close();
                } catch {}
                peerConnsRef.current.delete(peerId);
                pendingIceRef.current.delete(peerId);
              }
            }
            setRemotePeers((prev) => prev.filter((p) => activeIds.has(p.userId)));

            // Register active peers & deterministically initiate WebRTC offer (prevents glare)
            for (const p of others) {
              upsertRemotePeer(p.userId, p.displayName, null, {
                micEnabled: p.micEnabled,
                camEnabled: p.camEnabled,
              });
              const shouldOffer = effectiveUserId > p.userId;
              if (shouldOffer && !peerConnsRef.current.has(p.userId)) {
                void initiateOfferToPeer(p.userId, p.displayName).catch(() => {});
              }
            }
          },
          () => {
            if (!cancelled) {
              setMediaError(
                'Acesso à sala recusado pelas regras de segurança do Firestore.'
              );
            }
          }
        );
      } else {
        // Fallback: Express WebSocket signaling
        unsubWs = subscribeRtc(async (ev) => {
          if (ev.type === 'rtc:error') {
            setMediaError(ev.message || 'Sem permissão para entrar nesta sala.');
            return;
          }
          if (ev.type === 'rtc:peers' && Array.isArray(ev.peers)) {
            for (const p of ev.peers) {
              if (p.userId === effectiveUserId) continue;
              upsertRemotePeer(p.userId, p.displayName, null);
            }
            return;
          }
          if (ev.type === 'rtc:peer_joined' && ev.peer && ev.peer.userId !== effectiveUserId) {
            upsertRemotePeer(ev.peer.userId, ev.peer.displayName, null);
            initiateOfferToPeer(ev.peer.userId, ev.peer.displayName).catch(() => {});
            return;
          }
          if (ev.type === 'rtc:offer' && ev.fromUserId && ev.sdp) {
            await handleOffer(ev.fromUserId, ev.fromName || 'Participante', ev.sdp);
            return;
          }
          if (ev.type === 'rtc:answer' && ev.fromUserId && ev.sdp) {
            await handleAnswer(ev.fromUserId, ev.sdp);
            return;
          }
          if (ev.type === 'rtc:ice' && ev.fromUserId && ev.candidate) {
            await handleIce(ev.fromUserId, ev.candidate);
            return;
          }
          if (ev.type === 'rtc:peer_left' && ev.userId) {
            const pc = peerConnsRef.current.get(ev.userId);
            if (pc) {
              pc.close();
              peerConnsRef.current.delete(ev.userId);
            }
            pendingIceRef.current.delete(ev.userId);
            setRemotePeers((prev) => prev.filter((p) => p.userId !== ev.userId));
          }
        });
        sendWs({ type: 'rtc:join', courseId, mode });
      }
    };

    startRoom().catch((err) => {
      if (!cancelled) {
        setMediaError(
          err?.message || 'Não foi possível ligar à sala em direto neste momento.'
        );
      }
    });

    return () => {
      cancelled = true;
      window.removeEventListener('pagehide', handleBeforeUnload);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (heartbeatTimer !== null) {
        window.clearInterval(heartbeatTimer);
      }
      unsubWs();
      unsubParticipants();
      unsubSignals();
      cleanupRoom();
    };
  }, [courseId, mode, enrollmentId, isTrainerOrAdmin]);

  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      micEnabledRef.current = track.enabled;
      setMicEnabled(track.enabled);
      syncMyParticipantState();
    }
  };

  const toggleCam = async () => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      camEnabledRef.current = track.enabled;
      setCamEnabled(track.enabled);
      syncMyParticipantState();
    } else if (!camEnabled) {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const newVideoTrack = camStream.getVideoTracks()[0];
        if (newVideoTrack) {
          if (!localStreamRef.current) {
            localStreamRef.current = new MediaStream();
          }
          localStreamRef.current.addTrack(newVideoTrack);
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
          }
          for (const [peerId, pc] of peerConnsRef.current.entries()) {
            const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
            if (sender) {
              sender.replaceTrack(newVideoTrack).catch(() => {});
            } else {
              pc.addTrack(newVideoTrack, localStreamRef.current);
              const target = remotePeers.find((p) => p.userId === peerId);
              initiateOfferToPeer(peerId, target?.displayName || 'Participante');
            }
          }
          camEnabledRef.current = true;
          setCamEnabled(true);
          syncMyParticipantState();
        }
      } catch {
        onNotify('Permissão de câmara recusada.', 'error');
      }
    }
  };

  const toggleScreenShare = async () => {
    if (sharingScreen) {
      if (screenTrackRef.current) {
        screenTrackRef.current.stop();
        screenTrackRef.current = null;
      }
      const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
      for (const pc of peerConnsRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender && camTrack) {
          sender.replaceTrack(camTrack).catch(() => {});
        }
      }
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      sharingScreenRef.current = false;
      setSharingScreen(false);
      syncMyParticipantState();
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;
      screenTrackRef.current = screenTrack;
      screenTrack.onended = () => {
        sharingScreenRef.current = false;
        setSharingScreen(false);
        syncMyParticipantState();
      };
      for (const [peerId, pc] of peerConnsRef.current.entries()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          sender.replaceTrack(screenTrack).catch(() => {});
        } else {
          if (!localStreamRef.current) {
            localStreamRef.current = new MediaStream();
          }
          pc.addTrack(screenTrack, localStreamRef.current);
          const target = remotePeers.find((p) => p.userId === peerId);
          initiateOfferToPeer(peerId, target?.displayName || 'Participante');
        }
      }
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = displayStream;
      }
      sharingScreenRef.current = true;
      setSharingScreen(true);
      syncMyParticipantState();
    } catch {
      onNotify('Partilha de ecrã cancelada ou indisponível.', 'info');
    }
  };

  const modeLabel =
    mode === 'voz'
      ? 'Chamada de Voz'
      : mode === 'conferencia'
        ? 'Videoconferência'
        : 'Chamada de Vídeo';

  return (
    <div className="fixed inset-0 z-[90] bg-[#07090e]/95 backdrop-blur-md flex flex-col">
      <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10 bg-[#0d111a]">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-emerald-400">{modeLabel}</div>
          <h3 className="text-sm sm:text-base font-bold text-white truncate">{courseTitle}</h3>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs text-slate-300 flex items-center gap-1.5 font-mono tabular-nums">
            <Users className="w-4 h-4 text-emerald-400" />
            {remotePeers.length + 1}
          </span>
          <button
            type="button"
            onClick={() => {
              cleanupRoom();
              onClose();
            }}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {mediaError && (
        <div className="mx-5 mt-3 p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200">
          {mediaError}
        </div>
      )}

      <div className="flex-1 p-4 sm:p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-center">
        {/* Local tile */}
        <div className="relative rounded-2xl overflow-hidden bg-[#121622] border border-emerald-500/40 aspect-video flex items-center justify-center">
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className={`w-full h-full object-cover ${camEnabled || sharingScreen ? 'block' : 'hidden'}`}
          />
          {!camEnabled && !sharingScreen && (
            <div className="flex flex-col items-center gap-2 text-slate-300">
              <div className="w-16 h-16 rounded-full bg-emerald-600/25 border border-emerald-500/40 flex items-center justify-center text-xl font-bold text-emerald-300">
                {(myDisplayName || 'M').slice(0, 1).toUpperCase()}
              </div>
              <span className="text-xs text-slate-400">
                {mode === 'voz' ? 'Áudio ativo' : 'Câmara desligada'}
              </span>
            </div>
          )}
          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-black/65 text-xs text-white font-medium">
            {myDisplayName || 'Eu'} (Você)
          </div>
        </div>

        {/* Remote participants */}
        {remotePeers.map((peer) => (
          <RemoteVideoTile key={peer.userId} peer={peer} />
        ))}

        {remotePeers.length === 0 && (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#0f131d] aspect-video flex flex-col items-center justify-center p-6 text-center space-y-2">
            <Users className="w-7 h-7 text-slate-500" />
            <p className="text-sm font-semibold text-slate-200">Aguardando participantes</p>
            <p className="text-xs text-slate-400 max-w-xs">
              Assim que o formador ou outros alunos aprovados entrarem na sala do curso, o áudio e vídeo ligam-se automaticamente.
            </p>
          </div>
        )}
      </div>

      {/* Controls bar */}
      <div className="py-4 px-5 border-t border-white/10 bg-[#0d111a] flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={toggleMic}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            micEnabled
              ? 'bg-[#1e2638] hover:bg-[#2a344c] text-white'
              : 'bg-rose-600 hover:bg-rose-500 text-white'
          }`}
          title={micEnabled ? 'Silenciar microfone' : 'Ativar microfone'}
        >
          {micEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={toggleCam}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            camEnabled
              ? 'bg-[#1e2638] hover:bg-[#2a344c] text-white'
              : 'bg-rose-600 hover:bg-rose-500 text-white'
          }`}
          title={camEnabled ? 'Desligar câmara' : 'Ligar câmara'}
        >
          {camEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
        </button>

        {mode !== 'voz' && (
          <button
            type="button"
            onClick={toggleScreenShare}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              sharingScreen
                ? 'bg-emerald-600 text-white'
                : 'bg-[#1e2638] hover:bg-[#2a344c] text-white'
            }`}
            title="Partilhar ecrã"
          >
            <MonitorUp className="w-5 h-5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            cleanupRoom();
            onClose();
          }}
          className="px-5 h-12 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
        >
          <PhoneOff className="w-4 h-4" />
          <span>Sair da Sala</span>
        </button>
      </div>
    </div>
  );
}

function RemoteVideoTile({ peer }: { peer: RemotePeerStream }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (ref.current && peer.stream) {
      ref.current.srcObject = peer.stream;
    }
  }, [peer.stream]);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-[#121622] border border-white/10 aspect-video flex items-center justify-center">
      {peer.stream ? (
        <video ref={ref} autoPlay playsInline className="w-full h-full object-cover" />
      ) : (
        <div className="flex flex-col items-center gap-2 text-slate-300">
          <div className="w-16 h-16 rounded-full bg-indigo-600/25 border border-indigo-500/40 flex items-center justify-center text-xl font-bold text-indigo-300">
            {(peer.displayName || 'P').slice(0, 1).toUpperCase()}
          </div>
          <span className="text-xs text-slate-400">Conectando…</span>
        </div>
      )}
      <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-black/65 text-xs text-white font-medium flex items-center gap-1.5">
        <span>{peer.displayName}</span>
        {peer.micEnabled === false && <MicOff className="w-3.5 h-3.5 text-rose-400" />}
      </div>
    </div>
  );
}
