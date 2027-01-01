import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Flag,
  Hash,
  Heart,
  ImagePlus,
  Languages,
  Loader2,
  MessageSquare,
  Phone,
  PlayCircle,
  Send,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { formatChatDateTime } from '../lib/dateFormat';
import { isPreviewIframeHost } from '../lib/videoEmbed';
import { AnimatePresence, motion } from 'motion/react';
import { AppLanguage } from '../store';
import {
  AdminRole,
  ChatGroup,
  ChatMessage,
  CommunityFeedPost,
  GroupMemberPresence,
  PublicUserProfile,
} from '../lib/communityTypes';
import { getAuthHeaders, getCurrentUserIdentity } from '../lib/authClient';
import {
  apiUrl,
  deleteChatMessageFromFirestore,
  deleteFeedFromFirestore,
  ensureGroupWelcomeMessageInFirestore,
  isApiUnavailableResponse,
  isSystemWelcomeMessage,
  sendChatMessageToFirestore,
  submitReportToFirestore,
  subscribeChatMessagesFromFirestore,
  SYSTEM_WELCOME_AUTHOR,
  updateFeedInteractionsInFirestore,
} from '../lib/firestoreStore';

interface ReportDraft {
  targetType: 'chat_message' | 'feed_comment' | 'user' | 'feed_post';
  targetId: string;
  groupId?: string;
  reportedUserId: string;
  reportedEmail?: string;
  reportedName: string;
  excerpt: string;
}

export function FeedsAndChatTab({
  language,
  userRole,
  displayName,
  photoDataUrl,
  feeds,
  chatGroups,
  onlineMembers,
  activeGroupId,
  messagesByGroup,
  onSelectGroup,
  onMessagesLoaded,
  onOpenMyProfile,
  onFeedsChange,
  onNotify,
}: {
  language: AppLanguage;
  userRole: AdminRole;
  displayName: string;
  photoDataUrl?: string;
  feeds: CommunityFeedPost[];
  chatGroups: ChatGroup[];
  onlineMembers: GroupMemberPresence[];
  activeGroupId: string;
  messagesByGroup: Record<string, ChatMessage[]>;
  onSelectGroup: (groupId: string) => void;
  onMessagesLoaded: (groupId: string, messages: ChatMessage[]) => void;
  onOpenMyProfile?: () => void;
  onFeedsChange?: (updater: (prev: CommunityFeedPost[]) => CommunityFeedPost[]) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}) {
  const isEn = language === 'en';
  const isAdmin = userRole === 'admin' || userRole === 'super_admin';
  const me = getCurrentUserIdentity();

  const [subTab, setSubTab] = useState<'feeds' | 'chat'>('feeds');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [commentSendingId, setCommentSendingId] = useState<string | null>(null);
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});

  const [chatInput, setChatInput] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [showMembersMobile, setShowMembersMobile] = useState(false);
  const [showGroupsMobile, setShowGroupsMobile] = useState(false);
  const [chatImageFile, setChatImageFile] = useState<File | null>(null);
  const [chatImagePreview, setChatImagePreview] = useState<string | null>(null);
  const [chatImageCaption, setChatImageCaption] = useState('');
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption?: string } | null>(null);
  const chatFileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Report modal state
  const [reportDraft, setReportDraft] = useState<ReportDraft | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [selectedReportTag, setSelectedReportTag] = useState<string>('');
  const [submittingReport, setSubmittingReport] = useState(false);

  // On-demand translation state (cached per item id + target language)
  const [translationsMap, setTranslationsMap] = useState<Record<string, { texts: string[]; targetLang: 'en' | 'pt' }>>({});
  const [showTranslatedMap, setShowTranslatedMap] = useState<Record<string, boolean>>({});
  const [translatingKey, setTranslatingKey] = useState<string | null>(null);

  const detectLikelyLang = (raw: string): 'pt' | 'en' | 'unknown' => {
    const cleaned = String(raw || '')
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/[#@][\w\u00C0-\u017F-]+/g, ' ')
      .replace(/[0-9_.,:;!?()[\]{}"'`~^*+=/\\|<>-]+/g, ' ')
      .toLowerCase()
      .trim();
    if (!cleaned || cleaned.length < 3) return 'unknown';

    let ptScore = 0;
    let enScore = 0;
    if (/[ãõçáéíóúâêôà]/i.test(cleaned)) ptScore += 3;

    const words = cleaned.split(/\s+/).filter(Boolean);
    const ptWords = new Set([
      'o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das',
      'em', 'no', 'na', 'nos', 'nas', 'por', 'para', 'com', 'sem', 'que', 'se', 'nao', 'não',
      'sim', 'mas', 'ou', 'como', 'mais', 'menos', 'muito', 'muita', 'esta', 'está', 'este',
      'isso', 'aqui', 'voce', 'você', 'seu', 'sua', 'meu', 'minha', 'nosso', 'nossa', 'tambem',
      'também', 'pode', 'fazer', 'feito', 'placa', 'circuito', 'esquematico', 'esquemático',
      'projeto', 'projecto', 'obrigado', 'obrigada', 'ola', 'olá', 'bom', 'boa', 'dia', 'tarde',
      'noite', 'ajuda', 'quero', 'preciso', 'estou', 'tenho', 'tem', 'foi', 'ser', 'estar',
      'quando', 'onde', 'porque', 'sobre', 'entre', 'todos', 'todas', 'bem', 'vindo', 'comunidade',
      'partilha', 'compartilha', 'dica', 'dicas', 'duvida', 'dúvida', 'erro', 'ligacao', 'ligação',
      'fio', 'fios', 'fonte', 'tensao', 'tensão', 'corrente', 'teste', 'peca', 'peça',
    ]);
    const enWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'at', 'for', 'with',
      'without', 'from', 'by', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
      'this', 'that', 'these', 'those', 'it', 'its', 'my', 'your', 'our', 'their', 'his', 'her',
      'i', 'we', 'you', 'they', 'he', 'she', 'have', 'has', 'had', 'do', 'does', 'did',
      'will', 'would', 'can', 'could', 'should', 'may', 'might', 'not', 'no', 'yes', 'very',
      'more', 'less', 'also', 'just', 'here', 'there', 'how', 'what', 'when', 'where', 'why',
      'which', 'who', 'please', 'thanks', 'thank', 'hello', 'hi', 'hey', 'good', 'great', 'nice',
      'help', 'need', 'want', 'make', 'made', 'build', 'built', 'board', 'circuit', 'schematic',
      'project', 'share', 'welcome', 'community', 'tips', 'question', 'issue', 'error', 'wire',
      'wiring', 'power', 'supply', 'voltage', 'current', 'test', 'testing', 'part', 'parts',
    ]);

    for (const w of words) {
      if (ptWords.has(w)) ptScore += 1;
      if (enWords.has(w)) enScore += 1;
    }

    if (ptScore === 0 && enScore === 0) return 'unknown';
    if (ptScore >= enScore + 1) return 'pt';
    if (enScore >= ptScore + 1) return 'en';
    return 'unknown';
  };

  const shouldOfferTranslate = (raw: string, alreadyTranslated: boolean): boolean => {
    if (alreadyTranslated) return true;
    const detected = detectLikelyLang(raw);
    const appLang: 'pt' | 'en' = isEn ? 'en' : 'pt';
    return detected !== 'unknown' && detected !== appLang;
  };

  const handleToggleTranslate = async (itemKey: string, texts: string[]) => {
    const targetLang: 'en' | 'pt' = isEn ? 'en' : 'pt';
    const cached = translationsMap[itemKey];
    if (cached && cached.targetLang === targetLang) {
      setShowTranslatedMap((prev) => ({ ...prev, [itemKey]: !prev[itemKey] }));
      return;
    }
    if (translatingKey === itemKey) return;
    setTranslatingKey(itemKey);
    try {
      const res = await fetch(apiUrl('/api/translate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts, targetLang }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data?.translations) || data.translations.length !== texts.length) {
        throw new Error(
          data?.error || (isEn ? 'Could not translate this text right now.' : 'Não foi possível traduzir agora.')
        );
      }
      setTranslationsMap((prev) => ({
        ...prev,
        [itemKey]: { texts: data.translations.map((v: any) => String(v ?? '')), targetLang },
      }));
      setShowTranslatedMap((prev) => ({ ...prev, [itemKey]: true }));
    } catch (err: any) {
      onNotify(
        err?.message || (isEn ? 'Translation unavailable.' : 'Tradução indisponível no momento.'),
        'error'
      );
    } finally {
      setTranslatingKey(null);
    }
  };

  const formatSystemWelcomeText = (msg: ChatMessage, groupLabel?: string): string => {
    if (!isEn) return msg.text;
    const raw = String(msg.text || '');
    const gid = msg.groupId || 'geral';
    if (gid === 'geral' || /Comunidade Geral AllvaTronics/i.test(raw)) {
      return 'Welcome to the AllvaTronics General Community! Share projects, questions, and electronics tips.';
    }
    const labelMatch = raw.match(/#([^!]+?)\s+da\s+AllvaTronics/i);
    const label = (labelMatch?.[1] || groupLabel || gid).trim();
    return `Welcome to the #${label} area at AllvaTronics! Share projects, questions, and technical content respectfully.`;
  };

  useEffect(() => {
    if (!reportDraft) setSelectedReportTag('');
  }, [reportDraft]);

  const reportReasonOptions = [
    { id: 'spam', pt: 'Spam / publicidade', en: 'Spam / advertising' },
    { id: 'offensive', pt: 'Linguagem ofensiva / abuso', en: 'Offensive language / abuse' },
    { id: 'harassment', pt: 'Assédio', en: 'Harassment' },
    { id: 'inappropriate', pt: 'Conteúdo impróprio', en: 'Inappropriate content' },
    { id: 'scam', pt: 'Burla / fraude', en: 'Scam / fraud' },
    { id: 'impersonation', pt: 'Falsa identidade', en: 'Impersonation' },
    { id: 'other', pt: 'Outro', en: 'Other' },
  ];

  const handleSelectReportReason = (opt: { id: string; pt: string; en: string }) => {
    const label = isEn ? opt.en : opt.pt;
    setSelectedReportTag(opt.id);
    if (opt.id === 'other') {
      if (reportReasonOptions.some((o) => o.pt === reportReason || o.en === reportReason)) {
        setReportReason('');
      }
      return;
    }
    setReportReason((prev) => {
      const trimmed = prev.trim();
      if (!trimmed || reportReasonOptions.some((o) => o.pt === trimmed || o.en === trimmed)) {
        return label;
      }
      if (trimmed.toLowerCase().includes(label.toLowerCase())) return trimmed;
      return `${label} — ${trimmed}`;
    });
  };

  // Public profile modal state (STRICTLY name, photo, and bio only)
  const [publicProfile, setPublicProfile] = useState<PublicUserProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const isSelfUser = (targetUserId?: string, targetEmail?: string) => {
    if (targetUserId && me.userId && targetUserId === me.userId) return true;
    if (
      targetEmail &&
      me.email &&
      targetEmail.trim().toLowerCase() === me.email.trim().toLowerCase()
    ) {
      return true;
    }
    return false;
  };

  const openPublicProfile = async (
    targetUserId: string,
    fallbackName: string,
    fallbackPhoto?: string,
    targetEmail?: string
  ) => {
    if (isSelfUser(targetUserId, targetEmail)) {
      if (onOpenMyProfile) {
        onOpenMyProfile();
      }
      return;
    }
    setPublicProfile({
      userId: targetUserId,
      displayName: fallbackName || 'Maker',
      bio: '',
      photoDataUrl: fallbackPhoto || '',
    });
    setLoadingProfile(true);
    try {
      const res = await fetch(
        `/api/users/public-profile?userId=${encodeURIComponent(targetUserId)}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.profile) {
          setPublicProfile({
            userId: data.profile.userId,
            displayName: data.profile.displayName || fallbackName || 'Maker',
            bio: data.profile.bio || '',
            photoDataUrl: data.profile.photoDataUrl || fallbackPhoto || '',
          });
        }
      }
    } catch {
      // Keep fallback name & photo gracefully
    } finally {
      setLoadingProfile(false);
    }
  };

  const activeGroup = useMemo(
    () => chatGroups.find((g) => g.id === activeGroupId) || chatGroups[0],
    [chatGroups, activeGroupId]
  );

  const activeMessages = useMemo(
    () => messagesByGroup[activeGroup?.id || 'geral'] || [],
    [messagesByGroup, activeGroup]
  );

  const groupMembers = useMemo(
    () => onlineMembers.filter((m) => m.activeGroupId === (activeGroup?.id || 'geral')),
    [onlineMembers, activeGroup]
  );

  // Real-time messages subscription for active chat area (includes AllvaTronics welcome normalization)
  useEffect(() => {
    if (subTab !== 'chat' || !activeGroup?.id) return;
    setLoadingMsgs(true);
    if (isAdmin) {
      ensureGroupWelcomeMessageInFirestore(activeGroup.id, activeGroup.namePt).catch(() => {});
    }
    const unsub = subscribeChatMessagesFromFirestore(
      activeGroup.id,
      (fbMsgs) => {
        onMessagesLoaded(activeGroup.id, fbMsgs);
        setLoadingMsgs(false);
      },
      activeGroup.namePt
    );
    const fallbackTimer = window.setTimeout(() => setLoadingMsgs(false), 1800);
    return () => {
      window.clearTimeout(fallbackTimer);
      unsub();
    };
  }, [subTab, activeGroup?.id, activeGroup?.namePt, isAdmin]);

  // Auto-scroll chat feed when new messages arrive
  useEffect(() => {
    if (subTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeMessages.length, subTab]);

  const handleLikeFeed = async (feedId: string) => {
    const target = feeds.find((f) => f.id === feedId);
    if (!target) return;
    const prevLikes = Array.isArray(target.likes) ? target.likes : [];
    const hasLiked = prevLikes.includes(me.userId);
    const nextLikes = hasLiked
      ? prevLikes.filter((id) => id !== me.userId)
      : [...prevLikes, me.userId];
    onFeedsChange?.((prev) =>
      prev.map((f) => (f.id === feedId ? { ...f, likes: nextLikes } : f))
    );
    try {
      const ok = await updateFeedInteractionsInFirestore(feedId, { likes: nextLikes });
      if (!ok) throw new Error();
    } catch {
      onFeedsChange?.((prev) =>
        prev.map((f) => (f.id === feedId ? { ...f, likes: prevLikes } : f))
      );
      onNotify(isEn ? 'Could not update like.' : 'Erro ao atualizar like.', 'error');
    }
  };

  const handleCommentFeed = async (feedId: string, e: React.FormEvent) => {
    e.preventDefault();
    const text = (commentInputs[feedId] || '').trim();
    if (!text || commentSendingId) return;
    const target = feeds.find((f) => f.id === feedId);
    if (!target) return;
    setCommentSendingId(feedId);
    const prevComments = Array.isArray(target.comments) ? target.comments : [];
    const newComment = {
      id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: me.userId,
      email: me.email,
      authorName: displayName || me.displayName,
      photoDataUrl: photoDataUrl || me.photoDataUrl || '',
      text,
      createdAt: new Date().toISOString(),
    };
    const nextComments = [...prevComments, newComment];
    onFeedsChange?.((prev) =>
      prev.map((f) => (f.id === feedId ? { ...f, comments: nextComments } : f))
    );
    setCommentInputs((prev) => ({ ...prev, [feedId]: '' }));
    setExpandedComments((prev) => ({ ...prev, [feedId]: true }));
    try {
      const ok = await updateFeedInteractionsInFirestore(feedId, { comments: nextComments });
      if (!ok) throw new Error(isEn ? 'Failed to post comment.' : 'Falha ao publicar comentário.');
      onNotify(isEn ? 'Comment posted!' : 'Comentário publicado!', 'success');
    } catch (err: any) {
      onFeedsChange?.((prev) =>
        prev.map((f) => (f.id === feedId ? { ...f, comments: prevComments } : f))
      );
      onNotify(err?.message || (isEn ? 'Failed to post comment.' : 'Falha ao publicar comentário.'), 'error');
    } finally {
      setCommentSendingId(null);
    }
  };

  const handleDeleteComment = async (feedId: string, commentId: string) => {
    const target = feeds.find((f) => f.id === feedId);
    if (!target) return;
    const prevComments = Array.isArray(target.comments) ? target.comments : [];
    const comment = prevComments.find((c) => c.id === commentId);
    if (!comment) return;
    const canDelete = isAdmin || isSelfUser(comment.userId, comment.email);
    if (!canDelete) return;
    const nextComments = prevComments.filter((c) => c.id !== commentId);
    onFeedsChange?.((prev) =>
      prev.map((f) => (f.id === feedId ? { ...f, comments: nextComments } : f))
    );
    try {
      const ok = await updateFeedInteractionsInFirestore(feedId, { comments: nextComments });
      if (!ok) throw new Error();
      onNotify(isEn ? 'Comment deleted.' : 'Comentário apagado.', 'info');
    } catch {
      onFeedsChange?.((prev) =>
        prev.map((f) => (f.id === feedId ? { ...f, comments: prevComments } : f))
      );
      onNotify(isEn ? 'Could not delete comment.' : 'Erro ao apagar comentário.', 'error');
    }
  };

  const handleDeleteFeed = async (feedId: string) => {
    if (!isAdmin) return;
    const prevFeeds = feeds;
    onFeedsChange?.((prev) => prev.filter((f) => f.id !== feedId));
    try {
      const ok = await deleteFeedFromFirestore(feedId);
      if (!ok) throw new Error();
      onNotify(isEn ? 'Post deleted.' : 'Publicação removida.', 'info');
    } catch {
      onFeedsChange?.(() => prevFeeds);
      onNotify(isEn ? 'Could not delete post.' : 'Falha ao remover publicação.', 'error');
    }
  };

  const compressImageToBlob = (file: File): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error(isEn ? 'Could not read image.' : 'Não foi possível ler a imagem.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error(isEn ? 'Invalid image file.' : 'Ficheiro de imagem inválido.'));
        img.onload = () => {
          const maxDim = 1280;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Canvas error'));
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              if (!blob) return reject(new Error('Compression failed'));
              resolve(blob);
            },
            'image/jpeg',
            0.82
          );
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  };

  const compressImageToDataUrl = (file: File, maxDataUrlBytes = 420_000): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error(isEn ? 'Could not read image.' : 'Não foi possível ler a imagem.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error(isEn ? 'Invalid image file.' : 'Ficheiro de imagem inválido.'));
        img.onload = () => {
          const attempts: Array<{ maxDim: number; quality: number }> = [
            { maxDim: 1024, quality: 0.8 },
            { maxDim: 840, quality: 0.72 },
            { maxDim: 680, quality: 0.64 },
            { maxDim: 520, quality: 0.56 },
          ];
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Canvas error'));

          let dataUrl = '';
          for (const { maxDim, quality } of attempts) {
            let { width, height } = img;
            if (width > maxDim || height > maxDim) {
              const ratio = Math.min(maxDim / width, maxDim / height);
              width = Math.max(1, Math.round(width * ratio));
              height = Math.max(1, Math.round(height * ratio));
            }
            canvas.width = width;
            canvas.height = height;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
            dataUrl = canvas.toDataURL('image/jpeg', quality);
            if (dataUrl.length <= maxDataUrlBytes) {
              return resolve(dataUrl);
            }
          }
          resolve(dataUrl);
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSelectChatImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      onNotify(
        isEn ? 'Only PNG, JPEG, WEBP, or GIF images are allowed.' : 'Apenas imagens PNG, JPEG, WEBP ou GIF são permitidas.',
        'error'
      );
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onNotify(isEn ? 'Image exceeds 10 MB limit.' : 'A imagem excede o limite de 10 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      onNotify(isEn ? 'Could not preview selected image.' : 'Não foi possível pré-visualizar a imagem selecionada.', 'error');
    };
    reader.onload = () => {
      setChatImageFile(file);
      setChatImagePreview(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const clearPendingChatImage = () => {
    setChatImageFile(null);
    setChatImagePreview(null);
    setChatImageCaption('');
  };

  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    const caption = chatImageCaption.trim();
    if ((!text && !chatImageFile) || sendingMsg || !activeGroup?.id) return;
    setSendingMsg(true);
    try {
      const headers = await getAuthHeaders();
      let uploadedImageUrl: string | undefined;

      if (chatImageFile) {
        // Try server media upload first; seamlessly fall back to compact Firestore-safe JPEG data URL
        // so image + caption works identically on Vercel production where /api/media/upload-image is unavailable.
        try {
          const compressedBlob = await compressImageToBlob(chatImageFile);
          const uploadHeaders: Record<string, string> = {};
          if (headers['Authorization']) {
            uploadHeaders['Authorization'] = headers['Authorization'];
          }
          uploadHeaders['Content-Type'] = 'image/jpeg';
          const uploadCtrl = new AbortController();
          const uploadTimer = setTimeout(() => uploadCtrl.abort(), 8000);
          try {
            const uploadRes = await fetch('/api/media/upload-image', {
              method: 'POST',
              headers: uploadHeaders,
              body: compressedBlob,
              signal: uploadCtrl.signal,
            });
            if (uploadRes.ok) {
              const uploadData = await uploadRes.json().catch(() => ({}));
              if (uploadData?.imageUrl) {
                uploadedImageUrl = String(uploadData.imageUrl);
              }
            }
          } finally {
            clearTimeout(uploadTimer);
          }
        } catch {
          // Proceed directly to compact data URL fallback
        }

        if (!uploadedImageUrl) {
          uploadedImageUrl = await compressImageToDataUrl(chatImageFile);
        }
      }

      const newMsg: ChatMessage = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        groupId: activeGroup.id,
        userId: me.userId,
        email: me.email,
        authorName: displayName || me.displayName,
        photoDataUrl: photoDataUrl || me.photoDataUrl || '',
        text,
        ...(uploadedImageUrl ? { imageUrl: uploadedImageUrl } : {}),
        ...(uploadedImageUrl && caption ? { caption } : {}),
        createdAt: new Date().toISOString(),
      };
      const ok = await sendChatMessageToFirestore(activeGroup.id, newMsg);
      if (!ok) {
        throw new Error(
          isEn
            ? 'Could not save message to Firestore. Please sign in and check rules.'
            : 'Não foi possível guardar a mensagem no Firestore. Confirme o login e as regras.'
        );
      }
      onMessagesLoaded(activeGroup.id, [...activeMessages, newMsg]);
      setChatInput('');
      clearPendingChatImage();
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to send message.' : 'Falha ao enviar mensagem.'), 'error');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleDeleteMessage = async (groupId: string, msg: ChatMessage) => {
    const isSys = isSystemWelcomeMessage(msg);
    const isOwn = msg.userId === me.userId;
    if (!isAdmin && (!isOwn || isSys)) return;
    const prevList = messagesByGroup[groupId] || [];
    onMessagesLoaded(
      groupId,
      prevList.filter((m) => m.id !== msg.id)
    );
    try {
      const ok = await deleteChatMessageFromFirestore(groupId, msg.id);
      if (!ok) throw new Error();
      onNotify(isEn ? 'Message removed.' : 'Mensagem apagada.', 'info');
    } catch {
      onMessagesLoaded(groupId, prevList);
      onNotify(
        isEn
          ? 'Could not delete message. Check permissions and try again.'
          : 'Falha ao apagar mensagem. Verifique as permissões e tente novamente.',
        'error'
      );
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportDraft || submittingReport) return;
    setSubmittingReport(true);
    const reasonText = reportReason.trim() || (isEn ? 'Inappropriate content' : 'Conteúdo inadequado');
    const reportPayload = {
      type: 'user_report' as const,
      ...reportDraft,
      reporterUserId: me.userId,
      reporterEmail: me.email,
      reporterName: displayName || me.displayName,
      reason: reasonText,
    };
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(apiUrl('/api/community/report'), {
        method: 'POST',
        headers,
        body: JSON.stringify(reportPayload),
      });
      if (isApiUnavailableResponse(res)) {
        const fb = await submitReportToFirestore(reportPayload);
        if (!fb) throw new Error();
      } else if (!res.ok) {
        throw new Error();
      } else {
        submitReportToFirestore(reportPayload).catch(() => {});
      }
      setReportDraft(null);
      setReportReason('');
      onNotify(
        isEn
          ? 'Report submitted to AllvaTronics moderation.'
          : 'Denúncia enviada para a equipa de moderação.',
        'success'
      );
    } catch {
      const fb = await submitReportToFirestore(reportPayload);
      if (fb) {
        setReportDraft(null);
        setReportReason('');
        onNotify(
          isEn
            ? 'Report submitted to AllvaTronics moderation.'
            : 'Denúncia enviada para a equipa de moderação.',
          'success'
        );
        return;
      }
      onNotify(isEn ? 'Failed to submit report.' : 'Falha ao enviar denúncia.', 'error');
    } finally {
      setSubmittingReport(false);
    }
  };

  const formatTime = (iso: string) => formatChatDateTime(iso);

  return (
    <div className="space-y-6 pb-16">
      {/* Header + Sub-switcher */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#2d2d33] pb-5">
        <div>
          <h1
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-2xl sm:text-3xl font-bold text-white"
          >
            {isEn ? 'Feeds & Technical Chat' : 'Feeds & Chat Técnico'}
          </h1>
        </div>

        <div className="inline-flex bg-[#16161a] border border-[#2d2d33] rounded-xl p-1 gap-1 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('feeds')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
              subTab === 'feeds'
                ? 'bg-gradient-to-r from-emerald-600 to-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>{isEn ? 'AllvaTronics Feeds' : 'Feeds AllvaTronics'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('chat')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
              subTab === 'chat'
                ? 'bg-gradient-to-r from-emerald-600 to-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{isEn ? 'Public & Groups Chat' : 'Chat Público & Grupos'}</span>
            <span className="font-mono text-[10px] bg-black/25 px-1.5 py-0.5 rounded">
              {onlineMembers.length}
            </span>
          </button>
        </div>
      </div>

      {/* VIEW 1: Instagram-style Official Feeds */}
      {subTab === 'feeds' && (
        <div className="max-w-2xl mx-auto space-y-6">
          {feeds.length === 0 ? (
            <div className="rounded-2xl bg-[#16161a] border border-[#2d2d33] p-12 text-center text-sm text-slate-400">
              {isEn
                ? 'No official posts published yet.'
                : 'Ainda não existem publicações oficiais no feed.'}
            </div>
          ) : (
            feeds.map((post) => {
              const isLiked = post.likes.includes(me.userId);
              const commentsOpen = expandedComments[post.id] || post.comments.length <= 3;
              const visibleComments = commentsOpen ? post.comments : post.comments.slice(-2);

              return (
                <article
                  key={post.id}
                  className="rounded-2xl bg-[#16161a] border border-[#2d2d33] overflow-hidden"
                >
                  {/* IG Header */}
                  <div className="px-4 py-3 flex items-center justify-between border-b border-[#24242c]">
                    <button
                      type="button"
                      onClick={() =>
                        openPublicProfile(
                          post.authorEmail || post.authorName,
                          post.authorName,
                          post.authorPhoto,
                          post.authorEmail
                        )
                      }
                      className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group/author"
                      title={
                        isSelfUser(post.authorEmail, post.authorEmail)
                          ? isEn
                            ? 'Open my profile'
                            : 'Abrir o meu perfil'
                          : isEn
                            ? 'View profile'
                            : 'Ver perfil'
                      }
                    >
                      <img
                        src="/assets/aistudio/IMG_8017_c360fe63.jpeg"
                        alt="AllvaTronics"
                        className="w-9 h-9 rounded-full object-cover shrink-0 bg-[#0a2f35]"
                      />
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-white group-hover/author:text-emerald-300 transition-colors truncate">
                          {SYSTEM_WELCOME_AUTHOR}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {post.category} · {new Date(post.createdAt).toLocaleDateString(isEn ? 'en-US' : 'pt-PT')}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setReportDraft({
                            targetType: 'feed_post',
                            targetId: post.id,
                            reportedUserId: post.authorEmail,
                            reportedEmail: post.authorEmail,
                            reportedName: post.authorName,
                            excerpt: post.title,
                          })
                        }
                        className="p-1.5 rounded-lg text-slate-500 hover:text-amber-400 cursor-pointer"
                        title={isEn ? 'Report post' : 'Denunciar publicação'}
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteFeed(post.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                          title={isEn ? 'Delete post' : 'Apagar publicação'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* IG Media (Video and/or Image) */}
                  <div className="bg-[#0c0c10] w-full overflow-hidden">
                    {post.videoUrl ? (
                      <div className="w-full bg-black">
                        {(() => {
                          try {
                            const u = new URL(post.videoUrl, window.location.origin);
                            let ytId = '';
                            if (u.hostname.includes('youtu.be')) {
                              ytId = u.pathname.replace(/^\//, '').split('/')[0];
                            } else if (u.hostname.includes('youtube.com')) {
                              ytId = u.searchParams.get('v') || (u.pathname.startsWith('/embed/') ? u.pathname.split('/')[2] : '');
                            }
                            if (ytId) {
                              const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(ytId)}`;
                              if (isPreviewIframeHost()) {
                                return (
                                  <a
                                    href={watchUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="group relative aspect-video w-full block bg-black overflow-hidden"
                                  >
                                    <img
                                      src={`https://img.youtube.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg`}
                                      alt={post.title}
                                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/25 flex flex-col items-center justify-center p-4 gap-2.5">
                                      <div className="w-14 h-14 rounded-full bg-emerald-500/95 group-hover:bg-emerald-400 text-slate-950 flex items-center justify-center shadow-2xl transition-transform group-hover:scale-110">
                                        <PlayCircle className="w-8 h-8" />
                                      </div>
                                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-black/60 px-3 py-1.5 rounded-full border border-white/15">
                                        <span>{isEn ? 'Watch on YouTube' : 'Assistir no YouTube'}</span>
                                        <ExternalLink className="w-3.5 h-3.5" />
                                      </div>
                                    </div>
                                  </a>
                                );
                              }
                              return (
                                <div className="aspect-video w-full">
                                  <iframe
                                    src={`https://www.youtube.com/embed/${encodeURIComponent(ytId)}?rel=0&playsinline=1`}
                                    title={post.title}
                                    referrerPolicy="strict-origin-when-cross-origin"
                                    allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                    allowFullScreen
                                    className="w-full h-full border-0"
                                  />
                                </div>
                              );
                            }
                          } catch {}
                          return (
                            <video
                              src={post.videoUrl}
                              controls
                              playsInline
                              className="w-full max-h-[480px] bg-black"
                            />
                          );
                        })()}
                      </div>
                    ) : null}
                    {post.imageUrl && (
                      <div className="aspect-[4/3] max-h-[460px] w-full overflow-hidden">
                        <img
                          src={post.imageUrl}
                          alt={post.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    {!post.videoUrl && !post.imageUrl && (
                      <div className="aspect-[4/3] max-h-[460px] w-full overflow-hidden">
                        <img
                          src="/assets/aistudio/IMG_8017_c360fe63.jpeg"
                          alt={post.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>

                  {/* IG Actions & Caption */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-center gap-4">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 1.25 }}
                        onClick={() => handleLikeFeed(post.id)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer"
                      >
                        <Heart
                          className={`w-5 h-5 transition-colors ${
                            isLiked ? 'fill-rose-500 text-rose-500' : 'text-slate-300 hover:text-rose-400'
                          }`}
                        />
                        <span className="font-mono tabular-nums text-xs text-slate-200">
                          {post.likes.length}
                        </span>
                      </motion.button>

                      <button
                        type="button"
                        onClick={() => {
                          setExpandedComments((prev) => ({ ...prev, [post.id]: true }));
                          requestAnimationFrame(() => {
                            const section = document.getElementById(`feed-comments-${post.id}`);
                            if (section) {
                              section.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }
                            const input = document.getElementById(`feed-comment-input-${post.id}`) as HTMLInputElement | null;
                            if (input) {
                              setTimeout(() => input.focus({ preventScroll: true }), 220);
                            }
                          });
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                      >
                        <MessageSquare className="w-5 h-5" />
                        <span className="font-mono tabular-nums">{post.comments.length}</span>
                      </button>
                    </div>

                    {(() => {
                      const isWelcomeFeed =
                        post.id === 'boas-vindas' && /Bem-vindo.*AllvaTronics/i.test(String(post.title || ''));
                      const feedKey = `feed:${post.id}`;
                      const targetLang: 'en' | 'pt' = isEn ? 'en' : 'pt';
                      const feedCached = translationsMap[feedKey];
                      const feedTranslated =
                        Boolean(showTranslatedMap[feedKey]) && feedCached?.targetLang === targetLang;
                      const displayTitle =
                        isEn && isWelcomeFeed
                          ? 'Welcome to AllvaTronics Tech for Makers'
                          : feedTranslated
                            ? feedCached!.texts[0] || post.title
                            : post.title;
                      const displayCaption =
                        isEn && isWelcomeFeed
                          ? 'The community and store are connected in real time to Firestore. Share your schematic, PCB, and 3D projects!'
                          : feedTranslated
                            ? feedCached!.texts[1] || post.caption
                            : post.caption;
                      const isLoadingTrans = translatingKey === feedKey;

                      return (
                        <div className="space-y-1.5">
                          <h2 className="text-base font-bold text-white">{displayTitle}</h2>
                          <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                            {displayCaption}
                          </p>
                          {!isWelcomeFeed &&
                            (post.title || post.caption) &&
                            shouldOfferTranslate(`${post.title || ''} ${post.caption || ''}`, feedTranslated) && (
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleTranslate(feedKey, [post.title || '', post.caption || ''])
                              }
                              disabled={isLoadingTrans}
                              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-sky-400 hover:text-sky-300 disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              {isLoadingTrans ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Languages className="w-3 h-3" />
                              )}
                              <span>
                                {feedTranslated
                                  ? isEn
                                    ? 'Show original'
                                    : 'Ver original'
                                  : isEn
                                    ? 'Translate'
                                    : 'Traduzir'}
                              </span>
                            </button>
                          )}
                        </div>
                      );
                    })()}

                    {/* Comments Thread */}
                    <div id={`feed-comments-${post.id}`} className="pt-3 border-t border-[#24242c] space-y-2.5 scroll-mt-24">
                      {!commentsOpen && post.comments.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedComments((prev) => ({ ...prev, [post.id]: true }))
                          }
                          className="text-xs text-slate-400 hover:text-emerald-400 cursor-pointer"
                        >
                          {isEn
                            ? `View all ${post.comments.length} comments`
                            : `Ver todos os ${post.comments.length} comentários`}
                        </button>
                      )}

                      {visibleComments.map((cmt) => {
                        const isOwnComment = isSelfUser(cmt.userId, cmt.email);
                        const canDeleteComment = isAdmin || isOwnComment;
                        return (
                          <div
                            key={cmt.id}
                            className="flex items-start justify-between gap-2 text-xs bg-[#0f0f13] border border-[#22222c] rounded-xl p-2.5"
                          >
                            <div className="flex items-start gap-2 min-w-0">
                              <button
                                type="button"
                                onClick={() =>
                                  openPublicProfile(
                                    cmt.userId,
                                    cmt.authorName,
                                    cmt.photoDataUrl,
                                    cmt.email
                                  )
                                }
                                className="shrink-0 mt-0.5 cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                                title={
                                  isOwnComment
                                    ? isEn
                                      ? 'Open my profile'
                                      : 'Abrir o meu perfil'
                                    : isEn
                                      ? 'View profile'
                                      : 'Ver perfil'
                                }
                              >
                                {cmt.photoDataUrl ? (
                                  <img
                                    src={cmt.photoDataUrl}
                                    alt={cmt.authorName}
                                    className="w-6 h-6 rounded-full object-cover"
                                  />
                                ) : (
                                  <div className="w-6 h-6 rounded-full bg-emerald-600/20 text-emerald-300 flex items-center justify-center font-bold">
                                    {cmt.authorName.slice(0, 1).toUpperCase()}
                                  </div>
                                )}
                              </button>
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openPublicProfile(
                                      cmt.userId,
                                      cmt.authorName,
                                      cmt.photoDataUrl,
                                      cmt.email
                                    )
                                  }
                                  className="font-semibold text-white hover:text-emerald-300 transition-colors mr-1.5 cursor-pointer"
                                >
                                  {cmt.authorName}
                                </button>
                                <span className="text-slate-300 break-words">{cmt.text}</span>
                                {cmt.flagged && (
                                  <span className="block text-[10px] text-amber-400 mt-0.5">
                                    {isEn
                                      ? 'Filtered by anti-obscenity shield'
                                      : 'Filtrado pela segurança anti-obsceno'}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              {canDeleteComment && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(post.id, cmt.id)}
                                  className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                                  title={isEn ? 'Delete comment' : 'Apagar comentário'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {!isOwnComment && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReportDraft({
                                      targetType: 'feed_comment',
                                      targetId: cmt.id,
                                      reportedUserId: cmt.userId,
                                      reportedEmail: cmt.email,
                                      reportedName: cmt.authorName,
                                      excerpt: cmt.text,
                                    })
                                  }
                                  className="p-1 text-slate-500 hover:text-amber-400 cursor-pointer"
                                  title={isEn ? 'Report comment' : 'Denunciar comentário'}
                                >
                                  <Flag className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      <form
                        onSubmit={(e) => handleCommentFeed(post.id, e)}
                        className="flex items-center gap-2 pt-1"
                      >
                        <input
                          id={`feed-comment-input-${post.id}`}
                          type="text"
                          value={commentInputs[post.id] || ''}
                          onChange={(e) =>
                            setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder={isEn ? 'Add a comment...' : 'Adicionar comentário...'}
                          className="flex-1 bg-[#0f0f13] border border-[#2d2d36] focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                        />
                        <button
                          type="submit"
                          disabled={commentSendingId === post.id || !(commentInputs[post.id] || '').trim()}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          {commentSendingId === post.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </form>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* VIEW 2: Real-Time Public General & Technical Groups Chat */}
      {subTab === 'chat' && (
        <div className="rounded-2xl bg-[#14141b] border border-[#2d2d36] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[580px] max-h-[75dvh]">
          {/* Mobile Bar for Groups & Members */}
          <div className="lg:hidden flex items-center justify-between gap-2 px-4 py-2.5 bg-[#191922] border-b border-[#2a2a36]">
            <button
              type="button"
              onClick={() => {
                setShowGroupsMobile((v) => !v);
                setShowMembersMobile(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0f0f14] border border-[#2d2d39] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Hash className="w-3.5 h-3.5 text-emerald-400" />
              <span>{activeGroup ? (isEn ? activeGroup.nameEn : activeGroup.namePt) : 'Geral'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowMembersMobile((v) => !v);
                setShowGroupsMobile(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0f0f14] border border-[#2d2d39] text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-indigo-400" />
              <span className="font-mono">{groupMembers.length}</span>
            </button>
          </div>

          {/* Left Column: Technical & Scientific Groups */}
          <aside
            className={`${
              showGroupsMobile ? 'block' : 'hidden'
            } lg:block lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[#262632] bg-[#101016] overflow-y-auto custom-scrollbar max-h-[60dvh] lg:max-h-full`}
          >
            <div className="p-3.5 border-b border-[#24242f] text-xs font-bold text-slate-300 flex items-center justify-between">
              <span>{isEn ? 'Technical Areas' : 'Áreas & Grupos Técnicos'}</span>
              <span className="font-mono text-[11px] text-emerald-400">{chatGroups.length}</span>
            </div>
            <div className="p-2 space-y-1">
              {chatGroups.map((g) => {
                const isSelected = activeGroup?.id === g.id;
                const membersCount = onlineMembers.filter((m) => m.activeGroupId === g.id).length;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      onSelectGroup(g.id);
                      setShowGroupsMobile(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/15 border border-emerald-500/40 text-white'
                        : 'border border-transparent hover:bg-[#191923] text-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold truncate">
                        <Hash className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">{isEn ? g.nameEn : g.namePt}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 truncate mt-0.5">
                        {g.category}
                      </div>
                    </div>
                    {membersCount > 0 && (
                      <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 shrink-0">
                        {membersCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Center Column: Real-Time Message Stream */}
          <section className="lg:col-span-6 flex flex-col min-h-[420px] max-h-[75dvh] bg-[#0f0f14]">
            <div className="px-4 py-3 border-b border-[#262632] bg-[#15151d] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-bold text-white truncate">
                  <Hash className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{activeGroup ? (isEn ? activeGroup.nameEn : activeGroup.namePt) : 'Geral'}</span>
                </div>
                <p className="text-[11px] text-slate-400 truncate">
                  {activeGroup
                    ? (() => {
                        const rawDesc = String(
                          (isEn ? activeGroup.descriptionEn : activeGroup.descriptionPt) || ''
                        ).trim();
                        if (!rawDesc || /weya alberto/i.test(rawDesc)) {
                          return isEn
                            ? 'Official AllvaTronics community space for projects and questions.'
                            : 'Espaço oficial AllvaTronics para projetos, dúvidas e partilhas.';
                        }
                        return rawDesc.replace(/weya alberto/gi, SYSTEM_WELCOME_AUTHOR);
                      })()
                    : ''}
                </p>
              </div>
              <div className="hidden sm:flex items-center gap-1.5 text-[10px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 rounded-lg shrink-0">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{isEn ? 'Anti-obscenity active' : 'Proteção anti-obsceno'}</span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {loadingMsgs && activeMessages.length === 0 ? (
                <div className="flex items-center justify-center py-12 text-xs text-slate-400 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                  <span>{isEn ? 'Loading messages...' : 'A carregar mensagens...'}</span>
                </div>
              ) : activeMessages.length === 0 ? (
                <div className="text-center py-12 text-xs text-slate-500">
                  {isEn
                    ? 'No messages yet in this technical group. Start the discussion!'
                    : 'Ainda sem mensagens neste grupo técnico. Comece a conversa!'}
                </div>
              ) : (
                activeMessages.map((m) => {
                  const isSys = isSystemWelcomeMessage(m);
                  const isMine = !isSys && m.userId === me.userId;
                  const canDeleteMsg = isAdmin || (isMine && !isSys);
                  const labelName = isSys ? SYSTEM_WELCOME_AUTHOR : m.authorName;
                  const avatarSrc = isSys
                    ? '/assets/aistudio/IMG_8017_c360fe63.jpeg'
                    : m.photoDataUrl;
                  return (
                    <div
                      key={m.id}
                      className={`flex items-start gap-2.5 group ${isMine ? 'flex-row-reverse' : ''}`}
                    >
                      <button
                        type="button"
                        disabled={isSys}
                        onClick={() => {
                          if (isSys) return;
                          openPublicProfile(m.userId, labelName, avatarSrc, m.email);
                        }}
                        className={`shrink-0 mt-0.5 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                          isSys ? 'cursor-default' : 'cursor-pointer'
                        }`}
                        title={
                          isSys
                            ? SYSTEM_WELCOME_AUTHOR
                            : isMine
                              ? isEn
                                ? 'Open my profile'
                                : 'Abrir o meu perfil'
                              : isEn
                                ? 'View public profile'
                                : 'Ver perfil público'
                        }
                      >
                        {avatarSrc ? (
                          <img
                            src={avatarSrc}
                            alt={labelName}
                            className="w-7 h-7 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-indigo-500/20 text-indigo-200 text-xs font-bold flex items-center justify-center">
                            {labelName.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                      </button>

                      <div className={`max-w-[78%] space-y-1 ${isMine ? 'items-end flex flex-col' : ''}`}>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400">
                          <button
                            type="button"
                            disabled={isSys}
                            onClick={() => {
                              if (isSys) return;
                              openPublicProfile(m.userId, labelName, avatarSrc, m.email);
                            }}
                            className={`font-semibold transition-colors ${
                              isSys
                                ? 'text-emerald-300 cursor-default'
                                : 'text-slate-200 hover:text-emerald-300 cursor-pointer'
                            }`}
                          >
                            {labelName}
                          </button>
                          <span className="font-mono tabular-nums">{formatTime(m.createdAt)}</span>
                          <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                            {!isMine && !isSys && (
                              <button
                                type="button"
                                onClick={() =>
                                  setReportDraft({
                                    targetType: 'chat_message',
                                    targetId: m.id,
                                    groupId: m.groupId,
                                    reportedUserId: m.userId,
                                    reportedEmail: m.email,
                                    reportedName: labelName,
                                    excerpt: m.text,
                                  })
                                }
                                className="text-slate-500 hover:text-amber-400 cursor-pointer"
                                title={isEn ? 'Report message' : 'Denunciar mensagem'}
                              >
                                <Flag className="w-3 h-3" />
                              </button>
                            )}
                            {canDeleteMsg && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(m.groupId, m)}
                                className="text-slate-400 hover:text-rose-400 cursor-pointer"
                                title={isEn ? 'Delete message' : 'Apagar mensagem'}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div
                          className={`rounded-2xl px-3.5 py-2 text-xs sm:text-sm leading-relaxed break-words space-y-2 ${
                            isMine
                              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white'
                              : 'bg-[#191922] border border-[#2a2a36] text-slate-200'
                          }`}
                        >
                          {m.imageUrl && (
                            <button
                              type="button"
                              onClick={() => setLightboxImage({ url: m.imageUrl!, caption: m.caption || m.text })}
                              className="block rounded-xl overflow-hidden border border-black/25 bg-black/30 max-w-[260px] cursor-zoom-in"
                            >
                              <img
                                src={m.imageUrl}
                                alt={m.caption || 'Imagem partilhada'}
                                className="w-full max-h-64 object-cover"
                              />
                            </button>
                          )}
                          {(() => {
                            const msgKey = `chat:${m.groupId}:${m.id}`;
                            const targetLang: 'en' | 'pt' = isEn ? 'en' : 'pt';
                            const msgCached = translationsMap[msgKey];
                            const msgTranslated =
                              Boolean(showTranslatedMap[msgKey]) && msgCached?.targetLang === targetLang;
                            const isLoadingMsgTrans = translatingKey === msgKey;
                            const shownCaption = m.caption
                              ? msgTranslated
                                ? msgCached!.texts[1] || m.caption
                                : m.caption
                              : '';
                            const shownText = isSys
                              ? formatSystemWelcomeText(m, activeGroup?.namePt)
                              : m.text
                                ? msgTranslated
                                  ? msgCached!.texts[0] || m.text
                                  : m.text
                                : '';
                            return (
                              <>
                                {shownCaption && (
                                  <div className="text-xs italic opacity-95">{shownCaption}</div>
                                )}
                                {shownText && <div>{shownText}</div>}
                                {!isSys &&
                                  !isMine &&
                                  (m.text || m.caption) &&
                                  shouldOfferTranslate(`${m.text || ''} ${m.caption || ''}`, msgTranslated) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleTranslate(msgKey, [m.text || '', m.caption || ''])
                                    }
                                    disabled={isLoadingMsgTrans}
                                    className="inline-flex items-center gap-1 pt-0.5 text-[10px] font-medium text-sky-300/90 hover:text-sky-200 disabled:opacity-60 transition-colors cursor-pointer"
                                  >
                                    {isLoadingMsgTrans ? (
                                      <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                    ) : (
                                      <Languages className="w-2.5 h-2.5" />
                                    )}
                                    <span>
                                      {msgTranslated
                                        ? isEn
                                          ? 'Show original'
                                          : 'Ver original'
                                        : isEn
                                          ? 'Translate'
                                          : 'Traduzir'}
                                    </span>
                                  </button>
                                )}
                              </>
                            );
                          })()}
                          {m.censored && (
                            <span className="mt-1 flex items-center gap-1 text-[10px] text-amber-300 font-medium">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              {isEn
                                ? 'Filtered (***) & reported to Admin'
                                : 'Filtrado (***) e alertado ao Admin'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {chatImagePreview && (
              <div className="px-3 pt-2.5 pb-2 border-t border-[#262632] bg-[#12121a] flex items-center gap-3 shrink-0">
                <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-emerald-500/40 shrink-0">
                  <img src={chatImagePreview} alt={isEn ? 'Preview' : 'Pré-visualização'} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={clearPendingChatImage}
                    className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/75 text-white hover:bg-rose-600 cursor-pointer"
                    aria-label={isEn ? 'Remove image' : 'Remover imagem'}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={chatImageCaption}
                    onChange={(e) => setChatImageCaption(e.target.value)}
                    maxLength={400}
                    placeholder={isEn ? 'Add an optional caption for this image...' : 'Adicione uma legenda opcional para a imagem...'}
                    className="w-full bg-[#0b0b10] border border-[#2d2d39] focus:border-emerald-500 rounded-lg px-3 py-1.5 text-xs text-white outline-none"
                  />
                  <span className="block text-[10px] text-slate-400 mt-1">
                    {isEn ? 'Compressed automatically before upload' : 'Comprimida automaticamente antes do envio'}
                  </span>
                </div>
              </div>
            )}

            <form
              onSubmit={handleSendChatMessage}
              className="p-3 border-t border-[#262632] bg-[#15151d] flex items-center gap-2 shrink-0"
            >
              <input
                ref={chatFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleSelectChatImage}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => chatFileInputRef.current?.click()}
                disabled={sendingMsg}
                title={isEn ? 'Attach image with caption' : 'Enviar imagem com legenda'}
                className="p-2.5 rounded-xl bg-[#0b0b10] border border-[#2d2d39] hover:border-emerald-500/60 text-slate-300 hover:text-emerald-400 cursor-pointer shrink-0 transition"
              >
                <ImagePlus className="w-4 h-4" />
              </button>
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                maxLength={1200}
                placeholder={
                  chatImagePreview
                    ? isEn
                      ? 'Optional extra message...'
                      : 'Mensagem adicional opcional...'
                    : isEn
                      ? `Message #${activeGroup?.nameEn || 'General'}...`
                      : `Escrever em #${activeGroup?.namePt || 'Geral'}...`
                }
                className="flex-1 bg-[#0b0b10] border border-[#2d2d39] focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white outline-none"
              />
              <button
                type="submit"
                disabled={sendingMsg || (!chatInput.trim() && !chatImageFile)}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {sendingMsg ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </form>
          </section>

          {/* Right Column: Live Active Members Present in Group */}
          <aside
            className={`${
              showMembersMobile ? 'block' : 'hidden'
            } lg:block lg:col-span-3 border-t lg:border-t-0 lg:border-l border-[#262632] bg-[#101016] overflow-y-auto custom-scrollbar max-h-[50dvh] lg:max-h-full`}
          >
            <div className="p-3.5 border-b border-[#24242f] flex items-center justify-between text-xs font-bold text-slate-300">
              <span>{isEn ? 'Members Present' : 'Membros no Grupo'}</span>
              <span className="font-mono tabular-nums text-emerald-400">{groupMembers.length}</span>
            </div>

            <div className="p-2.5 space-y-1.5">
              {groupMembers.length === 0 ? (
                <p className="text-[11px] text-slate-500 p-2">
                  {isEn ? 'Waiting for members...' : 'A aguardar membros...'}
                </p>
              ) : (
                groupMembers.map((member) => (
                  <div
                    key={member.userId}
                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#16161e] border border-[#24242f]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        openPublicProfile(
                          member.userId,
                          member.displayName,
                          member.photoDataUrl,
                          member.email
                        )
                      }
                      className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group/mem"
                      title={
                        isSelfUser(member.userId, member.email)
                          ? isEn
                            ? 'Open my profile'
                            : 'Abrir o meu perfil'
                          : isEn
                            ? 'View public profile'
                            : 'Ver perfil público'
                      }
                    >
                      <div className="relative shrink-0">
                        {member.photoDataUrl ? (
                          <img
                            src={member.photoDataUrl}
                            alt={member.displayName}
                            className="w-7 h-7 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-emerald-600/20 text-emerald-300 text-xs font-bold flex items-center justify-center">
                            {member.displayName.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <span className="w-2 h-2 rounded-full bg-emerald-400 border border-[#16161e] absolute -bottom-0.5 -right-0.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white group-hover/mem:text-emerald-300 truncate transition-colors">
                          {member.displayName}
                        </div>
                        <div className="text-[10px] text-emerald-400 font-medium">
                          Online
                        </div>
                      </div>
                    </button>

                    {member.userId !== me.userId && (
                      <button
                        type="button"
                        onClick={() =>
                          setReportDraft({
                            targetType: 'user',
                            targetId: member.userId,
                            groupId: activeGroup?.id,
                            reportedUserId: member.userId,
                            reportedEmail: member.email,
                            reportedName: member.displayName,
                            excerpt: `Membro no grupo #${activeGroup?.namePt || 'Geral'}`,
                          })
                        }
                        className="p-1.5 rounded-lg text-slate-500 hover:text-amber-400 cursor-pointer shrink-0"
                        title={isEn ? 'Report member' : 'Denunciar membro'}
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}

              <div className="pt-3 mt-2 border-t border-[#24242f] px-2 text-[11px] text-slate-500">
                {isEn
                  ? `${onlineMembers.length} total online across AllvaTronics`
                  : `${onlineMembers.length} membro(s) online no portal`}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Clean Report Modal */}
      <AnimatePresence>
        {reportDraft && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setReportDraft(null)}
          >
            <motion.form
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onSubmit={handleSubmitReport}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[#16161c] border border-[#2d2d39] rounded-2xl p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-amber-400 text-sm font-bold">
                  <Flag className="w-4 h-4" />
                  <span>{isEn ? 'Report to Moderation' : 'Denunciar à Moderação'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setReportDraft(null)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-[#0e0e13] border border-[#24242f] text-xs space-y-1">
                <div className="font-semibold text-white">{reportDraft.reportedName}</div>
                <div className="text-slate-400 line-clamp-2">{reportDraft.excerpt}</div>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-slate-300">
                  {isEn ? 'Choose a quick reason' : 'Escolha um motivo frequente'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {reportReasonOptions.map((opt) => {
                    const active = selectedReportTag === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectReportReason(opt)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-[#0e0e13] border-[#2d2d39] text-slate-300 hover:border-amber-500/60 hover:text-white'
                        }`}
                      >
                        {isEn ? opt.en : opt.pt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Reason / details *' : 'Descreva o motivo *'}
                </label>
                <textarea
                  rows={3}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Describe inappropriate behavior, spam, or offensive language...'
                      : 'Descreva linguagem ofensiva, spam, abuso ou violação das regras...'
                  }
                  required
                  className="w-full bg-[#0e0e13] border border-[#2d2d39] focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportDraft(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'Cancelar'}
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {submittingReport && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isEn ? 'Send Report' : 'Enviar Denúncia'}</span>
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Strict Public Profile Modal (ONLY photo, name, and bio) */}
      <AnimatePresence>
        {publicProfile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[76] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPublicProfile(null)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-[#16161c] border border-[#2d2d39] rounded-2xl p-6 space-y-4 shadow-2xl text-center relative"
            >
              <button
                type="button"
                onClick={() => setPublicProfile(null)}
                className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#24242f] cursor-pointer"
                aria-label={isEn ? 'Close' : 'Fechar'}
              >
                <X className="w-4 h-4" />
              </button>

              <div className="mx-auto w-24 h-24 rounded-full overflow-hidden bg-[#0e0e14] border-2 border-emerald-500/40 flex items-center justify-center">
                {publicProfile.photoDataUrl ? (
                  <img
                    src={publicProfile.photoDataUrl}
                    alt={publicProfile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-3xl font-bold text-emerald-300">
                    {(publicProfile.displayName || 'M').slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-white break-words">
                  {publicProfile.displayName}
                </h3>
                {loadingProfile ? (
                  <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400 py-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                    <span>{isEn ? 'Loading bio...' : 'A carregar biografia...'}</span>
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                      {publicProfile.bio
                        ? publicProfile.bio
                        : isEn
                          ? 'This member has not added a bio yet.'
                          : 'Este membro ainda não adicionou uma biografia.'}
                    </p>
                    {publicProfile.phoneNumber && (
                      <div className="pt-2 flex items-center justify-center gap-1.5 text-xs font-mono text-emerald-300">
                        <Phone className="w-3.5 h-3.5" />
                        <span>{publicProfile.phoneNumber}</span>
                      </div>
                    )}
                    {publicProfile.userId && publicProfile.userId !== me.userId && (
                      <div className="pt-4 mt-2 border-t border-[#24242f]">
                        <button
                          type="button"
                          onClick={() => {
                            const target = publicProfile;
                            setPublicProfile(null);
                            setSelectedReportTag('');
                            setReportReason('');
                            setReportDraft({
                              targetType: 'user',
                              targetId: target.userId,
                              reportedUserId: target.userId,
                              reportedName: target.displayName || (isEn ? 'User' : 'Utilizador'),
                              excerpt: target.bio
                                ? target.bio.slice(0, 180)
                                : isEn
                                  ? 'Reported from public profile'
                                  : 'Denúncia feita a partir do perfil público',
                            });
                          }}
                          className="w-full px-3.5 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Report user' : 'Denunciar utilizador'}</span>
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Image Lightbox Modal */}
      <AnimatePresence>
        {lightboxImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] bg-black/88 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLightboxImage(null)}
          >
            <div
              className="relative max-w-3xl max-h-[90dvh] flex flex-col items-center gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="self-end p-2 rounded-xl bg-[#16161c] border border-[#2d2d39] text-white hover:bg-rose-600 cursor-pointer"
                aria-label={isEn ? 'Close image' : 'Fechar imagem'}
              >
                <X className="w-4 h-4" />
              </button>
              <img
                src={lightboxImage.url}
                alt={lightboxImage.caption || 'Imagem'}
                className="max-h-[75dvh] w-auto rounded-2xl border border-[#2d2d39] shadow-2xl object-contain"
              />
              {lightboxImage.caption && (
                <p className="text-sm text-slate-200 text-center max-w-xl bg-[#16161c]/90 border border-[#2d2d39] px-4 py-2 rounded-xl">
                  {lightboxImage.caption}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
