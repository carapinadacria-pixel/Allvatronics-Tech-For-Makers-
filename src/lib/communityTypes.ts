export type AdminRole = 'super_admin' | 'admin' | 'formador' | 'user';

export type InvoicePaymentMethod = 'express' | 'iban_atlantico' | 'iban_bai';

export interface InvoiceLineItem {
  name: string;
  description?: string;
  quantity: number;
  unitPriceKz: number;
  lineTotalKz: number;
}

export interface PaymentBankCoordinate {
  title: string;
  label: string;
  numberLabel: string;
  numberValue: string;
  holder: string;
}

export type PaymentBankSettings = Record<InvoicePaymentMethod, PaymentBankCoordinate>;

export interface ProvinceDeliverySetting {
  province: string;
  region: 'Norte' | 'Centro' | 'Sul' | 'Leste';
  hubCity: string;
  pickupSpotPt: string;
  pickupSpotEn: string;
  deliveryEtaPt: string;
  deliveryEtaEn: string;
  shippingKz: number;
}

export interface PublicUserProfile {
  userId: string;
  displayName: string;
  bio: string;
  photoDataUrl: string;
  phoneNumber?: string;
  phoneVisible?: boolean;
}

export interface OrderInvoiceData {
  invoiceNumber: string;
  invoiceType: 'store' | 'course';
  createdAt: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  province: string;
  address?: string;
  pickupPointLabel?: string;
  paymentMethod: InvoicePaymentMethod;
  bankSnapshot?: PaymentBankCoordinate;
  items: InvoiceLineItem[];
  subtotalKz: number;
  shippingKz: number;
  totalKz: number;
  courseId?: string;
  trainerName?: string;
  notes?: string;
}

export interface CourseVideoItem {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  durationLabel?: string;
  addedByEmail: string;
  addedByName: string;
  createdAt: string;
}

export interface CourseExerciseQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface CourseExerciseItem {
  id: string;
  title: string;
  prompt: string;
  kind: 'quiz' | 'practical';
  questions?: CourseExerciseQuestion[];
  addedByEmail: string;
  addedByName: string;
  createdAt: string;
}

export interface PaidCourseRecord {
  id: string;
  title: string;
  areaId: string;
  areaLabel: string;
  description: string;
  levelLabel: string;
  durationLabel: string;
  priceKz: number;
  trainerEmail: string;
  trainerName: string;
  trainerPhotoUrl?: string;
  coverImageUrl?: string;
  videos: CourseVideoItem[];
  exercises: CourseExerciseItem[];
  createdAt: string;
  updatedAt: string;
}

export interface CourseEnrollmentRecord {
  id: string;
  courseId: string;
  courseTitle: string;
  userId: string;
  userEmail: string;
  userName: string;
  userPhone: string;
  province: string;
  paymentMethod: InvoicePaymentMethod;
  invoiceNumber: string;
  amountKz: number;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface TrainerAppointmentRecord {
  id: string;
  courseId: string;
  courseTitle: string;
  trainerEmail: string;
  trainerName: string;
  studentUserId: string;
  studentEmail: string;
  studentName: string;
  preferredDate: string;
  preferredTime: string;
  mode: 'voz' | 'video' | 'conferencia';
  topic: string;
  initiatedByRole?: 'student' | 'formador';
  targetScope?: 'single' | 'all' | 'selected';
  invitedUserIds?: string[];
  invitedNames?: string[];
  status: 'requested' | 'confirmed' | 'declined';
  trainerNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FreeCourseLevelProgress {
  courseId: string;
  levelId: string;
  score: number;
  totalQuestions: number;
  completedAt: string;
}

export interface MaintenanceState {
  enabled: boolean;
  messagePt: string;
  messageEn: string;
  updatedBy: string;
  updatedAt: string;
}

export interface AdminRecord {
  email: string;
  role: 'super_admin' | 'admin' | 'formador';
  addedBy: string;
  addedAt: string;
}

export interface TrackedUser {
  userId: string;
  email: string;
  displayName: string;
  bio?: string;
  photoDataUrl?: string;
  role: AdminRole;
  banned?: boolean;
  lastSeenAt: string;
  lastLoginAt?: string;
  createdAt: string;
  isIncomplete?: boolean;
}

export interface CommunityFeedComment {
  id: string;
  userId: string;
  email: string;
  authorName: string;
  photoDataUrl?: string;
  text: string;
  flagged?: boolean;
  createdAt: string;
}

export interface CommunityFeedPost {
  id: string;
  authorEmail: string;
  authorName: string;
  authorPhoto?: string;
  title: string;
  caption: string;
  imageUrl: string;
  videoUrl?: string;
  category: string;
  likes: string[];
  comments: CommunityFeedComment[];
  createdAt: string;
}

export interface ChatGroup {
  id: string;
  namePt: string;
  nameEn: string;
  descriptionPt: string;
  descriptionEn: string;
  category: string;
  createdBy: string;
  createdAt: string;
  isSystem?: boolean;
}

export interface ChatMessage {
  id: string;
  groupId: string;
  userId: string;
  email: string;
  authorName: string;
  photoDataUrl?: string;
  text: string;
  imageUrl?: string;
  caption?: string;
  censored?: boolean;
  isSystem?: boolean;
  createdAt: string;
}

export interface GroupMemberPresence {
  userId: string;
  email: string;
  displayName: string;
  photoDataUrl?: string;
  role: AdminRole;
  activeGroupId: string;
  online: boolean;
  lastSeenAt: string;
}

export interface ModerationReport {
  id: string;
  type: 'user_report' | 'anti_obscenity';
  targetType: 'chat_message' | 'feed_comment' | 'user' | 'feed_post';
  targetId: string;
  groupId?: string;
  reportedUserId: string;
  reportedEmail?: string;
  reportedName: string;
  reporterUserId: string;
  reporterEmail?: string;
  reporterName: string;
  reason: string;
  excerpt: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface SupportMessage {
  id: string;
  senderRole: 'user' | 'admin' | 'ai';
  senderName: string;
  text: string;
  createdAt: string;
}

export interface SupportThread {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  status: 'open' | 'resolved';
  messages: SupportMessage[];
  unreadForAdmin: number;
  unreadForUser: number;
  createdAt: string;
  updatedAt: string;
}

export interface EditableProductOverride {
  skuRef?: string;
  namePt?: string;
  nameEn?: string;
  category?: string;
  categoryLabelPt?: string;
  categoryLabelEn?: string;
  priceKz?: number;
  imageUrl?: string;
  shortCaptionPt?: string;
  shortCaptionEn?: string;
  specs?: string[];
  variants?: Array<{ label: string; priceKz?: number }>;
  stockCount?: number;
  inStock?: boolean;
  hidden?: boolean;
  affiliateCommissionPct?: number;
}

export interface AffiliateSaleLineItem {
  productId: string;
  skuRef: string;
  productName: string;
  category: string;
  quantity: number;
  unitPriceKz: number;
  lineTotalKz: number;
  commissionPct: number;
  commissionKz: number;
}

export interface AffiliateSaleReport {
  id: string;
  saleNumber: string;
  affiliateId: string;
  affiliateCode: string;
  affiliateUserId: string;
  affiliateName: string;
  affiliatePhone: string;
  affiliateEmail: string;
  affiliateProvince: string;
  affiliateChannel: string;
  buyerName?: string;
  buyerPhone?: string;
  notes?: string;
  items: AffiliateSaleLineItem[];
  totalQuantity: number;
  totalSaleKz: number;
  totalCommissionKz: number;
  createdAt: string;
}

export const DEFAULT_CATEGORY_COMMISSIONS: Record<string, number> = {
  resistives: 5,
  capacitors: 5,
  leds_displays: 7,
  semiconductors_ics: 8,
  mcu_sensors: 10,
  boards_cables_kits: 12,
};

export const DEFAULT_BANK_SETTINGS: PaymentBankSettings = {
  express: {
    title: 'Multicaixa Express',
    label: 'Express',
    numberLabel: 'Nº Express',
    numberValue: '975 341 864',
    holder: 'GABRIEL ARIEL ÁLVARO GARCIA',
  },
  iban_atlantico: {
    title: 'Transferência Bancária — Banco Atlântico',
    label: 'Banco Atlântico',
    numberLabel: 'IBAN',
    numberValue: '0055 0000 4452 9750 1014 4',
    holder: 'GABRIEL ARIEL ÁLVARO GARCIA',
  },
  iban_bai: {
    title: 'Transferência Bancária — Banco Angolano de Investimentos (BAI)',
    label: 'BAI',
    numberLabel: 'IBAN',
    numberValue: '0040 0000 9886 0643 1014 1',
    holder: 'GABRIEL ARIEL ÁLVARO GARCIA',
  },
};

export const DEFAULT_PROVINCE_DELIVERY_SETTINGS: ProvinceDeliverySetting[] = [
  {
    province: 'Huíla',
    region: 'Sul',
    hubCity: 'Lubango (Sede AllvaTronics)',
    pickupSpotPt: 'Sede AllvaTronics Lubango · Levantamento e entrega local gratuita',
    pickupSpotEn: 'AllvaTronics HQ Lubango · Free local pickup and delivery',
    deliveryEtaPt: 'Mesmo dia em Lubango',
    deliveryEtaEn: 'Same day in Lubango',
    shippingKz: 0,
  },
  {
    province: 'Namibe',
    region: 'Sul',
    hubCity: 'Moçâmedes',
    pickupSpotPt: 'Ponto de Apoio Moçâmedes · Envio rápido a partir da Huíla',
    pickupSpotEn: 'Moçâmedes Support Point · Fast dispatch from Huíla',
    deliveryEtaPt: '24 a 48h úteis',
    deliveryEtaEn: '24–48 business hours',
    shippingKz: 2500,
  },
  {
    province: 'Cunene',
    region: 'Sul',
    hubCity: 'Ondjiva (Cuanhama)',
    pickupSpotPt: 'Encomenda Regional Ondjiva Centro (rota Sul)',
    pickupSpotEn: 'Ondjiva Central Regional Courier (Southern route)',
    deliveryEtaPt: '2 a 3 dias úteis',
    deliveryEtaEn: '2–3 business days',
    shippingKz: 2500,
  },
  {
    province: 'Luanda',
    region: 'Norte',
    hubCity: 'Ingombota / Talatona / Kilamba',
    pickupSpotPt: 'Ponto Parceiro Luanda com distribuição metropolitana',
    pickupSpotEn: 'Luanda Partner Hub with metropolitan courier',
    deliveryEtaPt: '2 a 3 dias úteis',
    deliveryEtaEn: '2–3 business days',
    shippingKz: 3500,
  },
  {
    province: 'Icolo e Bengo',
    region: 'Norte',
    hubCity: 'Catete',
    pickupSpotPt: 'Ponto Parceiro Catete · Nova Província Icolo e Bengo',
    pickupSpotEn: 'Catete Partner Point · Icolo e Bengo Province',
    deliveryEtaPt: '2 a 4 dias úteis',
    deliveryEtaEn: '2–4 business days',
    shippingKz: 3500,
  },
  {
    province: 'Bengo',
    region: 'Norte',
    hubCity: 'Caxito',
    pickupSpotPt: 'Ponto Parceiro Caxito Centro · Envio nacional',
    pickupSpotEn: 'Caxito Central Partner Point · National courier',
    deliveryEtaPt: '3 a 4 dias úteis',
    deliveryEtaEn: '3–4 business days',
    shippingKz: 3500,
  },
  {
    province: 'Benguela',
    region: 'Centro',
    hubCity: 'Benguela & Lobito',
    pickupSpotPt: 'Hub Regional Lobito & Ponto Benguela Cidade',
    pickupSpotEn: 'Lobito Regional Hub & Benguela City Pickup Point',
    deliveryEtaPt: '2 a 3 dias úteis',
    deliveryEtaEn: '2–3 business days',
    shippingKz: 3500,
  },
  {
    province: 'Huambo',
    region: 'Centro',
    hubCity: 'Huambo Cidade',
    pickupSpotPt: 'Ponto Universitário Cidade Alta · Levantamento e entrega local',
    pickupSpotEn: 'Cidade Alta University Point · Pickup & local courier',
    deliveryEtaPt: '2 a 3 dias úteis',
    deliveryEtaEn: '2–3 business days',
    shippingKz: 3500,
  },
  {
    province: 'Bié',
    region: 'Centro',
    hubCity: 'Cuito',
    pickupSpotPt: 'Agência Parceira Cuito Centro',
    pickupSpotEn: 'Cuito Central Partner Desk',
    deliveryEtaPt: '3 a 4 dias úteis',
    deliveryEtaEn: '3–4 business days',
    shippingKz: 3500,
  },
  {
    province: 'Cuanza Sul',
    region: 'Centro',
    hubCity: 'Sumbe & Porto Amboim',
    pickupSpotPt: 'Ponto Parceiro Sumbe Marginal & Porto Amboim',
    pickupSpotEn: 'Sumbe Marginal & Porto Amboim Partner Point',
    deliveryEtaPt: '2 a 4 dias úteis',
    deliveryEtaEn: '2–4 business days',
    shippingKz: 3500,
  },
  {
    province: 'Cuanza Norte',
    region: 'Norte',
    hubCity: 'Cazengo (Ndalatando)',
    pickupSpotPt: 'Ponto de Entrega Ndalatando Centro',
    pickupSpotEn: 'Ndalatando Central Delivery Point',
    deliveryEtaPt: '3 a 4 dias úteis',
    deliveryEtaEn: '3–4 business days',
    shippingKz: 4500,
  },
  {
    province: 'Cabinda',
    region: 'Norte',
    hubCity: 'Cabinda Cidade',
    pickupSpotPt: 'Despacho Aéreo / Encomenda Expressa Cabinda Centro',
    pickupSpotEn: 'Air Express & Cabinda Center Pickup Point',
    deliveryEtaPt: '3 a 5 dias úteis',
    deliveryEtaEn: '3–5 business days',
    shippingKz: 4500,
  },
  {
    province: 'Zaire',
    region: 'Norte',
    hubCity: 'Mbanza Kongo & Soyo',
    pickupSpotPt: 'Ponto Parceiro Mbanza Kongo & Soyo',
    pickupSpotEn: 'Mbanza Kongo & Soyo Partner Pickup',
    deliveryEtaPt: '3 a 5 dias úteis',
    deliveryEtaEn: '3–5 business days',
    shippingKz: 4500,
  },
  {
    province: 'Uíge',
    region: 'Norte',
    hubCity: 'Uíge Cidade',
    pickupSpotPt: 'Ponto de Levantamento Central Uíge',
    pickupSpotEn: 'Uíge Central Pickup Point',
    deliveryEtaPt: '3 a 5 dias úteis',
    deliveryEtaEn: '3–5 business days',
    shippingKz: 4500,
  },
  {
    province: 'Malanje',
    region: 'Norte',
    hubCity: 'Malanje Cidade',
    pickupSpotPt: 'Ponto Parceiro Malanje Centro',
    pickupSpotEn: 'Malanje Central Partner Point',
    deliveryEtaPt: '3 a 5 dias úteis',
    deliveryEtaEn: '3–5 business days',
    shippingKz: 4500,
  },
  {
    province: 'Cubango',
    region: 'Sul',
    hubCity: 'Menongue',
    pickupSpotPt: 'Ponto de Entrega Menongue Centro · Província do Cubango',
    pickupSpotEn: 'Menongue Central Delivery Point · Cubango Province',
    deliveryEtaPt: '3 a 4 dias úteis',
    deliveryEtaEn: '3–4 business days',
    shippingKz: 4500,
  },
  {
    province: 'Cuando',
    region: 'Leste',
    hubCity: 'Mavinga',
    pickupSpotPt: 'Ponto de Coordenação Regional Mavinga · Nova Província Cuando',
    pickupSpotEn: 'Mavinga Regional Point · Cuando Province',
    deliveryEtaPt: '4 a 6 dias úteis',
    deliveryEtaEn: '4–6 business days',
    shippingKz: 4500,
  },
  {
    province: 'Lunda Norte',
    region: 'Leste',
    hubCity: 'Dundo',
    pickupSpotPt: 'Despacho Expresso Dundo Centro',
    pickupSpotEn: 'Dundo Central Express Dispatch',
    deliveryEtaPt: '4 a 6 dias úteis',
    deliveryEtaEn: '4–6 business days',
    shippingKz: 4500,
  },
  {
    province: 'Lunda Sul',
    region: 'Leste',
    hubCity: 'Saurimo',
    pickupSpotPt: 'Ponto Parceiro Saurimo Centro',
    pickupSpotEn: 'Saurimo Central Partner Point',
    deliveryEtaPt: '4 a 6 dias úteis',
    deliveryEtaEn: '4–6 business days',
    shippingKz: 4500,
  },
  {
    province: 'Moxico',
    region: 'Leste',
    hubCity: 'Luena',
    pickupSpotPt: 'Agência Parceira Luena Centro',
    pickupSpotEn: 'Luena Central Partner Desk',
    deliveryEtaPt: '4 a 6 dias úteis',
    deliveryEtaEn: '4–6 business days',
    shippingKz: 4500,
  },
  {
    province: 'Moxico Leste',
    region: 'Leste',
    hubCity: 'Cazombo',
    pickupSpotPt: 'Ponto de Apoio Regional Cazombo · Nova Província Moxico Leste',
    pickupSpotEn: 'Cazombo Regional Support Point · Moxico Leste Province',
    deliveryEtaPt: '5 a 7 dias úteis',
    deliveryEtaEn: '5–7 business days',
    shippingKz: 4500,
  },
];

export const SUPER_ADMIN_EMAIL = 'weyaalberto27@gmail.com';
export const SUPER_ADMIN_EMAILS = [
  'weyaalberto27@gmail.com',
  'carapinadacria@gmail.com',
] as const;

export function isSuperAdminEmail(email?: string | null): boolean {
  const norm = String(email || '').trim().toLowerCase();
  return Boolean(norm && (SUPER_ADMIN_EMAILS as readonly string[]).includes(norm));
}

export const DEFAULT_CHAT_GROUPS: ChatGroup[] = [
  {
    id: 'geral',
    namePt: 'Geral',
    nameEn: 'General',
    descriptionPt: 'Chat público geral da comunidade AllvaTronics Tech For Makers.',
    descriptionEn: 'Public general chat for the AllvaTronics Tech For Makers community.',
    category: 'Comunidade',
    createdBy: 'AllvaTronics',
    createdAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
  },
  {
    id: 'robotica',
    namePt: 'Robótica',
    nameEn: 'Robotics',
    descriptionPt: 'Braços robóticos, cinemática, servos, chassis e controlo.',
    descriptionEn: 'Robotic arms, kinematics, servos, chassis, and control.',
    category: 'Engenharia',
    createdBy: 'AllvaTronics',
    createdAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
  },
  {
    id: 'programacao',
    namePt: 'Programação',
    nameEn: 'Programming',
    descriptionPt: 'C/C++, Python, JavaScript, firmware embarcado e APIs.',
    descriptionEn: 'C/C++, Python, JavaScript, embedded firmware, and APIs.',
    category: 'Software',
    createdBy: 'AllvaTronics',
    createdAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
  },
  {
    id: 'design-motion',
    namePt: 'Design Gráfico & Motion Design',
    nameEn: 'Graphic & Motion Design',
    descriptionPt: 'Identidade visual, UI/UX, vídeo, animação e modelagem criativa.',
    descriptionEn: 'Visual identity, UI/UX, video, animation, and creative modeling.',
    category: 'Criativo',
    createdBy: 'AllvaTronics',
    createdAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
  },
  {
    id: 'automacao',
    namePt: 'Automação',
    nameEn: 'Automation',
    descriptionPt: 'Domótica, relés, sensores industriais, CLP e controlo.',
    descriptionEn: 'Home automation, relays, industrial sensors, PLC, and control.',
    category: 'Indústria',
    createdBy: 'AllvaTronics',
    createdAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
  },
  {
    id: 'electronica',
    namePt: 'Electrónica',
    nameEn: 'Electronics',
    descriptionPt: 'Circuitos, esquemáticos, design PCB, fontes e diagnóstico.',
    descriptionEn: 'Circuits, schematics, PCB design, power supplies, and debugging.',
    category: 'Hardware',
    createdBy: 'AllvaTronics',
    createdAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
  },
  {
    id: 'redes',
    namePt: 'Redes & Telecomunicações',
    nameEn: 'Networking & Telecom',
    descriptionPt: 'Wi-Fi, LoRa, Bluetooth, TCP/IP, routers e servidores.',
    descriptionEn: 'Wi-Fi, LoRa, Bluetooth, TCP/IP, routers, and servers.',
    category: 'Conectividade',
    createdBy: 'AllvaTronics',
    createdAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
  },
  {
    id: 'iot-ia',
    namePt: 'IoT & Inteligência Artificial',
    nameEn: 'IoT & Artificial Intelligence',
    descriptionPt: 'ESP32, sensores conectados, visão computacional e IA aplicada.',
    descriptionEn: 'ESP32, connected sensors, computer vision, and applied AI.',
    category: 'Ciência & Tech',
    createdBy: 'AllvaTronics',
    createdAt: '2026-01-01T00:00:00.000Z',
    isSystem: true,
  },
];
