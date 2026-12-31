import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Box,
  Building2,
  Cpu,
  ExternalLink,
  Layers,
  LifeBuoy,
  Mail,
  PhoneCall,
  PlayCircle,
  Quote,
  ShoppingBag,
} from 'lucide-react';
import { AnimatedElectronicBackdrop } from './AnimatedElectronicBackdrop';
import { HERO_MAKER_KIT_PREVIEW } from '../data/storeCatalog';
import { AppLanguage } from '../store';

export type PortalTab =
  | 'welcome'
  | 'about'
  | 'store'
  | 'feeds_chat'
  | 'courses'
  | 'help_partners'
  | 'affiliate_sales'
  | 'admin';

const SEQUENTIAL_SLIDES = [
  {
    src: '/assets/aistudio/IMG_4943_77e8df4f.png',
    captionPt: 'Equipa AllvaTronics · Lubango, Huíla',
    captionEn: 'AllvaTronics Team · Lubango, Huíla',
    imgClassName: 'object-top',
  },
  {
    src: '/assets/aistudio/IMG_0585_f1af1c10.jpeg',
    captionPt: 'Stand AllvaTronics · Província da Huíla',
    captionEn: 'AllvaTronics Stand · Huíla Province',
  },
  {
    src: '/assets/aistudio/IMG_0581_338457b2.jpeg',
    captionPt: 'Protótipo de Semáforo Inteligente',
    captionEn: 'Smart Traffic Light Prototype',
    imgClassName: 'object-top',
  },
  {
    src: '/assets/aistudio/IMG_8760_ea799b06.png',
    captionPt: 'Comunidade & Visitantes AllvaTronics',
    captionEn: 'AllvaTronics Community & Visitors',
    imgClassName: 'object-center scale-[2.35]',
  },
  {
    src: '/assets/aistudio/IMG_2436_b3c666c2.jpeg',
    captionPt: 'Identidade Oficial · AllvaTronics',
    captionEn: 'Official Identity · AllvaTronics',
  },
  {
    src: '/assets/aistudio/IMG_8017_c360fe63.jpeg',
    captionPt: 'Identidade Oficial · AllvaTronics Angola',
    captionEn: 'Official Identity · AllvaTronics Angola',
  },
  {
    src: '/assets/aistudio/IMG_3700_3d4e0e37.jpeg',
    captionPt: 'Engenharia, PCB & Tech for Makers',
    captionEn: 'Engineering, PCB & Tech for Makers',
  },
  {
    src: HERO_MAKER_KIT_PREVIEW,
    captionPt: 'Componentes, Sensores & Bancada Maker',
    captionEn: 'Components, Sensors & Maker Bench',
  },
];

const INSPIRING_QUOTES = [
  {
    author: 'Leonardo da Vinci',
    themePt: 'Engenharia & Imaginação',
    themeEn: 'Engineering & Imagination',
    textPt:
      'Aprender é a única coisa de que a mente nunca se cansa, nunca tem medo e nunca se arrepende — a engenharia transforma a imaginação em mecanismo vivo.',
    textEn:
      'Learning is the only thing the mind never exhausts, never fears, and never regrets — engineering turns imagination into a living mechanism.',
  },
  {
    author: 'Albert Einstein',
    themePt: 'Imaginação & Descoberta',
    themeEn: 'Imagination & Discovery',
    textPt:
      'A imaginação é mais importante que o conhecimento. O conhecimento define tudo o que já sabemos; a imaginação aponta tudo o que ainda podemos construir.',
    textEn:
      'Imagination is more important than knowledge. Knowledge defines what we already know; imagination reveals everything we have yet to build.',
  },
  {
    author: 'Isaac Newton',
    themePt: 'Trabalho & Rigor Técnico',
    themeEn: 'Work & Technical Rigor',
    textPt:
      'Se consegui ver mais longe, foi por estar sobre ombros de gigantes — é o trabalho paciente que transforma a curiosidade em ciência aplicada.',
    textEn:
      'If I have seen further, it is by standing on the shoulders of giants — patient work turns curiosity into applied science.',
  },
];

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M13.5 22v-8.2h2.7l.4-3.2h-3.1V8.6c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.3H7.4v3.2h2.7V22h3.4z" />
    </svg>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M6.9 8.6a2.1 2.1 0 1 1 0-4.2 2.1 2.1 0 0 1 0 4.2zM5.1 10.3h3.6V19H5.1v-8.7zm5.8 0h3.4v1.2h.1c.5-.9 1.6-1.5 3.1-1.5 3.3 0 3.9 2.1 3.9 4.9V19h-3.6v-3.7c0-.9 0-2-1.3-2s-1.5 1-1.5 1.9V19h-3.6v-8.7z" />
    </svg>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12.04 2a9.9 9.9 0 0 0-8.49 14.99L2.5 21.9l5.06-1.03A9.9 9.9 0 1 0 12.04 2zm5.77 13.99c-.24.69-1.41 1.32-1.95 1.4-.5.07-1.13.1-1.83-.12-.42-.13-.96-.31-1.66-.61-2.92-1.26-4.82-4.21-4.96-4.4-.15-.2-1.19-1.58-1.19-3.02 0-1.44.75-2.15 1.02-2.44.27-.29.59-.36.79-.36h.57c.18 0 .43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.29.76 1.25 1.63 2.02 1.12 1 2.06 1.31 2.36 1.46.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.66-.15.27.1 1.71.81 2 .95.29.15.49.22.56.34.07.12.07.7-.17 1.39z" />
    </svg>
  );
}

export function StoreWelcomeTab({
  language,
  onNavigateTab,
  onOpenPrototyping,
}: {
  language: AppLanguage;
  onNavigateTab: (tab: PortalTab) => void;
  onOpenPrototyping: () => void;
}) {
  const isEn = language === 'en';
  const prefersReducedMotion = useReducedMotion();
  const [textPhase, setTextPhase] = useState<'intro' | 'brand'>(() =>
    prefersReducedMotion ? 'brand' : 'intro'
  );
  const [slideIndex, setSlideIndex] = useState(0);
  const [quoteIndex, setQuoteIndex] = useState(0);

  // Automatic continuous sequential hero headline loop
  useEffect(() => {
    if (prefersReducedMotion) {
      setTextPhase('brand');
      return;
    }
    const textTimer = window.setInterval(() => {
      setTextPhase((prev) => (prev === 'intro' ? 'brand' : 'intro'));
    }, 3200);
    return () => window.clearInterval(textTimer);
  }, [prefersReducedMotion]);

  // Automatic synchronized slide index driving translucent backdrop panels
  useEffect(() => {
    if (prefersReducedMotion) return;
    const imgTimer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % SEQUENTIAL_SLIDES.length);
    }, 3000);
    return () => window.clearInterval(imgTimer);
  }, [prefersReducedMotion]);

  // Automatic sequential inspiring quotes (Da Vinci, Einstein, Newton) every 10 seconds
  useEffect(() => {
    if (prefersReducedMotion) return;
    const qTimer = window.setInterval(() => {
      setQuoteIndex((prev) => (prev + 1) % INSPIRING_QUOTES.length);
    }, 10000);
    return () => window.clearInterval(qTimer);
  }, [prefersReducedMotion]);

  const currentQuote = INSPIRING_QUOTES[quoteIndex];

  const socialChannels = [
    {
      name: 'Facebook',
      href: 'https://www.facebook.com/profile.php?id=61578456242183',
      icon: FacebookIcon,
      className: 'bg-[#1877F2] hover:bg-[#166fe5] text-white border-[#1877F2]/60 shadow-sm shadow-[#1877F2]/25',
    },
    {
      name: 'Instagram',
      href: 'https://www.instagram.com/allvatronics',
      icon: InstagramIcon,
      className: 'bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] hover:opacity-90 text-white border-pink-500/40 shadow-sm shadow-pink-500/20',
    },
    {
      name: 'LinkedIn',
      href: 'https://www.linkedin.com/company/allvatronics',
      icon: LinkedInIcon,
      className: 'bg-[#0A66C2] hover:bg-[#0958a8] text-white border-[#0A66C2]/60 shadow-sm shadow-[#0A66C2]/25',
    },
    {
      name: 'WhatsApp',
      href: 'https://wa.me/244946644558',
      icon: WhatsAppIcon,
      className: 'bg-[#25D366] hover:bg-[#20bd5a] text-[#052e16] font-bold border-[#25D366]/60 shadow-sm shadow-[#25D366]/25',
    },
    {
      name: isEn ? 'Call Phone' : 'Ligar Telemóvel',
      href: 'tel:+244946644558',
      icon: PhoneCall,
      className: 'bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-500 hover:to-indigo-500 text-white border-teal-400/40 shadow-sm shadow-teal-500/20',
    },
    {
      name: 'E-mail',
      href: 'mailto:allvatronics@gmail.com',
      icon: Mail,
      className: 'bg-[#EA4335] hover:bg-[#d3382b] text-white border-[#EA4335]/60 shadow-sm shadow-[#EA4335]/25',
    },
  ];

  return (
    <div className="space-y-10 pb-16">
      {/* 1. Início Hero: Moving Components + Synchronized Translucent Sequential Panels + Oversized Kinetic Text */}
      <section className="relative min-h-[500px] md:min-h-[560px] rounded-2xl border border-[#2d2d33] bg-[#121218] overflow-hidden flex items-center justify-center px-6 py-12 md:px-12">
        <AnimatedElectronicBackdrop
          variant="hero"
          sequentialSlides={SEQUENTIAL_SLIDES}
          activeSlideIndex={slideIndex}
        />

        <div className="relative z-10 max-w-4xl mx-auto w-full flex flex-col items-center text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45 }}
            className="w-16 h-16 rounded-2xl overflow-hidden mb-5 bg-[#0a2f35]"
          >
            <img
              src="/assets/aistudio/IMG_8017_c360fe63.jpeg"
              alt="AllvaTronics"
              className="w-full h-full object-cover"
            />
          </motion.div>

          <div className="min-h-[145px] sm:min-h-[180px] flex items-center justify-center w-full">
            <AnimatePresence mode="wait">
              {textPhase === 'intro' ? (
                <motion.h1
                  key="welcome-intro-phase"
                  initial={{ opacity: 0, y: 20, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -18, scale: 1.03 }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
                  className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-[1.06] allva-kinetic-text drop-shadow-[0_2px_18px_rgba(0,0,0,0.65)]"
                >
                  {isEn ? 'Welcome to Tech For Makers' : 'Bem-vindo ao Tech For Makers'}
                </motion.h1>
              ) : (
                <motion.div
                  key="welcome-brand-phase"
                  initial={{ opacity: 0, y: 22, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -18, scale: 1.02 }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col items-center"
                >
                  <h1
                    style={{ fontFamily: 'var(--font-display)' }}
                    className="text-5xl sm:text-7xl md:text-[5.5rem] font-extrabold tracking-tight leading-[1.0] text-white select-none drop-shadow-[0_2px_18px_rgba(0,0,0,0.65)] flex items-center justify-center"
                    aria-label="AllvaTronics"
                  >
                    {'AllvaTronics'.split('').map((char, idx) => (
                      <motion.span
                        key={idx}
                        initial={{ opacity: 0, y: 20, filter: 'blur(4px)' }}
                        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                        transition={{
                          delay: idx * 0.055,
                          duration: 0.42,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className="inline-block text-white"
                      >
                        {char}
                      </motion.span>
                    ))}
                  </h1>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateTab('store')}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-600 hover:from-emerald-400 hover:to-indigo-500 text-white text-sm font-semibold shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Explore Store' : 'Explorar Loja'}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenPrototyping}
              className="px-6 py-3 rounded-xl bg-[#181822]/90 hover:bg-[#22222f] border border-indigo-500/45 hover:border-emerald-400/60 text-slate-100 text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-sm"
            >
              <Layers className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>{isEn ? 'Open Prototyping' : 'Abrir Prototipagem'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Sequential Animated Engineering, Work & Imagination Quotes (Da Vinci, Einstein, Newton) */}
      <section className="relative rounded-2xl border border-[#2d2d36] bg-[#14141c] overflow-hidden px-6 py-8 md:px-10">
        <AnimatedElectronicBackdrop variant="quotes" />

        <div className="relative z-10 max-w-4xl mx-auto">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Quote className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Engineering, Work & Imagination' : 'Engenharia, Trabalho & Imaginação'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {INSPIRING_QUOTES.map((q, idx) => (
                <button
                  key={q.author}
                  type="button"
                  onClick={() => setQuoteIndex(idx)}
                  aria-label={q.author}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    idx === quoteIndex ? 'w-6 bg-emerald-400' : 'w-2 bg-slate-600 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="min-h-[112px] flex items-center">
            <AnimatePresence mode="wait">
              <motion.blockquote
                key={currentQuote.author}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="w-full space-y-2.5"
              >
                <p
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-base sm:text-xl font-semibold text-slate-100 leading-relaxed"
                >
                  “{isEn ? currentQuote.textEn : currentQuote.textPt}”
                </p>
                <footer className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                  <span className="font-bold text-emerald-400">{currentQuote.author}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-indigo-300 font-medium">
                    {isEn ? currentQuote.themeEn : currentQuote.themePt}
                  </span>
                </footer>
              </motion.blockquote>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* 3. Quick Portal Directory with Concrete Area Specifications */}
      <section className="relative rounded-2xl p-1">
        <AnimatedElectronicBackdrop variant="directory" />

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Wide Variety Store Overview (no specific component list) */}
          <button
            type="button"
            onClick={() => onNavigateTab('store')}
            className="text-left p-6 rounded-2xl bg-[#16161a]/95 border border-[#2d2d33] hover:border-emerald-500/50 transition-all group cursor-pointer backdrop-blur-sm"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mb-4">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-white group-hover:text-emerald-300 transition-colors">
              {isEn ? 'AllvaTronics Store' : 'Loja AllvaTronics'}
            </h2>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              {isEn
                ? 'A broad diversity of technical categories — spanning core electronics, instrumentation, automation, robotics, embedded control, and educational benches for makers and industry.'
                : 'Grande diversidade de soluções tecnológicas — abrangendo eletrónica fundamental, automação, robótica, controlo embarcado, instrumentação e kits educativos para projetos de qualquer escala.'}
            </p>
          </button>

          {/* Card 2: Prototyping & 3D Engineering */}
          <button
            type="button"
            onClick={onOpenPrototyping}
            className="text-left p-6 rounded-2xl bg-[#16161a]/95 border border-[#2d2d33] hover:border-indigo-500/50 transition-all group cursor-pointer backdrop-blur-sm"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center mb-4">
              <Cpu className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-white group-hover:text-indigo-300 transition-colors">
              {isEn ? 'Study Hub & PCB Prototyping' : 'Hub de Estudo & Prototipagem'}
            </h2>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              {isEn
                ? 'Switch directly into schematic capture, PCB layout, AllvaCreator 3D modeling, and circuit simulation.'
                : 'Aceda ao laboratório completo com captura esquemática, layout PCB, modelação 3D no AllvaCreator e simulação interativa.'}
            </p>
          </button>

          {/* Card 3: Concrete Roles of Companies, Affiliates, Delivery Points & Payment Methods */}
          <div className="p-6 rounded-2xl bg-[#16161a]/95 border border-[#2d2d33] flex flex-col justify-between backdrop-blur-sm">
            <div>
              <div className="w-10 h-10 rounded-xl bg-teal-500/15 text-teal-400 flex items-center justify-center mb-4">
                <LifeBuoy className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-white">
                {isEn ? 'Partners, Affiliates & Nationwide Hubs' : 'Empresas, Afiliados & Entregas'}
              </h2>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                {isEn
                  ? 'Companies, schools, and engineering labs gain continuous technical supply and custom invoicing; affiliates promote products and courses with unique codes and commissions; explore the provinces AllvaTronics already serves;'
                  : 'Empresas, escolas e laboratórios contam com fornecimento técnico contínuo e faturação personalizada; afiliados promovem produtos e cursos com código próprio e comissões; conheça as províncias que o serviço AllvaTronics já chegou!;'}
              </p>
            </div>
            <div className="mt-4 pt-4 border-t border-[#2d2d33] flex items-center gap-4 text-xs font-medium">
              <button
                type="button"
                onClick={() => onNavigateTab('about')}
                className="text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>{isEn ? 'About Us' : 'Sobre Nós'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('help_partners')}
                className="text-indigo-400 hover:text-indigo-300 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>{isEn ? 'Help & Affiliates' : 'Ajuda & Parcerias'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Apresentação AllvaTronics: Clean Intro + Adjusted Balanced Video Stage (no 4 spec cards) */}
      <section className="relative rounded-2xl bg-[#16161a] border border-[#2d2d33] overflow-hidden p-6 md:p-9 space-y-6">
        <AnimatedElectronicBackdrop variant="video" />

        <div className="relative z-10 max-w-3xl mx-auto text-center space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <PlayCircle className="w-4 h-4" />
            <span>{isEn ? 'AllvaTronics Presentation' : 'Apresentação AllvaTronics'}</span>
          </div>
          <h2
            style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
            className="text-2xl sm:text-3xl font-bold text-white leading-snug"
          >
            {isEn
              ? '3D Project Modeling Inside AllvaCreator'
              : 'Modelagem 3D de Projetos na AllvaTronics'}
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed max-w-2xl mx-auto">
            {isEn
              ? 'Our 3D environment turns mechanical concepts and PCB assemblies into realistic engineering geometry ready for prototyping and manufacturing.'
              : 'O nosso estúdio 3D transforma ideias mecânicas e placas electrónicas em protótipos realistas num único fluxo de trabalho.'}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenPrototyping}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-500 hover:to-emerald-500 text-white text-xs sm:text-sm font-semibold cursor-pointer transition-all inline-flex items-center gap-2 shadow-lg shadow-indigo-500/20"
            >
              <Box className="w-4 h-4" />
              <span>{isEn ? 'Open AllvaCreator' : 'Abrir AllvaCreator'}</span>
            </button>
          </div>
        </div>

        {/* Full-Frame Native Aspect Ratio Video Stage (no cropping or black side bars) */}
        <div className="relative z-10 max-w-4xl mx-auto w-full">
          <div className="rounded-2xl overflow-hidden border border-[#2d2d39] bg-transparent shadow-2xl shadow-black/60 w-full mx-auto">
            <video
              src="/assets/aistudio/ab4bf25f-4928-47e0-8fa9-8a7908177d6b_7382df46.mp4"
              controls
              playsInline
              loop
              muted
              preload="metadata"
              className="w-full h-auto block"
            />
          </div>
        </div>
      </section>

      {/* 5. Official AllvaTronics Social Redirects & Direct Call Bar */}
      <section className="relative rounded-2xl bg-[#14141b] border border-[#2d2d36] overflow-hidden p-6 md:p-8">
        <AnimatedElectronicBackdrop variant="social" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <h2
              style={{ fontFamily: 'var(--font-display)' }}
              className="text-lg font-bold text-white"
            >
              {isEn ? 'Official AllvaTronics Channels' : 'Redes Oficiais & Contacto Direto AllvaTronics'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              {isEn
                ? 'Follow us and speak directly with us'
                : 'Acompanhe e fale diretamente connosco'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full md:w-auto md:min-w-[420px]">
            {socialChannels.map((ch) => {
              const Icon = ch.icon;
              const isExternal = ch.href.startsWith('http');
              const shortLabel =
                ch.name === 'Ligar Telemóvel'
                  ? 'Telemóvel'
                  : ch.name === 'Call Phone'
                    ? 'Phone'
                    : ch.name;
              return (
                <a
                  key={ch.name}
                  href={ch.href}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  className={`inline-flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3.5 py-2.5 rounded-xl border text-[11px] sm:text-xs font-semibold transition-all hover:scale-[1.03] text-center whitespace-nowrap ${ch.className}`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate max-w-full">{shortLabel}</span>
                  {isExternal && (
                    <ExternalLink className="w-3 h-3 opacity-80 hidden sm:inline shrink-0" />
                  )}
                </a>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
