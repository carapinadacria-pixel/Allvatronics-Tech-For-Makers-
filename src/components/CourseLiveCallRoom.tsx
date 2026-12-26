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
  sendWs: (payload: any) => void;
  subscribeRtc: (listener: (ev: RtcSignalEvent) => void) => () => void;
  onClose: () => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const peerConnsRef = useRef<Map<string, RTCPeerConnection>>(new Map());

  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(mode !== 'voz');
  const [sharingScreen, setSharingScreen] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [remotePeers, setRemotePeers] = useState<RemotePeerStream[]>([]);

  const cleanupRoom = () => {
    sendWs({ type: 'rtc:leave', courseId });
    for (const pc of peerConnsRef.current.values()) {
      try {
        pc.close();
      } catch {}
    }
    peerConnsRef.current.clear();
    if (screenTrackRef.current) {
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
  };

  const upsertRemotePeer = (userId: string, displayName: string, stream: MediaStream | null) => {
    setRemotePeers((prev) => {
      const idx = prev.findIndex((p) => p.userId === userId);
      if (idx === -1) return [...prev, { userId, displayName, stream }];
      const next = [...prev];
      next[idx] = {
        userId,
        displayName: displayName || next[idx].displayName,
        stream: stream ?? next[idx].stream,
      };
      return next;
    });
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

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        sendWs({
          type: 'rtc:ice',
          targetUserId,
          candidate: e.candidate.toJSON(),
        });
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

  useEffect(() => {
    let cancelled = false;

    const unsubscribe = subscribeRtc(async (ev) => {
      if (ev.type === 'rtc:error') {
        setMediaError(ev.message || 'Sem permissão para entrar nesta sala.');
        return;
      }
      if (ev.type === 'rtc:peers' && Array.isArray(ev.peers)) {
        for (const p of ev.peers) {
          if (p.userId === myUserId) continue;
          upsertRemotePeer(p.userId, p.displayName, null);
        }
        return;
      }
      if (ev.type === 'rtc:peer_joined' && ev.peer && ev.peer.userId !== myUserId) {
        upsertRemotePeer(ev.peer.userId, ev.peer.displayName, null);
        const pc = createPeerConnection(ev.peer.userId, ev.peer.displayName);
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendWs({
            type: 'rtc:offer',
            targetUserId: ev.peer.userId,
            sdp: offer,
          });
        } catch {}
        return;
      }
      if (ev.type === 'rtc:offer' && ev.fromUserId && ev.sdp) {
        const pc = createPeerConnection(ev.fromUserId, ev.fromName || 'Participante');
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(ev.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendWs({
            type: 'rtc:answer',
            targetUserId: ev.fromUserId,
            sdp: answer,
          });
        } catch {}
        return;
      }
      if (ev.type === 'rtc:answer' && ev.fromUserId && ev.sdp) {
        const pc = peerConnsRef.current.get(ev.fromUserId);
        if (pc) {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(ev.sdp));
          } catch {}
        }
        return;
      }
      if (ev.type === 'rtc:ice' && ev.fromUserId && ev.candidate) {
        const pc = peerConnsRef.current.get(ev.fromUserId);
        if (pc) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(ev.candidate));
          } catch {}
        }
        return;
      }
      if (ev.type === 'rtc:peer_left' && ev.userId) {
        const pc = peerConnsRef.current.get(ev.userId);
        if (pc) {
          pc.close();
          peerConnsRef.current.delete(ev.userId);
        }
        setRemotePeers((prev) => prev.filter((p) => p.userId !== ev.userId));
      }
    });

    const startMedia = async () => {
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
        sendWs({ type: 'rtc:join', courseId, mode });
      } catch (err: any) {
        setMediaError(
          err?.message ||
            'Não foi possível aceder à câmara ou microfone. Verifique as permissões do navegador.'
        );
        // Join room in listen-only mode so presence still registers
        sendWs({ type: 'rtc:join', courseId, mode });
      }
    };

    startMedia();

    return () => {
      cancelled = true;
      unsubscribe();
      cleanupRoom();
    };
  }, [courseId, mode]);

  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setMicEnabled(track.enabled);
    }
  };

  const toggleCam = async () => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setCamEnabled(track.enabled);
    } else if (!camEnabled) {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const newVideoTrack = camStream.getVideoTracks()[0];
        if (newVideoTrack && localStreamRef.current) {
          localStreamRef.current.addTrack(newVideoTrack);
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
          }
          for (const pc of peerConnsRef.current.values()) {
            pc.addTrack(newVideoTrack, localStreamRef.current);
          }
          setCamEnabled(true);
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
      setSharingScreen(false);
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;
      screenTrackRef.current = screenTrack;
      screenTrack.onended = () => {
        setSharingScreen(false);
      };
      for (const pc of peerConnsRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          sender.replaceTrack(screenTrack).catch(() => {});
        } else if (localStreamRef.current) {
          pc.addTrack(screenTrack, localStreamRef.current);
        }
      }
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = displayStream;
      }
      setSharingScreen(true);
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
      <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-black/65 text-xs text-white font-medium">
        {peer.displayName}
      </div>
    </div>
  );
}
