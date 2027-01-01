import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bot,
  CheckCircle2,
  Cpu,
  Handshake,
  HelpCircle,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Search,
  Send,
  ShoppingBag,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Markdown from 'react-markdown';
import {
  ALLVATRONICS_COMPANY_INFO,
  ANGOLA_PROVINCES,
  formatKZ,
} from '../data/storeCatalog';
import { AppLanguage } from '../store';
import { AdminRole, ProvinceDeliverySetting } from '../lib/communityTypes';
import { formatChatDateTime } from '../lib/dateFormat';
import { AllvaLogoConstellationBackdrop } from './AllvaLogoConstellationBackdrop';

export interface PartnershipSubmission {
  id: string;
  organization: string;
  partnerType: string;
  province: string;
  email: string;
  phone: string;
  message: string;
  createdAt: string;
}

export interface AffiliateSubmission {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  province: string;
  channel: string;
  socialHandle: string;
  motivation: string;
  affiliateCode: string;
  createdAt: string;
}

export function StoreAboutTab({
  language,
  onOpenStore,
  onOpenPrototyping,
  onOpenPartners,
}: {
  language: AppLanguage;
  onOpenStore: () => void;
  onOpenPrototyping: () => void;
  onOpenPartners: () => void;
}) {
  const isEn = language === 'en';
  const info = ALLVATRONICS_COMPANY_INFO;

  return (
    <div className="relative rounded-2xl overflow-hidden">
      <AllvaLogoConstellationBackdrop
        mode="absolute"
        blurClassName="blur-[4px]"
        overlayClassName="bg-[#0b0c12]/62 backdrop-blur-[8px]"
      />
      <div className="relative z-10 space-y-10 pb-16 pt-2 px-1 sm:px-2">
        {/* Main Company Profile Card (PDF Page 2) */}
        <section className="rounded-2xl bg-[#16161a]/80 backdrop-blur-md border border-[#2d2d33] p-6 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="text-xs font-semibold text-emerald-400 tracking-wide">
              {info.brand} · {info.tagline} · Angola
            </div>
            <h1
              style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
              className="text-3xl md:text-4xl font-bold text-white leading-tight"
            >
              {isEn
                ? 'Making electronics, IoT, and robotics accessible across Angola.'
                : 'A tornar a electrónica, IoT e robótica mais acessíveis em Angola.'}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {isEn ? info.whoWeAreEn : info.whoWeArePt}
            </p>
            <p className="text-sm text-slate-400 leading-relaxed">
              {isEn ? info.whatWeSupplyEn : info.whatWeSupplyPt}
            </p>
          </div>

        {/* Official HQ & Contacts Card */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0f0f13]/80 backdrop-blur-md border border-[#2d2d33] p-6 space-y-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/IMG_8017_c360fe63.jpeg"
              alt="AllvaTronics Official"
              className="w-14 h-14 rounded-xl object-cover shrink-0 bg-[#0a2f35]"
            />
            <div>
              <div className="text-base font-bold text-white">{info.brand}</div>
              <div className="text-xs text-slate-400">Tech For Makers</div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#24242c] text-xs text-slate-300">
            <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-[#16161c] border border-[#24242c]">
              <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{isEn ? info.headquartersEn : info.headquartersPt}</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {info.phones.map((ph) => {
                const digits = ph.replace(/[^\d+]/g, '');
                return (
                  <a
                    key={ph}
                    href={`tel:${digits}`}
                    className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/35 text-indigo-200 font-mono tabular-nums font-semibold transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                    <span>{ph}</span>
                  </a>
                );
              })}
            </div>

            <a
              href={`mailto:${info.email}`}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/35 text-teal-200 font-semibold transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span>{info.email}</span>
            </a>
          </div>
        </div>
      </section>

      {/* Equipa, Público-Alvo & Serviços Reais (PDF Page 2) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-[#16161a]/80 backdrop-blur-md border border-[#2d2d33] space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                {isEn ? 'AllvaTronics Services' : 'Os Nossos Serviços'}
              </h2>
              <p className="text-xs text-slate-400">
                {isEn ? 'Hardware supply, engineering & education' : 'Soluções completas do conceito ao protótipo'}
              </p>
            </div>
          </div>

          <ul className="space-y-2 text-sm text-slate-300">
            {(isEn ? info.servicesEn : info.servicesPt).map((srv) => (
              <li key={srv} className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-2 shrink-0" />
                <span>{srv}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-6 rounded-2xl bg-[#16161a]/80 backdrop-blur-md border border-[#2d2d33] space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                {isEn ? 'Team & Target Community' : 'Equipa AllvaTronics & Público-Alvo'}
              </h2>
            </div>
          </div>

          <div className="relative rounded-xl overflow-hidden border border-[#2d2d33] aspect-[16/10] bg-[#0f0f13]">
            <img
              src="/assets/aistudio/IMG_4943_77e8df4f.png"
              alt={isEn ? 'AllvaTronics Team (5 members)' : 'Equipa AllvaTronics (5 membros)'}
              className="w-full h-full object-cover object-top"
            />
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            {isEn
              ? 'Our multidisciplinary engineering and technical support team assists students, technicians, academic institutions, startups, and industrial clients from component selection to PCB assembly and firmware validation.'
              : 'A equipa AllvaTronics reúne especialistas em electrónica, desenho de PCB, programação de microcontroladores, automação e IoT para acompanhar projectos desde a bancada escolar até soluções industriais.'}
          </p>

          <div className="pt-2 border-t border-[#24242c]">
            <div className="text-xs font-semibold text-white mb-2">
              {isEn ? 'Who we serve:' : 'A quem servimos:'}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
              {(isEn ? info.targetAudienceEn : info.targetAudiencePt).map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-gradient-to-r from-emerald-950/60 via-[#16161a]/85 to-indigo-950/60 backdrop-blur-md border border-[#2d2d33] p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-white">
            {isEn
              ? 'Partner or become an AllvaTronics Affiliate'
              : 'Estabeleça uma Parceria ou seja Afiliado AllvaTronics'}
          </h3>
          <p className="text-sm text-slate-300 mt-1">
            {isEn
              ? 'Collaborate with us across the provinces AllvaTronics already serves or join our affiliate network.'
              : 'Colabore connosco nas províncias que o serviço AllvaTronics já chegou ou junte-se à rede de afiliados e divulgadores Tech for Makers.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPartners}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{isEn ? 'Open Help & Affiliates' : 'Ir para Parcerias & Afiliados'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
      </div>
    </div>
  );
}

interface StoreChatMsg {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  createdAt?: string;
  routeTarget?: string;
}

const ROUTE_LABELS: Record<string, { pt: string; en: string }> = {
  store: { pt: 'Ir para Loja', en: 'Open Store' },
  cart: { pt: 'Abrir Carrinho', en: 'Open Cart' },
  locations: { pt: 'Ver Locais & Entrega', en: 'View Delivery Locations' },
  partners: { pt: 'Ir para Parcerias', en: 'Open Partnerships' },
  affiliate: { pt: 'Ir para Afiliados', en: 'Open Affiliates' },
  courses: { pt: 'Ir para Cursos', en: 'Open Courses' },
  feeds: { pt: 'Ir para Feeds & Chat', en: 'Open Feeds & Chat' },
  editor: { pt: 'Abrir Editor / PCB / 3D', en: 'Open Editor / PCB / 3D' },
  allvacreator: { pt: 'Abrir AllvaCreator 3D', en: 'Open AllvaCreator 3D' },
  profile: { pt: 'Abrir Perfil & Segurança', en: 'Open Profile & Security' },
  admin: { pt: 'Abrir Painel Admin', en: 'Open Admin Panel' },
};

function detectLocalRouteTarget(text: string): string | undefined {
  const t = String(text || '').toLowerCase();
  if (/(esquemat|pcb|gerber|bom|simula|multimet|osciloscop|editor|desenh|schematic)/.test(t)) return 'editor';
  if (/(allvacreator|creator|modela|antena|caixa|gabinete|engenharia\s*reversa)/.test(t)) return 'allvacreator';
  if (/(entreg|envio|provinc|shipping|delivery|lubango|luanda|frete|local)/.test(t)) return 'locations';
  if (/(parcer|escol|universid|forneced|partner|school|trainer|formador)/.test(t)) return 'partners';
  if (/(afiliad|comiss|codigo|affiliate|commission)/.test(t)) return 'affiliate';
  if (/(curso|aula|gratis|pago|video|chamada|conferencia|course|class)/.test(t)) return 'courses';
  if (/(feed|chat|comunidade|coment|community|forum)/.test(t)) return 'feeds';
  if (/(carrinho|pagament|express|iban|bai|atlantico|fatura|payment|cart|checkout)/.test(t)) return 'cart';
  if (/(loja|comprar|preco|produto|arduino|esp32|sensor|servo|store|buy|price)/.test(t)) return 'store';
  if (/(admin|painel|utilizador)/.test(t)) return 'admin';
  if (/(perfil|conta|2fa|seguranca|profile|account)/.test(t)) return 'profile';
  return undefined;
}

export function StoreHelpPartnersTab({
  language,
  userId,
  userRole = 'user',
  partnerships,
  affiliates,
  provinceDeliverySettings,
  onSubmitPartnership,
  onSubmitAffiliate,
  onNavigateRoute,
}: {
  language: AppLanguage;
  userId?: string;
  userRole?: AdminRole;
  partnerships: PartnershipSubmission[];
  affiliates: AffiliateSubmission[];
  provinceDeliverySettings?: ProvinceDeliverySetting[];
  onSubmitPartnership: (entry: Omit<PartnershipSubmission, 'id' | 'createdAt'>) => Promise<void>;
  onSubmitAffiliate: (entry: Omit<AffiliateSubmission, 'id' | 'createdAt' | 'affiliateCode'>) => Promise<void>;
  onNavigateRoute?: (target: string) => void;
}) {
  const isEn = language === 'en';
  const isAdminUser = userRole === 'admin' || userRole === 'super_admin';
  const [subTab, setSubTab] = useState<'partners' | 'affiliate' | 'locations'>('partners');

  // Partnership form state
  const [organization, setOrganization] = useState('');
  const [partnerType, setPartnerType] = useState('school');
  const [province, setProvince] = useState('Huíla');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [partnerSuccess, setPartnerSuccess] = useState<string | null>(null);
  const [partnerError, setPartnerError] = useState<string | null>(null);
  const [partnerSubmitting, setPartnerSubmitting] = useState(false);

  // Affiliate form state
  const [affName, setAffName] = useState('');
  const [affEmail, setAffEmail] = useState('');
  const [affPhone, setAffPhone] = useState('');
  const [affProvince, setAffProvince] = useState('Huíla');
  const [affChannel, setAffChannel] = useState('instagram');
  const [affHandle, setAffHandle] = useState('');
  const [affMotivation, setAffMotivation] = useState('');
  const [affSuccess, setAffSuccess] = useState<string | null>(null);
  const [affError, setAffError] = useState<string | null>(null);
  const [affSubmitting, setAffSubmitting] = useState(false);

  // Nationwide delivery filter state
  const [provinceSearch, setProvinceSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState<'all' | 'Norte' | 'Centro' | 'Sul' | 'Leste'>('all');

  // Floating Draggable Assistente IA state (ephemeral — clears when closed or leaving this tab)
  const [aiOpen, setAiOpen] = useState(false);
  const dragBoundsRef = useRef<HTMLDivElement>(null);
  const draggedRef = useRef(false);
  const defaultWelcomeMsg = useMemo<StoreChatMsg>(
    () => ({
      id: 'welcome-store-ai',
      sender: 'ai',
      createdAt: new Date().toISOString(),
      text: isEn
        ? 'Hello! I am the **Help AI Assistant** (temporary — this chat clears when you close it or leave this tab). Tell me what you need and I will give you exact step-by-step directions: Store, Cart, Delivery Locations, Partnerships, Affiliates, Courses, Feeds & Chat, Editor, or AllvaCreator 3D.'
        : 'Olá! Sou o **Assistente IA de Ajuda** (temporário — esta conversa apaga-se ao fechar ou sair desta aba). Diga o que procura e indico exatamente o caminho passo a passo: Loja, Carrinho, Locais & Entrega, Parcerias, Afiliados, Cursos, Feeds & Chat, Editor ou AllvaCreator 3D.',
    }),
    [isEn]
  );
  const [chatMessages, setChatMessages] = useState<StoreChatMsg[]>([defaultWelcomeMsg]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Clear temporary Help & Partnerships chat whenever the window closes or language resets an empty chat
  useEffect(() => {
    if (!aiOpen) {
      setChatMessages([defaultWelcomeMsg]);
      setChatInput('');
      setChatLoading(false);
    }
  }, [aiOpen, defaultWelcomeMsg]);

  // Also clear temporary chat strictly on unmount (leaving the Help & Partnerships tab)
  useEffect(() => {
    return () => {
      setChatMessages([]);
      setChatInput('');
    };
  }, []);

  const handleRouteClick = (target: string) => {
    if (target === 'locations' || target === 'partners' || target === 'affiliate') {
      setSubTab(target);
      setAiOpen(false);
      return;
    }
    if (onNavigateRoute) {
      onNavigateRoute(target);
      setAiOpen(false);
    }
  };

  // Honor saved provinceDeliverySettings verbatim so Admin deletions immediately disappear!
  const mergedProvinces = useMemo(() => {
    if (!Array.isArray(provinceDeliverySettings)) {
      return ANGOLA_PROVINCES;
    }
    const baseMap = new Map(ANGOLA_PROVINCES.map((p) => [p.province, p]));
    return provinceDeliverySettings.map((ov) => {
      const base = baseMap.get(ov.province);
      if (base) {
        return {
          ...base,
          hubCity: ov.hubCity || base.hubCity,
          shippingKz: typeof ov.shippingKz === 'number' ? ov.shippingKz : base.shippingKz,
          pickupSpotPt: ov.pickupSpotPt || base.pickupSpotPt,
          pickupSpotEn: ov.pickupSpotPt || base.pickupSpotEn,
          deliveryEtaPt: ov.deliveryEtaPt || base.deliveryEtaPt,
          deliveryEtaEn: ov.deliveryEtaPt || base.deliveryEtaEn,
        };
      }
      return {
        province: ov.province,
        region: (ov.region || 'Sul') as 'Norte' | 'Centro' | 'Sul' | 'Leste',
        hubCity: ov.hubCity || ov.province,
        shippingKz: typeof ov.shippingKz === 'number' ? ov.shippingKz : 0,
        pickupSpotPt: ov.pickupSpotPt || `Ponto de entrega em ${ov.province}`,
        pickupSpotEn: ov.pickupSpotPt || `Delivery hub in ${ov.province}`,
        deliveryEtaPt: ov.deliveryEtaPt || '2–5 dias úteis',
        deliveryEtaEn: ov.deliveryEtaPt || '2–5 business days',
      };
    });
  }, [provinceDeliverySettings]);

  const filteredProvinces = useMemo(() => {
    const q = provinceSearch.trim().toLowerCase();
    return mergedProvinces.filter((item) => {
      if (regionFilter !== 'all' && item.region !== regionFilter) return false;
      if (!q) return true;
      return (
        item.province.toLowerCase().includes(q) ||
        item.hubCity.toLowerCase().includes(q) ||
        item.pickupSpotPt.toLowerCase().includes(q) ||
        item.pickupSpotEn.toLowerCase().includes(q)
      );
    });
  }, [mergedProvinces, provinceSearch, regionFilter]);

  const handlePartnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPartnerError(null);
    setPartnerSuccess(null);

    if (!organization.trim() || !email.trim() || !phone.trim() || !message.trim()) {
      setPartnerError(
        isEn
          ? 'Please complete all required partnership fields.'
          : 'Por favor, preencha todos os campos obrigatórios da proposta.'
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setPartnerError(isEn ? 'Enter a valid email address.' : 'Introduza um endereço de email válido.');
      return;
    }

    setPartnerSubmitting(true);
    try {
      await onSubmitPartnership({
        organization: organization.trim(),
        partnerType,
        province,
        email: email.trim(),
        phone: phone.trim(),
        message: message.trim(),
      });
      setPartnerSuccess(
        isEn
          ? `Partnership proposal received for ${organization.trim()} (${province}).`
          : `Proposta de parceria registada para ${organization.trim()} (${province}).`
      );
      setOrganization('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch (err: any) {
      setPartnerError(err?.message || (isEn ? 'Failed to submit proposal.' : 'Falha ao enviar proposta.'));
    } finally {
      setPartnerSubmitting(false);
    }
  };

  const handleAffiliateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAffError(null);
    setAffSuccess(null);

    if (!affName.trim() || !affEmail.trim() || !affPhone.trim() || !affMotivation.trim()) {
      setAffError(
        isEn
          ? 'Please fill in all required affiliate registration fields.'
          : 'Preencha todos os campos obrigatórios para se tornar Afiliado.'
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(affEmail.trim())) {
      setAffError(isEn ? 'Enter a valid email address.' : 'Introduza um endereço de email válido.');
      return;
    }

    setAffSubmitting(true);
    try {
      await onSubmitAffiliate({
        fullName: affName.trim(),
        email: affEmail.trim(),
        phone: affPhone.trim(),
        province: affProvince,
        channel: affChannel,
        socialHandle: affHandle.trim(),
        motivation: affMotivation.trim(),
      });
      setAffSuccess(
        isEn
          ? 'Affiliate registration confirmed! Your referral code is now active below.'
          : 'Inscrição de Afiliado AllvaTronics confirmada! O seu código de afiliado foi gerado ao lado.'
      );
      setAffName('');
      setAffEmail('');
      setAffPhone('');
      setAffHandle('');
      setAffMotivation('');
    } catch (err: any) {
      setAffError(err?.message || (isEn ? 'Failed to register affiliate.' : 'Falha ao registar afiliado.'));
    } finally {
      setAffSubmitting(false);
    }
  };

  const sendStoreAiQuestion = async (overrideText?: string) => {
    const question = (overrideText ?? chatInput).trim();
    if (!question || chatLoading) return;

    const userMsg: StoreChatMsg = {
      id: `${Date.now()}-u`,
      sender: 'user',
      text: question,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    if (!overrideText) setChatInput('');
    setChatLoading(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 25000);

    try {
      const response = await fetch('/api/store-assistant', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ sender: m.sender, text: m.text })),
          language,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.reply) {
        const lower = question.toLowerCase();
        const routeTarget = detectLocalRouteTarget(lower);
        let fallbackReply = isEn
          ? 'AllvaTronics Pro includes: **Schematic/PCB Editor**, **AllvaCreator 3D**, **Store** (explore the provinces AllvaTronics already serves!), **Courses** (Free & Paid), **Affiliates (ALLVA-XXXX)**, **Partnerships**, **Feeds & Chat**, and **Admin**.'
          : 'A AllvaTronics Pro inclui: **Editor Esquemático/PCB**, **AllvaCreator 3D**, **Loja** (conheça as províncias que o serviço AllvaTronics já chegou!), **Cursos** (Grátis e Pagos), **Afiliados (ALLVA-XXXX)**, **Parcerias**, **Feeds & Chat** e **Admin**.';
        if (routeTarget === 'editor') {
          fallbackReply = isEn
            ? 'Go to the **Editor** tab to design schematics, use live **Multimeter / Ammeter / Voltmeter / Oscilloscope** displays, switch to **PCB 2D / 3D**, and export **Gerber / BOM**.'
            : 'Aceda ao **Editor** para desenhar esquemáticos, usar **Multímetro / Amperímetro / Voltímetro / Osciloscópio**, alternar para **PCB 2D / 3D** e exportar **Gerber / BOM**.';
        } else if (routeTarget === 'allvacreator') {
          fallbackReply = isEn
            ? 'Open **AllvaCreator 3D** for realistic grounded modeling. Turn on **Reverse Engineering** to show wiring connections and pin-to-pin guidance.'
            : 'Abra o **AllvaCreator 3D** para modelagem realista. Ative **Engenharia Reversa** para mostrar os fios e orientações pino-a-pino.';
        } else if (routeTarget === 'locations') {
          fallbackReply = isEn
            ? 'Explore the provinces AllvaTronics already serves in **Help & Partnerships → Delivery Locations**!'
            : 'Conheça as províncias que o serviço AllvaTronics já chegou em **Ajuda & Parcerias → Locais & Entrega**!';
        } else if (routeTarget === 'partners') {
          fallbackReply = isEn
            ? 'Submit your school, supplier, hub, or trainer proposal in **Help & Partnerships → Partnerships**!'
            : 'Envie a sua proposta de escola, fornecedor, ponto ou formador em **Ajuda & Parcerias → Parcerias**!';
        } else if (routeTarget === 'affiliate') {
          fallbackReply = isEn
            ? 'Our Affiliate Program gives you code **ALLVA-XXXX** and category commissions. Open **Help & Partnerships → Affiliate**!'
            : 'O Programa de Afiliados gera o seu código **ALLVA-XXXX** e comissões por categoria. Abra **Ajuda & Parcerias → Afiliado**!';
        } else if (routeTarget === 'courses') {
          fallbackReply = isEn
            ? 'Open **Courses** for Free video lessons and Paid trainer-led courses with live rooms.'
            : 'Abra **Cursos** para aulas grátis em vídeo e cursos pagos com chamadas ao vivo.';
        }
        setChatMessages((prev) => [
          ...prev,
          { id: `${Date.now()}-a`, sender: 'ai', text: fallbackReply, createdAt: new Date().toISOString(), routeTarget },
        ]);
        return;
      }

      const detectedTarget = data.routeTarget || detectLocalRouteTarget(`${question} ${data.reply}`);
      setChatMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-a`,
          sender: 'ai',
          text: String(data.reply),
          createdAt: new Date().toISOString(),
          routeTarget: detectedTarget,
        },
      ]);
    } catch (err: any) {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-err`,
          sender: 'ai',
          createdAt: new Date().toISOString(),
          text:
            err?.name === 'AbortError'
              ? isEn
                ? 'The request took too long. Please ask again in a moment.'
                : 'O pedido demorou demasiado. Tente novamente em instantes.'
              : err?.message ||
                (isEn
                  ? 'The AI Assistant is temporarily unavailable. Please try again shortly.'
                  : 'O Assistente IA está temporariamente indisponível. Tente novamente em instantes.'),
        },
      ]);
    } finally {
      window.clearTimeout(timeoutId);
      setChatLoading(false);
      window.setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  const preparedAnswers: Record<string, { text: string; routeTarget: string }> = isEn
    ? {
        'How much are Arduino UNO, ESP32 & Servo SG90?': {
          routeTarget: 'store',
          text: 'Official AllvaTronics prices:\n• Arduino UNO Compatible: 13.500 AOA\n• ESP32 DevKit WROOM-32: 15.850 AOA\n• Servo Motor SG90: 7.000 AOA\nUse the button below to browse the **Store**.',
        },
        'What are the AllvaTronics Lubango HQ contacts?': {
          routeTarget: 'locations',
          text: 'Headquarters: **Lubango, Huíla, Angola**\n• Phone / WhatsApp: +244 946 644 558 | +244 954 847 832\n• Email: allvatronics@gmail.com\n• Social: @allvatronics',
        },
        'Which provinces does AllvaTronics already serve?': {
          routeTarget: 'locations',
          text: 'Explore the provinces AllvaTronics already serves! The list below is updated live by the Admin with exact pickup spots, fees, and ETAs.',
        },
        'How can I join as an AllvaTronics Affiliate?': {
          routeTarget: 'affiliate',
          text: 'Open the **Affiliate** form inside **Help & Partnerships**, fill in your details and submit to receive your personal referral code immediately.',
        },
      }
    : {
        'Quanto custam o Arduino UNO, ESP32 e Servo SG90?': {
          routeTarget: 'store',
          text: 'Preços oficiais da AllvaTronics:\n• Arduino UNO Compatível: 13.500 AOA\n• ESP32 DevKit WROOM-32: 15.850 AOA\n• Servo Motor SG90: 7.000 AOA\nClique abaixo para abrir diretamente a **Loja**.',
        },
        'Quais são os contactos e sede da AllvaTronics?': {
          routeTarget: 'locations',
          text: 'Sede: **Lubango, Huíla, Angola**\n• Telefone / WhatsApp: +244 946 644 558 | +244 954 847 832\n• E-mail: allvatronics@gmail.com\n• Redes sociais: @allvatronics',
        },
        'Em quais províncias a AllvaTronics já chegou?': {
          routeTarget: 'locations',
          text: 'Conheça as províncias que o serviço AllvaTronics já chegou! A lista em **Locais & Entrega** é atualizada em tempo real pelo Admin.',
        },
        'Como funciona o programa Afiliado AllvaTronics?': {
          routeTarget: 'affiliate',
          text: 'Preencha o formulário **Afiliado** nesta aba de **Ajuda & Parcerias**. Ao submeter, recebe imediatamente o seu código pessoal para ganhar comissão em cada venda confirmada.',
        },
      };

  const quickPrompts = Object.keys(preparedAnswers);

  const sendStoreAiQuestionInstant = async (overrideText?: string) => {
    const question = (overrideText ?? chatInput).trim();
    if (!question || chatLoading) return;
    const prepared = preparedAnswers[question];
    if (prepared) {
      const now = Date.now();
      const nowIso = new Date().toISOString();
      setChatMessages((prev) => [
        ...prev,
        { id: `${now}-u`, sender: 'user', text: question, createdAt: nowIso },
        { id: `${now + 1}-a`, sender: 'ai', text: prepared.text, routeTarget: prepared.routeTarget, createdAt: nowIso },
      ]);
      if (!overrideText) setChatInput('');
      window.setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 40);
      return;
    }
    await sendStoreAiQuestion(overrideText);
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#2d2d33] pb-6">
        <div>
          <h1
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-2xl sm:text-3xl font-bold text-white"
          >
            {isEn ? 'Help, Affiliates & Partnerships' : 'Ajuda, Afiliados & Parcerias'}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {isEn
              ? 'Register as an Affiliate, submit institutional partnerships, check nationwide delivery, or drag the round Assistente IA button anywhere on screen.'
              : 'Torne-se Afiliado AllvaTronics, envie parcerias, consulte locais de entrega ou arraste o botão redondo do Assistente IA.'}
          </p>
        </div>

        {/* Sub-navigation Subset */}
        <div className="inline-flex bg-[#16161a] border border-[#2d2d33] rounded-xl p-1 gap-1 overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setSubTab('partners')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'partners'
                ? 'bg-gradient-to-r from-emerald-600 to-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Handshake className="w-4 h-4" />
            <span>{isEn ? 'Partnerships' : 'Parcerias'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('affiliate')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'affiliate'
                ? 'bg-gradient-to-r from-emerald-600 to-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>{isEn ? 'Affiliate' : 'Afiliado AllvaTronics'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('locations')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'locations'
                ? 'bg-gradient-to-r from-emerald-600 to-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <MapPin className="w-4 h-4" />
            <span>{isEn ? 'Nationwide Delivery' : 'Locais & Entrega'}</span>
          </button>
        </div>
      </div>

      {/* Draggable Floating Bounds + Round "Assistente IA" Toggle + Chat Window */}
      <div
        ref={dragBoundsRef}
        className="pointer-events-none fixed inset-3 sm:inset-5 z-40"
      >
        {/* Expandable Assistente IA Chat Window */}
        <AnimatePresence>
          {aiOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 18 }}
              transition={{ type: 'spring', damping: 24, stiffness: 280 }}
              className="pointer-events-auto absolute bottom-20 right-1 sm:right-2 w-[calc(100vw-2rem)] sm:w-[410px] h-[min(510px,72dvh)] bg-[#14141b] border border-emerald-500/40 rounded-2xl shadow-2xl shadow-black/70 flex flex-col overflow-hidden"
            >
              {/* Clean Assistente IA Header (no contact credentials) */}
              <div className="px-4 py-3 bg-[#191922] border-b border-[#2b2b36] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-500 to-indigo-600 flex items-center justify-center text-white shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white leading-tight">
                      {isEn ? 'AI Assistant' : 'Assistente IA'}
                    </h2>
                    <p className="text-[10px] text-emerald-300/80 leading-tight">
                      {isEn ? 'Temporary · clears on close' : 'Temporário · apaga ao fechar'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAiOpen(false)}
                  aria-label={isEn ? 'Close AI Assistant' : 'Fechar Assistente IA'}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#252532] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Chat Messages Area */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3 custom-scrollbar bg-[#0f0f13]">
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs sm:text-sm leading-relaxed ${
                        msg.sender === 'user'
                          ? 'bg-gradient-to-r from-emerald-600 to-indigo-600 text-white'
                          : 'bg-[#17171f] border border-[#2d2d36] text-slate-200'
                      }`}
                    >
                      <div className="prose prose-invert prose-sm max-w-none">
                        <Markdown>{msg.text}</Markdown>
                      </div>
                      {msg.sender === 'ai' && msg.routeTarget && ROUTE_LABELS[msg.routeTarget] && (
                        <button
                          type="button"
                          onClick={() => handleRouteClick(msg.routeTarget!)}
                          className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-300 text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          <span>{isEn ? ROUTE_LABELS[msg.routeTarget].en : ROUTE_LABELS[msg.routeTarget].pt}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                      {msg.createdAt && (
                        <div className={`mt-1 text-[9px] font-mono ${msg.sender === 'user' ? 'text-white/75 text-right' : 'text-slate-500'}`}>
                          {formatChatDateTime(msg.createdAt)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-[#17171f] border border-[#2d2d36] rounded-2xl px-3.5 py-2 text-xs text-emerald-400 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isEn ? 'Thinking...' : 'A preparar indicação...'}</span>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Quick Suggestions Positioned Inside the Bottom of the Chat */}
              <div className="px-3 py-2 bg-[#121218] border-t border-[#262632] flex items-center gap-1.5 overflow-x-auto scrollbar-hide shrink-0">
                {quickPrompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={chatLoading}
                    onClick={() => sendStoreAiQuestionInstant(q)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#191922] hover:bg-[#222230] border border-[#2d2d38] hover:border-emerald-500/50 text-[11px] text-slate-200 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Input Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendStoreAiQuestionInstant();
                }}
                className="p-2.5 border-t border-[#2d2d33] bg-[#14141b] flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Ask the AI Assistant...'
                      : 'Escreva a sua dúvida para o Assistente IA...'
                  }
                  className="flex-1 bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2 text-xs sm:text-sm text-white outline-none"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Draggable Round Floating Toggle Button */}
        <motion.button
          type="button"
          drag
          dragConstraints={dragBoundsRef}
          dragElastic={0.08}
          dragMomentum={false}
          onDragStart={() => {
            draggedRef.current = true;
          }}
          onDragEnd={() => {
            window.setTimeout(() => {
              draggedRef.current = false;
            }, 80);
          }}
          onClick={() => {
            if (draggedRef.current) return;
            setAiOpen((prev) => !prev);
          }}
          whileHover={{ scale: 1.07 }}
          whileTap={{ scale: 0.94 }}
          aria-expanded={aiOpen}
          aria-label={isEn ? 'AI Assistant (drag to move)' : 'Assistente IA (arraste para mover)'}
          title={isEn ? 'Drag or tap: AI Assistant' : 'Arraste ou clique: Assistente IA'}
          className={`pointer-events-auto absolute bottom-2 right-2 w-14 h-14 rounded-full shadow-2xl border-2 flex items-center justify-center cursor-grab active:cursor-grabbing transition-colors ${
            aiOpen
              ? 'bg-gradient-to-br from-indigo-600 to-emerald-500 border-white/40 text-white shadow-indigo-500/40'
              : 'bg-gradient-to-br from-emerald-500 to-indigo-600 border-emerald-300/40 text-white shadow-emerald-500/40'
          }`}
        >
          <Bot className="w-6 h-6" />
        </motion.button>
      </div>

      {/* Sub-view 1: Partnerships Form */}
      {subTab === 'partners' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handlePartnerSubmit}
            className={`${isAdminUser ? 'lg:col-span-7' : 'lg:col-span-12'} bg-[#16161a] border border-[#2d2d33] rounded-2xl p-6 space-y-4`}
          >
            <div>
              <h2 className="text-lg font-semibold text-white">
                {isEn ? 'Partnership Proposal Form' : 'Formulário de Parcerias AllvaTronics'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {isEn
                  ? 'For schools, technical institutes, component distributors, logistics hubs, and maker events.'
                  : 'Para escolas, institutos técnicos, fornecedores, distribuidores provinciais e projetos maker.'}
              </p>
            </div>

            {partnerError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/40 text-xs text-red-300">
                {partnerError}
              </div>
            )}

            {partnerSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{partnerSuccess}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Name / Organization *' : 'Nome ou Instituição *'}
                </label>
                <input
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder={isEn ? 'Ex: Instituto Politécnico / Maker Lab' : 'Ex: Instituto Médio / Oficina Maker'}
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Partnership Category *' : 'Tipo de Parceria *'}
                </label>
                <select
                  value={partnerType}
                  onChange={(e) => setPartnerType(e.target.value)}
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                >
                  <option value="school">{isEn ? 'School / University Lab' : 'Escola / Universidade'}</option>
                  <option value="trainer">{isEn ? 'Course Trainer (Paid Courses & Classes)' : 'Formador (Cursos Pagos & Aulas)'}</option>
                  <option value="supplier">{isEn ? 'Component Supplier' : 'Fornecedor de Componentes'}</option>
                  <option value="logistics">{isEn ? 'Provincial Delivery Hub' : 'Ponto de Entrega Provincial'}</option>
                  <option value="maker_event">{isEn ? 'Robotics / Maker Event' : 'Evento / Clube de Robótica'}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Province *' : 'Província *'}
                </label>
                <select
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                >
                  {ANGOLA_PROVINCES.map((p) => (
                    <option key={p.province} value={p.province}>
                      {p.province}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Email *' : 'E-mail *'}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contacto@exemplo.ao"
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Phone (+244) *' : 'Telemóvel (+244) *'}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+244 946 644 558"
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none font-mono tabular-nums"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {isEn ? 'Proposal Details *' : 'Detalhes da Proposta *'}
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  isEn
                    ? 'Tell us how you would like to partner (volume kits, campus workshops, regional distribution)...'
                    : 'Explique como pretende colaborar (kits académicos, distribuição provincial, oficinas ou fornecimento)...'
                }
                className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none resize-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={partnerSubmitting}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 hover:from-emerald-400 hover:to-indigo-500 disabled:opacity-50 text-white text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer"
            >
              {partnerSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{isEn ? 'Submit Partnership Request' : 'Enviar Proposta de Parceria'}</span>
            </button>
          </form>

          {isAdminUser && (
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-[#16161a] border border-[#2d2d33] rounded-2xl p-6 space-y-3">
                <h3 className="text-base font-semibold text-white">
                  {isEn ? 'Submitted Partnerships' : 'Propostas Registadas no Servidor'}
                </h3>
                {partnerships.length === 0 ? (
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {isEn
                      ? 'No partnership requests registered from this account yet.'
                      : 'Ainda não existem propostas enviadas pela sua conta. Preencha o formulário ao lado para registar.'}
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto custom-scrollbar pr-1">
                    {partnerships.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-3 rounded-xl bg-[#0f0f13] border border-[#24242c] text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white truncate">{entry.organization}</span>
                          <span className="text-emerald-400 shrink-0">{entry.province}</span>
                        </div>
                        <div className="text-slate-400">
                          {entry.partnerType} · {entry.phone}
                        </div>
                        <p className="text-slate-300 line-clamp-2">{entry.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-view 2: AllvaTronics Affiliate Program */}
      {subTab === 'affiliate' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleAffiliateSubmit}
            className="lg:col-span-7 bg-[#16161a] border border-[#2d2d33] rounded-2xl p-6 space-y-4"
          >
            <div>
              <h2 className="text-lg font-semibold text-white">
                {isEn ? 'Become an AllvaTronics Affiliate' : 'Programa Afiliado AllvaTronics'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {isEn
                  ? 'Recommend components, robotics kits, and prototyping tools to students and makers and receive your personal referral code.'
                  : 'Divulgue componentes, kits de robótica e prototipagem junto de estudantes, criadores e escolas e obtenha o seu código de afiliado.'}
              </p>
            </div>

            {affError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/40 text-xs text-red-300">
                {affError}
              </div>
            )}

            {affSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{affSuccess}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Full Name *' : 'Nome Completo *'}
                </label>
                <input
                  type="text"
                  value={affName}
                  onChange={(e) => setAffName(e.target.value)}
                  placeholder={isEn ? 'Your full name' : 'O seu nome completo'}
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Province *' : 'Província *'}
                </label>
                <select
                  value={affProvince}
                  onChange={(e) => setAffProvince(e.target.value)}
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                >
                  {ANGOLA_PROVINCES.map((p) => (
                    <option key={p.province} value={p.province}>
                      {p.province}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Email *' : 'E-mail *'}
                </label>
                <input
                  type="email"
                  value={affEmail}
                  onChange={(e) => setAffEmail(e.target.value)}
                  placeholder="seu@email.ao"
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Phone (+244) *' : 'Telemóvel (+244) *'}
                </label>
                <input
                  type="tel"
                  value={affPhone}
                  onChange={(e) => setAffPhone(e.target.value)}
                  placeholder="+244 923 000 000"
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none font-mono"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Primary Channel *' : 'Canal de Divulgação *'}
                </label>
                <select
                  value={affChannel}
                  onChange={(e) => setAffChannel(e.target.value)}
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                >
                  <option value="instagram">Instagram / TikTok</option>
                  <option value="youtube">YouTube / Tutoriais</option>
                  <option value="university">{isEn ? 'Campus / School Community' : 'Comunidade Universitária / Escolar'}</option>
                  <option value="workshop">{isEn ? 'Repair Bench / Maker Group' : 'Oficina / Clube Maker'}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Social Handle or Page' : 'Perfil / Página (@usuario)'}
                </label>
                <input
                  type="text"
                  value={affHandle}
                  onChange={(e) => setAffHandle(e.target.value)}
                  placeholder="@oseuperfil"
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {isEn ? 'How will you promote AllvaTronics? *' : 'Como pretende divulgar a AllvaTronics? *'}
              </label>
              <textarea
                rows={3}
                value={affMotivation}
                onChange={(e) => setAffMotivation(e.target.value)}
                placeholder={
                  isEn
                    ? 'Ex: Arduino & IoT tutorials, university student groups, or electronics repair community...'
                    : 'Ex: Tutoriais de Arduino/ESP32, grupos académicos no Lubango/Luanda ou workshops práticos...'
                }
                className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none resize-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={affSubmitting}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 hover:from-emerald-400 hover:to-indigo-500 disabled:opacity-50 text-white text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer"
            >
              {affSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
              <span>{isEn ? 'Join Affiliate Program' : 'Inscrever-me como Afiliado'}</span>
            </button>
          </form>

          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#16161a] border border-[#2d2d33] rounded-2xl p-6 space-y-3">
              <h3 className="text-base font-semibold text-white">
                {isEn ? 'Your Affiliate Registrations' : 'Os Seus Registos de Afiliado'}
              </h3>
              {affiliates.length === 0 ? (
                <p className="text-xs text-slate-400 leading-relaxed">
                  {isEn
                    ? 'Complete the registration form to generate your AllvaTronics Affiliate code.'
                    : 'Preencha o formulário ao lado para gerar o seu código de Afiliado AllvaTronics na base de dados.'}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto custom-scrollbar pr-1">
                  {affiliates.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3.5 rounded-xl bg-[#0f0f13] border border-emerald-500/30 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white truncate">{entry.fullName}</span>
                        <span className="font-mono font-bold text-emerald-400 shrink-0">
                          {entry.affiliateCode}
                        </span>
                      </div>
                      <div className="text-slate-400">
                        {entry.channel} · {entry.province} {entry.socialHandle ? `· ${entry.socialHandle}` : ''}
                      </div>
                      <p className="text-slate-300 line-clamp-2">{entry.motivation}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sub-view 3: Nationwide Help & Locations */}
      {subTab === 'locations' && (
        <div className="space-y-6">
          <div className="bg-[#16161a] border border-[#2d2d33] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">
                  {isEn
                    ? 'Explore the provinces AllvaTronics already serves!'
                    : 'Conheça as províncias que o serviço AllvaTronics já chegou!'}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isEn
                    ? 'Dispatched from our Lubango headquarters to the active provinces listed below.'
                    : 'Expedição a partir da sede no Lubango (Huíla) para as províncias ativas listadas abaixo.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px]">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={provinceSearch}
                  onChange={(e) => setProvinceSearch(e.target.value)}
                  placeholder={isEn ? 'Search province or city...' : 'Filtrar província ou cidade...'}
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl pl-9 pr-3 py-2 text-xs text-white outline-none"
                />
              </div>

              {(['all', 'Norte', 'Centro', 'Sul', 'Leste'] as const).map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setRegionFilter(reg)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    regionFilter === reg
                      ? 'bg-indigo-600 text-white'
                      : 'bg-[#0f0f13] border border-[#2d2d33] text-slate-400 hover:text-white'
                  }`}
                >
                  {reg === 'all' ? (isEn ? 'All' : 'Todas') : reg}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProvinces.map((hub) => (
              <div
                key={hub.province}
                className="p-5 rounded-2xl bg-[#16161a] border border-[#2d2d33] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-white">{hub.province}</div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-emerald-400">
                    {formatKZ(hub.shippingKz)}
                  </span>
                </div>
                <div className="text-xs text-indigo-300 font-medium">
                  {hub.hubCity} · {hub.region}
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {isEn ? hub.pickupSpotEn : hub.pickupSpotPt}
                </p>
                <div className="pt-2 border-t border-[#24242c] text-[11px] text-slate-300">
                  {isEn ? 'Estimated delivery: ' : 'Prazo estimado: '}
                  <span className="font-semibold text-white">
                    {isEn ? hub.deliveryEtaEn : hub.deliveryEtaPt}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#16161a] border border-[#2d2d33] rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <HelpCircle className="w-4 h-4 text-emerald-400" />
              <span>{isEn ? 'Support & Direct Contact' : 'Indicações Rápidas & Contactos'}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-300">
              <div className="p-3.5 rounded-xl bg-[#0f0f13] border border-[#24242c]">
                <div className="font-semibold text-white mb-1">Lubango · Huíla</div>
                {ALLVATRONICS_COMPANY_INFO.phones.join(' / ')} · {ALLVATRONICS_COMPANY_INFO.email}
              </div>
              <div className="p-3.5 rounded-xl bg-[#0f0f13] border border-[#24242c]">
                <div className="font-semibold text-white mb-1">
                  {isEn ? 'Bench Verification' : 'Testes em Bancada'}
                </div>
                {isEn
                  ? 'Microcontrollers, sensors, and relays are bench-verified prior to dispatch.'
                  : 'Todos os microcontroladores, módulos e sensores são verificados em bancada antes do envio.'}
              </div>
              <div className="p-3.5 rounded-xl bg-[#0f0f13] border border-[#24242c]">
                <div className="font-semibold text-white mb-1">
                  {isEn ? 'Payment Methods' : 'Métodos de Pagamentos'}
                </div>
                {isEn
                  ? 'Multicaixa Express or Bank Transfer (IBAN).'
                  : 'Multicaixa Express e Transferência Bancária (IBAN).'}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
