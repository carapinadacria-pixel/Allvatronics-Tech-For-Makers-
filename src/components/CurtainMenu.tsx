import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LogOut, Moon, ShieldCheck, Sun, X } from 'lucide-react';
import { AppLanguage } from '../store';
import { AdminRole } from '../lib/communityTypes';
import { HERO_MAKER_KIT_PREVIEW } from '../data/storeCatalog';
import menuCoursesImg from '../assets/images/menu_courses_lab_1798369501243.jpg';
import menuHelpPartnersImg from '../assets/images/menu_help_partners_1798369503224.jpg';
import { PortalTab } from './StoreWelcomeTab';

export interface CurtainMenuItem {
  id: PortalTab | 'prototyping';
  labelPt: string;
  labelEn: string;
  subtitlePt: string;
  subtitleEn: string;
  previewImg: string;
}

const BASE_CURTAIN_ITEMS: CurtainMenuItem[] = [
  {
    id: 'welcome',
    labelPt: 'Início',
    labelEn: 'Home',
    subtitlePt: 'Apresentação, citações & novidades',
    subtitleEn: 'Overview, quotes & highlights',
    previewImg: '/assets/aistudio/IMG_0585_f1af1c10.jpeg',
  },
  {
    id: 'about',
    labelPt: 'Sobre a AllvaTronics',
    labelEn: 'About AllvaTronics',
    subtitlePt: 'A nossa equipa, serviços & visão',
    subtitleEn: 'Our team, services & vision',
    previewImg: '/assets/aistudio/IMG_4943_77e8df4f.png',
  },
  {
    id: 'store',
    labelPt: 'Loja',
    labelEn: 'Store',
    subtitlePt: 'Componentes electrónicos, kits & sensores',
    subtitleEn: 'Electronic components, kits & sensors',
    previewImg: HERO_MAKER_KIT_PREVIEW,
  },
  {
    id: 'feeds_chat',
    labelPt: 'Feeds & Chat',
    labelEn: 'Feeds & Chat',
    subtitlePt: 'Divulgações oficiais & grupos técnicos ao vivo',
    subtitleEn: 'Official posts & live technical groups',
    previewImg: '/assets/aistudio/IMG_8017_c360fe63.jpeg',
  },
  {
    id: 'courses',
    labelPt: 'Cursos',
    labelEn: 'Courses',
    subtitlePt: 'Cursos grátis com quizzes & cursos pagos com formador',
    subtitleEn: 'Free courses with quizzes & paid trainer courses',
    previewImg: menuCoursesImg,
  },
  {
    id: 'prototyping',
    labelPt: 'Prototipagem',
    labelEn: 'Prototyping',
    subtitlePt: 'Hub de Estudo, PCB 2D/3D & AllvaCreator',
    subtitleEn: 'Study Hub, 2D/3D PCB & AllvaCreator',
    previewImg: '/assets/aistudio/IMG_0581_338457b2.jpeg',
  },
  {
    id: 'help_partners',
    labelPt: 'Ajuda & Parcerias',
    labelEn: 'Help & Partners',
    subtitlePt: 'Assistente IA, afiliados & entregas nacionais',
    subtitleEn: 'AI Assistant, affiliates & delivery hubs',
    previewImg: menuHelpPartnersImg,
  },
];

const AFFILIATE_SALES_ITEM: CurtainMenuItem = {
  id: 'affiliate_sales',
  labelPt: 'Vendas Afiliado',
  labelEn: 'Affiliate Sales',
  subtitlePt: 'Registar vendas, descontar stock & gerar PDF',
  subtitleEn: 'Register sales, deduct stock & generate PDF',
  previewImg: HERO_MAKER_KIT_PREVIEW,
};

const ADMIN_ITEM: CurtainMenuItem = {
  id: 'admin',
  labelPt: 'Admin',
  labelEn: 'Admin',
  subtitlePt: 'Painel de gestão, segurança & base de dados',
  subtitleEn: 'Management, security & live database console',
  previewImg: '/assets/aistudio/IMG_8017_c360fe63.jpeg',
};

export function CurtainMenu({
  isOpen,
  onClose,
  activeTab,
  language,
  appTheme = 'dark',
  userRole,
  isAffiliate = false,
  isGuest = false,
  onChangeLanguage,
  onChangeAppTheme,
  onNavigate,
  onSignOut,
  onRequireAuth,
}: {
  isOpen: boolean;
  onClose: () => void;
  activeTab: PortalTab;
  language: AppLanguage;
  appTheme?: 'dark' | 'light';
  userRole: AdminRole;
  isAffiliate?: boolean;
  isGuest?: boolean;
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeAppTheme?: (theme: 'dark' | 'light') => void;
  onNavigate: (id: PortalTab | 'prototyping') => void;
  onSignOut: () => void;
  onRequireAuth?: () => void;
}) {
  const isEn = language === 'en';
  const isLight = appTheme === 'light';
  const isAdmin = !isGuest && (userRole === 'admin' || userRole === 'super_admin');
  const filteredBase = isGuest
    ? BASE_CURTAIN_ITEMS.filter((item) => item.id !== 'feeds_chat' && item.id !== 'prototyping')
    : BASE_CURTAIN_ITEMS;
  const baseWithAffiliate = !isGuest && isAffiliate
    ? [...filteredBase, AFFILIATE_SALES_ITEM]
    : filteredBase;
  const items = isAdmin ? [...baseWithAffiliate, ADMIN_ITEM] : baseWithAffiliate;

  const [hoverIdx, setHoverIdx] = useState(0);
  const navScrollRef = React.useRef<HTMLElement | null>(null);
  const scrollDirRef = React.useRef<-1 | 0 | 1>(0);
  const itemRefs = React.useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const activeIdx = items.findIndex((item) => item.id === activeTab);
    setHoverIdx(activeIdx >= 0 ? activeIdx : 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, activeTab, isAdmin, isAffiliate, isGuest]);

  useEffect(() => {
    if (!isOpen) return;
    let rafId = 0;
    const tick = () => {
      const el = navScrollRef.current;
      if (el && scrollDirRef.current !== 0) {
        const isDesktop = window.innerWidth >= 1024;
        if (isDesktop) {
          el.scrollTop += scrollDirRef.current * 4.5;
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isOpen]);

  const handleNavMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const el = navScrollRef.current;
    if (!el || window.innerWidth < 1024) {
      scrollDirRef.current = 0;
      return;
    }
    const rect = el.getBoundingClientRect();
    const relY = (e.clientY - rect.top) / Math.max(rect.height, 1);
    if (relY > 0.72) scrollDirRef.current = 1;
    else if (relY < 0.28) scrollDirRef.current = -1;
    else scrollDirRef.current = 0;
  };

  const handleItemHover = (idx: number) => {
    setHoverIdx(idx);
    if (window.innerWidth >= 1024) {
      itemRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const currentItem = items[hoverIdx] || items[0];
  const padNum = (n: number) => String(n).padStart(2, '0');

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="curtain-menu-overlay"
          initial={{ y: '-104%' }}
          animate={{ y: '0%' }}
          exit={{ y: '-104%' }}
          transition={{ duration: 0.62, ease: [0.76, 0, 0.24, 1] }}
          className={`fixed inset-0 z-[80] flex flex-col overflow-hidden ${
            isLight ? 'bg-[#f4f6fa] text-slate-900' : 'bg-[#0b0b0f] text-white'
          }`}
        >
          {/* Main Curtain Surface */}
          <div className="flex-1 flex flex-col max-w-7xl w-full mx-auto px-5 sm:px-10 pt-6 sm:pt-8 pb-4 sm:pb-6 overflow-y-auto scrollbar-hide min-h-0">
            {/* Curtain Header: Borderless Brand + Close Button */}
            <div className="flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#0a2f35] shrink-0">
                  <img
                    src="/assets/aistudio/IMG_8017_c360fe63.jpeg"
                    alt="AllvaTronics"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div
                    style={{ fontFamily: 'var(--font-display)' }}
                    className={`text-lg font-bold tracking-tight leading-none ${isLight ? 'text-slate-900' : 'text-white'}`}
                  >
                    AllvaTronics
                  </div>
                  <div className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Tech For Makers</div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className={`inline-flex items-center gap-2.5 text-sm font-semibold cursor-pointer group ${
                  isLight ? 'text-slate-700 hover:text-slate-950' : 'text-slate-200 hover:text-white'
                }`}
              >
                <span>{isEn ? 'Close' : 'Fechar'}</span>
                <span className={`w-10 h-10 rounded-full flex items-center justify-center group-hover:scale-105 transition-transform ${
                  isLight ? 'bg-slate-900 text-white' : 'bg-white text-[#0b0b0f]'
                }`}>
                  <X className="w-5 h-5" />
                </span>
              </button>
            </div>

            {/* Center Editorial Split: Auto-Scrolling Links (Desktop) + Static Preview Image */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center py-4 sm:py-6 my-auto">
              <div className="relative lg:col-span-7">
                <div className={`hidden lg:block pointer-events-none absolute top-0 inset-x-0 h-8 bg-gradient-to-b ${isLight ? 'from-[#f4f6fa]' : 'from-[#0b0b0f]'} to-transparent z-10`} />
                <div className={`hidden lg:block pointer-events-none absolute bottom-0 inset-x-0 h-10 bg-gradient-to-t ${isLight ? 'from-[#f4f6fa]' : 'from-[#0b0b0f]'} to-transparent z-10`} />
                <nav
                  ref={navScrollRef}
                  onMouseMove={handleNavMouseMove}
                  onMouseLeave={() => { scrollDirRef.current = 0; }}
                  className="flex flex-col space-y-1.5 sm:space-y-2.5 lg:max-h-[420px] lg:overflow-y-auto lg:pr-3 lg:py-4 scrollbar-hide scroll-smooth"
                >
                  {items.map((item, idx) => {
                    const isActive = item.id !== 'prototyping' && activeTab === item.id;
                    const isHovered = hoverIdx === idx;
                    const isAdminLink = item.id === 'admin';
                    return (
                      <motion.button
                        key={item.id}
                        ref={(el) => { itemRefs.current[idx] = el; }}
                        type="button"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          delay: 0.1 + idx * 0.04,
                          duration: 0.42,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        onMouseEnter={() => handleItemHover(idx)}
                        onFocus={() => handleItemHover(idx)}
                        onClick={() => {
                          onClose();
                          onNavigate(item.id);
                        }}
                        className="group flex items-center justify-between lg:justify-start gap-3 sm:gap-4 text-left py-1.5 cursor-pointer focus:outline-none min-h-[48px] shrink-0"
                      >
                      <div className="flex items-baseline gap-3 sm:gap-4 min-w-0">
                        <span
                          className={`text-xs font-mono tabular-nums transition-colors shrink-0 ${
                            isHovered || isActive ? 'text-emerald-400' : 'text-slate-600'
                          }`}
                        >
                          {padNum(idx + 1)}
                        </span>
                        <span
                          style={{
                            fontFamily:
                              isHovered || isActive
                                ? '"Playfair Display", Georgia, serif'
                                : 'var(--font-display)',
                            fontStyle: isHovered || isActive ? 'italic' : 'normal',
                          }}
                          className={`text-2xl sm:text-4xl xl:text-[3.4rem] font-bold tracking-tight leading-[1.08] transition-all duration-300 flex items-center gap-2.5 truncate ${
                            isAdminLink
                              ? isHovered || isActive
                                ? isLight ? 'text-emerald-700 translate-x-1.5' : 'text-emerald-300 translate-x-1.5'
                                : isLight ? 'text-emerald-600/90 hover:text-emerald-700' : 'text-emerald-400/85 hover:text-emerald-300'
                              : isHovered || isActive
                                ? isLight ? 'text-slate-950 translate-x-1.5' : 'text-white translate-x-1.5'
                                : isLight ? 'text-slate-500 hover:text-slate-950' : 'text-slate-400/85 hover:text-white'
                          }`}
                        >
                          {isEn ? item.labelEn : item.labelPt}
                          {isAdminLink && <ShieldCheck className="w-5 h-5 sm:w-7 sm:h-7 text-emerald-400 shrink-0" />}
                        </span>
                      </div>

                      {/* Compact preview photo frame visible on mobile/tablet ONLY */}
                      <div
                        className={`lg:hidden relative w-16 h-11 sm:w-20 sm:h-12 rounded-lg overflow-hidden border shrink-0 transition-all ${
                          isActive
                            ? 'border-emerald-400/80 shadow-md shadow-emerald-500/20'
                            : 'border-white/15'
                        }`}
                      >
                        <img
                          src={item.previewImg}
                          alt={isEn ? item.labelEn : item.labelPt}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
                      </div>
                    </motion.button>
                  );
                })}
                </nav>
              </div>

              {/* Right Column (Desktop ONLY): Static Image Preview synced with active/hovered section */}
              <div className="hidden lg:flex lg:col-span-5 flex-col items-end">
                <div className="w-full max-w-[400px] flex items-center justify-between mb-2.5 px-1">
                  <span className="text-xs font-medium text-slate-300">
                    {isEn ? currentItem.labelEn : currentItem.labelPt}
                  </span>
                  <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
                    {padNum(hoverIdx + 1)} / {padNum(items.length)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate(currentItem.id);
                  }}
                  className="group relative w-full max-w-[400px] aspect-[4/3] overflow-hidden rounded-2xl border border-white/15 bg-[#12121a] shadow-2xl text-left cursor-pointer"
                >
                  <AnimatePresence mode="wait">
                    <motion.img
                      key={currentItem.id}
                      src={currentItem.previewImg}
                      alt={isEn ? currentItem.labelEn : currentItem.labelPt}
                      referrerPolicy="no-referrer"
                      initial={{ opacity: 0.2, scale: 1.03 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0.2 }}
                      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      className="w-full h-full object-cover"
                    />
                  </AnimatePresence>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4">
                    <div className="text-lg font-bold text-white leading-tight keep-light-ink">
                      {isEn ? currentItem.labelEn : currentItem.labelPt}
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed mt-1 keep-light-ink">
                      {isEn ? currentItem.subtitleEn : currentItem.subtitlePt}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Quiet Curtain Footer pinned lower below sections for both users and admins */}
            <div className={`mt-auto pt-10 sm:pt-14 pb-2 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 ${
              isLight ? 'border-slate-200' : 'border-white/10'
            }`}>
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
                <a
                  href="https://www.facebook.com/profile.php?id=61578456242183"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#1877F2] hover:underline"
                >
                  Facebook
                </a>
                <a
                  href="https://www.instagram.com/allvatronics"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#E1306C] hover:underline"
                >
                  Instagram
                </a>
                <a
                  href="https://www.linkedin.com/company/allvatronics"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#0A66C2] hover:underline"
                >
                  LinkedIn
                </a>
                <a
                  href="https://wa.me/244946644558"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#25D366] hover:underline"
                >
                  WhatsApp
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                {/* Light / Dark Switcher inside Menu */}
                {onChangeAppTheme && (
                  <div
                    role="group"
                    aria-label={isEn ? 'Select theme' : 'Selecionar tema'}
                    className={`inline-flex items-center rounded-lg p-0.5 gap-0.5 border ${
                      isLight
                        ? 'bg-slate-200/80 border-slate-300'
                        : 'bg-[#16161f] border-white/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onChangeAppTheme('dark')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded cursor-pointer transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                        appTheme === 'dark'
                          ? 'bg-emerald-600 text-white'
                          : isLight
                            ? 'text-slate-600 hover:text-slate-900'
                            : 'text-slate-400 hover:text-white'
                      }`}
                      title={isEn ? 'Dark Mode' : 'Modo Escuro'}
                    >
                      <Moon className="w-3 h-3" />
                      <span>Dark</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeAppTheme('light')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded cursor-pointer transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                        appTheme === 'light'
                          ? 'bg-amber-500 text-white'
                          : isLight
                            ? 'text-slate-600 hover:text-slate-900'
                            : 'text-slate-400 hover:text-white'
                      }`}
                      title={isEn ? 'Light Mode' : 'Modo Claro'}
                    >
                      <Sun className="w-3 h-3" />
                      <span>Light</span>
                    </button>
                  </div>
                )}

                {/* PT / EN Switcher (only inside Menu & Account Settings per user choice) */}
                <div
                  role="group"
                  aria-label={isEn ? 'Select language' : 'Selecionar idioma'}
                  className={`inline-flex items-center rounded-lg p-0.5 gap-0.5 border ${
                    isLight
                      ? 'bg-slate-200/80 border-slate-300'
                      : 'bg-[#16161f] border-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('pt')}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded cursor-pointer transition-colors ${
                      language === 'pt'
                        ? 'bg-emerald-600 text-white'
                        : isLight
                          ? 'text-slate-600 hover:text-slate-900'
                          : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    PT
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('en')}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded cursor-pointer transition-colors ${
                      language === 'en'
                        ? 'bg-emerald-600 text-white'
                        : isLight
                          ? 'text-slate-600 hover:text-slate-900'
                          : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    EN
                  </button>
                </div>

                {isGuest ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (onRequireAuth) onRequireAuth();
                      else onSignOut();
                    }}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>{isEn ? 'Sign In / Sign Up' : 'Entrar / Cadastrar'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSignOut();
                    }}
                    className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isLight
                        ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700'
                        : 'bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Sign Out' : 'Terminar Sessão'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Animated Curved Bottom Curtain Edge */}
          <svg
            viewBox="0 0 1440 90"
            preserveAspectRatio="none"
            className="w-full h-10 sm:h-14 shrink-0 pointer-events-none block"
            aria-hidden="true"
          >
            <motion.path
              initial={{ d: 'M0,0 Q720,90 1440,0 L1440,0 L0,0 Z' }}
              animate={{ d: 'M0,0 Q720,16 1440,0 L1440,0 L0,0 Z' }}
              exit={{ d: 'M0,0 Q720,90 1440,0 L1440,0 L0,0 Z' }}
              transition={{ duration: 0.65, ease: [0.76, 0, 0.24, 1] }}
              fill={isLight ? '#f4f6fa' : '#0b0b0f'}
            />
          </svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
