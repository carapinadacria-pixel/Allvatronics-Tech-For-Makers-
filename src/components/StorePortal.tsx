import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileDown,
  Loader2,
  LogOut,
  Menu,
  Minus,
  Plus,
  Settings,
  ShoppingBag,
  Trash2,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { useEditor } from '../store';
import {
  STORE_PRODUCTS,
  StoreProduct,
  formatKZ,
} from '../data/storeCatalog';
import {
  BASE_STORE_PRODUCTS_META,
} from '../data/storeBaseCatalogMeta';
import {
  AdminRole,
  ChatGroup,
  ChatMessage,
  CommunityFeedPost,
  DEFAULT_BANK_SETTINGS,
  DEFAULT_CATEGORY_COMMISSIONS,
  DEFAULT_CHAT_GROUPS,
  DEFAULT_PROVINCE_DELIVERY_SETTINGS,
  EditableProductOverride,
  GroupMemberPresence,
  InvoicePaymentMethod,
  isSuperAdminEmail,
  MaintenanceState,
  OrderInvoiceData,
  PaymentBankSettings,
  ProvinceDeliverySetting,
} from '../lib/communityTypes';
import { getAuthHeaders, getCurrentUserIdentity } from '../lib/authClient';
import {
  apiUrl,
  autoInitializeFirestoreOnceForSuperAdmin,
  ensureDefaultChatGroupsInFirestore,
  getCachedCommunitySnapshot,
  heartbeatPresenceInFirestore,
  isApiUnavailableResponse,
  loadCommunityFromFirestore,
  loadStoreProfileFromFirestore,
  markPresenceOfflineInFirestore,
  saveAffiliateToFirestore,
  createStoreOrderInFirestore,
  saveOrderToFirestore,
  savePartnershipToFirestore,
  saveStoreProfileToFirestore,
  subscribeChatGroupsFromFirestore,
  subscribeFeedsFromFirestore,
  subscribeOnlinePresenceFromFirestore,
  subscribeSettingsFromFirestore,
  toggleSavedProductInFirestore,
} from '../lib/firestoreStore';
import { generateInvoicePdf } from '../lib/invoicePdf';
import { PortalTab, StoreWelcomeTab } from './StoreWelcomeTab';
import { StoreShopTab } from './StoreShopTab';
import {
  AffiliateSubmission,
  PartnershipSubmission,
  StoreAboutTab,
  StoreHelpPartnersTab,
} from './StoreAboutAndHelpTabs';
import { StoreSettingsModal, UserStoreProfile } from './StoreSettingsModal';
import { CurtainMenu } from './CurtainMenu';
import { FeedsAndChatTab } from './FeedsAndChatTab';
import { AdminPanelTab } from './AdminPanelTab';
import { CoursesTab } from './CoursesTab';
import { RtcSignalEvent } from './CourseLiveCallRoom';
import { AffiliateSalesTab } from './AffiliateSalesTab';

const BASE_META_SKU_MAP = new Map(
  BASE_STORE_PRODUCTS_META.map((m) => [m.id, m.skuRef])
);

interface CartItem {
  cartKey: string;
  productId: string;
  variantLabel?: string;
  unitPriceKz: number;
  quantity: number;
}

interface StoreOrderReceipt {
  id: string;
  customerName: string;
  phone: string;
  province: string;
  address: string;
  paymentMethod: string;
  subtotalKz: number;
  shippingKz: number;
  totalKz: number;
  itemCount: number;
}

interface FlyingCartToken {
  id: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  label: string;
}

export function StorePortal({
  onOpenPrototyping,
  isGuest = false,
  onRequireAuth,
}: {
  onOpenPrototyping: () => void;
  isGuest?: boolean;
  onRequireAuth?: () => void;
}) {
  const { language, setLanguage, appTheme, setAppTheme, showToast } = useEditor();
  const isEn = language === 'en';
  const me = getCurrentUserIdentity();
  const userKey = me.userId;

  const [activeTab, setActiveTab] = useState<PortalTab>('welcome');
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);

  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [profile, setProfile] = useState<UserStoreProfile>({
    userId: userKey,
    displayName: auth?.currentUser?.displayName || '',
    bio: '',
    photoDataUrl: '',
  });
  const [partnerships, setPartnerships] = useState<PartnershipSubmission[]>([]);
  const [affiliates, setAffiliates] = useState<AffiliateSubmission[]>([]);

  // RBAC, Maintenance, Editable Catalog, Feeds & Live Chat State
  const isBootSuperAdmin = isSuperAdminEmail(auth?.currentUser?.email);
  const [userRole, setUserRole] = useState<AdminRole>(isBootSuperAdmin ? 'super_admin' : 'user');
  const [maintenance, setMaintenance] = useState<MaintenanceState>({
    enabled: false,
    messagePt: 'A plataforma está em manutenção programada. Voltamos em breve.',
    messageEn: 'Platform under scheduled maintenance. We will be back shortly.',
    updatedBy: '',
    updatedAt: '',
  });
  const bootCachedCommunity = getCachedCommunitySnapshot();
  const [productOverrides, setProductOverrides] = useState<Record<string, EditableProductOverride>>(
    () => bootCachedCommunity?.productOverrides || {}
  );
  const [customProducts, setCustomProducts] = useState<StoreProduct[]>(
    () => bootCachedCommunity?.customProducts || []
  );
  const [feeds, setFeeds] = useState<CommunityFeedPost[]>(
    () => bootCachedCommunity?.feeds || []
  );
  const [chatGroups, setChatGroups] = useState<ChatGroup[]>(() =>
    bootCachedCommunity?.chatGroups?.length
      ? bootCachedCommunity.chatGroups
      : DEFAULT_CHAT_GROUPS
  );
  const [wsOnlineMembers, setWsOnlineMembers] = useState<GroupMemberPresence[]>([]);
  const [firestoreOnlineMembers, setFirestoreOnlineMembers] = useState<GroupMemberPresence[]>([]);
  const onlineMembers = useMemo(() => {
    const byId = new Map<string, GroupMemberPresence>();
    for (const m of firestoreOnlineMembers) {
      if (m.userId) byId.set(m.userId, m);
    }
    for (const m of wsOnlineMembers) {
      if (!m.userId) continue;
      const existing = byId.get(m.userId);
      byId.set(m.userId, existing ? { ...existing, ...m, online: true } : m);
    }
    return Array.from(byId.values());
  }, [wsOnlineMembers, firestoreOnlineMembers]);
  const [activeGroupId, setActiveGroupId] = useState('geral');
  const [messagesByGroup, setMessagesByGroup] = useState<Record<string, ChatMessage[]>>({});
  const [affiliateCategoryCommissions, setAffiliateCategoryCommissions] = useState<
    Record<string, number>
  >(() => bootCachedCommunity?.affiliateCategoryCommissions || DEFAULT_CATEGORY_COMMISSIONS);
  const [bankSettings, setBankSettings] = useState<PaymentBankSettings>(
    () => bootCachedCommunity?.bankSettings || DEFAULT_BANK_SETTINGS
  );
  const [provinceDeliverySettings, setProvinceDeliverySettings] = useState<
    ProvinceDeliverySetting[]
  >(() => bootCachedCommunity?.provinceDeliverySettings || DEFAULT_PROVINCE_DELIVERY_SETTINGS);

  const wsRef = useRef<WebSocket | null>(null);
  const activeGroupRef = useRef(activeGroupId);
  activeGroupRef.current = activeGroupId;
  const rtcListenersRef = useRef<Set<(ev: RtcSignalEvent) => void>>(new Set());
  const [coursesTick, setCoursesTick] = useState(0);

  const sendWsPayload = useCallback((payload: any) => {
    try {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify(payload));
      }
    } catch {}
  }, []);

  const subscribeRtc = useCallback((listener: (ev: RtcSignalEvent) => void) => {
    rtcListenersRef.current.add(listener);
    return () => {
      rtcListenersRef.current.delete(listener);
    };
  }, []);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(`allva_store_cart_v2_${userKey}`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  // Checkout drawer fields
  const [customerName, setCustomerName] = useState(auth?.currentUser?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState(auth?.currentUser?.phoneNumber || '');
  const [deliveryProvince, setDeliveryProvince] = useState('Huíla');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'express' | 'iban'>('express');
  const [ibanBank, setIbanBank] = useState<'iban_atlantico' | 'iban_bai'>('iban_atlantico');
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderReceipt, setOrderReceipt] = useState<StoreOrderReceipt | null>(null);
  const [lastInvoice, setLastInvoice] = useState<OrderInvoiceData | null>(null);

  // Fly-to-cart visual tokens
  const cartButtonRef = useRef<HTMLButtonElement>(null);
  const [flyingTokens, setFlyingTokens] = useState<FlyingCartToken[]>([]);
  const [cartBounce, setCartBounce] = useState(false);

  const loadCommunityInit = useCallback(async (force = false) => {
    try {
      const fb = await loadCommunityFromFirestore(me.email, { force });
      if (fb) {
        setUserRole(fb.role);
        if (fb.maintenance) setMaintenance(fb.maintenance);
        setProductOverrides(fb.productOverrides);
        setCustomProducts(fb.customProducts);
        setFeeds(fb.feeds);
        setChatGroups(fb.chatGroups);
        setAffiliateCategoryCommissions(fb.affiliateCategoryCommissions);
        setBankSettings(fb.bankSettings);
        setProvinceDeliverySettings(fb.provinceDeliverySettings);
      } else if (isSuperAdminEmail(me.email)) {
        setUserRole('super_admin');
      }
    } catch {
      if (isSuperAdminEmail(me.email)) {
        setUserRole('super_admin');
      }
    }
  }, [me.email]);

  // Fetch initial store state (Firestore-first so AI Studio and Vercel share the exact same profile & saved items)
  useEffect(() => {
    let active = true;
    loadStoreProfileFromFirestore(userKey)
      .then((fbProfile) => {
        if (!active || !fbProfile) return;
        if (Array.isArray(fbProfile.savedIds)) setSavedIds(fbProfile.savedIds);
        setProfile((prev) => ({
          ...prev,
          displayName: fbProfile.displayName || prev.displayName,
          bio: fbProfile.bio || prev.bio,
          photoDataUrl: fbProfile.photoDataUrl || prev.photoDataUrl,
          phoneNumber: fbProfile.phoneNumber || prev.phoneNumber,
          phoneVisible: Boolean(fbProfile.phoneVisible),
        }));
        if (fbProfile.displayName && !customerName) {
          setCustomerName(fbProfile.displayName);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userKey]);

  // Bootstrap community & RBAC on mount + live real-time Firestore subscriptions
  useEffect(() => {
    void loadCommunityInit().catch(() => {});
    const unsubFeeds = subscribeFeedsFromFirestore((liveFeeds) => {
      setFeeds(liveFeeds);
    });
    const unsubGroups = subscribeChatGroupsFromFirestore((liveGroups) => {
      setChatGroups(liveGroups);
    });
    const unsubPresence = subscribeOnlinePresenceFromFirestore((liveMembers) => {
      setFirestoreOnlineMembers(liveMembers);
    });
    const unsubSettings = subscribeSettingsFromFirestore((live) => {
      if (live.maintenance) {
        setMaintenance(live.maintenance);
      }
      if (live.affiliateCategoryCommissions) {
        setAffiliateCategoryCommissions((prev) => ({
          ...prev,
          ...live.affiliateCategoryCommissions,
        }));
      }
      if (live.bankSettings) {
        setBankSettings(live.bankSettings);
      }
      if (live.provinceDeliverySettings) {
        setProvinceDeliverySettings(live.provinceDeliverySettings);
      }
    });
    return () => {
      unsubFeeds();
      unsubGroups();
      unsubPresence();
      unsubSettings();
    };
  }, [loadCommunityInit]);

  // Silent one-time Firestore base collection & 8 default chat areas init for Super Admins
  useEffect(() => {
    if (isGuest || !auth?.currentUser) return;
    if (isSuperAdminEmail(auth.currentUser.email)) {
      autoInitializeFirestoreOnceForSuperAdmin().catch(() => {});
      ensureDefaultChatGroupsInFirestore().catch(() => {});
    }
  }, [isGuest, userKey]);

  // Precise 30s Firestore presence heartbeat + unload offline signal
  useEffect(() => {
    if (isGuest || !auth?.currentUser || !userKey || userKey === 'guest') return;
    const sendHeartbeat = (isLogin = false) => {
      heartbeatPresenceInFirestore(userKey, {
        email: me.email,
        displayName: profile.displayName || me.displayName,
        photoDataUrl: profile.photoDataUrl || me.photoDataUrl,
        isLogin,
        activeGroupId: activeGroupRef.current,
      }).catch(() => {});
    };

    sendHeartbeat(true);
    const timer = window.setInterval(() => {
      sendHeartbeat(false);
    }, 30_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        sendHeartbeat(false);
      }
    };
    const handleOfflineExit = () => {
      markPresenceOfflineInFirestore(userKey).catch(() => {});
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handleOfflineExit);
    window.addEventListener('beforeunload', handleOfflineExit);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handleOfflineExit);
      window.removeEventListener('beforeunload', handleOfflineExit);
    };
  }, [isGuest, userKey, me.email, activeGroupId]);

  // WebSocket real-time connection for Feeds, Chat, Presence, Catalog & Maintenance
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;

    const connect = async () => {
      if (closed) return;
      let ws: WebSocket;
      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        ws = new WebSocket(`${protocol}//${window.location.host}/ws/community`);
      } catch {
        return;
      }
      wsRef.current = ws;

      ws.onerror = () => {
        // Ignore transient WS errors cleanly (Firestore real-time listeners remain active)
      };

      ws.onopen = async () => {
        let token = '';
        try {
          const currentUser = auth?.currentUser;
          if (currentUser && !auth?.isDummy && typeof currentUser.getIdToken === 'function') {
            token = await currentUser.getIdToken();
          }
        } catch {}
        if (closed || ws.readyState !== WebSocket.OPEN) return;
        try {
          ws.send(
            JSON.stringify({
              type: 'auth',
              token,
              userId: userKey,
              email: me.email,
              displayName: profile.displayName || me.displayName,
              photoDataUrl: profile.photoDataUrl || me.photoDataUrl,
              groupId: activeGroupRef.current,
            })
          );
        } catch {
          return;
        }
        if (pingTimer) window.clearInterval(pingTimer);
        pingTimer = window.setInterval(() => {
          try {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'ping' }));
            }
          } catch {}
        }, 15000);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data || '{}'));
          if (msg.type === 'auth:ok') {
            if (msg.role) setUserRole(msg.role);
            if (msg.maintenance) setMaintenance(msg.maintenance);
          } else if (msg.type === 'presence:update' && Array.isArray(msg.members)) {
            setWsOnlineMembers(msg.members);
          } else if (msg.type === 'chat:new' && msg.message) {
            const m = msg.message as ChatMessage;
            setMessagesByGroup((prev) => {
              const list = prev[m.groupId] || [];
              if (list.some((existing) => existing.id === m.id)) return prev;
              return { ...prev, [m.groupId]: [...list, m] };
            });
          } else if (msg.type === 'chat:deleted' && msg.groupId && msg.msgId) {
            setMessagesByGroup((prev) => ({
              ...prev,
              [msg.groupId]: (prev[msg.groupId] || []).filter((x) => x.id !== msg.msgId),
            }));
          } else if (msg.type === 'feed:new' && msg.post) {
            setFeeds((prev) => [msg.post, ...prev.filter((f) => f.id !== msg.post.id)]);
          } else if (msg.type === 'feed:like' && msg.feedId) {
            setFeeds((prev) =>
              prev.map((f) => (f.id === msg.feedId ? { ...f, likes: msg.likes || [] } : f))
            );
          } else if (msg.type === 'feed:comment' && msg.feedId && msg.comment) {
            setFeeds((prev) =>
              prev.map((f) =>
                f.id === msg.feedId
                  ? {
                      ...f,
                      comments: f.comments.some((c) => c.id === msg.comment.id)
                        ? f.comments
                        : [...f.comments, msg.comment],
                    }
                  : f
              )
            );
          } else if (msg.type === 'feed:deleted' && msg.feedId) {
            setFeeds((prev) => prev.filter((f) => f.id !== msg.feedId));
          } else if (msg.type === 'groups:updated' && msg.group) {
            setChatGroups((prev) =>
              prev.some((g) => g.id === msg.group.id) ? prev : [...prev, msg.group]
            );
          } else if (msg.type === 'groups:deleted' && msg.groupId) {
            setChatGroups((prev) => prev.filter((g) => g.id !== msg.groupId));
          } else if (msg.type === 'catalog:updated') {
            void loadCommunityInit().catch(() => {});
          } else if (msg.type === 'maintenance:updated' && msg.maintenance) {
            setMaintenance(msg.maintenance);
          } else if (msg.type === 'settings:updated') {
            if (msg.bankSettings && typeof msg.bankSettings === 'object') {
              setBankSettings(msg.bankSettings);
            }
            if (Array.isArray(msg.provinceDeliverySettings)) {
              setProvinceDeliverySettings(msg.provinceDeliverySettings);
            }
          } else if (msg.type === 'courses:updated') {
            setCoursesTick((n) => n + 1);
          } else if (typeof msg.type === 'string' && msg.type.startsWith('rtc:')) {
            rtcListenersRef.current.forEach((fn) => fn(msg as RtcSignalEvent));
          } else if (msg.type === 'admin:alert' && msg.report) {
            showToast(
              msg.report.type === 'anti_obscenity'
                ? isEn
                  ? 'Security alert: censored term (***) detected in chat.'
                  : 'Alerta de segurança: termo censurado (***) no chat.'
                : isEn
                  ? `New report: ${msg.report.reportedName}`
                  : `Nova denúncia: ${msg.report.reportedName}`,
              'info'
            );
          } else if (msg.type === 'admin:affiliate_sale' && msg.sale) {
            showToast(
              isEn
                ? `New affiliate sale ${msg.sale.saleNumber} (${msg.sale.affiliateCode})`
                : `Nova venda de afiliado ${msg.sale.saleNumber} (${msg.sale.affiliateCode})`,
              'info'
            );
            void loadCommunityInit().catch(() => {});
          } else if (msg.type === 'support:updated' || msg.type === 'support:settings') {
            window.dispatchEvent(new CustomEvent('allva:support-updated', { detail: msg }));
            if (msg.type === 'support:updated') {
              if (msg.senderRole === 'admin' && msg.userId === me.userId) {
                showToast(
                  isEn
                    ? 'Support: an administrator replied to your message.'
                    : 'Suporte: um administrador respondeu à sua mensagem.',
                  'info'
                );
              } else if (msg.senderRole === 'user' && msg.userId !== me.userId) {
                showToast(
                  isEn
                    ? `New support message from ${msg.userName || 'a user'}.`
                    : `Nova mensagem de suporte de ${msg.userName || 'um utilizador'}.`,
                  'info'
                );
              }
            }
          }
        } catch {}
      };

      ws.onclose = () => {
        if (pingTimer) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        if (!closed) {
          reconnectTimer = window.setTimeout(() => {
            void connect().catch(() => {});
          }, 3500);
        }
      };
    };

    void connect().catch(() => {});
    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (pingTimer) window.clearInterval(pingTimer);
      try {
        wsRef.current?.close();
      } catch {}
    };
  }, [userKey, me.email, me.displayName, me.photoDataUrl, profile.displayName, profile.photoDataUrl]);

  const handleSelectGroup = (groupId: string) => {
    setActiveGroupId(groupId);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'join_group', groupId }));
      } catch {}
    }
  };

  // Merge base catalog + admin overrides + custom products
  const allMergedProducts = useMemo<StoreProduct[]>(() => {
    const overriddenBase = STORE_PRODUCTS.map((p) => {
      const ov = productOverrides[p.id];
      const skuRef = ov?.skuRef || p.skuRef || BASE_META_SKU_MAP.get(p.id);
      return {
        ...p,
        ...(ov || {}),
        ...(skuRef ? { skuRef } : {}),
      } as StoreProduct;
    });
    return [...customProducts, ...overriddenBase];
  }, [productOverrides, customProducts]);

  const visibleStoreProducts = useMemo(
    () => allMergedProducts.filter((p) => !p.hidden),
    [allMergedProducts]
  );

  useEffect(() => {
    try {
      localStorage.setItem(`allva_store_cart_v2_${userKey}`, JSON.stringify(cart));
    } catch {}
  }, [cart, userKey]);

  const handleToggleSave = async (productId: string) => {
    const wasSaved = savedIds.includes(productId);
    setSavedIds((prev) =>
      wasSaved ? prev.filter((id) => id !== productId) : [productId, ...prev]
    );
    toggleSavedProductInFirestore(userKey, productId, !wasSaved).catch(() => {});
    try {
      const res = await fetch(apiUrl('/api/store/save'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, userId: userKey }),
      });
      if (isApiUnavailableResponse(res)) {
        showToast(
          !wasSaved
            ? isEn
              ? 'Product saved to your profile!'
              : 'Produto guardado nas Definições!'
            : isEn
              ? 'Removed from saved products.'
              : 'Removido dos produtos gravados.',
          'info'
        );
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setSavedIds(Array.isArray(data.savedIds) ? data.savedIds : []);
        showToast(
          data.saved
            ? isEn
              ? 'Product saved to your profile!'
              : 'Produto guardado nas Definições!'
            : isEn
              ? 'Removed from saved products.'
              : 'Removido dos produtos gravados.',
          'info'
        );
      }
    } catch {
      showToast(
        !wasSaved
          ? isEn
            ? 'Product saved locally/cloud!'
            : 'Produto guardado no perfil!'
          : isEn
            ? 'Removed from saved products.'
            : 'Removido dos produtos gravados.',
        'info'
      );
    }
  };

  const triggerFlyToCart = (triggerRect: DOMRect | undefined, label: string) => {
    const cartRect = cartButtonRef.current?.getBoundingClientRect();
    if (!triggerRect || !cartRect) {
      setCartBounce(true);
      window.setTimeout(() => setCartBounce(false), 380);
      return;
    }

    const tokenId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setFlyingTokens((prev) => [
      ...prev,
      {
        id: tokenId,
        startX: triggerRect.left + triggerRect.width / 2,
        startY: triggerRect.top + triggerRect.height / 2,
        endX: cartRect.left + cartRect.width / 2,
        endY: cartRect.top + cartRect.height / 2,
        label,
      },
    ]);

    window.setTimeout(() => {
      setCartBounce(true);
      window.setTimeout(() => setCartBounce(false), 360);
    }, 380);

    window.setTimeout(() => {
      setFlyingTokens((prev) => prev.filter((t) => t.id !== tokenId));
    }, 560);
  };

  const handleAddToCart = (
    product: StoreProduct,
    qty = 1,
    variantLabel?: string,
    overridePriceKz?: number,
    triggerRect?: DOMRect
  ) => {
    setOrderReceipt(null);
    const unitPriceKz = overridePriceKz ?? product.priceKz;
    const cartKey = variantLabel ? `${product.id}::${variantLabel}` : product.id;

    triggerFlyToCart(triggerRect, isEn ? product.nameEn : product.namePt);

    setCart((prev) => {
      const existing = prev.find((i) => i.cartKey === cartKey);
      if (existing) {
        return prev.map((i) =>
          i.cartKey === cartKey ? { ...i, quantity: i.quantity + qty } : i
        );
      }
      return [...prev, { cartKey, productId: product.id, variantLabel, unitPriceKz, quantity: qty }];
    });
  };

  const handleUpdateQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.cartKey === cartKey ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const cartDetails = useMemo(() => {
    return cart
      .map((item) => {
        const product = allMergedProducts.find((p) => p.id === item.productId);
        if (!product) return null;
        return { ...item, product, lineTotalKz: item.unitPriceKz * item.quantity };
      })
      .filter(Boolean) as Array<CartItem & { product: StoreProduct; lineTotalKz: number }>;
  }, [cart, allMergedProducts]);

  const totalItemsCount = cartDetails.reduce((sum, i) => sum + i.quantity, 0);
  const subtotalKz = cartDetails.reduce((sum, i) => sum + i.lineTotalKz, 0);
  const selectedHub =
    provinceDeliverySettings.find((p) => p.province === deliveryProvince) ||
    provinceDeliverySettings[0] ||
    DEFAULT_PROVINCE_DELIVERY_SETTINGS[0];
  const shippingKz = cartDetails.length > 0 ? selectedHub.shippingKz : 0;
  const grandTotalKz = subtotalKz + shippingKz;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartDetails.length === 0 || orderSubmitting) return;
    if (!customerName.trim() || !customerPhone.trim() || !deliveryAddress.trim()) {
      showToast(
        isEn
          ? 'Please enter name, +244 phone, and delivery address.'
          : 'Preencha nome, telemóvel e morada de entrega.',
        'error'
      );
      return;
    }

    const resolvedMethod: InvoicePaymentMethod =
      paymentMethod === 'express' ? 'express' : ibanBank;
    const bankSnapshot =
      bankSettings[resolvedMethod] || DEFAULT_BANK_SETTINGS[resolvedMethod];
    const pickupPointLabel = selectedHub
      ? `${selectedHub.hubCity}${selectedHub.pickupSpotPt ? ` · ${selectedHub.pickupSpotPt}` : ''}`
      : undefined;

    setOrderSubmitting(true);
    try {
      const data = await createStoreOrderInFirestore({
        userId: userKey,
        customerName: customerName.trim(),
        customerEmail: me.email,
        phone: customerPhone.trim(),
        province: deliveryProvince,
        address: deliveryAddress.trim(),
        pickupPointLabel,
        shippingKz,
        paymentMethodKey: resolvedMethod,
        bankSnapshot,
        items: cartDetails.map((c) => ({
          productId: c.productId,
          name: c.product.namePt,
          variantLabel: c.variantLabel,
          unitPriceKz: c.unitPriceKz,
          quantity: c.quantity,
        })),
      });

      setOrderReceipt(data.receipt);
      setLastInvoice(data.invoice || null);
      setCart([]);
      let pdfDownloaded = false;
      if (data.invoice) {
        try {
          await generateInvoicePdf(data.invoice, bankSettings);
          pdfDownloaded = true;
        } catch (pdfErr) {
          console.warn('Auto invoice PDF download warning:', pdfErr);
        }
      }
      showToast(
        isEn
          ? pdfDownloaded
            ? `Order ${data.receipt.id} confirmed & invoice PDF downloaded!`
            : `Order ${data.receipt.id} confirmed! Click "Download Invoice PDF" below.`
          : pdfDownloaded
            ? `Pedido ${data.receipt.id} confirmado e fatura PDF gerada!`
            : `Pedido ${data.receipt.id} confirmado! Pode descarregar a fatura PDF abaixo.`,
        'success'
      );
    } catch (err: any) {
      showToast(
        err?.message || (isEn ? 'Failed to confirm order.' : 'Erro ao confirmar pedido.'),
        'error'
      );
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handleSubmitPartnership = async (
    entry: Omit<PartnershipSubmission, 'id' | 'createdAt'>
  ) => {
    const fallbackRecord: PartnershipSubmission = {
      id: `PAR-${Date.now()}`,
      createdAt: new Date().toISOString(),
      ...entry,
    };
    try {
      const res = await fetch(apiUrl('/api/store/partnership'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: userKey, ...entry }),
      });
      if (isApiUnavailableResponse(res)) {
        const ok = await savePartnershipToFirestore(fallbackRecord);
        if (!ok) {
          throw new Error(isEn ? 'Failed to submit inquiry.' : 'Falha ao enviar proposta.');
        }
        setPartnerships((prev) => [fallbackRecord, ...prev]);
        showToast(isEn ? 'Partnership inquiry submitted!' : 'Proposta de parceria enviada!', 'success');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.record) {
        throw new Error(
          data.error || (isEn ? 'Failed to submit inquiry.' : 'Falha ao enviar proposta.')
        );
      }
      savePartnershipToFirestore(data.record).catch(() => {});
      setPartnerships((prev) => [data.record, ...prev]);
      showToast(
        isEn ? 'Partnership inquiry submitted!' : 'Proposta de parceria enviada!',
        'success'
      );
    } catch (err) {
      const ok = await savePartnershipToFirestore(fallbackRecord);
      if (ok) {
        setPartnerships((prev) => [fallbackRecord, ...prev]);
        showToast(isEn ? 'Partnership inquiry submitted!' : 'Proposta de parceria enviada!', 'success');
        return;
      }
      throw err;
    }
  };

  const handleSubmitAffiliate = async (
    entry: Omit<AffiliateSubmission, 'id' | 'createdAt' | 'affiliateCode'>
  ) => {
    const fallbackRecord: AffiliateSubmission = {
      id: `AF-${Date.now()}`,
      affiliateCode: `ALLVA-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      createdAt: new Date().toISOString(),
      ...entry,
    };
    try {
      const res = await fetch(apiUrl('/api/store/affiliate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: userKey, ...entry }),
      });
      if (isApiUnavailableResponse(res)) {
        const ok = await saveAffiliateToFirestore(fallbackRecord);
        if (!ok) {
          throw new Error(isEn ? 'Failed to register affiliate.' : 'Falha ao registar afiliado.');
        }
        setAffiliates((prev) => [fallbackRecord, ...prev]);
        setActiveTab('affiliate_sales');
        showToast(isEn ? 'Affiliate code activated!' : 'Código de afiliado activado!', 'success');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.record) {
        throw new Error(
          data.error || (isEn ? 'Failed to register affiliate.' : 'Falha ao registar afiliado.')
        );
      }
      saveAffiliateToFirestore(data.record).catch(() => {});
      setAffiliates((prev) => [data.record, ...prev]);
      setActiveTab('affiliate_sales');
      showToast(
        isEn ? 'Affiliate code activated!' : 'Código de afiliado activado!',
        'success'
      );
    } catch (err) {
      const ok = await saveAffiliateToFirestore(fallbackRecord);
      if (ok) {
        setAffiliates((prev) => [fallbackRecord, ...prev]);
        setActiveTab('affiliate_sales');
        showToast(isEn ? 'Affiliate code activated!' : 'Código de afiliado activado!', 'success');
        return;
      }
      throw err;
    }
  };

  const handleSaveProfile = async (next: {
    displayName: string;
    bio: string;
    photoDataUrl?: string;
    phoneNumber?: string;
    phoneVisible?: boolean;
  }) => {
    saveStoreProfileToFirestore(userKey, { ...next, email: me.email, savedIds }).catch(() => {});
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(apiUrl('/api/store/profile'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ userId: userKey, ...next }),
      });
      if (isApiUnavailableResponse(res)) {
        setProfile((prev) => ({ ...prev, ...next }));
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.profile) {
        throw new Error(
          data.error || (isEn ? 'Failed to save profile.' : 'Falha ao guardar perfil.')
        );
      }
      setProfile(data.profile);
    } catch {
      setProfile((prev) => ({ ...prev, ...next }));
    }
  };

  const handleSignOut = () => {
    (window as any).guestAuthBypass = false;
    if (auth && !auth.isDummy) {
      signOut(auth).finally(() => window.location.reload());
    } else {
      window.location.reload();
    }
  };

  const isAdmin = userRole === 'admin' || userRole === 'super_admin';

  // Platform Maintenance Gate: blocks regular users; Admins & Super Admins bypass
  if (maintenance.enabled && !isAdmin) {
    return (
      <div className="h-[100dvh] w-full bg-[#0b0b10] text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full rounded-2xl bg-[#14141c] border border-amber-500/35 p-8 space-y-5 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl overflow-hidden mx-auto bg-[#0a2f35]">
            <img
              src="/assets/aistudio/IMG_8017_c360fe63.jpeg"
              alt="AllvaTronics"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-400">
            <Wrench className="w-4 h-4" />
            <span>{isEn ? 'Scheduled Maintenance' : 'Manutenção da Plataforma'}</span>
          </div>
          <h1
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-2xl font-bold text-white"
          >
            AllvaTronics
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {isEn ? maintenance.messageEn : maintenance.messagePt}
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{isEn ? 'Sign Out' : 'Terminar Sessão'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{ fontFamily: 'var(--font-store)' }}
      className="h-[100dvh] w-full bg-[#0f0f13] text-slate-100 flex flex-col overflow-hidden"
    >
      {/* Top Bar: Borderless Official Logo | Conditional Cart (ONLY in Store) + Account Settings + Top-Right Menu Button */}
      <header className="shrink-0 bg-[#14141a]/95 backdrop-blur-md border-b border-[#2d2d33] z-30">
        {maintenance.enabled && isAdmin && (
          <div className="bg-amber-500/15 border-b border-amber-500/35 px-4 py-1.5 text-center text-[11px] font-semibold text-amber-300">
            {isEn
              ? 'Maintenance Mode is ACTIVE — Only Admins & Super Admins can access right now.'
              : 'Modo de Manutenção ATIVO — Apenas Administradores conseguem aceder agora.'}
          </div>
        )}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('welcome')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#0a2f35] shrink-0">
              <img
                src="/assets/aistudio/IMG_8017_c360fe63.jpeg"
                alt="AllvaTronics"
                className="w-full h-full object-cover"
              />
            </div>
            <span
              style={{ fontFamily: 'var(--font-display)' }}
              className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
            >
              AllvaTronics
            </span>
          </button>

          {/* Right Slot: Cart (ONLY on Store tab) + Account Settings + Menu Button (where Exit used to be) */}
          <div className="flex items-center gap-2 shrink-0">
            {activeTab === 'store' && (
              <motion.button
                ref={cartButtonRef}
                type="button"
                animate={cartBounce ? { scale: [1, 1.18, 0.96, 1] } : { scale: 1 }}
                transition={{ duration: 0.32 }}
                onClick={() => setCartOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white text-xs font-semibold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">{isEn ? 'Cart' : 'Carrinho'}</span>
                <span className="font-mono tabular-nums bg-black/25 px-1.5 py-0.5 rounded">
                  {totalItemsCount}
                </span>
              </motion.button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isGuest) {
                  setAuthPromptOpen(true);
                } else {
                  setSettingsOpen(true);
                }
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0f0f13] hover:bg-[#1e1e26] border border-[#2d2d33] text-slate-200 text-xs font-medium cursor-pointer transition-colors"
              title={isGuest ? (isEn ? 'Sign In / Sign Up' : 'Entrar / Cadastrar') : (isEn ? 'Account Settings' : 'Definições da Conta')}
            >
              {!isGuest && profile.photoDataUrl ? (
                <img
                  src={profile.photoDataUrl}
                  alt="Perfil"
                  className="w-5 h-5 rounded-md object-cover shrink-0"
                />
              ) : (
                <User className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              {isGuest ? (
                <span className="text-[11px] font-semibold text-emerald-300">{isEn ? 'Sign Up' : 'Entrar'}</span>
              ) : (
                <Settings className="w-3.5 h-3.5 text-slate-400 hidden sm:inline shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-expanded={menuOpen}
              aria-label={isEn ? 'Open menu' : 'Abrir menu'}
              className="px-3.5 py-2 rounded-xl bg-[#1a1a23] hover:bg-[#242432] border border-[#2d2d39] text-slate-100 text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">{isEn ? 'Menu' : 'Menu'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-Viewport Dark Curved Curtain Menu */}
      <CurtainMenu
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeTab={activeTab}
        language={language}
        appTheme={appTheme}
        userRole={userRole}
        isAffiliate={affiliates.length > 0}
        isGuest={isGuest}
        onChangeLanguage={setLanguage}
        onChangeAppTheme={setAppTheme}
        onRequireAuth={() => {
          if (onRequireAuth) onRequireAuth();
          else setAuthPromptOpen(true);
        }}
        onNavigate={(id) => {
          if (isGuest && (id === 'prototyping' || id === 'feeds_chat')) {
            setAuthPromptOpen(true);
            return;
          }
          if (id === 'prototyping') {
            onOpenPrototyping();
          } else {
            setActiveTab(id);
          }
        }}
        onSignOut={handleSignOut}
      />

      {/* Guest Registration / Sign-In Prompt Modal */}
      <AnimatePresence>
        {authPromptOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setAuthPromptOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl bg-[#16161c] border border-[#2d2d39] p-6 space-y-4 shadow-2xl text-center"
            >
              <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center">
                <User className="w-6 h-6 text-emerald-400" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-white">
                  {isEn ? 'Create your account' : 'Crie a sua conta'}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {isEn
                    ? 'Sign up or sign in to access your profile, Feeds & Chat, Prototyping Hub, course exercises, and suggested lessons.'
                    : 'Cadastre-se ou inicie sessão para aceder ao seu perfil, Feeds & Chat, Prototipagem, exercícios dos cursos e sugestões de vídeo.'}
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthPromptOpen(false);
                    if (onRequireAuth) onRequireAuth();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  {isEn ? 'Sign In / Create Account' : 'Entrar / Cadastrar Agora'}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthPromptOpen(false)}
                  className="w-full py-2 px-4 rounded-xl bg-[#0f0f15] hover:bg-[#1e1e28] border border-[#2d2d39] text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {isEn ? 'Continue browsing' : 'Continuar a explorar'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Scrollable Portal Viewport */}
      <main className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
          {activeTab === 'welcome' && (
            <StoreWelcomeTab
              language={language}
              onNavigateTab={(tab) => {
                if (isGuest && tab === 'feeds_chat') {
                  setAuthPromptOpen(true);
                  return;
                }
                setActiveTab(tab);
              }}
              onOpenPrototyping={() => {
                if (isGuest) {
                  setAuthPromptOpen(true);
                  return;
                }
                onOpenPrototyping();
              }}
            />
          )}

          {activeTab === 'about' && (
            <StoreAboutTab
              language={language}
              onOpenStore={() => setActiveTab('store')}
              onOpenPrototyping={() => {
                if (isGuest) {
                  setAuthPromptOpen(true);
                  return;
                }
                onOpenPrototyping();
              }}
              onOpenPartners={() => setActiveTab('help_partners')}
            />
          )}

          {activeTab === 'store' && (
            <StoreShopTab
              language={language}
              products={visibleStoreProducts}
              savedIds={savedIds}
              onToggleSave={handleToggleSave}
              onAddToCart={handleAddToCart}
              onOpenCart={() => setCartOpen(true)}
              cartCount={totalItemsCount}
            />
          )}

          {activeTab === 'feeds_chat' && !isGuest && (
            <FeedsAndChatTab
              language={language}
              userRole={userRole}
              displayName={profile.displayName || me.displayName}
              photoDataUrl={profile.photoDataUrl || me.photoDataUrl}
              feeds={feeds}
              chatGroups={chatGroups}
              onlineMembers={onlineMembers}
              activeGroupId={activeGroupId}
              messagesByGroup={messagesByGroup}
              onSelectGroup={handleSelectGroup}
              onMessagesLoaded={(gId, msgs) =>
                setMessagesByGroup((prev) => ({ ...prev, [gId]: msgs }))
              }
              onOpenMyProfile={() => setSettingsOpen(true)}
              onFeedsChange={setFeeds}
              onNotify={showToast}
            />
          )}

          {activeTab === 'courses' && (
            <CoursesTab
              language={language}
              userRole={userRole}
              isGuest={isGuest}
              onRequireAuth={() => setAuthPromptOpen(true)}
              displayName={profile.displayName || me.displayName}
              chatGroups={chatGroups}
              sendWs={sendWsPayload}
              subscribeRtc={subscribeRtc}
              coursesTick={coursesTick}
              bankSettings={bankSettings}
              onNotify={showToast}
            />
          )}

          {activeTab === 'help_partners' && (
            <StoreHelpPartnersTab
              language={language}
              userId={me?.userId}
              userRole={userRole}
              partnerships={partnerships}
              affiliates={affiliates}
              provinceDeliverySettings={provinceDeliverySettings}
              onSubmitPartnership={handleSubmitPartnership}
              onSubmitAffiliate={handleSubmitAffiliate}
              onNavigateRoute={(target) => {
                if (target === 'store') setActiveTab('store');
                else if (target === 'cart') setCartOpen(true);
                else if (target === 'courses') setActiveTab('courses');
                else if (target === 'feeds') {
                  if (isGuest) setAuthPromptOpen(true);
                  else setActiveTab('feeds_chat');
                } else if (target === 'admin' && isAdmin) setActiveTab('admin');
                else if (target === 'profile') setSettingsOpen(true);
                else if (target === 'editor' || target === 'allvacreator') {
                  if (isGuest) setAuthPromptOpen(true);
                  else onOpenPrototyping();
                }
              }}
            />
          )}

          {activeTab === 'affiliate_sales' && affiliates.length > 0 && (
            <AffiliateSalesTab
              language={language}
              products={visibleStoreProducts}
              affiliates={affiliates}
              categoryCommissions={affiliateCategoryCommissions}
              onSaleRecorded={loadCommunityInit}
              onNotify={showToast}
            />
          )}

          {activeTab === 'admin' && isAdmin && (
            <AdminPanelTab
              language={language}
              userRole={userRole}
              allProducts={allMergedProducts}
              onlineMembers={onlineMembers}
              onSettingsUpdated={(nextBank, nextProvinces) => {
                setBankSettings(nextBank);
                setProvinceDeliverySettings(nextProvinces);
              }}
              onCatalogRefresh={() => loadCommunityInit(true)}
              onNotify={showToast}
            />
          )}
        </div>

        {/* Quiet Official Footer */}
        <footer className="border-t border-[#24242c] mt-8 py-6 px-4 sm:px-6 text-xs text-slate-500">
          <div className="max-w-7xl mx-auto flex items-center justify-center text-center">
            <span>AllvaTronics · Tech For Makers · Angola</span>
          </div>
        </footer>
      </main>

      {/* Fly-to-Cart Particle Animation Layer */}
      <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
        <AnimatePresence>
          {flyingTokens.map((tok) => (
            <motion.div
              key={tok.id}
              initial={{
                x: tok.startX - 18,
                y: tok.startY - 18,
                scale: 1,
                opacity: 1,
              }}
              animate={{
                x: tok.endX - 14,
                y: tok.endY - 14,
                scale: 0.45,
                opacity: 0.25,
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
              className="fixed top-0 left-0 w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-indigo-600 shadow-lg shadow-emerald-500/40 flex items-center justify-center text-white"
            >
              <ShoppingBag className="w-4 h-4" />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* User Settings Modal (Photo, Bio, Password, Saved Products, PT/EN & Sign Out) */}
      <StoreSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        language={language}
        profile={profile}
        affiliateCode={affiliates[0]?.affiliateCode}
        savedIds={savedIds}
        products={visibleStoreProducts}
        onSaveProfile={handleSaveProfile}
        onRemoveSaved={(productId) => handleToggleSave(productId)}
        onAddToCart={(product, qty) => handleAddToCart(product, qty)}
        onNotify={showToast}
        onChangeLanguage={setLanguage}
        onSignOut={handleSignOut}
      />

      {/* Slide-Over Cart & National Checkout Drawer */}
      <AnimatePresence>
        {cartOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end"
            onClick={() => setCartOpen(false)}
          >
            <motion.aside
              initial={{ x: 420 }}
              animate={{ x: 0 }}
              exit={{ x: 420 }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="w-full max-w-md bg-[#16161a] border-l border-[#2d2d33] h-full flex flex-col shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-[#2d2d33] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-emerald-400" />
                  <h2 className="text-base font-bold text-white">
                    {isEn ? 'Your Store Cart' : 'O Seu Carrinho'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#24242c] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
                {orderReceipt ? (
                  <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/40 p-5 space-y-3">
                    <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>
                        {isEn
                          ? `Order ${orderReceipt.id} Confirmed`
                          : `Pedido ${orderReceipt.id} Confirmado`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {isEn
                        ? `Thank you, ${orderReceipt.customerName}. Dispatch to ${orderReceipt.province} (${orderReceipt.address}) is scheduled via ${orderReceipt.paymentMethod}.`
                        : `Obrigado, ${orderReceipt.customerName}. O envio para ${orderReceipt.province} (${orderReceipt.address}) foi registado via ${orderReceipt.paymentMethod}.`}
                    </p>
                    <div className="pt-2 border-t border-emerald-500/20 text-xs font-mono tabular-nums space-y-1 text-slate-200">
                      <div className="flex justify-between">
                        <span>{isEn ? 'Items' : 'Artigos'}</span>
                        <span>{orderReceipt.itemCount}</span>
                      </div>
                      <div className="flex justify-between font-bold text-emerald-300">
                        <span>{isEn ? 'Total' : 'Total (AOA)'}</span>
                        <span>{formatKZ(orderReceipt.totalKz)}</span>
                      </div>
                    </div>
                    {lastInvoice && (
                      <button
                        type="button"
                        onClick={() => generateInvoicePdf(lastInvoice, bankSettings)}
                        className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <FileDown className="w-4 h-4" />
                        <span>{isEn ? 'Download Invoice PDF' : 'Descarregar Fatura PDF'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setOrderReceipt(null);
                        setLastInvoice(null);
                        setCartOpen(false);
                      }}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      {isEn ? 'Continue Shopping' : 'Continuar na Loja'}
                    </button>
                  </div>
                ) : cartDetails.length === 0 ? (
                  <div className="text-center py-12 space-y-3">
                    <p className="text-sm text-slate-400">
                      {isEn ? 'Your cart is currently empty.' : 'O seu carrinho está vazio.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setCartOpen(false);
                        setActiveTab('store');
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      {isEn ? 'Browse Store' : 'Explorar Produtos'}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-3">
                      <AnimatePresence>
                        {cartDetails.map((item) => (
                          <motion.div
                            layout
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: 40 }}
                            key={item.cartKey}
                            className="p-3 rounded-xl bg-[#0f0f13] border border-[#24242c] flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-white truncate">
                                {isEn ? item.product.nameEn : item.product.namePt}
                              </div>
                              {item.variantLabel && (
                                <div className="text-[11px] font-mono text-indigo-300 truncate">
                                  {item.variantLabel}
                                </div>
                              )}
                              <div className="text-xs font-mono tabular-nums text-emerald-400 mt-0.5">
                                {formatKZ(item.lineTotalKz)}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleUpdateQty(item.cartKey, -1)}
                                className="w-7 h-7 rounded-lg bg-[#1a1a22] hover:bg-[#252530] flex items-center justify-center text-slate-300 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-6 text-center text-xs font-mono tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleUpdateQty(item.cartKey, 1)}
                                className="w-7 h-7 rounded-lg bg-[#1a1a22] hover:bg-[#252530] flex items-center justify-center text-slate-300 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateQty(item.cartKey, -item.quantity)}
                                className="w-7 h-7 rounded-lg text-slate-500 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>

                    <form
                      id="store-checkout-form"
                      onSubmit={handleCheckoutSubmit}
                      className="space-y-3 pt-3 border-t border-[#2d2d33]"
                    >
                      <div className="text-xs font-semibold text-white">
                        {isEn ? 'National Delivery Details' : 'Dados de Entrega Nacional'}
                      </div>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder={isEn ? 'Full name *' : 'Nome completo *'}
                        className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                        required
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+244 946 644 558"
                          className="bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none font-mono"
                          required
                        />
                        <select
                          value={deliveryProvince}
                          onChange={(e) => setDeliveryProvince(e.target.value)}
                          className="bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                        >
                          {provinceDeliverySettings.map((p) => (
                            <option key={p.province} value={p.province}>
                              {p.province}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="text-[11px] text-slate-400 bg-[#0f0f13] border border-[#24242c] rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-1">
                        <span>
                          {isEn ? 'Pickup / Hub:' : 'Ponto de Entrega:'}{' '}
                          <strong className="text-slate-200">{selectedHub.hubCity}</strong>
                          {selectedHub.pickupSpotPt ? ` — ${selectedHub.pickupSpotPt}` : ''}
                        </span>
                        {selectedHub.deliveryEtaPt && (
                          <span className="font-mono text-emerald-400">{selectedHub.deliveryEtaPt}</span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder={isEn ? 'Municipality / neighborhood *' : 'Município / bairro / referência *'}
                        className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                        required
                      />
                      <div className="space-y-2">
                        <label className="block text-[11px] font-semibold text-slate-300">
                          {isEn ? 'Payment Methods' : 'Métodos de Pagamentos'}
                        </label>
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value as 'express' | 'iban')}
                          className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                        >
                          <option value="express">Multicaixa Express</option>
                          <option value="iban">
                            {isEn ? 'Bank Transfer (IBAN)' : 'Transferência Bancária (IBAN)'}
                          </option>
                        </select>
                        {paymentMethod === 'iban' && (
                          <select
                            aria-label="Selecionar banco IBAN"
                            value={ibanBank}
                            onChange={(e) =>
                              setIbanBank(e.target.value as 'iban_atlantico' | 'iban_bai')
                            }
                            className="w-full bg-[#0f0f13] border border-emerald-500/40 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                          >
                            <option value="iban_atlantico">Banco Atlântico</option>
                            <option value="iban_bai">Banco Angolano de Investimentos (BAI)</option>
                          </select>
                        )}
                      </div>
                    </form>
                  </>
                )}
              </div>

              {cartDetails.length > 0 && !orderReceipt && (
                <div className="p-5 border-t border-[#2d2d33] bg-[#121218] space-y-3">
                  <div className="space-y-1 text-xs font-mono tabular-nums">
                    <div className="flex justify-between text-slate-400">
                      <span>Subtotal</span>
                      <span>{formatKZ(subtotalKz)}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>
                        {isEn ? `Shipping (${deliveryProvince})` : `Transporte (${deliveryProvince})`}
                      </span>
                      <span className={shippingKz === 0 ? 'text-emerald-400 font-semibold' : ''}>
                        {shippingKz === 0 ? (isEn ? 'FREE' : 'GRÁTIS') : formatKZ(shippingKz)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-emerald-400 pt-1 border-t border-[#24242c]">
                      <span>Total</span>
                      <span>{formatKZ(grandTotalKz)}</span>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={orderSubmitting}
                    form="store-checkout-form"
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 hover:from-emerald-400 hover:to-indigo-500 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer transition-all flex items-center justify-center gap-2"
                  >
                    {orderSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{isEn ? 'Confirm Order' : 'Confirmar Pedido'}</span>
                  </button>
                </div>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
