import React, { useState, useEffect } from "react";
import { useEditor } from "../store";
import {
  Calculator,
  Layers,
  Cpu,
  Code,
  LogOut,
  Info,
  Star,
  Copy,
  Box,
  List,
  Search,
  Settings,
  Image as ImageIcon,
  Sparkles,
  Languages,
  Menu,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ResistorCalculator } from "./ResistorCalculator";
import { ProjectManager } from "./ProjectManager";
import { AllvaCreator } from "./AllvaCreator";
import { FootprintEditor } from "./FootprintEditor";
import { InteractiveTour, STUDY_HUB_TOUR_STEPS, STUDY_HUB_TOUR_STEPS_EN } from "./InteractiveTour";
import { LIBRARY_COMPONENT_EN, tr } from "../lib/i18n";

export function Dashboard({ onLaunchEditor, onBackToStore }: { onLaunchEditor: () => void; onBackToStore?: () => void }) {
  const { language, setLanguage, userMode, setUserMode, addCustomComponent, customComponents, setIsAIChatOpen, pendingCreatorImport } = useEditor();
  const [menuOpen, setMenuOpen] = useState(false);
  const [showFootprintEditor, setShowFootprintEditor] = useState(false);
  const [showTour, setShowTour] = useState(() => {
    try {
      return localStorage.getItem("tour_completed_studyhub") !== "true";
    } catch {
      return false;
    }
  });
  const [activeTab, setActiveTab] = useState<
    "calculator" | "components" | "projects" | "blueprint"
  >(() => (pendingCreatorImport ? "blueprint" : "projects"));

  useEffect(() => {
    if (pendingCreatorImport) {
      setActiveTab("blueprint");
    }
  }, [pendingCreatorImport]);

  const [compSearch, setCompSearch] = useState("");
  const [compCategory, setCompCategory] = useState("all");

  const libraryComponents = [
    {
      name: "Arduino Uno",
      type: "Microcontrolador",
      desc: "Placa baseada no chip ATmega328P. Ideal para prototipagem.",
      spec1: "Voltagem: 5V",
      spec2: "Pinos: 14 Dig / 6 Ana",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Arduino_Uno_-_R3.jpg/330px-Arduino_Uno_-_R3.jpg",
      illustration: "mcu" as const,
    },
    {
      name: "ESP32",
      type: "Microcontrolador WiFi/BT",
      desc: "Chip de rede e dual-core.",
      spec1: "Voltagem: 3.3V",
      spec2: "Frequência: 160-240 MHz",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Espressif_ESP-WROOM-32_Wi-Fi_%26_Bluetooth_Module.jpg/330px-Espressif_ESP-WROOM-32_Wi-Fi_%26_Bluetooth_Module.jpg",
      illustration: "mcu" as const,
    },
    {
      name: "ESP32-S3",
      type: "Microcontrolador WiFi/BLE",
      desc: "MCU dual-core Xtensa LX7 com aceleração vetorial para IA e USB OTG nativo.",
      spec1: "Voltagem: 3.3V",
      spec2: "Frequência: até 240 MHz",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/ESP32-S3_on_paper.jpg/330px-ESP32-S3_on_paper.jpg",
      illustration: "mcu" as const,
    },
    {
      name: "ESP32-CAM",
      type: "Microcontrolador Câmera",
      desc: "Módulo ESP32 integrado com câmera OV2640 e slot para cartão microSD.",
      spec1: "Voltagem: 5V / 3.3V",
      spec2: "Câmera: 2MP OV2640",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/ESP32-CAM.jpg/330px-ESP32-CAM.jpg",
      illustration: "mcu" as const,
    },
    {
      name: "Raspberry Pi",
      type: "Microcontrolador",
      desc: "Mini computador completo (Linux).",
      spec1: "Voltagem: 5V",
      spec2: "GPIO: 40 pinos",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Raspberry_Pi_1%2C_Pi_5%2C_Pi_400%2C_Pico_and_Zero_2_%28cropped%29.jpg/330px-Raspberry_Pi_1%2C_Pi_5%2C_Pi_400%2C_Pico_and_Zero_2_%28cropped%29.jpg",
      illustration: "mcu" as const,
    },
    {
      name: "ATtiny85",
      type: "Microcontrolador AVR",
      desc: "Microcontrolador compacto de 8 pinos ideal para projetos miniaturizados.",
      spec1: "Voltagem: 2.7V - 5.5V",
      spec2: "Memória Flash: 8 KB",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Digispark.agr.jpg/330px-Digispark.agr.jpg",
      illustration: "mcu" as const,
    },
    {
      name: "STM32 BluePill",
      type: "Microcontrolador ARM",
      desc: "Placa ARM Cortex-M3 de 32 bits com alta velocidade e periféricos avançados.",
      spec1: "Voltagem: 3.3V",
      spec2: "Clock: 72 MHz (STM32F103)",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b0/Blue_Pill.jpg/330px-Blue_Pill.jpg",
      illustration: "mcu" as const,
    },
    {
      name: "Wi-Fi ESP8266",
      type: "Microcontrolador / Módulo",
      desc: "Módulo Wi-Fi econômico muito utilizado em automação e dispositivos IoT.",
      spec1: "Voltagem: 3.3V",
      spec2: "Interface: UART / GPIO",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/ESP8266_module_02.jpg/330px-ESP8266_module_02.jpg",
      illustration: "mcu" as const,
    },
    {
      name: "Led",
      type: "Componente Ativo / Opto",
      desc: "Diodo Emissor de Luz.",
      spec1: "Corrente máx: 20mA",
      spec2: "Queda de tensão: 1.8-3.3V",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/5mm_Red_LED.jpg/330px-5mm_Red_LED.jpg",
      illustration: "led" as const,
    },
    {
      name: "Lâmpada",
      type: "Componente Ativo / Opto",
      desc: "Carga resistiva luminosa para indicação e testes de potência em circuitos.",
      spec1: "Conversão térmica/luz",
      spec2: "Uso: AC ou DC",
      imageUrl: "https://upload.wikimedia.org/wikipedia/commons/2/29/Lightbulb.jpg",
      illustration: "led" as const,
    },
    {
      name: "Capacitor",
      type: "Componente Passivo",
      desc: "Armazena energia em campo elétrico.",
      spec1: "Unidade: Farads (F)",
      spec2: "Tipos: Cerâmico, Filme",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Capacitors_%287189597135%29.jpg/330px-Capacitors_%287189597135%29.jpg",
      illustration: "capacitor" as const,
    },
    {
      name: "Capacitor Eletrolítico",
      type: "Componente Passivo",
      desc: "Capacitor polarizado de grande valor.",
      spec1: "Possui polaridade",
      spec2: "Alta capacitância",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f6/Electrolytic_capacitors-P1090328.JPG/330px-Electrolytic_capacitors-P1090328.JPG",
      illustration: "capacitor" as const,
    },
    {
      name: "Resistor",
      type: "Componente Passivo",
      desc: "Limita o fluxo de corrente (Lei de Ohm).",
      spec1: "Unidade: Ohms (Ω)",
      spec2: "Potência Típica: 1/4W",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Electronic-Axial-Lead-Resistors-Array.png/330px-Electronic-Axial-Lead-Resistors-Array.png",
      illustration: "resistor" as const,
    },
    {
      name: "Potenciômetro",
      type: "Componente Passivo",
      desc: "Resistor variável de 3 terminais usado como divisor de tensão ajustável.",
      spec1: "Valores: 1kΩ - 100kΩ",
      spec2: "Cursor central móvel",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b5/Potentiometer.jpg/330px-Potentiometer.jpg",
      illustration: "resistor" as const,
    },
    {
      name: "Indutor",
      type: "Componente Passivo",
      desc: "Armazena energia em campo magnético.",
      spec1: "Unidade: Henrys (H)",
      spec2: "Reativo a corrente alternada",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Electronic_component_inductors.jpg/330px-Electronic_component_inductors.jpg",
      illustration: "inductor" as const,
    },
    {
      name: "Cristal Oscilador",
      type: "Componente Passivo",
      desc: "Ressonador piezelétrico de quartzo para geração de clock de alta precisão.",
      spec1: "Frequência típica: 16 MHz",
      spec2: "Estabilidade em ppm",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Crystal_oscillator_16MHz.jpg/330px-Crystal_oscillator_16MHz.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Diodo",
      type: "Semicondutor",
      desc: "Permite corrente em única direção.",
      spec1: "V de bloqueio",
      spec2: "Queda silício: 0.7V",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Diode-closeup.jpg/330px-Diode-closeup.jpg",
      illustration: "diode" as const,
    },
    {
      name: "Diodo Zener",
      type: "Semicondutor",
      desc: "Diodo projetado para conduzir em polarização reversa e regular tensão.",
      spec1: "Regulação: Tensão Zener (Vz)",
      spec2: "Proteção e referência",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/42/1N829_Zener_Diode.jpg/330px-1N829_Zener_Diode.jpg",
      illustration: "diode" as const,
    },
    {
      name: "Transistor NPN",
      type: "Semicondutor",
      desc: "Amplificador / Chave controlada por corrente base.",
      spec1: "Polaridade: NPN",
      spec2: "Conduz quando Vb > Ve",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/Transistorer_%28cropped%29.jpg/330px-Transistorer_%28cropped%29.jpg",
      illustration: "transistor" as const,
    },
    {
      name: "Transistor PNP",
      type: "Semicondutor",
      desc: "Semelhante ao NPN, ativado com tensão invertida na base.",
      spec1: "Polaridade: PNP",
      spec2: "Conduz quando Ve > Vb",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/Transistorer_%28cropped%29.jpg/330px-Transistorer_%28cropped%29.jpg",
      illustration: "transistor" as const,
    },
    {
      name: "MOSFET Canal N",
      type: "Semicondutor",
      desc: "Chave controlada por tensão no gate.",
      spec1: "Canal: N",
      spec2: "Alta impedância de entrada",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/D2PAK.JPG/330px-D2PAK.JPG",
      illustration: "transistor" as const,
    },
    {
      name: "MOSFET Canal P",
      type: "Semicondutor",
      desc: "Chave controlada por tensão, inverso do N.",
      spec1: "Canal: P",
      spec2: "Liga com Gate em GND",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/D2PAK.JPG/330px-D2PAK.JPG",
      illustration: "transistor" as const,
    },
    {
      name: "Timer 555",
      type: "Circuito Integrado",
      desc: "Usado para osciladores e timers.",
      spec1: "Modos: Astável, Mono",
      spec2: "Faixa de tensão: 4.5V-15V",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/Signetics_NE555N.JPG/330px-Signetics_NE555N.JPG",
      illustration: "ic" as const,
    },
    {
      name: "Amplificador Op (OpAmp)",
      type: "Circuito Integrado",
      desc: "Amplificador diferencial de alta impedância.",
      spec1: "Ganho ideal: Infinito",
      spec2: "Pinos: Inversor / Não-Inv",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/43/Ua741_opamp.jpg/330px-Ua741_opamp.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Portas Lógicas",
      type: "Circuito Integrado",
      desc: "Realiza álgebra booleana (AND, OR, NAND, XOR).",
      spec1: "Tecnologia: TTL/CMOS",
      spec2: "Série 74xx / 4000",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/TexasInstruments_7400_chip%2C_view_and_element_placement.jpg/330px-TexasInstruments_7400_chip%2C_view_and_element_placement.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Driver A4988",
      type: "Módulo / Driver",
      desc: "Controlador de micropassos para motores de passo bipolares.",
      spec1: "Corrente: até 2A/bobina",
      spec2: "Passos: Full a 1/16",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9a/A4988_stepper_motor_driver.jpg/330px-A4988_stepper_motor_driver.jpg",
      illustration: "ic" as const,
    },
    {
      name: "LDR (Fotoresistor)",
      type: "Sensor",
      desc: "Resistor dependente de luz cuja resistência cai conforme a luminosidade aumenta.",
      spec1: "Escuro: > 1MΩ",
      spec2: "Claro: ~100Ω - 2kΩ",
      imageUrl: "https://upload.wikimedia.org/wikipedia/commons/6/66/Photoresistor.jpg",
      illustration: "resistor" as const,
    },
    {
      name: "Termistor NTC",
      type: "Sensor",
      desc: "Sensor de temperatura com coeficiente negativo de resistência.",
      spec1: "Valor típico: 10kΩ @ 25°C",
      spec2: "R cai ao aquecer",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/NTC_Thermistor.jpg/330px-NTC_Thermistor.jpg",
      illustration: "resistor" as const,
    },
    {
      name: "Ultrassônico HC-SR04",
      type: "Sensor",
      desc: "Sensor de distância por ondas ultrassônicas sem contato.",
      spec1: "Alcance: 2cm a 400cm",
      spec2: "Pinos: VCC, Trig, Echo, GND",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/HC_SR04_Ultrasonic_Module.jpg/330px-HC_SR04_Ultrasonic_Module.jpg",
      illustration: "ic" as const,
    },
    {
      name: "DHT11 (Temp & Umidade)",
      type: "Sensor",
      desc: "Sensor digital calibrado de temperatura e umidade relativa.",
      spec1: "Faixa: 0-50°C / 20-90% UR",
      spec2: "Protocolo: Single-Wire",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Dht11_term_and_humidity_sensor.jpg/330px-Dht11_term_and_humidity_sensor.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Sensor de Gás MQ-2",
      type: "Sensor",
      desc: "Detector de gases inflamáveis e fumaça (GLP, propano, metano).",
      spec1: "Alimentação: 5V",
      spec2: "Saída: Analógica + Digital",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Gas-Sensor.jpg/330px-Gas-Sensor.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Acelerômetro MPU-6050",
      type: "Sensor",
      desc: "Módulo IMU de 6 eixos (acelerômetro 3 eixos + giroscópio 3 eixos).",
      spec1: "Interface: I2C (SDA/SCL)",
      spec2: "Alimentação: 3.3V - 5V",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/GY-521_MPU-6050_Module_3_Axis_Gyroscope_%2B_Accelerometer_0487.jpg/330px-GY-521_MPU-6050_Module_3_Axis_Gyroscope_%2B_Accelerometer_0487.jpg",
      illustration: "ic" as const,
    },
    {
      name: "GPS NEO-6M",
      type: "Sensor / Módulo",
      desc: "Receptor de posicionamento global por satélite com antena cerâmica.",
      spec1: "Interface: UART (TX/RX)",
      spec2: "Protocolo: NMEA 9600 bps",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/Adafruit_GPS_Module_Breakout.jpg/330px-Adafruit_GPS_Module_Breakout.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Bluetooth HC-05",
      type: "Sensor / Módulo",
      desc: "Módulo transceptor Bluetooth serial (SPP) mestre/escravo para comunicação sem fio.",
      spec1: "Interface: UART TX/RX",
      spec2: "Alcance: até 10 metros",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Arduino_UNO_%2B_HC-SR04_%2B_HC_05_%2B_breadboard_-_bird%27s_eye_00.jpg/330px-Arduino_UNO_%2B_HC-SR04_%2B_HC_05_%2B_breadboard_-_bird%27s_eye_00.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Display OLED",
      type: "Módulo / Display",
      desc: "Tela orgânica de alto contraste com controlador I2C/SPI sem backlight.",
      spec1: "Resolução: 128x64 px",
      spec2: "Interface: I2C / SPI",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d7/OLEDScreen.jpg/330px-OLEDScreen.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Display 7-Segmentos",
      type: "Módulo / Display",
      desc: "Conjunto de LEDs em formato numérico para exibição de dígitos.",
      spec1: "Tipos: Ânodo / Cátodo Comum",
      spec2: "7 segmentos + ponto decimal",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ed/7_Segment_Display2.jpg/330px-7_Segment_Display2.jpg",
      illustration: "led" as const,
    },
    {
      name: "Pulsador / Chave Táctil",
      type: "Módulo / Eletromecânico",
      desc: "Interruptor momentâneo para entrada de comandos digitais e reset.",
      spec1: "Contato: NA momentâneo",
      spec2: "Montagem: 4 pinos THT/SMD",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/Tactile_switch_disassembled.jpg/330px-Tactile_switch_disassembled.jpg",
      illustration: "connector" as const,
    },
    {
      name: "Buzzer",
      type: "Módulo / Atuador",
      desc: "Transdutor sonoro eletromagnético ou piezelétrico para alertas e tons.",
      spec1: "Tensão: 3V - 5V",
      spec2: "Frequência audível: 2-4 kHz",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/Electromagnetic_buzzer_05.jpg/330px-Electromagnetic_buzzer_05.jpg",
      illustration: "connector" as const,
    },
    {
      name: "Relé Eletromecânico",
      type: "Módulo / Atuador",
      desc: "Chave acionada por bobina magnética para isolar e comutar cargas de potência.",
      spec1: "Contatos: COM, NA, NF",
      spec2: "Isolação galvânica",
      imageUrl: "https://upload.wikimedia.org/wikipedia/commons/2/24/Relay.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Módulo Relé 5V",
      type: "Módulo / Atuador",
      desc: "Placa pronta com relé, transistor driver e diodo de proteção para microcontroladores.",
      spec1: "Controle: Sinal lógico 5V",
      spec2: "Carga: até 10A 250VAC",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/SRD-05VDC-SL-C_5V_one-channel_relay_module.jpg/330px-SRD-05VDC-SL-C_5V_one-channel_relay_module.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Motor DC",
      type: "Módulo / Atuador",
      desc: "Motor de corrente contínua para rotação contínua com controle por PWM.",
      spec1: "Controle de velocidade: PWM",
      spec2: "Inversão via Ponte H",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/DC_motor.JPG/330px-DC_motor.JPG",
      illustration: "inductor" as const,
    },
    {
      name: "Motor de Passo",
      type: "Módulo / Atuador",
      desc: "Motor síncrono que divide a rotação em passos discretos de alta precisão.",
      spec1: "Controle angular preciso",
      spec2: "Fases: Unipolar / Bipolar",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/28BYJ-48_unipolar_stepper_motor_with_ULN2003_driver.jpg/330px-28BYJ-48_unipolar_stepper_motor_with_ULN2003_driver.jpg",
      illustration: "inductor" as const,
    },
    {
      name: "Servo Motor",
      type: "Módulo / Atuador",
      desc: "Atuador com engrenagens e controle de posição angular em malha fechada.",
      spec1: "Ângulo típico: 0° a 180°",
      spec2: "Sinal: Pulso PWM 50Hz",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Tower_Pro_SG90_micro_servo_motor.jpg/330px-Tower_Pro_SG90_micro_servo_motor.jpg",
      illustration: "inductor" as const,
    },
    {
      name: "Fonte DC",
      type: "Energia",
      desc: "Fonte de alimentação em corrente contínua regulada para bancada e circuitos.",
      spec1: "Tensão contínua (VCC / GND)",
      spec2: "Proteção de corrente",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Bench_power_supply.jpg/330px-Bench_power_supply.jpg",
      illustration: "connector" as const,
    },
    {
      name: "Bateria 9V",
      type: "Energia",
      desc: "Pilha portátil padrão PP3 para alimentação autônoma de protótipos.",
      spec1: "Tensão nominal: 9V DC",
      spec2: "Capacidade típica: ~500mAh",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1e/Panasonic-PP3-9volt-battery.jpg/330px-Panasonic-PP3-9volt-battery.jpg",
      illustration: "connector" as const,
    },
    {
      name: "Bateria CR2032",
      type: "Energia",
      desc: "Célula moeda de lítio compacta usada em RTCs, memórias e placas portáteis.",
      spec1: "Tensão nominal: 3.0V",
      spec2: "Diâmetro: 20mm x 3.2mm",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Battery-lithium-cr2032.jpg/330px-Battery-lithium-cr2032.jpg",
      illustration: "via" as const,
    },
    {
      name: "Fonte AC / Transformador",
      type: "Energia",
      desc: "Fonte senoidal de corrente alternada para retificação e ensaios AC.",
      spec1: "Onda senoidal (Vp / Hz)",
      spec2: "Frequência padrão: 50/60 Hz",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/Electronic_component_transformers.jpg/330px-Electronic_component_transformers.jpg",
      illustration: "inductor" as const,
    },
    {
      name: "Voltímetro",
      type: "Instrumento",
      desc: "Instrumento ligado em paralelo para medir a diferença de potencial elétrico.",
      spec1: "Ligação: Em paralelo",
      spec2: "Alta impedância interna",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/16/Voltmeter.jpg/330px-Voltmeter.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Amperímetro",
      type: "Instrumento",
      desc: "Instrumento ligado em série para medir a intensidade de corrente elétrica.",
      spec1: "Ligação: Em série",
      spec2: "Baixíssima resistência",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/An_Ammeter.jpg/330px-An_Ammeter.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Multímetro Digital",
      type: "Instrumento",
      desc: "Medidor multifunção para tensão, corrente, resistência e continuidade.",
      spec1: "Modos: V, A, Ω, Diodo",
      spec2: "Leitura digital direta",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Digital_Multimeter_Aka.jpg/330px-Digital_Multimeter_Aka.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Osciloscópio",
      type: "Instrumento",
      desc: "Analisa formas de onda no domínio do tempo, frequência, ruído e sinais PWM.",
      spec1: "Eixos: Tensão x Tempo",
      spec2: "Captura transientes rápidos",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Digital_oscilloscope_in_use.jpg/330px-Digital_oscilloscope_in_use.jpg",
      illustration: "ic" as const,
    },
    {
      name: "Protoboard",
      type: "Placas & PCB",
      desc: "Placa de ensaio reutilizável para montagem rápida sem solda.",
      spec1: "Barramentos de energia",
      spec2: "Trilhas de sinal",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/Breadboard.png/330px-Breadboard.png",
      illustration: "pcb" as const,
    },
    {
      name: "PCB Rígida (FR-4)",
      type: "Placas & PCB",
      desc: "Suporta e conecta componentes eletrônicos através de trilhas condutoras de cobre.",
      spec1: "Substrato: Fibra FR-4",
      spec2: "Trilhas: Cobre (Cu)",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/SEG_DVD_430_-_Printed_circuit_board-4276.jpg/330px-SEG_DVD_430_-_Printed_circuit_board-4276.jpg",
      illustration: "pcb" as const,
    },
    {
      name: "PCB Flexível (Poliimida)",
      type: "Placas & PCB",
      desc: "Circuitos montados em filme plástico flexível permitindo dobra em espaços apertados.",
      spec1: "Base: Poliimida (Kapton)",
      spec2: "Uso: Wearables e módulos",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c4/FPC_PANEL.pdf/page1-330px-FPC_PANEL.pdf.jpg",
      illustration: "pcb" as const,
    },
    {
      name: "Top Layer (Cobre Superior)",
      type: "Camada PCB",
      desc: "Camada de cobre na face superior da placa, representada em vermelho no editor.",
      spec1: "Cor no editor: Vermelho",
      spec2: "Roteamento SMD e sinais",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Solderedjoint.jpg/330px-Solderedjoint.jpg",
      illustration: "layer_top" as const,
    },
    {
      name: "Bottom Layer (Cobre Inferior)",
      type: "Camada PCB",
      desc: "Camada de cobre na face inferior da placa, representada em azul no editor.",
      spec1: "Cor no editor: Azul",
      spec2: "Plano de terra e retornos",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/NatCopper.jpg/330px-NatCopper.jpg",
      illustration: "layer_bottom" as const,
    },
    {
      name: "Pads e Vias",
      type: "Camada PCB",
      desc: "Pads são pontos metálicos para soldar pinos; Vias são furos metalizados entre camadas.",
      spec1: "Pads: THT e SMD",
      spec2: "Vias: Conexão Top ↔ Bottom",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/Via_Types.svg/330px-Via_Types.svg.png",
      illustration: "via" as const,
    },
    {
      name: "Pad SMD",
      type: "Footprint PCB",
      desc: "Área de cobre plana na superfície da PCB para soldagem de componentes SMD sem furação.",
      spec1: "Camada: Top ou Bottom",
      spec2: "Alta densidade na placa",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/SMD-PCB.jpg/330px-SMD-PCB.jpg",
      illustration: "pcb" as const,
    },
    {
      name: "DIP-8",
      type: "Footprint PCB",
      desc: "Encapsulamento Dual In-line de 8 pinos Through-Hole com passo padrão de 2.54mm.",
      spec1: "Pitch: 2.54 mm (0.1\")",
      spec2: "Montagem: THT",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/DIP-8_BIOS_chip.jpg/330px-DIP-8_BIOS_chip.jpg",
      illustration: "ic" as const,
    },
    {
      name: "SOT-23",
      type: "Footprint PCB",
      desc: "Encapsulamento SMD pequeno de 3 a 6 terminais para transistores, diodos e reguladores.",
      spec1: "Montagem: Superfície (SMD)",
      spec2: "Tamanho compacto",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b0/SOT23.jpg/330px-SOT23.jpg",
      illustration: "transistor" as const,
    },
    {
      name: "TO-220",
      type: "Footprint PCB",
      desc: "Encapsulamento de potência com aba metálica para fixação de dissipador térmico.",
      spec1: "Uso: MOSFETs / Reguladores",
      spec2: "Alta dissipação térmica",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/TO-220_Package_Four_Different_Projections.jpg/330px-TO-220_Package_Four_Different_Projections.jpg",
      illustration: "transistor" as const,
    },
    {
      name: "SOP / SOIC",
      type: "Footprint PCB",
      desc: "Encapsulamento SMD com terminais em asa de gaivota em dois lados opostos.",
      spec1: "Pitch típico: 1.27 mm",
      spec2: "Montagem: SMD",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/NE555_DIP_%26_SOIC.jpg/330px-NE555_DIP_%26_SOIC.jpg",
      illustration: "ic" as const,
    },
    {
      name: "QFP / LQFP",
      type: "Footprint PCB",
      desc: "Encapsulamento SMD quadrado com pinos nos quatro lados para MCUs de alta pinagem.",
      spec1: "Pitch: 0.4mm - 0.8mm",
      spec2: "Montagem: SMD",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/NXP_ARM_ICs_in_SMD_packages.jpg/330px-NXP_ARM_ICs_in_SMD_packages.jpg",
      illustration: "ic" as const,
    },
    {
      name: "BGA (Ball Grid Array)",
      type: "Footprint PCB",
      desc: "Encapsulamento de altíssima densidade com matriz de esferas de solda na base.",
      spec1: "Soldagem: Reflow / BGA",
      spec2: "Uso: Processadores e FPGAs",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/BGA_%28ball_grid_array%29.jpg/330px-BGA_%28ball_grid_array%29.jpg",
      illustration: "ic" as const,
    },
    {
      name: "USB-C",
      type: "Conectores e Placas",
      desc: "Conector reversível de alta potência e transmissão de dados.",
      spec1: "VCC e GND",
      spec2: "D+ / D- e CC1 / CC2",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/USB-C_plug%2C_focus_stacked.jpg/330px-USB-C_plug%2C_focus_stacked.jpg",
      illustration: "connector" as const,
    },
    {
      name: "Micro-USB",
      type: "Conectores e Placas",
      desc: "Conector compacto de 5 pinos amplamente usado para alimentação 5V e dados USB 2.0.",
      spec1: "Pinos: VBUS, D-, D+, ID, GND",
      spec2: "Padrão comum em placas",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Micro_USB.jpg/330px-Micro_USB.jpg",
      illustration: "connector" as const,
    },
    {
      name: "Pin Header",
      type: "Conectores e Placas",
      desc: "Barra de pinos machos de 2.54mm para interligação de módulos e jumpers na PCB.",
      spec1: "Passo: 2.54 mm",
      spec2: "Montagem: Fileira simples/dupla",
      imageUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/6_Pin_Header.jpg/330px-6_Pin_Header.jpg",
      illustration: "connector" as const,
    }
  ];

  const customLibraryComponents = customComponents.map(c => ({
    name: c.label,
    type: tr(language, "Componente Customizado", "Custom Component"),
    desc: tr(language, "Footprint / Símbolo customizado pelo usuário.", "User-created custom footprint / schematic symbol."),
    spec1: `Pads: ${c.pads?.length || 0}`,
    spec2: tr(language, "Gerado no editor", "Created in editor"),
    imageUrl: "",
    illustration: "ic" as const,
    isCustom: true
  }));

  const localizedBaseLibrary = libraryComponents.map((item) => {
    const en = LIBRARY_COMPONENT_EN[item.name];
    return {
      ...item,
      displayName: language === "en" && en ? en.nameEn : item.name,
      displayType: language === "en" && en ? en.typeEn : item.type,
      displayDesc: language === "en" && en ? en.descEn : item.desc,
      displaySpec1: language === "en" && en ? en.spec1En : item.spec1,
      displaySpec2: language === "en" && en ? en.spec2En : item.spec2,
    };
  });

  const localizedCustomLibrary = customLibraryComponents.map((item) => ({
    ...item,
    displayName: item.name,
    displayType: item.type,
    displayDesc: item.desc,
    displaySpec1: item.spec1,
    displaySpec2: item.spec2,
  }));

  const allLibraryItems = [...localizedBaseLibrary, ...localizedCustomLibrary];

  const filteredLibrary = allLibraryItems.filter(item => {
    const q = compSearch.toLowerCase();
    const matchesSearch =
      item.displayName.toLowerCase().includes(q) ||
      item.displayType.toLowerCase().includes(q) ||
      item.displayDesc.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q);
    
    if (!matchesSearch) return false;
    if (compCategory === "all") return true;
    if (compCategory === "passive") return item.type.includes("Passivo");
    if (compCategory === "ic") return item.type.includes("Integrado") || item.type.includes("Microcontrolador") || item.type.includes("Semicondutor");
    if (compCategory === "sensor") return item.type.includes("Sensor") || item.type.includes("Módulo");
    if (compCategory === "power") return item.type.includes("Energia") || item.type.includes("Instrumento");
    if (compCategory === "pcb") return item.type.includes("PCB");
    if (compCategory === "connector") return item.type.includes("Conectores");
    if (compCategory === "custom") return (item as any).isCustom;
    return true;
  });

  if (activeTab === "blueprint") {
    return (
      <div className="h-[100dvh] w-full bg-[#0f0f13] overflow-hidden relative">
        <AllvaCreator onExit={() => setActiveTab("projects")} />
      </div>
    );
  }

  const handleSelectHubTab = (tab: "projects" | "components" | "calculator" | "blueprint") => {
    setActiveTab(tab);
    setMenuOpen(false);
  };

  return (
    <div className="h-[100dvh] w-full bg-[#0f0f13] flex flex-col overflow-hidden relative">
      {/* Clean Single-Row Header matching Store Portal (Menu button top-right, no Login/Logout-to-Login) */}
      <header className="shrink-0 bg-[#14141a]/95 backdrop-blur-md border-b border-[#2d2d33] z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleSelectHubTab("projects")}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#0a2f35] shrink-0">
              <img
                src="/assets/aistudio/IMG_8017_c360fe63.jpeg"
                alt="AllvaTronics"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="font-bold text-white tracking-tight text-base whitespace-nowrap truncate">
              {tr(language, "Hub de Estudo", "Study Hub")}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-expanded={menuOpen}
            aria-label={tr(language, "Abrir menu do Hub de Estudo", "Open Study Hub menu")}
            className="px-3.5 py-2 rounded-xl bg-[#1a1a23] hover:bg-[#242432] border border-[#2d2d39] text-slate-100 text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <Menu className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{tr(language, "Menu", "Menu")}</span>
          </button>
        </div>
      </header>

      {/* Top-Right Slide-Over Menu Drawer (like Store Portal) */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end"
            onClick={() => setMenuOpen(false)}
          >
            <motion.aside
              initial={{ x: 320 }}
              animate={{ x: 0 }}
              exit={{ x: 320 }}
              transition={{ type: "spring", damping: 30, stiffness: 320 }}
              className="w-full max-w-xs bg-[#14141c] border-l border-[#2d2d33] h-full flex flex-col shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-[#24242c] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg overflow-hidden bg-[#0a2f35] shrink-0">
                    <img
                      src="/assets/aistudio/IMG_8017_c360fe63.jpeg"
                      alt="AllvaTronics"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="font-bold text-white text-sm truncate">
                    {tr(language, "Hub de Estudo", "Study Hub")}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label={tr(language, "Fechar menu", "Close menu")}
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#24242c] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto p-4 space-y-2">
                <button
                  type="button"
                  onClick={() => handleSelectHubTab("projects")}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === "projects"
                      ? "bg-teal-500/15 text-teal-300 border border-teal-500/40"
                      : "text-slate-200 hover:bg-[#1f1f2a] border border-transparent"
                  }`}
                >
                  <Layers className="w-4 h-4 shrink-0" />
                  <span>{tr(language, "Projetos", "Projects")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectHubTab("components")}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === "components"
                      ? "bg-teal-500/15 text-teal-300 border border-teal-500/40"
                      : "text-slate-200 hover:bg-[#1f1f2a] border border-transparent"
                  }`}
                >
                  <Cpu className="w-4 h-4 shrink-0" />
                  <span>{tr(language, "Biblioteca", "Library")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectHubTab("calculator")}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === "calculator"
                      ? "bg-teal-500/15 text-teal-300 border border-teal-500/40"
                      : "text-slate-200 hover:bg-[#1f1f2a] border border-transparent"
                  }`}
                >
                  <Calculator className="w-4 h-4 shrink-0" />
                  <span>{tr(language, "Calculadora", "Calculator")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectHubTab("blueprint")}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-200 hover:bg-[#1f1f2a] border border-transparent transition-colors cursor-pointer"
                >
                  <Code className="w-4 h-4 shrink-0" />
                  <span>AllvaCreator</span>
                </button>

                <div className="pt-3 mt-3 border-t border-[#24242c] space-y-2">
                  <div className="flex items-center justify-between px-2 py-1">
                    <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                      <Languages className="w-3.5 h-3.5 text-teal-400" />
                      <span>{tr(language, "Idioma", "Language")}</span>
                    </span>
                    <div
                      role="group"
                      aria-label={tr(language, "Selecionar idioma", "Select language")}
                      className="inline-flex items-center bg-[#0f0f13] border border-[#2d2d33] rounded-lg p-0.5 gap-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => setLanguage("pt")}
                        aria-pressed={language === "pt"}
                        className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                          language === "pt"
                            ? "bg-teal-600 text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        PT
                      </button>
                      <button
                        type="button"
                        onClick={() => setLanguage("en")}
                        aria-pressed={language === "en"}
                        className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                          language === "en"
                            ? "bg-teal-600 text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        EN
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setShowTour(true);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold text-teal-300 hover:bg-teal-500/10 transition-colors cursor-pointer"
                  >
                    <Info className="w-4 h-4 shrink-0" />
                    <span>{tr(language, "Guia do Hub", "Hub Guide")}</span>
                  </button>
                </div>
              </nav>

              <div className="p-4 border-t border-[#24242c] space-y-2">
                {onBackToStore && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onBackToStore();
                    }}
                    className="w-full bg-[#0f0f13] hover:bg-[#1f2937] border border-emerald-500/40 text-emerald-300 hover:text-white flex items-center justify-center gap-2 py-2.5 text-xs rounded-xl font-semibold transition cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>{tr(language, "Sair para o Início", "Exit to Home")}</span>
                  </button>
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 relative scroll-smooth overflow-y-auto p-3 sm:p-6 pb-20">
        {activeTab === "projects" && (
          <div className="space-y-5 max-w-6xl mx-auto">
            <div className="relative rounded-2xl overflow-hidden border border-[#2d2d39] h-36 sm:h-44 shadow-xl">
              <img
                src={
                  userMode === "beginner"
                    ? "/src/assets/images/mode_beginner_bench_1798287716556.jpg"
                    : "/src/assets/images/mode_pro_lab_1798287716375.jpg"
                }
                alt={
                  userMode === "beginner"
                    ? tr(language, "Bancada do Modo Iniciante", "Beginner Mode Workbench")
                    : tr(language, "Laboratório do Modo Profissional", "Professional Mode Lab")
                }
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-all duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0b0b10]/90 via-[#0b0b10]/55 to-transparent" />
              <div className="absolute inset-y-0 left-0 flex flex-col justify-center px-5 sm:px-7 max-w-md">
                <span
                  className={`text-[11px] font-semibold mb-1 ${
                    userMode === "beginner" ? "text-teal-300" : "text-purple-300"
                  }`}
                >
                  {userMode === "beginner"
                    ? tr(language, "Modo Iniciante ativo", "Beginner Mode active")
                    : tr(language, "Modo Profissional ativo", "Professional Mode active")}
                </span>
                <h2 className="text-lg sm:text-2xl font-bold text-white leading-tight">
                  {userMode === "beginner"
                    ? tr(language, "Aprenda eletrónica passo a passo", "Learn electronics step by step")
                    : tr(language, "Engenharia avançada e PCB multicamada", "Advanced engineering & multi-layer PCB")}
                </h2>
              </div>
            </div>
            <ProjectManager onLaunchEditor={onLaunchEditor} />
          </div>
        )}
        {activeTab === "calculator" && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div>
              <h1 className="text-xl font-bold text-white mb-1">
                {tr(language, "Calculadora de Resistores e Capacitores", "Resistor & Capacitor Calculator")}
              </h1>
              <p className="text-xs text-slate-400">
                {tr(
                  language,
                  "Calcule valores de resistores por código de cores e decifre capacitores por código de 3 dígitos, pF/nF/µF e tensão.",
                  "Calculate resistor color codes and decode capacitors by 3-digit code, pF/nF/µF conversions, and rated voltage."
                )}
              </p>
            </div>

            <ResistorCalculator inline />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-6">
              <div className="bg-[#16161a] border border-[#2d2d33] rounded-lg p-3 shadow-lg">
                <h2 className="text-sm font-semibold text-white mb-1">
                  {tr(language, "Como Ler as Faixas", "How to Read the Bands")}
                </h2>
                <div className="space-y-2 text-xs text-gray-300">
                  <p>
                    <strong>{tr(language, "Resistores de 4 Faixas:", "4-Band Resistors:")}</strong>
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-gray-400">
                    <li>{tr(language, "1ª Faixa: Primeiro dígito da resistência", "1st Band: First significant digit")}</li>
                    <li>{tr(language, "2ª Faixa: Segundo dígito", "2nd Band: Second significant digit")}</li>
                    <li>{tr(language, "3ª Faixa: Multiplicador (número de zeros)", "3rd Band: Multiplier (decimal factor)")}</li>
                    <li>{tr(language, "4ª Faixa: Tolerância (%)", "4th Band: Tolerance (%)")}</li>
                  </ul>
                  <p>
                    {tr(
                      language,
                      "A resistência e a capacitância podem ser calculadas interativamente na ferramenta acima.",
                      "You can calculate resistor and capacitor values interactively using the tool above."
                    )}
                  </p>
                </div>
              </div>

              <div className="bg-[#16161a] border border-[#2d2d33] rounded-lg p-3 flex items-center justify-center shadow-lg">
                {/* Visual Resistor Example */}
                <div className="flex flex-col items-center">
                  <div className="w-40 h-8 bg-[#eee4d6] rounded-lg flex items-center justify-between px-3 shadow-inner border border-[#d6cfc5] mb-2 relative overflow-hidden isolate">
                    <div className="absolute h-1 w-full bg-gray-400 top-1/2 -mt-[2px] z-0 left-0" />
                    <div
                      className="w-3 h-full bg-[#8B4513] rounded-sm relative z-10"
                      title={tr(language, "Marrom (1)", "Brown (1)")}
                    />
                    <div
                      className="w-3 h-full bg-[#000000] rounded-sm relative z-10"
                      title={tr(language, "Preto (0)", "Black (0)")}
                    />
                    <div
                      className="w-3 h-full bg-[#FF0000] rounded-sm relative z-10"
                      title={tr(language, "Vermelho (x100)", "Red (x100)")}
                    />
                    <div className="flex-1" />
                    <div
                      className="w-3 h-full bg-[#FFD700] rounded-sm relative z-10"
                      title={tr(language, "Dourado (±5%)", "Gold (±5%)")}
                    />
                  </div>
                  <div className="text-teal-400 font-mono text-sm font-bold">
                    1000 Ω (1kΩ)
                  </div>
                  <div className="text-gray-500 text-[9px] font-mono">
                    {tr(language, "Tolerância ±5%", "Tolerance ±5%")}
                  </div>
                </div>
              </div>
            </div>

            {/* Color Table */}
            <div className="bg-[#16161a] border border-[#2d2d33] rounded-lg shadow-lg max-h-[45vh] overflow-y-auto overflow-x-auto scrollbar-thin scrollbar-thumb-[#2d2d33]">
              <table className="w-full text-left text-xs text-gray-300 min-w-[500px]">
                <thead className="bg-[#0f0f13] border-b border-[#2d2d33] text-gray-400 uppercase text-[10px] sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-2 font-semibold">{tr(language, "Cor", "Color")}</th>
                    <th className="px-4 py-2 font-semibold">{tr(language, "Dígito", "Digit")}</th>
                    <th className="px-4 py-2 font-semibold">{tr(language, "Multiplicador", "Multiplier")}</th>
                    <th className="px-4 py-2 font-semibold">{tr(language, "Tolerância", "Tolerance")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2d2d33]">
                  {[
                    { namePt: "Preto", nameEn: "Black", dig: 0, mult: "x1", tol: "-", bg: "#000", text: "#fff" },
                    { namePt: "Marrom", nameEn: "Brown", dig: 1, mult: "x10", tol: "±1%", bg: "#8B4513", text: "#fff" },
                    { namePt: "Vermelho", nameEn: "Red", dig: 2, mult: "x100", tol: "±2%", bg: "#FF0000", text: "#fff" },
                    { namePt: "Laranja", nameEn: "Orange", dig: 3, mult: "x1k", tol: "-", bg: "#FFA500", text: "#000" },
                    { namePt: "Amarelo", nameEn: "Yellow", dig: 4, mult: "x10k", tol: "-", bg: "#FFFF00", text: "#000" },
                    { namePt: "Verde", nameEn: "Green", dig: 5, mult: "x100k", tol: "±0.5%", bg: "#008000", text: "#fff" },
                    { namePt: "Azul", nameEn: "Blue", dig: 6, mult: "x1M", tol: "±0.25%", bg: "#0000FF", text: "#fff" },
                    { namePt: "Violeta", nameEn: "Violet", dig: 7, mult: "x10M", tol: "±0.1%", bg: "#EE82EE", text: "#000" },
                    { namePt: "Cinza", nameEn: "Gray", dig: 8, mult: "x100M", tol: "±0.05%", bg: "#808080", text: "#fff" },
                    { namePt: "Branco", nameEn: "White", dig: 9, mult: "x1G", tol: "-", bg: "#FFFFFF", text: "#000" },
                    { namePt: "Dourado", nameEn: "Gold", dig: "-", mult: "x0.1", tol: "±5%", bg: "#FFD700", text: "#000" },
                    { namePt: "Prateado", nameEn: "Silver", dig: "-", mult: "x0.01", tol: "±10%", bg: "#C0C0C0", text: "#000" },
                  ].map((color) => (
                    <tr
                      key={color.namePt}
                      className="hover:bg-[#2d2d33] transition-colors"
                    >
                      <td className="px-4 py-1.5">
                        <span
                          className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold"
                          style={{
                            backgroundColor: color.bg,
                            color: color.text,
                          }}
                        >
                          {language === "en" ? color.nameEn : color.namePt}
                        </span>
                      </td>
                      <td className="px-4 py-1.5 font-mono">{color.dig}</td>
                      <td className="px-4 py-1.5 font-mono">{color.mult}</td>
                      <td className="px-4 py-1.5 font-mono">{color.tol}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "components" && (
          <div className="max-w-5xl mx-auto">
            <h1 className="text-xl font-bold text-white mb-1">
              {tr(language, "Biblioteca de Componentes & PCB", "Component & PCB Library")}
            </h1>
            <p className="text-xs text-gray-400 mb-4">
              {tr(
                language,
                "Catálogo visual com componentes eletrônicos, placas de circuito impresso e materiais de PCB.",
                "Visual catalog of electronic components, printed circuit boards, and PCB substrates."
              )}
            </p>

            <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 gap-3 bg-[#16161a] p-3 rounded-lg border border-[#2d2d33]">
              <div className="flex overflow-x-auto scrollbar-hide md:custom-scrollbar space-x-1 pb-1 md:pb-0">
                {['all', 'passive', 'ic', 'sensor', 'power', 'pcb', 'connector', 'custom'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCompCategory(cat)}
                    className={`px-3 py-1.5 text-[10px] rounded-md uppercase font-bold whitespace-nowrap transition-colors ${
                      compCategory === cat ? "bg-teal-600 text-white" : "bg-[#2d2d33] text-gray-400 hover:bg-[#3d3d45]"
                    }`}
                  >
                    {cat === 'all'
                      ? tr(language, 'Todos', 'All')
                      : cat === 'passive'
                        ? tr(language, 'Passivos', 'Passives')
                        : cat === 'ic'
                          ? tr(language, 'CIs/MCUs', 'ICs/MCUs')
                          : cat === 'sensor'
                            ? tr(language, 'Sensores/Módulos', 'Sensors/Modules')
                            : cat === 'power'
                              ? tr(language, 'Energia/Instrum.', 'Power/Instrum.')
                              : cat === 'pcb'
                                ? tr(language, 'Placas & PCB', 'Boards & PCB')
                                : cat === 'connector'
                                  ? tr(language, 'Conectores', 'Connectors')
                                  : tr(language, 'Customizados', 'Custom')}
                  </button>
                ))}
              </div>
              <div className="relative w-full md:w-64 shrink-0">
                <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500" />
                <input
                  type="text"
                  placeholder={tr(language, "Buscar componente ou PCB...", "Search component or PCB...")}
                  value={compSearch}
                  onChange={(e) => setCompSearch(e.target.value)}
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] rounded-md pl-9 pr-3 py-1.5 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-teal-500/50 transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredLibrary.map((c, i) => (
                <ComponentCard
                  key={c.name + i}
                  name={c.displayName}
                  type={c.displayType}
                  desc={c.displayDesc}
                  spec1={c.displaySpec1}
                  spec2={c.displaySpec2}
                  imageUrl={c.imageUrl}
                  illustration={c.illustration}
                />
              ))}
              
              {compCategory === 'custom' && (
                <button
                  onClick={() => setShowFootprintEditor(true)}
                  className="border-2 border-dashed border-[#2d2d33] rounded-lg p-4 flex flex-col items-center justify-center text-gray-400 hover:text-white hover:border-teal-500/50 transition-colors min-h-[120px]"
                >
                  <Box className="w-8 h-8 mb-2 opacity-50" />
                  <span className="text-xs font-bold uppercase tracking-wider text-teal-500 mb-1">
                    {tr(language, "Criar Símbolo", "Create Symbol")}
                  </span>
                  <span className="text-[10px] text-gray-500 text-center">
                    {tr(language, "Abrir Editor de Footprint", "Open Footprint Editor")}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {showFootprintEditor && (
        <FootprintEditor 
          onClose={() => setShowFootprintEditor(false)}
          onSave={(footprint) => {
            addCustomComponent({
              type: `custom_${Date.now()}`,
              label: `Custom Part ${Math.floor(Math.random() * 1000)}`,
              icon: Box, // use Box as it's already imported
              ...footprint
            });
            setShowFootprintEditor(false);
          }} 
        />
      )}

      {/* Tour Interativo do Hub de Estudo */}
      <InteractiveTour
        isOpen={showTour}
        onClose={() => setShowTour(false)}
        tourId="studyhub"
        title={tr(language, "Guia do Hub de Estudo", "Study Hub Guide")}
        steps={language === "en" ? STUDY_HUB_TOUR_STEPS_EN : STUDY_HUB_TOUR_STEPS}
      />
    </div>
  );
}

function ComponentIllustration({ kind }: { kind?: string }) {
  switch (kind) {
    case "resistor":
      return (
        <svg viewBox="0 0 48 48" className="w-8 h-8 text-amber-400" fill="none">
          <line x1="2" y1="24" x2="11" y2="24" stroke="#9ca3af" strokeWidth="2.5" />
          <line x1="37" y1="24" x2="46" y2="24" stroke="#9ca3af" strokeWidth="2.5" />
          <rect x="11" y="16" width="26" height="16" rx="4" fill="#d6b48c" stroke="#a67c52" strokeWidth="1.5" />
          <rect x="15" y="16" width="3" height="16" fill="#7c2d12" />
          <rect x="21" y="16" width="3" height="16" fill="#111827" />
          <rect x="27" y="16" width="3" height="16" fill="#dc2626" />
          <rect x="32" y="16" width="2.5" height="16" fill="#eab308" />
        </svg>
      );
    case "led":
      return (
        <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
          <line x1="19" y1="28" x2="19" y2="43" stroke="#9ca3af" strokeWidth="2" />
          <line x1="29" y1="28" x2="29" y2="41" stroke="#9ca3af" strokeWidth="2" />
          <path d="M15 28V19a9 9 0 0118 0v9H15z" fill="#ef4444" fillOpacity="0.85" stroke="#fca5a5" strokeWidth="1.5" />
          <rect x="13" y="26" width="22" height="4" rx="1.5" fill="#dc2626" />
          <circle cx="21" cy="17" r="2.2" fill="#fecaca" fillOpacity="0.7" />
        </svg>
      );
    case "capacitor":
      return (
        <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
          <line x1="19" y1="29" x2="19" y2="43" stroke="#9ca3af" strokeWidth="2" />
          <line x1="29" y1="29" x2="29" y2="43" stroke="#9ca3af" strokeWidth="2" />
          <rect x="13" y="10" width="22" height="20" rx="3" fill="#0284c7" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="28" y="10" width="5" height="20" fill="#bae6fd" fillOpacity="0.45" />
          <ellipse cx="24" cy="10" rx="11" ry="2.5" fill="#cbd5e1" />
        </svg>
      );
    case "inductor":
      return (
        <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
          <path d="M4 28h6c0-7 6-7 6 0c0-7 6-7 6 0c0-7 6-7 6 0c0-7 6-7 6 0h10" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
          <line x1="10" y1="15" x2="38" y2="15" stroke="#64748b" strokeWidth="2" />
        </svg>
      );
    case "diode":
      return (
        <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
          <line x1="4" y1="24" x2="13" y2="24" stroke="#9ca3af" strokeWidth="2.5" />
          <line x1="35" y1="24" x2="44" y2="24" stroke="#9ca3af" strokeWidth="2.5" />
          <rect x="13" y="16" width="22" height="16" rx="2" fill="#1f2937" stroke="#4b5563" strokeWidth="1.5" />
          <rect x="29" y="16" width="4" height="16" fill="#e5e7eb" />
        </svg>
      );
    case "transistor":
      return (
        <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
          <line x1="16" y1="26" x2="16" y2="42" stroke="#9ca3af" strokeWidth="2" />
          <line x1="24" y1="26" x2="24" y2="42" stroke="#9ca3af" strokeWidth="2" />
          <line x1="32" y1="26" x2="32" y2="42" stroke="#9ca3af" strokeWidth="2" />
          <path d="M13 13h22v14H13z" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
          <rect x="15" y="7" width="18" height="6" fill="#94a3b8" rx="1" />
          <circle cx="24" cy="10" r="1.8" fill="#0f172a" />
        </svg>
      );
    case "pcb":
      return (
        <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
          <rect x="6" y="10" width="36" height="28" rx="3" fill="#065f46" stroke="#34d399" strokeWidth="1.5" />
          <path d="M12 18h10l4 6h10" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
          <path d="M12 30h8l4-4h12" stroke="#34d399" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="18" r="2.2" fill="#fbbf24" />
          <circle cx="36" cy="24" r="2.2" fill="#fbbf24" />
          <circle cx="12" cy="30" r="2.2" fill="#fbbf24" />
        </svg>
      );
    case "layer_top":
      return (
        <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
          <rect x="8" y="10" width="32" height="28" rx="3" fill="#450a0a" stroke="#ef4444" strokeWidth="1.5" />
          <path d="M13 17h14l6 7v7" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="13" cy="17" r="2.5" fill="#fca5a5" />
          <circle cx="33" cy="31" r="2.5" fill="#fca5a5" />
        </svg>
      );
    case "layer_bottom":
      return (
        <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
          <rect x="8" y="10" width="32" height="28" rx="3" fill="#172554" stroke="#3b82f6" strokeWidth="1.5" />
          <path d="M13 31h14l6-7v-7" stroke="#60a5fa" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="13" cy="31" r="2.5" fill="#bfdbfe" />
          <circle cx="33" cy="17" r="2.5" fill="#bfdbfe" />
        </svg>
      );
    case "via":
      return (
        <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
          <circle cx="24" cy="24" r="14" fill="#ca8a04" fillOpacity="0.25" stroke="#eab308" strokeWidth="3" />
          <circle cx="24" cy="24" r="6" fill="#0f0f13" stroke="#9ca3af" strokeWidth="1.5" />
        </svg>
      );
    case "connector":
      return (
        <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
          <rect x="8" y="16" width="32" height="16" rx="7" fill="#334155" stroke="#94a3b8" strokeWidth="2" />
          <rect x="14" y="22" width="20" height="4" rx="2" fill="#0f172a" stroke="#fbbf24" strokeWidth="1" />
        </svg>
      );
    case "mcu":
    case "ic":
    default:
      return (
        <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
          <rect x="13" y="13" width="22" height="22" rx="2" fill="#1e293b" stroke="#2dd4bf" strokeWidth="1.5" />
          <path d="M18 8v5M24 8v5M30 8v5M18 35v5M24 35v5M30 35v5M8 18h5M8 24h5M8 30h5M35 18h5M35 24h5M35 30h5" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
          <circle cx="18" cy="18" r="1.5" fill="#2dd4bf" />
        </svg>
      );
  }
}

function ComponentCard({ name, type, desc, spec1, spec2, imageUrl, illustration }: any) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="bg-[#16161a] border border-[#2d2d33] rounded-lg p-3 hover:border-teal-500/50 transition duration-300 shadow-lg flex flex-col">
      <div className="flex items-start gap-2.5 mb-2">
        <div className="w-12 h-12 rounded-lg bg-[#0f0f13] border border-[#2d2d33] flex items-center justify-center overflow-hidden shrink-0">
          {imageUrl && !imgError ? (
            <img
              src={imageUrl}
              alt={name}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <ComponentIllustration kind={illustration} />
          )}
        </div>
        <div className="flex flex-col min-w-0 flex-1">
          <h3 className="text-sm font-bold text-teal-400 leading-tight break-words">{name}</h3>
          <span className="text-[8px] uppercase font-bold tracking-wider text-gray-400 bg-[#0f0f13] px-1.5 py-0.5 mt-1 self-start rounded border border-[#2d2d33]">
            {type}
          </span>
        </div>
      </div>
      <p className="text-[10px] text-gray-300 mb-2 line-clamp-2 leading-snug flex-1">
        {desc}
      </p>
      <div className="space-y-0.5 border-t border-[#2d2d33]/50 pt-2">
        <div className="flex items-center text-[9px] text-gray-400 font-mono">
          <span className="w-1 h-1 rounded-full bg-gray-500 mr-1.5 shrink-0"></span>
          <span className="truncate">{spec1}</span>
        </div>
        <div className="flex items-center text-[9px] text-gray-400 font-mono">
          <span className="w-1 h-1 rounded-full bg-gray-500 mr-1.5 shrink-0"></span>
          <span className="truncate">{spec2}</span>
        </div>
      </div>
    </div>
  );
}
