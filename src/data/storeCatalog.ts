import arduinoImg from '../assets/images/store_arduino_uno_1798141279803.jpg';
import esp32Img from '../assets/images/store_esp32_wifi_1798141279684.jpg';
import makerKitImg from '../assets/images/store_maker_kit_1798141279395.jpg';
import sensorOledImg from '../assets/images/store_sensor_oled_1798141279575.jpg';
import solderingKitImg from '../assets/images/store_soldering_kit_1798141279971.jpg';

export type StoreCategory =
  | 'all'
  | 'resistives'
  | 'capacitors'
  | 'leds_displays'
  | 'semiconductors_ics'
  | 'mcu_sensors'
  | 'boards_cables_kits';

export type ProductVisualKind =
  | 'resistor'
  | 'potentiometer'
  | 'capacitor'
  | 'led'
  | 'display'
  | 'diode'
  | 'transistor'
  | 'ic'
  | 'mcu'
  | 'sensor'
  | 'gas'
  | 'relay'
  | 'servo'
  | 'buzzer'
  | 'button'
  | 'breadboard'
  | 'cable'
  | 'kit';

export interface ProductVariantOption {
  label: string;
  priceKz?: number;
}

export interface ProductReviewNote {
  id: string;
  userId?: string;
  author: string;
  province: string;
  comment: string;
  createdAt: string;
}

export interface StoreProduct {
  id: string;
  skuRef?: string;
  namePt: string;
  nameEn: string;
  category: Exclude<StoreCategory, 'all'>;
  categoryLabelPt: string;
  categoryLabelEn: string;
  priceKz: number;
  imageUrl?: string;
  fallbackVisual: ProductVisualKind;
  shortCaptionPt: string;
  shortCaptionEn: string;
  specs: string[];
  variants?: ProductVariantOption[];
  catalogPage: number;
  stockCount?: number;
  inStock?: boolean;
  hidden?: boolean;
  isCustom?: boolean;
  affiliateCommissionPct?: number;
}

export interface AngolaProvinceHub {
  province: string;
  region: 'Norte' | 'Centro' | 'Sul' | 'Leste';
  hubCity: string;
  pickupSpotPt: string;
  pickupSpotEn: string;
  deliveryEtaPt: string;
  deliveryEtaEn: string;
  shippingKz: number;
}

export const ALLVATRONICS_COMPANY_INFO = {
  brand: 'AllvaTronics',
  tagline: 'Tech For Makers',
  headquartersPt: 'Lubango. Huila . Angola',
  headquartersEn: 'Lubango. Huila . Angola',
  phones: ['+244 946 644 558', '+244 954 847 832'],
  email: 'allvatronics@gmail.com',
  facebookUrl: 'https://www.facebook.com/profile.php?id=61578456242183',
  socialHandle: '@allvatronics',
  whoWeArePt:
    'A AllvaTronics é uma empresa angolana de base tecnológica, sediada no Lubango, Huíla, dedicada a tornar a tecnologia mais acessível em Angola. Actuamos nas áreas de electrónica, automação, programação, IoT, robótica e desenvolvimento de soluções tecnológicas.',
  whoWeAreEn:
    'AllvaTronics is an Angolan technology company headquartered in Lubango, Huíla, dedicated to making technology accessible across Angola in electronics, automation, programming, IoT, robotics, and custom engineering solutions.',
  whatWeSupplyPt:
    'Fornecemos uma ampla variedade de componentes e materiais tecnológicos essenciais para o desenvolvimento de projectos, incluindo componentes electrónicos básicos, microcontroladores, sensores, módulos, ferramentas, kits educacionais e outros equipamentos.',
  whatWeSupplyEn:
    'We supply a wide range of electronic components, microcontrollers, sensors, modules, bench tools, educational kits, and prototyping hardware.',
  targetAudiencePt: [
    'Estudantes',
    'Técnicos',
    'Engenheiros',
    'Instituições de ensino',
    'Empresas e indústrias',
    'Startups e empreendedores',
    'Entusiastas da tecnologia',
  ],
  targetAudienceEn: [
    'Students',
    'Technicians',
    'Engineers',
    'Educational institutions',
    'Companies & industries',
    'Startups & entrepreneurs',
    'Technology enthusiasts',
  ],
  servicesPt: [
    'Fornecimento de componentes e materiais electrónicos',
    'Desenvolvimento e prototipagem de projectos',
    'Design e desenvolvimento de PCB',
    'Programação de microcontroladores',
    'Automação residencial e industrial',
    'Soluções de IoT (Internet das Coisas)',
    'Consultoria e assistência técnica',
    'Formação e apoio em projectos académicos, profissionais e de inovação',
  ],
  servicesEn: [
    'Electronic components & hardware supply',
    'Project engineering & rapid prototyping',
    'PCB design & manufacturing prep',
    'Microcontroller firmware programming',
    'Home & industrial automation',
    'IoT (Internet of Things) solutions',
    'Technical consulting & assistance',
    'Training & support for academic, professional, and innovation projects',
  ],
};

export function formatKZ(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formatted} AOA`;
}

// Verified Wikimedia Commons photography + generated assets; every item also has rich SVG schematic fallback
const WIKI = {
  potentiometer:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Electronic-Component-Potentiometer.jpg/330px-Electronic-Component-Potentiometer.jpg',
  resistor:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Electronic-Axial-Lead-Resistors-Array.png/330px-Electronic-Axial-Lead-Resistors-Array.png',
  ldr: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/LDR_1480405_6_7_HDR_Enhancer_1.jpg/330px-LDR_1480405_6_7_HDR_Enhancer_1.jpg',
  electrolyticCap:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f6/Electrolytic_capacitors-P1090328.JPG/640px-Electrolytic_capacitors-P1090328.JPG',
  variableCap:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Variable_Capacitor.jpg/330px-Variable_Capacitor.jpg',
  ceramicCap:
    'https://upload.wikimedia.org/wikipedia/commons/9/9d/Ceramic_disc_capacitor.png',
  led: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/RGB-%D1%81%D0%B2%D0%B5%D1%82%D0%BE%D0%B4%D0%B8%D0%BE%D0%B4_%D1%87%D0%B5%D1%82%D1%8B%D1%80%D0%B5%D1%85%D0%BA%D0%BE%D0%BD%D1%82%D0%B0%D0%BA%D1%82%D0%BD%D1%8B%D0%B9_f002.jpg/330px-RGB-%D1%81%D0%B2%D0%B5%D1%82%D0%BE%D0%B4%D0%B8%D0%BE%D0%B4_%D1%87%D0%B5%D1%82%D1%8B%D1%80%D0%B5%D1%85%D0%BA%D0%BE%D0%BD%D1%82%D0%B0%D0%BA%D1%82%D0%BD%D1%8B%D0%B9_f002.jpg',
  sevenSeg:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Digital_clock_changing_numbers.jpg/330px-Digital_clock_changing_numbers.jpg',
  photodiode:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Fotodio.jpg/330px-Fotodio.jpg',
  ledStrip:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/27/Passenger_Experience_Week_2018%2C_Hamburg_%281X7A3748%29.jpg/330px-Passenger_Experience_Week_2018%2C_Hamburg_%281X7A3748%29.jpg',
  diode1n4007:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/1N4007_Diode_1480378_79_80_HDR_Enhancer_cr.jpg/640px-1N4007_Diode_1480378_79_80_HDR_Enhancer_cr.jpg',
  transistors:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Transbauformen.jpg/330px-Transbauformen.jpg',
  reg78xx:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/D-Link_DES-1024R%2B_-_power_supply_unit_-_STMicroelectronics_L7812CV-92032.jpg/640px-D-Link_DES-1024R%2B_-_power_supply_unit_-_STMicroelectronics_L7812CV-92032.jpg',
  igbt: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b5/IGBT_3300V_1200A_Mitsubishi.jpg/330px-IGBT_3300V_1200A_Mitsubishi.jpg',
  mosfet:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/D2PAK.JPG/330px-D2PAK.JPG',
  ne555:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/Signetics_NE555N.JPG/330px-Signetics_NE555N.JPG',
  opamp:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/43/Ua741_opamp.jpg/330px-Ua741_opamp.jpg',
  ttl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/TexasInstruments_7400_chip%2C_view_and_element_placement.jpg/330px-TexasInstruments_7400_chip%2C_view_and_element_placement.jpg',
  cmos: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d7/Cd4007.jpg/330px-Cd4007.jpg',
  arduinoNano:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Arduino_nano.jpg/330px-Arduino_nano.jpg',
  raspberryPi:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Raspberry_Pi_4_Model_B_-_Side.jpg/640px-Raspberry_Pi_4_Model_B_-_Side.jpg',
  pir: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Front-Fresnel_type.JPG/330px-Front-Fresnel_type.JPG',
  rtcDs1307:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d9/Adafruit_DS1307_Real_Time_Clock_module_-_parts.jpg/640px-Adafruit_DS1307_Real_Time_Clock_module_-_parts.jpg',
  relay:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Delta_Electronics_DPS-350FB_A_-_board_1_-_OEG_SDT-SS-112M_-_case_removed-3045.jpg/330px-Delta_Electronics_DPS-350FB_A_-_board_1_-_OEG_SDT-SS-112M_-_case_removed-3045.jpg',
  breadboard:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/Breadboard.png/330px-Breadboard.png',
  perfboard:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/CopperCladPerfboard_1.png/330px-CopperCladPerfboard_1.png',
  jumpers:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/A_few_Jumper_Wires.jpg/330px-A_few_Jumper_Wires.jpg',
  cat6: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/EthernetCableGreen.jpg/330px-EthernetCableGreen.jpg',
  rj45: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Rjxx.jpg/330px-Rjxx.jpg',
  crimper:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Crimp_Tool_For_Bootlace_Ferrules.jpg/330px-Crimp_Tool_For_Bootlace_Ferrules.jpg',
  gasDetector:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/KP836_Portable_Multi-gas_Detector.jpg/330px-KP836_Portable_Multi-gas_Detector.jpg',
};

export const STORE_PRODUCTS: StoreProduct[] = [];

// Additional local reference used by maker bundles
export const HERO_MAKER_KIT_PREVIEW = makerKitImg;

export const ANGOLA_PROVINCES: AngolaProvinceHub[] = [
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
