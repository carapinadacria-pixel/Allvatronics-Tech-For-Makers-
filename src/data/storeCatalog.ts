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

export const STORE_PRODUCTS: StoreProduct[] = [
  // PAGE 3 — RESISTIVOS & OPTO
  {
    id: 'pdf-potentiometer',
    namePt: 'Potenciômetros',
    nameEn: 'Potentiometers',
    category: 'resistives',
    categoryLabelPt: 'Resistivos & Opto',
    categoryLabelEn: 'Resistives & Opto',
    priceKz: 1100,
    imageUrl: WIKI.potentiometer,
    fallbackVisual: 'potentiometer',
    shortCaptionPt:
      'Potenciômetros lineares/rotativos de painel para ajuste fino de tensão, áudio e entradas analógicas em microcontroladores.',
    shortCaptionEn: 'Panel-mount rotary potentiometers for precision voltage division, audio control, and MCU analog input.',
    specs: ['Refs: 10 kΩ, 50 kΩ, 100 kΩ, 500 kΩ, 1 MΩ', 'Eixo estriado de painel'],
    variants: [
      { label: '10 kΩ' },
      { label: '50 kΩ' },
      { label: '100 kΩ' },
      { label: '500 kΩ' },
      { label: '1 MΩ' },
    ],
    catalogPage: 3,
  },
  {
    id: 'pdf-resistors',
    namePt: 'Resistores',
    nameEn: 'Axial Resistors',
    category: 'resistives',
    categoryLabelPt: 'Resistivos & Opto',
    categoryLabelEn: 'Resistives & Opto',
    priceKz: 100,
    imageUrl: WIKI.resistor,
    fallbackVisual: 'resistor',
    shortCaptionPt:
      'Resistores axiais de precisão de 2,2 Ω até 10 MΩ para limitação de corrente em LEDs, divisores e polarização.',
    shortCaptionEn: 'Axial carbon/metal-film resistors from 2.2 Ω up to 10 MΩ for current limiting and biasing.',
    specs: ['Faixa: 2,2 Ω a 10 MΩ', 'Montagem THT axial'],
    variants: [
      { label: '2,2 Ω – 100 Ω' },
      { label: '220 Ω – 470 Ω' },
      { label: '1 kΩ – 4,7 kΩ' },
      { label: '10 kΩ – 47 kΩ' },
      { label: '100 kΩ – 1 MΩ' },
      { label: '2,2 MΩ – 10 MΩ' },
    ],
    catalogPage: 3,
  },
  {
    id: 'pdf-power-resistor-5w',
    namePt: 'Resistências de Potência (5W)',
    nameEn: 'Power Resistors (5W)',
    category: 'resistives',
    categoryLabelPt: 'Resistivos & Opto',
    categoryLabelEn: 'Resistives & Opto',
    priceKz: 700,
    imageUrl: WIKI.resistor,
    fallbackVisual: 'resistor',
    shortCaptionPt:
      'Resistência cerâmica de fio bobinado de 5W ideal para cargas de potência, fontes e circuitos de descarga.',
    shortCaptionEn: '5W wire-wound ceramic power resistor for power supplies, load banks, and driver stages.',
    specs: ['Potência nominal: 5W', 'Corpo cerâmico térmico'],
    catalogPage: 3,
  },
  {
    id: 'pdf-potentiometer-cover',
    namePt: 'Cover para Potenciômetro',
    nameEn: 'Potentiometer Knob Cover',
    category: 'resistives',
    categoryLabelPt: 'Resistivos & Opto',
    categoryLabelEn: 'Resistives & Opto',
    priceKz: 100,
    fallbackVisual: 'potentiometer',
    shortCaptionPt:
      'Botão rotativo (knob) para acabamento profissional e manuseamento ergonómico de potenciômetros de painel.',
    shortCaptionEn: 'Ergonomic rotary knob cover for clean panel finishing and smooth potentiometer adjustment.',
    specs: ['Encaixe padrão eixo estriado', 'Indicação visual de posição'],
    catalogPage: 3,
  },
  {
    id: 'pdf-ldr',
    namePt: 'LDR (Fotoresistor)',
    nameEn: 'LDR Photoresistor',
    category: 'resistives',
    categoryLabelPt: 'Resistivos & Opto',
    categoryLabelEn: 'Resistives & Opto',
    priceKz: 900,
    imageUrl: WIKI.ldr,
    fallbackVisual: 'sensor',
    shortCaptionPt:
      'Sensor dependente de luz (LDR) para acionamento automático de iluminação, seguidores solares e sistemas crepusculares.',
    shortCaptionEn: 'Light-dependent resistor for automatic lighting controls, solar trackers, and ambient sensing.',
    specs: ['Detecção óptica variável', 'Compatível 3.3V / 5V ADC'],
    catalogPage: 3,
  },
  {
    id: 'pdf-trimpot',
    namePt: 'Trimpot',
    nameEn: 'PCB Trimpot Trimmer',
    category: 'resistives',
    categoryLabelPt: 'Resistivos & Opto',
    categoryLabelEn: 'Resistives & Opto',
    priceKz: 900,
    imageUrl: WIKI.potentiometer,
    fallbackVisual: 'potentiometer',
    shortCaptionPt:
      'Potenciômetro ajustável para PCB e protoboard destinado à calibração de contraste LCD, ganho e limiares.',
    shortCaptionEn: 'PCB/breadboard trimmer potentiometer for fine calibration of LCD contrast, gain, and thresholds.',
    specs: ['Refs: 10 kΩ, 50 kΩ, 100 kΩ, 500 kΩ, 1 MΩ', '3 pinos passo 2.54mm'],
    variants: [
      { label: '10 kΩ' },
      { label: '50 kΩ' },
      { label: '100 kΩ' },
      { label: '500 kΩ' },
      { label: '1 MΩ' },
    ],
    catalogPage: 3,
  },

  // PAGE 4 — CAPACITORES
  {
    id: 'pdf-cap-elec-high',
    namePt: 'Capacitor Eletrolítico Alta Capacidade',
    nameEn: 'High-Capacitance Electrolytic Capacitor',
    category: 'capacitors',
    categoryLabelPt: 'Capacitores',
    categoryLabelEn: 'Capacitors',
    priceKz: 1500,
    imageUrl: WIKI.electrolyticCap,
    fallbackVisual: 'capacitor',
    shortCaptionPt:
      'Capacitores eletrolíticos de elevada capacitância (1000µF a 4700µF) para filtragem pesada de fontes e amplificadores.',
    shortCaptionEn: 'High-value electrolytic capacitors (1000µF–4700µF) for power rail smoothing and audio amplifiers.',
    specs: ['1000µF-16V/25V · 2200µF-16V/25V', '3300µF-16V · 4700µF-16V'],
    variants: [
      { label: '1000µF - 16V' },
      { label: '1000µF - 25V' },
      { label: '2200µF - 16V' },
      { label: '2200µF - 25V' },
      { label: '3300µF - 16V' },
      { label: '4700µF - 16V' },
    ],
    catalogPage: 4,
  },
  {
    id: 'pdf-cap-elec-low',
    namePt: 'Capacitor Eletrolítico Baixa Capacidade',
    nameEn: 'Low-Capacitance Electrolytic Capacitor',
    category: 'capacitors',
    categoryLabelPt: 'Capacitores',
    categoryLabelEn: 'Capacitors',
    priceKz: 400,
    imageUrl: WIKI.electrolyticCap,
    fallbackVisual: 'capacitor',
    shortCaptionPt:
      'Capacitores eletrolíticos compactos (2.2µF a 47µF) para acoplamento de sinal, temporização com CI 555 e desacoplamento.',
    shortCaptionEn: 'Compact electrolytic capacitors (2.2µF–47µF) for signal coupling, 555 timers, and decoupling.',
    specs: ['2.2µF-50V · 4.7µF-50V · 10µF-25V/50V', '22µF-25V · 33µF-25V · 47µF-25V'],
    variants: [
      { label: '2.2µF - 50V' },
      { label: '4.7µF - 50V' },
      { label: '10µF - 25V' },
      { label: '10µF - 50V' },
      { label: '22µF - 25V' },
      { label: '33µF - 25V' },
      { label: '47µF - 25V' },
    ],
    catalogPage: 4,
  },
  {
    id: 'pdf-cap-elec-med',
    namePt: 'Capacitor Eletrolítico Média Capacidade',
    nameEn: 'Medium-Capacitance Electrolytic Capacitor',
    category: 'capacitors',
    categoryLabelPt: 'Capacitores',
    categoryLabelEn: 'Capacitors',
    priceKz: 700,
    imageUrl: WIKI.electrolyticCap,
    fallbackVisual: 'capacitor',
    shortCaptionPt:
      'Capacitores eletrolíticos intermédios (100µF a 470µF e 2100µF-16V) para estabilização de barramentos 5V/12V.',
    shortCaptionEn: 'Mid-range electrolytic capacitors (100µF–470µF, 2100µF-16V) for 5V/12V power bus stabilization.',
    specs: ['100µF-25V/50V · 220µF-16V/25V', '330µF-16V · 470µF-16V/25V · 2100µF-16V'],
    variants: [
      { label: '100µF - 25V' },
      { label: '100µF - 50V' },
      { label: '220µF - 16V' },
      { label: '220µF - 25V' },
      { label: '330µF - 16V' },
      { label: '470µF - 16V' },
      { label: '470µF - 25V' },
      { label: '2100µF - 16V' },
    ],
    catalogPage: 4,
  },
  {
    id: 'pdf-cap-variable',
    namePt: 'Capacitor Variável',
    nameEn: 'Variable Capacitor',
    category: 'capacitors',
    categoryLabelPt: 'Capacitores',
    categoryLabelEn: 'Capacitors',
    priceKz: 1250,
    imageUrl: WIKI.variableCap,
    fallbackVisual: 'capacitor',
    shortCaptionPt:
      'Capacitor variável para sintonia de circuitos RF, osciladores LC e experiências de telecomunicações.',
    shortCaptionEn: 'Adjustable variable capacitor for RF tuning, LC tank oscillators, and communications labs.',
    specs: ['Faixa: 11pF a 220pF', 'Ajuste fino por parafuso/eixo'],
    variants: [
      { label: '11pF' },
      { label: '2.2pF' },
      { label: '4.7pF' },
      { label: '10pF' },
      { label: '22pF' },
      { label: '33pF' },
      { label: '47pF' },
      { label: '100pF' },
      { label: '150pF' },
      { label: '220pF' },
    ],
    catalogPage: 4,
  },
  {
    id: 'pdf-cap-ceramic-nf',
    namePt: 'Capacitores Cerâmicos (nF / µF)',
    nameEn: 'Ceramic Capacitors (nF / µF)',
    category: 'capacitors',
    categoryLabelPt: 'Capacitores',
    categoryLabelEn: 'Capacitors',
    priceKz: 200,
    imageUrl: WIKI.ceramicCap,
    fallbackVisual: 'capacitor',
    shortCaptionPt:
      'Capacitores cerâmicos disco de 1nF até 1µF para desacoplamento de ruído digital em microcontroladores e CIs.',
    shortCaptionEn: 'Ceramic disc capacitors from 1nF up to 1µF for high-frequency noise decoupling around ICs.',
    specs: ['1nF, 2.2nF, 4.7nF, 10nF, 22nF, 47nF', '100nF (0.1µF), 220nF, 470nF, 1µF'],
    variants: [
      { label: '1nF' },
      { label: '2.2nF' },
      { label: '4.7nF' },
      { label: '10nF' },
      { label: '22nF' },
      { label: '47nF' },
      { label: '100nF (0.1µF)' },
      { label: '220nF' },
      { label: '470nF' },
      { label: '1µF' },
    ],
    catalogPage: 4,
  },
  {
    id: 'pdf-cap-ceramic-pf',
    namePt: 'Capacitores Cerâmicos (pF)',
    nameEn: 'Ceramic Capacitors (pF)',
    category: 'capacitors',
    categoryLabelPt: 'Capacitores',
    categoryLabelEn: 'Capacitors',
    priceKz: 200,
    imageUrl: WIKI.ceramicCap,
    fallbackVisual: 'capacitor',
    shortCaptionPt:
      'Capacitores cerâmicos em picofarads (pF) ideais para cristais osciladores de microcontroladores e filtros RF.',
    shortCaptionEn: 'Picofarad ceramic capacitors for crystal oscillators, MCU clock lines, and RF filters.',
    specs: ['11pF, 2.2pF, 4.7pF, 10pF, 22pF', '33pF, 47pF, 100pF, 150pF, 220pF'],
    variants: [
      { label: '11pF' },
      { label: '2.2pF' },
      { label: '4.7pF' },
      { label: '10pF' },
      { label: '22pF' },
      { label: '33pF' },
      { label: '47pF' },
      { label: '100pF' },
      { label: '150pF' },
      { label: '220pF' },
    ],
    catalogPage: 4,
  },

  // PAGE 5 — LEDs & DISPLAYS
  {
    id: 'pdf-led-5mm',
    namePt: 'LEDs 5mm',
    nameEn: '5mm LEDs',
    category: 'leds_displays',
    categoryLabelPt: 'LEDs & Displays',
    categoryLabelEn: 'LEDs & Displays',
    priceKz: 100,
    imageUrl: WIKI.led,
    fallbackVisual: 'led',
    shortCaptionPt:
      'Díodos emissores de luz padrão de 5mm em 5 cores vivas para sinalização, semáforos didáticos e indicadores.',
    shortCaptionEn: 'Standard 5mm through-hole LEDs in five bright colors for indicators and learning circuits.',
    specs: ['Cores: Amarelas, Azuis, Brancas, Verdes, Vermelhas', 'Diâmetro: 5mm'],
    variants: [
      { label: 'Amarelas' },
      { label: 'Azuis' },
      { label: 'Brancas' },
      { label: 'Verdes' },
      { label: 'Vermelhas' },
    ],
    catalogPage: 5,
  },
  {
    id: 'pdf-led-8mm',
    namePt: 'LEDs 8mm',
    nameEn: '8mm High-Visibility LEDs',
    category: 'leds_displays',
    categoryLabelPt: 'LEDs & Displays',
    categoryLabelEn: 'LEDs & Displays',
    priceKz: 250,
    imageUrl: WIKI.led,
    fallbackVisual: 'led',
    shortCaptionPt:
      'LEDs de 8mm com maior área luminosa para painéis de controlo, maquetes e sinalização de destaque.',
    shortCaptionEn: '8mm wide-lens LEDs with bold visibility for control panels, displays, and prototypes.',
    specs: ['Cores: Amarelas, Azuis, Brancas, Verdes, Vermelhas', 'Diâmetro: 8mm'],
    variants: [
      { label: 'Amarelas' },
      { label: 'Azuis' },
      { label: 'Brancas' },
      { label: 'Verdes' },
      { label: 'Vermelhas' },
    ],
    catalogPage: 5,
  },
  {
    id: 'pdf-7seg-5011as',
    namePt: 'Display 7 Segmentos (5011AS)',
    nameEn: '7-Segment Display (5011AS)',
    category: 'leds_displays',
    categoryLabelPt: 'LEDs & Displays',
    categoryLabelEn: 'LEDs & Displays',
    priceKz: 950,
    imageUrl: WIKI.sevenSeg,
    fallbackVisual: 'display',
    shortCaptionPt:
      'Módulo numérico de 7 segmentos para contadores, relógios digitais e leitura com CIs 74LS47/4511 ou Arduino.',
    shortCaptionEn: 'Single-digit 7-segment LED display compatible with 74LS47/4511 decoders and Arduino/ESP32.',
    specs: ['Modelos: Ânodo e Cátodo Comum', 'Referência 5011AS'],
    variants: [{ label: 'Ânodo Comum' }, { label: 'Cátodo Comum' }],
    catalogPage: 5,
  },
  {
    id: 'pdf-photodiode-rx',
    namePt: 'Fotodíodo Receptor (RX)',
    nameEn: 'Infrared Photodiode Receiver (RX)',
    category: 'leds_displays',
    categoryLabelPt: 'LEDs & Displays',
    categoryLabelEn: 'LEDs & Displays',
    priceKz: 800,
    imageUrl: WIKI.photodiode,
    fallbackVisual: 'led',
    shortCaptionPt:
      'Fotodíodo recetor infravermelho para barreiras ópticas, tacómetros, leitores de linha e comunicação IR.',
    shortCaptionEn: 'IR photodiode receiver for optical barriers, tachometers, line followers, and IR sensing.',
    specs: ['Tipo: Recetor Óptico RX', 'Alta velocidade de resposta'],
    catalogPage: 5,
  },
  {
    id: 'pdf-photodiode-tx',
    namePt: 'Fotodíodo Emissor (TX)',
    nameEn: 'Infrared Emitter Diode (TX)',
    category: 'leds_displays',
    categoryLabelPt: 'LEDs & Displays',
    categoryLabelEn: 'LEDs & Displays',
    priceKz: 800,
    imageUrl: WIKI.photodiode,
    fallbackVisual: 'led',
    shortCaptionPt:
      'Emissor infravermelho TX emparelhável com o recetor RX para controlo remoto e deteção de objetos.',
    shortCaptionEn: 'IR optical emitter diode paired with RX sensors for remote links and proximity barriers.',
    specs: ['Tipo: Emissor Óptico TX', 'Par complementar para RX'],
    catalogPage: 5,
  },
  {
    id: 'pdf-led-strip-ws2813-m',
    namePt: 'Fita de LEDs WS2813 (por metro)',
    nameEn: 'WS2813 Addressable LED Strip (1m)',
    category: 'leds_displays',
    categoryLabelPt: 'LEDs & Displays',
    categoryLabelEn: 'LEDs & Displays',
    priceKz: 5000,
    imageUrl: WIKI.ledStrip,
    fallbackVisual: 'led',
    shortCaptionPt:
      'Fita LED RGB endereçável individualmente WS2813 com dupla linha de dados (backup) para efeitos luminosos.',
    shortCaptionEn: 'Individually addressable WS2813 RGB LED strip with dual-signal backup for smart lighting.',
    specs: ['Controlo digital pixel a pixel', 'Unidade: 1 metro'],
    catalogPage: 5,
  },
  {
    id: 'pdf-led-strip-roll',
    namePt: 'Fita de LEDs (por rolo)',
    nameEn: 'LED Strip (Full Roll)',
    category: 'leds_displays',
    categoryLabelPt: 'LEDs & Displays',
    categoryLabelEn: 'LEDs & Displays',
    priceKz: 5500,
    imageUrl: WIKI.ledStrip,
    fallbackVisual: 'led',
    shortCaptionPt:
      'Rolo completo de fita LED para iluminação decorativa, bancadas técnicas, vitrines e projectos arquitectónicos.',
    shortCaptionEn: 'Full LED strip roll for workbench illumination, display signage, and architectural lighting.',
    specs: ['Fornecimento por rolo completo', 'Baixo consumo energético'],
    catalogPage: 5,
  },

  // PAGE 6 — SEMICONDUTORES & POTÊNCIA
  {
    id: 'pdf-diode-1n4007',
    namePt: 'Diodo Comum (1N4007)',
    nameEn: '1N4007 Rectifier Diode',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 250,
    imageUrl: WIKI.diode1n4007,
    fallbackVisual: 'diode',
    shortCaptionPt:
      'Diodo retificador padrão 1N4007 (1A / 1000V) para pontes retificadoras, proteção contra inversão de polaridade e relés.',
    shortCaptionEn: 'Classic 1N4007 rectifier diode (1A / 1000V) for rectifiers, flyback, and polarity protection.',
    specs: ['Corrente: 1A · Tensão: 1000V', 'Encapsulamento DO-41'],
    catalogPage: 6,
  },
  {
    id: 'pdf-transistors',
    namePt: 'Transistores (NPN / PNP)',
    nameEn: 'Bipolar Transistors (NPN / PNP)',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 300,
    imageUrl: WIKI.transistors,
    fallbackVisual: 'transistor',
    shortCaptionPt:
      'Transistores bipolares de uso geral para comutação de cargas, pré-amplificação e drivers de sinais.',
    shortCaptionEn: 'General-purpose NPN/PNP bipolar transistors for switching stages and signal amplification.',
    specs: ['BC547, BC337, 2N2222, 2N3904', 'BC557, BC556, BC558, BC559, 2N3906'],
    variants: [
      { label: 'BC547 (NPN)' },
      { label: 'BC337 (NPN)' },
      { label: '2N2222 (NPN)' },
      { label: '2N3904 (NPN)' },
      { label: 'BC557 (PNP)' },
      { label: 'BC556 (PNP)' },
      { label: 'BC558 (PNP)' },
      { label: 'BC559 (PNP)' },
      { label: '2N3906 (PNP)' },
    ],
    catalogPage: 6,
  },
  {
    id: 'pdf-reg-7805',
    namePt: 'Regulador de Tensão (7805)',
    nameEn: '7805 5V Voltage Regulator',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 1000,
    imageUrl: WIKI.reg78xx,
    fallbackVisual: 'transistor',
    shortCaptionPt:
      'Regulador linear fixo para saída estabilizada de +5V DC em fontes de alimentação e placas embarcadas.',
    shortCaptionEn: 'Fixed +5V linear voltage regulator in TO-220 package for clean microcontroller power rails.',
    specs: ['Saída regulada: +5V DC', 'Encapsulamento TO-220'],
    catalogPage: 6,
  },
  {
    id: 'pdf-igbts',
    namePt: 'IGBTs de Potência',
    nameEn: 'Power IGBTs',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 3500,
    imageUrl: WIKI.igbt,
    fallbackVisual: 'transistor',
    shortCaptionPt:
      'Semicondutores de alta potência para inversores, controladores de motores industriais e fontes chaveadas.',
    shortCaptionEn: 'High-power switching devices for inverters, industrial motor drives, and power converters.',
    specs: ['Refs: IRFZ44N, IRF3205, IRLZ44N, IRF840, IRFP460', 'Alta tensão e corrente'],
    variants: [
      { label: 'IRFZ44N' },
      { label: 'IRF3205' },
      { label: 'IRLZ44N' },
      { label: 'IRF840' },
      { label: 'IRFP460' },
    ],
    catalogPage: 6,
  },
  {
    id: 'pdf-tips',
    namePt: 'TIPs (Transistores de Potência)',
    nameEn: 'TIP Power Transistors',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 850,
    imageUrl: WIKI.transistors,
    fallbackVisual: 'transistor',
    shortCaptionPt:
      'Transistores de potência e Darlington TO-220 para controlo de motores DC, fitas LED e etapas de áudio.',
    shortCaptionEn: 'TO-220 power & Darlington transistors for DC motor control, LED loads, and audio outputs.',
    specs: ['TIP41C, TIP42C, TIP122, TIP127', 'Encapsulamento TO-220'],
    variants: [
      { label: 'TIP41C' },
      { label: 'TIP42C' },
      { label: 'TIP122 (Darlington NPN)' },
      { label: 'TIP127 (Darlington PNP)' },
    ],
    catalogPage: 6,
  },
  {
    id: 'pdf-irfs',
    namePt: 'IRFs (MOSFETs de Potência)',
    nameEn: 'IRF Power MOSFETs',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 1700,
    imageUrl: WIKI.mosfet,
    fallbackVisual: 'transistor',
    shortCaptionPt:
      'MOSFETs de comutação rápida com baixa resistência Rds(on) para PWM em Arduino/ESP32 e conversores DC-DC.',
    shortCaptionEn: 'Fast-switching power MOSFETs with low Rds(on) for PWM motor drives and DC-DC converters.',
    specs: ['IRFZ44N, IRF3205, IRLZ44N, IRF840, IRFP460', 'Ideal para PWM e potência'],
    variants: [
      { label: 'IRFZ44N' },
      { label: 'IRF3205' },
      { label: 'IRLZ44N (Logic Level)' },
      { label: 'IRF840' },
      { label: 'IRFP460' },
    ],
    catalogPage: 6,
  },

  // PAGE 7 — CIRCUITOS INTEGRADOS
  {
    id: 'pdf-tda2050',
    namePt: 'TDA 2050',
    nameEn: 'TDA 2050 Audio Amplifier IC',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 1250,
    imageUrl: WIKI.reg78xx,
    fallbackVisual: 'ic',
    shortCaptionPt:
      'Circuito integrado amplificador de áudio classe AB de alta fidelidade até 32W para caixas acústicas DIY.',
    shortCaptionEn: 'Hi-Fi Class-AB audio power amplifier IC up to 32W for speaker systems.',
    specs: ['Amplificador Áudio Hi-Fi 32W', 'Encapsulamento Pentawatt'],
    catalogPage: 7,
  },
  {
    id: 'pdf-ci-4558',
    namePt: 'CI 4558 (Amp. Operacional Duplo)',
    nameEn: '4558 Dual Operational Amplifier IC',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 1450,
    imageUrl: WIKI.opamp,
    fallbackVisual: 'ic',
    shortCaptionPt:
      'Amplificador operacional duplo de baixo ruído amplamente utilizado em pré-amplificadores, filtros activos e áudio.',
    shortCaptionEn: 'Low-noise dual operational amplifier widely used in audio preamps, filters, and comparators.',
    specs: ['2 Amp-Ops internos', 'Encapsulamento DIP-8'],
    catalogPage: 7,
  },
  {
    id: 'pdf-ci-555',
    namePt: 'CI 555 – Temporizador Clássico',
    nameEn: 'NE555 Classic Timer IC',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 900,
    imageUrl: WIKI.ne555,
    fallbackVisual: 'ic',
    shortCaptionPt:
      'O temporizador mais versátil da electrónica para osciladores, geradores PWM, pisca-pisca e atrasos temporais.',
    shortCaptionEn: 'Iconic 555 precision timer IC for astable oscillators, monostable delays, and PWM circuits.',
    specs: ['Modos Astável & Monoestável', 'DIP-8 (4.5V a 16V)'],
    catalogPage: 7,
  },
  {
    id: 'pdf-ci-ttl',
    namePt: 'CIs Família TTL (74LS / 74HC)',
    nameEn: 'TTL Logic Family ICs (74LS / 74HC)',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 1100,
    imageUrl: WIKI.ttl,
    fallbackVisual: 'ic',
    shortCaptionPt:
      'Portas lógicas, contadores, flip-flops e descodificadores da família TTL para sistemas digitais e laboratórios.',
    shortCaptionEn: 'TTL logic gates, flip-flops, decoders, and counters for digital electronics labs.',
    specs: ['74LS00–74LS93: 1.100 AOA', '74HC04: 1.500 AOA'],
    variants: [
      { label: '74LS00', priceKz: 1100 },
      { label: '74LS02', priceKz: 1100 },
      { label: '74LS04', priceKz: 1100 },
      { label: '74LS08', priceKz: 1100 },
      { label: '74LS10', priceKz: 1100 },
      { label: '74LS11', priceKz: 1100 },
      { label: '74LS47', priceKz: 1100 },
      { label: '74LS48', priceKz: 1100 },
      { label: '74LS74', priceKz: 1100 },
      { label: '74LS76', priceKz: 1100 },
      { label: '74LS86', priceKz: 1100 },
      { label: '74LS93', priceKz: 1100 },
      { label: '74HC04', priceKz: 1500 },
    ],
    catalogPage: 7,
  },
  {
    id: 'pdf-ci-cmos',
    namePt: 'CIs Família CMOS (4000 / CD)',
    nameEn: 'CMOS Logic Family ICs (4000 / CD)',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 800,
    imageUrl: WIKI.cmos,
    fallbackVisual: 'ic',
    shortCaptionPt:
      'Circuitos integrados CMOS de baixo consumo (contadores décade 4017, flip-flops, Schmitt trigger e descodificadores).',
    shortCaptionEn: 'Low-power CMOS logic ICs including 4017 decade counters, flip-flops, and display drivers.',
    specs: ['CI 4013–4511 / CD4093: 800 AOA', 'CD4192: 1.300 AOA'],
    variants: [
      { label: 'CI 4013', priceKz: 800 },
      { label: 'CI 4017', priceKz: 800 },
      { label: 'CI 4070', priceKz: 800 },
      { label: 'CI 4071', priceKz: 800 },
      { label: 'CI 4081', priceKz: 800 },
      { label: 'CI 4510', priceKz: 800 },
      { label: 'CI 4511', priceKz: 800 },
      { label: 'CD4093', priceKz: 800 },
      { label: 'CD4192', priceKz: 1300 },
    ],
    catalogPage: 7,
  },

  // PAGE 8 — MICROCONTROLADORES & SENSORES
  {
    id: 'pdf-arduino-uno',
    namePt: 'Arduino UNO Compatível',
    nameEn: 'Arduino UNO Compatible Board',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 13500,
    imageUrl: arduinoImg,
    fallbackVisual: 'mcu',
    shortCaptionPt:
      'Placa de desenvolvimento ATmega328P ideal para aprendizagem, robótica educativa e automação geral.',
    shortCaptionEn: 'ATmega328P development board ideal for learning, educational robotics, and automation.',
    specs: ['MCU ATmega328P · 5V', '14 pinos digitais / 6 analógicos'],
    catalogPage: 8,
  },
  {
    id: 'pdf-arduino-nano',
    namePt: 'Arduino NANO',
    nameEn: 'Arduino NANO',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 9000,
    imageUrl: WIKI.arduinoNano,
    fallbackVisual: 'mcu',
    shortCaptionPt:
      'Versão compacta encaixável diretamente na protoboard com toda a potência do Arduino num formato reduzido.',
    shortCaptionEn: 'Compact breadboard-friendly Arduino board delivering full ATmega328 power in a small footprint.',
    specs: ['Formato compacto p/ protoboard', 'ATmega328P · USB integrado'],
    catalogPage: 8,
  },
  {
    id: 'pdf-usb-ab-cable',
    namePt: 'Cabo USB 2.0 A/B (para Arduino Uno)',
    nameEn: 'USB 2.0 A/B Cable (for Arduino Uno)',
    category: 'boards_cables_kits',
    categoryLabelPt: 'Placas, Cabos & Kits',
    categoryLabelEn: 'Boards, Cables & Kits',
    priceKz: 1500,
    fallbackVisual: 'cable',
    shortCaptionPt:
      'Cabo de dados e alimentação USB tipo A para tipo B compatível com placas Arduino Uno e impressoras.',
    shortCaptionEn: 'Shielded USB 2.0 Type-A to Type-B data & power cable for Arduino Uno boards.',
    specs: ['USB-A para USB-B', 'Transferência estável de sketch'],
    catalogPage: 8,
  },
  {
    id: 'pdf-esp32-wroom',
    namePt: 'ESP32 DevKit WROOM-32',
    nameEn: 'ESP32 DevKit WROOM-32',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 15850,
    imageUrl: esp32Img,
    fallbackVisual: 'mcu',
    shortCaptionPt:
      'Microcontrolador Dual-Core com Wi-Fi e Bluetooth integrados para projectos IoT, telemetria e domótica.',
    shortCaptionEn: 'Dual-Core Wi-Fi & Bluetooth microcontroller built for IoT telemetry and smart automation.',
    specs: ['Módulo WROOM-32 · Wi-Fi + BLE', 'Dual-Core 240 MHz · 3.3V'],
    catalogPage: 8,
  },
  {
    id: 'pdf-raspberry-pi-5',
    namePt: 'Raspberry Pi 5 Kit Completo',
    nameEn: 'Raspberry Pi 5 Complete Kit',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 215000,
    imageUrl: WIKI.raspberryPi,
    fallbackVisual: 'mcu',
    shortCaptionPt:
      'Computador de placa única de alto desempenho para visão computacional, servidores locais, IA embarcada e engenharia avançada.',
    shortCaptionEn: 'High-performance single-board computer bundle for edge AI, computer vision, and robotics.',
    specs: ['Kit completo pronto a ligar', 'Processamento Quad-Core 64-bit'],
    catalogPage: 8,
  },
  {
    id: 'pdf-soil-simple',
    namePt: 'Sensor de Humidade do Solo (Placa Simples)',
    nameEn: 'Soil Moisture Sensor (Simple Probe)',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 2500,
    fallbackVisual: 'sensor',
    shortCaptionPt:
      'Sonda detectora simples de humidade da terra para irrigação automatizada e monitorização agrícola.',
    shortCaptionEn: 'Simple resistive soil moisture probe for automated irrigation and smart agriculture.',
    specs: ['Leitura directa de humidade', 'Ideal para estufas e vasos'],
    catalogPage: 8,
  },
  {
    id: 'pdf-pir-sensor',
    namePt: 'Sensor de Presença PIR',
    nameEn: 'PIR Motion Sensor',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 2500,
    imageUrl: WIKI.pir,
    fallbackVisual: 'sensor',
    shortCaptionPt:
      'Sensor infravermelho passivo de movimento humano com ajuste de sensibilidade e tempo para alarmes e iluminação.',
    shortCaptionEn: 'Passive infrared motion detector with sensitivity and delay trimmers for security and lighting.',
    specs: ['Lente Fresnel 110°', 'Saída digital 3.3V / 5V'],
    catalogPage: 8,
  },

  // PAGE 9 — SENSORES & DISPLAYS
  {
    id: 'pdf-ky037-sound',
    namePt: 'Sensor de Som KY-037 (LM393)',
    nameEn: 'KY-037 Sound Sensor (LM393)',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 4500,
    fallbackVisual: 'sensor',
    shortCaptionPt:
      'Módulo microfone de alta sensibilidade com comparador LM393, saídas analógica e digital ajustáveis.',
    shortCaptionEn: 'High-sensitivity condenser microphone module with LM393 comparator and dual AO/DO outputs.',
    specs: ['Comparador LM393 integrado', 'Saída AO + DO com trimpot'],
    catalogPage: 9,
  },
  {
    id: 'pdf-tilt-sensor',
    namePt: 'Sensor de Inclinação',
    nameEn: 'Tilt Sensor Module',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 2000,
    fallbackVisual: 'sensor',
    shortCaptionPt:
      'Detetor de orientação e vibração de simples interface digital para alarmes de movimento e robôs móveis.',
    shortCaptionEn: 'Compact digital orientation & tilt detector module for robotics and tamper alarms.',
    specs: ['Interface digital directa', 'Tensão 3.3V – 5V'],
    catalogPage: 9,
  },
  {
    id: 'pdf-tilt-two-way',
    namePt: 'Sensor de Inclinação Duas Vias',
    nameEn: 'Two-Way Tilt Sensor Module',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 2550,
    fallbackVisual: 'sensor',
    shortCaptionPt:
      'Sensor de inclinação bidirecional capaz de distinguir inclinação esquerda/direita com precisão.',
    shortCaptionEn: 'Dual-direction tilt detection module distinguishing left and right inclination states.',
    specs: ['Detecção bidirecional (2 vias)', 'Saídas digitais independentes'],
    catalogPage: 9,
  },
  {
    id: 'pdf-hcsr04',
    namePt: 'Sensor Ultrassónico (HC-SR04)',
    nameEn: 'HC-SR04 Ultrasonic Distance Sensor',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 3500,
    imageUrl: sensorOledImg,
    fallbackVisual: 'sensor',
    shortCaptionPt:
      'Sensor de medição de distância sem contacto (2 cm a 400 cm) para robôs desviadores de obstáculos e nível de água.',
    shortCaptionEn: 'Non-contact 2cm–400cm sonar distance sensor for obstacle-avoiding robots and tank level gauges.',
    specs: ['Alcance: 2 cm – 400 cm', 'Alimentação 5V · Trig/Echo'],
    catalogPage: 9,
  },
  {
    id: 'pdf-rtc-ds1307',
    namePt: 'Módulo RTC DS1307',
    nameEn: 'DS1307 Real-Time Clock Module',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 5000,
    imageUrl: WIKI.rtcDs1307,
    fallbackVisual: 'ic',
    shortCaptionPt:
      'Relógio de tempo real I²C com suporte para pilha de backup mantendo hora e data mesmo sem energia.',
    shortCaptionEn: 'I2C real-time clock module with coin-cell backup keeping accurate date and time offline.',
    specs: ['Protocolo I²C (SDA/SCL)', 'Suporte bateria backup'],
    catalogPage: 9,
  },
  {
    id: 'pdf-lcd-1602-i2c',
    namePt: 'Módulo LCD 1602 (I²C)',
    nameEn: 'LCD 1602 Display Module (I²C)',
    category: 'leds_displays',
    categoryLabelPt: 'LEDs & Displays',
    categoryLabelEn: 'LEDs & Displays',
    priceKz: 6000,
    fallbackVisual: 'display',
    shortCaptionPt:
      'Ecrã alfanumérico de 16 colunas × 2 linhas com adaptador I²C soldado — liga com apenas 4 fios ao Arduino/ESP32.',
    shortCaptionEn: '16x2 character LCD screen with pre-mounted I2C backpack requiring just 4 wires.',
    specs: ['16x2 caracteres · Backlight', 'Interface I²C (4 pinos)'],
    catalogPage: 9,
  },

  // PAGE 10 — SENSORES, ATUADORES & BOTÕES
  {
    id: 'pdf-gas-mq',
    namePt: 'Sensor de Gases (Série MQ)',
    nameEn: 'MQ Gas Detection Sensors',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 4000,
    imageUrl: WIKI.gasDetector,
    fallbackVisual: 'gas',
    shortCaptionPt:
      'Módulos sensores de gás inflamável, álcool, propano, monóxido e qualidade do ar com saída analógica e digital.',
    shortCaptionEn: 'Gas and air-quality detector modules with analog level and comparator digital output.',
    specs: ['Modelos: MQ2, MQ3, MQ-5, MQ-135', 'Saída AO + DO (5V DC)'],
    variants: [
      { label: 'MQ-2 (Gás & Fumo)' },
      { label: 'MQ-3 (Álcool)' },
      { label: 'MQ-5 (GLP & Gás Natural)' },
      { label: 'MQ-135 (Qualidade do Ar)' },
    ],
    catalogPage: 10,
  },
  {
    id: 'pdf-soil-module',
    namePt: 'Sensor de Humidade do Solo (Módulo + Sonda)',
    nameEn: 'Soil Moisture Sensor (Module + Probe)',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 3000,
    fallbackVisual: 'sensor',
    shortCaptionPt:
      'Conjunto completo com sonda metálica e placa comparadora LM393 ajustável para acionar bombas ou relés.',
    shortCaptionEn: 'Complete soil probe paired with LM393 comparator board for automated irrigation triggers.',
    specs: ['Sonda + Módulo comparador', 'Saída analógica e digital'],
    catalogPage: 10,
  },
  {
    id: 'pdf-relay-module-5v',
    namePt: 'Módulo Relé 5V (1, 2 ou 3 Canais)',
    nameEn: '5V Relay Module (1, 2 or 3 Channels)',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 3500,
    imageUrl: WIKI.relay,
    fallbackVisual: 'relay',
    shortCaptionPt:
      'Módulo com optoacopladores e LEDs de estado para comutar cargas AC/DC até 10A a partir de microcontroladores.',
    shortCaptionEn: 'Opto-isolated 5V relay module for safely switching AC/DC appliances up to 10A from MCUs.',
    specs: ['1 canal: 3.500 AOA | 2 canais: 6.000 AOA', '3 canais: 8.000 AOA'],
    variants: [
      { label: '1 Canal', priceKz: 3500 },
      { label: '2 Canais', priceKz: 6000 },
      { label: '3 Canais', priceKz: 8000 },
    ],
    catalogPage: 10,
  },
  {
    id: 'pdf-relay-component',
    namePt: 'Relé 5V (Componente Individual)',
    nameEn: '5V Discrete Relay Component',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 1900,
    imageUrl: WIKI.relay,
    fallbackVisual: 'relay',
    shortCaptionPt:
      'Relé electromecânico de 5V DC para montagem directa em placas PCB personalizadas e placas perfuradas.',
    shortCaptionEn: '5V DC electromechanical relay component for custom PCB designs and perfboard builds.',
    specs: ['Bobina 5V DC', 'Contactos SPDT 10A'],
    catalogPage: 10,
  },
  {
    id: 'pdf-buzzer-active',
    namePt: 'Buzzer Activo',
    nameEn: 'Active Piezo Buzzer',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 1000,
    fallbackVisual: 'buzzer',
    shortCaptionPt:
      'Sinalizador sonoro activo 5V — emite som contínuo instantâneo ao receber nível lógico alto sem precisar de oscilador.',
    shortCaptionEn: '5V active piezo buzzer producing immediate alert tone with simple DC or GPIO high signal.',
    specs: ['Oscilador interno integrado', 'Tensão 3.3V – 5V'],
    catalogPage: 10,
  },
  {
    id: 'pdf-pushbutton-2p',
    namePt: 'Botão de Pressão 2P',
    nameEn: '2-Pin Tactile Push Button',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 200,
    fallbackVisual: 'button',
    shortCaptionPt:
      'Interruptor táctil momentâneo de 2 pinos compacto para entradas digitais, resets e painéis de prototipagem.',
    shortCaptionEn: 'Compact 2-pin momentary tactile switch for user inputs, resets, and breadboards.',
    specs: ['2 Terminais · Momentâneo', 'Montagem PCB / Protoboard'],
    catalogPage: 10,
  },
  {
    id: 'pdf-pushbutton-4p',
    namePt: 'Botão de Pressão 4P',
    nameEn: '4-Pin Tactile Push Button',
    category: 'semiconductors_ics',
    categoryLabelPt: 'Semicondutores & CIs',
    categoryLabelEn: 'Semiconductors & ICs',
    priceKz: 200,
    fallbackVisual: 'button',
    shortCaptionPt:
      'Interruptor táctil clássico de 4 pinos que cruza perfeitamente a calha central da protoboard.',
    shortCaptionEn: 'Classic 4-pin tactile push button designed to snap cleanly across breadboard center channels.',
    specs: ['4 Terminais · Encaixe firme', 'Uso universal 6x6mm'],
    catalogPage: 10,
  },
  {
    id: 'pdf-servo-sg90',
    namePt: 'Servo Motor SG90',
    nameEn: 'SG90 Micro Servo Motor',
    category: 'mcu_sensors',
    categoryLabelPt: 'Microcontroladores & Sensores',
    categoryLabelEn: 'Microcontrollers & Sensors',
    priceKz: 7000,
    fallbackVisual: 'servo',
    shortCaptionPt:
      'Micro servo motor de precisão 180° para braços robóticos, fechaduras inteligentes, portões e aeromodelismo.',
    shortCaptionEn: 'Precision 180-degree micro servo motor for robotic arms, smart locks, and pan-tilt rigs.',
    specs: ['Rotação 0° – 180° PWM', 'Inclui hélices e parafusos'],
    catalogPage: 10,
  },

  // PAGE 11 — PLACAS, CABOS & CONECTORES
  {
    id: 'pdf-breadboard-830',
    namePt: 'Placa de Ensaio 830 (Protoboard)',
    nameEn: '830-Point Solderless Breadboard',
    category: 'boards_cables_kits',
    categoryLabelPt: 'Placas, Cabos & Kits',
    categoryLabelEn: 'Boards, Cables & Kits',
    priceKz: 3000,
    imageUrl: WIKI.breadboard,
    fallbackVisual: 'breadboard',
    shortCaptionPt:
      'Placa de ensaio de 830 pontos sem solda com duplo barramento de alimentação lateral e adesivo de bancada.',
    shortCaptionEn: '830-tie-point solderless breadboard with dual power rails for fast, clean circuit testing.',
    specs: ['830 pontos · Passo 2.54mm', 'Barramentos + e - duplos'],
    catalogPage: 11,
  },
  {
    id: 'pdf-perfboard-7x5',
    namePt: 'Placa Perfurada 7x5',
    nameEn: '7x5cm Prototype Perfboard',
    category: 'boards_cables_kits',
    categoryLabelPt: 'Placas, Cabos & Kits',
    categoryLabelEn: 'Boards, Cables & Kits',
    priceKz: 800,
    imageUrl: WIKI.perfboard,
    fallbackVisual: 'breadboard',
    shortCaptionPt:
      'Placa universal perfurada de 7×5 cm para consolidar circuitos soldados com durabilidade após testes na protoboard.',
    shortCaptionEn: '7x5cm universal perfboard for transitioning breadboard prototypes into permanent soldered builds.',
    specs: ['Dimensão: 7 × 5 cm', 'Passo padrão 2.54 mm'],
    catalogPage: 11,
  },
  {
    id: 'pdf-phenolic-copper-board',
    namePt: 'Placa Fenolite Cobreada',
    nameEn: 'Copper-Clad Phenolic PCB Board',
    category: 'boards_cables_kits',
    categoryLabelPt: 'Placas, Cabos & Kits',
    categoryLabelEn: 'Boards, Cables & Kits',
    priceKz: 2000,
    imageUrl: WIKI.perfboard,
    fallbackVisual: 'breadboard',
    shortCaptionPt:
      'Placa virgem de fenolite cobreada para corrosão térmica/química de PCBs desenhadas no editor AllvaTronics.',
    shortCaptionEn: 'Single-sided copper-clad phenolic laminate board for DIY etching custom PCBs.',
    specs: ['Face cobreada de alta aderência', 'Ideal para transferência térmica'],
    catalogPage: 11,
  },
  {
    id: 'pdf-jumpers-mf',
    namePt: 'Jumpers Machos e Fêmea',
    nameEn: 'Male & Female Jumper Wires',
    category: 'boards_cables_kits',
    categoryLabelPt: 'Placas, Cabos & Kits',
    categoryLabelEn: 'Boards, Cables & Kits',
    priceKz: 200,
    imageUrl: WIKI.jumpers,
    fallbackVisual: 'cable',
    shortCaptionPt:
      'Cabos jumper flexíveis com pontas passo 2.54mm para interligar sensores, protoboards e pinos de placas.',
    shortCaptionEn: 'Flexible 2.54mm Dupont jumper wires for bridging breadboards, MCUs, and sensor headers.',
    specs: ['Tipos: Macho-Macho, Macho-Fêmea, Fêmea-Fêmea', 'Passo 2.54mm'],
    variants: [
      { label: 'Macho-Macho (M/M)' },
      { label: 'Macho-Fêmea (M/F)' },
      { label: 'Fêmea-Fêmea (F/F)' },
    ],
    catalogPage: 11,
  },
  {
    id: 'pdf-utp-cat6',
    namePt: 'Cabo UTP Cat 6',
    nameEn: 'UTP Cat 6 Network Cable',
    category: 'boards_cables_kits',
    categoryLabelPt: 'Placas, Cabos & Kits',
    categoryLabelEn: 'Boards, Cables & Kits',
    priceKz: 400,
    imageUrl: WIKI.cat6,
    fallbackVisual: 'cable',
    shortCaptionPt:
      'Cabo par entrançado Cat 6 para redes Gigabit Ethernet, PoE, câmaras IP e ligações de dados estáveis.',
    shortCaptionEn: 'Twisted-pair Cat 6 UTP cable for Gigabit Ethernet, PoE, and reliable telemetry lines.',
    specs: ['Categoria 6 · Par entrançado', 'Alta imunidade a ruído'],
    catalogPage: 11,
  },
  {
    id: 'pdf-connector-9v',
    namePt: 'Conector de 9V (Clip Bateria)',
    nameEn: '9V Battery Snap Connector',
    category: 'boards_cables_kits',
    categoryLabelPt: 'Placas, Cabos & Kits',
    categoryLabelEn: 'Boards, Cables & Kits',
    priceKz: 750,
    fallbackVisual: 'cable',
    shortCaptionPt:
      'Clip de ligação para pilhas/baterias de 9V com fios estanhados (vermelho/preto) para alimentação portátil.',
    shortCaptionEn: '9V battery snap clip with pre-tinned red/black leads for portable hardware power.',
    specs: ['Encaixe padrão pilha 9V', 'Fios polarizados'],
    catalogPage: 11,
  },
  {
    id: 'pdf-rj45-connectors',
    namePt: 'Conectores RJ45',
    nameEn: 'RJ45 Modular Connectors',
    category: 'boards_cables_kits',
    categoryLabelPt: 'Placas, Cabos & Kits',
    categoryLabelEn: 'Boards, Cables & Kits',
    priceKz: 175,
    imageUrl: WIKI.rj45,
    fallbackVisual: 'cable',
    shortCaptionPt:
      'Fichas modulares RJ45 8P8C com contactos dourados para cravagem de cabos de rede Cat 5e / Cat 6.',
    shortCaptionEn: '8P8C RJ45 modular plugs with gold-plated pins for Cat 5e and Cat 6 cable crimping.',
    specs: ['Padrão 8P8C Ethernet', 'Contactos anticorrosão'],
    catalogPage: 11,
  },

  // PAGE 12 — KITS DE FERRAMENTAS
  {
    id: 'pdf-soldering-kit-10pcs',
    namePt: 'Kit de Soldadura Eletrónica Profissional (10 pcs)',
    nameEn: 'Professional Electronics Soldering Kit (10 pcs)',
    category: 'boards_cables_kits',
    categoryLabelPt: 'Placas, Cabos & Kits',
    categoryLabelEn: 'Boards, Cables & Kits',
    priceKz: 23350,
    imageUrl: solderingKitImg,
    fallbackVisual: 'kit',
    shortCaptionPt:
      'Conjunto completo de 10 peças com ferro de soldar ajustável, sugador de solda, pontas extra, pinça ESD, estanho e estojo.',
    shortCaptionEn: '10-piece soldering kit featuring adjustable iron, desoldering pump, extra tips, ESD tweezers, and case.',
    specs: ['10 peças profissionais', 'Inclui estojo de transporte'],
    catalogPage: 12,
  },
  {
    id: 'pdf-network-kit-10pcs',
    namePt: 'Kit de Ferramentas de Rede RJ45 e RJ11 (10 pcs)',
    nameEn: 'RJ45 & RJ11 Network Tool Kit (10 pcs)',
    category: 'boards_cables_kits',
    categoryLabelPt: 'Placas, Cabos & Kits',
    categoryLabelEn: 'Boards, Cables & Kits',
    priceKz: 27500,
    imageUrl: WIKI.crimper,
    fallbackVisual: 'kit',
    shortCaptionPt:
      'Maleta técnica completa com alicate de cravar RJ45/RJ11, testador de cabos LED, descarnadores e ferramentas de impacto.',
    shortCaptionEn: '10-piece network installation kit with RJ45/RJ11 crimper, LED cable tester, punch-down tool, and strippers.',
    specs: ['10 ferramentas em estojo', 'Alicate + Testador RJ45/RJ11'],
    catalogPage: 12,
  },
];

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
