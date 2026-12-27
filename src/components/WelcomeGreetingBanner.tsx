import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Moon, Sparkles, Sun, Sunset, X } from 'lucide-react';
import { AppLanguage } from '../store';

const AUTO_CLOSE_MS = 8000;

const TAGLINES_PT = [
  'Explore o editor de circuitos, simule placas PCB e modele as suas caixas 3D no AllvaCreator.',
  'Descubra cursos práticos, projetos da comunidade no Feeds & Chat e componentes na loja AllvaTronics.',
  'Dê vida às suas ideias: desenhe o esquemático, exporte para 3D e conte com a Allva AI em cada passo.',
];

const TAGLINES_EN = [
  'Explore the circuit editor, simulate PCB boards, and model 3D enclosures inside AllvaCreator.',
  'Discover hands-on courses, community builds in Feeds & Chat, and components in the AllvaTronics store.',
  'Bring your ideas to life: design schematics, export to 3D, and rely on Allva AI at every step.',
];

function getTimeGreeting(isEn: boolean) {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return {
      text: isEn ? 'Good morning' : 'Bom dia',
      Icon: Sun,
      accent: 'from-amber-400 to-emerald-400',
      iconColor: 'text-amber-300',
      iconBg: 'bg-amber-500/15 border-amber-400/30',
    };
  }
  if (hour >= 12 && hour < 18) {
    return {
      text: isEn ? 'Good afternoon' : 'Boa tarde',
      Icon: Sunset,
      accent: 'from-emerald-400 to-teal-400',
      iconColor: 'text-emerald-300',
      iconBg: 'bg-emerald-500/15 border-emerald-400/30',
    };
  }
  return {
    text: isEn ? 'Good evening' : 'Boa noite',
    Icon: Moon,
    accent: 'from-teal-400 to-indigo-400',
    iconColor: 'text-indigo-300',
    iconBg: 'bg-indigo-500/15 border-indigo-400/30',
  };
}

export function WelcomeGreetingBanner({
  visible,
  userName,
  language,
  onClose,
}: {
  visible: boolean;
  userName: string;
  language: AppLanguage;
  onClose: () => void;
}) {
  const isEn = language === 'en';
  const [taglineIndex] = useState(() => Math.floor(Math.random() * TAGLINES_PT.length));

  const greeting = useMemo(() => getTimeGreeting(isEn), [isEn, visible]);
  const tagline = isEn ? TAGLINES_EN[taglineIndex] : TAGLINES_PT[taglineIndex];
  const GreetingIcon = greeting.Icon;

  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => onCloseRef.current(), AUTO_CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [visible]);

  const cleanName = (userName || '').trim() || (isEn ? 'Maker' : 'Maker');

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -42, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -32, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-1.5rem)] max-w-lg pointer-events-auto"
          role="status"
          aria-live="polite"
        >
          <div className="relative overflow-hidden rounded-2xl bg-[#12141c]/95 backdrop-blur-xl border border-emerald-500/35 shadow-[0_18px_50px_rgba(0,0,0,0.55)]">
            <div className="p-4 flex items-start gap-3.5">
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${greeting.iconBg}`}
              >
                <GreetingIcon className={`w-5 h-5 ${greeting.iconColor}`} />
              </div>

              <div className="flex-1 min-w-0 pr-5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm sm:text-base font-bold text-white leading-tight">
                    {greeting.text},{' '}
                    <span
                      className={`bg-gradient-to-r ${greeting.accent} bg-clip-text text-transparent`}
                    >
                      {cleanName}
                    </span>
                    !
                  </span>
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                </div>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">{tagline}</p>
                <div className="mt-2 flex items-center gap-2 text-[10px] font-medium text-emerald-300/90">
                  <span>
                    {isEn
                      ? 'Welcome to AllvaTronics · Create, simulate & learn'
                      : 'Bem-vindo à AllvaTronics · Crie, simule e aprenda'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label={isEn ? 'Close notification' : 'Fechar notificação'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 8-second auto-close progress bar */}
            <div className="h-1 w-full bg-white/5 overflow-hidden">
              <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: AUTO_CLOSE_MS / 1000, ease: 'linear' }}
                className={`h-full origin-left bg-gradient-to-r ${greeting.accent}`}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
