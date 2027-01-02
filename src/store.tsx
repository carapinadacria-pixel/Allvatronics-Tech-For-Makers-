import React, { createContext, useContext, useState, ReactNode, useCallback, useEffect, useRef } from 'react';
import {
  SchemaElement,
  ToolType,
  Point,
  WireEntity,
  ComponentEntity,
  PcbElement,
  TraceEntity,
  PcbComponentEntity,
  PcbBoardEntity,
  EditorMode,
  PcbToolType,
  AnyElement,
  BlockNode
} from './types';
import { v4 as uuidv4 } from 'uuid';
import { db, auth, isGoogleCloudReady } from './firebase';
import { doc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { normalizeCircuitImage, parseApiErrorResponse } from './lib/imageNormalize';
import { extractActionJsonFromReply, normalizeBuild3DParts } from './lib/creator3dUtils';
import { getComponentPins, getPcbComponentPins } from './lib/pinmap';
import { buildCreatorImportFromPcb, PendingCreatorImport } from './lib/pcbToCreator';

export type AppLanguage = 'pt' | 'en';
const LS_APP_LANG = 'allvatronics_lang';

type AddElementPayload = Omit<WireEntity, 'id'> | Omit<ComponentEntity, 'id'> | Omit<TraceEntity, 'id'> | Omit<PcbComponentEntity, 'id'> | Omit<PcbBoardEntity, 'id'>;

export type ChatContextType = 'electronics' | 'creator';

export interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  imageBase64?: string;
  createdAt?: string;
}

export interface ToastMessage {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

export type CreatorPartsHandler = (
  parts: any[],
  replace?: boolean,
  projectName?: string,
  isPartial?: boolean
) => void;

export const DEFAULT_BLOCKS: BlockNode[] = [
  { id: 'b-start', type: 'start' },
  { id: 'b-forever', type: 'forever' },
  { id: 'b-pin-on', type: 'set_pin', pin: 13, value: 'HIGH' },
  { id: 'b-wait-1', type: 'delay', value: '500' },
  { id: 'b-pin-off', type: 'set_pin', pin: 13, value: 'LOW' },
  { id: 'b-wait-2', type: 'delay', value: '500' },
];

export const DEFAULT_CODE = `void setup() {\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(500);\n  digitalWrite(13, LOW);\n  delay(500);\n}\n`;

const LS_CHAT_ELECTRONICS_PREFIX = 'ai_chat_history_electronics';
const LS_CHAT_CREATOR_PREFIX = 'ai_chat_history_creator';

const getElectronicsChatKey = (uid: string) => `${LS_CHAT_ELECTRONICS_PREFIX}_${uid || 'guest'}`;
const getCreatorChatKey = (uid: string) => `${LS_CHAT_CREATOR_PREFIX}_${uid || 'guest'}`;

function readStoredMessages(key: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  return [];
}

interface EditorContextType {
  mode: EditorMode;
  setMode: (m: EditorMode) => void;
  elements: SchemaElement[];
  setElements: React.Dispatch<React.SetStateAction<SchemaElement[]>>;
  pcbElements: PcbElement[];
  setPcbElements: React.Dispatch<React.SetStateAction<PcbElement[]>>;
  activePcbLayer: 'top' | 'bottom';
  setActivePcbLayer: (layer: 'top' | 'bottom') => void;
  tool: ToolType;
  setTool: (tool: ToolType) => void;
  pcbTool: PcbToolType;
  setPcbTool: (tool: PcbToolType) => void;
  zoom: number;
  setZoom: (z: number) => void;
  pan: Point;
  setPan: (p: Point) => void;
  selectedIds: string[];
  setSelectedIds: (ids: string[]) => void;
  addElement: (el: AddElementPayload) => void;
  updateElement: (id: string, updates: Partial<AnyElement>) => void;
  updateElements: (updates: {id: string, updates: Partial<AnyElement>}[]) => void;
  removeElement: (id: string) => void;
  clearElements: () => void;
  currentProjectId: string | null;
  setCurrentProjectId: (id: string | null) => void;
  currentProjectName: string;
  setCurrentProjectName: (name: string) => void;
  boardTheme: 'dark' | 'light';
  setBoardTheme: (theme: 'dark' | 'light') => void;
  showPcbComponents: boolean;
  diffPairActive: boolean;
  setDiffPairActive: (v: boolean) => void;
  setShowPcbComponents: (s: boolean) => void;
  isSimulating: boolean;
  setIsSimulating: (s: boolean) => void;
  activeWireColor: string;
  setActiveWireColor: (c: string) => void;
  is3DView: boolean;
  setIs3DView: (s: boolean) => void;
  code: string;
  setCode: (c: string) => void;
  blocks: BlockNode[];
  setBlocks: React.Dispatch<React.SetStateAction<BlockNode[]>>;
  isCodePanelOpen: boolean;
  setIsCodePanelOpen: (s: boolean) => void;
  undo: () => void;
  takeSnapshot: () => void;
  userMode: 'beginner' | 'pro';
  setUserMode: (m: 'beginner' | 'pro') => void;
  hasSeenTutorial: boolean;
  setHasSeenTutorial: (v: boolean) => void;
  smartWiring: boolean;
  setSmartWiring: (v: boolean) => void;
  isBlockMode: boolean;
  wireDirection: "auto" | "h-first" | "v-first";
  setWireDirection: (d: "auto" | "h-first" | "v-first") => void;
  setIsBlockMode: (v: boolean) => void;
  activeTutorialId: string | null;
  setActiveTutorialId: (id: string | null) => void;
  isAIChatOpen: boolean;
  setIsAIChatOpen: (s: boolean) => void;
  customComponents: any[];
  setCustomComponents: (components: any[]) => void;
  addCustomComponent: (component: any) => void;
  chatMessages: ChatMessage[];
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  creatorChatMessages: ChatMessage[];
  setCreatorChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  aiWorking: { electronics: boolean; creator: boolean };
  registerCreatorPartsHandler: (handler?: CreatorPartsHandler) => void;
  setCreatorPartsContext: (parts: any[]) => void;
  pendingCreatorImport: PendingCreatorImport | null;
  setPendingCreatorImport: (payload: PendingCreatorImport | null) => void;
  forwardPcbToAllvaCreator: () => PendingCreatorImport | null;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  appTheme: 'dark' | 'light';
  setAppTheme: (theme: 'dark' | 'light') => void;
  toggleAppTheme: () => void;
  clearChatHistory: (ctx: ChatContextType, initialText: string) => void;
  sendChatMessage: (params: {
    context: ChatContextType;
    text: string;
    imageBase64?: string;
  }) => Promise<void>;
  convertPhotoFromChat: (params: {
    imageBase64: string;
    promptText?: string;
  }) => Promise<void>;
  toast: ToastMessage | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  serialLogs: string[];
  addSerialLog: (line: string) => void;
  clearSerialLogs: () => void;
}

const EditorContext = createContext<EditorContextType | undefined>(undefined);

function dedupeElementsById<T extends { id: string }>(items: T[]): T[] {
  if (!Array.isArray(items) || items.length <= 1) return items;
  const seen = new Set<string>();
  let changed = false;
  const result = items.map((item, idx) => {
    if (!item || typeof item !== 'object') return item;
    const base = (item.id || `el_${idx}`).trim() || `el_${idx}`;
    let nextId = base;
    let suffix = 1;
    while (seen.has(nextId)) {
      nextId = `${base}_${suffix++}`;
    }
    seen.add(nextId);
    if (nextId !== item.id) {
      changed = true;
      return { ...item, id: nextId };
    }
    return item;
  });
  return changed ? result : items;
}

export function EditorProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<EditorMode>('schematic');
  const [elements, setRawElements] = useState<SchemaElement[]>([]);
  const [pcbElements, setRawPcbElements] = useState<PcbElement[]>([]);
  const setElements = useCallback<React.Dispatch<React.SetStateAction<SchemaElement[]>>>((action) => {
    setRawElements((prev) => dedupeElementsById(typeof action === 'function' ? action(prev) : action));
  }, []);
  const setPcbElements = useCallback<React.Dispatch<React.SetStateAction<PcbElement[]>>>((action) => {
    setRawPcbElements((prev) => dedupeElementsById(typeof action === 'function' ? action(prev) : action));
  }, []);
  const [activePcbLayer, setActivePcbLayer] = useState<'top' | 'bottom'>('top');
  const [tool, setTool] = useState<ToolType>('select');
  const [pcbTool, setPcbTool] = useState<PcbToolType>('select');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [appTheme, setAppThemeState] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('allva_app_theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [boardTheme, setBoardTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('allva_app_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const setAppTheme = useCallback((theme: 'dark' | 'light') => {
    setAppThemeState(theme);
    setBoardTheme(theme);
    try {
      localStorage.setItem('allva_app_theme', theme);
      localStorage.setItem('allvacreator_theme', theme);
    } catch {}
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.classList.toggle('dark', theme === 'dark');
      root.classList.toggle('light', theme === 'light');
      root.setAttribute('data-theme', theme);
      root.style.colorScheme = theme;
    }
  }, []);
  const toggleAppTheme = useCallback(() => {
    setAppTheme(appTheme === 'dark' ? 'light' : 'dark');
  }, [appTheme, setAppTheme]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.toggle('dark', appTheme === 'dark');
    root.classList.toggle('light', appTheme === 'light');
    root.setAttribute('data-theme', appTheme);
    root.style.colorScheme = appTheme;
  }, [appTheme]);

  const [showPcbComponents, setShowPcbComponents] = useState(true);
  const [diffPairActive, setDiffPairActive] = useState(false);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [currentProjectName, setCurrentProjectName] = useState<string>('');
  const [isSimulating, setIsSimulating] = useState(false);
  const [activeWireColor, setActiveWireColor] = useState<string>('#bcc2c2');
  const [is3DView, setIs3DView] = useState(false);
  const [code, setCode] = useState(DEFAULT_CODE);
  const [blocks, setBlocks] = useState<BlockNode[]>(DEFAULT_BLOCKS);
  const [isCodePanelOpen, setIsCodePanelOpen] = useState(false);
  const [userMode, setUserMode] = useState<'beginner' | 'pro'>('beginner');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [serialLogs, setSerialLogs] = useState<string[]>([]);
  const [hasSeenTutorial, setHasSeenTutorial] = useState(() => {
    try {
      return localStorage.getItem('hasSeenTutorial') === 'true';
    } catch (e) {
      return false;
    }
  });

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3500);
  }, []);

  const addSerialLog = useCallback((line: string) => {
    setSerialLogs((prev) => [...prev.slice(-99), line]);
  }, []);

  const clearSerialLogs = useCallback(() => {
    setSerialLogs([]);
  }, []);

  const handleSetHasSeenTutorial = (v: boolean) => {
    setHasSeenTutorial(v);
    try {
      localStorage.setItem('hasSeenTutorial', String(v));
    } catch (e) {}
  };

  const [smartWiring, setSmartWiring] = useState(true);
  const [isBlockMode, setIsBlockMode] = useState(true);
  const [wireDirection, setWireDirection] = useState<"auto" | "h-first" | "v-first">("auto");
  const [activeTutorialId, setActiveTutorialId] = useState<string | null>(null);
  const [isAIChatOpen, setIsAIChatOpen] = useState(false);
  const [customComponents, setCustomComponents] = useState<any[]>([]);
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(LS_APP_LANG);
      return saved === 'en' ? 'en' : 'pt';
    } catch {
      return 'pt';
    }
  });
  const creatorPartsRef = useRef<any[]>([]);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LS_APP_LANG, lang);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = lang === 'en' ? 'en' : 'pt';
      }
    } catch {}
  }, []);

  const setCreatorPartsContext = useCallback((parts: any[]) => {
    creatorPartsRef.current = Array.isArray(parts) ? parts : [];
  }, []);

  // Persistent dual-context AI chat histories (strictly isolated DBs AND strictly scoped per user UID)
  const [activeUserUid, setActiveUserUid] = useState<string>(() => auth?.currentUser?.uid || 'guest');
  const activeUserUidRef = useRef<string>(activeUserUid);
  activeUserUidRef.current = activeUserUid;

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    try {
      // Remove legacy unscoped keys so prior accounts never leak in shared browsers
      localStorage.removeItem(LS_CHAT_ELECTRONICS_PREFIX);
      localStorage.removeItem(LS_CHAT_CREATOR_PREFIX);
    } catch {}
    return readStoredMessages(getElectronicsChatKey(auth?.currentUser?.uid || 'guest'));
  });
  const [creatorChatMessages, setCreatorChatMessages] = useState<ChatMessage[]>(() =>
    readStoredMessages(getCreatorChatKey(auth?.currentUser?.uid || 'guest'))
  );
  const [aiWorking, setAiWorking] = useState<{ electronics: boolean; creator: boolean }>({
    electronics: false,
    creator: false,
  });
  const [pendingCreatorImport, setPendingCreatorImport] = useState<PendingCreatorImport | null>(null);

  const chatMessagesRef = useRef<ChatMessage[]>(chatMessages);
  const creatorChatMessagesRef = useRef<ChatMessage[]>(creatorChatMessages);
  const aiWorkingRef = useRef(aiWorking);
  chatMessagesRef.current = chatMessages;
  creatorChatMessagesRef.current = creatorChatMessages;
  aiWorkingRef.current = aiWorking;

  const elementsRef = useRef(elements);
  const pcbElementsRef = useRef(pcbElements);
  const modeRef = useRef(mode);
  elementsRef.current = elements;
  pcbElementsRef.current = pcbElements;
  modeRef.current = mode;

  const creatorPartsHandlerRef = useRef<CreatorPartsHandler | null>(null);
  const pendingCreatorPartsRef = useRef<{ parts: any[]; replace?: boolean; projectName?: string } | null>(null);
  const skipElectronicsSyncRef = useRef(false);
  const skipCreatorSyncRef = useRef(false);

  const registerCreatorPartsHandler = useCallback((handler?: CreatorPartsHandler) => {
    creatorPartsHandlerRef.current = handler || null;
    if (handler && pendingCreatorPartsRef.current) {
      const pending = pendingCreatorPartsRef.current;
      pendingCreatorPartsRef.current = null;
      handler(pending.parts, pending.replace, pending.projectName);
    }
  }, []);

  // Load persisted chats strictly for the active authenticated user UID
  useEffect(() => {
    let unsubElectronics = () => {};
    let unsubCreator = () => {};
    let isMounted = true;

    const resetChatsForUid = (uid: string) => {
      skipElectronicsSyncRef.current = true;
      skipCreatorSyncRef.current = true;
      setActiveUserUid(uid);
      activeUserUidRef.current = uid;
      setChatMessages(readStoredMessages(getElectronicsChatKey(uid)));
      setCreatorChatMessages(readStoredMessages(getCreatorChatKey(uid)));
      setTimeout(() => {
        skipElectronicsSyncRef.current = false;
        skipCreatorSyncRef.current = false;
      }, 80);
    };

    const attachSnapshots = (uid: string) => {
      unsubElectronics();
      unsubCreator();
      if (!isGoogleCloudReady()) return;

      // 1. Assistente IA (Esquemático & PCB) -> isolated schematic_pcb_ai_chats/{uid}
      unsubElectronics = onSnapshot(
        doc(db, 'schematic_pcb_ai_chats', uid),
        (snap) => {
          if (!isMounted || activeUserUidRef.current !== uid) return;
          if (!snap.exists()) {
            // One-time read fallback from legacy user_chats/{uid} so older history is preserved
            import('firebase/firestore').then(({ getDoc }) => {
              getDoc(doc(db, 'user_chats', uid))
                .then((legacySnap) => {
                  if (!isMounted || activeUserUidRef.current !== uid || !legacySnap.exists()) return;
                  const legacyMsgs = Array.isArray(legacySnap.data()?.messages) ? legacySnap.data().messages : [];
                  if (legacyMsgs.length === 0) return;
                  setChatMessages((localPrev) => {
                    if (localPrev.some((m) => m.sender === 'user')) return localPrev;
                    try {
                      localStorage.setItem(getElectronicsChatKey(uid), JSON.stringify(legacyMsgs.slice(-100)));
                    } catch {}
                    return legacyMsgs;
                  });
                })
                .catch(() => {});
            }).catch(() => {});
            return;
          }
          if (aiWorkingRef.current.electronics) return;
          const data = snap.data();
          const remoteMsgs = Array.isArray(data.messages) ? data.messages : [];
          setChatMessages((localPrev) => {
            const localHasUser = localPrev.some((m) => m.sender === 'user');
            const remoteHasUser = remoteMsgs.some((m: any) => m.sender === 'user');
            if (localHasUser && (!remoteHasUser || localPrev.length > remoteMsgs.length)) {
              return localPrev;
            }
            if (remoteMsgs.length === 0 && localPrev.length > 0) {
              return localPrev;
            }
            skipElectronicsSyncRef.current = true;
            try {
              localStorage.setItem(getElectronicsChatKey(uid), JSON.stringify(remoteMsgs.slice(-100)));
            } catch {}
            setTimeout(() => {
              skipElectronicsSyncRef.current = false;
            }, 120);
            return remoteMsgs;
          });
        },
        (err) => {
          console.warn('Error loading schematic/PCB AI chat (keeping local copy):', err);
        }
      );

      // 2. Allva AI (AllvaCreator 3D) -> isolated allvacreator_ai_chats/{uid}
      unsubCreator = onSnapshot(
        doc(db, 'allvacreator_ai_chats', uid),
        (snap) => {
          if (!isMounted || activeUserUidRef.current !== uid) return;
          if (!snap.exists()) {
            // One-time read fallback from legacy allvacreator_chats/{uid} so older history is preserved
            import('firebase/firestore').then(({ getDoc }) => {
              getDoc(doc(db, 'allvacreator_chats', uid))
                .then((legacySnap) => {
                  if (!isMounted || activeUserUidRef.current !== uid || !legacySnap.exists()) return;
                  const legacyMsgs = Array.isArray(legacySnap.data()?.messages) ? legacySnap.data().messages : [];
                  if (legacyMsgs.length === 0) return;
                  setCreatorChatMessages((localPrev) => {
                    if (localPrev.some((m) => m.sender === 'user')) return localPrev;
                    try {
                      localStorage.setItem(getCreatorChatKey(uid), JSON.stringify(legacyMsgs.slice(-100)));
                    } catch {}
                    return legacyMsgs;
                  });
                })
                .catch(() => {});
            }).catch(() => {});
            return;
          }
          if (aiWorkingRef.current.creator) return;
          const data = snap.data();
          const remoteMsgs = Array.isArray(data.messages) ? data.messages : [];
          setCreatorChatMessages((localPrev) => {
            const localHasUser = localPrev.some((m) => m.sender === 'user');
            const remoteHasUser = remoteMsgs.some((m: any) => m.sender === 'user');
            if (localHasUser && (!remoteHasUser || localPrev.length > remoteMsgs.length)) {
              return localPrev;
            }
            if (remoteMsgs.length === 0 && localPrev.length > 0) {
              return localPrev;
            }
            skipCreatorSyncRef.current = true;
            try {
              localStorage.setItem(getCreatorChatKey(uid), JSON.stringify(remoteMsgs.slice(-100)));
            } catch {}
            setTimeout(() => {
              skipCreatorSyncRef.current = false;
            }, 120);
            return remoteMsgs;
          });
        },
        (err) => {
          console.warn('Error loading AllvaCreator AI chat (keeping local copy):', err);
        }
      );
    };

    const handleUserChange = (user: any) => {
      const nextUid = user?.uid || 'guest';
      if (nextUid !== activeUserUidRef.current) {
        resetChatsForUid(nextUid);
      }
      if (user?.uid && !user.isAnonymous) {
        attachSnapshots(user.uid);
      } else {
        unsubElectronics();
        unsubCreator();
      }
    };

    const unsubAuth = (auth as any)?.onAuthStateChanged?.(handleUserChange);

    if (auth?.currentUser?.uid && !auth.currentUser.isAnonymous) {
      attachSnapshots(auth.currentUser.uid);
    }

    return () => {
      isMounted = false;
      unsubElectronics();
      unsubCreator();
      if (unsubAuth) unsubAuth();
    };
  }, []);

  // Persist Assistente IA (Esquemático & PCB) strictly to user_chats/{uid}
  useEffect(() => {
    const uid = activeUserUid;
    try {
      if (chatMessages.length > 0) {
        localStorage.setItem(getElectronicsChatKey(uid), JSON.stringify(chatMessages.slice(-100)));
      }
    } catch (e) {}

    const hasUserContent = chatMessages.some((m) => m.sender === 'user') || chatMessages.length > 1;
    if (skipElectronicsSyncRef.current || !hasUserContent) return;

    const user = auth?.currentUser;
    if (!user || user.uid !== uid || !isGoogleCloudReady()) return;

    const timer = setTimeout(() => {
      if (auth?.currentUser?.uid !== uid) return;
      const sanitized = chatMessages.slice(-100).map((m) => ({
        id: String(m.id || Date.now()),
        sender: m.sender === 'user' ? 'user' : 'ai',
        text: String(m.text || '').slice(0, 8000),
        ...(m.createdAt ? { createdAt: m.createdAt } : {}),
      }));

      setDoc(
        doc(db, 'schematic_pcb_ai_chats', user.uid),
        {
          context: 'schematic_pcb',
          messages: sanitized,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch((err) => {
        console.warn('Could not sync schematic/PCB AI chat to cloud (saved locally):', err?.message || err);
      });
    }, 150);

    return () => clearTimeout(timer);
  }, [chatMessages, activeUserUid]);

  // Persist Allva AI (AllvaCreator 3D) strictly to isolated allvacreator_ai_chats/{uid}
  useEffect(() => {
    const uid = activeUserUid;
    try {
      if (creatorChatMessages.length > 0) {
        localStorage.setItem(getCreatorChatKey(uid), JSON.stringify(creatorChatMessages.slice(-100)));
      }
    } catch (e) {}

    const hasCreatorUserContent = creatorChatMessages.some((m) => m.sender === 'user') || creatorChatMessages.length > 1;
    if (skipCreatorSyncRef.current || !hasCreatorUserContent) return;

    const user = auth?.currentUser;
    if (!user || user.uid !== uid || !isGoogleCloudReady()) return;

    const timer = setTimeout(() => {
      if (auth?.currentUser?.uid !== uid) return;
      const sanitized = creatorChatMessages.slice(-100).map((m) => ({
        id: String(m.id || Date.now()),
        sender: m.sender === 'user' ? 'user' : 'ai',
        text: String(m.text || '').slice(0, 8000),
        ...(m.createdAt ? { createdAt: m.createdAt } : {}),
      }));

      setDoc(
        doc(db, 'allvacreator_ai_chats', user.uid),
        {
          context: 'allvacreator_3d',
          messages: sanitized,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch((err) => {
        console.warn('Could not sync creator AI chat to cloud (saved locally):', err?.message || err);
      });
    }, 150);

    return () => clearTimeout(timer);
  }, [creatorChatMessages, activeUserUid]);

  const addCustomComponent = (comp: any) => {
    setCustomComponents(prev => [...prev, comp]);
  };

  const [history, setHistory] = useState<{ elements: SchemaElement[], pcbElements: PcbElement[] }[]>([]);

  const takeSnapshot = () => {
    setHistory(prev => [...prev, { elements, pcbElements }]);
  };

  const undo = () => {
    if (history.length > 0) {
      const lastState = history[history.length - 1];
      setHistory(prev => prev.slice(0, prev.length - 1));
      setElements(lastState.elements);
      setPcbElements(lastState.pcbElements);
      setSelectedIds([]);
    }
  };

  const addElement = useCallback((el: AddElementPayload) => {
    setHistory(prev => [...prev, { elements: elementsRef.current, pcbElements: pcbElementsRef.current }]);
    const id = uuidv4();
    if (el.type === 'wire') {
      setElements(prev => [...prev, { ...el, id } as WireEntity]);
    } else if (el.type === 'component') {
      setElements(prev => [...prev, { ...el, id } as ComponentEntity]);
      setTool('select');
    } else if (el.type === 'trace') {
      setPcbElements(prev => [...prev, { ...el, id } as TraceEntity]);
    } else if (el.type === 'pcb_component') {
      setPcbElements(prev => [...prev, { ...el, id } as PcbComponentEntity]);
      setPcbTool('select');
    } else if (el.type === 'board') {
      setPcbElements(prev => [...prev, { ...el, id } as PcbBoardEntity]);
      setPcbTool('select');
    }
  }, []);

  const clearChatHistory = useCallback((ctx: ChatContextType, initialText: string) => {
    const initialMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'ai',
      text: initialText,
      createdAt: new Date().toISOString(),
    };
    const uid = activeUserUidRef.current;
    const user = auth?.currentUser;
    if (ctx === 'creator') {
      setCreatorChatMessages([initialMsg]);
      try {
        localStorage.setItem(getCreatorChatKey(uid), JSON.stringify([initialMsg]));
      } catch {}
      if (user && user.uid === uid && isGoogleCloudReady()) {
        setDoc(doc(db, 'allvacreator_ai_chats', user.uid), {
          context: 'allvacreator_3d',
          messages: [initialMsg],
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    } else {
      setChatMessages([initialMsg]);
      try {
        localStorage.setItem(getElectronicsChatKey(uid), JSON.stringify([initialMsg]));
      } catch {}
      if (user && user.uid === uid && isGoogleCloudReady()) {
        setDoc(doc(db, 'schematic_pcb_ai_chats', user.uid), {
          context: 'schematic_pcb',
          messages: [initialMsg],
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }
  }, []);

  const forwardPcbToAllvaCreator = useCallback((): PendingCreatorImport | null => {
    const payload = buildCreatorImportFromPcb(
      elementsRef.current,
      pcbElementsRef.current,
      currentProjectName,
      is3DView ? '3d' : 'pcb'
    );
    setPendingCreatorImport(payload);
    return payload;
  }, [currentProjectName, is3DView]);

  const convertPhotoFromChat = useCallback(async ({ imageBase64, promptText }: { imageBase64: string; promptText?: string }) => {
    setAiWorking(prev => ({ ...prev, electronics: true }));
    const controller = new AbortController();
    const requestTimeout = setTimeout(() => controller.abort(), 90000);

    try {
      const normalizedImage = await normalizeCircuitImage(imageBase64);
      const userMsg: ChatMessage = {
        id: Date.now().toString(),
        sender: 'user',
        text: promptText || 'Converter foto de circuito em esquemático e PCB 2D e 3D.',
        imageBase64: normalizedImage,
        createdAt: new Date().toISOString(),
      };
      setChatMessages(prev => [...prev, userMsg]);

      const response = await fetch('/api/photo-to-circuit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: normalizedImage,
          description: promptText || 'Foto de circuito eletrônico',
        }),
      });

      if (!response.ok) {
        const msg = await parseApiErrorResponse(
          response,
          'Falha na análise da imagem do circuito.'
        );
        console.warn('[Convert Photo]:', msg);
        setChatMessages(prev => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            sender: 'ai',
            text: language === 'en' ? `⚠️ Could not convert photo: ${msg}` : `⚠️ Não foi possível converter a foto: ${msg}`,
            createdAt: new Date().toISOString(),
          },
        ]);
        showToast(msg, 'error');
        return;
      }

      const data = await response.json();
      if (Array.isArray(data.elements) && data.elements.length > 0) {
        setElements(data.elements);
      }
      if (Array.isArray(data.pcbElements) && data.pcbElements.length > 0) {
        setPcbElements(data.pcbElements);
      }

      setMode('schematic');
      setIs3DView(false);
      setIsCodePanelOpen(false);

      const detectedList = Array.isArray(data.detectedComponents)
        ? data.detectedComponents.map((c: any) => `• **${c.name}** (${c.type}): ${c.value || ''} - *${c.role || ''}*`).join('\n')
        : '';

      const schCount = (data.elements || []).filter((e: any) => e.type === 'component').length;
      const wireCount = (data.elements || []).filter((e: any) => e.type === 'wire').length;
      const pcbCompCount = (data.pcbElements || []).filter((e: any) => e.type === 'pcb_component').length;
      const traceCount = (data.pcbElements || []).filter((e: any) => e.type === 'trace').length;

      const aiReplyText =
        language === 'en'
          ? `✨ **Circuit Recognized and Drawn Successfully!**\n\n**Project:** ${data.projectName || 'Converted Circuit'}\n${data.description || ''}\n\n**Detected Components:**\n${detectedList || 'Components identified in the photo.'}\n\n📊 **Editor Statistics:**\n- **2D Schematic:** ${schCount} components, ${wireCount} wire connections drawn.\n- **2D & 3D PCB:** Base board generated with ${pcbCompCount} footprints and ${traceCount} copper traces.\n\n*The circuit is now ready in your workspace! Use the buttons below to switch views:*`
          : `✨ **Circuito Reconhecido e Desenhado com Sucesso!**\n\n**Projeto:** ${data.projectName || 'Circuito Convertido'}\n${data.description || ''}\n\n**Componentes Detectados:**\n${detectedList || 'Componentes identificados na foto.'}\n\n📊 **Estatísticas no Editor:**\n- **Esquemático 2D:** ${schCount} componentes, ${wireCount} conexões de fios desenhadas.\n- **Placa PCB 2D & 3D:** Placa base gerada com ${pcbCompCount} footprints e ${traceCount} trilhas de cobre.\n\n*O circuito já está desenhado na sua área de trabalho! Use os botões abaixo para alternar entre as visualizações:*`;

      setChatMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          text: aiReplyText,
          createdAt: new Date().toISOString(),
        },
      ]);
      showToast(language === 'en' ? 'Allva AI finished converting the photo!' : 'Allva AI concluiu a conversão da foto!', 'success');
    } catch (err: any) {
      console.warn('[Convert Photo Error]:', err?.message || err);
      const errMsg =
        err?.name === 'AbortError'
          ? language === 'en'
            ? 'Timed out while analyzing the image. Try a clearer photo.'
            : 'Tempo limite excedido ao analisar a imagem. Tente uma foto mais nítida.'
          : err?.message || (language === 'en' ? 'Communication error' : 'Erro de comunicação');
      setChatMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          text: language === 'en' ? `⚠️ Could not convert photo: ${errMsg}.` : `⚠️ Não foi possível converter a foto: ${errMsg}.`,
          createdAt: new Date().toISOString(),
        },
      ]);
      showToast(errMsg, 'error');
    } finally {
      clearTimeout(requestTimeout);
      setAiWorking(prev => ({ ...prev, electronics: false }));
    }
  }, [showToast, language]);

  const sendChatMessage = useCallback(async ({
    context,
    text,
    imageBase64,
  }: {
    context: ChatContextType;
    text: string;
    imageBase64?: string;
  }) => {
    if (imageBase64 && context === 'electronics') {
      await convertPhotoFromChat({ imageBase64, promptText: text });
      return;
    }

    const userText = text.trim() || (imageBase64 ? 'Imagem anexada.' : '');
    const newUserMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: userText,
      createdAt: new Date().toISOString(),
      ...(imageBase64 ? { imageBase64 } : {}),
    };

    const currentHistory = context === 'creator' ? creatorChatMessagesRef.current : chatMessagesRef.current;
    const setTargetMessages = context === 'creator' ? setCreatorChatMessages : setChatMessages;

    setTargetMessages(prev => [...prev, newUserMsg]);
    setAiWorking(prev => ({ ...prev, [context]: true }));

    const looksLike3DRequest = (prompt: string) => {
      if (imageBase64) return true;
      const p = prompt.toLowerCase();
      return !/^(oi|olá|ola|bom dia|boa tarde|boa noite|obrigado|obrigada|hi|hello|thanks|tudo bem|como vai)\b/.test(p.trim());
    };

    const applyFinalReply = (
      rawReply: string,
      serverActionData?: any,
      fallbackStreamParts?: { parts: any[]; projectName?: string; replace: boolean }
    ): { text: string; hasParts: boolean } => {
      let replyText = rawReply || (language === 'en' ? 'Sorry, I could not generate a response.' : 'Desculpe, não consegui gerar uma resposta.');
      const extracted = extractActionJsonFromReply(replyText);
      let actionData = serverActionData || extracted?.data;
      let hasParts = false;

      if (actionData && !actionData.action && Array.isArray(actionData.parts) && actionData.parts.length > 0 && context === 'creator') {
        actionData = { ...actionData, action: 'build_3d' };
      }

      if (actionData) {
        if (actionData.action === 'build_3d' && context === 'creator') {
          const shouldReplace = actionData.replace !== false;
          const normalizedParts = Array.isArray(actionData.parts) && actionData.parts.length > 0
            ? normalizeBuild3DParts(actionData.parts, shouldReplace)
            : fallbackStreamParts?.parts?.length
              ? normalizeBuild3DParts(fallbackStreamParts.parts, fallbackStreamParts.replace)
              : [];
          if (normalizedParts.length > 0) {
            hasParts = true;
            const summaryLine =
              language === 'en'
                ? `\n*(✨ 3D model ready with ${normalizedParts.length} detailed parts in the workspace.)*\n`
                : `\n*(✨ Modelo 3D finalizado com ${normalizedParts.length} peças detalhadas na área de trabalho.)*\n`;
            if (extracted?.fullMatch) {
              replyText = replyText.replace(extracted.fullMatch, summaryLine);
            } else {
              replyText = `${replyText.replace(/```(?:json)?[\s\S]*?(?:```|$)/i, '').trim()}\n${summaryLine}`;
            }
            if (creatorPartsHandlerRef.current) {
              creatorPartsHandlerRef.current(
                normalizedParts,
                shouldReplace,
                actionData.projectName || fallbackStreamParts?.projectName,
                false
              );
            } else {
              pendingCreatorPartsRef.current = {
                parts: normalizedParts,
                replace: shouldReplace,
                projectName: actionData.projectName || fallbackStreamParts?.projectName,
              };
            }
          }
        } else if (actionData.action === 'autocomplete' && context === 'electronics') {
          const isPcb = modeRef.current === 'pcb';
          const currentList: any[] = isPcb ? pcbElementsRef.current : elementsRef.current;

          const getAbsPins = (comp: any): Array<{ x: number; y: number; name?: string; label?: string; id?: string }> => {
            const rawPins = (isPcb ? getPcbComponentPins(comp) : getComponentPins(comp)) || [];
            const rad = ((Number(comp.rotation) || 0) * Math.PI) / 180;
            const cos = Math.cos(rad);
            const sin = Math.sin(rad);
            const cx = Number(comp.x) || 0;
            const cy = Number(comp.y) || 0;
            return rawPins.map((p: any) => ({
              x: Math.round((cx + (Number(p.x) || 0) * cos - (Number(p.y) || 0) * sin) * 10) / 10,
              y: Math.round((cy + (Number(p.x) || 0) * sin + (Number(p.y) || 0) * cos) * 10) / 10,
              name: p.name,
              label: p.label,
              id: p.id,
            }));
          };

          const resolvePin = (
            comp: any,
            pinSpec: any
          ): { x: number; y: number } | null => {
            const pins = getAbsPins(comp);
            if (pins.length === 0) return null;
            if (typeof pinSpec === 'number' && pins[pinSpec]) {
              return { x: pins[pinSpec].x, y: pins[pinSpec].y };
            }
            const raw = String(pinSpec ?? '').trim().toLowerCase();
            if (!raw) return { x: pins[0].x, y: pins[0].y };
            const asIdx = Number(raw);
            if (Number.isInteger(asIdx) && String(asIdx) === raw && pins[asIdx]) {
              return { x: pins[asIdx].x, y: pins[asIdx].y };
            }
            const exact = pins.find((p) => {
              const n = String(p.name || p.label || p.id || '').trim().toLowerCase();
              return n === raw;
            });
            if (exact) return { x: exact.x, y: exact.y };
            const partial = pins.find((p) => {
              const n = String(p.name || p.label || p.id || '').trim().toLowerCase();
              return n && (n.includes(raw) || raw.includes(n));
            });
            if (partial) return { x: partial.x, y: partial.y };
            // Semantic aliases
            if (/^(\+|pos|positive|anode|anodo|vcc|vin|5v|3v3|bat\+)$/.test(raw)) {
              const pMatch = pins.find((p) => /(\+|vcc|vin|5v|3v3|anode|pos)/i.test(String(p.name || p.label || '')));
              return pMatch ? { x: pMatch.x, y: pMatch.y } : { x: pins[0].x, y: pins[0].y };
            }
            if (/^(-|neg|negative|cathode|catodo|gnd|ground|com|0v)$/.test(raw)) {
              const nMatch = pins.find((p) => /(-|gnd|com|cathode|neg)/i.test(String(p.name || p.label || '')));
              return nMatch ? { x: nMatch.x, y: nMatch.y } : { x: pins[pins.length - 1].x, y: pins[pins.length - 1].y };
            }
            return { x: pins[0].x, y: pins[0].y };
          };

          const compLookup = new Map<string, any>();
          const registerComp = (comp: any, aliases: string[] = []) => {
            if (comp.id) compLookup.set(String(comp.id).toLowerCase(), comp);
            if (comp.name) compLookup.set(String(comp.name).toLowerCase(), comp);
            aliases.forEach((a) => {
              if (a) compLookup.set(a.toLowerCase(), comp);
            });
          };

          currentList.forEach((el) => {
            if (el.type === 'component' || el.type === 'pcb_component') {
              registerComp(el);
            }
          });

          const newComps: any[] = [];
          if (Array.isArray(actionData.components)) {
            actionData.components.forEach((c: any, idx: number) => {
              const cType = String(c.type || c.componentType || 'resistor').trim();
              const snap = (v: number) => Math.round((Number(v) || 0) / 20) * 20;
              const rawName = String(c.name || c.id || `${cType.toUpperCase()}_${idx + 1}`).trim();
              const compObj: any = isPcb
                ? {
                    id: uuidv4(),
                    type: 'pcb_component',
                    componentType: cType,
                    x: snap(c.x ?? 180 + idx * 140),
                    y: snap(c.y ?? 200),
                    rotation: Number(c.rotation) || 0,
                    name: rawName,
                    value: c.value,
                    layer: 'top',
                    ...(c.flipX ? { customProps: { flipX: true } } : {}),
                  }
                : {
                    id: uuidv4(),
                    type: 'component',
                    componentType: cType,
                    x: snap(c.x ?? 180 + idx * 140),
                    y: snap(c.y ?? 200),
                    rotation: Number(c.rotation) || 0,
                    name: rawName,
                    value: c.value,
                    ...(c.flipX ? { customProps: { flipX: true } } : {}),
                  };
              newComps.push(compObj);
              registerComp(compObj, [
                String(c.id || ''),
                String(c.name || ''),
                `${cType}_${idx + 1}`,
                cType,
              ]);
            });
          }

          const allKnownComps = [
            ...currentList.filter((el) => el.type === 'component' || el.type === 'pcb_component'),
            ...newComps,
          ];

          const snapPointToNearestPin = (pt: { x: number; y: number }, maxDist = 90) => {
            let best: { x: number; y: number } | null = null;
            let bestDist = maxDist;
            for (const comp of allKnownComps) {
              for (const pin of getAbsPins(comp)) {
                const d = Math.hypot(pin.x - pt.x, pin.y - pt.y);
                if (d < bestDist) {
                  bestDist = d;
                  best = { x: pin.x, y: pin.y };
                }
              }
            }
            return best;
          };

          const buildOrthogonalPoints = (a: { x: number; y: number }, b: { x: number; y: number }) => {
            if (Math.abs(a.x - b.x) < 1 || Math.abs(a.y - b.y) < 1) {
              return [a.x, a.y, b.x, b.y];
            }
            const midX = Math.round(((a.x + b.x) / 2) / 10) * 10;
            return [a.x, a.y, midX, a.y, midX, b.y, b.x, b.y];
          };

          const newLinks: any[] = [];
          const connections = Array.isArray(actionData.connections) ? actionData.connections : [];
          connections.forEach((conn: any, idx: number) => {
            const fromKey = String(conn?.from?.id || conn?.from?.ref || conn?.from?.component || conn?.from?.name || '').toLowerCase();
            const toKey = String(conn?.to?.id || conn?.to?.ref || conn?.to?.component || conn?.to?.name || '').toLowerCase();
            const fromComp = compLookup.get(fromKey);
            const toComp = compLookup.get(toKey);
            if (!fromComp || !toComp) return;
            const pA = resolvePin(fromComp, conn?.from?.pin ?? conn?.fromPin ?? 0);
            const pB = resolvePin(toComp, conn?.to?.pin ?? conn?.toPin ?? 0);
            if (!pA || !pB) return;
            const pts = buildOrthogonalPoints(pA, pB);
            if (isPcb) {
              newLinks.push({
                id: uuidv4(),
                type: 'trace',
                points: pts,
                layer: conn?.layer === 'bottom' ? 'bottom' : idx % 3 === 2 ? 'bottom' : 'top',
                width: Number(conn?.width) || 3,
              });
            } else {
              newLinks.push({
                id: uuidv4(),
                type: 'wire',
                points: pts,
                color: conn?.color || '#10b981',
              });
            }
          });

          // Legacy wires/traces fallback: snap endpoints onto real component pins!
          const legacyWires = [
            ...(Array.isArray(actionData.wires) ? actionData.wires : []),
            ...(Array.isArray(actionData.traces) ? actionData.traces : []),
          ];
          legacyWires.forEach((w: any) => {
            const rawPts = Array.isArray(w?.points) ? w.points : [];
            let pStart: { x: number; y: number } | null = null;
            let pEnd: { x: number; y: number } | null = null;
            if (rawPts.length >= 2 && typeof rawPts[0] === 'object' && rawPts[0] !== null) {
              pStart = { x: Number(rawPts[0].x) || 0, y: Number(rawPts[0].y) || 0 };
              const last = rawPts[rawPts.length - 1];
              pEnd = { x: Number(last.x) || 0, y: Number(last.y) || 0 };
            } else if (rawPts.length >= 4 && typeof rawPts[0] === 'number') {
              pStart = { x: Number(rawPts[0]) || 0, y: Number(rawPts[1]) || 0 };
              pEnd = { x: Number(rawPts[rawPts.length - 2]) || 0, y: Number(rawPts[rawPts.length - 1]) || 0 };
            }
            if (!pStart || !pEnd) return;
            const snappedA = snapPointToNearestPin(pStart);
            const snappedB = snapPointToNearestPin(pEnd);
            if (!snappedA || !snappedB) return; // Reject floating unanchored stray wires
            const pts = buildOrthogonalPoints(snappedA, snappedB);
            if (isPcb) {
              newLinks.push({
                id: uuidv4(),
                type: 'trace',
                points: pts,
                layer: w?.layer === 'bottom' ? 'bottom' : 'top',
                width: Number(w?.width) || 3,
              });
            } else {
              newLinks.push({
                id: uuidv4(),
                type: 'wire',
                points: pts,
                color: w?.color || '#10b981',
              });
            }
          });

          if (newComps.length > 0 || newLinks.length > 0) {
            takeSnapshot();
            if (isPcb) {
              setPcbElements((prev) => [...prev, ...newComps, ...newLinks] as PcbElement[]);
            } else {
              setElements((prev) => [...prev, ...newComps, ...newLinks] as SchemaElement[]);
            }
          }

          const statusNote =
            language === 'en'
              ? `\n*(⚡ Applied ${newComps.length} component(s) and ${newLinks.length} pin-to-pin ${isPcb ? 'trace(s)' : 'wire(s)'}.)*\n`
              : `\n*(⚡ Aplicados ${newComps.length} componente(s) e ${newLinks.length} ${isPcb ? 'trilha(s)' : 'fio(s)'} pino-a-pino.)*\n`;
          if (extracted?.fullMatch) {
            replyText = replyText.replace(extracted.fullMatch, statusNote);
          } else {
            replyText = `${replyText.replace(/```(?:json)?[\s\S]*?(?:```|$)/i, '').trim()}\n${statusNote}`;
          }
        }
      } else if (context === 'creator' && fallbackStreamParts?.parts?.length) {
        const normalizedParts = normalizeBuild3DParts(fallbackStreamParts.parts, fallbackStreamParts.replace);
        if (normalizedParts.length > 0) {
          hasParts = true;
          const summaryLine =
            language === 'en'
              ? `\n*(✨ 3D model ready with ${normalizedParts.length} detailed parts in the workspace.)*\n`
              : `\n*(✨ Modelo 3D finalizado com ${normalizedParts.length} peças detalhadas na área de trabalho.)*\n`;
          replyText = `${replyText.replace(/```(?:json)?[\s\S]*?(?:```|$)/i, '').trim()}\n${summaryLine}`;
          if (creatorPartsHandlerRef.current) {
            creatorPartsHandlerRef.current(normalizedParts, fallbackStreamParts.replace, fallbackStreamParts.projectName, false);
          } else {
            pendingCreatorPartsRef.current = {
              parts: normalizedParts,
              replace: fallbackStreamParts.replace,
              projectName: fallbackStreamParts.projectName,
            };
          }
        }
      } else if (replyText.includes('build_3d') && replyText.includes('```')) {
        replyText = replyText.replace(
          /```(?:json)?[\s\S]*?(?:```|$)/i,
          language === 'en'
            ? '\n*(The 3D structure was processed in the 3D workspace...)*\n'
            : '\n*(A estrutura 3D foi processada na área de trabalho 3D...)*\n'
        );
      }

      return { text: replyText.trim(), hasParts };
    };

    const runCreatorAutoRetry = async (previousReply: string, signal: AbortSignal) => {
      const retryInstruction =
        language === 'en'
          ? `Your previous response described the 3D model without a valid build_3d JSON block. Output ONLY a valid fenced \`\`\`json block with {"action":"build_3d","projectName":"...","replace":true,"parts":[...]} modeling the exact requested object with realistic grounded sub-parts. Original request: "${userText}".`
          : `A tua resposta anterior descreveu o modelo 3D mas não retornou um bloco JSON build_3d válido. Responda APENAS com um bloco \`\`\`json válido contendo {"action":"build_3d","projectName":"...","replace":true,"parts":[...]} modelando exatamente o pedido com peças realistas e bem acopladas. Pedido original: "${userText}".`;

      const retryRes = await fetch('/api/ai-chat', {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          messages: [
            ...currentHistory,
            newUserMsg,
            { id: `${Date.now()}-prev`, sender: 'ai', text: previousReply.slice(0, 1200) },
            { id: `${Date.now()}-retry`, sender: 'user', text: retryInstruction },
          ],
          mode: modeRef.current,
          circuit: [],
          allvaCreatorMode: true,
          creatorParts: creatorPartsRef.current,
          language,
          stream: false,
        }),
      });
      if (!retryRes.ok) return null;
      const retryJson = await retryRes.json().catch(() => null);
      return retryJson;
    };

    const mergeCreatorParts = (baseParts: any[], incomingParts: any[]) => {
      const seen = new Set<string>(baseParts.map((p) => String(p?.name || '').trim().toLowerCase()).filter(Boolean));
      const merged = [...baseParts];
      for (const np of incomingParts) {
        const key = String(np?.name || '').trim().toLowerCase();
        if (key && seen.has(key)) continue;
        if (key) seen.add(key);
        merged.push(np);
      }
      return normalizeBuild3DParts(merged, true);
    };

    const isComplexBuildRequest = (prompt: string) => {
      if (imageBase64) return true;
      const p = prompt.toLowerCase();
      if (/\b(cor|color|muda a cor|apaga|delete|remove|gira|rotate|maior|menor|escala|scale|ajusta|tweaks|só|only)\b/.test(p) && p.length < 45) {
        return false;
      }
      return /\b(cria|criar|faz|fazer|gera|gerar|modela|modelar|constrói|construir|desenha|carro|car|drone|robô|robot|óculos|glasses|casa|avião|barco|moto|navio|cadeira|mesa|gadget|carcaça|gabinete|enclosure|produto|build|create|make|design|supercar|suv|sedan|braço|arm|antena|antenna)\b/.test(p);
    };

    const needsWiringStage = (prompt: string): boolean => {
      const p = prompt.toLowerCase();
      return /\b(eletr[ôo]nic|electronic|pcb|placa|bateria|battery|lipo|sensor|motor|servo|esp32|arduino|led|farol|lanterna|c[âa]mera|camera|altifalante|speaker|smart\s*glass|[óo]culos\s*inteligent|drone|rob[ôo]|robot|fio|fios|wire|wires|wiring|cablagem|cable|cabo|circuito|circuit|fonte|power|display|oled|lcd|antena|antenna)\b/.test(p);
    };

    const runCreatorStage = async (
      stageNum: 1 | 2 | 3 | 4 | 5,
      accumulatedParts: any[],
      projectNameHint: string | undefined,
      updateBubble: (txt: string) => void,
      totalStages: 4 | 5 = 4
    ): Promise<{ parts: any[]; projectName?: string; ok: boolean }> => {
      const stageLabel =
        language === 'en'
          ? stageNum === 2
            ? `Stage 2/${totalStages} · Sculpting curved bodywork & architecture...`
            : stageNum === 3
              ? `Stage 3/${totalStages} · Adding secondary anatomy, glass & interior...`
              : stageNum === 4
                ? `Stage 4/${totalStages} · Fine thin+thick industrial finishing...`
                : `Stage 5/${totalStages} · Structuring per-component wiring...`
          : stageNum === 2
            ? `Etapa 2/${totalStages} · Esculpindo curvas e arquitetura...`
            : stageNum === 3
              ? `Etapa 3/${totalStages} · Adicionando anatomia, vidros e interior...`
              : stageNum === 4
                ? `Etapa 4/${totalStages} · Acabamento fino (peças finas + grossas)...`
                : `Etapa 5/${totalStages} · Estruturando fios de cada componente...`;

      updateBubble(
        language === 'en'
          ? `*(⚡ ${stageLabel} (${accumulatedParts.length} parts ready))*\n`
          : `*(⚡ ${stageLabel} (${accumulatedParts.length} peças prontas))*\n`
      );

      const stageInstruction =
        stageNum === 2
          ? language === 'en'
            ? `STAGE 2/${totalStages} CURVED BODY & ARCHITECTURE for ONLY "${userText}". Keep ALL ${accumulatedParts.length} existing parts untouched (replace: false) and output ONLY a valid \`\`\`json block {"action":"build_3d","projectName":"${projectNameHint || ''}","replace":false,"parts":[...]} adding 35–45 NEW sculptural curved parts combining THIN outer skins/panels with THICK structural frames (curved_panel, fender_arch flush against chassis sides, curved_bumper, lathe, tube_curve, arch_90, s_bend, hemisphere) — zero floating gaps.`
            : `CONTINUAÇÃO ETAPA 2/${totalStages} (CURVAS E ARQUITETURA) APENAS para "${userText}". MANTENHA todas as ${accumulatedParts.length} peças existentes (replace: false) e envie APENAS um bloco \`\`\`json válido {"action":"build_3d","projectName":"${projectNameHint || ''}","replace":false,"parts":[...]} com 35–45 NOVAS peças esculpidas e curvas combinando chapas/carenagens FINAS com estruturas GROSSAS (curved_panel, fender_arch encostados nas laterais do chassi, curved_bumper, lathe, tube_curve, arch_90, s_bend, hemisphere) — ZERO peças flutuantes.`
          : stageNum === 3
            ? language === 'en'
              ? `STAGE 3/${totalStages} SECONDARY ANATOMY & GLASS for ONLY "${userText}". Keep ALL ${accumulatedParts.length} existing parts untouched (replace: false) and output ONLY a valid \`\`\`json block {"action":"build_3d","projectName":"${projectNameHint || ''}","replace":false,"parts":[...]} adding 30–42 NEW parts (thin curved_glass flush with frames, slender A/B/C pillars, doors/hinges, interior/cockpit/seats, or internal PCB/battery/mounts) with zero floating gaps.`
              : `CONTINUAÇÃO ETAPA 3/${totalStages} (ANATOMIA, VIDROS E INTERIOR) APENAS para "${userText}". MANTENHA todas as ${accumulatedParts.length} peças existentes (replace: false) e envie APENAS um bloco \`\`\`json válido {"action":"build_3d","projectName":"${projectNameHint || ''}","replace":false,"parts":[...]} com 30–42 NOVAS peças (vidros/lentes finos curved_glass embutidos nas molduras, colunas esbeltas, portas/dobradiças, interior/cabine ou PCB/bateria/suportes), ZERO peças flutuantes.`
            : stageNum === 4
              ? language === 'en'
                ? `STAGE 4/${totalStages} THIN+THICK INDUSTRIAL FINISHING for ONLY "${userText}". Keep ALL ${accumulatedParts.length} existing parts untouched (replace: false) and output ONLY a valid \`\`\`json block {"action":"build_3d","projectName":"${projectNameHint || ''}","replace":false,"parts":[...]} adding 25–40 NEW crisp finishing parts (thin trim strips 0.03–0.06, fine grille slats/louvers, multi-layer LED headlights/taillights, side mirrors, door handles, exhaust/diffuser, bolts/rivets) up to 180 parts total — zero chunky blobs, zero floating gaps.`
                : `ACABAMENTO ETAPA 4/${totalStages} (DETALHES FINOS + GROSSOS) APENAS para "${userText}". MANTENHA todas as ${accumulatedParts.length} peças existentes (replace: false) e envie APENAS um bloco \`\`\`json válido {"action":"build_3d","projectName":"${projectNameHint || ''}","replace":false,"parts":[...]} com 25–40 NOVAS peças de hiper-detalhe (frisos finos 0.03–0.06, aletas/grelhas, faróis LED e lanternas multicamada, retrovisores, maçanetas, escapamento/difusor, parafusos) até 180 peças totais — ZERO peças grossas exageradas ou flutuantes.`
              : language === 'en'
                ? `STAGE 5/5 DEDICATED WIRING STRUCTURE for ONLY "${userText}". Keep ALL ${accumulatedParts.length} existing parts untouched (replace: false) and output ONLY a valid \`\`\`json block {"action":"build_3d","projectName":"${projectNameHint || ''}","replace":false,"parts":[...]} containing 10–25 NEW ultra-thin "tube_curve" electrical wires (tubeRadius: 0.02–0.04) routed directly between the ACTUAL 3D coordinates of the existing components (battery, PCB, sensors, cameras, LEDs, speakers, motors, antennas). Use clear names ("Wire + VCC (Battery→PCB)", "Wire - GND (PCB→Sensor)", "Wire Signal SDA (PCB→Display)") and standard colors (#dc2626 VCC, #111827 GND, #2563eb Signal, #eab308 TX/PWM, #16a34a Data). Zero floating ends!`
                : `ETAPA 5/5 DEDICADA À ESTRUTURAÇÃO DOS FIOS APENAS para "${userText}". MANTENHA todas as ${accumulatedParts.length} peças existentes (replace: false) e envie APENAS um bloco \`\`\`json válido {"action":"build_3d","projectName":"${projectNameHint || ''}","replace":false,"parts":[...]} contendo 10–25 NOVOS fios elétricos ultra-finos "tube_curve" (tubeRadius: 0.02–0.04) ligando exatamente as coordenadas 3D reais dos componentes já existentes (bateria, PCB, sensores, câmeras, LEDs, altifalantes, motores, antenas). Use nomes claros ("Fio + VCC (Bateria→PCB)", "Fio - GND (PCB→Sensor)", "Fio Sinal SDA (PCB→Display)") e cores padrão (#dc2626 VCC, #111827 GND, #2563eb Sinal, #eab308 TX/PWM, #16a34a Dados). ZERO pontas flutuantes!`;

      const stageController = new AbortController();
      const stageTimer = setTimeout(() => stageController.abort(), 90000);
      try {
        const res = await fetch('/api/ai-chat', {
          method: 'POST',
          signal: stageController.signal,
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            messages: [
              newUserMsg,
              { id: `${Date.now()}-stage-${stageNum}`, sender: 'user', text: stageInstruction },
            ],
            mode: modeRef.current,
            circuit: [],
            allvaCreatorMode: true,
            creatorParts: accumulatedParts,
            creatorStage: stageNum,
            language,
            stream: false,
          }),
        });
        if (!res.ok) return { parts: accumulatedParts, projectName: projectNameHint, ok: false };
        const json = await res.json().catch(() => null);
        if (!json) return { parts: accumulatedParts, projectName: projectNameHint, ok: false };
        const extracted = extractActionJsonFromReply(json.reply || '');
        const incoming =
          (Array.isArray(json.actionData?.parts) && json.actionData.parts) ||
          (Array.isArray(extracted?.data?.parts) && extracted.data.parts) ||
          [];
        if (incoming.length === 0) {
          return { parts: accumulatedParts, projectName: projectNameHint, ok: false };
        }
        const merged = mergeCreatorParts(accumulatedParts, incoming);
        const nextName = json.actionData?.projectName || extracted?.data?.projectName || projectNameHint;
        if (creatorPartsHandlerRef.current) {
          creatorPartsHandlerRef.current(merged, true, nextName, false);
        }
        return { parts: merged, projectName: nextName, ok: true };
      } catch {
        return { parts: accumulatedParts, projectName: projectNameHint, ok: false };
      } finally {
        clearTimeout(stageTimer);
      }
    };

    const controller = new AbortController();
    const timeoutMs = context === 'creator' ? 95000 : 50000;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch('/api/ai-chat', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream, application/json',
        },
        body: JSON.stringify({
          messages:
            context === 'creator' && isComplexBuildRequest(userText)
              ? [newUserMsg]
              : [...currentHistory, newUserMsg],
          mode: modeRef.current,
          circuit: modeRef.current === 'schematic' ? elementsRef.current : pcbElementsRef.current,
          allvaCreatorMode: context === 'creator',
          creatorParts: context === 'creator' ? creatorPartsRef.current : undefined,
          creatorStage: context === 'creator' && isComplexBuildRequest(userText) ? 1 : undefined,
          language,
          stream: true,
        }),
      });

      if (!response.ok) {
        const rawErrMsg = await parseApiErrorResponse(
          response,
          language === 'en' ? 'Error communicating with Allva AI.' : 'Erro ao comunicar com a Allva AI.'
        );
        const errMsg =
          language === 'en' && rawErrMsg.includes('cota de IA esgotou')
            ? 'AI quota has been exhausted for all users. Please try again later.'
            : language === 'en' && rawErrMsg.includes('temporariamente indisponível')
              ? 'AI assistant is temporarily unavailable. Please try again shortly.'
              : rawErrMsg;
        console.warn('[Allva AI Chat]:', errMsg);
        setTargetMessages(prev => [
          ...prev,
          { id: (Date.now() + 1).toString(), sender: 'ai', text: `⚠️ ${errMsg}`, createdAt: new Date().toISOString() },
        ]);
        showToast(errMsg, 'error');
        return;
      }

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/event-stream') && response.body) {
        const aiMsgId = (Date.now() + 1).toString();
        setTargetMessages(prev => [
          ...prev,
          { id: aiMsgId, sender: 'ai', text: '...', createdAt: new Date().toISOString() },
        ]);

        let lastRenderedText = '';
        let receivedDoneOrError = false;
        let streamedParts: any[] = [];
        let streamedProjectName: string | undefined;
        let streamedReplace = true;

        const updateStreamBubble = (nextText: string) => {
          lastRenderedText = nextText;
          setTargetMessages(prev =>
            prev.map(m => (m.id === aiMsgId ? { ...m, text: nextText } : m))
          );
        };

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let sepIdx: number;
          while ((sepIdx = buffer.indexOf('\n\n')) !== -1) {
            const rawEvent = buffer.slice(0, sepIdx);
            buffer = buffer.slice(sepIdx + 2);
            if (!rawEvent.trim()) continue;

            let eventType = 'message';
            const dataLines: string[] = [];
            for (const line of rawEvent.split('\n')) {
              if (line.startsWith('event:')) {
                eventType = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataLines.push(line.slice(5).trim());
              }
            }

            if (dataLines.length === 0) continue;
            let payload: any = null;
            try {
              payload = JSON.parse(dataLines.join('\n'));
            } catch {
              continue;
            }

            if (eventType === 'delta' && payload) {
              const baseText = (payload.displayReply || '').trim();
              const stagePrefix = context === 'creator' && isComplexBuildRequest(userText)
                ? language === 'en' ? 'Stage 1/4 · ' : 'Etapa 1/4 · '
                : '';
              const statusHint = payload.inJsonBlock
                ? language === 'en'
                  ? `\n\n*(⚡ ${stagePrefix}Modeling${payload.partCount ? `: ${payload.partCount} parts` : '...'})*`
                  : `\n\n*(⚡ ${stagePrefix}Modelando${payload.partCount ? `: ${payload.partCount} peças` : '...'})*`
                : '';
              const combined = `${baseText}${statusHint}`.trim();
              if (combined) updateStreamBubble(combined);
            } else if (eventType === 'part' && payload && context === 'creator') {
              if (Array.isArray(payload.parts) && payload.parts.length > 0) {
                streamedParts = payload.parts;
                if (payload.projectName) streamedProjectName = payload.projectName;
                streamedReplace = payload.replace !== false;
                if (creatorPartsHandlerRef.current) {
                  creatorPartsHandlerRef.current(
                    payload.parts,
                    streamedReplace,
                    streamedProjectName,
                    true
                  );
                }
              }
            } else if (eventType === 'error' && payload) {
              receivedDoneOrError = true;
              const rawErr = payload.error || (language === 'en' ? 'Error generating response.' : 'Erro ao gerar resposta com a Allva AI.');
              const errMsg =
                language === 'en' && rawErr.includes('cota de IA esgotou')
                  ? 'AI quota has been exhausted for all users. Please try again later.'
                  : language === 'en' && rawErr.includes('temporariamente indisponível')
                    ? 'AI assistant is temporarily unavailable. Please try again shortly.'
                    : rawErr;
              updateStreamBubble(`⚠️ ${errMsg}`);
              showToast(errMsg, 'error');
            } else if (eventType === 'done' && payload) {
              receivedDoneOrError = true;
              const result = applyFinalReply(payload.reply, payload.actionData, {
                parts: streamedParts,
                projectName: streamedProjectName,
                replace: streamedReplace,
              });
              let finalText = result.text;

              // Auto-retry once if Allva AI described the model without valid 3D geometry
              if (context === 'creator' && !result.hasParts && looksLike3DRequest(userText)) {
                updateStreamBubble(
                  `${finalText}\n\n*(⚡ ${language === 'en' ? 'Modeling...' : 'Modelando...'})*`.trim()
                );
                try {
                  const retryJson = await runCreatorAutoRetry(payload.reply || finalText, controller.signal);
                  if (retryJson) {
                    const retryResult = applyFinalReply(retryJson.reply || '', retryJson.actionData);
                    if (retryResult.hasParts) {
                      finalText = `${finalText}\n${retryResult.text}`.trim();
                      result.hasParts = true;
                    }
                  }
                } catch {
                  // Keep original reply cleanly if retry fails or times out
                }
              }

              // Auto-chained multi-stage build (Stages 1→4, plus Stage 5 dedicated to wiring when electronics/wires apply)
              if (context === 'creator' && result.hasParts && isComplexBuildRequest(userText)) {
                const runWireStage = needsWiringStage(userText);
                const totalStages: 4 | 5 = runWireStage ? 5 : 4;
                const rawStage1 =
                  (Array.isArray(payload.actionData?.parts) && payload.actionData.parts) ||
                  streamedParts ||
                  [];
                let currentMerged = normalizeBuild3DParts(rawStage1, true);
                let activeProjectName = payload.actionData?.projectName || streamedProjectName;
                let stagesDone = 1;

                if (currentMerged.length > 0 && currentMerged.length < 180) {
                  const s2 = await runCreatorStage(2, currentMerged, activeProjectName, (hint) =>
                    updateStreamBubble(`${finalText.split('\n*(✨')[0].trim()}\n\n${hint}`),
                    totalStages
                  );
                  if (s2.ok && s2.parts.length > currentMerged.length) {
                    currentMerged = s2.parts.slice(0, 200);
                    activeProjectName = s2.projectName;
                    stagesDone = 2;
                  }
                }

                if (currentMerged.length > 0 && currentMerged.length < 180) {
                  const s3 = await runCreatorStage(3, currentMerged, activeProjectName, (hint) =>
                    updateStreamBubble(`${finalText.split('\n*(✨')[0].trim()}\n\n${hint}`),
                    totalStages
                  );
                  if (s3.ok && s3.parts.length > currentMerged.length) {
                    currentMerged = s3.parts.slice(0, 200);
                    activeProjectName = s3.projectName;
                    stagesDone = 3;
                  }
                }

                if (currentMerged.length > 0 && currentMerged.length < 185) {
                  const s4 = await runCreatorStage(4, currentMerged, activeProjectName, (hint) =>
                    updateStreamBubble(`${finalText.split('\n*(✨')[0].trim()}\n\n${hint}`),
                    totalStages
                  );
                  if (s4.ok && s4.parts.length > currentMerged.length) {
                    currentMerged = s4.parts.slice(0, 200);
                    activeProjectName = s4.projectName;
                    stagesDone = 4;
                  }
                }

                if (runWireStage && currentMerged.length > 0 && currentMerged.length < 198) {
                  const s5 = await runCreatorStage(5, currentMerged, activeProjectName, (hint) =>
                    updateStreamBubble(`${finalText.split('\n*(✨')[0].trim()}\n\n${hint}`),
                    totalStages
                  );
                  if (s5.ok && s5.parts.length > currentMerged.length) {
                    currentMerged = s5.parts.slice(0, 200);
                    activeProjectName = s5.projectName;
                    stagesDone = 5;
                  }
                }

                if (stagesDone > 1 && creatorPartsHandlerRef.current) {
                  const grounded = normalizeBuild3DParts(currentMerged.slice(0, 200), true);
                  creatorPartsHandlerRef.current(grounded, true, activeProjectName, false);
                  const baseLead = finalText.split('\n*(✨')[0].trim();
                  finalText =
                    language === 'en'
                      ? `${baseLead}\n\n*(✨ Finished in ${stagesDone} stages with ${grounded.length} thin+thick grounded parts${stagesDone === 5 ? ' and structured wiring' : ''}.)*`
                      : `${baseLead}\n\n*(✨ Concluído em ${stagesDone} etapas com ${grounded.length} peças (finas e grossas) assentadas${stagesDone === 5 ? ' e fios estruturados' : ''}.)*`;
                }
              }

              updateStreamBubble(finalText);
              showToast(language === 'en' ? 'Allva AI finished responding!' : 'Allva AI concluiu a resposta!', 'success');
            }
          }
        }
        // Recover cleanly if stream ended without an explicit done/error event
        if (!receivedDoneOrError) {
          if (context === 'creator' && streamedParts.length > 0) {
            const recovered = applyFinalReply(lastRenderedText, undefined, {
              parts: streamedParts,
              projectName: streamedProjectName,
              replace: streamedReplace,
            });
            updateStreamBubble(recovered.text);
          } else if (lastRenderedText && lastRenderedText !== '...') {
            updateStreamBubble(lastRenderedText);
          } else {
            updateStreamBubble(
              language === 'en'
                ? '⚠️ The AI response was interrupted. Please try sending your message again.'
                : '⚠️ A resposta da IA foi interrompida. Por favor, tente enviar novamente.'
            );
          }
        }
        return;
      }

      const data = await response.json();
      const firstResult = applyFinalReply(data.reply, data.actionData);
      let finalReply = firstResult.text;
      if (context === 'creator' && !firstResult.hasParts && looksLike3DRequest(userText)) {
        try {
          const retryJson = await runCreatorAutoRetry(data.reply || finalReply, controller.signal);
          if (retryJson) {
            const retryResult = applyFinalReply(retryJson.reply || '', retryJson.actionData);
            if (retryResult.hasParts) {
              finalReply = `${finalReply}\n${retryResult.text}`.trim();
            }
          }
        } catch {
          // Keep original reply
        }
      }
      setTargetMessages(prev => [
        ...prev,
        { id: (Date.now() + 1).toString(), sender: 'ai', text: finalReply, createdAt: new Date().toISOString() },
      ]);
      showToast(language === 'en' ? 'Allva AI finished responding!' : 'Allva AI concluiu a resposta!', 'success');
    } catch (err: any) {
      console.warn('[Allva AI Chat Error]:', err?.message || err);
      let errorText =
        language === 'en'
          ? 'An error occurred while communicating with the AI. Please try again.'
          : 'Ocorreu um erro ao comunicar com a IA. Por favor, tente novamente.';
      if (err?.name === 'AbortError') {
        errorText =
          language === 'en'
            ? '⚠️ The AI took too long to respond and timed out. Please try a shorter prompt or retry.'
            : '⚠️ A IA demorou demasiado a responder. Tente novamente com um pedido mais curto.';
      } else if (err?.message && (err.message.includes('503') || err.message.includes('overloaded') || err.message.includes('high demand'))) {
        errorText =
          language === 'en'
            ? 'The AI is currently under high demand. Please try again in a few moments.'
            : 'A IA está com alta demanda no momento. Por favor, tente novamente em alguns instantes.';
      } else if (err?.message) {
        errorText = `⚠️ ${err.message}`;
      }
      setTargetMessages(prev => {
        const last = prev[prev.length - 1];
        if (last && last.sender === 'ai' && last.text === '...') {
          return [...prev.slice(0, -1), { ...last, text: errorText }];
        }
        return [...prev, { id: (Date.now() + 1).toString(), sender: 'ai', text: errorText, createdAt: new Date().toISOString() }];
      });
    } finally {
      clearTimeout(timeoutId);
      setAiWorking(prev => ({ ...prev, [context]: false }));
    }
  }, [addElement, convertPhotoFromChat, language, showToast, takeSnapshot]);

  const updateElement = (id: string, updates: Partial<AnyElement>) => {
    takeSnapshot();
    if (mode === 'schematic') {
      setElements(prev =>
        prev.map(el => (el.id === id ? ({ ...el, ...updates } as SchemaElement) : el))
      );
    } else {
      setPcbElements(prev =>
        prev.map(el => (el.id === id ? ({ ...el, ...updates } as PcbElement) : el))
      );
    }
  };

  const updateElements = (updateList: {id: string, updates: Partial<AnyElement>}[]) => {
    takeSnapshot();
    if (mode === 'schematic') {
      setElements(prev =>
        prev.map(el => {
          const u = updateList.find(ul => ul.id === el.id);
          return u ? ({ ...el, ...u.updates } as SchemaElement) : el;
        })
      );
    } else {
      setPcbElements(prev =>
        prev.map(el => {
          const u = updateList.find(ul => ul.id === el.id);
          return u ? ({ ...el, ...u.updates } as PcbElement) : el;
        })
      );
    }
  };

  const removeElement = (id: string) => {
    takeSnapshot();
    if (mode === 'schematic') {
      setElements(prev => prev.filter(el => el.id !== id));
    } else {
      setPcbElements(prev => prev.filter(el => el.id !== id));
    }
    setSelectedIds(prev => prev.filter(selectedId => selectedId !== id));
  };

  const clearElements = () => {
    takeSnapshot();
    if (mode === 'schematic') {
      setElements([]);
    } else {
      setPcbElements([]);
    }
    setSelectedIds([]);
  };

  return (
    <EditorContext.Provider
      value={{
        mode, setMode,
        elements, setElements,
        pcbElements, setPcbElements,
        activePcbLayer, setActivePcbLayer,
        tool, setTool,
        pcbTool, setPcbTool,
        zoom, setZoom,
        pan, setPan,
        selectedIds, setSelectedIds,
        addElement, updateElement, updateElements, removeElement, clearElements,
        currentProjectId, setCurrentProjectId,
        currentProjectName, setCurrentProjectName,
        boardTheme, setBoardTheme,
        showPcbComponents, setShowPcbComponents,
        diffPairActive, setDiffPairActive,
        isSimulating, setIsSimulating,
        activeWireColor, setActiveWireColor,
        is3DView, setIs3DView,
        code, setCode,
        blocks, setBlocks,
        isCodePanelOpen, setIsCodePanelOpen,
        undo, takeSnapshot,
        userMode, setUserMode,
        hasSeenTutorial, setHasSeenTutorial: handleSetHasSeenTutorial,
        smartWiring, setSmartWiring,
        isBlockMode, setIsBlockMode,
        wireDirection, setWireDirection,
        activeTutorialId, setActiveTutorialId,
        isAIChatOpen, setIsAIChatOpen,
        customComponents, setCustomComponents, addCustomComponent,
        chatMessages, setChatMessages,
        creatorChatMessages, setCreatorChatMessages,
        aiWorking,
        registerCreatorPartsHandler,
        setCreatorPartsContext,
        pendingCreatorImport,
        setPendingCreatorImport,
        forwardPcbToAllvaCreator,
        language,
        setLanguage,
        appTheme,
        setAppTheme,
        toggleAppTheme,
        clearChatHistory,
        sendChatMessage,
        convertPhotoFromChat,
        toast, showToast,
        serialLogs, addSerialLog, clearSerialLogs
      }}
    >
      {children}
    </EditorContext.Provider>
  );
}

export function useEditor() {
  const context = useContext(EditorContext);
  if (!context) {
    throw new Error('useEditor must be used within an EditorProvider');
  }
  return context;
}
