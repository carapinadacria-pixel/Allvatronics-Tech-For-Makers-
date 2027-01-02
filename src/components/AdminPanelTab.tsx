import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Ban,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Database,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  GraduationCap,
  Hash,
  ImagePlus,
  LifeBuoy,
  Loader2,
  MapPin,
  MessageSquare,
  Package,
  Pencil,
  Percent,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Video,
  Wrench,
  X,
} from 'lucide-react';
import { AppLanguage } from '../store';
import { StoreCategory, StoreProduct, formatKZ } from '../data/storeCatalog';
import {
  AdminRecord,
  AdminRole,
  AffiliateSaleReport,
  ChatGroup,
  CommunityFeedPost,
  CourseEnrollmentRecord,
  DEFAULT_BANK_SETTINGS,
  DEFAULT_CATEGORY_COMMISSIONS,
  DEFAULT_PROVINCE_DELIVERY_SETTINGS,
  GroupMemberPresence,
  MaintenanceState,
  ModerationReport,
  OrderInvoiceData,
  PaidCourseRecord,
  PaymentBankSettings,
  ProvinceDeliverySetting,
  isSuperAdminEmail,
  SUPER_ADMIN_EMAIL,
  SupportThread,
  TrackedUser,
  TrainerAppointmentRecord,
} from '../lib/communityTypes';
import { auth } from '../firebase';
import { getAuthHeaders } from '../lib/authClient';
import {
  addCustomProductInFirestore,
  apiUrl,
  autoInitializeFirestoreOnceForSuperAdmin,
  createChatGroupInFirestore,
  createFeedInFirestore,
  createPaidCourseInFirestore,
  deleteAdminRoleInFirestore,
  deleteAffiliateFromFirestore,
  deleteChatGroupInFirestore,
  deleteChatMessageFromFirestore,
  deleteFeedFromFirestore,
  deleteOrHideProductInFirestore,
  updateFeedInFirestore,
  updateProductInFirestore,
  restoreProductInFirestore,
  getCachedAdminOverview,
  isApiUnavailableResponse,
  isTimestampOnline,
  loadAdminOverviewFromFirestore,
  loadAllSupportThreadsForAdmin,
  replySupportThreadAsAdmin,
  saveAdminRoleInFirestore,
  saveSettingsInFirestore,
  setSupportAiAutoReplyInFirestore,
  subscribeAdminProfilesFromFirestore,
  syncCallRoomAccessForEnrollmentInFirestore,
  toggleBanUserInFirestore,
  updateReportStatusInFirestore,
  updateSupportThreadStatusInFirestore,
} from '../lib/firestoreStore';
import { generateAffiliateSalePdf, generateInvoicePdf } from '../lib/invoicePdf';
import { formatChatDateTime } from '../lib/dateFormat';

interface AdminOverviewData {
  role: AdminRole;
  metrics: {
    totalUsers: number;
    onlineNow: number;
    totalOrders: number;
    openReports: number;
    antiObscenityAlerts: number;
    totalFeeds: number;
    totalGroups: number;
    totalMessages: number;
    customProductsCount: number;
    editedProductsCount: number;
    partnershipsCount: number;
    affiliatesCount: number;
    affiliateSalesCount?: number;
    paidCoursesCount: number;
    pendingEnrollments: number;
    invoicesCount: number;
    unreadSupportThreads?: number;
  };
  maintenance: MaintenanceState;
  admins: AdminRecord[];
  users: TrackedUser[];
  readWarnings?: string[];
  reports: ModerationReport[];
  orders: any[];
  invoices: OrderInvoiceData[];
  partnerships: any[];
  affiliates: any[];
  affiliateSales?: AffiliateSaleReport[];
  affiliateStatsByCode?: Record<
    string,
    {
      totalSalesCount: number;
      totalUnitsSold: number;
      totalRevenueKz: number;
      totalCommissionKz: number;
    }
  >;
  affiliateCategoryCommissions?: Record<string, number>;
  bankSettings?: PaymentBankSettings;
  provinceDeliverySettings?: ProvinceDeliverySetting[];
  onlineMembers?: GroupMemberPresence[];
  discoveredLegacyProfiles?: Array<{ docId: string; data: any }>;
  feeds: CommunityFeedPost[];
  chatGroups: ChatGroup[];
  paidCourses: PaidCourseRecord[];
  courseEnrollments: CourseEnrollmentRecord[];
  trainerAppointments: TrainerAppointmentRecord[];
}

function readCompressedImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas indisponível'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Imagem inválida'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Falha ao ler ficheiro'));
    reader.readAsDataURL(file);
  });
}

export function AdminPanelTab({
  language,
  userRole,
  allProducts,
  onlineMembers,
  onCatalogRefresh,
  onSettingsUpdated,
  onNotify,
}: {
  language: AppLanguage;
  userRole: AdminRole;
  allProducts: StoreProduct[];
  onlineMembers?: GroupMemberPresence[];
  onCatalogRefresh: () => Promise<void>;
  onSettingsUpdated?: (
    bankSettings: PaymentBankSettings,
    provinceDeliverySettings: ProvinceDeliverySetting[]
  ) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}) {
  const isEn = language === 'en';
  const isSuperAdmin = userRole === 'super_admin';

  const [section, setSection] = useState<
    'overview' | 'security' | 'support' | 'products' | 'community' | 'courses' | 'payments' | 'super'
  >('overview');
  const adminTabsRef = useRef<HTMLDivElement>(null);
  const scrollAdminTabs = (dir: -1 | 1) => {
    adminTabsRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };
  const [dbTable, setDbTable] = useState<'users' | 'orders' | 'invoices' | 'partnerships' | 'affiliates'>('users');
  const cachedInit = getCachedAdminOverview() as AdminOverviewData | null;
  const [loading, setLoading] = useState(!cachedInit);
  const [overview, setOverview] = useState<AdminOverviewData | null>(cachedInit);

  // Order details modal & invoice PDF download state
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);

  // Admin Support Chat & AI Quick-Reply toggle state
  const [supportThreads, setSupportThreads] = useState<SupportThread[]>([]);
  const [supportAiEnabled, setSupportAiEnabled] = useState(true);
  const [selectedSupportId, setSelectedSupportId] = useState<string | null>(null);
  const [supportReplyText, setSupportReplyText] = useState('');
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportSending, setSupportSending] = useState(false);
  const [supportTogglingAi, setSupportTogglingAi] = useState(false);
  const supportEndRef = useRef<HTMLDivElement>(null);

  // Silent one-time Firestore initialization for Super Admins (no manual button shown)
  useEffect(() => {
    if (!isSuperAdmin) return;
    autoInitializeFirestoreOnceForSuperAdmin().catch(() => {});
  }, [isSuperAdmin]);

  const fetchSupportThreads = async (silent = false) => {
    if (!silent) setSupportLoading(true);
    try {
      const fb = await loadAllSupportThreadsForAdmin();
      if (fb) {
        setSupportThreads(fb.threads);
        setSupportAiEnabled(fb.aiAutoReplyEnabled);
        setSelectedSupportId((prev) =>
          prev && fb.threads.some((t) => t.id === prev) ? prev : fb.threads[0]?.id || null
        );
      }
    } catch {
      // keep existing state if offline
    } finally {
      if (!silent) setSupportLoading(false);
    }
  };

  useEffect(() => {
    void fetchSupportThreads(true).catch(() => {});
    const onSupportEvent = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (typeof detail?.aiAutoReplyEnabled === 'boolean') {
        setSupportAiEnabled(detail.aiAutoReplyEnabled);
      }
      void fetchSupportThreads(true).catch(() => {});
    };
    window.addEventListener('allva:support-updated', onSupportEvent);
    return () => window.removeEventListener('allva:support-updated', onSupportEvent);
  }, []);

  useEffect(() => {
    if (section === 'support') {
      void fetchSupportThreads(false).catch(() => {});
    }
  }, [section]);

  const activeSupportThread = useMemo(
    () => supportThreads.find((t) => t.id === selectedSupportId) || supportThreads[0] || null,
    [supportThreads, selectedSupportId]
  );

  const unreadSupportCount = useMemo(
    () => supportThreads.filter((t) => (t.unreadForAdmin || 0) > 0 && t.status === 'open').length,
    [supportThreads]
  );

  useEffect(() => {
    if (section === 'support') {
      supportEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeSupportThread?.messages?.length, section]);

  const handleToggleSupportAi = async () => {
    const next = !supportAiEnabled;
    setSupportTogglingAi(true);
    try {
      const ok = await setSupportAiAutoReplyInFirestore(next);
      if (!ok) throw new Error('Failed to update AI mode.');
      setSupportAiEnabled(next);
      onNotify(
        next
          ? isEn
            ? 'AI quick-replies enabled for support chat.'
            : 'Respostas rápidas da IA ativadas no suporte.'
          : isEn
            ? 'AI quick-replies disabled. You will reply manually.'
            : 'Respostas rápidas da IA desativadas. Responderá manualmente.',
        'info'
      );
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to toggle AI.' : 'Erro ao alternar IA.'), 'error');
    } finally {
      setSupportTogglingAi(false);
    }
  };

  const handleSendSupportReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = supportReplyText.trim();
    if (!activeSupportThread || !text || supportSending) return;
    setSupportSending(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(
        apiUrl(`/api/admin/support/threads/${encodeURIComponent(activeSupportThread.id)}/reply`),
        {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        }
      );
      if (isApiUnavailableResponse(res)) {
        const updated = await replySupportThreadAsAdmin(activeSupportThread.id, text);
        if (!updated) throw new Error('Failed to send reply.');
        setSupportThreads((prev) =>
          prev
            .map((t) => (t.id === updated.id ? updated : t))
            .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
        );
        setSupportReplyText('');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to send reply.');
      if (data.thread) {
        setSupportThreads((prev) =>
          prev
            .map((t) => (t.id === data.thread.id ? data.thread : t))
            .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
        );
      }
      setSupportReplyText('');
      replySupportThreadAsAdmin(activeSupportThread.id, text).catch(() => {});
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to send reply.' : 'Erro ao enviar resposta.'), 'error');
    } finally {
      setSupportSending(false);
    }
  };

  const handleUpdateSupportStatus = async (threadId: string, status: 'open' | 'resolved') => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(
        apiUrl(`/api/admin/support/threads/${encodeURIComponent(threadId)}/status`),
        {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        }
      );
      if (isApiUnavailableResponse(res)) {
        const updated = await updateSupportThreadStatusInFirestore(threadId, status);
        if (!updated) throw new Error('Failed to update status.');
        setSupportThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      } else {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to update status.');
        if (data.thread) {
          setSupportThreads((prev) => prev.map((t) => (t.id === data.thread.id ? data.thread : t)));
        }
        updateSupportThreadStatusInFirestore(threadId, status).catch(() => {});
      }
      onNotify(
        status === 'resolved'
          ? isEn
            ? 'Ticket marked as resolved.'
            : 'Conversa marcada como resolvida.'
          : isEn
            ? 'Ticket reopened.'
            : 'Conversa reaberta.',
        'success'
      );
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to update status.' : 'Erro ao atualizar estado.'), 'error');
    }
  };

  // Super Admin Payments & Delivery Settings state
  const [bankForm, setBankForm] = useState<PaymentBankSettings>(DEFAULT_BANK_SETTINGS);
  const [provincesForm, setProvincesForm] = useState<ProvinceDeliverySetting[]>(
    DEFAULT_PROVINCE_DELIVERY_SETTINGS
  );
  const [provinceFilter, setProvinceFilter] = useState('');
  const [savingPayDelivery, setSavingPayDelivery] = useState(false);

  // Add Delivery Location state
  const [newProvName, setNewProvName] = useState('');
  const [newProvCity, setNewProvCity] = useState('');
  const [newProvSpot, setNewProvSpot] = useState('');
  const [newProvEta, setNewProvEta] = useState('2-5 dias úteis');
  const [newProvPrice, setNewProvPrice] = useState('3500');

  // In-app confirmation modal state (replaces window.confirm)
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  // Edit Feed modal state
  const [editingFeed, setEditingFeed] = useState<CommunityFeedPost | null>(null);
  const [editFeedTitle, setEditFeedTitle] = useState('');
  const [editFeedCaption, setEditFeedCaption] = useState('');
  const [editFeedCategory, setEditFeedCategory] = useState('');
  const [editFeedImage, setEditFeedImage] = useState('');
  const [savingEditFeed, setSavingEditFeed] = useState(false);

  // Admin Paid Course creation form state
  const [adminCourseTitle, setAdminCourseTitle] = useState('');
  const [adminCourseAreaId, setAdminCourseAreaId] = useState('eletronica_geral');
  const [adminCourseDesc, setAdminCourseDesc] = useState('');
  const [adminCourseLevel, setAdminCourseLevel] = useState('Intermédio');
  const [adminCourseDuration, setAdminCourseDuration] = useState('4 semanas');
  const [adminCoursePrice, setAdminCoursePrice] = useState('15000');
  const [adminCourseTrainer, setAdminCourseTrainer] = useState('');
  const [adminCourseCover, setAdminCourseCover] = useState('');
  const [adminCourseTrainerPhoto, setAdminCourseTrainerPhoto] = useState('');
  const [creatingAdminCourse, setCreatingAdminCourse] = useState(false);

  // Add Product State (AT-... SKU generated automatically; variants hold 10k, 100k, etc.)
  const [newProdName, setNewProdName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdStock, setNewProdStock] = useState('10');
  const [newProdCat, setNewProdCat] = useState<StoreCategory>('mcu_sensors');
  const [newProdCommPct, setNewProdCommPct] = useState('');
  const [newProdImage, setNewProdImage] = useState('');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdSpecs, setNewProdSpecs] = useState('');
  const [newProdVariants, setNewProdVariants] = useState<Array<{ label: string; priceKz: string }>>(
    []
  );
  const [savingNewProd, setSavingNewProd] = useState(false);
  const newProdFileRef = useRef<HTMLInputElement>(null);

  // Edit Product Modal State
  const [prodSearch, setProdSearch] = useState('');
  const [editingProd, setEditingProd] = useState<StoreProduct | null>(null);
  const [editSkuRef, setEditSkuRef] = useState('');
  const [editNamePt, setEditNamePt] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editCommPct, setEditCommPct] = useState('');
  const [editInStock, setEditInStock] = useState(true);
  const [editHidden, setEditHidden] = useState(false);
  const [editImage, setEditImage] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editSpecs, setEditSpecs] = useState('');
  const [editVariants, setEditVariants] = useState<Array<{ label: string; priceKz: string }>>([]);
  const [savingEditProd, setSavingEditProd] = useState(false);
  const editProdFileRef = useRef<HTMLInputElement>(null);

  // Category Affiliate Commissions (Super Admin ONLY)
  const [catCommissions, setCatCommissions] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(DEFAULT_CATEGORY_COMMISSIONS).map(([k, v]) => [k, String(v)])
    )
  );
  const [savingCatCommissions, setSavingCatCommissions] = useState(false);

  // Feeds & Groups State
  const [feedTitle, setFeedTitle] = useState('');
  const [feedCategory, setFeedCategory] = useState('Novidade');
  const [feedCaption, setFeedCaption] = useState('');
  const [feedImage, setFeedImage] = useState('');
  const [feedVideoUrl, setFeedVideoUrl] = useState('');
  const [uploadingFeedVideo, setUploadingFeedVideo] = useState(false);
  const [publishingFeed, setPublishingFeed] = useState(false);
  const feedFileRef = useRef<HTMLInputElement>(null);
  const feedVideoFileRef = useRef<HTMLInputElement>(null);

  const [groupNamePt, setGroupNamePt] = useState('');
  const [groupCat, setGroupCat] = useState('Engenharia');
  const [groupDesc, setGroupDesc] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);

  // Super Admin State
  const [roleEmail, setRoleEmail] = useState('');
  const [roleLevel, setRoleLevel] = useState<'admin' | 'super_admin' | 'formador'>('admin');
  const [savingRole, setSavingRole] = useState(false);
  const [maintMsgPt, setMaintMsgPt] = useState('');
  const [maintMsgEn, setMaintMsgEn] = useState('');
  const [savingMaint, setSavingMaint] = useState(false);

  const fetchOverview = async (force = false) => {
    if (!overview) setLoading(true);
    try {
      const data = await loadAdminOverviewFromFirestore(userRole, { force });
      if (!data) {
        throw new Error(
          isEn
            ? 'Could not read Firestore. Please verify sign-in and published rules in allvatronics-tech.'
            : 'Não foi possível ler o Firestore. Confirme o login e as regras publicadas em allvatronics-tech.'
        );
      }
      setOverview(data as AdminOverviewData);
      setMaintMsgPt(data.maintenance?.messagePt || '');
      setMaintMsgEn(data.maintenance?.messageEn || '');
      if (data.affiliateCategoryCommissions && typeof data.affiliateCategoryCommissions === 'object') {
        setCatCommissions(
          Object.fromEntries(
            Object.keys(DEFAULT_CATEGORY_COMMISSIONS).map((k) => [
              k,
              String(
                data.affiliateCategoryCommissions[k] ?? DEFAULT_CATEGORY_COMMISSIONS[k]
              ),
            ])
          )
        );
      }
      if (data.bankSettings && typeof data.bankSettings === 'object') {
        setBankForm(data.bankSettings);
      }
      if (Array.isArray(data.provinceDeliverySettings)) {
        setProvincesForm(data.provinceDeliverySettings);
      }
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to load Admin data.' : 'Erro ao carregar dados do Admin.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const liveOnlineList = useMemo(() => {
    const merged = new Map<string, GroupMemberPresence>();
    for (const m of overview?.onlineMembers || []) {
      if (m?.userId) merged.set(m.userId, m);
    }
    for (const m of onlineMembers || []) {
      if (m?.userId) merged.set(m.userId, m);
    }
    return Array.from(merged.values());
  }, [onlineMembers, overview?.onlineMembers]);

  const onlineUserIds = useMemo(
    () => new Set(liveOnlineList.map((o) => o.userId)),
    [liveOnlineList]
  );
  const onlineEmails = useMemo(
    () =>
      new Set(
        liveOnlineList
          .map((o) => (o.email || '').toLowerCase())
          .filter(Boolean)
      ),
    [liveOnlineList]
  );

  const isUserLiveOnline = (u: TrackedUser) => {
    if (isTimestampOnline(u.lastSeenAt)) return true;
    if (onlineUserIds.has(u.userId)) return true;
    if (u.email && onlineEmails.has(u.email.toLowerCase())) return true;
    return false;
  };

  const formatLastSeenLabel = (iso?: string) => {
    if (!iso) return isEn ? 'No activity yet' : 'Sem atividade';
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return isEn ? 'No activity yet' : 'Sem atividade';
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 80) return isEn ? 'Active now' : 'Ativo agora';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return isEn ? `${diffMin}m ago` : `há ${diffMin} min`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return isEn ? `${diffHr}h ago` : `há ${diffHr} h`;
    const diffDay = Math.floor(diffHr / 24);
    return isEn ? `${diffDay}d ago` : `há ${diffDay} d`;
  };

  const recentLoginsList = useMemo(() => {
    if (!overview?.users?.length) return [];
    return [...overview.users]
      .filter(
        (u) =>
          (u.role === 'super_admin' || u.role === 'admin') &&
          Boolean(u.lastLoginAt || u.lastSeenAt)
      )
      .sort((a, b) => {
        const aMs = Date.parse(a.lastLoginAt || a.lastSeenAt || '') || 0;
        const bMs = Date.parse(b.lastLoginAt || b.lastSeenAt || '') || 0;
        return bMs - aMs;
      })
      .slice(0, 8);
  }, [overview?.users]);

  const handleDownloadOrderInvoice = async (orderId: string) => {
    setDownloadingInvoiceId(orderId);
    try {
      const localMatch = overview?.invoices?.find((i) => i.invoiceNumber === orderId);
      if (localMatch) {
        await generateInvoicePdf(localMatch, bankForm);
        onNotify(isEn ? `Invoice ${orderId} downloaded as PDF!` : `Fatura ${orderId} descarregada em PDF!`, 'success');
        return;
      }
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/invoice`, {
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.invoice) {
        throw new Error(data.error || (isEn ? 'Invoice not found.' : 'Fatura não encontrada.'));
      }
      await generateInvoicePdf(data.invoice, bankForm);
      onNotify(isEn ? `Invoice ${orderId} downloaded as PDF!` : `Fatura ${orderId} descarregada em PDF!`, 'success');
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to download PDF invoice.' : 'Falha ao descarregar fatura PDF.'), 'error');
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  const handleSavePaymentDeliverySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSavingPayDelivery(true);
    try {
      const ok = await saveSettingsInFirestore({
        bankSettings: bankForm,
        provinceDeliverySettings: provincesForm,
      });
      if (!ok) {
        throw new Error(isEn ? 'Failed to save settings in Firestore.' : 'Erro ao guardar configurações no Firestore.');
      }
      if (onSettingsUpdated) {
        onSettingsUpdated(bankForm, provincesForm);
      }
      onNotify(
        isEn
          ? 'Bank details and delivery fees updated in Firestore!'
          : 'Coordenadas bancárias e preços de entrega atualizados no Firestore!',
        'success'
      );
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to save payment and delivery settings.' : 'Erro ao guardar pagamentos e entregas.'), 'error');
    } finally {
      setSavingPayDelivery(false);
    }
  };

  useEffect(() => {
    void fetchOverview().catch(() => {});
  }, []);

  // Live real-time listener for store_profiles merged with discovered legacy baseline so counts never oscillate
  useEffect(() => {
    if (!overview?.admins) return;
    const unsub = subscribeAdminProfilesFromFirestore(
      overview.admins,
      (liveUsers, liveOnlineMembers) => {
        setOverview((prev) =>
          prev
            ? {
                ...prev,
                users: liveUsers,
                onlineMembers: liveOnlineMembers,
                metrics: {
                  ...prev.metrics,
                  totalUsers: liveUsers.length,
                  onlineNow: liveOnlineMembers.length,
                },
              }
            : prev
        );
      },
      overview.discoveredLegacyProfiles || []
    );
    return () => unsub();
  }, [overview?.admins?.length, overview?.discoveredLegacyProfiles]);

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    if (!q) return allProducts;
    return allProducts.filter(
      (p) =>
        p.namePt.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        (p.skuRef || '').toLowerCase().includes(q) ||
        p.categoryLabelPt.toLowerCase().includes(q)
    );
  }, [allProducts, prodSearch]);

  const openEditProduct = (p: StoreProduct) => {
    setEditingProd(p);
    setEditSkuRef(p.skuRef || '');
    setEditNamePt(p.namePt);
    setEditPrice(String(p.priceKz));
    setEditStock(String(typeof p.stockCount === 'number' ? p.stockCount : 100));
    setEditCommPct(
      typeof p.affiliateCommissionPct === 'number' ? String(p.affiliateCommissionPct) : ''
    );
    setEditInStock(p.inStock !== false);
    setEditHidden(Boolean(p.hidden));
    setEditImage(p.imageUrl || '');
    setEditDesc(p.shortCaptionPt || '');
    setEditSpecs(Array.isArray(p.specs) ? p.specs.join(', ') : '');
    setEditVariants(
      Array.isArray(p.variants)
        ? p.variants.map((v) => ({
            label: v.label,
            priceKz: typeof v.priceKz === 'number' ? String(v.priceKz) : '',
          }))
        : []
    );
  };

  const computeMarginPreview = (
    priceRaw: string | number,
    commPctRaw: string,
    category: StoreCategory | string
  ) => {
    const priceKz = Number(priceRaw);
    const hasPrice = Number.isFinite(priceKz) && priceKz > 0;
    const catFallback =
      Number(catCommissions[category]) ||
      Number((DEFAULT_CATEGORY_COMMISSIONS as Record<string, number>)[category]) ||
      0;
    const hasCustomPct = commPctRaw.trim() !== '' && Number.isFinite(Number(commPctRaw));
    const effectivePct = hasCustomPct
      ? Math.max(0, Math.min(80, Number(commPctRaw)))
      : Math.max(0, Math.min(80, catFallback));
    const commissionKz = hasPrice ? Math.round((priceKz * effectivePct) / 100) : 0;
    const storeNetKz = hasPrice ? Math.max(0, Math.round(priceKz - commissionKz)) : 0;
    return {
      hasPrice,
      priceKz: hasPrice ? Math.round(priceKz) : 0,
      effectivePct,
      isDefaultPct: !hasCustomPct,
      commissionKz,
      storeNetKz,
    };
  };

  const formatProductWriteError = (err: any, fallbackPt: string, fallbackEn: string) => {
    const code = String(err?.code || '').toLowerCase();
    const msg = String(err?.message || '').toLowerCase();
    if (code.includes('permission-denied') || msg.includes('missing or insufficient permissions')) {
      return isEn
        ? 'Permission denied. Sign in with a verified Admin or Super Admin account.'
        : 'Permissão negada. Inicie sessão com uma conta Admin ou Super Admin verificada.';
    }
    if (msg.includes('exceeds the maximum allowed size') || code.includes('resource-exhausted')) {
      return isEn
        ? 'Product image is too large for the database. Use a smaller image or external URL.'
        : 'A imagem é demasiado grande para a base de dados. Use uma foto mais leve ou um URL.';
    }
    return err?.message || (isEn ? fallbackEn : fallbackPt);
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceKz = Number(newProdPrice);
    if (!newProdName.trim() || !priceKz || priceKz <= 0) {
      onNotify(isEn ? 'Enter a name and a valid price in AOA.' : 'Preencha o nome e um preço válido em AOA.', 'error');
      return;
    }
    setSavingNewProd(true);
    const catLabels: Record<string, { pt: string; en: string }> = {
      resistives: { pt: 'Resistivos & Opto', en: 'Resistives & Opto' },
      capacitors: { pt: 'Capacitores', en: 'Capacitors' },
      leds_displays: { pt: 'LEDs & Displays', en: 'LEDs & Displays' },
      semiconductors_ics: { pt: 'Semicondutores & CIs', en: 'Semiconductors & ICs' },
      mcu_sensors: { pt: 'Microcontroladores & Sensores', en: 'MCUs & Sensors' },
      boards_cables_kits: { pt: 'Placas, Cabos & Kits', en: 'Boards, Cables & Kits' },
    };
    const label = catLabels[newProdCat] || { pt: 'Componentes', en: 'Components' };
    try {
      const cleanedVariants = newProdVariants
        .map((v) => {
          const vLabel = v.label.trim();
          if (!vLabel) return null;
          const pVal = v.priceKz.trim() ? Number(v.priceKz) : undefined;
          return pVal && pVal > 0 ? { label: vLabel, priceKz: pVal } : { label: vLabel };
        })
        .filter(Boolean) as Array<{ label: string; priceKz?: number }>;

      const created = await addCustomProductInFirestore({
        namePt: newProdName.trim(),
        nameEn: newProdName.trim(),
        category: newProdCat,
        categoryLabelPt: label.pt,
        categoryLabelEn: label.en,
        priceKz,
        stockCount: Math.max(0, Number(newProdStock) || 0),
        inStock: Number(newProdStock) > 0,
        imageUrl: newProdImage.trim(),
        shortCaptionPt: newProdDesc.trim(),
        shortCaptionEn: newProdDesc.trim(),
        specs: newProdSpecs
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        variants: cleanedVariants,
        ...(isSuperAdmin && newProdCommPct.trim() !== '' && Number.isFinite(Number(newProdCommPct))
          ? { affiliateCommissionPct: Number(newProdCommPct) }
          : {}),
      });

      setNewProdName('');
      setNewProdPrice('');
      setNewProdStock('10');
      setNewProdCommPct('');
      setNewProdImage('');
      setNewProdDesc('');
      setNewProdSpecs('');
      setNewProdVariants([]);
      await Promise.all([onCatalogRefresh(), fetchOverview(true)]);
      onNotify(
        isEn
          ? `Product added to the store with code ${created?.skuRef || 'AT-...'}!`
          : `Produto adicionado à loja com código ${created?.skuRef || 'AT-...'}!`,
        'success'
      );
    } catch (err: any) {
      onNotify(
        formatProductWriteError(err, 'Erro ao adicionar produto.', 'Failed to add product.'),
        'error'
      );
    } finally {
      setSavingNewProd(false);
    }
  };

  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProd) return;
    setSavingEditProd(true);
    try {
      const cleanedVariants = editVariants
        .map((v) => {
          const vLabel = v.label.trim();
          if (!vLabel) return null;
          const pVal = v.priceKz.trim() ? Number(v.priceKz) : undefined;
          return pVal && pVal > 0 ? { label: vLabel, priceKz: pVal } : { label: vLabel };
        })
        .filter(Boolean) as Array<{ label: string; priceKz?: number }>;

      const patch: Record<string, any> = {
        skuRef: editSkuRef.trim(),
        namePt: editNamePt.trim() || editingProd.namePt,
        nameEn: editNamePt.trim() || editingProd.nameEn,
        priceKz: Number(editPrice) || editingProd.priceKz,
        stockCount: Math.max(0, Number(editStock) || 0),
        inStock: editInStock,
        hidden: editHidden,
        imageUrl: editImage.trim(),
        shortCaptionPt: editDesc.trim(),
        shortCaptionEn: editDesc.trim(),
        specs: editSpecs
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        variants: cleanedVariants,
      };
      const clearCommission = isSuperAdmin && editCommPct.trim() === '';
      if (isSuperAdmin && !clearCommission && Number.isFinite(Number(editCommPct))) {
        patch.affiliateCommissionPct = Number(editCommPct);
      }

      await updateProductInFirestore(editingProd.id, patch, { clearCommission });
      setEditingProd(null);
      await Promise.all([onCatalogRefresh(), fetchOverview(true)]);
      onNotify(isEn ? 'Product updated in real time!' : 'Produto atualizado em tempo real!', 'success');
    } catch (err: any) {
      onNotify(
        formatProductWriteError(err, 'Erro ao atualizar produto.', 'Failed to update product.'),
        'error'
      );
    } finally {
      setSavingEditProd(false);
    }
  };

  const handleSaveCategoryCommissions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || savingCatCommissions) return;
    setSavingCatCommissions(true);
    try {
      const parsed: Record<string, number> = {};
      for (const [k, v] of Object.entries(catCommissions)) {
        const n = Number(v);
        if (Number.isFinite(n) && n >= 0 && n <= 80) parsed[k] = n;
      }
      const ok = await saveSettingsInFirestore({
        affiliateCategoryCommissions: parsed,
      });
      if (!ok) {
        throw new Error(
          isEn
            ? 'Failed to save commissions to database.'
            : 'Falha ao guardar comissões na base de dados.'
        );
      }
      // Best-effort sync to Express backend if running locally
      try {
        const headers = await getAuthHeaders();
        await fetch('/api/admin/affiliate-commissions', {
          method: 'POST',
          headers,
          body: JSON.stringify({ commissions: parsed }),
        });
      } catch {}
      setOverview((prev) =>
        prev ? { ...prev, affiliateCategoryCommissions: parsed } : prev
      );
      await Promise.all([onCatalogRefresh(), fetchOverview(true)]);
      onNotify(
        isEn
          ? 'Affiliate commissions updated! Applies automatically to new invoices.'
          : 'Comissões de afiliados atualizadas! Aplicadas automaticamente às novas faturas.',
        'success'
      );
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to save commissions.' : 'Erro ao guardar comissões.'), 'error');
    } finally {
      setSavingCatCommissions(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteOrHideProductInFirestore(productId);
      setEditingProd((prev) => (prev && prev.id === productId ? null : prev));
      await Promise.all([onCatalogRefresh(), fetchOverview(true)]);
      onNotify(isEn ? 'Product removed/hidden from the store.' : 'Produto removido/ocultado da loja.', 'info');
    } catch (err: any) {
      onNotify(
        formatProductWriteError(err, 'Erro ao remover produto.', 'Failed to remove product.'),
        'error'
      );
    }
  };

  const handleRestoreProduct = async (productId: string) => {
    try {
      await restoreProductInFirestore(productId);
      setEditingProd((prev) => (prev && prev.id === productId ? null : prev));
      await Promise.all([onCatalogRefresh(), fetchOverview(true)]);
      onNotify(isEn ? 'Product restored and visible in the store!' : 'Produto restaurado e visível na loja!', 'success');
    } catch (err: any) {
      onNotify(
        formatProductWriteError(err, 'Erro ao restaurar produto.', 'Failed to restore product.'),
        'error'
      );
    }
  };

  const handleUploadFeedVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 45 * 1024 * 1024) {
      onNotify(isEn ? 'Video exceeds the 45 MB limit.' : 'O vídeo excede o limite de 45 MB.', 'error');
      return;
    }
    setUploadingFeedVideo(true);
    try {
      const headers = await getAuthHeaders();
      const mime = file.type || 'video/mp4';
      const res = await fetch('/api/media/upload-video', {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': mime,
          'x-video-mime': mime,
        },
        body: file,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.videoUrl) throw new Error(data.error || (isEn ? 'Failed to upload video.' : 'Falha ao enviar vídeo.'));
      setFeedVideoUrl(data.videoUrl);
      onNotify(isEn ? 'Video attached to the Feed post!' : 'Vídeo anexado à publicação do Feed!', 'success');
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to upload video.' : 'Erro ao carregar vídeo.'), 'error');
    } finally {
      setUploadingFeedVideo(false);
    }
  };

  const handlePublishFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedTitle.trim() || !feedCaption.trim()) return;
    setPublishingFeed(true);
    try {
      const userEmail = auth?.currentUser?.email || SUPER_ADMIN_EMAIL;
      const created = await createFeedInFirestore({
        id: `feed-${Date.now()}`,
        authorEmail: userEmail,
        authorName: 'AllvaTronics',
        title: feedTitle.trim(),
        category: feedCategory.trim() || (isEn ? 'Update' : 'Novidade'),
        caption: feedCaption.trim(),
        imageUrl: feedImage.trim(),
        ...(feedVideoUrl.trim() ? { videoUrl: feedVideoUrl.trim() } : {}),
        likes: [],
        comments: [],
        createdAt: new Date().toISOString(),
      });
      if (!created) throw new Error();
      setFeedTitle('');
      setFeedCaption('');
      setFeedImage('');
      setFeedVideoUrl('');
      await Promise.all([fetchOverview(true), onCatalogRefresh()]);
      onNotify(isEn ? 'Post published to shared Feed!' : 'Publicação lançada no Feed partilhado!', 'success');
    } catch {
      onNotify(isEn ? 'Failed to publish to Feed.' : 'Erro ao publicar no Feed.', 'error');
    } finally {
      setPublishingFeed(false);
    }
  };

  const handleDeleteFeed = async (feedId: string) => {
    const prevFeeds = overview?.feeds || [];
    setOverview((prev) =>
      prev
        ? {
            ...prev,
            feeds: prev.feeds.filter((f) => f.id !== feedId),
            metrics: { ...prev.metrics, totalFeeds: Math.max(0, prev.metrics.totalFeeds - 1) },
          }
        : prev
    );
    try {
      const ok = await deleteFeedFromFirestore(feedId);
      if (!ok) throw new Error();
      await Promise.all([fetchOverview(true), onCatalogRefresh()]);
      onNotify(isEn ? 'Feed post removed.' : 'Feed removido.', 'info');
    } catch {
      setOverview((prev) => (prev ? { ...prev, feeds: prevFeeds } : prev));
      onNotify(isEn ? 'Failed to remove post.' : 'Erro ao remover publicação.', 'error');
    }
  };

  const handleOpenEditFeed = (feed: CommunityFeedPost) => {
    setEditingFeed(feed);
    setEditFeedTitle(feed.title || '');
    setEditFeedCaption(feed.caption || '');
    setEditFeedCategory(feed.category || 'geral');
    setEditFeedImage(feed.imageUrl || '');
  };

  const handleSaveEditFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFeed || !editFeedTitle.trim()) return;
    setSavingEditFeed(true);
    try {
      const updates = {
        title: editFeedTitle.trim(),
        caption: editFeedCaption.trim(),
        category: editFeedCategory.trim() || 'geral',
        imageUrl: editFeedImage.trim(),
      };
      const ok = await updateFeedInFirestore(editingFeed.id, updates);
      if (!ok) throw new Error(isEn ? 'Failed to update feed post.' : 'Erro ao atualizar publicação.');
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              feeds: prev.feeds.map((f) =>
                f.id === editingFeed.id ? { ...f, ...updates } : f
              ),
            }
          : prev
      );
      setEditingFeed(null);
      await onCatalogRefresh();
      onNotify(isEn ? 'Feed post updated!' : 'Publicação atualizada!', 'success');
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to update feed post.' : 'Erro ao atualizar publicação.'), 'error');
    } finally {
      setSavingEditFeed(false);
    }
  };

  const handleRemoveAffiliate = async (affiliateId: string, fullName: string) => {
    const prevAffs = overview?.affiliates || [];
    setOverview((prev) =>
      prev
        ? {
            ...prev,
            affiliates: prev.affiliates.filter((a) => a.id !== affiliateId),
          }
        : prev
    );
    try {
      const ok = await deleteAffiliateFromFirestore(affiliateId);
      if (!ok) throw new Error(isEn ? 'Failed to remove affiliate.' : 'Erro ao remover afiliado.');
      await Promise.all([fetchOverview(true), onCatalogRefresh()]);
      onNotify(
        isEn ? `Affiliate ${fullName} removed.` : `Afiliado ${fullName} removido.`,
        'info'
      );
    } catch (err: any) {
      setOverview((prev) => (prev ? { ...prev, affiliates: prevAffs } : prev));
      onNotify(err?.message || (isEn ? 'Failed to remove affiliate.' : 'Erro ao remover afiliado.'), 'error');
    }
  };

  const handleAddDeliveryLocation = async () => {
    const pName = newProvName.trim();
    const pCity = newProvCity.trim();
    if (!pName || !pCity) {
      onNotify(isEn ? 'Fill province and city.' : 'Preencha o nome da província/local e a cidade.', 'error');
      return;
    }
    const spot = newProvSpot.trim() || `Centro de Entrega - ${pCity}`;
    const eta = newProvEta.trim() || '2-5 dias úteis';
    const nextRow: ProvinceDeliverySetting = {
      province: pName,
      region: 'Sul',
      hubCity: pCity,
      pickupSpotPt: spot,
      pickupSpotEn: spot,
      deliveryEtaPt: eta,
      deliveryEtaEn: eta,
      shippingKz: Math.max(0, Number(newProvPrice) || 0),
    };
    const nextList = [...provincesForm, nextRow];
    setProvincesForm(nextList);
    setNewProvName('');
    setNewProvCity('');
    setNewProvSpot('');
    setNewProvEta('2-5 dias úteis');
    setNewProvPrice('3500');
    const ok = await saveSettingsInFirestore({
      bankSettings: bankForm,
      provinceDeliverySettings: nextList,
    });
    if (ok) {
      if (onSettingsUpdated) onSettingsUpdated(bankForm, nextList);
      onNotify(isEn ? 'Delivery location added!' : 'Local de entrega adicionado!', 'success');
    } else {
      onNotify(isEn ? 'Added to draft — click Save to persist.' : 'Adicionado à lista — clique em Guardar para confirmar.', 'info');
    }
  };

  const handleDeleteDeliveryLocation = async (realIdx: number) => {
    const target = provincesForm[realIdx];
    const nextList = provincesForm.filter((_, idx) => idx !== realIdx);
    setProvincesForm(nextList);
    const ok = await saveSettingsInFirestore({
      bankSettings: bankForm,
      provinceDeliverySettings: nextList,
    });
    if (ok) {
      if (onSettingsUpdated) onSettingsUpdated(bankForm, nextList);
      onNotify(
        isEn ? `Location "${target?.province}" deleted.` : `Local "${target?.province}" apagado.`,
        'info'
      );
    } else {
      onNotify(isEn ? 'Removed from list — click Save.' : 'Removido da lista — clique em Guardar.', 'info');
    }
  };

  const handleAdminCreatePaidCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminCourseTitle.trim() || creatingAdminCourse) return;
    setCreatingAdminCourse(true);
    const areaLabels: Record<string, string> = {
      eletronica_geral: 'Eletrónica Geral',
      arduino_esp32: 'Arduino & ESP32',
      pcb_design: 'Design de PCB',
      robotica: 'Robótica & Automação',
      potencia: 'Eletrónica de Potência',
      telecomunicacoes: 'Telecomunicações & RF',
    };
    const areaLabel = areaLabels[adminCourseAreaId] || adminCourseAreaId;
    const payload = {
      title: adminCourseTitle.trim(),
      areaId: adminCourseAreaId,
      areaLabel,
      description: adminCourseDesc.trim(),
      levelLabel: adminCourseLevel.trim() || 'Intermédio',
      durationLabel: adminCourseDuration.trim() || '4 semanas',
      priceKz: Math.max(0, Number(adminCoursePrice) || 0),
      trainerName: adminCourseTrainer.trim() || 'Equipa AllvaTronics',
      trainerPhotoUrl: adminCourseTrainerPhoto.trim(),
      coverImageUrl: adminCourseCover.trim(),
    };
    try {
      let created = false;
      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/courses/paid', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data?.course) created = true;
        }
      } catch {
        created = false;
      }
      if (!created) {
        const fsCourse = await createPaidCourseInFirestore(payload);
        if (!fsCourse) {
          throw new Error(isEn ? 'Failed to create paid course.' : 'Falha ao criar curso pago.');
        }
      }
      setAdminCourseTitle('');
      setAdminCourseDesc('');
      setAdminCoursePrice('15000');
      setAdminCourseCover('');
      setAdminCourseTrainerPhoto('');
      onNotify(
        isEn ? 'Paid course created successfully!' : 'Curso pago criado e publicado com sucesso!',
        'success'
      );
      await fetchOverview(true);
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to create course.' : 'Erro ao criar curso pago.'), 'error');
    } finally {
      setCreatingAdminCourse(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupNamePt.trim()) return;
    setCreatingGroup(true);
    try {
      const slug = groupNamePt
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `grp-${Date.now()}`;
      const created = await createChatGroupInFirestore({
        id: slug,
        namePt: groupNamePt.trim(),
        nameEn: groupNamePt.trim(),
        category: groupCat.trim() || 'Científica',
        descriptionPt:
          groupDesc.trim() ||
          `Espaço oficial AllvaTronics para ${groupNamePt.trim()}.`,
        descriptionEn:
          groupDesc.trim() ||
          `Official AllvaTronics space for ${groupNamePt.trim()}.`,
        createdBy: 'AllvaTronics',
        createdAt: new Date().toISOString(),
      });
      if (!created) throw new Error();
      setGroupNamePt('');
      setGroupDesc('');
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              chatGroups: [
                ...prev.chatGroups.filter((g) => g.id !== created.id),
                created,
              ],
            }
          : prev
      );
      await Promise.all([fetchOverview(true), onCatalogRefresh()]);
      onNotify(isEn ? 'New scientific group created!' : 'Nova área científica criada!', 'success');
    } catch {
      onNotify(isEn ? 'Failed to create group.' : 'Erro ao criar área.', 'error');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    const prevGroups = overview?.chatGroups || [];
    setOverview((prev) =>
      prev
        ? {
            ...prev,
            chatGroups: prev.chatGroups.filter((g) => g.id !== groupId),
          }
        : prev
    );
    try {
      const ok = await deleteChatGroupInFirestore(groupId);
      if (!ok) throw new Error();
      await Promise.all([fetchOverview(true), onCatalogRefresh()]);
      onNotify(isEn ? 'Group removed.' : 'Área removida.', 'info');
    } catch {
      setOverview((prev) => (prev ? { ...prev, chatGroups: prevGroups } : prev));
      onNotify(isEn ? 'The General group cannot be removed.' : 'O grupo Geral não pode ser removido.', 'error');
    }
  };

  const handleResolveReport = async (id: string, status: 'resolved' | 'dismissed') => {
    setOverview((prev) =>
      prev
        ? {
            ...prev,
            reports: prev.reports.map((r) => (r.id === id ? { ...r, status } : r)),
          }
        : prev
    );
    try {
      const ok = await updateReportStatusInFirestore(id, status);
      if (!ok) throw new Error();
      await fetchOverview(true);
      onNotify(isEn ? 'Report status updated.' : 'Estado da denúncia atualizado.', 'success');
    } catch {
      await fetchOverview(true);
    }
  };

  const handleDeleteReportedMsg = async (groupId: string, msgId: string) => {
    try {
      const ok = await deleteChatMessageFromFirestore(groupId, msgId);
      if (!ok) throw new Error();
      onNotify(isEn ? 'Offensive message removed from the group.' : 'Mensagem ofensiva removida do grupo.', 'info');
    } catch {
      onNotify(isEn ? 'Failed to remove message.' : 'Erro ao remover mensagem.', 'error');
    }
  };

  const handleToggleBanUser = async (user: TrackedUser) => {
    if (isSuperAdminEmail(user.email)) return;
    const nextBanned = !user.banned;
    setOverview((prev) =>
      prev
        ? {
            ...prev,
            users: prev.users.map((u) =>
              u.userId === user.userId ? { ...u, banned: nextBanned } : u
            ),
          }
        : prev
    );
    try {
      const ok = await toggleBanUserInFirestore(user.userId, nextBanned);
      if (!ok) throw new Error();
      await fetchOverview(true);
      onNotify(
        user.banned
          ? isEn ? 'User reactivated.' : 'Utilizador reativado.'
          : isEn ? 'User suspended/removed.' : 'Utilizador removido/suspenso.',
        'info'
      );
    } catch {
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.userId === user.userId ? { ...u, banned: user.banned } : u
              ),
            }
          : prev
      );
      onNotify(isEn ? 'Failed to update user status.' : 'Erro ao atualizar estado do utilizador.', 'error');
    }
  };

  const handleAddRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleEmail.trim()) return;
    setSavingRole(true);
    try {
      const ok = await saveAdminRoleInFirestore(roleEmail.trim().toLowerCase(), roleLevel);
      if (!ok) throw new Error(isEn ? 'Permission denied by Firestore rules.' : 'Permissão negada pelas regras do Firestore.');
      setRoleEmail('');
      await fetchOverview(true);
      onNotify(isEn ? 'Admin permission updated!' : 'Permissão administrativa atualizada!', 'success');
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to add administrator.' : 'Erro ao adicionar administrador.'), 'error');
    } finally {
      setSavingRole(false);
    }
  };

  const handleRemoveRole = async (email: string) => {
    if (isSuperAdminEmail(email)) return;
    try {
      const ok = await deleteAdminRoleInFirestore(email);
      if (!ok) throw new Error();
      await fetchOverview(true);
      onNotify(isEn ? 'Administrator removed.' : 'Administrador removido.', 'info');
    } catch {}
  };

  const handleToggleMaintenance = async (enabled: boolean) => {
    setSavingMaint(true);
    try {
      const ok = await saveSettingsInFirestore({
        maintenance: {
          enabled,
          messagePt: maintMsgPt.trim(),
          messageEn: maintMsgEn.trim(),
          updatedBy: auth?.currentUser?.email || SUPER_ADMIN_EMAIL,
          updatedAt: new Date().toISOString(),
        },
      });
      if (!ok) throw new Error();
      await Promise.all([fetchOverview(true), onCatalogRefresh()]);
      onNotify(
        enabled
          ? isEn
            ? 'Maintenance mode ENABLED. Only administrators can sign in.'
            : 'Modo de manutenção ATIVADO. Apenas administradores podem entrar.'
          : isEn
          ? 'Platform reopened to the public.'
          : 'Plataforma reaberta ao público.',
        enabled ? 'info' : 'success'
      );
    } catch {
      onNotify(isEn ? 'Failed to update maintenance mode.' : 'Falha ao atualizar manutenção.', 'error');
    } finally {
      setSavingMaint(false);
    }
  };

  const handleAuthorizeTrainer = async (partnershipId: string) => {
    if (!isSuperAdmin) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(
        `/api/admin/partnerships/${encodeURIComponent(partnershipId)}/authorize-trainer`,
        { method: 'POST', headers }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || (isEn ? 'Failed to authorize instructor.' : 'Falha ao autorizar formador.'));
      await fetchOverview(true);
      onNotify(isEn ? 'Applicant authorized as a Paid Courses Instructor!' : 'Candidato autorizado como Formador de Cursos Pagos!', 'success');
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to authorize instructor.' : 'Erro ao autorizar formador.'), 'error');
    }
  };

  const handleReviewEnrollment = async (enrollmentId: string, status: 'approved' | 'rejected') => {
    if (!isSuperAdmin) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/courses/enrollments/${encodeURIComponent(enrollmentId)}/review`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || (isEn ? 'Failed to update enrollment.' : 'Falha ao atualizar inscrição.'));
      const reviewed = data?.enrollment || overview?.courseEnrollments?.find((e) => e.id === enrollmentId);
      if (reviewed?.courseId && reviewed?.userId) {
        await syncCallRoomAccessForEnrollmentInFirestore({
          courseId: reviewed.courseId,
          studentUserId: reviewed.userId,
          status,
          enrollmentId,
        });
      }
      await fetchOverview(true);
      onNotify(
        status === 'approved'
          ? isEn ? 'Enrollment approved and access unlocked!' : 'Inscrição aprovada e acesso desbloqueado!'
          : isEn ? 'Enrollment declined.' : 'Inscrição recusada.',
        status === 'approved' ? 'success' : 'info'
      );
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to review enrollment.' : 'Erro ao rever inscrição.'), 'error');
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!isSuperAdmin) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/courses/paid/${encodeURIComponent(courseId)}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || (isEn ? 'Failed to delete course.' : 'Falha ao apagar curso.'));
      await fetchOverview(true);
      onNotify(isEn ? 'Paid course permanently deleted.' : 'Curso pago apagado definitivamente.', 'info');
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to delete course.' : 'Erro ao apagar curso.'), 'error');
    }
  };

  const handleDeleteCourseVideo = async (courseId: string, videoId: string) => {
    if (!isSuperAdmin) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(
        `/api/courses/paid/${encodeURIComponent(courseId)}/videos/${encodeURIComponent(videoId)}`,
        { method: 'DELETE', headers }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || (isEn ? 'Failed to delete video.' : 'Falha ao apagar vídeo.'));
      await fetchOverview(true);
      onNotify(isEn ? 'Video removed from the course.' : 'Vídeo removido do curso.', 'info');
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to delete video.' : 'Erro ao apagar vídeo.'), 'error');
    }
  };

  const handleDeleteCourseExercise = async (courseId: string, exerciseId: string) => {
    if (!isSuperAdmin) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(
        `/api/courses/paid/${encodeURIComponent(courseId)}/exercises/${encodeURIComponent(exerciseId)}`,
        { method: 'DELETE', headers }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || (isEn ? 'Failed to delete exercise.' : 'Falha ao apagar exercício.'));
      await fetchOverview(true);
      onNotify(isEn ? 'Exercise removed from the course.' : 'Exercício removido do curso.', 'info');
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to delete exercise.' : 'Erro ao apagar exercício.'), 'error');
    }
  };

  if (loading && !overview) {
    return (
      <div className="py-20 flex items-center justify-center gap-2 text-slate-400 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
        <span>{isEn ? 'Loading Admin Console...' : 'A carregar painel administrativo real...'}</span>
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="p-8 rounded-2xl bg-[#16161c] border border-rose-500/40 text-rose-300 text-sm">
        {isEn
          ? 'Administrator access required.'
          : 'Acesso restrito a administradores autenticados.'}
      </div>
    );
  }

  const m = overview.metrics;

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#2d2d33] pb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>{isSuperAdmin ? 'Super Admin' : 'Admin'}</span>
          </div>
          <h1
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-2xl sm:text-3xl font-bold text-white"
          >
            {isEn ? 'AllvaTronics Admin Console' : 'Painel de Administração AllvaTronics'}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => fetchOverview(true)}
          className="px-4 py-2 rounded-xl bg-[#16161f] hover:bg-[#1f1f2b] border border-[#2d2d39] text-xs font-semibold text-slate-200 flex items-center gap-2 self-start md:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{isEn ? 'Refresh' : 'Atualizar'}</span>
        </button>
      </div>

      {/* Console Navigation Tabs with visible horizontal scroll & arrows */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => scrollAdminTabs(-1)}
          aria-label={isEn ? 'Scroll areas left' : 'Rolar áreas para a esquerda'}
          className="shrink-0 p-2 rounded-xl bg-[#16161c] hover:bg-[#1f1f2b] border border-[#2d2d36] text-slate-300 hover:text-white transition-colors cursor-pointer"
          title={isEn ? 'Scroll left' : 'Esquerda'}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div
          ref={adminTabsRef}
          className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto pb-2 custom-scrollbar scroll-smooth"
        >
          {[
            { id: 'overview', label: isEn ? 'Overview & DB' : 'Visão Geral & BD', icon: Database },
            {
              id: 'security',
              label: `${isEn ? 'Reports & Security' : 'Denúncias & Segurança'} (${m.openReports})`,
              icon: AlertTriangle,
            },
            {
              id: 'support',
              label: `${isEn ? 'Support (Chat)' : 'Suporte (Chat)'}${
                (unreadSupportCount || m.unreadSupportThreads || 0) > 0
                  ? ` (${unreadSupportCount || m.unreadSupportThreads || 0})`
                  : ''
              }`,
              icon: LifeBuoy,
            },
            { id: 'products', label: isEn ? 'Store Products' : 'Loja & Produtos', icon: Package },
            { id: 'community', label: isEn ? 'Feeds & Areas' : 'Feeds & Áreas', icon: Hash },
            {
              id: 'courses',
              label: `${isEn ? 'Courses & Trainers' : 'Cursos & Formadores'} (${m.pendingEnrollments || 0})`,
              icon: GraduationCap,
            },
            ...(isSuperAdmin
              ? [
                  {
                    id: 'payments',
                    label: isEn ? 'Payments & Delivery' : 'Pagamentos & Entregas',
                    icon: CreditCard,
                  },
                  { id: 'super', label: isEn ? 'Super Admin' : 'Super Admin & Manutenção', icon: Wrench },
                ]
              : []),
          ].map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={(e) => {
                  setSection(tab.id as any);
                  e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
                }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#16161c] border border-[#2d2d36] text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => scrollAdminTabs(1)}
          aria-label={isEn ? 'Scroll areas right' : 'Rolar áreas para a direita'}
          className="shrink-0 p-2 rounded-xl bg-[#16161c] hover:bg-[#1f1f2b] border border-[#2d2d36] text-slate-300 hover:text-white transition-colors cursor-pointer"
          title={isEn ? 'Scroll right' : 'Direita'}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* SECTION 1: Overview & Real Database Tables */}
      {section === 'overview' && (
        <div className="space-y-6">
          {Array.isArray(overview.readWarnings) && overview.readWarnings.length > 0 && (
            <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
              <span>
                {isEn
                  ? `Partial Firestore read warning (${overview.readWarnings.join(', ')}). Check published rules or refresh.`
                  : `Aviso de leitura parcial no Firestore (${overview.readWarnings.join(', ')}). Verifique as regras publicadas ou atualize.`}
              </span>
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: isEn ? 'Users' : 'Utilizadores', val: m.totalUsers, color: 'text-white' },
              {
                label: isEn ? 'Online Now' : 'Online Agora',
                val: liveOnlineList.length,
                color: 'text-emerald-400',
              },
              { label: isEn ? 'Open Reports' : 'Denúncias Abertas', val: m.openReports, color: 'text-amber-400' },
              { label: isEn ? 'Anti-Obscenity Alerts' : 'Alertas Anti-Obsceno', val: m.antiObscenityAlerts, color: 'text-rose-400' },
              { label: isEn ? 'Orders' : 'Encomendas', val: m.totalOrders, color: 'text-indigo-300' },
              { label: isEn ? 'Feed Posts' : 'Feeds Publicados', val: m.totalFeeds, color: 'text-white' },
              { label: isEn ? 'Tech Groups' : 'Grupos Técnicos', val: m.totalGroups, color: 'text-teal-300' },
              { label: isEn ? 'Chat Messages' : 'Mensagens no Chat', val: m.totalMessages, color: 'text-white' },
              { label: isEn ? 'Partnerships' : 'Parcerias', val: m.partnershipsCount, color: 'text-slate-200' },
              { label: isEn ? 'Affiliates' : 'Afiliados', val: m.affiliatesCount, color: 'text-slate-200' },
              { label: isEn ? 'Affiliate Sales' : 'Vendas Afiliados', val: m.affiliateSalesCount || 0, color: 'text-emerald-300' },
              { label: isEn ? 'Paid Courses' : 'Cursos Pagos', val: m.paidCoursesCount || 0, color: 'text-emerald-300' },
              { label: isEn ? 'Pending Enrollments' : 'Inscrições Pendentes', val: m.pendingEnrollments || 0, color: 'text-amber-300' },
              { label: isEn ? 'Invoices Issued' : 'Faturas Emitidas', val: m.invoicesCount || 0, color: 'text-indigo-300' },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="p-4 rounded-xl bg-[#14141c] border border-[#262632] space-y-1"
              >
                <div className="text-[11px] text-slate-400 truncate">{kpi.label}</div>
                <div className={`text-2xl font-mono tabular-nums font-bold ${kpi.color}`}>
                  {kpi.val}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-[#14141c] border border-[#262632] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#24242f] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Database className="w-4 h-4 text-emerald-400" />
                <span>{isEn ? 'Database' : 'Base de Dados'}</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {(['users', 'orders', 'invoices', 'partnerships', 'affiliates'] as const).map((tb) => (
                  <button
                    key={tb}
                    type="button"
                    onClick={() => setDbTable(tb)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      dbTable === tb
                        ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tb === 'users'
                      ? isEn
                        ? 'Users'
                        : 'Utilizadores'
                      : tb === 'orders'
                        ? isEn
                          ? 'Orders'
                          : 'Encomendas'
                        : tb === 'invoices'
                          ? isEn
                            ? 'Invoices'
                            : 'Faturas'
                          : tb === 'partnerships'
                            ? isEn
                              ? 'Partnerships'
                              : 'Parcerias'
                            : isEn
                              ? 'Affiliates'
                              : 'Afiliados'}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto overflow-y-auto max-h-[520px] custom-scrollbar">
              {dbTable === 'users' && (
                <div>
                  {recentLoginsList.length > 0 && (
                    <div className="px-4 py-3 border-b border-[#22222e] bg-[#101017] flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold text-slate-400 mr-1">
                        {isEn ? 'Admin Logins:' : "Logins Admin's:"}
                      </span>
                      {recentLoginsList.map((ru) => {
                        const ruOnline = isUserLiveOnline(ru);
                        return (
                          <span
                            key={`recent-${ru.userId}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#171722] border border-[#2a2a38] text-[11px] text-slate-200"
                            title={ru.email || ru.displayName}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                ruOnline ? 'bg-emerald-400' : 'bg-slate-500'
                              }`}
                            />
                            <span className="font-medium truncate max-w-[140px]">{ru.displayName}</span>
                            <span className="text-[10px] text-slate-400">
                              {ruOnline
                                ? 'Online'
                                : formatLastSeenLabel(ru.lastLoginAt || ru.lastSeenAt)}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                  <table className="w-full text-left text-xs min-w-[680px]">
                    <thead className="bg-[#0e0e14] text-slate-400 border-b border-[#24242f]">
                      <tr>
                        <th className="px-4 py-2.5">{isEn ? 'User' : 'Utilizador'}</th>
                        <th className="px-4 py-2.5">{isEn ? 'Email' : 'E-mail'}</th>
                        <th className="px-4 py-2.5">{isEn ? 'Role' : 'Cargo'}</th>
                        <th className="px-4 py-2.5">{isEn ? 'Presence / Last login' : 'Presença / Último login'}</th>
                        <th className="px-4 py-2.5">{isEn ? 'Account' : 'Conta'}</th>
                        <th className="px-4 py-2.5 text-right">{isEn ? 'Action' : 'Ação'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#20202b]">
                      {overview.users.map((u) => {
                        const live = isUserLiveOnline(u);
                        return (
                          <tr key={u.userId} className="hover:bg-[#191923]">
                            <td className="px-4 py-2.5 font-medium text-white">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span>{u.displayName}</span>
                                {u.isIncomplete && (
                                  <span className="inline-flex px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/35">
                                    {isEn ? 'Incomplete' : 'Incompleto'}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-2.5 font-mono text-slate-300">
                              {u.email || (
                                <span className="text-slate-500 text-[11px]" title={u.userId}>
                                  {`ID: ${u.userId.slice(0, 10)}…`}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  u.role === 'super_admin'
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                                    : u.role === 'admin'
                                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/35'
                                      : u.role === 'formador'
                                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                                        : 'text-slate-300'
                                }`}
                              >
                                {u.role === 'super_admin'
                                  ? 'Super Admin'
                                  : u.role === 'admin'
                                    ? 'Admin'
                                    : u.role === 'formador'
                                      ? isEn
                                        ? 'Trainer'
                                        : 'Formador'
                                      : isEn
                                        ? 'User'
                                        : 'user'}
                              </span>
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex flex-col gap-0.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                                    live ? 'text-emerald-400' : 'text-slate-400'
                                  }`}
                                >
                                  <span
                                    className={`w-2 h-2 rounded-full ${
                                      live ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                                    }`}
                                  />
                                  {live ? 'Online' : 'Offline'}
                                </span>
                                {!live && (
                                  <span className="text-[10px] text-slate-500">
                                    {formatLastSeenLabel(u.lastSeenAt || u.lastLoginAt)}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-2.5">
                              <span className={u.banned ? 'text-rose-400 font-semibold' : 'text-emerald-400'}>
                                {u.banned
                                  ? isEn
                                    ? 'Suspended'
                                    : 'Suspenso'
                                  : isEn
                                    ? 'Active'
                                    : 'Ativo'}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              {!isSuperAdminEmail(u.email) && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleBanUser(u)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                    u.banned
                                      ? 'bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30'
                                      : 'bg-rose-600/15 text-rose-300 hover:bg-rose-600/25'
                                  }`}
                                >
                                  {u.banned
                                    ? isEn
                                      ? 'Reactivate'
                                      : 'Reativar'
                                    : isEn
                                      ? 'Remove / Ban'
                                      : 'Remover / Banir'}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {dbTable === 'orders' && (
                <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-[#0e0e14] text-slate-400 border-b border-[#24242f]">
                    <tr>
                      <th className="px-4 py-2.5">{isEn ? 'Order # (PDF)' : 'Nº Encomenda (PDF)'}</th>
                      <th className="px-4 py-2.5">{isEn ? 'Customer (Details)' : 'Cliente (Detalhes)'}</th>
                      <th className="px-4 py-2.5">{isEn ? 'Province' : 'Província'}</th>
                      <th className="px-4 py-2.5">{isEn ? 'Payment' : 'Pagamento'}</th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#20202b]">
                    {overview.orders.map((o) => (
                      <tr key={o.id} className="hover:bg-[#191923]">
                        <td className="px-4 py-2.5 font-mono">
                          <button
                            type="button"
                            onClick={() => handleDownloadOrderInvoice(o.id)}
                            disabled={downloadingInvoiceId === o.id}
                            className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200 hover:underline font-semibold cursor-pointer disabled:opacity-50"
                            title="Descarregar fatura PDF"
                          >
                            {downloadingInvoiceId === o.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <FileDown className="w-3.5 h-3.5" />
                            )}
                            <span>{o.id}</span>
                          </button>
                        </td>
                        <td className="px-4 py-2.5">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(o)}
                            className="text-white hover:text-indigo-300 hover:underline font-medium cursor-pointer text-left"
                            title="Ver informações do cliente e encomenda"
                          >
                            {o.customerName}
                          </button>
                        </td>
                        <td className="px-4 py-2.5 text-slate-300">{o.province}</td>
                        <td className="px-4 py-2.5 text-slate-300">{o.paymentMethod}</td>
                        <td className="px-4 py-2.5 font-mono text-right text-emerald-400">
                          {formatKZ(o.totalKz)}
                        </td>
                      </tr>
                    ))}
                    {overview.orders.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                          Ainda sem encomendas registadas.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}

              {dbTable === 'invoices' && (
                <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-[#0e0e14] text-slate-400 border-b border-[#24242f]">
                    <tr>
                      <th className="px-4 py-2.5">Nº Fatura (PDF)</th>
                      <th className="px-4 py-2.5">Tipo</th>
                      <th className="px-4 py-2.5">Cliente</th>
                      <th className="px-4 py-2.5">Método</th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#20202b]">
                    {(overview.invoices || []).map((inv) => (
                      <tr key={inv.invoiceNumber} className="hover:bg-[#191923]">
                        <td className="px-4 py-2.5 font-mono">
                          <button
                            type="button"
                            onClick={() => generateInvoicePdf(inv, bankForm)}
                            className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200 hover:underline font-semibold cursor-pointer"
                            title="Descarregar fatura PDF"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>{inv.invoiceNumber}</span>
                          </button>
                        </td>
                        <td className="px-4 py-2.5 text-slate-300">
                          {inv.invoiceType === 'course' ? 'Curso Pago' : 'Loja'}
                        </td>
                        <td className="px-4 py-2.5 text-white">{inv.customerName}</td>
                        <td className="px-4 py-2.5 text-slate-300">
                          {inv.paymentMethod === 'express'
                            ? 'Express'
                            : inv.paymentMethod === 'iban_atlantico'
                              ? 'IBAN Atlântico'
                              : 'IBAN BAI'}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-right text-emerald-400">
                          {formatKZ(inv.totalKz)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {dbTable === 'partnerships' && (
                <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-[#0e0e14] text-slate-400 border-b border-[#24242f]">
                    <tr>
                      <th className="px-4 py-2.5">Instituição</th>
                      <th className="px-4 py-2.5">Tipo</th>
                      <th className="px-4 py-2.5">Província</th>
                      <th className="px-4 py-2.5">Contacto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#20202b]">
                    {overview.partnerships.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-2.5 text-white font-medium">{p.organization}</td>
                        <td className="px-4 py-2.5 text-slate-300">{p.partnerType}</td>
                        <td className="px-4 py-2.5 text-slate-300">{p.province}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-300">{p.phone} · {p.email}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {dbTable === 'affiliates' && (
                <div className="space-y-6">
                  <table className="w-full text-left text-xs min-w-[740px]">
                    <thead className="bg-[#0e0e14] text-slate-400 border-b border-[#24242f]">
                      <tr>
                        <th className="px-4 py-2.5">Nome</th>
                        <th className="px-4 py-2.5">Código</th>
                        <th className="px-4 py-2.5">Canal & Contacto</th>
                        <th className="px-4 py-2.5">Província</th>
                        <th className="px-4 py-2.5 text-right">Vendas</th>
                        <th className="px-4 py-2.5 text-right">Total Vendido</th>
                        <th className="px-4 py-2.5 text-right">Comissão</th>
                        <th className="px-4 py-2.5 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#20202b]">
                      {overview.affiliates.map((a) => {
                        const stats = overview.affiliateStatsByCode?.[a.affiliateCode] || {
                          totalSalesCount: 0,
                          totalUnitsSold: 0,
                          totalRevenueKz: 0,
                          totalCommissionKz: 0,
                        };
                        return (
                          <tr key={a.id} className="hover:bg-[#191923]">
                            <td className="px-4 py-2.5 text-white font-medium">{a.fullName}</td>
                            <td className="px-4 py-2.5 font-mono text-emerald-400 font-bold">
                              {a.affiliateCode}
                            </td>
                            <td className="px-4 py-2.5 text-slate-300">
                              {a.channel} · <span className="font-mono">{a.phone}</span>
                            </td>
                            <td className="px-4 py-2.5 text-slate-300">{a.province}</td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-white">
                              {stats.totalSalesCount} ({stats.totalUnitsSold} unid.)
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-400">
                              {formatKZ(stats.totalRevenueKz)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-indigo-300">
                              {formatKZ(stats.totalCommissionKz)}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({
                                    title: isEn ? 'Remove Affiliate' : 'Remover Afiliado',
                                    message: isEn
                                      ? `Are you sure you want to remove "${a.fullName}" (${a.affiliateCode})?`
                                      : `Tem a certeza que pretende remover o afiliado "${a.fullName}" (${a.affiliateCode})?`,
                                    confirmLabel: isEn ? 'Remove' : 'Remover',
                                    onConfirm: () => handleRemoveAffiliate(a.id, a.fullName),
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-[11px] font-semibold cursor-pointer"
                                title={isEn ? 'Remove affiliate' : 'Remover afiliado'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{isEn ? 'Remove' : 'Remover'}</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {(overview.affiliateSales || []).length > 0 && (
                    <div className="border-t border-[#24242f] p-4 space-y-3">
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <Award className="w-4 h-4 text-emerald-400" />
                        <span>
                          Relatórios de Vendas de Afiliados ({(overview.affiliateSales || []).length})
                        </span>
                      </div>
                      <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar">
                        {(overview.affiliateSales || []).map((sale) => (
                          <div
                            key={sale.id}
                            className="p-3 rounded-xl bg-[#0e0e14] border border-[#22222e] flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-bold text-emerald-400">
                                  {sale.saleNumber}
                                </span>
                                <span className="font-mono text-indigo-300 font-semibold">
                                  {sale.affiliateCode}
                                </span>
                                <span className="text-white font-semibold">{sale.affiliateName}</span>
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {sale.totalQuantity} componente(s) · Total:{' '}
                                <span className="font-mono text-emerald-300">
                                  {formatKZ(sale.totalSaleKz)}
                                </span>{' '}
                                · Comissão:{' '}
                                <span className="font-mono text-indigo-300">
                                  {formatKZ(sale.totalCommissionKz)}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => generateAffiliateSalePdf(sale)}
                              className="px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-500/40 text-indigo-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              <span>Descarregar PDF</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: Reports & Anti-Obscenity Security Queue */}
      {section === 'security' && (
        <div className="space-y-4 max-h-[560px] overflow-y-auto pr-1 custom-scrollbar">
          {overview.reports.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#14141c] border border-[#262632] text-center text-sm text-slate-400">
              {isEn ? 'No reports or security alerts.' : 'Sem denúncias nem alertas de segurança.'}
            </div>
          ) : (
            overview.reports.map((rep) => (
              <div
                key={rep.id}
                className="p-4 rounded-2xl bg-[#14141c] border border-[#262632] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-bold ${
                        rep.type === 'anti_obscenity' ? 'text-rose-400' : 'text-amber-400'
                      }`}
                    >
                      {rep.type === 'anti_obscenity'
                        ? isEn
                          ? 'Anti-Obscenity Alert'
                          : 'Alerta Anti-Obsceno'
                        : isEn
                          ? 'User Report'
                          : 'Denúncia de Utilizador'}
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-300 font-medium">{rep.reportedName}</span>
                    <span className="text-slate-500">·</span>
                    <span
                      className={`font-mono uppercase text-[10px] font-bold ${
                        rep.status === 'open'
                          ? 'text-amber-300'
                          : rep.status === 'resolved'
                            ? 'text-emerald-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {rep.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200">{rep.reason}</p>
                  <p className="text-[11px] font-mono text-slate-400 bg-[#0d0d13] border border-[#22222e] rounded-lg px-2.5 py-1.5">
                    {rep.excerpt}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {rep.targetType === 'chat_message' && rep.groupId && (
                    <button
                      type="button"
                      onClick={() => handleDeleteReportedMsg(rep.groupId!, rep.targetId)}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Delete Msg' : 'Apagar Msg'}</span>
                    </button>
                  )}
                  {!isSuperAdminEmail(rep.reportedEmail) && rep.reportedUserId !== 'guest' && (
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleBanUser({
                          userId: rep.reportedUserId,
                          email: rep.reportedEmail || '',
                          displayName: rep.reportedName,
                          role: 'user',
                          banned: false,
                          lastSeenAt: '',
                          createdAt: '',
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#1e1e28] hover:bg-rose-600/25 text-slate-200 hover:text-rose-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Ban' : 'Banir'}</span>
                    </button>
                  )}
                  {rep.status === 'open' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleResolveReport(rep.id, 'resolved')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Resolve' : 'Resolver'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveReport(rep.id, 'dismissed')}
                        className="px-3 py-1.5 rounded-lg bg-[#1d1d27] hover:bg-[#272734] text-slate-300 text-xs font-semibold cursor-pointer"
                      >
                        {isEn ? 'Dismiss' : 'Dispensar'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SECTION 3: Editable Store Products (Add, Edit Ref/Photo/Price/Stock/Desc, Super Admin Commissions) */}
      {section === 'products' && (
        <div className="space-y-6">
          {isSuperAdmin && (
            <form
              onSubmit={handleSaveCategoryCommissions}
              className="p-6 rounded-2xl bg-[#14141c] border border-emerald-500/35 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Percent className="w-4 h-4 text-emerald-400" />
                    <span>
                      {isEn
                        ? 'Affiliate Commissions by Category'
                        : 'Comissões de Afiliados por Categoria'}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {isEn
                      ? 'Changes apply immediately to new invoices (existing invoices remain unchanged).'
                      : 'As alterações aplicam-se de imediato às novas faturas (o histórico anterior é preservado).'}
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={savingCatCommissions}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {savingCatCommissions && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isEn ? 'Save Commissions' : 'Guardar Comissões'}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { id: 'resistives', label: 'Resistivos & Opto' },
                  { id: 'capacitors', label: 'Capacitores' },
                  { id: 'leds_displays', label: 'LEDs & Displays' },
                  { id: 'semiconductors_ics', label: 'Semicondutores & CIs' },
                  { id: 'mcu_sensors', label: 'MCUs & Sensores' },
                  { id: 'boards_cables_kits', label: 'Placas, Cabos & Kits' },
                ].map((cat) => (
                  <div key={cat.id} className="space-y-1">
                    <label className="block text-[11px] text-slate-300 truncate">{cat.label}</label>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={50}
                        step="0.5"
                        value={catCommissions[cat.id] ?? '5'}
                        onChange={(e) =>
                          setCatCommissions((prev) => ({ ...prev, [cat.id]: e.target.value }))
                        }
                        className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl pl-3 pr-7 py-2 text-xs text-white font-mono outline-none focus:border-emerald-500"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                        %
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </form>
          )}

          <form
            onSubmit={handleAddProduct}
            className="p-6 rounded-2xl bg-[#14141c] border border-[#262632] space-y-4"
          >
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>{isEn ? 'Add New Store Product' : 'Adicionar Novo Produto à Loja'}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                value={newProdName}
                onChange={(e) => setNewProdName(e.target.value)}
                placeholder="Nome do produto *"
                required
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
              <input
                type="number"
                value={newProdPrice}
                onChange={(e) => setNewProdPrice(e.target.value)}
                placeholder="Preço em AOA *"
                min={1}
                required
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500 font-mono"
              />
              <input
                type="number"
                value={newProdStock}
                onChange={(e) => setNewProdStock(e.target.value)}
                placeholder="Stock disponível"
                min={0}
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500 font-mono"
              />
              <select
                value={newProdCat}
                onChange={(e) => setNewProdCat(e.target.value as StoreCategory)}
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
              >
                <option value="mcu_sensors">Microcontroladores & Sensores</option>
                <option value="resistives">Resistivos & Opto</option>
                <option value="capacitors">Capacitores</option>
                <option value="leds_displays">LEDs & Displays</option>
                <option value="semiconductors_ics">Semicondutores & CIs</option>
                <option value="boards_cables_kits">Placas, Cabos & Kits</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newProdImage}
                  onChange={(e) => setNewProdImage(e.target.value)}
                  placeholder="URL da foto (https://...) ou carregue"
                  className="flex-1 bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  ref={newProdFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      setNewProdImage(await readCompressedImage(f));
                    } catch {}
                  }}
                />
                <button
                  type="button"
                  onClick={() => newProdFileRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-200 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Foto</span>
                </button>
              </div>
              <input
                type="text"
                value={newProdSpecs}
                onChange={(e) => setNewProdSpecs(e.target.value)}
                placeholder="Especificações separadas por vírgula"
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
              {isSuperAdmin && (
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={newProdCommPct}
                  onChange={(e) => setNewProdCommPct(e.target.value)}
                  placeholder="Comissão Afiliado % (opcional)"
                  className="bg-[#0d0d13] border border-emerald-500/40 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none"
                />
              )}
            </div>

            {(() => {
              const preview = computeMarginPreview(newProdPrice, newProdCommPct, newProdCat);
              if (!preview.hasPrice) return null;
              return (
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5 rounded-xl bg-[#0e0e14] border border-emerald-500/25 text-xs">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 tabular-nums">
                    <div>
                      <span className="text-slate-400">
                        {isEn ? 'Affiliate commission' : 'Comissão afiliado'}{' '}
                        <span className="text-[11px] font-mono text-slate-500">
                          ({preview.effectivePct}%{preview.isDefaultPct ? (isEn ? ' · cat. default' : ' · padrão cat.') : ''})
                        </span>
                        :
                      </span>{' '}
                      <span className="font-mono font-bold text-amber-400">
                        {formatKZ(preview.commissionKz)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">
                        {isEn ? 'Store net received' : 'Líquido para a loja'}:
                      </span>{' '}
                      <span className="font-mono font-bold text-emerald-400">
                        {formatKZ(preview.storeNetKz)}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {isEn ? 'Base price:' : 'Preço base:'} {formatKZ(preview.priceKz)}
                  </span>
                </div>
              );
            })()}

            {/* Dynamic Component References / Values (e.g., 10k, 100k, 220Ω) */}
            <div className="p-4 rounded-xl bg-[#0e0e14] border border-[#262632] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-white">
                    Referências / Valores disponíveis (ex: 10k, 100k, 470uF)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    O código interno AT-... é gerado automaticamente pelo sistema. Adicione aqui os valores do componente.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setNewProdVariants((prev) => [...prev, { label: '', priceKz: '' }])
                  }
                  className="px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar valor</span>
                </button>
              </div>
              {newProdVariants.length > 0 && (
                <div className="space-y-2 pt-1">
                  {newProdVariants.map((v, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)_auto] items-center gap-2 min-w-0"
                    >
                      <input
                        type="text"
                        value={v.label}
                        onChange={(e) =>
                          setNewProdVariants((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, label: e.target.value } : row
                            )
                          )
                        }
                        placeholder="Ref. (ex: 10k)"
                        className="w-full min-w-0 bg-[#14141c] border border-[#2d2d39] rounded-lg px-2.5 py-2 text-xs text-white font-mono outline-none focus:border-indigo-400"
                      />
                      <input
                        type="number"
                        min={1}
                        value={v.priceKz}
                        onChange={(e) =>
                          setNewProdVariants((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, priceKz: e.target.value } : row
                            )
                          )
                        }
                        placeholder="Preço AOA"
                        className="w-full min-w-0 bg-[#14141c] border border-[#2d2d39] rounded-lg px-2.5 py-2 text-xs text-white font-mono outline-none focus:border-indigo-400"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setNewProdVariants((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="w-9 h-9 shrink-0 rounded-lg bg-[#14141c] border border-[#2d2d39] hover:border-rose-500/50 text-slate-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                        title="Remover valor"
                        aria-label="Remover valor"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <textarea
              rows={2}
              value={newProdDesc}
              onChange={(e) => setNewProdDesc(e.target.value)}
              placeholder="Descrição do produto..."
              className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none resize-none"
            />

            <button
              type="submit"
              disabled={savingNewProd}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              {savingNewProd && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Publicar na Loja</span>
            </button>
          </form>

          <div className="rounded-2xl bg-[#14141c] border border-[#262632] overflow-hidden">
            <div className="p-4 border-b border-[#24242f] flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-bold text-white">
                Catálogo Ativo ({allProducts.length})
              </span>
              <input
                type="text"
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder="Filtrar produto ou referência..."
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-1.5 text-xs text-white outline-none min-w-[200px]"
              />
            </div>
            <div className="divide-y divide-[#20202b] max-h-[420px] overflow-y-auto custom-scrollbar">
              {filteredProducts.map((p) => (
                <div key={p.id} className="p-3.5 flex items-center justify-between gap-3 hover:bg-[#191923]">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={p.imageUrl || '/assets/aistudio/IMG_8017_c360fe63.jpeg'}
                      alt={p.namePt}
                      className="w-11 h-11 rounded-lg object-cover bg-[#0b0b10] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate flex items-center gap-2">
                        {p.skuRef && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0e0e14] border border-[#2d2d39] text-indigo-300 shrink-0">
                            {p.skuRef}
                          </span>
                        )}
                        <span className="truncate">{p.namePt}</span>
                        {p.hidden && <span className="text-amber-400 shrink-0">(Oculto)</span>}
                      </div>
                      <div className="text-[11px] font-mono text-emerald-400">
                        {formatKZ(p.priceKz)} · Stock: {typeof p.stockCount === 'number' ? p.stockCount : 100}
                        {typeof p.affiliateCommissionPct === 'number'
                          ? ` · Comissão: ${p.affiliateCommissionPct}%`
                          : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditProduct(p)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#20202c] hover:bg-indigo-600/30 text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Editar</span>
                    </button>
                    {!p.isCustom && p.hidden ? (
                      <button
                        type="button"
                        onClick={() => handleRestoreProduct(p.id)}
                        className="px-2 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        title="Restaurar produto na loja"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Restaurar</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        title={p.isCustom ? 'Apagar produto da loja' : 'Ocultar produto da loja'}
                        aria-label={p.isCustom ? 'Apagar produto da loja' : 'Ocultar produto da loja'}
                      >
                        {p.isCustom ? <Trash2 className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: Feeds & Scientific/Technical Areas Management */}
      {section === 'community' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Publish Feed */}
          <div className="space-y-4">
            <form
              onSubmit={handlePublishFeed}
              className="p-5 rounded-2xl bg-[#14141c] border border-[#262632] space-y-3"
            >
              <h2 className="text-sm font-bold text-white">Publicar Feed Oficial AllvaTronics</h2>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={feedTitle}
                  onChange={(e) => setFeedTitle(e.target.value)}
                  placeholder="Título da publicação *"
                  required
                  className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={feedCategory}
                  onChange={(e) => setFeedCategory(e.target.value)}
                  placeholder="Categoria (ex: Novidade)"
                  className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={feedImage}
                  onChange={(e) => setFeedImage(e.target.value)}
                  placeholder="URL da imagem ou carregue"
                  className="flex-1 bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  ref={feedFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      setFeedImage(await readCompressedImage(f));
                    } catch {}
                  }}
                />
                <button
                  type="button"
                  onClick={() => feedFileRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-200 text-xs font-semibold cursor-pointer shrink-0"
                >
                  Imagem
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={feedVideoUrl}
                  onChange={(e) => setFeedVideoUrl(e.target.value)}
                  placeholder="URL de vídeo (YouTube, MP4) ou carregue do telemóvel (opcional)"
                  className="flex-1 bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  ref={feedVideoFileRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/*"
                  className="hidden"
                  onChange={handleUploadFeedVideo}
                />
                <button
                  type="button"
                  disabled={uploadingFeedVideo}
                  onClick={() => feedVideoFileRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                >
                  {uploadingFeedVideo ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingFeedVideo ? 'A enviar…' : 'Vídeo'}</span>
                </button>
              </div>
              <textarea
                rows={3}
                value={feedCaption}
                onChange={(e) => setFeedCaption(e.target.value)}
                placeholder="Legenda completa da divulgação *"
                required
                className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none resize-none"
              />
              <button
                type="submit"
                disabled={publishingFeed || uploadingFeedVideo}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {publishingFeed && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Publicar Feed</span>
              </button>
            </form>

            <div className="p-4 rounded-2xl bg-[#14141c] border border-[#262632] space-y-2 max-h-64 overflow-y-auto custom-scrollbar">
              {overview.feeds.map((f) => (
                <div key={f.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0e0e14] border border-[#20202b]">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-white font-medium truncate">{f.title}</div>
                    {f.caption && (
                      <div className="text-[10px] text-slate-400 truncate">{f.caption}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenEditFeed(f)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-indigo-500/10 cursor-pointer"
                      title={isEn ? 'Edit post' : 'Editar publicação'}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({
                          title: isEn ? 'Delete Feed Post' : 'Apagar Publicação',
                          message: isEn
                            ? `Delete "${f.title}"?`
                            : `Apagar a publicação "${f.title}"?`,
                          confirmLabel: isEn ? 'Delete' : 'Apagar',
                          onConfirm: () => handleDeleteFeed(f.id),
                        })
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      title={isEn ? 'Delete post' : 'Apagar publicação'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Manage Technical & Scientific Areas */}
          <div className="space-y-4">
            <form
              onSubmit={handleCreateGroup}
              className="p-5 rounded-2xl bg-[#14141c] border border-[#262632] space-y-3"
            >
              <h2 className="text-sm font-bold text-white">Adicionar Área Científica / Grupo Técnico</h2>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={groupNamePt}
                  onChange={(e) => setGroupNamePt(e.target.value)}
                  placeholder="Nome da área *"
                  required
                  className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={groupCat}
                  onChange={(e) => setGroupCat(e.target.value)}
                  placeholder="Categoria (ex: Engenharia)"
                  className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>
              <input
                type="text"
                value={groupDesc}
                onChange={(e) => setGroupDesc(e.target.value)}
                placeholder="Breve descrição do grupo..."
                className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
              <button
                type="submit"
                disabled={creatingGroup}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {creatingGroup && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isEn ? 'Add Area' : 'Adicionar Área'}</span>
              </button>
            </form>

            <div className="p-4 rounded-2xl bg-[#14141c] border border-[#262632] space-y-2 max-h-64 overflow-y-auto custom-scrollbar">
              {overview.chatGroups.map((g) => (
                <div key={g.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0e0e14] border border-[#20202b]">
                  <div className="min-w-0">
                    <div className="text-xs text-white font-semibold truncate">#{g.namePt}</div>
                    <div className="text-[10px] text-slate-500 truncate">{g.category}</div>
                  </div>
                  {g.id !== 'geral' && (
                    <button
                      type="button"
                      onClick={() => handleDeleteGroup(g.id)}
                      className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4B: Courses, Trainer Applications & Super Admin Governance */}
      {section === 'courses' && (
        <div className="space-y-6">
          {!isSuperAdmin && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 text-amber-400" />
              <span>
                {isEn
                  ? 'Editing and deleting courses, videos, or exercises is exclusive to Super Admin.'
                  : 'Alteração e eliminação de cursos, vídeos e exercícios é exclusiva para Super Admin.'}
              </span>
            </div>
          )}

          {/* Create Paid Course Form directly inside Admin */}
          <form
            onSubmit={handleAdminCreatePaidCourse}
            className="rounded-2xl bg-[#14141c] border border-[#262632] p-5 space-y-4"
          >
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-emerald-400" />
              <span>{isEn ? 'Create New Paid Course' : 'Criar Novo Curso Pago'}</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={adminCourseTitle}
                onChange={(e) => setAdminCourseTitle(e.target.value)}
                placeholder={isEn ? 'Course Title *' : 'Título do Curso *'}
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
              <select
                value={adminCourseAreaId}
                onChange={(e) => setAdminCourseAreaId(e.target.value)}
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              >
                <option value="eletronica_geral">Eletrónica Geral</option>
                <option value="arduino_esp32">Arduino & ESP32</option>
                <option value="pcb_design">Design de PCB</option>
                <option value="robotica">Robótica & Automação</option>
                <option value="potencia">Eletrónica de Potência</option>
                <option value="telecomunicacoes">Telecomunicações & RF</option>
              </select>
              <input
                type="number"
                min={0}
                step={500}
                value={adminCoursePrice}
                onChange={(e) => setAdminCoursePrice(e.target.value)}
                placeholder={isEn ? 'Price (AOA)' : 'Preço (AOA)'}
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-emerald-300 font-mono outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={adminCourseTrainer}
                onChange={(e) => setAdminCourseTrainer(e.target.value)}
                placeholder={isEn ? 'Trainer Name' : 'Nome do Formador'}
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={adminCourseLevel}
                onChange={(e) => setAdminCourseLevel(e.target.value)}
                placeholder={isEn ? 'Level (e.g. Beginner)' : 'Nível (ex.: Iniciante)'}
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={adminCourseDuration}
                onChange={(e) => setAdminCourseDuration(e.target.value)}
                placeholder={isEn ? 'Duration (e.g. 4 weeks)' : 'Duração (ex.: 4 semanas)'}
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
              <input
                type="url"
                value={adminCourseCover}
                onChange={(e) => setAdminCourseCover(e.target.value)}
                placeholder={isEn ? 'Cover Image URL (optional)' : 'URL da Imagem de Capa (opcional)'}
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
              <input
                type="url"
                value={adminCourseTrainerPhoto}
                onChange={(e) => setAdminCourseTrainerPhoto(e.target.value)}
                placeholder={isEn ? 'Trainer Photo URL (optional)' : 'URL da Foto do Formador (opcional)'}
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
              />
            </div>
            <textarea
              rows={2}
              value={adminCourseDesc}
              onChange={(e) => setAdminCourseDesc(e.target.value)}
              placeholder={isEn ? 'Course description, objectives, and prerequisites...' : 'Descrição do curso, objetivos e pré-requisitos...'}
              className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={creatingAdminCourse || !adminCourseTitle.trim()}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {creatingAdminCourse ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{isEn ? 'Publish Paid Course' : 'Publicar Curso Pago'}</span>
            </button>
          </form>

          {/* Trainer Applications from Partnerships */}
          <div className="rounded-2xl bg-[#14141c] border border-[#262632] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#24242f] flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-400" />
                <span>{isEn ? 'Trainer Applications' : 'Candidaturas a Formador'}</span>
              </h2>
              <span className="text-[11px] text-slate-400 font-mono">
                {overview.partnerships.filter((p) => p.partnerType === 'trainer').length}
              </span>
            </div>
            <div className="divide-y divide-[#20202b] max-h-[380px] overflow-y-auto custom-scrollbar">
              {overview.partnerships.filter((p) => p.partnerType === 'trainer').length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  {isEn
                    ? 'No trainer applications submitted yet via Partnerships.'
                    : 'Sem candidaturas a formador submetidas ainda na aba de Parcerias.'}
                </div>
              ) : (
                overview.partnerships
                  .filter((p) => p.partnerType === 'trainer')
                  .map((p) => (
                    <div
                      key={p.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {p.organization}
                        </div>
                        <div className="text-xs text-slate-400 font-mono truncate">
                          {p.email} · {p.phone} · {p.province}
                        </div>
                        {p.message && (
                          <p className="text-xs text-slate-300 mt-1">{p.message}</p>
                        )}
                      </div>
                      <div className="shrink-0 flex items-center gap-2">
                        {p.trainerApproved ? (
                          <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{isEn ? 'Authorized' : 'Autorizado'}</span>
                          </span>
                        ) : isSuperAdmin ? (
                          <button
                            type="button"
                            onClick={() => handleAuthorizeTrainer(p.id)}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Authorize as Trainer' : 'Autorizar como Formador'}</span>
                          </button>
                        ) : (
                          <span className="text-xs text-amber-300">
                            {isEn ? 'Pending (Super Admin)' : 'Pendente (Super Admin)'}
                          </span>
                        )}
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>

          {/* Paid Course Enrollments Review */}
          <div className="rounded-2xl bg-[#14141c] border border-[#262632] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#24242f] flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-400" />
                <span>{isEn ? 'Paid Course Enrollments' : 'Inscrições em Cursos Pagos'}</span>
              </h2>
              <span className="text-[11px] text-slate-400 font-mono">
                {(overview.courseEnrollments || []).length}
              </span>
            </div>
            <div className="divide-y divide-[#20202b] max-h-[380px] overflow-y-auto custom-scrollbar">
              {(overview.courseEnrollments || []).length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  {isEn ? 'No course enrollments yet.' : 'Sem inscrições registadas em cursos pagos.'}
                </div>
              ) : (
                (overview.courseEnrollments || []).map((enr) => (
                  <div
                    key={enr.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-white truncate">
                        {enr.courseTitle}
                      </div>
                      <div className="text-xs text-slate-300">
                        {enr.userName} ({enr.userEmail}) · {enr.province}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {isEn ? 'Invoice' : 'Fatura'} {enr.invoiceNumber} · {formatKZ(enr.amountKz)} ·{' '}
                        {enr.paymentMethod === 'express'
                          ? 'Express'
                          : enr.paymentMethod === 'iban_atlantico'
                            ? 'IBAN Atlântico'
                            : 'IBAN BAI'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {enr.status === 'approved' ? (
                        <span className="text-xs font-semibold text-emerald-400">
                          {isEn ? 'Approved' : 'Aprovado'}
                        </span>
                      ) : enr.status === 'rejected' ? (
                        <span className="text-xs font-semibold text-rose-400">
                          {isEn ? 'Rejected' : 'Recusado'}
                        </span>
                      ) : isSuperAdmin ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleReviewEnrollment(enr.id, 'approved')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                          >
                            {isEn ? 'Approve' : 'Aprovar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewEnrollment(enr.id, 'rejected')}
                            className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 text-xs font-semibold cursor-pointer"
                          >
                            {isEn ? 'Reject' : 'Recusar'}
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-amber-300">{isEn ? 'Pending' : 'Pendente'}</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Paid Courses Governance (Super Admin ONLY delete) */}
          <div className="rounded-2xl bg-[#14141c] border border-[#262632] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#24242f] flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-emerald-400" />
                <span>{isEn ? 'Paid Courses Governance' : 'Governação de Cursos Pagos'}</span>
              </h2>
              <span className="text-[11px] text-slate-400 font-mono">
                {(overview.paidCourses || []).length}
              </span>
            </div>
            <div className="divide-y divide-[#20202b] max-h-[420px] overflow-y-auto custom-scrollbar">
              {(overview.paidCourses || []).length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  {isEn ? 'No paid courses created yet.' : 'Nenhum curso pago criado até ao momento.'}
                </div>
              ) : (
                (overview.paidCourses || []).map((course) => (
                  <div key={course.id} className="p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{course.title}</div>
                        <div className="text-xs text-slate-400">
                          Formador: {course.trainerName} ({course.trainerEmail}) ·{' '}
                          <span className="font-mono text-emerald-400">{formatKZ(course.priceKz)}</span>
                        </div>
                      </div>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCourse(course.id)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 text-xs font-semibold flex items-center gap-1 self-start sm:self-auto cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Apagar Curso</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      <div className="p-3 rounded-xl bg-[#0e0e14] border border-[#20202b] space-y-2">
                        <div className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                          <Video className="w-3.5 h-3.5 text-indigo-400" />
                          <span>Vídeos ({course.videos.length})</span>
                        </div>
                        {course.videos.length === 0 ? (
                          <div className="text-[11px] text-slate-500">Sem vídeos.</div>
                        ) : (
                          course.videos.map((v) => (
                            <div
                              key={v.id}
                              className="flex items-center justify-between gap-2 text-xs text-slate-200"
                            >
                              <span className="truncate">{v.title}</span>
                              {isSuperAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCourseVideo(course.id, v.id)}
                                  className="p-1 text-slate-400 hover:text-rose-400 shrink-0 cursor-pointer"
                                  title="Apagar Vídeo"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>

                      <div className="p-3 rounded-xl bg-[#0e0e14] border border-[#20202b] space-y-2">
                        <div className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Exercícios ({course.exercises.length})</span>
                        </div>
                        {course.exercises.length === 0 ? (
                          <div className="text-[11px] text-slate-500">Sem exercícios.</div>
                        ) : (
                          course.exercises.map((ex) => (
                            <div
                              key={ex.id}
                              className="flex items-center justify-between gap-2 text-xs text-slate-200"
                            >
                              <span className="truncate">{ex.title}</span>
                              {isSuperAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCourseExercise(course.id, ex.id)}
                                  className="p-1 text-slate-400 hover:text-rose-400 shrink-0 cursor-pointer"
                                  title="Apagar Exercício"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 5: Super Admin Exclusive (Roles & Maintenance Mode) */}
      {section === 'super' && isSuperAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Maintenance Mode Toggle */}
          <div className="p-6 rounded-2xl bg-[#14141c] border border-[#262632] space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-amber-400" />
                  <span>Modo de Manutenção</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Quando ativo, apenas administradores conseguem entrar na plataforma.
                </p>
              </div>
              <button
                type="button"
                disabled={savingMaint}
                onClick={() => handleToggleMaintenance(!overview.maintenance.enabled)}
                className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors shrink-0 ${
                  overview.maintenance.enabled
                    ? 'bg-amber-500 text-black hover:bg-amber-400'
                    : 'bg-[#20202c] text-slate-200 hover:bg-amber-600/30'
                }`}
              >
                {overview.maintenance.enabled ? 'ATIVO · Desativar' : 'INATIVO · Ativar'}
              </button>
            </div>

            <div className="space-y-2.5">
              <textarea
                rows={2}
                value={maintMsgPt}
                onChange={(e) => setMaintMsgPt(e.target.value)}
                placeholder="Mensagem de manutenção em Português..."
                className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none resize-none"
              />
              <textarea
                rows={2}
                value={maintMsgEn}
                onChange={(e) => setMaintMsgEn(e.target.value)}
                placeholder="Maintenance message in English..."
                className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none resize-none"
              />
              <button
                type="button"
                disabled={savingMaint}
                onClick={() => handleToggleMaintenance(overview.maintenance.enabled)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                Guardar Mensagem
              </button>
            </div>
          </div>

          {/* Admin & Super Admin Role Assignment */}
          <div className="p-6 rounded-2xl bg-[#14141c] border border-[#262632] space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              <span>Gestão de Administradores</span>
            </h2>
            <form onSubmit={handleAddRole} className="flex flex-wrap gap-2">
              <input
                type="email"
                value={roleEmail}
                onChange={(e) => setRoleEmail(e.target.value)}
                placeholder="email@exemplo.com"
                required
                className="flex-1 min-w-[180px] bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
              <select
                value={roleLevel}
                onChange={(e) => setRoleLevel(e.target.value as 'admin' | 'super_admin' | 'formador')}
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
              >
                <option value="admin">Admin</option>
                <option value="formador">Formador (Cursos Pagos)</option>
                <option value="super_admin">Super Admin</option>
              </select>
              <button
                type="submit"
                disabled={savingRole}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                Atribuir
              </button>
            </form>

            <div className="space-y-2">
              {overview.admins.map((adm) => (
                <div
                  key={adm.email}
                  className="p-3 rounded-xl bg-[#0e0e14] border border-[#22222e] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-white truncate">{adm.email}</div>
                    <div className="text-[11px] font-semibold text-emerald-400">
                      {adm.role === 'super_admin'
                        ? 'Super Admin'
                        : adm.role === 'formador'
                          ? 'Formador'
                          : 'Admin'}
                    </div>
                  </div>
                  {!isSuperAdminEmail(adm.email) && (
                    <button
                      type="button"
                      onClick={() => handleRemoveRole(adm.email)}
                      className="text-slate-400 hover:text-rose-400 p-1 cursor-pointer"
                      title="Revogar permissão"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* Edit Product Modal */}
      {editingProd && (
        <div
          className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain"
          onClick={() => setEditingProd(null)}
        >
          <form
            onSubmit={handleSaveEditProduct}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto overscroll-contain bg-[#16161c] border border-[#2d2d39] rounded-2xl p-4 sm:p-6 space-y-4 shadow-2xl my-auto"
          >
            <div className="sticky -top-4 sm:-top-6 z-10 -mx-4 sm:-mx-6 px-4 sm:px-6 pt-4 sm:pt-6 pb-3 bg-[#16161c]/95 backdrop-blur-sm border-b border-[#2d2d39]/80 flex items-center justify-between">
              <h3 className="text-base font-bold text-white truncate">Editar: {editingProd.namePt}</h3>
              <button
                type="button"
                onClick={() => setEditingProd(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Referência / Código (SKU)</label>
                <input
                  type="text"
                  value={editSkuRef}
                  onChange={(e) => setEditSkuRef(e.target.value)}
                  placeholder="AT-..."
                  className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Nome do Produto</label>
                <input
                  type="text"
                  value={editNamePt}
                  onChange={(e) => setEditNamePt(e.target.value)}
                  className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>
            </div>

            <div className={`grid gap-3 ${isSuperAdmin ? 'grid-cols-3' : 'grid-cols-2'}`}>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Preço (AOA)</label>
                <input
                  type="number"
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Quantidade em Stock</label>
                <input
                  type="number"
                  value={editStock}
                  onChange={(e) => setEditStock(e.target.value)}
                  min={0}
                  className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white font-mono outline-none"
                />
              </div>
              {isSuperAdmin && (
                <div>
                  <label className="block text-[11px] text-emerald-300 mb-1">
                    Comissão Afiliado (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step="0.5"
                    value={editCommPct}
                    onChange={(e) => setEditCommPct(e.target.value)}
                    placeholder="Padrão cat."
                    className="w-full bg-[#0d0d13] border border-emerald-500/40 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none"
                  />
                </div>
              )}
            </div>

            {(() => {
              const preview = computeMarginPreview(editPrice, editCommPct, editingProd.category);
              if (!preview.hasPrice) return null;
              return (
                <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 px-3.5 py-2.5 rounded-xl bg-[#0e0e14] border border-emerald-500/25 text-xs tabular-nums">
                  <div>
                    <span className="text-slate-400">
                      {isEn ? 'Affiliate commission' : 'Comissão afiliado'}{' '}
                      <span className="text-[11px] font-mono text-slate-500">
                        ({preview.effectivePct}%{preview.isDefaultPct ? (isEn ? ' · cat. default' : ' · padrão cat.') : ''})
                      </span>
                      :
                    </span>{' '}
                    <span className="font-mono font-bold text-amber-400">
                      {formatKZ(preview.commissionKz)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">
                      {isEn ? 'Store net received' : 'Líquido para a loja'}:
                    </span>{' '}
                    <span className="font-mono font-bold text-emerald-400">
                      {formatKZ(preview.storeNetKz)}
                    </span>
                  </div>
                </div>
              );
            })()}

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Foto (URL ou upload)</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={editImage}
                  onChange={(e) => setEditImage(e.target.value)}
                  className="flex-1 bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  ref={editProdFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      setEditImage(await readCompressedImage(f));
                    } catch {}
                  }}
                />
                <button
                  type="button"
                  onClick={() => editProdFileRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-200 text-xs font-semibold cursor-pointer"
                >
                  Carregar
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Especificações (separadas por vírgula)</label>
              <input
                type="text"
                value={editSpecs}
                onChange={(e) => setEditSpecs(e.target.value)}
                className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
            </div>

            {/* Editable Component References / Values (10k, 100k, etc.) */}
            <div className="p-3.5 rounded-xl bg-[#0d0d13] border border-[#262632] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-semibold text-slate-200">
                  Referências / Valores disponíveis (ex: 10k, 100k)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setEditVariants((prev) => [...prev, { label: '', priceKz: '' }])
                  }
                  className="px-2.5 py-1 rounded-lg bg-indigo-600/20 border border-indigo-500/40 text-indigo-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Adicionar</span>
                </button>
              </div>
              {editVariants.length === 0 ? (
                <p className="text-[11px] text-slate-500">
                  Sem valores adicionados (o produto usa o preço base único).
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-0.5">
                  {editVariants.map((v, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)_auto] items-center gap-2 min-w-0"
                    >
                      <input
                        type="text"
                        value={v.label}
                        onChange={(e) =>
                          setEditVariants((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, label: e.target.value } : row
                            )
                          )
                        }
                        placeholder="Ref. (ex: 10k)"
                        className="w-full min-w-0 bg-[#14141c] border border-[#2d2d39] rounded-lg px-2.5 py-2 text-xs text-white font-mono outline-none focus:border-indigo-400"
                      />
                      <input
                        type="number"
                        min={1}
                        value={v.priceKz}
                        onChange={(e) =>
                          setEditVariants((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, priceKz: e.target.value } : row
                            )
                          )
                        }
                        placeholder="Preço AOA"
                        className="w-full min-w-0 bg-[#14141c] border border-[#2d2d39] rounded-lg px-2.5 py-2 text-xs text-white font-mono outline-none focus:border-indigo-400"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditVariants((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="w-9 h-9 shrink-0 rounded-lg bg-[#14141c] border border-[#2d2d39] hover:border-rose-500/50 text-slate-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                        title="Remover valor"
                        aria-label="Remover valor"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Descrição</label>
              <textarea
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none resize-none"
              />
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editInStock}
                  onChange={(e) => setEditInStock(e.target.checked)}
                />
                <span>Disponível para compra</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editHidden}
                  onChange={(e) => setEditHidden(e.target.checked)}
                />
                <span className="inline-flex items-center gap-1">
                  {editHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  Ocultar na loja
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#262632]">
              {!editingProd.isCustom && editingProd.hidden ? (
                <button
                  type="button"
                  onClick={() => handleRestoreProduct(editingProd.id)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Restaurar na Loja</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleDeleteProduct(editingProd.id)}
                  className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {editingProd.isCustom ? (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Apagar da Loja</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Apagar / Ocultar</span>
                    </>
                  )}
                </button>
              )}
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setEditingProd(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEditProd}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {savingEditProd && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Guardar Alterações</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* SECTION: Payments & Delivery Settings (Super Admin ONLY) */}
      {section === 'payments' && isSuperAdmin && (
        <form onSubmit={handleSavePaymentDeliverySettings} className="space-y-6">
          {/* Bank Coordinates Card */}
          <div className="p-6 rounded-2xl bg-[#14141c] border border-[#262632] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-emerald-400" />
                  <span>Coordenadas Bancárias & Multicaixa Express</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  As alterações refletem de imediato nas próximas faturas PDF geradas na loja e cursos pagos.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingPayDelivery}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                {savingPayDelivery && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Guardar Tudo</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {(['express', 'iban_atlantico', 'iban_bai'] as const).map((methodKey) => {
                const entry = bankForm[methodKey];
                return (
                  <div
                    key={methodKey}
                    className="p-4 rounded-xl bg-[#0e0e14] border border-[#262632] space-y-3"
                  >
                    <div className="text-xs font-bold text-emerald-300">
                      {methodKey === 'express'
                        ? 'Multicaixa Express'
                        : methodKey === 'iban_atlantico'
                          ? 'Banco Atlântico (IBAN)'
                          : 'BAI (IBAN)'}
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        {entry.numberLabel}
                      </label>
                      <input
                        type="text"
                        value={entry.numberValue}
                        onChange={(e) =>
                          setBankForm((prev) => ({
                            ...prev,
                            [methodKey]: { ...prev[methodKey], numberValue: e.target.value },
                          }))
                        }
                        required
                        className="w-full bg-[#14141c] border border-[#2d2d39] rounded-lg px-3 py-2 text-xs text-white font-mono outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Titular</label>
                      <input
                        type="text"
                        value={entry.holder}
                        onChange={(e) =>
                          setBankForm((prev) => ({
                            ...prev,
                            [methodKey]: { ...prev[methodKey], holder: e.target.value },
                          }))
                        }
                        required
                        className="w-full bg-[#14141c] border border-[#2d2d39] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Province Shipping Rates, Cities & Pickup Points */}
          <div className="rounded-2xl bg-[#14141c] border border-[#262632] overflow-hidden">
            <div className="p-5 border-b border-[#24242f] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-indigo-400" />
                  <span>Preços de Entrega & Cidades por Província ({provincesForm.length})</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Defina 0 AOA para entrega gratuita. Os valores são usados no carrinho, pontos de entrega e faturas.
                </p>
              </div>
              <input
                type="text"
                value={provinceFilter}
                onChange={(e) => setProvinceFilter(e.target.value)}
                placeholder="Filtrar província ou cidade..."
                className="bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-1.5 text-xs text-white outline-none min-w-[200px]"
              />
            </div>

            {/* Add New Delivery Location Bar */}
            <div className="p-4 bg-[#0e0e14] border-b border-[#24242f] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 items-center">
              <input
                type="text"
                value={newProvName}
                onChange={(e) => setNewProvName(e.target.value)}
                placeholder={isEn ? 'Province / Location *' : 'Província / Local *'}
                className="bg-[#14141c] border border-[#2d2d39] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={newProvCity}
                onChange={(e) => setNewProvCity(e.target.value)}
                placeholder={isEn ? 'City / Hub *' : 'Cidade / Hub *'}
                className="bg-[#14141c] border border-[#2d2d39] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={newProvSpot}
                onChange={(e) => setNewProvSpot(e.target.value)}
                placeholder={isEn ? 'Pickup Spot' : 'Ponto de Entrega'}
                className="bg-[#14141c] border border-[#2d2d39] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={newProvEta}
                onChange={(e) => setNewProvEta(e.target.value)}
                placeholder={isEn ? 'ETA' : 'Prazo'}
                className="bg-[#14141c] border border-[#2d2d39] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
              />
              <input
                type="number"
                min={0}
                step={100}
                value={newProvPrice}
                onChange={(e) => setNewProvPrice(e.target.value)}
                placeholder="AOA"
                className="bg-[#14141c] border border-[#2d2d39] rounded-lg px-2.5 py-1.5 text-xs text-emerald-300 font-mono outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={handleAddDeliveryLocation}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isEn ? 'Add' : 'Adicionar'}</span>
              </button>
            </div>

            <div className="overflow-x-auto custom-scrollbar max-h-[540px] overflow-y-auto">
              <table className="w-full text-left text-xs min-w-[820px]">
                <thead className="bg-[#0e0e14] text-slate-400 border-b border-[#24242f] sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-2.5">Província</th>
                    <th className="px-4 py-2.5">Cidade / Hub</th>
                    <th className="px-4 py-2.5">Ponto de Entrega / Referência</th>
                    <th className="px-4 py-2.5">Prazo</th>
                    <th className="px-4 py-2.5 text-right w-32">Preço (AOA)</th>
                    <th className="px-4 py-2.5 text-right w-16">Apagar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#20202b]">
                  {provincesForm
                    .map((prov, realIdx) => ({ prov, realIdx }))
                    .filter(({ prov }) => {
                      const q = provinceFilter.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        prov.province.toLowerCase().includes(q) ||
                        prov.hubCity.toLowerCase().includes(q)
                      );
                    })
                    .map(({ prov, realIdx }) => (
                      <tr key={`${prov.province}-${realIdx}`} className="hover:bg-[#191923]">
                        <td className="px-4 py-2.5 font-semibold text-white whitespace-nowrap">
                          {prov.province}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={prov.hubCity}
                            onChange={(e) =>
                              setProvincesForm((prev) =>
                                prev.map((row, idx) =>
                                  idx === realIdx ? { ...row, hubCity: e.target.value } : row
                                )
                              )
                            }
                            className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-indigo-400"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={prov.pickupSpotPt}
                            onChange={(e) =>
                              setProvincesForm((prev) =>
                                prev.map((row, idx) =>
                                  idx === realIdx
                                    ? { ...row, pickupSpotPt: e.target.value }
                                    : row
                                )
                              )
                            }
                            className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-400"
                          />
                        </td>
                        <td className="px-3 py-2 w-36">
                          <input
                            type="text"
                            value={prov.deliveryEtaPt}
                            onChange={(e) =>
                              setProvincesForm((prev) =>
                                prev.map((row, idx) =>
                                  idx === realIdx
                                    ? { ...row, deliveryEtaPt: e.target.value }
                                    : row
                                )
                              )
                            }
                            className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-400"
                          />
                        </td>
                        <td className="px-3 py-2 text-right w-32">
                          <input
                            type="number"
                            min={0}
                            step={100}
                            value={prov.shippingKz}
                            onChange={(e) =>
                              setProvincesForm((prev) =>
                                prev.map((row, idx) =>
                                  idx === realIdx
                                    ? {
                                        ...row,
                                        shippingKz: Math.max(0, Number(e.target.value) || 0),
                                      }
                                    : row
                                )
                              )
                            }
                            className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-lg px-2.5 py-1.5 text-xs text-emerald-300 font-mono text-right outline-none focus:border-emerald-500"
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmAction({
                                title: isEn ? 'Delete Delivery Location' : 'Apagar Local de Entrega',
                                message: isEn
                                  ? `Delete "${prov.province} (${prov.hubCity})"?`
                                  : `Tem a certeza que pretende apagar o local "${prov.province} (${prov.hubCity})"?`,
                                confirmLabel: isEn ? 'Delete' : 'Apagar',
                                onConfirm: () => handleDeleteDeliveryLocation(realIdx),
                              })
                            }
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                            title={isEn ? 'Delete location' : 'Apagar local'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </form>
      )}

      {/* Order & Customer Details Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#16161c] border border-[#2d2d39] rounded-2xl p-6 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto custom-scrollbar"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-emerald-400 font-semibold">
                  Encomenda {selectedOrder.id}
                </div>
                <h3 className="text-lg font-bold text-white mt-0.5">
                  {selectedOrder.customerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#0e0e14] border border-[#262632] rounded-xl p-4">
              <div>
                <div className="text-slate-400">E-mail</div>
                <div className="text-white font-mono break-all mt-0.5">
                  {selectedOrder.customerEmail || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Telemóvel</div>
                <div className="text-white font-mono mt-0.5">
                  {selectedOrder.phone || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Província</div>
                <div className="text-white mt-0.5">{selectedOrder.province || '—'}</div>
              </div>
              <div>
                <div className="text-slate-400">Pagamento</div>
                <div className="text-white mt-0.5">{selectedOrder.paymentMethod || '—'}</div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-slate-400">Endereço / Ponto de Entrega</div>
                <div className="text-slate-200 mt-0.5">
                  {selectedOrder.address || '—'}
                  {selectedOrder.pickupPointLabel ? ` (${selectedOrder.pickupPointLabel})` : ''}
                </div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-slate-400">Data</div>
                <div className="text-slate-300 font-mono mt-0.5">
                  {selectedOrder.createdAt
                    ? new Date(selectedOrder.createdAt).toLocaleString('pt-PT')
                    : '—'}
                </div>
              </div>
            </div>

            {Array.isArray(selectedOrder.items) && selectedOrder.items.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300">Artigos da Encomenda</div>
                <div className="divide-y divide-[#24242f] border border-[#262632] rounded-xl overflow-y-auto max-h-[260px] custom-scrollbar bg-[#0e0e14]">
                  {selectedOrder.items.map((it: any, idx: number) => (
                    <div
                      key={idx}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="text-white font-medium truncate">{it.name}</div>
                        {it.variantLabel && (
                          <div className="text-[11px] font-mono text-indigo-300">
                            {it.variantLabel}
                          </div>
                        )}
                      </div>
                      <div className="font-mono tabular-nums text-emerald-300 shrink-0">
                        {it.quantity}× {formatKZ(it.unitPriceKz)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1 text-xs font-mono tabular-nums pt-2 border-t border-[#262632]">
              <div className="flex justify-between text-slate-400">
                <span>Subtotal</span>
                <span>{formatKZ(selectedOrder.subtotalKz ?? selectedOrder.totalKz)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Transporte ({selectedOrder.province})</span>
                <span>
                  {Number(selectedOrder.shippingKz) === 0
                    ? 'GRÁTIS'
                    : formatKZ(selectedOrder.shippingKz || 0)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-emerald-400 pt-1">
                <span>Total</span>
                <span>{formatKZ(selectedOrder.totalKz)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleDownloadOrderInvoice(selectedOrder.id)}
                disabled={downloadingInvoiceId === selectedOrder.id}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {downloadingInvoiceId === selectedOrder.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileDown className="w-3.5 h-3.5" />
                )}
                <span>Descarregar Fatura PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 rounded-xl bg-[#22222c] hover:bg-[#2a2a36] text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: Support Chat (User ↔ Admin) with AI Quick-Reply Toggle */}
      {section === 'support' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#14141c] border border-[#262632]">
            <div className="space-y-0.5">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <LifeBuoy className="w-4 h-4 text-emerald-400" />
                <span>{isEn ? 'User Support Inbox' : 'Suporte aos Utilizadores (Chat)'}</span>
              </h2>
              <p className="text-xs text-slate-400">
                {isEn
                  ? 'Reply directly to user reports and toggle automatic AI quick-replies on or off.'
                  : 'Responda diretamente aos problemas reportados e ative ou desative as respostas prontas da IA.'}
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={handleToggleSupportAi}
                disabled={supportTogglingAi}
                className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                  supportAiEnabled
                    ? 'bg-teal-500/15 border-teal-400/50 text-teal-200'
                    : 'bg-[#1a1a24] border-[#2d2d39] text-slate-300 hover:text-white'
                }`}
              >
                {supportTogglingAi ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Bot className={`w-3.5 h-3.5 ${supportAiEnabled ? 'text-teal-300' : 'text-slate-500'}`} />
                )}
                <span>
                  {isEn ? 'AI Quick Replies:' : 'IA Respostas Prontas:'}{' '}
                  <strong>{supportAiEnabled ? 'ON' : 'OFF'}</strong>
                </span>
              </button>

              <button
                type="button"
                onClick={() => fetchSupportThreads(false)}
                className="px-3 py-2 rounded-xl bg-[#1a1a24] hover:bg-[#232332] border border-[#2d2d39] text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${supportLoading ? 'animate-spin' : ''}`} />
                <span>{isEn ? 'Refresh' : 'Atualizar'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[480px]">
            {/* Left: Thread list */}
            <div className="lg:col-span-4 rounded-2xl bg-[#14141c] border border-[#262632] flex flex-col overflow-hidden max-h-[540px]">
              <div className="px-4 py-3 border-b border-[#24242f] text-xs font-bold text-slate-300 flex items-center justify-between">
                <span>{isEn ? 'Conversations' : 'Conversas'}</span>
                <span className="text-[11px] text-slate-400">{supportThreads.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-[#1e1e28] custom-scrollbar">
                {supportLoading && supportThreads.length === 0 ? (
                  <div className="p-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                    <span>{isEn ? 'Loading...' : 'A carregar...'}</span>
                  </div>
                ) : supportThreads.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                    <MessageSquare className="w-7 h-7 mx-auto text-slate-600" />
                    <p>
                      {isEn
                        ? 'No support messages yet.'
                        : 'Ainda não há mensagens de suporte.'}
                    </p>
                  </div>
                ) : (
                  supportThreads.map((t) => {
                    const active = activeSupportThread?.id === t.id;
                    const lastMsg = t.messages[t.messages.length - 1];
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedSupportId(t.id)}
                        className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                          active ? 'bg-emerald-500/10 border-l-2 border-emerald-400' : 'hover:bg-[#1b1b26]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold text-white truncate">{t.userName}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {(t.unreadForAdmin || 0) > 0 && t.status === 'open' && (
                              <span className="w-2 h-2 rounded-full bg-amber-400" />
                            )}
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                                t.status === 'resolved'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {t.status === 'resolved'
                                ? isEn
                                  ? 'Resolved'
                                  : 'Resolvido'
                                : isEn
                                  ? 'Open'
                                  : 'Aberto'}
                            </span>
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mb-1">{t.userEmail}</div>
                        <div className="text-[11px] text-slate-300 line-clamp-1">
                          {lastMsg ? lastMsg.text : '—'}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Active conversation */}
            <div className="lg:col-span-8 rounded-2xl bg-[#14141c] border border-[#262632] flex flex-col overflow-hidden h-[540px]">
              {!activeSupportThread ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-xs text-slate-400 gap-2 p-8">
                  <LifeBuoy className="w-8 h-8 text-slate-600" />
                  <span>
                    {isEn
                      ? 'Select a support conversation to view and reply.'
                      : 'Selecione uma conversa de suporte para ler e responder.'}
                  </span>
                </div>
              ) : (
                <>
                  <div className="px-4 py-3 border-b border-[#24242f] flex flex-wrap items-center justify-between gap-2 bg-[#111118]">
                    <div>
                      <div className="text-sm font-bold text-white">{activeSupportThread.userName}</div>
                      <div className="text-[11px] text-slate-400">{activeSupportThread.userEmail}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateSupportStatus(
                          activeSupportThread.id,
                          activeSupportThread.status === 'resolved' ? 'open' : 'resolved'
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        activeSupportThread.status === 'resolved'
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                          : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                      }`}
                    >
                      {activeSupportThread.status === 'resolved'
                        ? isEn
                          ? 'Reopen Ticket'
                          : 'Reabrir'
                        : isEn
                          ? 'Mark Resolved'
                          : 'Marcar Resolvido'}
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar bg-[#0e0e13]">
                    {activeSupportThread.messages.map((msg) => {
                      const isAdminMsg = msg.senderRole === 'admin';
                      const isAiMsg = msg.senderRole === 'ai';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isAdminMsg || isAiMsg ? 'items-end' : 'items-start'}`}
                        >
                          <div className="flex items-center gap-1.5 mb-0.5 px-1">
                            {isAiMsg && <Bot className="w-3 h-3 text-teal-400" />}
                            {isAdminMsg && <ShieldCheck className="w-3 h-3 text-emerald-400" />}
                            <span className="text-[10px] font-semibold text-slate-400">
                              {isAiMsg
                                ? isEn
                                  ? 'Allva AI · Auto Reply'
                                  : 'Allva AI · Resposta Pronta'
                                : isAdminMsg
                                  ? `${msg.senderName} · Admin`
                                  : msg.senderName}
                            </span>
                            <span className="text-[9px] text-slate-500 font-mono tabular-nums">
                              {formatChatDateTime(msg.createdAt)}
                            </span>
                          </div>
                          <div
                            className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                              isAdminMsg
                                ? 'bg-emerald-600 text-white rounded-br-sm'
                                : isAiMsg
                                  ? 'bg-teal-950/80 border border-teal-500/40 text-teal-100 rounded-br-sm'
                                  : 'bg-[#1a1a24] border border-[#2d2d39] text-slate-100 rounded-bl-sm'
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={supportEndRef} />
                  </div>

                  <form
                    onSubmit={handleSendSupportReply}
                    className="p-3 border-t border-[#24242f] bg-[#111118] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={supportReplyText}
                      onChange={(e) => setSupportReplyText(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Write your reply as administrator...'
                          : 'Escreva a sua resposta como administrador...'
                      }
                      className="flex-1 bg-[#0e0e13] border border-[#2d2d39] focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none"
                    />
                    <button
                      type="submit"
                      disabled={supportSending || !supportReplyText.trim()}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {supportSending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>{isEn ? 'Reply' : 'Responder'}</span>
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Edit Feed Post Modal */}
      {editingFeed && (
        <div
          className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingFeed(null)}
        >
          <form
            onSubmit={handleSaveEditFeed}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#16161c] border border-[#2d2d39] rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Pencil className="w-4 h-4 text-indigo-400" />
                <span>{isEn ? 'Edit Feed Post' : 'Editar Publicação'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingFeed(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              <input
                type="text"
                required
                value={editFeedTitle}
                onChange={(e) => setEditFeedTitle(e.target.value)}
                placeholder={isEn ? 'Title *' : 'Título *'}
                className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-400"
              />
              <textarea
                rows={3}
                value={editFeedCaption}
                onChange={(e) => setEditFeedCaption(e.target.value)}
                placeholder={isEn ? 'Caption / description' : 'Legenda / descrição'}
                className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-400"
              />
              <input
                type="text"
                value={editFeedCategory}
                onChange={(e) => setEditFeedCategory(e.target.value)}
                placeholder={isEn ? 'Category' : 'Categoria'}
                className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-400"
              />
              <input
                type="url"
                value={editFeedImage}
                onChange={(e) => setEditFeedImage(e.target.value)}
                placeholder={isEn ? 'Image URL (optional)' : 'URL da Imagem (opcional)'}
                className="w-full bg-[#0d0d13] border border-[#2d2d39] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-400"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingFeed(null)}
                className="px-3.5 py-2 rounded-xl bg-[#242430] text-slate-200 text-xs font-semibold cursor-pointer"
              >
                {isEn ? 'Cancel' : 'Cancelar'}
              </button>
              <button
                type="submit"
                disabled={savingEditFeed || !editFeedTitle.trim()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savingEditFeed && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isEn ? 'Save Changes' : 'Guardar Alterações'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* In-App Confirmation Modal (never uses window.confirm) */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmAction(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#16161c] border border-[#2d2d39] rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-2.5 text-rose-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold text-white">{confirmAction.title}</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{confirmAction.message}</p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-3.5 py-2 rounded-xl bg-[#242430] text-slate-200 text-xs font-semibold cursor-pointer"
              >
                {isEn ? 'Cancel' : 'Cancelar'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmAction.onConfirm;
                  setConfirmAction(null);
                  await fn();
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                {confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
