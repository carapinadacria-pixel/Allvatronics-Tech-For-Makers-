import React from "react";
import { useEditor } from "../store";
import {
  Save,
  Undo2,
  Trash2,
  Cpu,
  Grid,
  SlidersHorizontal,
  ArrowLeft,
  RotateCw,
  FlipHorizontal2,
  Box,
  Download,
  Play,
  Square,
  Bot,
  FolderOpen,
  Settings,
  Sun,
  Moon
} from "lucide-react";
import { cn } from "../lib/utils";
import { auth, isGoogleCloudReady, signInWithGoogle } from "../firebase";
import { saveProject } from "../services/projects";

export function Toolbar({
  toggleLeft,
  toggleRight,
  onExit,
}: {
  toggleLeft?: () => void;
  toggleRight?: () => void;
  onExit?: () => void;
}) {
  const {
    activePcbLayer,
    setActivePcbLayer,
    diffPairActive,
    setDiffPairActive,
    elements,
    setElements,
    clearElements,
    mode,
    setMode,
    selectedIds,
    updateElement,
    pcbElements,
    setPcbElements,
    currentProjectId,
    setCurrentProjectId,
    currentProjectName,
    setCurrentProjectName,
    code,
    blocks,
    setZoom,
    setPan,
    undo,
    is3DView,
    setIs3DView,
    isSimulating,
    setIsSimulating,
    userMode,
    setUserMode,
    smartWiring,
    wireDirection,
    setWireDirection,
    setSmartWiring,
    setActiveTutorialId,
    isAIChatOpen,
    setIsAIChatOpen,
    boardTheme,
    setBoardTheme,
    appTheme,
    setAppTheme,
    showToast,
    aiWorking,
    forwardPcbToAllvaCreator,
    language,
    setLanguage,
  } = useEditor();
  const isEn = language === 'en';

  const [isSaving, setIsSaving] = React.useState(false);
  const hasSelection = selectedIds && selectedIds.length > 0;

  const loadExample = (type: string) => {
    setActiveTutorialId(type);
    setIsAIChatOpen(true);
    setZoom(0.6);
    setPan({ x: 0, y: 0 });
    if (type === 'blink') {
      setCurrentProjectName('Exemplo: Pisca LED');
      setElements([{ id: '1', type: 'component', x: 200, y: 200, rotation: 0, componentType: 'arduino_uno', name: 'Arduino' }, { id: '2', type: 'component', x: 500, y: 200, rotation: 0, componentType: 'led', name: 'LED 1' }]);
      setPcbElements([{ id: '1', type: 'pcb_component', x: 300, y: 200, rotation: 0, componentType: 'pinheader', name: 'Arduino' }]);
    } else if (type === 'motor') {
      setCurrentProjectName('Exemplo: Controle de Motor DC');
      setElements([{ id: '1', type: 'component', x: 200, y: 200, rotation: 0, componentType: 'battery', name: '9V' }, { id: '2', type: 'component', x: 400, y: 200, rotation: 0, componentType: 'switch', name: 'SW1' }, { id: '3', type: 'component', x: 600, y: 200, rotation: 0, componentType: 'motor', name: 'M1' }]);
      setPcbElements([{ id: '1', type: 'pcb_component', x: 200, y: 200, rotation: 0, componentType: 'pinheader', name: 'BATT' }]);
    } else if (type === 'simple') {
      setCurrentProjectName('Exemplo: Circuito Simples');
      setElements([{ id: '1', type: 'component', x: 200, y: 200, rotation: 0, componentType: 'battery', name: '3V' }, { id: '2', type: 'component', x: 400, y: 200, rotation: 0, componentType: 'resistor', name: 'R1' }, { id: '3', type: 'component', x: 550, y: 200, rotation: 0, componentType: 'led', name: 'LED 1' }]);
      setPcbElements([{ id: '1', type: 'pcb_component', x: 200, y: 200, rotation: 0, componentType: 'cr2032', name: 'BATT' }, { id: '2', type: 'pcb_component', x: 300, y: 200, rotation: 0, componentType: 'pad', name: 'R1' }]);
    }
  };

  const handleRotate = () => {
    if (!selectedIds) return;
    selectedIds.forEach((id) => {
      let el: any = elements.find((e) => e.id === id);
      if (!el) {
        el = pcbElements.find((e) => e.id === id);
      }
      if (el && (el.type === "component" || el.type === "pcb_component")) {
        updateElement(id, { rotation: (el.rotation + 90) % 360 });
      }
    });
  };

  const handleMirror = () => {
    if (!selectedIds || selectedIds.length === 0) return;
    selectedIds.forEach((id) => {
      let el: any = elements.find((e) => e.id === id);
      if (!el) {
        el = pcbElements.find((e) => e.id === id);
      }
      if (el && (el.type === "component" || el.type === "pcb_component")) {
        const nextFlipX = !Boolean(el.customProps?.flipX);
        updateElement(id, {
          customProps: { ...(el.customProps || {}), flipX: nextFlipX },
        });
      }
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      let user = auth?.currentUser;
      if (!isGoogleCloudReady()) {
        try {
          user = await signInWithGoogle();
        } catch (authErr: any) {
          showToast(
            authErr?.code === "auth/popup-closed-by-user"
              ? (isEn ? "Google sign-in canceled. Saved locally only." : "Login Google cancelado. Salvo apenas localmente.")
              : (isEn ? "Sign in with Google to save to the cloud." : "Entre com Google para salvar na nuvem."),
            "info",
          );
        }
      }

      const projectName = currentProjectName || (isEn ? `Project ${new Date().toLocaleDateString()}` : `Projeto ${new Date().toLocaleDateString()}`);
      const id = await saveProject(
        user?.uid || "guest_user",
        projectName,
        elements,
        pcbElements,
        currentProjectId || undefined,
        code,
        blocks,
        userMode,
      );
      if (!currentProjectId) {
        setCurrentProjectId(id);
      }
      if (!currentProjectName) {
        setCurrentProjectName(projectName);
      }
      showToast(
        isGoogleCloudReady()
          ? (isEn ? "Project saved to cloud successfully!" : "Projeto salvo na nuvem com sucesso!")
          : (isEn ? "Project saved locally (sign in with Google to sync to the cloud)." : "Projeto salvo localmente (entre com Google para sincronizar na nuvem)."),
        "success",
      );
    } catch (error) {
      console.warn("Could not save project:", error);
      showToast(
        isEn ? "Error saving project to cloud. Please sign in again." : "Erro ao salvar o projeto na nuvem. Tente iniciar sessão novamente.",
        "error",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="h-14 shrink-0 bg-[#16161a] border-b border-[#2d2d33] flex items-center justify-between px-2 md:px-4 overflow-x-auto overflow-y-hidden scrollbar-hide md:custom-scrollbar z-10 w-full relative">
      <div className="flex items-center space-x-2 md:space-x-4 shrink-0">
        {onExit && (
          <button 
            onClick={onExit} 
            className="flex items-center mr-2 group" 
            title={isEn ? "Back to Study Hub" : "Voltar"}
          >
            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#2d2d33] group-hover:bg-[#3d3d43] transition-colors">
              <ArrowLeft className="w-4 h-4 text-gray-300" />
            </div>
          </button>
        )}
        <div className="flex items-center">
          <div className="w-8 h-8 rounded-lg overflow-hidden mr-2 bg-[#0a2f35] shrink-0">
            <img
              src="/assets/aistudio/IMG_8017_c360fe63.jpeg"
              alt="AllvaTronics"
              className="w-full h-full object-cover"
            />
          </div>
          <span className="text-white font-semibold hidden md:inline">
            AllvaTronics <span className="text-[10px] font-normal text-gray-400 ml-1">Tech for makers</span>
          </span>
        </div>
        
        <div className="h-6 w-px bg-[#2d2d33] mx-2"></div>

        

        <div className="flex bg-[#2d2d33] rounded-lg p-1">
          <button
            onClick={() => setAppTheme('dark')}
            className={cn(
              "px-2 py-1 text-xs font-medium rounded-md transition-colors flex items-center cursor-pointer",
              appTheme === "dark"
                ? "bg-slate-700 text-white"
                : "text-gray-400 hover:text-white"
            )}
            title={isEn ? "Dark Mode" : "Modo Escuro"}
          >
            <Moon className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setAppTheme('light')}
            className={cn(
              "px-2 py-1 text-xs font-medium rounded-md transition-colors flex items-center cursor-pointer",
              appTheme === "light"
                ? "bg-amber-500 text-white"
                : "text-gray-400 hover:text-white"
            )}
            title={isEn ? "Light Mode" : "Modo Claro"}
          >
            <Sun className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="h-6 w-px bg-[#2d2d33] mx-1"></div>

        <div className="flex bg-[#2d2d33] rounded-lg p-1">
          <button
            onClick={() => setUserMode("beginner")}
            className={cn(
              "px-3 py-1 text-xs font-medium rounded-md transition-colors flex items-center",
              userMode === "beginner"
                ? "bg-teal-600 text-white"
                : "text-gray-400 hover:text-white"
            )}
            title={isEn ? "Beginner Mode - Simplified Interface" : "Modo Iniciante - Interface Simplificada"}
          >
            {isEn ? "Beginner" : "Iniciante"}
          </button>
          <button
            onClick={() => setUserMode("pro")}
            className={cn(
              "px-3 py-1 text-xs font-medium rounded-md transition-colors flex items-center",
              userMode === "pro"
                ? "bg-purple-600 text-white"
                : "text-gray-400 hover:text-white"
            )}
            title={isEn ? "Pro Mode - All Features" : "Modo Pro - Todas as Funcionalidades"}
          >
            Pro
          </button>
        </div>
        
        <div className="h-6 w-px bg-[#2d2d33] mx-1 md:mx-2 hidden sm:block"></div>
        <button
          onClick={undo}
          className="flex items-center gap-1 text-[11px] md:text-xs text-gray-300 hover:text-white px-2 py-1.5 rounded hover:bg-[#2d2d33] transition whitespace-nowrap"
          title={isEn ? "Undo (Ctrl+Z)" : "Desfazer (Ctrl+Z)"}
        >
          <Undo2 className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" />
          <span className="sm:inline">{isEn ? "Undo" : "Desfazer"}</span>
        </button>
        <button
          onClick={clearElements}
          className="flex items-center gap-1 text-[11px] md:text-xs text-red-400 hover:text-red-300 px-2 py-1.5 rounded hover:bg-[#2d2d33] transition whitespace-nowrap"
          title={isEn ? "Clear Canvas" : "Limpar Canvas"}
        >
          <Trash2 className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" />
          <span className="sm:inline">{isEn ? "Clear" : "Limpar"}</span>
        </button>
      </div>

      <div className="flex items-center space-x-1 md:space-x-2 shrink-0">
        
        
        

        {mode === "pcb" && !is3DView && userMode === "pro" && (
          <div className="flex items-center space-x-1 mx-2 border-l border-[#2d2d33] pl-2 hidden sm:flex">
            <span className="text-xs text-gray-500 mr-2 uppercase tracking-wide">
              {isEn ? "Traces" : "Trilhas"}
            </span>
            
            <button
              onClick={() => setSmartWiring(!smartWiring)}
              className={cn(
                "px-2 py-1 flex items-center text-xs rounded transition-colors mr-1",
                smartWiring
                  ? "bg-purple-500/20 text-purple-400 border border-purple-500/50"
                  : "text-gray-400 hover:text-gray-200 border border-transparent",
              )}
              title={isEn ? "Smart Routing (Avoid Obstacles)" : "Roteamento Inteligente (Avoid Obstacles)"}
            >
              Push & Shove
            </button>
            <button
              onClick={() => setDiffPairActive(!diffPairActive)}
              className={cn(
                "px-2 py-1 flex items-center text-xs rounded transition-colors mr-2 border-r border-[#2d2d33] pr-3",
                diffPairActive
                  ? "bg-amber-500/20 text-amber-400 border border-amber-500/50"
                  : "text-gray-400 hover:text-gray-200 border border-transparent",
              )}
              title={isEn ? "Differential Pairs" : "Pares Diferenciais"}
            >
              Diff Pairs
            </button>

            <button
              onClick={() => setActivePcbLayer("top")}
              className={cn(
                "px-2 py-1 flex items-center text-xs rounded transition-colors",
                activePcbLayer === "top"
                  ? "bg-red-500/20 text-red-400 border border-red-500/50"
                  : "text-gray-400 hover:text-gray-200 border border-transparent",
              )}
              title={isEn ? "Top Trace (Positive/Red)" : "Trilha Superior (Positiva/Vermelha)"}
            >
              <div className="w-2 h-2 rounded-full bg-red-500 mr-1.5 shadow-[0_0_8px_#ef4444]"></div>{" "}
              {isEn ? "Top" : "Topo"}
            </button>
            <button
              onClick={() => setActivePcbLayer("bottom")}
              className={cn(
                "px-2 py-1 flex items-center text-xs rounded transition-colors",
                activePcbLayer === "bottom"
                  ? "bg-blue-500/20 text-blue-400 border border-blue-500/50"
                  : "text-gray-400 hover:text-gray-200 border border-transparent",
              )}
              title={isEn ? "Bottom Trace (Negative/Blue)" : "Trilha Inferior (Negativa/Azul)"}
            >
              <div className="w-2 h-2 rounded-full bg-blue-500 mr-1.5 shadow-[0_0_8px_#3b82f6]"></div>{" "}
              {isEn ? "Bottom" : "Fundo"}
            </button>
          </div>
        )}

        {/* Simulate Button globally available */}
        <button
          onClick={() => setIsSimulating(!isSimulating)}
          className={cn(
            "flex items-center text-xs md:text-sm px-2 md:px-3 py-1.5 rounded transition gap-1 md:gap-2 border mr-2",
            isSimulating 
              ? "text-red-400 hover:text-red-300 hover:bg-[#2d2d33] border-red-500/30"
              : "text-amber-400 hover:text-amber-300 hover:bg-[#2d2d33] border-amber-500/30"
          )}
        >
          {isSimulating ? <Square className="w-3.5 h-3.5 md:w-4 md:h-4 fill-current shrink-0" /> : <Play className="w-3.5 h-3.5 md:w-4 md:h-4 fill-current shrink-0" />}
          <span className="whitespace-nowrap">{isSimulating ? (isEn ? "Stop" : "Parar") : (isEn ? "Simulate" : "Simular")}</span>
        </button>

        {(mode === "pcb" || is3DView) && (
          <button
            onClick={() => {
              const hasCircuitParts =
                pcbElements.some((e) => e.type === "pcb_component") ||
                elements.some((e) => e.type === "component");
              if (!hasCircuitParts) {
                showToast(
                  isEn
                    ? "Export or add PCB components before prototyping in AllvaCreator."
                    : "Exporte ou adicione componentes na PCB antes de prototipar no AllvaCreator.",
                  "info"
                );
                return;
              }
              forwardPcbToAllvaCreator();
              onExit?.();
            }}
            className="flex items-center text-[11px] md:text-xs text-emerald-300 hover:text-white bg-emerald-600/20 hover:bg-emerald-600 px-2 md:px-3 py-1.5 rounded transition gap-1 border border-emerald-500/40 mr-1.5 whitespace-nowrap shrink-0"
            title={isEn ? "Send this PCB and all connections to create a 3D prototype in AllvaCreator" : "Enviar esta PCB e todas as ligações para criar maquete/protótipo no AllvaCreator"}
          >
            <Box className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" />
            <span>{isEn ? "Mockup" : "Maquete"}</span>
          </button>
        )}

        {mode === "pcb" && !is3DView && userMode === "pro" && (
          <>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent("auto-route-pcb"))}
              className="flex items-center text-[11px] md:text-xs text-blue-400 hover:text-blue-300 px-2 md:px-3 py-1.5 rounded hover:bg-[#2d2d33] transition gap-1 border border-blue-500/30 mr-1.5 whitespace-nowrap shrink-0"
            >
              <Cpu className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" />
              <span>Auto-Route</span>
            </button>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent("ai-circuit-review"))}
              className="flex items-center text-[11px] md:text-xs text-purple-400 hover:text-purple-300 px-2 md:px-3 py-1.5 rounded hover:bg-[#2d2d33] transition gap-1 border border-purple-500/30 mr-1.5 whitespace-nowrap shrink-0"
            >
              <Cpu className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" />
              <span>{isEn ? "DRC" : "DRC"}</span>
            </button>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent("open-footprint-editor"))}
              className="flex items-center text-xs md:text-sm text-teal-400 hover:text-teal-300 px-2 md:px-3 py-1.5 rounded hover:bg-[#2d2d33] transition gap-1 md:gap-2 border border-teal-500/30 mr-2"
            >
              <Cpu className="w-4 h-4" />
              <span className="hidden md:inline">{isEn ? "Footprint Editor" : "Editor de Footprints"}</span>
            </button>
          </>
        )}

        {mode === "pcb" && (
          <button
            onClick={() => window.dispatchEvent(new CustomEvent("open-pcb-export"))}
            className="flex items-center text-[11px] md:text-xs text-emerald-300 hover:text-emerald-200 px-2 md:px-3 py-1.5 rounded hover:bg-[#2d2d33] transition gap-1.5 border border-emerald-500/40 bg-emerald-500/10 mr-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            title={isEn ? "Export PCB (Gerber, SVG, PNG, PDF, BOM)" : "Exportar PCB (Gerber, SVG, PNG, PDF, BOM)"}
          >
            <Download className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" />
            <span>{isEn ? "Export PCB" : "Exportar PCB"}</span>
          </button>
        )}
        
        {mode === "schematic" && !is3DView && (
          <>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent("export-to-pcb"))}
              className="flex items-center text-xs md:text-sm text-green-400 hover:text-green-300 px-2 md:px-3 py-1.5 rounded hover:bg-[#2d2d33] transition gap-1 md:gap-2 border border-green-500/30 mr-2"
            >
              <Cpu className="w-4 h-4" />
              <span className="hidden md:inline">{isEn ? "Export to PCB" : "Exportar para PCB"}</span>
            </button>
          </>
        )}

        <button
          onClick={handleRotate}
          disabled={!hasSelection}
          className={cn(
            "p-2 rounded transition-colors",
            hasSelection ? "text-blue-400 hover:bg-[#2d2d33]" : "text-gray-600 cursor-not-allowed"
          )}
          title={isEn ? "Rotate Component (R)" : "Rodar Componente (R)"}
        >
          <RotateCw className="w-4 h-4" />
        </button>

        <button
          onClick={handleMirror}
          disabled={!hasSelection}
          className={cn(
            "p-2 rounded transition-colors",
            hasSelection ? "text-cyan-400 hover:bg-[#2d2d33]" : "text-gray-600 cursor-not-allowed"
          )}
          title={isEn ? "Mirror Pin Polarity (without rotating)" : "Espelhar Polaridade dos Pinos (sem girar)"}
        >
          <FlipHorizontal2 className="w-4 h-4" />
        </button>
        
        <div className="h-6 w-px bg-[#2d2d33] mx-1 md:mx-2"></div>
        
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="flex items-center text-xs md:text-sm text-green-400 hover:text-green-300 px-2 md:px-3 py-1.5 rounded hover:bg-[#2d2d33] transition gap-1 md:gap-2"
          title={isEn ? "Save Project" : "Salvar Projeto"}
        >
          <Save className="w-4 h-4" />
          <span className="hidden md:inline">{isSaving ? (isEn ? "Saving..." : "Salvando...") : (isEn ? "Save" : "Salvar")}</span>
        </button>

        <button
          onClick={() => setIsAIChatOpen(!isAIChatOpen)}
          className={cn(
            "flex items-center text-xs md:text-sm px-2 md:px-3 py-1.5 rounded transition gap-1 md:gap-2 border",
            aiWorking.electronics
              ? "text-teal-300 bg-teal-500/20 border-teal-400/60 shadow-[0_0_12px_rgba(20,184,166,0.25)]"
              : isAIChatOpen 
                ? "text-teal-400 bg-teal-500/10 border-teal-500/30 hover:bg-teal-500/20" 
                : "text-gray-400 border-transparent hover:bg-[#2d2d33] hover:text-gray-300"
          )}
          title={isEn ? "AI Assistant" : "Assistente IA"}
        >
          <Bot className={cn("w-4 h-4", aiWorking.electronics && "animate-pulse text-teal-300")} />
          <span className="hidden md:inline">
            {aiWorking.electronics ? (isEn ? "Answering..." : "Respondendo...") : "IA Chat"}
          </span>
          {aiWorking.electronics && (
            <span className="w-2 h-2 rounded-full bg-teal-400 animate-ping md:hidden" />
          )}
        </button>

        {toggleLeft && (
          <button
            onClick={toggleLeft}
            title={isEn ? "Properties" : "Propriedades"}
            className="md:hidden p-1.5 bg-[#2d2d33] text-gray-300 hover:text-white rounded transition ml-1"
          >
            <Settings className="w-5 h-5" />
          </button>
        )}
        {toggleRight && (
          <button
            onClick={toggleRight}
            title={isEn ? "Catalog" : "Catálogo"}
            className="md:hidden p-1.5 bg-[#2d2d33] text-gray-300 hover:text-white rounded transition ml-1"
          >
            <SlidersHorizontal className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}
