import React, { useState, useRef, useEffect } from 'react';
import { Bot, Send, X, Sparkles, Copy, Check, MessageSquarePlus, Trash2, Paperclip, Camera, Loader2, ChevronDown } from 'lucide-react';
import { useEditor } from '../store';
import Markdown from 'react-markdown';
import { CircuitPhotoConverterModal } from './CircuitPhotoConverterModal';
import { formatChatDateTime } from '../lib/dateFormat';

const CodeBlock = ({ inline, className, children, ...props }: any) => {
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || '');
  const isBlock = match || String(children).includes('\n');
  const codeString = String(children).replace(/\n$/, '');

  const handleCopy = () => {
    try {
      navigator.clipboard?.writeText(codeString)?.catch(() => {});
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isBlock) {
    return (
      <div className="relative my-3 bg-white/5 border border-white/10 rounded-lg overflow-hidden shadow-sm">
        <div className="flex justify-between items-center px-3 py-1.5 bg-black/40 border-b border-white/10">
          <span className="text-[10px] text-gray-400 font-mono uppercase tracking-wider">{match ? match[1] : 'Code'}</span>
          <button
            onClick={handleCopy}
            className="flex items-center space-x-1.5 text-gray-400 hover:text-white transition-colors p-1 rounded hover:bg-white/10"
            title="Copiar código"
          >
            {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
            <span className="text-[10px] font-medium">{copied ? 'Copiado!' : 'Copiar'}</span>
          </button>
        </div>
        <div className="p-3 overflow-x-auto text-xs font-mono text-gray-200">
          <code className={className} {...props}>{children}</code>
        </div>
      </div>
    );
  }

  return <code className="bg-black/30 px-1.5 py-0.5 rounded text-teal-300 font-mono text-xs border border-white/5" {...props}>{children}</code>;
};

export function AIAssistantChat({ onClose, inline, onAddParts }: { onClose: () => void, inline?: boolean, onAddParts?: (parts: any[], replace?: boolean, projectName?: string, isPartial?: boolean) => void }) {
  const {
    setMode,
    setIs3DView,
    setIsCodePanelOpen,
    userMode,
    activeTutorialId,
    chatMessages,
    setChatMessages,
    creatorChatMessages,
    setCreatorChatMessages,
    aiWorking,
    registerCreatorPartsHandler,
    clearChatHistory,
    sendChatMessage,
    convertPhotoFromChat,
    language,
  } = useEditor();

  const ctx = onAddParts ? 'creator' : 'electronics';
  const messages = ctx === 'creator' ? creatorChatMessages : chatMessages;
  const setMessages = ctx === 'creator' ? setCreatorChatMessages : setChatMessages;
  const isWorking = aiWorking[ctx];
  const lastMsg = messages[messages.length - 1];
  const isStreamingReply = isWorking && lastMsg?.sender === 'ai' && Boolean(lastMsg.text && lastMsg.text !== '...');

  const [showPhotoConverter, setShowPhotoConverter] = useState(false);
  const [converterInitialImage, setConverterInitialImage] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const getInitialMessage = () => {
    const isEn = language === 'en';
    if (activeTutorialId === 'blink') {
      return isEn
        ? 'Hello! Welcome to the Blink LED tutorial! Let us wire the LED to the Arduino and program it step by step.\n1. Add a resistor in series with the LED.\n2. Connect the resistor to Arduino pin 13.\n3. Connect the LED cathode to Arduino GND.\nSay "next" when ready, or ask any question.'
        : 'Olá! Bem-vindo ao exemplo Pisca LED! Vamos ligar o LED ao Arduino e programá-lo passo-a-passo.\n1. Adicione um resistor em série com o LED.\n2. Ligue o resistor ao pino 13 do Arduino.\n3. Ligue o GND do LED ao GND do Arduino.\nDiga "próximo" quando quiser avançar, ou pergunte se tiver dúvidas.';
    } else if (activeTutorialId === 'motor') {
      return isEn
        ? 'Hello! DC Motor Control example loaded. The motor needs higher power, so we included a 9V battery.\nWire the battery to the motor and place the Switch in series to turn it on and off. Say "help" for next steps.'
        : 'Olá! Exemplo de Controle de Motor DC carregado. O motor precisa de mais energia, por isso temos uma bateria de 9V.\nLigue a bateria ao motor e intercale o botão (Switch) para poder ligar e desligar. Diga "ajuda" para ver mais passos.';
    } else if (activeTutorialId === 'simple') {
      return isEn
        ? 'Hello! Simple LED and battery circuit. Connect the battery positive (+) terminal to the resistor, and the resistor to the LED anode (long leg). Any questions? Just ask!'
        : 'Olá! Circuito simples com LED e bateria. Tente ligar o pólo positivo (+) da bateria ao resistor, e do resistor ao ânodo (pino longo) do LED. Dúvidas? Pergunte-me!';
    }
    if (onAddParts) {
      return isEn
        ? 'Hello! I am **Allva AI** in **AllvaCreator**. Describe the 3D product or part you want to model (e.g., *"Create a sports car"*, *"Design a 4K camera drone"*, *"Smart AR glasses"*) and I will build the detailed assembly in your workspace.'
        : 'Olá! Sou a **Allva AI** no **AllvaCreator**. Descreva o produto ou peça 3D que deseja modelar (ex: *"Cria um super carro"*, *"Projeta um drone com câmera 4K"*, *"Óculos inteligentes AR"*) e eu gero a montagem detalhada na área de trabalho.';
    }
    return isEn
      ? 'Hello! I am your Electronics AI Assistant. Send your questions or attach a circuit photo and I will draw the schematic and PCB in 2D and 3D right on your canvas!'
      : 'Olá! Sou a sua Assistente IA de Eletrónica. Envie mensagens com suas dúvidas ou anexe uma foto de circuito para eu desenhar o esquemático e PCB em 2D e 3D diretamente na sua tela!';
  };

  useEffect(() => {
    if (onAddParts) {
      registerCreatorPartsHandler(onAddParts);
    }
  }, [onAddParts, registerCreatorPartsHandler]);

  useEffect(() => {
    if (messages.length === 0) {
      setMessages([{ id: Date.now().toString(), sender: 'ai', text: getInitialMessage(), createdAt: new Date().toISOString() }]);
    }
  }, [ctx, messages.length, language]);

  const prevTutorialIdRef = useRef<string | null>(activeTutorialId);
  useEffect(() => {
    if (activeTutorialId && activeTutorialId !== prevTutorialIdRef.current && ctx === 'electronics') {
      setMessages([{ id: Date.now().toString(), sender: 'ai', text: getInitialMessage(), createdAt: new Date().toISOString() }]);
    }
    prevTutorialIdRef.current = activeTutorialId;
  }, [activeTutorialId, ctx]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isWorking]);

  const handleNewChat = () => {
    clearChatHistory(ctx, getInitialMessage());
  };

  const handleConvertPhotoToCircuit = async (imgData: string, promptText?: string) => {
    setAttachedImage(null);
    setInputValue('');
    await convertPhotoFromChat({ imageBase64: imgData, promptText });
  };

  const handleSend = async () => {
    if ((!inputValue.trim() && !attachedImage) || isWorking) return;

    const text = inputValue.trim();
    const img = attachedImage || undefined;
    setInputValue('');
    setAttachedImage(null);

    await sendChatMessage({
      context: ctx,
      text,
      imageBase64: img,
    });
  };

  return (
    <div className={`flex flex-col min-h-0 overflow-hidden ${inline ? "h-full w-full" : "h-[40vh] md:h-full bg-[#16161a] border-t md:border-t-0 md:border-r border-[#2d2d33] w-full md:w-80 shrink-0 shadow-2xl relative z-40 rounded-t-xl md:rounded-none"}`}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#2d2d33] bg-[#121215] rounded-t-xl md:rounded-none gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="w-4 h-4 text-teal-400 shrink-0" />
          <h3 className="text-sm font-bold tracking-wide text-teal-400 truncate">
            {onAddParts ? "Allva AI" : (language === 'en' ? "AI Assistant" : "Assistente IA")}
          </h3>
          {isWorking && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-300 shrink-0">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>
                {ctx === 'electronics'
                  ? (language === 'en' ? "Responding" : "Respondendo")
                  : (language === 'en' ? "Streaming" : "Gerando")}
              </span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!onAddParts && (
            <button
              onClick={() => {
                setConverterInitialImage(attachedImage);
                setShowPhotoConverter(true);
              }}
              className="flex items-center gap-1 px-2 py-1 rounded bg-teal-500/10 text-teal-300 hover:bg-teal-500/20 text-[11px] font-semibold border border-teal-500/30 transition shadow-sm"
              title="Converter Foto de Circuito em Esquemático e PCB (2D/3D)"
            >
              <Camera className="w-3.5 h-3.5 text-teal-400" />
              <span className="hidden sm:inline">Foto ➔ Circuito</span>
            </button>
          )}
          <button onClick={handleNewChat} className="text-gray-400 hover:text-teal-400 transition p-1 rounded hover:bg-[#2d2d33]" title="Novo Chat">
            <MessageSquarePlus className="w-4 h-4" />
          </button>
          <button onClick={handleNewChat} className="text-gray-400 hover:text-red-400 transition p-1 rounded hover:bg-[#2d2d33]" title="Limpar Histórico">
            <Trash2 className="w-4 h-4" />
          </button>
          {!inline && (
            <button onClick={onClose} className="text-gray-400 hover:text-white transition p-1 rounded hover:bg-[#2d2d33]" title="Fechar">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-[#0f0f13]">
        {messages.map(msg => (
          <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-lg p-3 text-sm leading-relaxed ${msg.sender === 'user' ? 'bg-teal-600 text-white rounded-tr-none' : 'bg-[#2d2d33] text-gray-200 rounded-tl-none border border-[#3d3d45]'}`}>
              {msg.sender === 'ai' && (
                <div className="flex items-center mb-1 text-teal-400 text-[10px] font-bold uppercase tracking-wider">
                  <Bot className="w-3 h-3 mr-1" />
                  {onAddParts ? "Allva AI" : (language === 'en' ? "AI Assistant" : "Assistente IA")}
                </div>
              )}
              {msg.imageBase64 && (
                <div className="mb-2 max-w-[200px] rounded overflow-hidden border border-black/20">
                  <img src={msg.imageBase64} alt="Attached" className="w-full h-auto" />
                </div>
              )}
              <div className="whitespace-pre-wrap break-words markdown-body text-[13px]">
                {msg.sender === 'user' ? (
                  msg.text
                ) : (
                  <Markdown
                    components={{
                      code: CodeBlock,
                      p: ({ node, ...props }) => <p className="mb-2 last:mb-0" {...props} />,
                      strong: ({ node, ...props }) => <strong className="font-bold text-teal-300" {...props} />,
                      ul: ({ node, ...props }) => <ul className="list-disc pl-4 mb-2 space-y-1" {...props} />,
                      ol: ({ node, ...props }) => <ol className="list-decimal pl-4 mb-2 space-y-1" {...props} />,
                      li: ({ node, ...props }) => <li {...props} />,
                    }}
                  >
                    {msg.text}
                  </Markdown>
                )}
              </div>
              {msg.sender === "ai" && msg.text.includes("Circuito Reconhecido e Desenhado") && (
                <div className="mt-3 pt-2.5 border-t border-[#3d3d45] flex flex-wrap gap-1.5">
                  <button
                    onClick={() => {
                      setMode("schematic");
                      setIs3DView(false);
                      if (setIsCodePanelOpen) setIsCodePanelOpen(false);
                    }}
                    className="px-2.5 py-1 bg-blue-600/40 hover:bg-blue-600 text-blue-200 hover:text-white rounded text-[11px] font-semibold border border-blue-500/40 transition flex items-center gap-1 shadow-sm"
                    title="Ver Esquemático 2D"
                  >
                    <span>👁️ Esquemático 2D</span>
                  </button>
                  <button
                    onClick={() => {
                      setMode("pcb");
                      setIs3DView(false);
                      if (setIsCodePanelOpen) setIsCodePanelOpen(false);
                    }}
                    className="px-2.5 py-1 bg-emerald-600/40 hover:bg-emerald-600 text-emerald-200 hover:text-white rounded text-[11px] font-semibold border border-emerald-500/40 transition flex items-center gap-1 shadow-sm"
                    title="Ver Placa PCB 2D"
                  >
                    <span>🟩 Placa PCB 2D</span>
                  </button>
                  <button
                    onClick={() => {
                      setIs3DView(true);
                      if (setIsCodePanelOpen) setIsCodePanelOpen(false);
                    }}
                    className="px-2.5 py-1 bg-purple-600/40 hover:bg-purple-600 text-purple-200 hover:text-white rounded text-[11px] font-semibold border border-purple-500/40 transition flex items-center gap-1 shadow-sm"
                    title="Ver Placa PCB em 3D"
                  >
                    <span>🧊 Vista 3D Realista</span>
                  </button>
                </div>
              )}
              {(() => {
                const stamp = formatChatDateTime(
                  msg.createdAt || (/^\d{13}$/.test(msg.id) ? Number(msg.id) : null)
                );
                if (!stamp) return null;
                return (
                  <div
                    className={`mt-1.5 text-[9px] font-mono tabular-nums ${
                      msg.sender === 'user' ? 'text-teal-100/80 text-right' : 'text-gray-500 text-right'
                    }`}
                  >
                    {stamp}
                  </div>
                );
              })()}
            </div>
          </div>
        ))}
        {isWorking && !isStreamingReply && (
          <div className="flex justify-start">
            <div className="bg-[#2d2d33] text-teal-300 rounded-lg px-3.5 py-2 rounded-tl-none border border-teal-500/30 flex items-center gap-2 shadow-sm">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-400" />
              <span className="text-xs font-medium">
                {ctx === 'electronics'
                  ? (language === 'en' ? 'Responding...' : 'Respondendo...')
                  : (language === 'en' ? 'Modeling...' : 'Modelando...')}
              </span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 bg-[#121215] border-t border-[#2d2d33]">
        {onAddParts && (
          <div className="mb-2">
            <button
              type="button"
              onClick={() => setShowSuggestions((prev) => !prev)}
              className="w-full flex items-center justify-between px-1.5 py-1 rounded-md hover:bg-[#1e1e26] transition-colors group cursor-pointer"
              aria-expanded={showSuggestions}
              title={
                showSuggestions
                  ? (language === 'en' ? 'Hide project suggestions' : 'Ocultar sugestões de projectos')
                  : (language === 'en' ? 'Show project suggestions' : 'Mostrar sugestões de projectos')
              }
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-400 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-teal-400" />
                {language === 'en' ? 'Suggestions & Quick Parts' : 'Sugestões & Peças Prontas'}
              </span>
              <span className="flex items-center gap-1 text-[9px] text-gray-400 group-hover:text-teal-300 transition-colors">
                <span>{showSuggestions ? (language === 'en' ? 'Hide' : 'Ocultar') : (language === 'en' ? 'Show' : 'Mostrar')}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-teal-400 transition-transform duration-300 ease-out ${
                    showSuggestions ? 'rotate-0' : '-rotate-90'
                  }`}
                />
              </span>
            </button>
            <div
              className={`grid transition-all duration-300 ease-out ${
                showSuggestions ? 'grid-rows-[1fr] opacity-100 mt-1.5' : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'
              }`}
            >
              <div className="overflow-hidden">
                <div className="space-y-1.5 md:max-h-40 md:overflow-y-auto md:custom-scrollbar md:pr-1">
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-1 md:flex-wrap md:overflow-x-visible md:pb-0">
              {[
                {
                  label: language === 'en' ? '🏎️ Car Chassis' : '🏎️ Chassi de Carro',
                  part: {
                    id: `kit_car_body_${Date.now()}`,
                    name: language === 'en' ? 'Sports Car Chassis Kit' : 'Chassi Aerodinâmico (Carro)',
                    category: 'Veículo',
                    color: 'text-rose-400',
                    hexColor: '#dc2626',
                    metalness: 0.72,
                    roughness: 0.22,
                    clearcoat: 0.9,
                    shapeType: 'custom',
                    cost: 12000,
                    pins: [],
                    defaultLogic: '// Car chassis',
                    transform: { position: [0, 3.5, 0], scale: [1, 1, 1] },
                    subShapes: [
                      { type: 'subd_box', args: [18, 3.2, 42], position: [0, 0, 0], color: '#dc2626', metalness: 0.72, roughness: 0.22, bevelRadius: 0.25 },
                      { type: 'curved_glass', args: [13.5, 3.2, 16], position: [0, 2.8, -1], color: '#0f172a', metalness: 0.2, roughness: 0.08, opacity: 0.45, archHeight: 0.35 },
                      { type: 'box', args: [19, 0.5, 4.2], position: [0, 2.8, -19.5], color: '#111827', metalness: 0.5, roughness: 0.3 },
                      { type: 'cylinder', args: [3.4, 3.4, 2.6, 20], position: [-9.2, -1.6, 12.5], rotation: [0, 0, Math.PI / 2], color: '#18181b', roughness: 0.88 },
                      { type: 'cylinder', args: [3.4, 3.4, 2.6, 20], position: [9.2, -1.6, 12.5], rotation: [0, 0, Math.PI / 2], color: '#18181b', roughness: 0.88 },
                      { type: 'cylinder', args: [3.4, 3.4, 2.6, 20], position: [-9.2, -1.6, -12.5], rotation: [0, 0, Math.PI / 2], color: '#18181b', roughness: 0.88 },
                      { type: 'cylinder', args: [3.4, 3.4, 2.6, 20], position: [9.2, -1.6, -12.5], rotation: [0, 0, Math.PI / 2], color: '#18181b', roughness: 0.88 },
                    ],
                  },
                },
                {
                  label: language === 'en' ? '🛸 Drone Rotor Arm' : '🛸 Braço & Hélice Drone',
                  part: {
                    id: `kit_drone_arm_${Date.now()}`,
                    name: language === 'en' ? 'Drone Brushless Arm' : 'Braço Brushless (Drone)',
                    category: 'Aero',
                    color: 'text-cyan-400',
                    hexColor: '#1e293b',
                    metalness: 0.6,
                    roughness: 0.35,
                    shapeType: 'custom',
                    cost: 4500,
                    pins: ['PWM', 'VCC', 'GND'],
                    defaultLogic: '// ESC PWM output',
                    transform: { position: [0, 4, 0], scale: [1, 1, 1] },
                    subShapes: [
                      { type: 'cylinder', args: [0.85, 0.95, 16, 14], position: [0, 0, 0], rotation: [0, 0, Math.PI / 2], color: '#1e293b', metalness: 0.45, roughness: 0.42 },
                      { type: 'cylinder', args: [2.2, 2.4, 2.8, 18], position: [8.5, 1.0, 0], color: '#0f172a', metalness: 0.78, roughness: 0.25 },
                      { type: 'cylinder', args: [1.8, 1.8, 0.6, 16], position: [8.5, 2.6, 0], color: '#f97316', metalness: 0.6, roughness: 0.3 },
                      { type: 'box', args: [13, 0.25, 1.5], position: [8.5, 2.9, 0], color: '#334155', metalness: 0.3, roughness: 0.4 },
                    ],
                  },
                },
                {
                  label: language === 'en' ? '🛞 Wheel + Brake' : '🛞 Roda + Pinça Freio',
                  part: {
                    id: `kit_wheel_${Date.now()}`,
                    name: language === 'en' ? 'Sport Wheel Assembly' : 'Roda Esportiva com Freio',
                    category: 'Mecânica',
                    color: 'text-gray-300',
                    hexColor: '#18181b',
                    metalness: 0.25,
                    roughness: 0.85,
                    shapeType: 'custom',
                    cost: 2800,
                    pins: [],
                    defaultLogic: '// Rotating wheel',
                    transform: { position: [0, 4, 0], scale: [1, 1, 1] },
                    subShapes: [
                      { type: 'cylinder', args: [4.2, 4.2, 2.8, 24], position: [0, 0, 0], rotation: [0, 0, Math.PI / 2], color: '#18181b', roughness: 0.9 },
                      { type: 'cylinder', args: [2.7, 2.7, 2.95, 20], position: [0, 0, 0], rotation: [0, 0, Math.PI / 2], color: '#cbd5e1', metalness: 0.92, roughness: 0.2 },
                      { type: 'cylinder', args: [1.8, 1.8, 1.2, 16], position: [0.2, 0, 0], rotation: [0, 0, Math.PI / 2], color: '#64748b', metalness: 0.85, roughness: 0.3 },
                      { type: 'box', args: [1.0, 2.0, 1.4], position: [0.4, 1.5, 0], color: '#ef4444', metalness: 0.5, roughness: 0.28 },
                    ],
                  },
                },
                {
                  label: language === 'en' ? '🛡️ Curved Fender' : '🛡️ Carenagem Curva',
                  part: {
                    id: `kit_fender_${Date.now()}`,
                    name: language === 'en' ? 'Curved Aero Panel' : 'Carenagem Curva Aerodinâmica',
                    category: 'Estrutura',
                    color: 'text-teal-300',
                    hexColor: '#0f766e',
                    metalness: 0.55,
                    roughness: 0.28,
                    shapeType: 'curved_panel',
                    archHeight: 0.38,
                    wrapDepth: 0.16,
                    cost: 1800,
                    pins: [],
                    defaultLogic: '// Aero fairing',
                    transform: { position: [0, 3.5, 0], scale: [12, 2.6, 8] },
                  },
                },
                {
                  label: language === 'en' ? '🦾 Robot Joint' : '🦾 Junta Robótica',
                  part: {
                    id: `kit_joint_${Date.now()}`,
                    name: language === 'en' ? 'Articulated Servo Joint' : 'Junta Servo Articulada',
                    category: 'Robótica',
                    color: 'text-amber-300',
                    hexColor: '#334155',
                    metalness: 0.78,
                    roughness: 0.26,
                    shapeType: 'custom',
                    cost: 3900,
                    pins: ['PWM', 'VCC', 'GND'],
                    defaultLogic: '// Servo joint',
                    transform: { position: [0, 4, 0], scale: [1, 1, 1] },
                    subShapes: [
                      { type: 'cylinder', args: [3.2, 3.2, 4.4, 22], position: [0, 0, 0], rotation: [Math.PI / 2, 0, 0], color: '#1e293b', metalness: 0.72, roughness: 0.3 },
                      { type: 'cylinder', args: [2.2, 2.2, 5.2, 18], position: [0, 0, 0], rotation: [Math.PI / 2, 0, 0], color: '#f59e0b', metalness: 0.88, roughness: 0.22 },
                      { type: 'rounded_box', args: [3.2, 10, 1.4], position: [0, 5.5, 0], color: '#64748b', metalness: 0.82, roughness: 0.25 },
                    ],
                  },
                },
                {
                  label: language === 'en' ? '🔋 LiPo Pack' : '🔋 Bateria LiPo',
                  part: {
                    id: `kit_lipo_${Date.now()}`,
                    name: language === 'en' ? '3S LiPo Battery Pack' : 'Bateria LiPo 3S 11.1V',
                    category: 'Energia',
                    color: 'text-sky-400',
                    hexColor: '#0284c7',
                    metalness: 0.35,
                    roughness: 0.42,
                    shapeType: 'rounded_box',
                    cost: 5200,
                    pins: ['VCC+', 'GND-'],
                    defaultLogic: '// 11.1V power source',
                    transform: { position: [0, 2.2, 0], scale: [11, 3.2, 5.2] },
                  },
                },
              ].map((kit, idx) => (
                <button
                  key={`kit_${idx}`}
                  type="button"
                  onClick={() =>
                    onAddParts?.(
                      [{ ...kit.part, id: `${kit.part.id}_${Math.random().toString(36).slice(2, 6)}` }],
                      false,
                      kit.part.name,
                      true
                    )
                  }
                  className="whitespace-nowrap px-2.5 py-1.5 text-[10px] font-semibold bg-teal-500/10 hover:bg-teal-500/25 text-teal-200 border border-teal-500/35 rounded-lg transition-all shrink-0 active:scale-95 cursor-pointer"
                  title={language === 'en' ? 'Insert directly into 3D scene' : 'Inserir diretamente na cena 3D'}
                >
                  + {kit.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide py-0.5 md:flex-wrap md:overflow-x-visible md:pb-1">
              {[
                { label: "🏎️ Supercarro Completo", prompt: "Cria um super carro esportivo completo misturando peças curvas, finas e grossas: carenagens arredondadas, faróis bi-LED, para-brisa curvo translúcido, interior com bancos esportivos, rodas cromadas com pinças de freio, difusor fino e aerofólio." },
                { label: "🛸 Drone Tático 4K", prompt: "Projeta um drone quadricóptero tático completo com corpo aerodinâmico curvo, braços tubulares finos, gimbal estabilizado, câmera 4K, 4 motores brushless, hélices finas, trem de pouso e bateria LiPo grossa." },
                { label: "👓 Smart Glasses", prompt: "Projeta óculos inteligentes smart glasses completos com armação frontal fina de titânio, lentes curvas polarizadas, visor HUD holográfico, microcâmera e hastes ergonômicas com curvatura contínua." },
                { label: "🤖 Braço Robótico", prompt: "Projeta um braço robótico industrial articulado completo com base grossa giratória de aço, servomotores cilíndricos, braços treliçados e curvados, e garra dupla fina." },
                { label: "🚜 Rover Autónomo", prompt: "Projeta um rover robótico explorador 4x4 com chassi grosso Chanfrado, suspensão tubular curva, 4 rodas todo-terreno, mast de câmera LiDAR cilíndrica e painel solar fino no topo." },
                { label: "🎮 Console Gamer", prompt: "Projeta um console portátil gamer completo com corpo ergonómico curvo, tela OLED widescreen fina, analógicos, botões chanfrados e saídas de ar." },
                { label: "⌚ Smartwatch Luxo", prompt: "Projeta um smartwatch de luxo completo com caixa em aço escovado chanfrada, coroa cilíndrica lateral, tela AMOLED curva e bracelete segmentado." },
              ].map((sug, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setInputValue(sug.prompt)}
                  className="whitespace-nowrap px-2.5 py-1 text-[10px] font-medium bg-[#1e1e24] hover:bg-teal-500/20 text-gray-300 hover:text-teal-300 border border-[#33333d] hover:border-teal-500/40 rounded-md transition-all shrink-0 active:scale-95 cursor-pointer"
                >
                  {sug.label}
                </button>
              ))}
                </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col bg-[#0f0f13] border border-[#2d2d33] rounded-lg p-1 focus-within:border-teal-500 transition-colors">
          {attachedImage && (
            <div className="m-2 p-2 rounded-lg bg-[#16161a] border border-[#2d2d33] flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="relative w-12 h-12 rounded border border-[#3d3d45] overflow-hidden">
                    <img src={attachedImage} alt="attachment" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-300 font-medium block">Imagem de circuito anexada</span>
                    <span className="text-[9px] text-gray-500">Pronta para envio ou conversão</span>
                  </div>
                </div>
                <button
                  onClick={() => setAttachedImage(null)}
                  className="bg-black/60 hover:bg-black/90 rounded p-1 text-gray-400 hover:text-white transition"
                  title="Remover imagem"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {!onAddParts && (
                <button
                  type="button"
                  onClick={() => handleConvertPhotoToCircuit(attachedImage, inputValue.trim())}
                  className="w-full py-2 px-3 bg-gradient-to-r from-teal-600 via-emerald-600 to-blue-600 hover:from-teal-500 hover:to-blue-500 text-white rounded text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-teal-500/20 transition active:scale-98"
                >
                  <Bot className="w-4 h-4 text-teal-200" />
                  Desenhar Circuito na Tela (Esquemático & PCB 2D/3D)
                </button>
              )}
            </div>
          )}
          <div className="flex items-center w-full">
            <button
              type="button"
              className="p-1.5 text-gray-500 hover:text-teal-400 transition-colors rounded-md hover:bg-[#2d2d33]"
              title="Anexar imagem"
              onClick={() => {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = 'image/*';
                input.onchange = (e: any) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (ev) => {
                      setAttachedImage(ev.target?.result as string);
                    };
                    reader.readAsDataURL(file);
                  }
                };
                input.click();
              }}
            >
              <Paperclip className="w-4 h-4" />
            </button>
            {!onAddParts && (
              <button
                type="button"
                className="p-1.5 text-gray-500 hover:text-teal-400 transition-colors rounded-md hover:bg-[#2d2d33]"
                title={language === 'en' ? 'Capture circuit photo with camera or attach image' : 'Fotografar circuito com câmera do celular ou anexar foto'}
                onClick={() => {
                  const input = document.createElement("input");
                  input.type = "file";
                  input.accept = "image/*";
                  (input as any).capture = "environment";
                  input.onchange = (e: any) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = (ev) => {
                        setAttachedImage(ev.target?.result as string);
                      };
                      reader.readAsDataURL(file);
                    }
                  };
                  input.click();
                }}
              >
                <Camera className="w-4 h-4" />
              </button>
            )}
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder={
                onAddParts
                  ? language === 'en'
                    ? 'Request a 3D design (e.g. Sports car, Drone, Glasses)...'
                    : 'Peça um design 3D (ex: Carro esportivo, Drone, Óculos)...'
                  : language === 'en'
                    ? 'Ask about the circuit...'
                    : 'Pergunte sobre o circuito...'
              }
              className="flex-1 bg-transparent border-none text-sm text-white px-3 py-1.5 focus:outline-none placeholder-gray-500"
            />
            <button
              onClick={handleSend}
              disabled={(!inputValue.trim() && !attachedImage) || isWorking}
              className="p-1.5 text-teal-500 hover:text-teal-400 disabled:text-gray-600 disabled:hover:text-gray-600 transition-colors rounded-md hover:bg-[#2d2d33]"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
        {userMode === 'beginner' && (
          <p className="text-[9px] text-gray-500 text-center mt-2">
            {language === 'en'
              ? 'Tip: The AI can suggest wiring and code for your components.'
              : 'Dica: A IA pode sugerir ligações e código para os componentes.'}
          </p>
        )}
      </div>

      {/* Modal de Conversão Foto para Circuito */}
      <CircuitPhotoConverterModal
        isOpen={showPhotoConverter}
        onClose={() => setShowPhotoConverter(false)}
        initialImage={converterInitialImage}
        onLaunchEditor={() => {
          setShowPhotoConverter(false);
          setAttachedImage(null);
          setMode('schematic');
          setMessages((prev) => [
            ...prev,
            {
              id: Date.now().toString(),
              sender: 'ai',
              text: '⚡ **Circuito importado com sucesso a partir da foto!**\n\nO esquemático 2D e o layout da placa PCB (2D e 3D) estão agora carregados no seu projeto. Você pode alternar entre as abas **Esquemático**, **PCB** e **Vista 3D** no topo do editor para inspecionar, testar e editar o circuito.'
            }
          ]);
        }}
      />
    </div>
  );
}
