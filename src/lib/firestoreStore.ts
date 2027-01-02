import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  arrayUnion,
  arrayRemove,
  onSnapshot,
  where,
} from 'firebase/firestore';
import { activeFirebaseConfig, auth, db, isRemixed } from '../firebase';
import {
  AdminRole,
  ChatGroup,
  ChatMessage,
  CommunityFeedPost,
  DEFAULT_BANK_SETTINGS,
  DEFAULT_CATEGORY_COMMISSIONS,
  DEFAULT_CHAT_GROUPS,
  DEFAULT_PROVINCE_DELIVERY_SETTINGS,
  GroupMemberPresence,
  MaintenanceState,
  ModerationReport,
  PaymentBankCoordinate,
  PaymentBankSettings,
  ProvinceDeliverySetting,
  isSuperAdminEmail,
  SUPER_ADMIN_EMAIL,
  SUPER_ADMIN_EMAILS,
  SupportMessage,
  SupportThread,
} from './communityTypes';

export function isFirestoreAvailable(): boolean {
  return Boolean(!isRemixed && db);
}

/**
 * Helper to detect when a fetch('/api/...') response is actually unavailable
 * (e.g., on Vercel static hosting where /api/* returns 404 or index.html).
 */
export function isApiUnavailableResponse(res: Response | null): boolean {
  if (!res) return true;
  if (res.status === 404 || res.status === 405 || res.status === 502 || res.status === 503) {
    return true;
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html')) return true;
  return false;
}

export function getApiBaseUrl(): string {
  const env = (import.meta as any).env || {};
  const raw = String(env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  return raw;
}

export function apiUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  return base ? `${base}${clean}` : clean;
}

function normalizeText(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function generateSupportAutoReplyClient(
  rawText: string,
  language?: 'pt' | 'en'
): string {
  const text = normalizeText(rawText || '');
  const isEnglish =
    language === 'en'
      ? true
      : language === 'pt'
        ? false
        : /\b(hello|hi|help|issue|problem|error|bug|login|password|payment|invoice|order|course|store|account|report|thanks|thank you|cant|cannot|not working|reset)\b/.test(
            text
          ) &&
          !/\b(ola|bom dia|boa tarde|boa noite|erro|problema|ajuda|conta|senha|palavra|passe|curso|loja|pagamento|fatura|pedido|encomenda|denuncia|obrigado|nao)\b/.test(
            text
          );

  if (/(senha|palavra|passe|login|entrar|password|reset|signin|sign in|2fa|codigo|autentica)/.test(text)) {
    return isEnglish
      ? "Quick AI Support: For sign-in or password issues, click 'Forgot password' on the login screen to receive a Firebase reset email. If you use Google sign-in, choose the same email account. An administrator has also received your ticket and can step in if needed."
      : "Suporte Rápido IA: Para problemas de acesso ou palavra-passe, use a opção 'Esqueci a palavra-passe' no ecrã de login para receber o link de recuperação por e-mail. Se entrou com Google, utilize o mesmo endereço. Um administrador também recebeu a sua mensagem caso precise de ajuda manual.";
  }
  if (/(pagamento|fatura|express|iban|bai|atlantico|comprovativo|payment|invoice|receipt|transfer)/.test(text)) {
    return isEnglish
      ? "Quick AI Support: Thank you for reaching out about payments or invoices. Please share your invoice number (AT-...) or order reference here so our team can verify it quickly. An administrator will review your message shortly."
      : "Suporte Rápido IA: Obrigado por contactar sobre pagamentos ou faturas. Por favor indique aqui o número da fatura ou referência do pedido para agilizar a verificação. Um administrador irá rever o seu caso em breve.";
  }
  if (/(3d|pcb|esquematic|schematic|creator|allvacreator|simula|editor|bug|travar|erro|error|crash|lento|slow)/.test(text)) {
    return isEnglish
      ? "Quick AI Support: Got it! For editor, PCB, or AllvaCreator 3D issues, please mention which screen you were on and what action triggered the issue. Refreshing the page clears temporary cache while your saved projects remain intact. Our admin team has been notified."
      : "Suporte Rápido IA: Registado! Para problemas no editor, PCB ou AllvaCreator 3D, indique em que ecrã estava e o que fez antes do erro acontecer. Atualizar a página costuma limpar falhas temporárias sem perder projetos guardados. A equipa administradora já foi notificada.";
  }
  if (/(curso|aula|certificado|formador|inscricao|course|lesson|trainer|enroll)/.test(text)) {
    return isEnglish
      ? "Quick AI Support: Regarding courses and enrollments, paid course approvals are confirmed by our admins/trainers once payment is checked. Free courses are unlocked automatically. Share the course name here if you need priority follow-up."
      : "Suporte Rápido IA: Sobre cursos e inscrições, os cursos pagos são aprovados pela administração/formadores após validação do pagamento, e os gratuitos ficam logo disponíveis. Se precisar de acompanhamento prioritário, diga-nos o nome do curso aqui.";
  }
  if (/(loja|encomenda|pedido|produto|entrega|stock|envio|store|order|shipping|delivery|product)/.test(text)) {
    return isEnglish
      ? "Quick AI Support: Thanks for asking about the store or delivery! Shipping fees and pickup points depend on your province (free pickup at Lubango HQ). Include your order details or product name here and an admin will confirm stock & delivery timing."
      : "Suporte Rápido IA: Obrigado pelo contacto sobre a loja ou entregas! As taxas de envio variam por província (levantamento gratuito na sede do Lubango). Indique o produto ou referência da encomenda e um administrador confirmará disponibilidade e prazo.";
  }
  if (/(denuncia|abuso|ofensa|spam|burla|report|ban|suspend|conta|security|seguranca)/.test(text)) {
    return isEnglish
      ? "Quick AI Support: We take safety and community guidelines seriously. Please include the member name or context here (you can also use the Report button inside Chat or on the user's profile). An administrator will review your report promptly."
      : "Suporte Rápido IA: Levamos a segurança da comunidade muito a sério. Indique aqui o nome do utilizador e os detalhes do ocorrido (também pode usar o botão Denunciar no chat ou no perfil). Um administrador irá analisar o seu reporte com prioridade.";
  }
  return isEnglish
    ? "Quick AI Support: Thanks for contacting AllvaTronics Support! Your message has been received and logged for our admin team. Feel free to add any extra details (screen, order/course name, or steps) while an administrator prepares a personal reply."
    : "Suporte Rápido IA: Obrigado por contactar o Suporte AllvaTronics! A sua mensagem foi recebida e encaminhada para a equipa administradora. Pode acrescentar mais detalhes (ecrã, nome do curso/pedido ou o que aconteceu) enquanto um administrador prepara a resposta.";
}

function safeDocId(raw: string): string {
  return String(raw || 'item')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 120) || 'item';
}

export async function resolveFirestoreRole(email?: string | null): Promise<AdminRole> {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return 'user';
  if (isSuperAdminEmail(cleanEmail)) return 'super_admin';
  if (!isFirestoreAvailable()) return 'user';
  try {
    const snap = await getDoc(doc(db, 'admins', cleanEmail));
    if (snap.exists()) {
      const r = String(snap.data()?.role || 'user');
      if (r === 'super_admin' || r === 'admin' || r === 'formador') return r;
    }
  } catch {
    // Graceful fallback if rules not yet published
  }
  return 'user';
}

export interface FirestoreCommunitySnapshot {
  role: AdminRole;
  maintenance: MaintenanceState | null;
  productOverrides: Record<string, any>;
  customProducts: any[];
  feeds: CommunityFeedPost[];
  chatGroups: ChatGroup[];
  affiliateCategoryCommissions: Record<string, number>;
  bankSettings: PaymentBankSettings;
  provinceDeliverySettings: ProvinceDeliverySetting[];
  supportAiAutoReplyEnabled: boolean;
}

let cachedCommunitySnapshot: { data: FirestoreCommunitySnapshot; ts: number } | null = null;
let cachedAdminOverview: { data: any; ts: number } | null = null;
const COMMUNITY_CACHE_TTL_MS = 20_000;
const ADMIN_CACHE_TTL_MS = 15_000;
export const ONLINE_HEARTBEAT_TTL_MS = 75_000; // 75s window paired with 30s heartbeat for crisp online state

export function getCachedCommunitySnapshot(): FirestoreCommunitySnapshot | null {
  return cachedCommunitySnapshot?.data || null;
}

export function getCachedAdminOverview(): any | null {
  return cachedAdminOverview?.data || null;
}

export function invalidateCommunityCache() {
  cachedCommunitySnapshot = null;
}

export function invalidateAdminCache() {
  cachedAdminOverview = null;
}

export function isTimestampOnline(isoOrMs?: string | number | null): boolean {
  if (!isoOrMs) return false;
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  if (!Number.isFinite(ms)) return false;
  return Date.now() - ms <= ONLINE_HEARTBEAT_TTL_MS;
}

function toIsoStringSafe(val: any, fallback = ''): string {
  if (!val) return fallback;
  if (typeof val === 'string') return val;
  if (typeof val === 'number' && Number.isFinite(val)) return new Date(val).toISOString();
  if (typeof val?.toDate === 'function') {
    try {
      return val.toDate().toISOString();
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export async function loadCommunityFromFirestore(
  email?: string,
  options?: { force?: boolean }
): Promise<FirestoreCommunitySnapshot | null> {
  if (!isFirestoreAvailable()) return null;
  if (
    !options?.force &&
    cachedCommunitySnapshot &&
    Date.now() - cachedCommunitySnapshot.ts < COMMUNITY_CACHE_TTL_MS
  ) {
    return cachedCommunitySnapshot.data;
  }
  try {
    const [role, catalogSnap, settingsSnap, feedsSnap, groupsSnap] = await Promise.all([
      resolveFirestoreRole(email),
      getDoc(doc(db, 'allva_meta', 'catalog')).catch(() => null),
      getDoc(doc(db, 'allva_meta', 'settings')).catch(() => null),
      getDocs(query(collection(db, 'community_feeds'), orderBy('createdAt', 'desc'), limit(30))).catch(
        () => null
      ),
      getDocs(query(collection(db, 'chat_groups'), limit(25))).catch(() => null),
    ]);

    const catalogData = catalogSnap?.exists() ? catalogSnap.data() : {};
    const settingsData = settingsSnap?.exists() ? settingsSnap.data() : {};

    const feeds: CommunityFeedPost[] = feedsSnap
      ? feedsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as any),
          authorName: SYSTEM_WELCOME_AUTHOR,
          authorPhoto: (d.data() as any)?.authorPhoto || SYSTEM_WELCOME_LOGO,
        }))
      : [];

    const rawGroups: ChatGroup[] =
      groupsSnap && groupsSnap.size > 0
        ? groupsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))
        : [];
    const chatGroups: ChatGroup[] = mergeWithDefaultChatGroups(rawGroups);

    const snapshot: FirestoreCommunitySnapshot = {
      role,
      maintenance: settingsData?.maintenance || null,
      productOverrides: catalogData?.productOverrides || {},
      customProducts: Array.isArray(catalogData?.customProducts) ? catalogData.customProducts : [],
      feeds,
      chatGroups,
      affiliateCategoryCommissions: {
        ...DEFAULT_CATEGORY_COMMISSIONS,
        ...(settingsData?.affiliateCategoryCommissions || {}),
      },
      bankSettings: settingsData?.bankSettings || DEFAULT_BANK_SETTINGS,
      provinceDeliverySettings: Array.isArray(settingsData?.provinceDeliverySettings)
        ? settingsData.provinceDeliverySettings
        : DEFAULT_PROVINCE_DELIVERY_SETTINGS,
      supportAiAutoReplyEnabled:
        typeof settingsData?.supportAiAutoReplyEnabled === 'boolean'
          ? settingsData.supportAiAutoReplyEnabled
          : true,
    };
    cachedCommunitySnapshot = { data: snapshot, ts: Date.now() };
    return snapshot;
  } catch (err) {
    console.warn('[firestoreStore] loadCommunityFromFirestore error:', err);
    return cachedCommunitySnapshot?.data || null;
  }
}

export async function loadStoreProfileFromFirestore(userId: string) {
  if (!isFirestoreAvailable() || !userId || userId === 'guest') return null;
  try {
    const snap = await getDoc(doc(db, 'store_profiles', safeDocId(userId)));
    if (!snap.exists()) return null;
    return snap.data() as {
      displayName?: string;
      bio?: string;
      photoDataUrl?: string;
      phoneNumber?: string;
      phoneVisible?: boolean;
      savedIds?: string[];
    };
  } catch {
    return null;
  }
}

export async function saveStoreProfileToFirestore(
  userId: string,
  payload: {
    displayName: string;
    bio: string;
    email?: string;
    photoDataUrl?: string;
    phoneNumber?: string;
    phoneVisible?: boolean;
    savedIds?: string[];
  }
) {
  if (!isFirestoreAvailable() || !auth?.currentUser || !userId || userId === 'guest') return;
  try {
    const emailClean = String(payload.email || auth.currentUser.email || '').trim().toLowerCase();
    const nowIso = new Date().toISOString();
    await setDoc(
      doc(db, 'store_profiles', safeDocId(userId)),
      {
        userId: auth.currentUser.uid,
        ...(emailClean ? { email: emailClean } : {}),
        displayName: String(payload.displayName || '').slice(0, 80),
        bio: String(payload.bio || '').slice(0, 400),
        photoDataUrl: String(payload.photoDataUrl || '').slice(0, 350000),
        phoneNumber: String(payload.phoneNumber || '').slice(0, 32),
        phoneVisible: Boolean(payload.phoneVisible),
        ...(Array.isArray(payload.savedIds) ? { savedIds: payload.savedIds.slice(0, 120) } : {}),
        lastSeenAt: nowIso,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    invalidateAdminCache();
  } catch (err) {
    console.warn('[firestoreStore] saveStoreProfileToFirestore error:', err);
  }
}

export async function heartbeatPresenceInFirestore(
  userId: string,
  meta: {
    email?: string;
    displayName?: string;
    photoDataUrl?: string;
    isLogin?: boolean;
    activeGroupId?: string;
  }
): Promise<void> {
  if (!isFirestoreAvailable() || !auth?.currentUser || !userId || userId === 'guest') return;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden' && !meta.isLogin) {
    return;
  }
  try {
    const nowIso = new Date().toISOString();
    const emailClean = String(meta.email || auth.currentUser.email || '').trim().toLowerCase();
    const displayNameClean = String(
      meta.displayName || auth.currentUser.displayName || emailClean.split('@')[0] || 'Maker'
    ).slice(0, 80);
    const patch: Record<string, any> = {
      userId: auth.currentUser.uid,
      lastSeenAt: nowIso,
      updatedAt: serverTimestamp(),
    };
    if (emailClean) patch.email = emailClean;
    if (displayNameClean) patch.displayName = displayNameClean;
    if (meta.isLogin) {
      patch.lastLoginAt = nowIso;
      if (meta.photoDataUrl) {
        patch.photoDataUrl = String(meta.photoDataUrl).slice(0, 350000);
      }
    }
    if (meta.activeGroupId) {
      patch.activeGroupId = safeDocId(meta.activeGroupId);
    }
    await setDoc(doc(db, 'store_profiles', safeDocId(userId)), patch, { merge: true });

    // Public-safe presence doc (NO email, NO phone) for instant online lists on Vercel & AI Studio
    const presencePayload: Record<string, any> = {
      userId: auth.currentUser.uid,
      displayName: displayNameClean,
      photoDataUrl: meta.photoDataUrl ? String(meta.photoDataUrl).slice(0, 120000) : '',
      activeGroupId: safeDocId(meta.activeGroupId || 'geral'),
      lastSeenAt: nowIso,
    };
    await setDoc(doc(db, 'online_presence', auth.currentUser.uid), presencePayload, {
      merge: true,
    }).catch(() => {});
  } catch {
    // Presence heartbeat stays silent when rules/network briefly block it.
  }
}

export async function toggleSavedProductInFirestore(userId: string, productId: string, save: boolean) {
  if (!isFirestoreAvailable() || !auth?.currentUser || !userId || userId === 'guest') return;
  try {
    await setDoc(
      doc(db, 'store_profiles', safeDocId(userId)),
      {
        userId: auth.currentUser.uid,
        savedIds: save ? arrayUnion(productId) : arrayRemove(productId),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('[firestoreStore] toggleSavedProductInFirestore error:', err);
  }
}

export async function submitReportToFirestore(report: Omit<ModerationReport, 'id' | 'createdAt' | 'status'>) {
  if (!isFirestoreAvailable() || !auth?.currentUser) return null;
  try {
    const id = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const record: ModerationReport = {
      ...report,
      id,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'moderation_reports', id), record);
    return record;
  } catch (err) {
    console.warn('[firestoreStore] submitReportToFirestore error:', err);
    return null;
  }
}

export async function loadMySupportThreadFromFirestore(): Promise<{
  thread: SupportThread | null;
  aiAutoReplyEnabled: boolean;
} | null> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return null;
  const uid = auth.currentUser.uid;
  try {
    const [threadSnap, settingsSnap] = await Promise.all([
      getDoc(doc(db, 'support_threads', uid)),
      getDoc(doc(db, 'allva_meta', 'settings')).catch(() => null),
    ]);
    const aiEnabled =
      settingsSnap?.exists() && typeof settingsSnap.data()?.supportAiAutoReplyEnabled === 'boolean'
        ? Boolean(settingsSnap.data()?.supportAiAutoReplyEnabled)
        : true;
    if (!threadSnap.exists()) {
      return { thread: null, aiAutoReplyEnabled: aiEnabled };
    }
    const thread = threadSnap.data() as SupportThread;
    if ((thread.unreadForUser || 0) > 0) {
      updateDoc(doc(db, 'support_threads', uid), { unreadForUser: 0 }).catch(() => {});
      thread.unreadForUser = 0;
    }
    return { thread, aiAutoReplyEnabled: aiEnabled };
  } catch (err) {
    console.warn('[firestoreStore] loadMySupportThreadFromFirestore error:', err);
    return null;
  }
}

export async function sendSupportMessageToFirestore(
  text: string,
  language?: 'pt' | 'en'
): Promise<{
  thread: SupportThread;
  aiAutoReplyEnabled: boolean;
} | null> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return null;
  const user = auth.currentUser;
  const uid = user.uid;
  const cleanText = text.trim().slice(0, 1200);
  if (!cleanText) return null;
  try {
    const ref = doc(db, 'support_threads', uid);
    const [snap, settingsSnap] = await Promise.all([
      getDoc(ref),
      getDoc(doc(db, 'allva_meta', 'settings')).catch(() => null),
    ]);
    const aiEnabled =
      settingsSnap?.exists() && typeof settingsSnap.data()?.supportAiAutoReplyEnabled === 'boolean'
        ? Boolean(settingsSnap.data()?.supportAiAutoReplyEnabled)
        : true;

    const now = new Date().toISOString();
    const userName = user.displayName || user.email?.split('@')[0] || 'Maker';
    const existing: SupportThread = snap.exists()
      ? (snap.data() as SupportThread)
      : {
          id: uid,
          userId: uid,
          userEmail: user.email || '',
          userName,
          status: 'open',
          messages: [],
          unreadForAdmin: 0,
          unreadForUser: 0,
          createdAt: now,
          updatedAt: now,
        };

    const messages: SupportMessage[] = [...(existing.messages || [])];
    messages.push({
      id: `sm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderRole: 'user',
      senderName: userName,
      text: cleanText,
      createdAt: now,
    });

    if (aiEnabled) {
      messages.push({
        id: `sm-ai-${Date.now() + 1}-${Math.random().toString(36).slice(2, 6)}`,
        senderRole: 'ai',
        senderName: language === 'en' ? 'Allva AI (Support)' : 'Allva AI (Suporte)',
        text: generateSupportAutoReplyClient(cleanText, language),
        createdAt: new Date(Date.now() + 50).toISOString(),
      });
    }

    const updated: SupportThread = {
      ...existing,
      id: uid,
      userId: uid,
      userEmail: user.email || existing.userEmail,
      userName,
      status: 'open',
      messages: messages.slice(-150),
      unreadForAdmin: (existing.unreadForAdmin || 0) + 1,
      updatedAt: messages[messages.length - 1].createdAt,
    };

    await setDoc(ref, updated);
    return { thread: updated, aiAutoReplyEnabled: aiEnabled };
  } catch (err) {
    console.warn('[firestoreStore] sendSupportMessageToFirestore error:', err);
    return null;
  }
}

export async function loadAllSupportThreadsForAdmin(): Promise<{
  threads: SupportThread[];
  aiAutoReplyEnabled: boolean;
} | null> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return null;
  try {
    const [threadsSnap, settingsSnap] = await Promise.all([
      getDocs(query(collection(db, 'support_threads'), orderBy('updatedAt', 'desc'), limit(100))),
      getDoc(doc(db, 'allva_meta', 'settings')).catch(() => null),
    ]);
    const aiEnabled =
      settingsSnap?.exists() && typeof settingsSnap.data()?.supportAiAutoReplyEnabled === 'boolean'
        ? Boolean(settingsSnap.data()?.supportAiAutoReplyEnabled)
        : true;
    const threads = threadsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as SupportThread[];
    return { threads, aiAutoReplyEnabled: aiEnabled };
  } catch (err) {
    console.warn('[firestoreStore] loadAllSupportThreadsForAdmin error:', err);
    return null;
  }
}

export async function replySupportThreadAsAdmin(threadId: string, text: string): Promise<SupportThread | null> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return null;
  const cleanText = text.trim().slice(0, 1200);
  if (!cleanText) return null;
  try {
    const ref = doc(db, 'support_threads', threadId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const thread = snap.data() as SupportThread;
    const now = new Date().toISOString();
    const adminName = auth.currentUser.displayName || auth.currentUser.email?.split('@')[0] || 'Admin';
    const nextMessages: SupportMessage[] = [
      ...(thread.messages || []),
      {
        id: `sm-adm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderRole: 'admin' as const,
        senderName: adminName,
        text: cleanText,
        createdAt: now,
      },
    ].slice(-150);
    const updated: SupportThread = {
      ...thread,
      messages: nextMessages,
      unreadForAdmin: 0,
      unreadForUser: (thread.unreadForUser || 0) + 1,
      updatedAt: now,
    };
    await setDoc(ref, updated);
    return updated;
  } catch (err) {
    console.warn('[firestoreStore] replySupportThreadAsAdmin error:', err);
    return null;
  }
}

export async function updateSupportThreadStatusInFirestore(
  threadId: string,
  status: 'open' | 'resolved'
): Promise<SupportThread | null> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return null;
  try {
    const ref = doc(db, 'support_threads', threadId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const thread = snap.data() as SupportThread;
    const updated: SupportThread = {
      ...thread,
      status,
      ...(status === 'resolved' ? { unreadForAdmin: 0 } : {}),
      updatedAt: new Date().toISOString(),
    };
    await setDoc(ref, updated);
    return updated;
  } catch (err) {
    console.warn('[firestoreStore] updateSupportThreadStatusInFirestore error:', err);
    return null;
  }
}

export async function setSupportAiAutoReplyInFirestore(enabled: boolean): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return false;
  try {
    await setDoc(
      doc(db, 'allva_meta', 'settings'),
      { supportAiAutoReplyEnabled: enabled, updatedAt: serverTimestamp() },
      { merge: true }
    );
    return true;
  } catch (err) {
    console.warn('[firestoreStore] setSupportAiAutoReplyInFirestore error:', err);
    return false;
  }
}

export const SYSTEM_WELCOME_AUTHOR = 'AllvaTronics';
export const SYSTEM_WELCOME_EMAIL = 'suporte@allvatronics.ao';
const SYSTEM_WELCOME_LOGO = '/assets/aistudio/IMG_8017_c360fe63.jpeg';

export function isSystemWelcomeMessage(m: Partial<ChatMessage> | null | undefined): boolean {
  if (!m) return false;
  return Boolean(
    m.isSystem ||
      m.id === 'boas-vindas-msg' ||
      String(m.email || '').trim().toLowerCase() === SYSTEM_WELCOME_EMAIL
  );
}

export function buildWelcomeMessage(
  groupId: string,
  groupNamePt?: string,
  ownerUid?: string
): ChatMessage {
  const safeGid = safeDocId(groupId || 'geral');
  const label = (groupNamePt || (safeGid === 'geral' ? 'Comunidade Geral' : safeGid)).trim();
  const text =
    safeGid === 'geral'
      ? 'Bem-vindos à Comunidade Geral AllvaTronics! Partilhem projetos, dúvidas e dicas de eletrónica.'
      : `Bem-vindos à área #${label} da AllvaTronics! Partilhem projetos, dúvidas e conteúdos técnicos com respeito.`;
  return {
    id: 'boas-vindas-msg',
    groupId: safeGid,
    userId: ownerUid || auth?.currentUser?.uid || 'allvatronics-system',
    email: SYSTEM_WELCOME_EMAIL,
    authorName: SYSTEM_WELCOME_AUTHOR,
    photoDataUrl: SYSTEM_WELCOME_LOGO,
    text,
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

export function ensureWelcomeMessageInList(
  groupId: string,
  messages: ChatMessage[],
  groupNamePt?: string
): ChatMessage[] {
  const normalized = messages.map((m) =>
    isSystemWelcomeMessage(m)
      ? {
          ...m,
          authorName: SYSTEM_WELCOME_AUTHOR,
          email: SYSTEM_WELCOME_EMAIL,
          photoDataUrl: m.photoDataUrl || SYSTEM_WELCOME_LOGO,
          isSystem: true,
        }
      : m
  );
  const hasWelcome = normalized.some((m) => isSystemWelcomeMessage(m));
  if (!hasWelcome) {
    return [buildWelcomeMessage(groupId, groupNamePt), ...normalized];
  }
  return normalized;
}

export async function ensureGroupWelcomeMessageInFirestore(
  groupId: string,
  groupNamePt?: string
): Promise<void> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return;
  try {
    const safeGid = safeDocId(groupId);
    const ref = doc(db, 'chat_groups', safeGid, 'messages', 'boas-vindas-msg');
    const snap = await getDoc(ref).catch(() => null);
    const welcome = buildWelcomeMessage(safeGid, groupNamePt, auth.currentUser.uid);
    if (!snap?.exists()) {
      await setDoc(ref, welcome);
    } else {
      const existing = snap.data() as any;
      if (existing?.authorName !== SYSTEM_WELCOME_AUTHOR || !existing?.isSystem) {
        await setDoc(
          ref,
          {
            ...existing,
            authorName: SYSTEM_WELCOME_AUTHOR,
            email: SYSTEM_WELCOME_EMAIL,
            photoDataUrl: SYSTEM_WELCOME_LOGO,
            isSystem: true,
          },
          { merge: true }
        );
      }
    }
  } catch {
    // Non-admins may not have update permissions on legacy welcome messages; UI normalizes cleanly.
  }
}

export async function loadChatMessagesFromFirestore(
  groupId: string,
  groupNamePt?: string
): Promise<ChatMessage[]> {
  if (!isFirestoreAvailable()) return [buildWelcomeMessage(groupId, groupNamePt)];
  try {
    const q = query(
      collection(db, 'chat_groups', safeDocId(groupId), 'messages'),
      orderBy('createdAt', 'asc'),
      limit(120)
    );
    const snap = await getDocs(q);
    const msgs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as ChatMessage[];
    return ensureWelcomeMessageInList(groupId, msgs, groupNamePt);
  } catch {
    return [buildWelcomeMessage(groupId, groupNamePt)];
  }
}

export async function sendChatMessageToFirestore(groupId: string, message: ChatMessage) {
  if (!isFirestoreAvailable() || !auth?.currentUser) return false;
  try {
    await setDoc(
      doc(db, 'chat_groups', safeDocId(groupId), 'messages', safeDocId(message.id)),
      message
    );
    return true;
  } catch (err) {
    console.warn('[firestoreStore] sendChatMessageToFirestore error:', err);
    return false;
  }
}

export async function deleteChatMessageFromFirestore(
  groupId: string,
  msgId: string
): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser || !groupId || !msgId) return false;
  try {
    await deleteDoc(doc(db, 'chat_groups', safeDocId(groupId), 'messages', safeDocId(msgId)));
    return true;
  } catch (err) {
    console.warn('[firestoreStore] deleteChatMessageFromFirestore error:', err);
    return false;
  }
}

export async function saveOrderToFirestore(order: any) {
  if (!isFirestoreAvailable() || !order?.id) return false;
  try {
    await setDoc(doc(db, 'store_orders', safeDocId(order.id)), {
      ...order,
      ownerId: auth?.currentUser?.uid || 'guest',
      createdAt: order.createdAt || new Date().toISOString(),
    });
    return true;
  } catch (err) {
    console.warn('[firestoreStore] saveOrderToFirestore error:', err);
    return false;
  }
}

function deepCleanUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => deepCleanUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v !== undefined) out[k] = deepCleanUndefined(v);
    }
    return out as T;
  }
  return value;
}

export async function createStoreOrderInFirestore(payload: {
  userId?: string;
  customerName: string;
  customerEmail?: string;
  phone: string;
  province: string;
  address: string;
  pickupPointLabel?: string;
  shippingKz: number;
  paymentMethodKey: 'express' | 'iban_atlantico' | 'iban_bai';
  bankSnapshot: PaymentBankCoordinate;
  items: Array<{
    productId: string;
    name: string;
    variantLabel?: string;
    unitPriceKz: number;
    quantity: number;
  }>;
}) {
  if (!isFirestoreAvailable()) {
    throw new Error('Base de dados indisponível neste momento. Tente novamente.');
  }
  const customerName = String(payload.customerName || '').trim().slice(0, 100);
  const customerEmail = String(payload.customerEmail || '').trim().slice(0, 120);
  const phone = String(payload.phone || '').trim().slice(0, 40);
  const province = String(payload.province || '').trim().slice(0, 50);
  const address = String(payload.address || '').trim().slice(0, 200);
  const rawItems = Array.isArray(payload.items) ? payload.items.slice(0, 50) : [];

  if (!customerName || !phone || !province || !address || rawItems.length === 0) {
    throw new Error('Dados da encomenda incompletos.');
  }

  const items = rawItems.map((item) => {
    const quantity = Math.max(1, Math.min(999, Math.round(Number(item?.quantity) || 1)));
    const unitPriceKz = Math.max(0, Math.round(Number(item?.unitPriceKz) || 0));
    const cleanVariant = item?.variantLabel ? String(item.variantLabel).trim().slice(0, 60) : '';
    return deepCleanUndefined({
      productId: String(item?.productId || ''),
      name: String(item?.name || 'Produto').slice(0, 120),
      description: cleanVariant ? `Variante: ${cleanVariant}` : undefined,
      variantLabel: cleanVariant || undefined,
      unitPriceKz,
      quantity,
      lineTotalKz: unitPriceKz * quantity,
    });
  });

  const subtotalKz = items.reduce((sum, i) => sum + i.lineTotalKz, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const shippingKz = Math.max(0, Math.round(Number(payload.shippingKz) || 0));
  const totalKz = subtotalKz + shippingKz;

  const paymentLabel =
    payload.paymentMethodKey === 'iban_atlantico'
      ? 'Transferência IBAN (Banco Atlântico)'
      : payload.paymentMethodKey === 'iban_bai'
        ? 'Transferência IBAN (BAI)'
        : 'Multicaixa Express';

  const now = new Date().toISOString();
  const invoiceNumber = `AT-${Math.floor(10000 + Math.random() * 90000)}`;
  const ownerId = auth?.currentUser?.uid || String(payload.userId || 'guest').trim() || 'guest';

  const invoice = deepCleanUndefined({
    invoiceNumber,
    invoiceType: 'store' as const,
    createdAt: now,
    customerName,
    customerEmail,
    customerPhone: phone,
    province,
    address,
    pickupPointLabel: payload.pickupPointLabel || undefined,
    paymentMethod: payload.paymentMethodKey,
    bankSnapshot: payload.bankSnapshot,
    items,
    subtotalKz,
    shippingKz,
    totalKz,
  });

  const receipt = deepCleanUndefined({
    id: invoiceNumber,
    userId: ownerId,
    ownerId,
    customerName,
    customerEmail,
    phone,
    province,
    address,
    pickupPointLabel: payload.pickupPointLabel || undefined,
    paymentMethod: paymentLabel,
    paymentMethodKey: payload.paymentMethodKey,
    bankSnapshot: payload.bankSnapshot,
    items,
    subtotalKz,
    shippingKz,
    totalKz,
    itemCount,
    createdAt: now,
    invoice,
  });

  await setDoc(doc(db, 'store_orders', safeDocId(invoiceNumber)), receipt);
  invalidateAdminCache();
  return { receipt, invoice };
}

export async function savePartnershipToFirestore(record: any) {
  if (!isFirestoreAvailable() || !record?.id) return false;
  try {
    await setDoc(doc(db, 'store_partnerships', safeDocId(record.id)), {
      ...record,
      ownerId: auth?.currentUser?.uid || 'guest',
      createdAt: record.createdAt || new Date().toISOString(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function saveAffiliateToFirestore(record: any) {
  if (!isFirestoreAvailable() || !record?.id) return false;
  try {
    await setDoc(doc(db, 'store_affiliates', safeDocId(record.id)), {
      ...record,
      ownerId: auth?.currentUser?.uid || 'guest',
      createdAt: record.createdAt || new Date().toISOString(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function deleteAffiliateFromFirestore(affiliateId: string) {
  if (!isFirestoreAvailable() || !auth?.currentUser || !affiliateId) return false;
  try {
    await deleteDoc(doc(db, 'store_affiliates', safeDocId(affiliateId)));
    invalidateAdminCache();
    return true;
  } catch (err) {
    console.warn('[firestoreStore] deleteAffiliateFromFirestore error:', err);
    return false;
  }
}

export async function syncCatalogToFirestore(payload: {
  customProducts?: any[];
  productOverrides?: Record<string, any>;
}) {
  if (!isFirestoreAvailable() || !auth?.currentUser) return false;
  try {
    await setDoc(
      doc(db, 'allva_meta', 'catalog'),
      {
        ...(payload.customProducts ? { customProducts: payload.customProducts } : {}),
        ...(payload.productOverrides ? { productOverrides: payload.productOverrides } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    invalidateCommunityCache();
    return true;
  } catch {
    return false;
  }
}

function stripUndefinedFields<T extends Record<string, any>>(obj: T): T {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

function generateAutoProductSku(category: string, existingSkus: Set<string>): string {
  const catPrefixMap: Record<string, string> = {
    resistives: 'RES',
    capacitors: 'CAP',
    leds_displays: 'LED',
    semiconductors_ics: 'SEM',
    mcu_sensors: 'MCU',
    boards_cables_kits: 'KIT',
  };
  const prefix = catPrefixMap[category] || 'PRD';
  for (let i = 0; i < 20; i++) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const candidate = `AT-${prefix}-${num}`;
    if (!existingSkus.has(candidate)) return candidate;
  }
  return `AT-${prefix}-${Date.now().toString().slice(-5)}`;
}

export async function addCustomProductInFirestore(payload: {
  skuRef?: string;
  namePt: string;
  nameEn?: string;
  category: string;
  categoryLabelPt: string;
  categoryLabelEn: string;
  priceKz: number;
  stockCount: number;
  inStock: boolean;
  imageUrl?: string;
  shortCaptionPt?: string;
  shortCaptionEn?: string;
  specs?: string[];
  variants?: Array<{ label: string; priceKz?: number }>;
  affiliateCommissionPct?: number;
}): Promise<any> {
  if (!isFirestoreAvailable() || !auth?.currentUser) {
    throw new Error('Sessão expirada ou base de dados indisponível. Volte a iniciar sessão.');
  }
  const snap = await getDoc(doc(db, 'allva_meta', 'catalog'));
  const existingData = snap.exists() ? snap.data() || {} : {};
  const customProducts: any[] = Array.isArray(existingData.customProducts)
    ? [...existingData.customProducts]
    : [];
  const productOverrides: Record<string, any> =
    existingData.productOverrides && typeof existingData.productOverrides === 'object'
      ? { ...existingData.productOverrides }
      : {};

  const existingSkus = new Set<string>(
    customProducts.map((p) => String(p?.skuRef || '').trim()).filter(Boolean)
  );
  const autoSku = generateAutoProductSku(payload.category, existingSkus);
  const randHex = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .padStart(4, '0');
  const cleanVariants = Array.isArray(payload.variants)
    ? payload.variants
        .map((v) => {
          const label = String(v?.label || '').trim().slice(0, 40);
          if (!label) return null;
          const p = v?.priceKz !== undefined && Number(v.priceKz) > 0 ? Math.round(Number(v.priceKz)) : undefined;
          return p !== undefined ? { label, priceKz: p } : { label };
        })
        .filter(Boolean)
        .slice(0, 40)
    : [];

  const cleanSpecs = Array.isArray(payload.specs)
    ? payload.specs.map((s) => String(s).trim()).filter(Boolean).slice(0, 12)
    : [];

  const entry: Record<string, any> = stripUndefinedFields({
    id: `custom-${Date.now()}-${randHex}`,
    skuRef: String(payload.skuRef || '').trim() || autoSku,
    namePt: String(payload.namePt || '').trim().slice(0, 120),
    nameEn: String(payload.nameEn || payload.namePt || '').trim().slice(0, 120),
    category: String(payload.category || 'mcu_sensors').trim().slice(0, 40),
    categoryLabelPt: String(payload.categoryLabelPt || 'Componentes').trim().slice(0, 60),
    categoryLabelEn: String(payload.categoryLabelEn || 'Components').trim().slice(0, 60),
    priceKz: Math.max(1, Math.round(Number(payload.priceKz) || 0)),
    fallbackVisual: 'ic',
    shortCaptionPt: String(payload.shortCaptionPt || '').trim().slice(0, 400) || 'Componente oficial AllvaTronics.',
    shortCaptionEn: String(payload.shortCaptionEn || '').trim().slice(0, 400) || 'Official AllvaTronics component.',
    specs: cleanSpecs.length > 0 ? cleanSpecs : ['Garantia AllvaTronics'],
    catalogPage: 0,
    stockCount: Math.max(0, Math.round(Number(payload.stockCount) || 0)),
    inStock: Boolean(payload.inStock),
    isCustom: true,
    ...(payload.imageUrl && payload.imageUrl.trim() ? { imageUrl: payload.imageUrl.trim() } : {}),
    ...(cleanVariants.length > 0 ? { variants: cleanVariants } : {}),
    ...(payload.affiliateCommissionPct !== undefined && Number.isFinite(Number(payload.affiliateCommissionPct))
      ? {
          affiliateCommissionPct: Math.max(
            0,
            Math.min(50, Math.round(Number(payload.affiliateCommissionPct) * 10) / 10)
          ),
        }
      : {}),
  });

  const nextCustomProducts = [entry, ...customProducts];
  await setDoc(
    doc(db, 'allva_meta', 'catalog'),
    {
      customProducts: nextCustomProducts,
      productOverrides,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  invalidateCommunityCache();
  invalidateAdminCache();
  return entry;
}

export async function updateProductInFirestore(
  productId: string,
  patch: Record<string, any>,
  options?: { clearCommission?: boolean }
): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser || !productId) {
    throw new Error('Sessão expirada ou produto inválido.');
  }
  const snap = await getDoc(doc(db, 'allva_meta', 'catalog'));
  const existingData = snap.exists() ? snap.data() || {} : {};
  const customProducts: any[] = Array.isArray(existingData.customProducts)
    ? [...existingData.customProducts]
    : [];
  const productOverrides: Record<string, any> =
    existingData.productOverrides && typeof existingData.productOverrides === 'object'
      ? { ...existingData.productOverrides }
      : {};

  const sanitizedPatch = stripUndefinedFields({ ...patch });
  if (Array.isArray(sanitizedPatch.variants)) {
    sanitizedPatch.variants = sanitizedPatch.variants
      .map((v: any) => {
        const label = String(v?.label || '').trim().slice(0, 40);
        if (!label) return null;
        const p = v?.priceKz !== undefined && Number(v.priceKz) > 0 ? Math.round(Number(v.priceKz)) : undefined;
        return p !== undefined ? { label, priceKz: p } : { label };
      })
      .filter(Boolean)
      .slice(0, 40);
  }
  if (sanitizedPatch.affiliateCommissionPct !== undefined && sanitizedPatch.affiliateCommissionPct !== null) {
    sanitizedPatch.affiliateCommissionPct = Math.max(
      0,
      Math.min(50, Math.round(Number(sanitizedPatch.affiliateCommissionPct) * 10) / 10)
    );
  }
  if (sanitizedPatch.affiliateCommissionPct === null) {
    delete sanitizedPatch.affiliateCommissionPct;
  }

  const customIdx = customProducts.findIndex((p) => p?.id === productId);
  if (customIdx >= 0) {
    const nextItem = { ...customProducts[customIdx], ...sanitizedPatch };
    if (options?.clearCommission || patch.affiliateCommissionPct === null) {
      delete nextItem.affiliateCommissionPct;
    }
    customProducts[customIdx] = nextItem;
  } else {
    const nextOverride = {
      ...(productOverrides[productId] || {}),
      ...sanitizedPatch,
    };
    if (options?.clearCommission || patch.affiliateCommissionPct === null) {
      delete nextOverride.affiliateCommissionPct;
    }
    productOverrides[productId] = nextOverride;
  }

  await setDoc(
    doc(db, 'allva_meta', 'catalog'),
    {
      customProducts,
      productOverrides,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  invalidateCommunityCache();
  invalidateAdminCache();
  return true;
}

export async function deleteOrHideProductInFirestore(productId: string): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser || !productId) {
    throw new Error('Sessão expirada ou produto inválido.');
  }
  const snap = await getDoc(doc(db, 'allva_meta', 'catalog'));
  const existingData = snap.exists() ? snap.data() || {} : {};
  const customProducts: any[] = Array.isArray(existingData.customProducts)
    ? [...existingData.customProducts]
    : [];
  const productOverrides: Record<string, any> =
    existingData.productOverrides && typeof existingData.productOverrides === 'object'
      ? { ...existingData.productOverrides }
      : {};

  const customIdx = customProducts.findIndex((p) => p?.id === productId);
  if (customIdx >= 0) {
    customProducts.splice(customIdx, 1);
  } else {
    productOverrides[productId] = {
      ...(productOverrides[productId] || {}),
      hidden: true,
    };
  }

  await setDoc(
    doc(db, 'allva_meta', 'catalog'),
    {
      customProducts,
      productOverrides,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  invalidateCommunityCache();
  invalidateAdminCache();
  return true;
}

export async function restoreProductInFirestore(productId: string): Promise<boolean> {
  return updateProductInFirestore(productId, { hidden: false });
}

export async function deleteFeedFromFirestore(feedId: string) {
  if (!isFirestoreAvailable() || !auth?.currentUser) return false;
  try {
    await deleteDoc(doc(db, 'community_feeds', safeDocId(feedId)));
    invalidateCommunityCache();
    invalidateAdminCache();
    return true;
  } catch {
    return false;
  }
}

export async function updateFeedInFirestore(
  feedId: string,
  updates: { title?: string; caption?: string; imageUrl?: string; category?: string }
) {
  if (!isFirestoreAvailable() || !auth?.currentUser || !feedId) return false;
  try {
    await updateDoc(doc(db, 'community_feeds', safeDocId(feedId)), {
      ...(updates.title !== undefined ? { title: updates.title } : {}),
      ...(updates.caption !== undefined ? { caption: updates.caption } : {}),
      ...(updates.imageUrl !== undefined ? { imageUrl: updates.imageUrl } : {}),
      ...(updates.category !== undefined ? { category: updates.category } : {}),
      updatedAt: new Date().toISOString(),
    });
    invalidateCommunityCache();
    invalidateAdminCache();
    return true;
  } catch (err) {
    console.warn('[firestoreStore] updateFeedInFirestore error:', err);
    return false;
  }
}

export async function createPaidCourseInFirestore(course: {
  title: string;
  areaId: string;
  areaLabel: string;
  description: string;
  levelLabel: string;
  durationLabel: string;
  priceKz: number;
  trainerName: string;
  trainerPhotoUrl?: string;
  coverImageUrl?: string;
}): Promise<{ id: string } | null> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return null;
  try {
    const id = `course-${Date.now()}`;
    const payload = {
      id,
      title: course.title,
      areaId: course.areaId,
      areaLabel: course.areaLabel,
      description: course.description,
      levelLabel: course.levelLabel || 'Intermédio',
      durationLabel: course.durationLabel || '4 semanas',
      priceKz: Math.max(0, Number(course.priceKz) || 0),
      trainerName: course.trainerName || 'Equipa AllvaTronics',
      trainerPhotoUrl: course.trainerPhotoUrl || '',
      coverImageUrl: course.coverImageUrl || '',
      trainerEmail: auth.currentUser.email || '',
      trainerUid: auth.currentUser.uid,
      videos: [],
      exercises: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'paid_courses', id), payload);
    invalidateAdminCache();
    return { id };
  } catch (err) {
    console.warn('[firestoreStore] createPaidCourseInFirestore error:', err);
    return null;
  }
}

export interface FirestoreSeedResult {
  collection: string;
  docId: string;
  status: 'created' | 'exists' | 'error';
  via?: 'sdk' | 'rest';
  error?: string;
}

function toFirestoreRestValue(val: any): any {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (val instanceof Date) return { timestampValue: val.toISOString() };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreRestValue(item)) } };
  }
  if (typeof val === 'object') {
    // Convert Firestore serverTimestamp() sentinel objects cleanly for REST API
    if (typeof (val as any)._methodName === 'string' && (val as any)._methodName.includes('serverTimestamp')) {
      return { timestampValue: new Date().toISOString() };
    }
    const fields: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        fields[k] = toFirestoreRestValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function toFirestoreRestFields(data: Record<string, any>): Record<string, any> {
  const fields: Record<string, any> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) {
      fields[k] = toFirestoreRestValue(v);
    }
  }
  return fields;
}

function isUnavailableError(err: any): boolean {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'failed-precondition' ||
    msg.includes('offline') ||
    msg.includes('unavailable') ||
    msg.includes('could not reach') ||
    msg.includes('network')
  );
}

async function ensureDocViaRest(
  projectId: string,
  databaseId: string,
  apiKey: string,
  idToken: string,
  pathSegments: string[],
  data: Record<string, any>
): Promise<{ status: 'created' | 'exists' | 'error'; error?: string }> {
  const encodedPath = pathSegments.map((s) => encodeURIComponent(s)).join('/');
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/${encodedPath}`;
  const keyParam = apiKey ? `?key=${encodeURIComponent(apiKey)}` : '';
  const authHeaders: Record<string, string> = {
    Authorization: `Bearer ${idToken}`,
    'Content-Type': 'application/json',
  };

  try {
    const getRes = await fetch(`${baseUrl}${keyParam}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
      cache: 'no-store',
    });

    if (getRes.status === 200) {
      return { status: 'exists' };
    }

    if (getRes.status !== 404) {
      const errBody = await getRes.json().catch(() => null);
      const errStatus = errBody?.error?.status || `HTTP ${getRes.status}`;
      const errMsg = errBody?.error?.message || getRes.statusText || 'Falha na leitura';
      return { status: 'error', error: `${errStatus}: ${errMsg}` };
    }

    const restData: Record<string, any> = {};
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === 'object' && typeof (v as any)._methodName === 'string') {
        restData[k] = new Date();
      } else {
        restData[k] = v;
      }
    }

    const patchRes = await fetch(`${baseUrl}${keyParam}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ fields: toFirestoreRestFields(restData) }),
    });

    if (patchRes.ok) {
      return { status: 'created' };
    }

    const errBody = await patchRes.json().catch(() => null);
    const errStatus = errBody?.error?.status || `HTTP ${patchRes.status}`;
    const errMsg = errBody?.error?.message || patchRes.statusText || 'Falha na gravação';
    return { status: 'error', error: `${errStatus}: ${errMsg}` };
  } catch (err: any) {
    return { status: 'error', error: err?.message || 'Falha de rede ao aceder ao Firestore' };
  }
}

export async function initializeFirestoreCollections(): Promise<{
  projectId: string;
  databaseId: string;
  results: FirestoreSeedResult[];
}> {
  const projectId = activeFirebaseConfig.projectId || 'allvatronics-tech';
  const databaseId =
    activeFirebaseConfig.firestoreDatabaseId ||
    'ai-studio-allvatronicspro-3a73bc5c-af66-474a-9928-abc951fab138';
  const apiKey = activeFirebaseConfig.apiKey || '';

  if (!isFirestoreAvailable() || !auth?.currentUser) {
    return {
      projectId,
      databaseId,
      results: [
        {
          collection: 'firestore',
          docId: '-',
          status: 'error',
          error: 'Inicie sessão no Firebase antes de inicializar as coleções.',
        },
      ],
    };
  }

  const user = auth.currentUser;
  const uid = user.uid;
  const userEmail = String(user.email || SUPER_ADMIN_EMAIL).trim().toLowerCase();
  const userName = String(user.displayName || userEmail.split('@')[0] || 'Admin').slice(0, 80);
  const nowIso = new Date().toISOString();

  const tasks: Array<{
    collection: string;
    docId: string;
    path: string[];
    data: Record<string, any>;
    restData: Record<string, any>;
  }> = [
    {
      collection: 'allva_meta',
      docId: 'settings',
      path: ['allva_meta', 'settings'],
      data: {
        maintenance: {
          enabled: false,
          messagePt: 'A plataforma está em manutenção programada. Voltamos já!',
          messageEn: 'The platform is undergoing scheduled maintenance. Back soon!',
          updatedBy: userEmail,
          updatedAt: nowIso,
        },
        bankSettings: DEFAULT_BANK_SETTINGS,
        provinceDeliverySettings: DEFAULT_PROVINCE_DELIVERY_SETTINGS,
        affiliateCategoryCommissions: DEFAULT_CATEGORY_COMMISSIONS,
        supportAiAutoReplyEnabled: true,
        updatedAt: serverTimestamp(),
      },
      restData: {
        maintenance: {
          enabled: false,
          messagePt: 'A plataforma está em manutenção programada. Voltamos já!',
          messageEn: 'The platform is undergoing scheduled maintenance. Back soon!',
          updatedBy: userEmail,
          updatedAt: nowIso,
        },
        bankSettings: DEFAULT_BANK_SETTINGS,
        provinceDeliverySettings: DEFAULT_PROVINCE_DELIVERY_SETTINGS,
        affiliateCategoryCommissions: DEFAULT_CATEGORY_COMMISSIONS,
        supportAiAutoReplyEnabled: true,
        updatedAt: new Date(),
      },
    },
    {
      collection: 'allva_meta',
      docId: 'catalog',
      path: ['allva_meta', 'catalog'],
      data: {
        customProducts: [],
        productOverrides: {},
        updatedAt: serverTimestamp(),
      },
      restData: {
        customProducts: [],
        productOverrides: {},
        updatedAt: new Date(),
      },
    },
    ...SUPER_ADMIN_EMAILS.map((saEmail) => ({
      collection: 'admins',
      docId: saEmail,
      path: ['admins', saEmail],
      data: {
        email: saEmail,
        role: 'super_admin',
        addedBy: userEmail,
        addedAt: nowIso,
      },
      restData: {
        email: saEmail,
        role: 'super_admin',
        addedBy: userEmail,
        addedAt: nowIso,
      },
    })),
    ...DEFAULT_CHAT_GROUPS.flatMap((grp) => {
      const welcome = buildWelcomeMessage(grp.id, grp.namePt, uid);
      return [
        {
          collection: 'chat_groups',
          docId: grp.id,
          path: ['chat_groups', grp.id],
          data: {
            ...grp,
            createdBy: SYSTEM_WELCOME_AUTHOR,
            createdAt: grp.createdAt || nowIso,
            isSystem: true,
          },
          restData: {
            ...grp,
            createdBy: SYSTEM_WELCOME_AUTHOR,
            createdAt: grp.createdAt || nowIso,
            isSystem: true,
          },
        },
        {
          collection: `chat_groups/${grp.id}/messages`,
          docId: 'boas-vindas-msg',
          path: ['chat_groups', grp.id, 'messages', 'boas-vindas-msg'],
          data: welcome,
          restData: welcome,
        },
      ];
    }),
    {
      collection: 'community_feeds',
      docId: 'boas-vindas',
      path: ['community_feeds', 'boas-vindas'],
      data: {
        id: 'boas-vindas',
        authorEmail: SYSTEM_WELCOME_EMAIL,
        authorName: SYSTEM_WELCOME_AUTHOR,
        authorPhoto: SYSTEM_WELCOME_LOGO,
        title: 'Bem-vindo à AllvaTronics Tech for Makers',
        caption:
          'A comunidade e a loja estão ligadas em tempo real ao Firestore. Partilhe os seus projetos de esquemáticos, PCB e 3D!',
        imageUrl: '',
        category: 'announcement',
        likes: [],
        comments: [],
        createdAt: nowIso,
      },
      restData: {
        id: 'boas-vindas',
        authorEmail: SYSTEM_WELCOME_EMAIL,
        authorName: SYSTEM_WELCOME_AUTHOR,
        authorPhoto: SYSTEM_WELCOME_LOGO,
        title: 'Bem-vindo à AllvaTronics Tech for Makers',
        caption:
          'A comunidade e a loja estão ligadas em tempo real ao Firestore. Partilhe os seus projetos de esquemáticos, PCB e 3D!',
        imageUrl: '',
        category: 'announcement',
        likes: [],
        comments: [],
        createdAt: nowIso,
      },
    },
    {
      collection: 'store_profiles',
      docId: uid,
      path: ['store_profiles', uid],
      data: {
        userId: uid,
        displayName: userName,
        bio: 'Administrador AllvaTronics',
        photoDataUrl: '',
        phoneNumber: '',
        phoneVisible: false,
        savedIds: [],
        updatedAt: serverTimestamp(),
      },
      restData: {
        userId: uid,
        displayName: userName,
        bio: 'Administrador AllvaTronics',
        photoDataUrl: '',
        phoneNumber: '',
        phoneVisible: false,
        savedIds: [],
        updatedAt: new Date(),
      },
    },
    {
      collection: 'support_threads',
      docId: uid,
      path: ['support_threads', uid],
      data: {
        id: uid,
        userId: uid,
        userEmail,
        userName,
        status: 'open',
        messages: [
          {
            id: 'sm-init',
            senderRole: 'ai',
            senderName: 'Allva AI (Suporte)',
            text: 'Canal de suporte AllvaTronics inicializado. Os tickets dos utilizadores aparecerão aqui.',
            createdAt: nowIso,
          },
        ],
        unreadForAdmin: 0,
        unreadForUser: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      restData: {
        id: uid,
        userId: uid,
        userEmail,
        userName,
        status: 'open',
        messages: [
          {
            id: 'sm-init',
            senderRole: 'ai',
            senderName: 'Allva AI (Suporte)',
            text: 'Canal de suporte AllvaTronics inicializado. Os tickets dos utilizadores aparecerão aqui.',
            createdAt: nowIso,
          },
        ],
        unreadForAdmin: 0,
        unreadForUser: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    },
  ];

  let preferRest = false;
  let cachedIdToken: string | null = null;
  const getToken = async () => {
    if (!cachedIdToken) {
      cachedIdToken = await user.getIdToken();
    }
    return cachedIdToken;
  };

  const results: FirestoreSeedResult[] = [];
  for (const task of tasks) {
    if (!preferRest) {
      try {
        const ref = doc(db, ...(task.path as [string, ...string[]]));
        const snap = await getDoc(ref);
        if (snap.exists()) {
          results.push({
            collection: task.collection,
            docId: task.docId,
            status: 'exists',
            via: 'sdk',
          });
          continue;
        }
        await setDoc(ref, task.data);
        results.push({
          collection: task.collection,
          docId: task.docId,
          status: 'created',
          via: 'sdk',
        });
        continue;
      } catch (err: any) {
        if (!isUnavailableError(err)) {
          const raw = err?.code || err?.message || 'Erro desconhecido';
          results.push({
            collection: task.collection,
            docId: task.docId,
            status: 'error',
            via: 'sdk',
            error: String(raw),
          });
          continue;
        }
        // WebChannel/Long-Polling returned unavailable — switch to authenticated REST API v1
        preferRest = true;
      }
    }

    try {
      const token = await getToken();
      const restRes = await ensureDocViaRest(
        projectId,
        databaseId,
        apiKey,
        token,
        task.path,
        task.restData
      );
      results.push({
        collection: task.collection,
        docId: task.docId,
        status: restRes.status,
        via: 'rest',
        ...(restRes.error ? { error: restRes.error } : {}),
      });
    } catch (err: any) {
      results.push({
        collection: task.collection,
        docId: task.docId,
        status: 'error',
        via: 'rest',
        error: err?.message || 'Erro ao autenticar pedido REST',
      });
    }
  }

  return { projectId, databaseId, results };
}

/* ========================================================================== */
/* Firestore-first shared CRUD (AI Studio Preview + Vercel Production unified) */
/* ========================================================================== */

export async function saveSettingsInFirestore(partial: {
  maintenance?: MaintenanceState;
  bankSettings?: PaymentBankSettings;
  provinceDeliverySettings?: ProvinceDeliverySetting[];
  affiliateCategoryCommissions?: Record<string, number>;
  supportAiAutoReplyEnabled?: boolean;
}): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return false;
  try {
    await setDoc(
      doc(db, 'allva_meta', 'settings'),
      {
        ...partial,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    invalidateCommunityCache();
    invalidateAdminCache();
    return true;
  } catch (err) {
    console.warn('[firestoreStore] saveSettingsInFirestore error:', err);
    return false;
  }
}

export async function createFeedInFirestore(feed: CommunityFeedPost): Promise<CommunityFeedPost | null> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return null;
  try {
    const id = safeDocId(feed.id || `feed-${Date.now()}`);
    const payload: CommunityFeedPost = {
      ...feed,
      id,
      authorName: SYSTEM_WELCOME_AUTHOR,
      authorPhoto: feed.authorPhoto || SYSTEM_WELCOME_LOGO,
      likes: Array.isArray(feed.likes) ? feed.likes : [],
      comments: Array.isArray(feed.comments) ? feed.comments : [],
      createdAt: feed.createdAt || new Date().toISOString(),
    };
    await setDoc(doc(db, 'community_feeds', id), payload);
    invalidateCommunityCache();
    invalidateAdminCache();
    return payload;
  } catch (err) {
    console.warn('[firestoreStore] createFeedInFirestore error:', err);
    return null;
  }
}

export async function updateFeedInteractionsInFirestore(
  feedId: string,
  payload: { likes?: string[]; comments?: any[] }
): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return false;
  try {
    await updateDoc(doc(db, 'community_feeds', safeDocId(feedId)), payload);
    invalidateCommunityCache();
    return true;
  } catch (err) {
    console.warn('[firestoreStore] updateFeedInteractionsInFirestore error:', err);
    return false;
  }
}

export async function createChatGroupInFirestore(group: ChatGroup): Promise<ChatGroup | null> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return null;
  try {
    const id = safeDocId(group.id || `grp-${Date.now()}`);
    const payload: ChatGroup = {
      ...group,
      id,
      descriptionPt:
        (group.descriptionPt || '').trim() ||
        `Espaço oficial AllvaTronics para ${group.namePt || id}.`,
      descriptionEn:
        (group.descriptionEn || '').trim() ||
        `Official AllvaTronics space for ${group.nameEn || group.namePt || id}.`,
      createdBy: SYSTEM_WELCOME_AUTHOR,
      createdAt: group.createdAt || new Date().toISOString(),
    };
    await setDoc(doc(db, 'chat_groups', id), payload);
    await ensureGroupWelcomeMessageInFirestore(id, payload.namePt).catch(() => {});
    invalidateCommunityCache();
    invalidateAdminCache();
    return payload;
  } catch (err) {
    console.warn('[firestoreStore] createChatGroupInFirestore error:', err);
    return null;
  }
}

export async function deleteChatGroupInFirestore(groupId: string): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser || groupId === 'geral') return false;
  try {
    await deleteDoc(doc(db, 'chat_groups', safeDocId(groupId)));
    invalidateCommunityCache();
    invalidateAdminCache();
    return true;
  } catch (err) {
    console.warn('[firestoreStore] deleteChatGroupInFirestore error:', err);
    return false;
  }
}

export async function loadCatalogFromFirestore(): Promise<{
  customProducts: any[];
  productOverrides: Record<string, any>;
}> {
  if (!isFirestoreAvailable()) return { customProducts: [], productOverrides: {} };
  try {
    const snap = await getDoc(doc(db, 'allva_meta', 'catalog'));
    if (!snap.exists()) return { customProducts: [], productOverrides: {} };
    const data = snap.data() || {};
    return {
      customProducts: Array.isArray(data.customProducts) ? data.customProducts : [],
      productOverrides: data.productOverrides && typeof data.productOverrides === 'object' ? data.productOverrides : {},
    };
  } catch {
    return { customProducts: [], productOverrides: {} };
  }
}

export async function saveAdminRoleInFirestore(
  email: string,
  role: 'super_admin' | 'admin' | 'formador'
): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return false;
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return false;
  const finalRole = isSuperAdminEmail(cleanEmail) ? 'super_admin' : role;
  try {
    await setDoc(doc(db, 'admins', cleanEmail), {
      email: cleanEmail,
      role: finalRole,
      addedBy: auth.currentUser.email || SUPER_ADMIN_EMAIL,
      addedAt: new Date().toISOString(),
    });
    invalidateAdminCache();
    return true;
  } catch (err) {
    console.warn('[firestoreStore] saveAdminRoleInFirestore error:', err);
    return false;
  }
}

export async function deleteAdminRoleInFirestore(email: string): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return false;
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || isSuperAdminEmail(cleanEmail)) return false;
  try {
    await deleteDoc(doc(db, 'admins', cleanEmail));
    invalidateAdminCache();
    return true;
  } catch (err) {
    console.warn('[firestoreStore] deleteAdminRoleInFirestore error:', err);
    return false;
  }
}

export async function updateReportStatusInFirestore(
  reportId: string,
  status: 'open' | 'resolved' | 'dismissed'
): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return false;
  try {
    await updateDoc(doc(db, 'moderation_reports', safeDocId(reportId)), {
      status,
      resolvedBy: auth.currentUser.email || '',
      resolvedAt: new Date().toISOString(),
    });
    invalidateAdminCache();
    return true;
  } catch (err) {
    console.warn('[firestoreStore] updateReportStatusInFirestore error:', err);
    return false;
  }
}

export async function autoInitializeFirestoreOnceForSuperAdmin(): Promise<void> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return;
  const email = String(auth.currentUser.email || '').trim().toLowerCase();
  if (!isSuperAdminEmail(email)) return;
  const key = `allva_autoseed_v1_${activeFirebaseConfig.projectId}_${activeFirebaseConfig.firestoreDatabaseId}`;
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(key) === 'done') {
      return;
    }
  } catch {}
  try {
    const settingsSnap = await getDoc(doc(db, 'allva_meta', 'settings')).catch(() => null);
    if (settingsSnap?.exists()) {
      try {
        localStorage.setItem(key, 'done');
      } catch {}
      return;
    }
    const report = await initializeFirestoreCollections();
    const hasHardError = report.results.some((r) => r.status === 'error');
    if (!hasHardError) {
      try {
        localStorage.setItem(key, 'done');
      } catch {}
      invalidateCommunityCache();
      invalidateAdminCache();
    }
  } catch {
    // Silent background auto-seed
  }
}

export async function loadAdminOverviewFromFirestore(
  role: AdminRole,
  options?: { force?: boolean }
) {
  if (!isFirestoreAvailable() || !auth?.currentUser) return null;
  if (
    !options?.force &&
    cachedAdminOverview &&
    Date.now() - cachedAdminOverview.ts < ADMIN_CACHE_TTL_MS
  ) {
    return cachedAdminOverview.data;
  }
  try {
    const readWarnings: string[] = [];
    const [
      settingsSnap,
      catalogSnap,
      adminsSnap,
      usersSnap,
      profilesSnap,
      ordersSnap,
      partnershipsSnap,
      affiliatesSnap,
      affiliateSalesSnap,
      reportsSnap,
      feedsSnap,
      groupsSnap,
      coursesSnap,
      enrollmentsSnap,
      appointmentsSnap,
      supportSnap,
      presenceSnap,
      projectsSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'allva_meta', 'settings')).catch(() => null),
      getDoc(doc(db, 'allva_meta', 'catalog')).catch(() => null),
      getDocs(query(collection(db, 'admins'), limit(60))).catch(() => null),
      getDocs(query(collection(db, 'users'), limit(1000))).catch((err) => {
        console.warn('[admin] failed reading users collection:', err?.message || err);
        readWarnings.push('users');
        return null;
      }),
      getDocs(query(collection(db, 'store_profiles'), limit(1000))).catch((err) => {
        console.warn('[admin] failed reading store_profiles collection:', err?.message || err);
        readWarnings.push('store_profiles');
        return null;
      }),
      getDocs(query(collection(db, 'store_orders'), orderBy('createdAt', 'desc'), limit(250))).catch(() => null),
      getDocs(query(collection(db, 'store_partnerships'), limit(120))).catch(() => null),
      getDocs(query(collection(db, 'store_affiliates'), limit(120))).catch(() => null),
      getDocs(query(collection(db, 'affiliate_sales'), limit(120))).catch(() => null),
      getDocs(query(collection(db, 'moderation_reports'), limit(100))).catch(() => null),
      getDocs(query(collection(db, 'community_feeds'), orderBy('createdAt', 'desc'), limit(40))).catch(() => null),
      getDocs(query(collection(db, 'chat_groups'), limit(30))).catch(() => null),
      getDocs(query(collection(db, 'paid_courses'), limit(50))).catch(() => null),
      getDocs(query(collection(db, 'course_enrollments'), limit(250))).catch(() => null),
      getDocs(query(collection(db, 'trainer_appointments'), limit(100))).catch(() => null),
      getDocs(query(collection(db, 'support_threads'), limit(80))).catch(() => null),
      getDocs(query(collection(db, 'online_presence'), limit(300))).catch(() => null),
      getDocs(query(collection(db, 'projects'), limit(300))).catch(() => null),
    ]);

    const settings = settingsSnap?.exists() ? settingsSnap.data() || {} : {};
    const catalog = catalogSnap?.exists() ? catalogSnap.data() || {} : {};

    const adminsMap = new Map<string, any>();
    for (const saEmail of SUPER_ADMIN_EMAILS) {
      adminsMap.set(saEmail, {
        email: saEmail,
        role: 'super_admin',
        addedBy: 'system',
        addedAt: '2026-01-01T00:00:00.000Z',
      });
    }
    adminsSnap?.docs.forEach((d) => {
      const data = d.data() as any;
      const email = String(data.email || d.id).trim().toLowerCase();
      adminsMap.set(email, {
        email,
        role: isSuperAdminEmail(email) ? 'super_admin' : data.role || 'admin',
        addedBy: data.addedBy || 'system',
        addedAt: data.addedAt || new Date().toISOString(),
      });
    });

    const currentUid = auth.currentUser.uid;
    const currentEmail = String(auth.currentUser.email || '').trim().toLowerCase();

    const rawProfiles: Array<{ docId: string; data: any }> = profilesSnap
      ? profilesSnap.docs.map((d) => ({ docId: d.id, data: d.data() as any }))
      : [];

    const discoveredLegacyProfiles: Array<{ docId: string; data: any }> = [];

    // Also include existing/legacy users discovered across presence, projects, orders, enrollments, affiliates & partnerships
    const pushDiscoveredUser = (entry: {
      userId?: string;
      email?: string;
      displayName?: string;
      photoDataUrl?: string;
      lastSeenAt?: string;
      createdAt?: string;
    }) => {
      const uid = String(entry.userId || '').trim();
      const email = String(entry.email || '').trim().toLowerCase();
      if (!uid && !email) return;
      if (uid === 'guest') return;
      const docId = uid || `legacy_${safeDocId(email)}`;
      const record = {
        docId,
        data: {
          userId: uid || docId,
          ...(email ? { email } : {}),
          displayName: String(entry.displayName || (email ? email.split('@')[0] : 'Maker')).slice(0, 80),
          photoDataUrl: entry.photoDataUrl || '',
          lastSeenAt: entry.lastSeenAt || entry.createdAt || '',
          createdAt: entry.createdAt || entry.lastSeenAt || '',
        },
      };
      discoveredLegacyProfiles.push(record);
      rawProfiles.push(record);
    };

    const toIsoSafe = (val: any): string => {
      if (!val) return '';
      if (typeof val === 'string') return val;
      if (typeof val?.toDate === 'function') {
        try { return val.toDate().toISOString(); } catch { return ''; }
      }
      if (typeof val?.seconds === 'number') {
        return new Date(val.seconds * 1000).toISOString();
      }
      return '';
    };

    usersSnap?.docs.forEach((d) => {
      const data = d.data() as any;
      pushDiscoveredUser({
        userId: data.uid || d.id,
        email: data.email,
        displayName: data.name || data.displayName,
        lastSeenAt: toIsoSafe(data.updatedAt) || toIsoSafe(data.createdAt),
        createdAt: toIsoSafe(data.createdAt),
      });
    });

    presenceSnap?.docs.forEach((d) => {
      const data = d.data() as any;
      pushDiscoveredUser({
        userId: data.userId || d.id,
        displayName: data.displayName,
        photoDataUrl: data.photoDataUrl,
        lastSeenAt: data.lastSeenAt,
      });
    });
    projectsSnap?.docs.forEach((d) => {
      const data = d.data() as any;
      pushDiscoveredUser({
        userId: data.userId || data.ownerId || data.ownerUid,
        email: data.ownerEmail || data.email,
        displayName: data.ownerName || data.authorName,
        lastSeenAt: data.updatedAt || data.createdAt,
        createdAt: data.createdAt,
      });
    });
    ordersSnap?.docs.forEach((d) => {
      const data = d.data() as any;
      pushDiscoveredUser({
        userId: data.userId,
        email: data.customerEmail || data.email,
        displayName: data.customerName || data.buyerName,
        lastSeenAt: data.updatedAt || data.createdAt,
        createdAt: data.createdAt,
      });
    });
    enrollmentsSnap?.docs.forEach((d) => {
      const data = d.data() as any;
      pushDiscoveredUser({
        userId: data.userId,
        email: data.email,
        displayName: data.displayName,
        photoDataUrl: data.photoDataUrl,
        lastSeenAt: data.updatedAt || data.createdAt,
        createdAt: data.createdAt,
      });
    });
    affiliatesSnap?.docs.forEach((d) => {
      const data = d.data() as any;
      pushDiscoveredUser({
        userId: data.userId,
        email: data.email,
        displayName: data.name || data.displayName,
        lastSeenAt: data.updatedAt || data.createdAt,
        createdAt: data.createdAt,
      });
    });
    partnershipsSnap?.docs.forEach((d) => {
      const data = d.data() as any;
      pushDiscoveredUser({
        userId: data.userId,
        email: data.email,
        displayName: data.contactName || data.organization,
        lastSeenAt: data.updatedAt || data.createdAt,
        createdAt: data.createdAt,
      });
    });

    const { users } = deduplicateAndNormalizeProfiles(
      rawProfiles,
      adminsMap,
      currentUid,
      currentEmail,
      false
    );

    // Deterministic sort: online first, newest activity first, stable userId tie-breaker
    users.sort((a, b) => {
      const aOnline = isTimestampOnline(a.lastSeenAt) ? 1 : 0;
      const bOnline = isTimestampOnline(b.lastSeenAt) ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      const aMs = Date.parse(a.lastSeenAt || a.lastLoginAt || a.createdAt || '') || 0;
      const bMs = Date.parse(b.lastSeenAt || b.lastLoginAt || b.createdAt || '') || 0;
      if (aMs !== bMs) return bMs - aMs;
      return String(a.userId || '').localeCompare(String(b.userId || ''));
    });

    const onlineCount = users.filter((u) => isTimestampOnline(u.lastSeenAt)).length;
    const onlineMembers = users
      .filter((u) => isTimestampOnline(u.lastSeenAt))
      .map((u) => ({
        userId: u.userId,
        email: u.email,
        displayName: u.displayName,
        photoDataUrl: u.photoDataUrl || '',
        role: u.role,
        activeGroupId: 'geral',
        online: true,
        lastSeenAt: u.lastSeenAt,
      }));

    const orders = ordersSnap ? ordersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) : [];
    const invoices = orders
      .map((o: any) => o.invoice)
      .filter((inv: any) => inv && typeof inv === 'object');
    const partnerships = partnershipsSnap ? partnershipsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) : [];
    const affiliates = affiliatesSnap ? affiliatesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) : [];
    const affiliateSales = affiliateSalesSnap ? affiliateSalesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) : [];
    const reports = reportsSnap ? reportsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) : [];
    const feeds = feedsSnap ? feedsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) : [];
    const rawAdminGroups: ChatGroup[] =
      groupsSnap && groupsSnap.size > 0
        ? groupsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))
        : [];
    const chatGroups = mergeWithDefaultChatGroups(rawAdminGroups);
    const paidCourses = coursesSnap ? coursesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) : [];
    const courseEnrollments = enrollmentsSnap ? enrollmentsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) : [];
    const trainerAppointments = appointmentsSnap ? appointmentsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) : [];
    const supportThreads = supportSnap ? supportSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) : [];

    const affiliateStatsByCode: Record<
      string,
      { totalSalesCount: number; totalUnitsSold: number; totalRevenueKz: number; totalCommissionKz: number }
    > = {};
    for (const s of affiliateSales as any[]) {
      const code = String(s.affiliateCode || '').trim();
      if (!code) continue;
      if (!affiliateStatsByCode[code]) {
        affiliateStatsByCode[code] = {
          totalSalesCount: 0,
          totalUnitsSold: 0,
          totalRevenueKz: 0,
          totalCommissionKz: 0,
        };
      }
      affiliateStatsByCode[code].totalSalesCount += 1;
      affiliateStatsByCode[code].totalUnitsSold += Number(s.totalQuantity || 0);
      affiliateStatsByCode[code].totalRevenueKz += Number(s.totalSaleKz || 0);
      affiliateStatsByCode[code].totalCommissionKz += Number(s.totalCommissionKz || 0);
    }

    const overview = {
      role,
      metrics: {
        totalUsers: users.length,
        onlineNow: onlineCount,
        totalOrders: orders.length,
        openReports: reports.filter((r: any) => r.status === 'open').length,
        antiObscenityAlerts: reports.filter((r: any) => r.type === 'anti_obscenity' && r.status === 'open').length,
        totalFeeds: feeds.length,
        totalGroups: chatGroups.length,
        totalMessages: 0,
        customProductsCount: Array.isArray(catalog.customProducts) ? catalog.customProducts.length : 0,
        editedProductsCount: catalog.productOverrides ? Object.keys(catalog.productOverrides).length : 0,
        partnershipsCount: partnerships.length,
        affiliatesCount: affiliates.length,
        affiliateSalesCount: affiliateSales.length,
        paidCoursesCount: paidCourses.length,
        pendingEnrollments: courseEnrollments.filter((e: any) => e.status === 'pending').length,
        invoicesCount: invoices.length,
        unreadSupportThreads: supportThreads.filter((t: any) => (t.unreadForAdmin || 0) > 0).length,
      },
      maintenance: settings.maintenance || {
        enabled: false,
        messagePt: 'A plataforma AllvaTronics está temporariamente em manutenção para melhorias técnicas. Voltamos em breve.',
        messageEn: 'The AllvaTronics platform is temporarily undergoing maintenance for technical upgrades. We will be back shortly.',
        updatedBy: SUPER_ADMIN_EMAIL,
        updatedAt: new Date().toISOString(),
      },
      admins: Array.from(adminsMap.values()),
      users,
      onlineMembers,
      discoveredLegacyProfiles,
      readWarnings,
      reports,
      orders,
      invoices,
      partnerships,
      affiliates,
      affiliateSales,
      affiliateStatsByCode,
      affiliateCategoryCommissions: {
        ...DEFAULT_CATEGORY_COMMISSIONS,
        ...(settings.affiliateCategoryCommissions || {}),
      },
      bankSettings: settings.bankSettings || DEFAULT_BANK_SETTINGS,
      provinceDeliverySettings: Array.isArray(settings.provinceDeliverySettings)
        ? settings.provinceDeliverySettings
        : DEFAULT_PROVINCE_DELIVERY_SETTINGS,
      feeds,
      chatGroups,
      paidCourses,
      courseEnrollments,
      trainerAppointments,
    };
    cachedAdminOverview = { data: overview, ts: Date.now() };
    return overview;
  } catch (err) {
    console.warn('[firestoreStore] loadAdminOverviewFromFirestore error:', err);
    return cachedAdminOverview?.data || null;
  }
}

/* ========================================================================== */
/* Profile deduplication, admin helpers & bounded real-time subscriptions     */
/* ========================================================================== */

const cleanedDuplicateProfileIds = new Set<string>();

export async function deleteStoreProfileFromFirestore(profileId: string): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser || !profileId) return false;
  try {
    await deleteDoc(doc(db, 'store_profiles', safeDocId(profileId)));
    invalidateAdminCache();
    return true;
  } catch (err) {
    console.warn('[firestoreStore] deleteStoreProfileFromFirestore error:', err);
    return false;
  }
}

export async function toggleBanUserInFirestore(
  profileId: string,
  banned: boolean
): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser || !profileId) return false;
  try {
    await setDoc(
      doc(db, 'store_profiles', safeDocId(profileId)),
      { banned, updatedAt: serverTimestamp() },
      { merge: true }
    );
    invalidateAdminCache();
    return true;
  } catch (err) {
    console.warn('[firestoreStore] toggleBanUserInFirestore error:', err);
    return false;
  }
}

function deduplicateAndNormalizeProfiles(
  rawDocs: Array<{ docId: string; data: any }>,
  adminsMap: Map<string, any>,
  currentUid: string,
  currentEmail: string,
  cleanupAsSuperAdmin: boolean
) {
  type NormalizedProfile = {
    docId: string;
    userId: string;
    email: string;
    displayName: string;
    bio: string;
    photoDataUrl: string;
    role: AdminRole;
    banned: boolean;
    lastSeenAt: string;
    lastLoginAt: string;
    createdAt: string;
    isIncomplete: boolean;
  };

  const normalized: NormalizedProfile[] = rawDocs.map(({ docId, data }) => {
    const uid = String(data?.userId || data?.uid || docId).trim();
    const resolvedEmail = String(
      data?.email || (uid === currentUid || docId === currentUid ? currentEmail : '')
    )
      .trim()
      .toLowerCase();
    const rawName = String(data?.displayName || data?.name || '').trim();
    const adminMatch = resolvedEmail ? adminsMap.get(resolvedEmail) : null;
    const resolvedRole: AdminRole = isSuperAdminEmail(resolvedEmail)
      ? 'super_admin'
      : adminMatch?.role || 'user';
    const lastSeenAt =
      toIsoStringSafe(data?.lastSeenAt) ||
      toIsoStringSafe(data?.updatedAt) ||
      toIsoStringSafe(data?.createdAt) ||
      '';
    const lastLoginAt =
      toIsoStringSafe(data?.lastLoginAt) ||
      lastSeenAt ||
      toIsoStringSafe(data?.createdAt) ||
      '';
    const displayName = rawName || (resolvedEmail ? resolvedEmail.split('@')[0] : 'Maker');
    return {
      docId,
      userId: uid,
      email: resolvedEmail,
      displayName,
      bio: data?.bio || '',
      photoDataUrl: data?.photoDataUrl || '',
      role: resolvedRole,
      banned: Boolean(data?.banned),
      lastSeenAt,
      lastLoginAt,
      createdAt: toIsoStringSafe(data?.createdAt) || '',
      isIncomplete: !resolvedEmail || !rawName || rawName === 'Maker',
    };
  });

  const staleIds: string[] = [];

  const mergeProfileFields = (
    primary: NormalizedProfile,
    secondary: NormalizedProfile
  ): NormalizedProfile => {
    const pSeen = Date.parse(primary.lastSeenAt || '') || 0;
    const sSeen = Date.parse(secondary.lastSeenAt || '') || 0;
    const pLogin = Date.parse(primary.lastLoginAt || '') || 0;
    const sLogin = Date.parse(secondary.lastLoginAt || '') || 0;
    const pCreated = Date.parse(primary.createdAt || '') || 0;
    const sCreated = Date.parse(secondary.createdAt || '') || 0;
    const pickName = (a: string, b: string) =>
      a && a !== 'Maker' && a !== 'Utilizador' ? a : b && b !== 'Maker' && b !== 'Utilizador' ? b : a || b || 'Maker';
    const mergedEmail = primary.email || secondary.email;
    const mergedName = pickName(primary.displayName, secondary.displayName);
    const adminMatch = mergedEmail ? adminsMap.get(mergedEmail) : null;
    const mergedRole: AdminRole = isSuperAdminEmail(mergedEmail)
      ? 'super_admin'
      : adminMatch?.role || (primary.role !== 'user' ? primary.role : secondary.role);
    return {
      ...primary,
      email: mergedEmail,
      displayName: mergedName,
      bio: primary.bio || secondary.bio,
      photoDataUrl: primary.photoDataUrl || secondary.photoDataUrl,
      role: mergedRole,
      banned: primary.banned || secondary.banned,
      lastSeenAt: sSeen > pSeen ? secondary.lastSeenAt : primary.lastSeenAt,
      lastLoginAt: sLogin > pLogin ? secondary.lastLoginAt : primary.lastLoginAt,
      createdAt:
        pCreated && sCreated
          ? sCreated < pCreated
            ? secondary.createdAt
            : primary.createdAt
          : primary.createdAt || secondary.createdAt,
      isIncomplete: !mergedEmail || mergedName === 'Maker',
    };
  };

  // 1) Deduplicate by lowercase email keeping & merging the richest fields
  const byEmail = new Map<string, NormalizedProfile>();
  const withoutEmail: NormalizedProfile[] = [];
  const scoreProfile = (p: NormalizedProfile) => {
    const ts = Date.parse(p.lastSeenAt || p.lastLoginAt || p.createdAt || '') || 0;
    const currentBonus = p.docId === currentUid || p.userId === currentUid ? 1 : 0;
    return { ts, currentBonus };
  };

  for (const p of normalized) {
    if (!p.email) {
      withoutEmail.push(p);
      continue;
    }
    const existing = byEmail.get(p.email);
    if (!existing) {
      byEmail.set(p.email, p);
      continue;
    }
    const ps = scoreProfile(p);
    const es = scoreProfile(existing);
    const keepNew =
      ps.ts > es.ts || (ps.ts === es.ts && ps.currentBonus > es.currentBonus);
    if (keepNew) {
      staleIds.push(existing.docId);
      byEmail.set(p.email, mergeProfileFields(p, existing));
    } else {
      staleIds.push(p.docId);
      byEmail.set(p.email, mergeProfileFields(existing, p));
    }
  }

  // 2) Merge orphan profiles without email into matching verified profile by userId,
  //    or keep them visible with isIncomplete: true so zero unique users disappear!
  const emailByUid = new Map<string, string>();
  for (const [em, prof] of byEmail.entries()) {
    const uidKey = String(prof.userId || '').trim();
    if (uidKey) emailByUid.set(uidKey, em);
  }
  const keptNoEmailByUid = new Map<string, NormalizedProfile>();
  for (const orphan of withoutEmail) {
    const uidKey = String(orphan.userId || orphan.docId || '').trim();
    if (!uidKey) continue;
    const matchedEmail = emailByUid.get(uidKey);
    if (matchedEmail) {
      const existing = byEmail.get(matchedEmail);
      if (existing) {
        byEmail.set(matchedEmail, mergeProfileFields(existing, orphan));
      }
      staleIds.push(orphan.docId);
      continue;
    }
    const prev = keptNoEmailByUid.get(uidKey);
    if (!prev) {
      keptNoEmailByUid.set(uidKey, { ...orphan, isIncomplete: true });
    } else {
      const ps = scoreProfile(orphan);
      const es = scoreProfile(prev);
      keptNoEmailByUid.set(
        uidKey,
        ps.ts > es.ts
          ? { ...mergeProfileFields(orphan, prev), isIncomplete: true }
          : { ...mergeProfileFields(prev, orphan), isIncomplete: true }
      );
    }
  }

  void cleanupAsSuperAdmin;

  const users = [...Array.from(byEmail.values()), ...Array.from(keptNoEmailByUid.values())].map(
    ({ docId: _ignored, ...u }) => u
  );
  return { users, staleIds };
}

export function subscribeFeedsFromFirestore(
  onUpdate: (feeds: CommunityFeedPost[]) => void
): () => void {
  if (!isFirestoreAvailable()) return () => {};
  try {
    const q = query(collection(db, 'community_feeds'), orderBy('createdAt', 'desc'), limit(30));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as any),
          authorName: SYSTEM_WELCOME_AUTHOR,
          authorPhoto: (d.data() as any)?.authorPhoto || SYSTEM_WELCOME_LOGO,
        })) as CommunityFeedPost[];
        if (cachedCommunitySnapshot) {
          cachedCommunitySnapshot = {
            data: { ...cachedCommunitySnapshot.data, feeds: list },
            ts: Date.now(),
          };
        }
        onUpdate(list);
      },
      () => {}
    );
  } catch {
    return () => {};
  }
}

export function subscribeChatGroupsFromFirestore(
  onUpdate: (groups: ChatGroup[]) => void
): () => void {
  if (!isFirestoreAvailable()) return () => {};
  try {
    const q = query(collection(db, 'chat_groups'), limit(30));
    return onSnapshot(
      q,
      (snap) => {
        const rawList = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as ChatGroup[];
        const list = mergeWithDefaultChatGroups(rawList);
        if (cachedCommunitySnapshot) {
          cachedCommunitySnapshot = {
            data: { ...cachedCommunitySnapshot.data, chatGroups: list },
            ts: Date.now(),
          };
        }
        onUpdate(list);
      },
      () => {}
    );
  } catch {
    return () => {};
  }
}

export function subscribeChatMessagesFromFirestore(
  groupId: string,
  onUpdate: (messages: ChatMessage[]) => void,
  groupNamePt?: string
): () => void {
  if (!isFirestoreAvailable() || !groupId) return () => {};
  try {
    const q = query(
      collection(db, 'chat_groups', safeDocId(groupId), 'messages'),
      orderBy('createdAt', 'asc'),
      limit(120)
    );
    return onSnapshot(
      q,
      (snap) => {
        const msgs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as ChatMessage[];
        onUpdate(ensureWelcomeMessageInList(groupId, msgs, groupNamePt));
      },
      () => {}
    );
  } catch {
    return () => {};
  }
}

export function subscribeAdminProfilesFromFirestore(
  adminsList: Array<{ email: string; role: AdminRole }>,
  onUpdate: (users: any[], onlineMembers: any[]) => void,
  legacyBaseline: Array<{ docId: string; data: any }> = []
): () => void {
  if (!isFirestoreAvailable() || !auth?.currentUser) return () => {};
  try {
    let liveStoreDocs: Array<{ docId: string; data: any }> = [];
    let liveUserDocs: Array<{ docId: string; data: any }> = [];

    const emitCombined = () => {
      if (!auth?.currentUser) return;
      const adminsMap = new Map<string, any>();
      for (const saEmail of SUPER_ADMIN_EMAILS) {
        adminsMap.set(saEmail, { email: saEmail, role: 'super_admin' });
      }
      for (const adm of adminsList || []) {
        const email = String(adm.email || '').trim().toLowerCase();
        if (email) {
          adminsMap.set(email, {
            email,
            role: isSuperAdminEmail(email) ? 'super_admin' : adm.role || 'admin',
          });
        }
      }
      const currentUid = auth.currentUser.uid;
      const currentEmail = String(auth.currentUser.email || '').trim().toLowerCase();
      const combinedDocs = [...liveStoreDocs, ...liveUserDocs, ...legacyBaseline];
      const { users } = deduplicateAndNormalizeProfiles(
        combinedDocs,
        adminsMap,
        currentUid,
        currentEmail,
        false
      );
      users.sort((a, b) => {
        const aOnline = isTimestampOnline(a.lastSeenAt) ? 1 : 0;
        const bOnline = isTimestampOnline(b.lastSeenAt) ? 1 : 0;
        if (aOnline !== bOnline) return bOnline - aOnline;
        const aMs = Date.parse(a.lastSeenAt || a.lastLoginAt || a.createdAt || '') || 0;
        const bMs = Date.parse(b.lastSeenAt || b.lastLoginAt || b.createdAt || '') || 0;
        if (aMs !== bMs) return bMs - aMs;
        return String(a.userId || '').localeCompare(String(b.userId || ''));
      });
      const onlineMembers = users
        .filter((u) => isTimestampOnline(u.lastSeenAt))
        .map((u) => ({
          userId: u.userId,
          email: u.email,
          displayName: u.displayName,
          photoDataUrl: u.photoDataUrl || '',
          role: u.role,
          activeGroupId: 'geral',
          online: true,
          lastSeenAt: u.lastSeenAt,
        }));
      onUpdate(users, onlineMembers);
    };

    const unsubProfiles = onSnapshot(
      query(collection(db, 'store_profiles'), limit(1000)),
      (snap) => {
        liveStoreDocs = snap.docs.map((d) => ({ docId: d.id, data: d.data() as any }));
        emitCombined();
      },
      () => {}
    );

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), limit(1000)),
      (snap) => {
        liveUserDocs = snap.docs.map((d) => {
          const data = d.data() as any;
          return {
            docId: d.id,
            data: {
              ...data,
              userId: data.uid || d.id,
              displayName: data.name || data.displayName || '',
              lastSeenAt: toIsoStringSafe(data.updatedAt) || toIsoStringSafe(data.createdAt),
              createdAt: toIsoStringSafe(data.createdAt),
            },
          };
        });
        emitCombined();
      },
      () => {}
    );

    return () => {
      unsubProfiles();
      unsubUsers();
    };
  } catch {
    return () => {};
  }
}

/* ========================================================================== */
/* Default 8 chat areas sync, public-safe online presence & courses fallback  */
/* ========================================================================== */

export function mergeWithDefaultChatGroups(groups: ChatGroup[]): ChatGroup[] {
  const byId = new Map<string, ChatGroup>();
  for (const def of DEFAULT_CHAT_GROUPS) {
    byId.set(def.id, { ...def });
  }
  for (const g of groups || []) {
    if (!g?.id) continue;
    const id = safeDocId(g.id);
    const existing = byId.get(id);
    const cleanDescPt =
      g.descriptionPt && !/weya\s*alberto/i.test(g.descriptionPt)
        ? g.descriptionPt
        : existing?.descriptionPt || `Espaço oficial AllvaTronics para ${g.namePt || id}.`;
    const cleanDescEn =
      g.descriptionEn && !/weya\s*alberto/i.test(g.descriptionEn)
        ? g.descriptionEn
        : existing?.descriptionEn || `Official AllvaTronics space for ${g.nameEn || g.namePt || id}.`;
    byId.set(id, {
      ...(existing || {}),
      ...g,
      id,
      descriptionPt: cleanDescPt,
      descriptionEn: cleanDescEn,
      createdBy: existing?.isSystem || g.isSystem ? SYSTEM_WELCOME_AUTHOR : g.createdBy || SYSTEM_WELCOME_AUTHOR,
    });
  }
  const ordered: ChatGroup[] = [];
  for (const def of DEFAULT_CHAT_GROUPS) {
    const merged = byId.get(def.id);
    if (merged) {
      ordered.push(merged);
      byId.delete(def.id);
    }
  }
  for (const custom of byId.values()) {
    ordered.push(custom);
  }
  return ordered;
}

let chatGroupsEnsureInFlight = false;

export async function ensureDefaultChatGroupsInFirestore(): Promise<void> {
  if (!isFirestoreAvailable() || !auth?.currentUser || chatGroupsEnsureInFlight) return;
  const email = String(auth.currentUser.email || '').trim().toLowerCase();
  if (!isSuperAdminEmail(email)) return;
  const key = `allva_chat_groups_v2_${activeFirebaseConfig.projectId}_${activeFirebaseConfig.firestoreDatabaseId}`;
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(key) === 'done') {
      return;
    }
  } catch {}
  chatGroupsEnsureInFlight = true;
  try {
    const existingSnap = await getDocs(query(collection(db, 'chat_groups'), limit(50))).catch(() => null);
    const existingIds = new Set<string>(existingSnap ? existingSnap.docs.map((d) => d.id) : []);
    let wroteAll = true;
    for (const grp of DEFAULT_CHAT_GROUPS) {
      if (!existingIds.has(grp.id)) {
        try {
          await setDoc(doc(db, 'chat_groups', grp.id), {
            ...grp,
            createdBy: SYSTEM_WELCOME_AUTHOR,
            isSystem: true,
          });
          await ensureGroupWelcomeMessageInFirestore(grp.id, grp.namePt);
        } catch {
          wroteAll = false;
        }
      }
    }
    if (wroteAll) {
      try {
        localStorage.setItem(key, 'done');
      } catch {}
      invalidateCommunityCache();
      invalidateAdminCache();
    }
  } catch {
    // Silent background auto-creation for missing standard areas
  } finally {
    chatGroupsEnsureInFlight = false;
  }
}

export function subscribeOnlinePresenceFromFirestore(
  onUpdate: (members: GroupMemberPresence[]) => void
): () => void {
  if (!isFirestoreAvailable()) return () => {};
  try {
    const q = query(collection(db, 'online_presence'), limit(60));
    return onSnapshot(
      q,
      (snap) => {
        const list: GroupMemberPresence[] = snap.docs
          .map((d) => {
            const data = d.data() as any;
            const lastSeenAt = toIsoStringSafe(data?.lastSeenAt);
            return {
              userId: String(data?.userId || d.id),
              email: '',
              displayName: String(data?.displayName || 'Maker').slice(0, 80),
              photoDataUrl: String(data?.photoDataUrl || ''),
              role: 'user' as AdminRole,
              activeGroupId: String(data?.activeGroupId || 'geral'),
              online: isTimestampOnline(lastSeenAt),
              lastSeenAt,
            };
          })
          .filter((m) => m.online);
        list.sort((a, b) => (Date.parse(b.lastSeenAt) || 0) - (Date.parse(a.lastSeenAt) || 0));
        onUpdate(list);
      },
      () => {}
    );
  } catch {
    return () => {};
  }
}

export async function loadCoursesFromFirestoreFallback(): Promise<{
  paidCourses: any[];
  enrollments: any[];
  appointments: any[];
} | null> {
  if (!isFirestoreAvailable()) return null;
  try {
    const [coursesSnap, enrollSnap, apptSnap] = await Promise.all([
      getDocs(query(collection(db, 'paid_courses'), limit(50))).catch(() => null),
      getDocs(query(collection(db, 'course_enrollments'), limit(80))).catch(() => null),
      getDocs(query(collection(db, 'trainer_appointments'), limit(80))).catch(() => null),
    ]);
    return {
      paidCourses: coursesSnap ? coursesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) : [],
      enrollments: enrollSnap ? enrollSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) : [],
      appointments: apptSnap ? apptSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) : [],
    };
  } catch {
    return null;
  }
}

/* ========================================================================== */
/* Offline presence beacon, live settings/commissions & private TOTP 2FA      */
/* ========================================================================== */

export async function markPresenceOfflineInFirestore(userId: string): Promise<void> {
  if (!isFirestoreAvailable() || !auth?.currentUser || !userId || userId === 'guest') return;
  const staleIso = new Date(Date.now() - ONLINE_HEARTBEAT_TTL_MS - 10_000).toISOString();
  try {
    await Promise.all([
      setDoc(
        doc(db, 'store_profiles', safeDocId(userId)),
        { lastSeenAt: staleIso, updatedAt: serverTimestamp() },
        { merge: true }
      ).catch(() => {}),
      deleteDoc(doc(db, 'online_presence', auth.currentUser.uid)).catch(() => {}),
    ]);
  } catch {}
}

export function subscribeSettingsFromFirestore(
  onUpdate: (settings: {
    maintenance?: MaintenanceState;
    affiliateCategoryCommissions?: Record<string, number>;
    bankSettings?: PaymentBankSettings;
    provinceDeliverySettings?: ProvinceDeliverySetting[];
    supportAiAutoReplyEnabled?: boolean;
  }) => void
): () => void {
  if (!isFirestoreAvailable()) return () => {};
  try {
    return onSnapshot(
      doc(db, 'allva_meta', 'settings'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data() || {};
        const nextCommissions = {
          ...DEFAULT_CATEGORY_COMMISSIONS,
          ...(d.affiliateCategoryCommissions || {}),
        };
        if (cachedCommunitySnapshot) {
          cachedCommunitySnapshot = {
            data: {
              ...cachedCommunitySnapshot.data,
              affiliateCategoryCommissions: nextCommissions,
              ...(d.maintenance ? { maintenance: d.maintenance } : {}),
              ...(d.bankSettings ? { bankSettings: d.bankSettings } : {}),
              ...(Array.isArray(d.provinceDeliverySettings)
                ? { provinceDeliverySettings: d.provinceDeliverySettings }
                : {}),
            },
            ts: Date.now(),
          };
        }
        onUpdate({
          maintenance: d.maintenance,
          affiliateCategoryCommissions: nextCommissions,
          bankSettings: d.bankSettings,
          provinceDeliverySettings: d.provinceDeliverySettings,
          supportAiAutoReplyEnabled:
            typeof d.supportAiAutoReplyEnabled === 'boolean'
              ? d.supportAiAutoReplyEnabled
              : undefined,
        });
      },
      () => {}
    );
  } catch {
    return () => {};
  }
}

export interface UserSecurity2FA {
  twoFactorEnabled: boolean;
  totpSecret: string;
  recoveryHashes: string[];
  updatedAt?: string;
}

export async function loadUserSecurityFromFirestore(
  uid?: string
): Promise<UserSecurity2FA | null> {
  const targetUid = uid || auth?.currentUser?.uid;
  if (!isFirestoreAvailable() || !targetUid) return null;
  try {
    const snap = await getDoc(doc(db, 'user_security', targetUid));
    if (!snap.exists()) {
      return { twoFactorEnabled: false, totpSecret: '', recoveryHashes: [] };
    }
    const d = snap.data() || {};
    return {
      twoFactorEnabled: Boolean(d.twoFactorEnabled),
      totpSecret: String(d.totpSecret || ''),
      recoveryHashes: Array.isArray(d.recoveryHashes) ? d.recoveryHashes : [],
      updatedAt: toIsoStringSafe(d.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function saveUserSecurityToFirestore(
  payload: UserSecurity2FA
): Promise<boolean> {
  const uid = auth?.currentUser?.uid;
  if (!isFirestoreAvailable() || !uid) return false;
  try {
    await setDoc(doc(db, 'user_security', uid), {
      userId: uid,
      twoFactorEnabled: Boolean(payload.twoFactorEnabled),
      totpSecret: String(payload.totpSecret || '').slice(0, 128),
      recoveryHashes: Array.isArray(payload.recoveryHashes)
        ? payload.recoveryHashes.slice(0, 16)
        : [],
      updatedAt: new Date().toISOString(),
    });
    return true;
  } catch (err) {
    console.warn('[firestoreStore] saveUserSecurityToFirestore error:', err);
    return false;
  }
}

/* =========================================================================
 * WebRTC Call Room Signaling & Access Control (Voice / Video / Conference)
 * Works seamlessly on both Vercel (serverless) and AI Studio.
 * ========================================================================= */

export type CallRoomMode = 'voz' | 'video' | 'conferencia';
export type CallRoomRole = 'student' | 'trainer' | 'admin';

export interface FirestoreCallParticipant {
  userId: string;
  displayName: string;
  role: CallRoomRole;
  mode: CallRoomMode;
  micEnabled: boolean;
  camEnabled: boolean;
  sharingScreen: boolean;
  joinedAt: string;
  lastSeenAt: string;
}

export interface FirestoreCallSignal {
  id: string;
  fromUserId: string;
  fromName: string;
  toUserId: string;
  type: 'offer' | 'answer' | 'ice';
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  createdAt: string;
}

export const CALL_PARTICIPANT_TTL_MS = 45_000;

export async function syncCallRoomAccessForEnrollmentInFirestore(params: {
  courseId: string;
  studentUserId: string;
  status: 'approved' | 'rejected' | 'revoked';
  enrollmentId?: string;
}): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return false;
  const cid = safeDocId(params.courseId);
  const uid = safeDocId(params.studentUserId);
  if (!cid || !uid || uid === 'guest') return false;
  try {
    const accessRef = doc(db, 'call_rooms', cid, 'access', uid);
    const payload: Record<string, any> = {
      courseId: cid,
      userId: uid,
      status: params.status === 'approved' ? 'approved' : 'revoked',
      role: 'student',
      updatedAt: new Date().toISOString(),
    };
    if (params.enrollmentId) {
      payload.enrollmentId = safeDocId(params.enrollmentId);
    }
    await setDoc(accessRef, payload, { merge: true });
    if (params.status !== 'approved') {
      await deleteDoc(doc(db, 'call_rooms', cid, 'participants', uid)).catch(() => {});
    }
    return true;
  } catch (err) {
    console.warn('[firestoreStore] syncCallRoomAccessForEnrollmentInFirestore error:', err);
    return false;
  }
}

export async function ensureCallRoomAccessInFirestore(params: {
  courseId: string;
  isTrainerOrAdmin?: boolean;
  enrollmentId?: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!isFirestoreAvailable() || !auth?.currentUser) {
    return { ok: false, error: 'Inicie sessão autenticada para entrar na sala.' };
  }
  if (params.isTrainerOrAdmin) {
    return { ok: true };
  }
  const cid = safeDocId(params.courseId);
  const uid = auth.currentUser.uid;
  try {
    const accessRef = doc(db, 'call_rooms', cid, 'access', uid);
    const existing = await getDoc(accessRef).catch(() => null);
    if (existing?.exists() && existing.data()?.status === 'approved') {
      return { ok: true };
    }
    if (params.enrollmentId) {
      await setDoc(accessRef, {
        courseId: cid,
        userId: uid,
        status: 'approved',
        role: 'student',
        enrollmentId: safeDocId(params.enrollmentId),
        updatedAt: new Date().toISOString(),
      });
      return { ok: true };
    }
    return {
      ok: false,
      error: 'Acesso à sala exclusivo para alunos aprovados, formadores e admins.',
    };
  } catch (err: any) {
    console.warn('[firestoreStore] ensureCallRoomAccessInFirestore error:', err);
    return {
      ok: false,
      error: 'Sem permissão Firestore para esta sala. Confirme que a inscrição está aprovada.',
    };
  }
}

export async function upsertCallParticipantInFirestore(params: {
  courseId: string;
  displayName: string;
  role: CallRoomRole;
  mode: CallRoomMode;
  micEnabled: boolean;
  camEnabled: boolean;
  sharingScreen: boolean;
  joinedAt?: string;
}): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return false;
  const cid = safeDocId(params.courseId);
  const uid = auth.currentUser.uid;
  const nowIso = new Date().toISOString();
  try {
    await setDoc(
      doc(db, 'call_rooms', cid, 'participants', uid),
      {
        userId: uid,
        displayName: String(params.displayName || 'Participante').trim().slice(0, 80),
        role: params.role,
        mode: params.mode,
        micEnabled: Boolean(params.micEnabled),
        camEnabled: Boolean(params.camEnabled),
        sharingScreen: Boolean(params.sharingScreen),
        joinedAt: params.joinedAt || nowIso,
        lastSeenAt: nowIso,
      },
      { merge: true }
    );
    return true;
  } catch (err) {
    console.warn('[firestoreStore] upsertCallParticipantInFirestore error:', err);
    return false;
  }
}

export async function leaveCallParticipantInFirestore(courseId: string): Promise<void> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return;
  const cid = safeDocId(courseId);
  const uid = auth.currentUser.uid;
  try {
    await deleteDoc(doc(db, 'call_rooms', cid, 'participants', uid)).catch(() => {});
    const sentSnap = await getDocs(
      query(
        collection(db, 'call_rooms', cid, 'signals'),
        where('fromUserId', '==', uid),
        limit(50)
      )
    ).catch(() => null);
    if (sentSnap) {
      await Promise.all(sentSnap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
    }
  } catch {}
}

export function subscribeCallParticipantsFromFirestore(
  courseId: string,
  onUpdate: (participants: FirestoreCallParticipant[]) => void,
  onError?: (err: any) => void
): () => void {
  if (!isFirestoreAvailable() || !auth?.currentUser) return () => {};
  const cid = safeDocId(courseId);
  try {
    const q = query(collection(db, 'call_rooms', cid, 'participants'), limit(40));
    return onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        const rows: FirestoreCallParticipant[] = [];
        for (const docSnap of snap.docs) {
          const d = docSnap.data() || {};
          const lastMs = Date.parse(String(d.lastSeenAt || ''));
          if (Number.isFinite(lastMs) && now - lastMs > CALL_PARTICIPANT_TTL_MS) continue;
          rows.push({
            userId: String(d.userId || docSnap.id),
            displayName: String(d.displayName || 'Participante'),
            role:
              d.role === 'admin' || d.role === 'trainer' ? d.role : 'student',
            mode:
              d.mode === 'voz' || d.mode === 'conferencia' ? d.mode : 'video',
            micEnabled: d.micEnabled !== false,
            camEnabled: Boolean(d.camEnabled),
            sharingScreen: Boolean(d.sharingScreen),
            joinedAt: String(d.joinedAt || ''),
            lastSeenAt: String(d.lastSeenAt || ''),
          });
        }
        onUpdate(rows);
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  } catch (err) {
    if (onError) onError(err);
    return () => {};
  }
}

export async function sendCallSignalInFirestore(params: {
  courseId: string;
  toUserId: string;
  fromName: string;
  type: 'offer' | 'answer' | 'ice';
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}): Promise<boolean> {
  if (!isFirestoreAvailable() || !auth?.currentUser) return false;
  const cid = safeDocId(params.courseId);
  const uid = auth.currentUser.uid;
  const toUid = safeDocId(params.toUserId);
  if (!cid || !toUid || toUid === uid) return false;
  const signalId = `sig-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const payload: Record<string, any> = {
    fromUserId: uid,
    fromName: String(params.fromName || 'Participante').trim().slice(0, 80),
    toUserId: toUid,
    type: params.type,
    createdAt: new Date().toISOString(),
  };
  if ((params.type === 'offer' || params.type === 'answer') && params.sdp?.type) {
    payload.sdp = {
      type: String(params.sdp.type).slice(0, 20),
      sdp: String(params.sdp.sdp || '').slice(0, 60000),
    };
  }
  if (params.type === 'ice' && params.candidate) {
    payload.candidate = {
      candidate: String(params.candidate.candidate || '').slice(0, 1024),
      sdpMid: params.candidate.sdpMid != null ? String(params.candidate.sdpMid).slice(0, 64) : '',
      sdpMLineIndex:
        typeof params.candidate.sdpMLineIndex === 'number'
          ? params.candidate.sdpMLineIndex
          : 0,
    };
  }
  try {
    await setDoc(doc(db, 'call_rooms', cid, 'signals', signalId), payload);
    return true;
  } catch (err) {
    console.warn('[firestoreStore] sendCallSignalInFirestore error:', err);
    return false;
  }
}

export function subscribeIncomingCallSignalsFromFirestore(
  courseId: string,
  onSignal: (signal: FirestoreCallSignal) => void,
  onError?: (err: any) => void
): () => void {
  if (!isFirestoreAvailable() || !auth?.currentUser) return () => {};
  const cid = safeDocId(courseId);
  const uid = auth.currentUser.uid;
  try {
    const q = query(
      collection(db, 'call_rooms', cid, 'signals'),
      where('toUserId', '==', uid),
      limit(100)
    );
    return onSnapshot(
      q,
      (snap) => {
        for (const change of snap.docChanges()) {
          if (change.type !== 'added') continue;
          const d = change.doc.data() || {};
          const sigType = d.type;
          if (sigType !== 'offer' && sigType !== 'answer' && sigType !== 'ice') continue;
          onSignal({
            id: change.doc.id,
            fromUserId: String(d.fromUserId || ''),
            fromName: String(d.fromName || 'Participante'),
            toUserId: String(d.toUserId || uid),
            type: sigType,
            sdp: d.sdp
              ? { type: d.sdp.type as RTCSdpType, sdp: String(d.sdp.sdp || '') }
              : undefined,
            candidate: d.candidate
              ? {
                  candidate: String(d.candidate.candidate || ''),
                  sdpMid: d.candidate.sdpMid !== '' ? String(d.candidate.sdpMid) : null,
                  sdpMLineIndex:
                    typeof d.candidate.sdpMLineIndex === 'number'
                      ? d.candidate.sdpMLineIndex
                      : null,
                }
              : undefined,
            createdAt: String(d.createdAt || ''),
          });
          // Clean up consumed signal document to keep the room fast and low-cost
          deleteDoc(change.doc.ref).catch(() => {});
        }
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  } catch (err) {
    if (onError) onError(err);
    return () => {};
  }
}

/* ========================================================================== */
/* Isolated Help & Partnerships AI Assistant chat (help_assistant_chats)      */
/* ========================================================================== */

export interface HelpAssistantMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  createdAt?: string;
  routeTarget?: string;
}

const LS_HELP_ASSISTANT_PREFIX = 'allvatronics_help_ai_chat_';

export function getHelpAssistantLocalKey(uid: string): string {
  return `${LS_HELP_ASSISTANT_PREFIX}${uid || 'guest'}`;
}

export async function loadHelpAssistantChat(uid?: string): Promise<HelpAssistantMessage[]> {
  const key = getHelpAssistantLocalKey(uid || auth?.currentUser?.uid || 'guest');
  let localMsgs: HelpAssistantMessage[] = [];
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) localMsgs = parsed;
    }
  } catch {}

  const activeUid = uid || auth?.currentUser?.uid;
  if (!isFirestoreAvailable() || !activeUid || activeUid === 'guest' || !auth?.currentUser) {
    return localMsgs;
  }

  try {
    const snap = await getDoc(doc(db, 'help_assistant_chats', safeDocId(activeUid)));
    if (snap.exists()) {
      const remote = Array.isArray(snap.data()?.messages) ? snap.data().messages : [];
      if (remote.length >= localMsgs.length && remote.length > 0) {
        try {
          localStorage.setItem(key, JSON.stringify(remote.slice(-100)));
        } catch {}
        return remote as HelpAssistantMessage[];
      }
    }
  } catch {}
  return localMsgs;
}

export async function saveHelpAssistantChat(
  messages: HelpAssistantMessage[],
  uid?: string
): Promise<void> {
  const activeUid = uid || auth?.currentUser?.uid || 'guest';
  const key = getHelpAssistantLocalKey(activeUid);
  const sanitized = messages.slice(-100).map((m) => ({
    id: String(m.id || Date.now()),
    sender: m.sender === 'user' ? 'user' : 'ai',
    text: String(m.text || '').slice(0, 8000),
    ...(m.createdAt ? { createdAt: String(m.createdAt).slice(0, 40) } : {}),
    ...(m.routeTarget ? { routeTarget: String(m.routeTarget).slice(0, 60) } : {}),
  }));
  try {
    localStorage.setItem(key, JSON.stringify(sanitized));
  } catch {}

  if (!isFirestoreAvailable() || !auth?.currentUser || activeUid === 'guest' || auth.currentUser.uid !== activeUid) {
    return;
  }

  try {
    await setDoc(
      doc(db, 'help_assistant_chats', safeDocId(activeUid)),
      {
        context: 'help_partners',
        messages: sanitized,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('[firestoreStore] saveHelpAssistantChat (saved locally):', err);
  }
}
