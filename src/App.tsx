import { useState, useEffect } from 'react';
import { EditorProvider, useEditor } from './store';
import { Toolbar } from './components/Toolbar';
import { BlockEditor } from './components/BlockEditor';
import { Sidebar } from './components/Sidebar';
import { PropertiesPanel } from './components/PropertiesPanel';
import { CanvasEditor } from './components/CanvasEditor';
import { CanvasViewer3D } from './components/CanvasViewer3D';
import { RealTimeOscilloscope } from './components/RealTimeOscilloscope';
import { WelcomeScreen } from './components/WelcomeScreen';
import { StorePortal } from './components/StorePortal';
import { Dashboard } from './components/Dashboard';
import { FootprintEditor } from './components/FootprintEditor';
import { AIAssistantChat } from './components/AIAssistantChat';
import { auth } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { heartbeatPresenceInFirestore } from './lib/firestoreStore';
import { stepMcuSimulation, stopAllMcus } from './lib/mcuRunner';
import { simulateDC } from './lib/simulator';
import { pinMap } from './lib/pinmap';
import { BoxSelect, Box, Activity, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

function EditorLayout() {
  const [showSidebar, setShowSidebar] = useState(false);
  const [showProperties, setShowProperties] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [inPrototyping, setInPrototyping] = useState(false);
  const [inEditor, setInEditor] = useState(false);
  const [portalSessionKey, setPortalSessionKey] = useState(0);
  const [showFootprintEditor, setShowFootprintEditor] = useState(false);
  const [floating3dPulseKey, setFloating3dPulseKey] = useState(0);

  const {
    is3DView,
    setIs3DView,
    isCodePanelOpen,
    setIsCodePanelOpen,
    code,
    setCode,
    elements,
    pcbElements,
    userMode,
    isBlockMode,
    setIsBlockMode,
    hasSeenTutorial,
    setHasSeenTutorial,
    mode,
    setMode,
    isAIChatOpen,
    setIsAIChatOpen,
    addCustomComponent,
    toast,
    addSerialLog,
    isSimulating,
    language,
  } = useEditor();
  const isEn = language === 'en';

  (window as any)._globalAppCode = code;
  const hasMCU = [...elements, ...pcbElements].some(
    (e) =>
      e.type === 'component' &&
      ['arduino_uno', 'esp32', 'esp32s3', 'esp32_cam', 'esp8266', 'attiny85', 'stm32_bluepill', 'raspberry_pi'].includes(
        (e as any).componentType,
      ),
  );

  const currentTab = isCodePanelOpen ? 'code' : is3DView ? '3d' : mode;

  useEffect(() => {
    const handleOpenFootprint = () => setShowFootprintEditor(true);
    const handleOpenProperties = () => setShowProperties(true);
    const handleCloseProperties = () => setShowProperties(false);
    const handleSerial = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (detail !== undefined) addSerialLog(String(detail));
    };
    window.addEventListener('open-footprint-editor', handleOpenFootprint);
    window.addEventListener('open-properties-panel', handleOpenProperties);
    window.addEventListener('close-properties-panel', handleCloseProperties);
    window.addEventListener('mcu-serial', handleSerial);
    return () => {
      window.removeEventListener('open-footprint-editor', handleOpenFootprint);
      window.removeEventListener('open-properties-panel', handleOpenProperties);
      window.removeEventListener('close-properties-panel', handleCloseProperties);
      window.removeEventListener('mcu-serial', handleSerial);
    };
  }, [addSerialLog]);

  useEffect(() => {
    if (!isSimulating) {
      stopAllMcus();
      return;
    }
    if (currentTab !== 'code' || (!is3DView && mode === 'schematic')) {
      return;
    }
    const start = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = (performance.now() - start) / 1000;
      stepMcuSimulation(elements, true, code);
      try {
        simulateDC(elements, pinMap, elapsed);
      } catch (err) {
        console.warn('Code tab sim step warning:', err);
      }
    }, 60);
    return () => window.clearInterval(timer);
  }, [currentTab, isSimulating, is3DView, mode, elements, code]);

  useEffect(() => {
    let unsubscribe = () => {};
    try {
      if (auth && auth.isDummy) {
        unsubscribe = (auth as any).onAuthStateChanged((user: any) => {
          if (user) {
            (window as any).guestAuthBypass = false;
            setIsAuthenticated(true);
            if (user.uid && user.uid !== 'guest') {
              heartbeatPresenceInFirestore(user.uid, {
                email: user.email || '',
                displayName: user.displayName || (user.email ? String(user.email).split('@')[0] : 'Maker'),
                photoDataUrl: user.photoURL || '',
                isLogin: true,
              }).catch(() => {});
            }
          } else if (!(window as any).guestAuthBypass) {
            setIsAuthenticated(false);
          }
        });
      } else {
        unsubscribe = onAuthStateChanged(auth, (user) => {
          if (user) {
            (window as any).guestAuthBypass = false;
            setIsAuthenticated(true);
            if (user.uid) {
              heartbeatPresenceInFirestore(user.uid, {
                email: user.email || '',
                displayName: user.displayName || (user.email ? String(user.email).split('@')[0] : 'Maker'),
                photoDataUrl: user.photoURL || '',
                isLogin: true,
              }).catch(() => {});
            }
          } else if (!(window as any).guestAuthBypass) {
            setIsAuthenticated(false);
          }
        });
      }
    } catch (e) {
      console.warn('Auth state error', e);
      setIsAuthenticated(false);
    }
    return () => unsubscribe();
  }, []);

  const toastBanner = toast ? (
    <div
      className={`fixed top-16 right-4 z-[999] px-4 py-2.5 rounded-xl border shadow-2xl flex items-center gap-2 text-xs font-medium backdrop-blur-md transition-all ${
        toast.type === 'success'
          ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
          : toast.type === 'error'
            ? 'bg-red-950/90 border-red-500/50 text-red-200'
            : 'bg-slate-900/95 border-teal-500/40 text-teal-100'
      }`}
    >
      {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
      {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />}
      {toast.type === 'info' && <Info className="w-4 h-4 text-teal-400 shrink-0" />}
      <span>{toast.message}</span>
    </div>
  ) : null;

  if (isAuthenticated === null) {
    return (
      <div className="fixed inset-0 bg-[#0f0f13] flex items-center justify-center p-4">
        <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        {toastBanner}
        <WelcomeScreen
          onComplete={() => {
            const current = auth?.currentUser;
            if (!current) {
              (window as any).guestAuthBypass = true;
            }
            setIsAuthenticated(true);
          }}
        />
      </>
    );
  }

  if (!inPrototyping && !inEditor) {
    return (
      <>
        {toastBanner}
        <StorePortal
          key={portalSessionKey}
          isGuest={!auth?.currentUser}
          onRequireAuth={() => {
            (window as any).guestAuthBypass = false;
            setInPrototyping(false);
            setInEditor(false);
            setIsAuthenticated(false);
          }}
          onOpenPrototyping={() => {
            if (!auth?.currentUser) {
              (window as any).guestAuthBypass = false;
              setIsAuthenticated(false);
              return;
            }
            setInPrototyping(true);
          }}
        />
      </>
    );
  }

  if (!inEditor) {
    return (
      <>
        {toastBanner}
        <Dashboard
          onLaunchEditor={() => setInEditor(true)}
          onBackToStore={() => {
            setInPrototyping(false);
            setPortalSessionKey((k) => k + 1);
          }}
        />
      </>
    );
  }

  return (
    <div className="flex flex-col h-[100dvh] bg-[#0f0f13] text-white font-sans overflow-hidden relative">
      {toastBanner}
      <Toolbar
        toggleLeft={() => setShowProperties(!showProperties)}
        toggleRight={() => setShowSidebar(!showSidebar)}
        onExit={() => setInEditor(false)}
      />
      <div className="flex flex-1 overflow-hidden relative w-full h-full">
        {userMode === 'beginner' && !hasSeenTutorial && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[#16161a] border border-[#2d2d33] rounded-2xl p-6 max-w-[320px] w-full shadow-2xl relative overflow-hidden transform transition-all">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-teal-500 to-blue-500"></div>

              <div className="flex flex-col items-center text-center mb-4 mt-2">
                <div className="w-12 h-12 bg-gradient-to-br from-teal-500/20 to-blue-500/20 rounded-full flex items-center justify-center mb-3 border border-teal-500/30">
                  <span className="text-2xl animate-bounce">👋</span>
                </div>
                <h2 className="text-lg font-bold text-white tracking-tight">{isEn ? 'Beginner Mode' : 'Modo Iniciante'}</h2>
                <p className="text-teal-400 text-[11px] font-medium mt-1">{isEn ? 'Simplified learning environment.' : 'Ambiente de aprendizagem simplificado.'}</p>
              </div>

              <div className="space-y-2 mb-5">
                <div className="flex items-center bg-[#0f0f13] p-2.5 rounded-lg border border-[#2d2d33] hover:border-blue-500/50 transition-colors">
                  <div className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center mr-3 shrink-0 text-[10px] font-bold">1</div>
                  <p className="text-[11px] text-gray-300 leading-tight"><strong>{isEn ? 'Essential Components:' : 'Componentes Essenciais:'}</strong> {isEn ? 'Focused on fundamentals with automatic wiring.' : 'Foco no básico com ligações automáticas.'}</p>
                </div>
                <div className="flex items-center bg-[#0f0f13] p-2.5 rounded-lg border border-[#2d2d33] hover:border-green-500/50 transition-colors">
                  <div className="w-5 h-5 rounded-full bg-green-500/20 text-green-400 flex items-center justify-center mr-3 shrink-0 text-[10px] font-bold">2</div>
                  <p className="text-[11px] text-gray-300 leading-tight"><strong>{isEn ? 'Ready-Made Projects:' : 'Projetos Prontos:'}</strong> {isEn ? 'Go to the "Study Hub" and pick examples to get started.' : 'Vá ao "Hub de Estudo" e escolha exemplos para começar.'}</p>
                </div>
                <div className="flex items-center bg-[#0f0f13] p-2.5 rounded-lg border border-[#2d2d33] hover:border-purple-500/50 transition-colors">
                  <div className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center mr-3 shrink-0 text-[10px] font-bold">3</div>
                  <p className="text-[11px] text-gray-300 leading-tight"><strong>{isEn ? 'Interactive AI Chat:' : 'IA Chat Interativo:'}</strong> {isEn ? 'A personal assistant to guide and validate your circuits.' : 'Um assistente pessoal para ajudar e validar circuitos.'}</p>
                </div>
              </div>

              <button
                onClick={() => setHasSeenTutorial(true)}
                className="w-full bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-500 hover:to-blue-500 text-white font-bold py-2.5 rounded-xl transition-all shadow-lg shadow-teal-500/20 text-xs transform hover:scale-[1.02]"
              >
                {isEn ? 'Start Building' : 'Começar a Criar'}
              </button>
            </div>
          </div>
        )}
        {/* Mobile Overlays */}
        <div
          className={`absolute inset-0 bg-black/60 backdrop-blur-sm z-20 transition-opacity duration-300 md:hidden ${showSidebar ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
          onClick={() => setShowSidebar(false)}
        />
        <div
          className={`absolute inset-0 bg-black/60 backdrop-blur-sm z-20 transition-opacity duration-300 md:hidden ${showProperties ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
          onClick={() => setShowProperties(false)}
        />

        {/* Left Panels Container */}
        <div className={`absolute md:relative z-30 h-full flex transition-transform duration-300 md:translate-x-0 ${showProperties ? 'translate-x-0' : '-translate-x-full'}`}>
          <PropertiesPanel />
        </div>

        {/* Desktop AI Chat Panel */}
        {isAIChatOpen && (
          <div className="hidden md:flex relative z-30 h-full shadow-2xl">
            <AIAssistantChat onClose={() => setIsAIChatOpen(false)} />
          </div>
        )}

        {/* Center Area Container */}
        <div className="flex-1 h-full relative overflow-hidden flex flex-col bg-[#0f0f13]">

          {/* Editor Tabs */}
          <div className="flex bg-[#121215] border-b border-[#2d2d33] shrink-0 overflow-x-auto scrollbar-hide md:custom-scrollbar">
            <button
              onClick={() => {
                setMode('schematic');
                setIs3DView(false);
                setIsCodePanelOpen(false);
                setFloating3dPulseKey((k) => k + 1);
              }}
              className={`px-6 py-2.5 text-sm font-medium border-r border-[#2d2d33] transition-colors whitespace-nowrap ${currentTab === 'schematic' ? 'bg-[#1e1e24] text-blue-400 border-b-2 border-b-blue-500' : 'text-gray-400 hover:bg-[#1a1a1f] hover:text-gray-200 border-b-2 border-b-transparent'}`}
            >
              {isEn ? 'Schematic' : 'Esquemático'}
            </button>
            <button
              onClick={() => {
                setMode('pcb');
                setIs3DView(false);
                setIsCodePanelOpen(false);
                setFloating3dPulseKey((k) => k + 1);
              }}
              className={`px-6 py-2.5 text-sm font-medium border-r border-[#2d2d33] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${currentTab === 'pcb' ? 'bg-[#1e1e24] text-blue-400 border-b-2 border-b-blue-500' : 'text-gray-400 hover:bg-[#1a1a1f] hover:text-gray-200 border-b-2 border-b-transparent'}`}
            >
              PCB
            </button>
            <AnimatePresence initial={false}>
              {(currentTab === 'schematic' || currentTab === 'pcb' || currentTab === '3d') && (
                <motion.div
                  key="tab-3d-inline"
                  initial={{ opacity: 0, width: 0, scale: 0.85 }}
                  animate={{ opacity: 1, width: 'auto', scale: 1 }}
                  exit={{ opacity: 0, width: 0, scale: 0.85 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                  className="flex items-center shrink-0 overflow-hidden border-r border-[#2d2d33] px-2 py-1.5"
                >
                  <motion.button
                    key={`tab-3d-btn-${floating3dPulseKey}`}
                    type="button"
                    initial={{ scale: 0.82, opacity: 0.7 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => {
                      setIs3DView(true);
                      setIsCodePanelOpen(false);
                    }}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide whitespace-nowrap transition-all cursor-pointer border ${
                      currentTab === '3d'
                        ? 'bg-gradient-to-r from-teal-500 via-cyan-500 to-blue-600 text-white border-cyan-200/70 shadow-[0_0_16px_rgba(20,184,166,0.5)]'
                        : 'bg-gradient-to-r from-teal-500/20 via-cyan-500/20 to-blue-600/25 hover:from-teal-500 hover:via-cyan-500 hover:to-blue-600 text-cyan-200 hover:text-white border-cyan-400/45 shadow-[0_0_12px_rgba(20,184,166,0.2)]'
                    }`}
                    title={
                      mode === 'pcb'
                        ? (isEn ? 'Open 3D PCB View' : 'Abrir Vista 3D da PCB')
                        : (isEn ? 'Open 3D Schematic View' : 'Abrir Vista 3D do Esquemático')
                    }
                  >
                    <motion.span
                      animate={{ rotateY: [0, 360] }}
                      transition={{ duration: 4.5, repeat: Infinity, ease: 'linear' }}
                      className="flex items-center justify-center"
                    >
                      <Box className="w-3.5 h-3.5" />
                    </motion.span>
                    <span>{isEn ? '3D View' : 'Vista 3D'}</span>
                  </motion.button>
                  {elements.some((el) => el.type === 'component' && (el as any).componentType === 'oscilloscope') && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCodePanelOpen(false);
                        window.dispatchEvent(new CustomEvent('allva:open-oscilloscope'));
                      }}
                      className="ml-2 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 hover:text-white border-emerald-400/40 shadow-[0_0_10px_rgba(16,185,129,0.18)]"
                      title={isEn ? 'Open Digital Oscilloscope' : 'Abrir Osciloscópio Digital'}
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Open Oscilloscope' : 'Abrir Osciloscópio'}</span>
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
            {hasMCU && (
              <button
                onClick={() => { setIsCodePanelOpen(true); setIs3DView(false); }}
                className={`px-6 py-2.5 text-sm font-medium border-r border-[#2d2d33] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${currentTab === 'code' ? 'bg-[#1e1e24] text-blue-400 border-b-2 border-b-blue-500' : 'text-gray-400 hover:bg-[#1a1a1f] hover:text-gray-200 border-b-2 border-b-transparent'}`}
              >
                {isEn ? 'Code' : 'Código'}
              </button>
            )}
          </div>

          <div className="flex-1 relative flex overflow-hidden">
            {/* Main 2D Canvas OR 3D Canvas */}
            <div className={`flex-1 relative flex flex-col min-w-0 ${currentTab === 'code' ? 'hidden' : ''}`}>
              {is3DView ? <CanvasViewer3D /> : <CanvasEditor />}
              <RealTimeOscilloscope />
            </div>

            {currentTab === 'code' && isSimulating && (
              <div className="sr-only" aria-hidden="true" data-simulating="true" />
            )}

            {/* Mobile AI Chat Container (Bottom Sheet) */}
            {isAIChatOpen && (
              <div className="md:hidden absolute bottom-0 left-0 right-0 z-40 shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
                <AIAssistantChat onClose={() => setIsAIChatOpen(false)} />
              </div>
            )}

            {/* Code Editor Panel */}
            {currentTab === 'code' && hasMCU && (
              <div className="flex-1 h-full bg-[#16161a] flex flex-col z-10 shrink-0">
                <div className="h-10 border-b border-[#2d2d33] flex items-center justify-between px-4 shrink-0 bg-[#121215]">
                  <h3 className="text-sm font-semibold text-gray-300">
                    {isBlockMode
                      ? (isEn ? 'Block Programming' : 'Programação em Blocos')
                      : (isEn ? 'Microcontroller C++ Code' : 'Código C++ do Microcontrolador')}
                  </h3>
                  <button
                    onClick={() => setIsBlockMode(!isBlockMode)}
                    className="text-xs px-2.5 py-1 bg-[#2d2d33] rounded hover:bg-[#3d3d45] text-gray-200 font-medium"
                  >
                    {isBlockMode ? (isEn ? 'View C++' : 'Ver C++') : (isEn ? 'View Blocks' : 'Ver Blocos')}
                  </button>
                </div>
                <div className="flex-1 relative overflow-hidden">
                  {isBlockMode ? (
                    <BlockEditor code={code} setCode={setCode} />
                  ) : (
                    <textarea
                      className="w-full h-full bg-transparent text-gray-300 p-4 font-mono text-sm resize-none focus:outline-none custom-scrollbar"
                      placeholder="void setup() { ... }"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      spellCheck={false}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar (Right) */}
        <div className={`absolute right-0 md:relative z-30 h-full transition-transform duration-300 md:translate-x-0 ${showSidebar ? 'translate-x-0' : 'translate-x-[100%]'}`}>
          <Sidebar />
        </div>

        {showFootprintEditor && (
          <FootprintEditor
            onClose={() => setShowFootprintEditor(false)}
            onSave={(footprint) => {
              addCustomComponent({
                type: `custom_${Date.now()}`,
                label: `Custom Part ${Math.floor(Math.random() * 1000)}`,
                icon: BoxSelect,
                ...footprint
              });
              setShowFootprintEditor(false);
            }}
          />
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <EditorProvider>
      <EditorLayout />
    </EditorProvider>
  );
}
