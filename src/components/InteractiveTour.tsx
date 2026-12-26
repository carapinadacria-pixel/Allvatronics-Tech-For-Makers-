import React, { useState, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Info,
  ChevronRight,
  ChevronLeft,
  X,
  CheckCircle2,
  BookOpen,
  Layers,
  Box,
  Cpu,
  Calculator,
  Compass,
  Move,
  RotateCw,
  Maximize2,
  Upload,
  Zap,
} from "lucide-react";
import { useEditor } from "../store";
import { tr } from "../lib/i18n";

export interface TourStep {
  title: string;
  badge: string;
  description: string;
  tips?: string[];
  icon: React.ReactNode;
  highlightSelector?: string;
}

interface InteractiveTourProps {
  isOpen: boolean;
  onClose: () => void;
  tourId: string;
  title: string;
  steps: TourStep[];
}

export function InteractiveTour({
  isOpen,
  onClose,
  tourId,
  title,
  steps,
}: InteractiveTourProps) {
  const { language } = useEditor();
  const [currentStep, setCurrentStep] = useState(0);
  const [direction, setDirection] = useState(1);

  useEffect(() => {
    if (isOpen) {
      setCurrentStep(0);
      setDirection(1);
    }
  }, [isOpen]);

  const handleFinish = () => {
    try {
      localStorage.setItem(`tour_completed_${tourId}`, "true");
    } catch (e) {
      console.warn("Could not save tour state", e);
    }
    onClose();
  };

  const goToStep = (nextIdx: number) => {
    if (nextIdx === currentStep || nextIdx < 0 || nextIdx >= steps.length) return;
    setDirection(nextIdx > currentStep ? 1 : -1);
    setCurrentStep(nextIdx);
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setDirection(1);
      setCurrentStep((prev) => prev + 1);
    } else {
      handleFinish();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setDirection(-1);
      setCurrentStep((prev) => prev - 1);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === "Escape") {
        handleFinish();
      } else if (e.key === "ArrowRight") {
        handleNext();
      } else if (e.key === "ArrowLeft") {
        handlePrev();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, currentStep, steps.length]);

  const step = steps[currentStep];
  const progressPercent = ((currentStep + 1) / steps.length) * 100;

  return (
    <AnimatePresence>
      {isOpen && step && (
        <motion.div
          key="tour-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
          onClick={handleFinish}
        >
          <motion.div
            key="tour-card"
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#16161c] border border-[#2d2d39] rounded-2xl w-full max-w-lg shadow-[0_24px_70px_rgba(0,0,0,0.85)] relative overflow-hidden flex flex-col text-white"
            role="dialog"
            aria-modal="true"
          >
            {/* Animated Top Progress Bar */}
            <div className="w-full bg-[#1e1e26] h-1.5 overflow-hidden">
              <motion.div
                className="bg-gradient-to-r from-teal-400 via-sky-500 to-indigo-500 h-full"
                initial={false}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>

            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 sm:px-6 pt-4 pb-3 border-b border-[#24242d]">
              <div className="flex items-center gap-2.5">
                <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-teal-500/15 text-teal-400 border border-teal-500/30">
                  <Info className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-xs font-semibold text-gray-300 leading-tight">
                    {title}
                  </h2>
                  <span className="text-[11px] text-teal-400 font-medium tabular-nums">
                    {tr(language, `Passo ${currentStep + 1} de ${steps.length}`, `Step ${currentStep + 1} of ${steps.length}`)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleFinish}
                className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-[#25252f] transition cursor-pointer"
                title={tr(language, "Fechar / Pular Guia", "Close / Skip Guide")}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Animated Content Body */}
            <div className="p-5 sm:p-6 overflow-y-auto max-h-[60dvh]">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={currentStep}
                  custom={direction}
                  initial={{ opacity: 0, x: direction * 28 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -28 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="flex items-center gap-3.5 mb-4">
                    <motion.div
                      initial={{ scale: 0.8, rotate: -6 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 360, damping: 20 }}
                      className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-500/20 to-indigo-600/20 border border-teal-500/35 flex items-center justify-center text-teal-300 shrink-0 shadow-lg shadow-teal-500/10"
                    >
                      {step.icon}
                    </motion.div>
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold text-teal-300 block mb-0.5">
                        {step.badge}
                      </span>
                      <h3 className="text-base sm:text-lg font-bold text-white leading-tight">
                        {step.title}
                      </h3>
                    </div>
                  </div>

                  <p className="text-sm text-gray-300 leading-relaxed mb-4">
                    {step.description}
                  </p>

                  {step.tips && step.tips.length > 0 && (
                    <div className="space-y-2 bg-[#0f0f15] border border-[#262630] rounded-xl p-3.5">
                      <span className="text-[11px] font-semibold text-gray-400 block mb-1">
                        {tr(language, "O que pode fazer aqui:", "What you can do here:")}
                      </span>
                      {step.tips.map((tip, idx) => (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.08 + idx * 0.06, duration: 0.25 }}
                          className="flex items-start text-xs text-gray-300"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-teal-400 mr-2 shrink-0 mt-0.5" />
                          <span>{tip}</span>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Interactive Step Indicators */}
            <div className="px-5 sm:px-6 pb-3 flex items-center justify-center gap-1.5">
              {steps.map((s, idx) => {
                const active = idx === currentStep;
                const done = idx < currentStep;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => goToStep(idx)}
                    aria-label={`${idx + 1}. ${s.title}`}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      active
                        ? "w-7 bg-teal-400"
                        : done
                          ? "w-2 bg-teal-600/80 hover:bg-teal-400/80"
                          : "w-2 bg-[#2d2d39] hover:bg-slate-500"
                    }`}
                  />
                );
              })}
            </div>

            {/* Footer Controls */}
            <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 bg-[#121217] border-t border-[#24242d]">
              <button
                type="button"
                onClick={handleFinish}
                className="text-xs text-gray-400 hover:text-white transition px-2 py-1.5 rounded-lg hover:bg-[#202028] cursor-pointer"
              >
                {tr(language, "Fechar Guia", "Close Guide")}
              </button>

              <div className="flex items-center gap-2">
                {currentStep > 0 && (
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="flex items-center px-3 py-1.5 rounded-lg border border-[#2d2d39] text-gray-300 hover:text-white hover:bg-[#202028] text-xs font-medium transition cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 mr-1" />
                    {tr(language, "Anterior", "Previous")}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleNext}
                  className="flex items-center px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-lg shadow-teal-500/20 transition transform active:scale-95 cursor-pointer"
                >
                  <span>
                    {currentStep === steps.length - 1
                      ? tr(language, "Concluir", "Finish")
                      : tr(language, "Próximo", "Next")}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 ml-1" />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Pre-configured steps for Study Hub (Dashboard)
export const STUDY_HUB_TOUR_STEPS: TourStep[] = [
  {
    title: "Bem-vindo ao Hub de Estudo AllvaTronics Pro",
    badge: "Visão Geral",
    icon: <BookOpen className="w-6 h-6" />,
    description:
      "O seu centro de comando para engenharia eletrônica, prototipagem, bibliotecas de componentes e gerenciamento de projetos.",
    tips: [
      "Acesso centralizado aos seus esquemáticos e placas PCB.",
      "Troca rápida entre o Hub de Estudo e o Editor de Circuitos.",
      "Integração nativa com a Allva AI para tirar dúvidas e acelerar desenvolvimentos.",
    ],
  },
  {
    title: "Modos de Utilização: Iniciante vs Pro",
    badge: "Personalização",
    icon: <Zap className="w-6 h-6" />,
    description:
      "Escolha a interface que melhor se adapta à sua experiência. Alterne entre os modos a qualquer momento sem perder seus dados.",
    tips: [
      "Modo Iniciante: Menos distrações, foco no básico e tutoriais práticos com IA integrada.",
      "Modo Pro: Ferramentas completas de CAD eletrônico, roteamento avançado e controle fino de camadas.",
    ],
  },
  {
    title: "Biblioteca de Componentes & Guia de PCB",
    badge: "Referência Técnica",
    icon: <Cpu className="w-6 h-6" />,
    description:
      "Consulte detalhes técnicos, faixas de tensão, pinagens e funções de dezenas de componentes clássicos e modernos (Arduino, ESP32, Semicondutores, Passivos).",
    tips: [
      "Busca rápida e filtragem por categorias.",
      "Páginas de teoria prática sobre fabricação e traçado de PCBs.",
      "Calculadora de código de cores de resistores integrada.",
    ],
  },
  {
    title: "AllvaCreator 3D: Modelador de Peças e Gabinetes",
    badge: "Modelagem 3D",
    icon: <Box className="w-6 h-6" />,
    description:
      "Crie caixas personalizadas, chassis de robôs e peças 3D para seus circuitos eletrônicos diretamente no navegador.",
    tips: [
      "Primitivas geométricas completas e materiais hiper-realistas.",
      "Construção assistida por IA para criar modelos complexos instantaneamente.",
      "Exportação em formato OBJ pronto para impressão 3D.",
    ],
  },
  {
    title: "Abrir o Editor Principal",
    badge: "Área de Trabalho",
    icon: <Layers className="w-6 h-6" />,
    description:
      "Quando estiver pronto, clique em 'Abrir Editor' para desenhar seus esquemáticos, rotear PCBs em camadas e inspecionar a placa final em 3D realista!",
    tips: [
      "Esquemático 2D intuitivo com auto-roteamento de fios.",
      "PCB 2D com planos de cobre, vias e pads padronizados.",
      "Visualizador 3D com renderização de solda, componentes e textura real de fibra FR4.",
    ],
  },
];

export const STUDY_HUB_TOUR_STEPS_EN: TourStep[] = [
  {
    title: "Welcome to the AllvaTronics Pro Study Hub",
    badge: "Overview",
    icon: <BookOpen className="w-6 h-6" />,
    description:
      "Your command center for electronics engineering, prototyping, component libraries, and project management.",
    tips: [
      "Centralized access to your schematics and PCB layouts.",
      "Instant switching between the Study Hub and the Circuit Editor.",
      "Native Allva AI integration to answer questions and speed up builds.",
    ],
  },
  {
    title: "Workspace Modes: Beginner vs Pro",
    badge: "Customization",
    icon: <Zap className="w-6 h-6" />,
    description:
      "Pick the workspace complexity that matches your experience. Switch modes anytime without losing work.",
    tips: [
      "Beginner Mode: Cleaner interface, essential components, and guided AI learning examples.",
      "Pro Mode: Full ECAD toolset, A* dual-layer routing, and precision layer controls.",
    ],
  },
  {
    title: "Component Library & PCB Reference",
    badge: "Technical Guide",
    icon: <Cpu className="w-6 h-6" />,
    description:
      "Browse electrical specs, voltage ratings, pinouts, and real-world photos of dozens of components (Arduino, ESP32, semiconductors, passives).",
    tips: [
      "Instant keyword search and category filtering.",
      "Practical PCB layer and substrate reference guides.",
      "Built-in interactive 4-band resistor color calculator.",
    ],
  },
  {
    title: "AllvaCreator 3D: Enclosures & Mockup Modeler",
    badge: "3D Modeling",
    icon: <Box className="w-6 h-6" />,
    description:
      "Design custom enclosures, robot chassis, and 3D hardware mockups wired directly to your electronic circuits in the browser.",
    tips: [
      "Complete geometric primitives and physically realistic PBR materials.",
      "AI-assisted 3D construction from text prompts or photos.",
      "OBJ export ready for 3D printing and CAD workflows.",
    ],
  },
  {
    title: "Launch the Circuit & PCB Editor",
    badge: "Workspace",
    icon: <Layers className="w-6 h-6" />,
    description:
      "When ready, click 'Open Editor' to draw schematics, route dual-layer PCBs, simulate live circuits, and inspect in realistic 3D.",
    tips: [
      "Intuitive 2D schematic canvas with orthogonal wire routing.",
      "2D PCB editor with Top (red) & Bottom (blue) copper traces, pads, and vias.",
      "Real-time 3D PCB viewer with FR-4 solder mask and component bodies.",
    ],
  },
];

// Pre-configured steps for AllvaCreator 3D
export const ALLVACREATOR_TOUR_STEPS: TourStep[] = [
  {
    title: "Bem-vindo ao AllvaCreator 3D",
    badge: "Estúdio 3D",
    icon: <Box className="w-6 h-6" />,
    description:
      "O ambiente tridimensional da AllvaTronics para desenhar invólucros, suportes mecânicos, chassis de drones e peças personalizadas para sua eletrônica.",
    tips: [
      "Renderização 3D em tempo real com sombras e reflexos físicos.",
      "Criação modular combinando geometrias e formas primitivas.",
      "Suporte a exportação para impressão 3D (OBJ/STL).",
    ],
  },
  {
    title: "Catálogo de Formas & Geometrias",
    badge: "Paleta de Peças",
    icon: <Layers className="w-6 h-6" />,
    description:
      "No painel lateral, você encontra cubos, cilindros, esferas, cones, prismas, cápsulas, linhas curvas e formas personalizadas.",
    tips: [
      "Clique em uma forma para adicioná-la imediatamente ao centro do cenário 3D.",
      "Combine múltiplos sólidos para construir objetos detalhados e acabamentos profissionais.",
    ],
  },
  {
    title: "Controles de Câmera e Órbita 3D",
    badge: "Navegação",
    icon: <Compass className="w-6 h-6" />,
    description:
      "Manipule a visão 3D facilmente através do mouse ou touch para inspecionar seu modelo sob qualquer ângulo.",
    tips: [
      "Botão Esquerdo do Mouse: Gira a câmera em órbita 360°.",
      "Botão Direito do Mouse: Move o ponto de foco (Pan horizontal/vertical).",
      "Roda de Rolagem (Scroll): Aproxima e afasta a visão (Zoom in / Zoom out).",
    ],
  },
  {
    title: "Gizmo de Transformação: Posição, Rotação e Escala",
    badge: "Manipulação",
    icon: <Move className="w-6 h-6" />,
    description:
      "Selecione qualquer peça na cena para exibir os manipuladores visuais coloridos (vermelho: X, verde: Y, azul: Z).",
    tips: [
      "Ferramenta Mover: Translada a peça no espaço tridimensional.",
      "Ferramenta Rotacionar: Gira a peça em torno dos eixos principais.",
      "Ferramenta Escala: Ajusta a largura, altura e profundidade milimetricamente.",
    ],
  },
  {
    title: "Allva AI 3D: Construção Automática Inteligente",
    badge: "Inteligência Artificial",
    icon: <Info className="w-6 h-6" />,
    description:
      "Abra o chat da Allva AI no canto superior e descreva o que você deseja construir (ex: 'Crie um gabinete para Arduino com furos de ventilação' ou 'Construa um chassi de drone com 4 suportes de motor').",
    tips: [
      "A IA projeta e posiciona dezenas de formas geométricas perfeitamente alinhadas.",
      "Aplica cores realistas, metalicidade e rugosidade de acabamento industrial.",
    ],
  },
  {
    title: "Exportar, Salvar e Usar no Circuito",
    badge: "Finalização",
    icon: <Upload className="w-6 h-6" />,
    description:
      "Salve seu modelo 3D na nuvem, exporte o arquivo OBJ para fabricação ou integre como componente customizado nos seus projetos de circuito!",
    tips: [
      "O botão 'Exportar OBJ' gera o arquivo tridimensional universal.",
      "O botão 'Salvar na Nuvem' preserva seu trabalho associado à sua conta.",
    ],
  },
];

export const ALLVACREATOR_TOUR_STEPS_EN: TourStep[] = [
  {
    title: "Welcome to AllvaCreator 3D",
    badge: "3D Studio",
    icon: <Box className="w-6 h-6" />,
    description:
      "AllvaTronics's 3D studio for designing enclosures, mechanical brackets, robot chassis, and electronics prototypes.",
    tips: [
      "Real-time 3D rendering with soft shadows and physical reflections.",
      "Modular construction combining straight and curved primitives.",
      "3D printing friendly OBJ export.",
    ],
  },
  {
    title: "Shapes & Geometry Catalog",
    badge: "Parts Palette",
    icon: <Layers className="w-6 h-6" />,
    description:
      "Browse boxes, cylinders, spheres, cones, capsules, curved lines, and PCB hardware in the left catalog.",
    tips: [
      "Click any shape to insert it into the 3D workspace.",
      "Combine multiple parts to craft detailed industrial prototypes.",
    ],
  },
  {
    title: "3D Camera & Orbit Controls",
    badge: "Navigation",
    icon: <Compass className="w-6 h-6" />,
    description:
      "Orbit, pan, and zoom smoothly via mouse or touch to inspect your assembly from every angle.",
    tips: [
      "Left Drag: Orbit camera 360° around the model.",
      "Right Drag: Pan the focal target horizontally or vertically.",
      "Scroll / Pinch: Zoom in and out.",
    ],
  },
  {
    title: "Transform Gizmo: Move, Rotate & Scale",
    badge: "Editing",
    icon: <Move className="w-6 h-6" />,
    description:
      "Select any part in the scene to display color-coded axes (Red: X, Green: Y, Blue: Z).",
    tips: [
      "Move Tool: Reposition parts in 3D space.",
      "Rotate Tool: Pivot parts accurately around each axis.",
      "Scale Tool: Adjust width, height, and depth.",
    ],
  },
  {
    title: "Allva AI 3D: Smart Automated Modeling",
    badge: "Artificial Intelligence",
    icon: <Info className="w-6 h-6" />,
    description:
      "Open the Allva AI assistant in the top bar and describe what to build (e.g. 'Build a sports car' or 'Create an Arduino enclosure with ventilation slots').",
    tips: [
      "Generates aligned front/rear assemblies and grounded chassis geometry.",
      "Applies realistic metallic, matte, or glass finishes.",
    ],
  },
  {
    title: "Wire, Save & Export",
    badge: "Completion",
    icon: <Upload className="w-6 h-6" />,
    description:
      "Wire pins manually with color-coded wires (Red for +, Black for -), save to the cloud, or export OBJ for fabrication.",
    tips: [
      "Export OBJ generates a universal 3D mesh file.",
      "Save to Cloud stores your 3D scene securely in your account.",
    ],
  },
];
