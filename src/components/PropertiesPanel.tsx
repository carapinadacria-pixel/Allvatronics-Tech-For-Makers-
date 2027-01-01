import React from "react";
import { useEditor } from "../store";
import { ComponentEntity, PcbComponentEntity, AnyElement } from "../types";
import {
  Settings2,
  RotateCw,
  AlignVerticalSpaceAround,
  Crosshair,
  Layers,
  Zap,
  Type,
  AlignLeft,
  Scale3d,
  Code,
  Lightbulb,
  Sparkles,
  Bot,
  Ruler,
  X
} from "lucide-react";
import { cn } from "../lib/utils";
import { getComponentPhysicalDimensions } from "../lib/dimensions3d";

interface SectionProps {
  title: string;
  icon: React.ElementType<{ className?: string }>;
  children: React.ReactNode;
}

function Section({ title, icon: Icon, children }: SectionProps) {
  return (
    <div className="pb-4 mb-4 border-b border-[#2d2d33] last:border-0">
      <div className="flex items-center gap-2 mb-3 text-gray-400">
        <Icon className="w-4 h-4" />
        <h4 className="text-xs font-semibold tracking-wider uppercase">
          {title}
        </h4>
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function PropertyRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-xs text-gray-500 min-w-[70px]">{label}</span>
      <div className="flex-1 flex justify-end">{children}</div>
    </div>
  );
}

function getDefaultUnit(type: string) {
  if (type.includes("resistor") || type === "potentiometer") return "Ω";
  if (type.includes("capacitor")) return "F";
  if (type === "inductor") return "H";
  if (["powersupply", "battery", "ac_source", "voltmeter", "lamp"].includes(type))
    return "V";
  if (type === "ammeter") return "A";
  if (type === "motor") return "rpm";
  if (type === "buzzer") return "Hz";
  return "";
}

function ValueUnitInput({
  value,
  onChange,
  componentType,
  isEn = false,
}: {
  value: string;
  onChange: (val: string) => void;
  componentType: string;
  isEn?: boolean;
}) {
  const unit = getDefaultUnit(componentType);
  if (!unit) {
    if (["transistor", "transistor_pnp"].includes(componentType)) {
      return (
        <select
          value={value || (componentType === "transistor" ? "BC547" : "BC557")}
          onChange={(e: any) => onChange(e.target.value)}
          className="bg-[#0f0f13] border border-[#2d2d33] rounded px-2 py-1 text-xs text-white outline-none focus:border-blue-500 w-full"
        >
          {componentType === "transistor" ? (
            <>
              <option value="BC547">{isEn ? "BC547 (NPN, General)" : "BC547 (NPN, Geral)"}</option>
              <option value="BC548">{isEn ? "BC548 (NPN, General)" : "BC548 (NPN, Geral)"}</option>
              <option value="2N2222">{isEn ? "2N2222 (NPN, Switching)" : "2N2222 (NPN, Comutação)"}</option>
              <option value="2N3904">{isEn ? "2N3904 (NPN, Switching)" : "2N3904 (NPN, Comutação)"}</option>
              <option value="TIP120">{isEn ? "TIP120 (Darlington NPN, Power)" : "TIP120 (Darlington NPN, Potência)"}</option>
              <option value="BD139">{isEn ? "BD139 (NPN, Medium Power)" : "BD139 (NPN, Potência média)"}</option>
            </>
          ) : (
            <>
              <option value="BC557">{isEn ? "BC557 (PNP, General)" : "BC557 (PNP, Geral)"}</option>
              <option value="BC558">{isEn ? "BC558 (PNP, General)" : "BC558 (PNP, Geral)"}</option>
              <option value="2N2907">{isEn ? "2N2907 (PNP, Switching)" : "2N2907 (PNP, Comutação)"}</option>
              <option value="2N3906">{isEn ? "2N3906 (PNP, Switching)" : "2N3906 (PNP, Comutação)"}</option>
              <option value="TIP125">{isEn ? "TIP125 (Darlington PNP, Power)" : "TIP125 (Darlington PNP, Potência)"}</option>
              <option value="BD140">{isEn ? "BD140 (PNP, Medium Power)" : "BD140 (PNP, Potência média)"}</option>
            </>
          )}
        </select>
      );
    } else if (["mosfet", "mosfet_p"].includes(componentType)) {
      return (
        <select
          value={value || (componentType === "mosfet" ? "IRF520" : "IRF9540")}
          onChange={(e: any) => onChange(e.target.value)}
          className="bg-[#0f0f13] border border-[#2d2d33] rounded px-2 py-1 text-xs text-white outline-none focus:border-blue-500 w-full"
        >
          {componentType === "mosfet" ? (
            <>
              <option value="IRF520">{isEn ? "IRF520 (N-Channel, 100V 9A)" : "IRF520 (Canal N, 100V 9A)"}</option>
              <option value="IRFZ44N">{isEn ? "IRFZ44N (N-Channel, 55V 49A)" : "IRFZ44N (Canal N, 55V 49A)"}</option>
              <option value="IRF3205">{isEn ? "IRF3205 (N-Channel, 55V 110A)" : "IRF3205 (Canal N, 55V 110A)"}</option>
              <option value="2N7000">{isEn ? "2N7000 (N-Channel, Small Signal)" : "2N7000 (Canal N, Pequeno Sinal)"}</option>
              <option value="BSS138">{isEn ? "BSS138 (N-Channel, Logic Level)" : "BSS138 (Canal N, Logic Level)"}</option>
              <option value="IRLB8721">{isEn ? "IRLB8721 (N-Channel, Logic Level)" : "IRLB8721 (Canal N, Logic Level)"}</option>
            </>
          ) : (
            <>
              <option value="IRF9540">{isEn ? "IRF9540 (P-Channel, -100V -19A)" : "IRF9540 (Canal P, -100V -19A)"}</option>
              <option value="IRF4905">{isEn ? "IRF4905 (P-Channel, -55V -74A)" : "IRF4905 (Canal P, -55V -74A)"}</option>
              <option value="BSS84">{isEn ? "BSS84 (P-Channel, Small Signal)" : "BSS84 (Canal P, Pequeno Sinal)"}</option>
              <option value="NDP6020P">{isEn ? "NDP6020P (P-Channel, Logic Level)" : "NDP6020P (Canal P, Logic Level)"}</option>
            </>
          )}
        </select>
      );
    }

    const REF_OPTIONS: Record<string, { val: string; label: string }[]> = {
      oled: [
        { val: 'SSD1306 0.96" I2C', label: 'SSD1306 0.96" I2C (128×64)' },
        { val: 'SH1106 1.3" I2C', label: 'SH1106 1.3" I2C (128×64)' },
        { val: 'SSD1309 2.42" SPI', label: 'SSD1309 2.42" SPI/I2C' },
        { val: 'SSD1351 1.5" RGB', label: 'SSD1351 1.5" RGB (128×128)' },
      ],
      audio_amp: [
        { val: 'LM386', label: 'LM386 (DIP-8, 0.5W)' },
        { val: 'PAM8403', label: 'PAM8403 (Class D, 2×3W)' },
        { val: 'TDA2030', label: 'TDA2030 (14W Audio Amp)' },
        { val: 'TPA3116D2', label: 'TPA3116D2 (Class D, 2×50W)' },
      ],
      microphone: [
        { val: 'Electret 9.7mm', label: 'Electret 9.7×6.7mm' },
        { val: 'MAX9814', label: 'MAX9814 (AGC Amp)' },
        { val: 'INMP441', label: 'INMP441 (I2S MEMS)' },
        { val: 'KY-037', label: 'KY-037 (Sound Module)' },
      ],
      photodiode: [
        { val: 'BPW34', label: 'BPW34 (PIN Si)' },
        { val: 'BPW21R', label: 'BPW21R (Visible Light)' },
        { val: 'TEMD5010', label: 'TEMD5010X01 (SMD)' },
      ],
      phototransistor: [
        { val: 'BPX38', label: 'BPX38 (5mm Clear)' },
        { val: '2N5777', label: '2N5777 (Darlington)' },
        { val: 'TEPT4400', label: 'TEPT4400 (Ambient)' },
      ],
      led_rgb: [
        { val: 'CC 5mm', label: isEn ? 'Common Cathode 5mm' : 'Cátodo Comum 5mm' },
        { val: 'CA 5mm', label: isEn ? 'Common Anode 5mm' : 'Ânodo Comum 5mm' },
        { val: 'WS2812B', label: 'WS2812B (NeoPixel)' },
      ],
      transformer: [
        { val: '12V-0-12V 1A', label: '12V-0-12V 1A (220V)' },
        { val: '9V-0-9V 500mA', label: '9V-0-9V 500mA' },
        { val: '24V 2A', label: '24V 2A (EI)' },
      ],
      fuse: [
        { val: '1A 5x20', label: '5×20mm 1A Fast' },
        { val: '2A 5x20', label: '5×20mm 2A Fast' },
        { val: '5A 5x20', label: '5×20mm 5A Slow' },
        { val: 'PTC 1.1A', label: 'PTC 1.1A Resettable' },
      ],
      capacitor_var: [
        { val: '5-60pF', label: '5–60 pF Trimmer' },
        { val: '10-120pF', label: '10–120 pF Trimmer' },
        { val: '20-365pF', label: '20–365 pF Air/Radio' },
      ],
      temp_sensor: [
        { val: 'DS18B20', label: 'DS18B20 (1-Wire Digital)' },
        { val: 'LM35DZ', label: 'LM35DZ (10mV/°C Analog)' },
        { val: 'TMP36', label: 'TMP36 (Low Voltage)' },
        { val: 'DHT22', label: 'DHT22 / AM2302' },
      ],
      current_sensor: [
        { val: 'ACS712-5A', label: 'ACS712-05B (±5A)' },
        { val: 'ACS712-20A', label: 'ACS712-20A (±20A)' },
        { val: 'ACS712-30A', label: 'ACS712-30A (±30A)' },
        { val: 'INA219', label: 'INA219 (I2C High-Side)' },
      ],
      voltage_reg: [
        { val: 'LM7805', label: 'LM7805 (+5V 1.5A)' },
        { val: 'LM7812', label: 'LM7812 (+12V 1.5A)' },
        { val: 'LM317T', label: 'LM317T (Adjustable)' },
        { val: 'AMS1117-3.3', label: 'AMS1117-3.3 (+3.3V)' },
      ],
      zener_diode: [
        { val: '1N4733A 5.1V', label: '1N4733A (5.1V 1W)' },
        { val: '1N4728A 3.3V', label: '1N4728A (3.3V 1W)' },
        { val: '1N4742A 12V', label: '1N4742A (12V 1W)' },
      ],
      diode: [
        { val: '1N4007', label: '1N4007 (1A 1000V)' },
        { val: '1N4148', label: '1N4148 (Fast Signal)' },
        { val: '1N5819', label: '1N5819 (Schottky 1A)' },
        { val: '1N5408', label: '1N5408 (3A 1000V)' },
      ],
      bridge_rectifier: [
        { val: 'DB107', label: 'DB107 (1A 1000V)' },
        { val: 'KBP206', label: 'KBP206 (2A 600V)' },
        { val: 'GBJ2510', label: 'GBJ2510 (25A 1000V)' },
      ],
      optocoupler: [
        { val: 'PC817', label: 'PC817 (DIP-4 DC)' },
        { val: '4N35', label: '4N35 (DIP-6 High Speed)' },
        { val: 'MOC3021', label: 'MOC3021 (TRIAC Driver)' },
      ],
      crystal: [
        { val: '16MHz', label: '16 MHz (HC-49S)' },
        { val: '8MHz', label: '8 MHz (HC-49S)' },
        { val: '32.768kHz', label: '32.768 kHz (RTC)' },
        { val: '25MHz', label: '25 MHz (Ethernet/MCU)' },
      ],
      ultrasonic: [
        { val: 'HC-SR04', label: 'HC-SR04 (2–400cm)' },
        { val: 'VL53L0X', label: 'VL53L0X (Laser ToF)' },
        { val: 'JSN-SR04T', label: 'JSN-SR04T (Waterproof)' },
      ],
      dht11: [
        { val: 'DHT11', label: 'DHT11 (Basic Temp/Hum)' },
        { val: 'DHT22', label: 'DHT22 / AM2302 (Precision)' },
      ],
      opamp: [
        { val: 'LM358', label: 'LM358 (Dual Op-Amp)' },
        { val: 'TL072', label: 'TL072 (JFET Low-Noise)' },
        { val: 'LM741', label: 'LM741 (Classic Single)' },
        { val: 'NE5532', label: 'NE5532 (Audio Dual)' },
      ],
      timer555: [
        { val: 'NE555', label: 'NE555 (Bipolar DIP-8)' },
        { val: 'LM555', label: 'LM555 (Precision)' },
        { val: 'TLC555', label: 'TLC555 (CMOS Low-Power)' },
      ],
      relay: [
        { val: 'SRD-05VDC', label: 'SRD-05VDC-SL-C (5V)' },
        { val: 'SRD-12VDC', label: 'SRD-12VDC-SL-C (12V)' },
        { val: 'G5LE-14', label: 'Omron G5LE-14 (10A)' },
      ],
      audio_jack: [
        { val: '3.5mm TRS', label: '3.5mm TRS Stereo' },
        { val: '3.5mm TRRS', label: '3.5mm TRRS (Mic)' },
        { val: '6.35mm', label: '6.35mm (1/4" Mono/Stereo)' },
      ],
      dc_jack: [
        { val: '5.5x2.1mm', label: '5.5×2.1mm Standard' },
        { val: '5.5x2.5mm', label: '5.5×2.5mm High Current' },
      ],
      terminal_block: [
        { val: '2P 5.08mm', label: '2-Pin 5.08mm' },
        { val: '3P 5.08mm', label: '3-Pin 5.08mm' },
        { val: '4P 5.08mm', label: '4-Pin 5.08mm' },
      ],
    };

    const refList = REF_OPTIONS[componentType];
    if (refList) {
      return (
        <select
          value={value || refList[0].val}
          onChange={(e: any) => onChange(e.target.value)}
          className="bg-[#0f0f13] border border-[#2d2d33] rounded px-2 py-1 text-xs text-white outline-none focus:border-blue-500 w-full"
        >
          {refList.map((opt) => (
            <option key={opt.val} value={opt.val}>{opt.label}</option>
          ))}
        </select>
      );
    }

    return (
      <Input
        value={value || ""}
        onChange={(e: any) => onChange(e.target.value)}
        placeholder={isEn ? "Value" : "Valor"}
      />
    );
  }

  // Extract number and scale (k, m, u, n, p, M)
  const match = (value || "").match(/^([\d.]+)\s*([kKmMunp]?)/);
  const numVal = match ? match[1] : "";
  const scaleVal = match ? match[2] : "";

  const handleNumChange = (e: any) =>
    onChange(`${e.target.value}${scaleVal}${unit}`);
  const handleScaleChange = (e: any) =>
    onChange(`${numVal}${e.target.value}${unit}`);

  let options: { val: string; label: string }[] = [];
  
  if (componentType === "resistor" || componentType === "potentiometer") {
    options = [
      { val: "", label: "-" },
      { val: "k", label: "k" },
      { val: "M", label: "M" },
    ];
  } else if (componentType === "capacitor") { // ceramic
    options = [
      { val: "p", label: "p" },
      { val: "n", label: "n" },
      { val: "u", label: "µ" },
    ];
  } else if (componentType === "capacitor_elec") { // electrolytic
    options = [
      { val: "u", label: "µ" },
      { val: "m", label: "m" },
    ];
  } else if (componentType === "inductor") {
    options = [
      { val: "n", label: "n" },
      { val: "u", label: "µ" },
      { val: "m", label: "m" },
      { val: "", label: "-" },
    ];
  } else if (["powersupply", "battery", "ac_source", "voltmeter", "ammeter", "motor", "buzzer", "lamp"].includes(componentType)) {
    options = [];
  } else {
    options = [
      { val: "", label: "-" },
      { val: "p", label: "p" },
      { val: "n", label: "n" },
      { val: "u", label: "µ" },
      { val: "m", label: "m" },
      { val: "k", label: "k" },
      { val: "M", label: "M" },
    ];
  }

  return (
    <div className="flex bg-[#0f0f13] border border-[#2d2d33] rounded overflow-hidden focus-within:border-blue-500 w-full transition-all">
      <input
        type="number"
        step="any"
        value={numVal}
        onChange={handleNumChange}
        className="w-full bg-transparent px-2 py-1 outline-none text-white text-xs font-mono text-right"
        placeholder="10"
      />
      {options.length > 0 && (
      <select
        value={scaleVal}
        onChange={handleScaleChange}
        className="bg-[#2d2d33] text-gray-300 text-[10px] outline-none px-1 border-l border-[#2d2d33] cursor-pointer"
      >
        {options.map((opt) => (
          <option key={opt.val} value={opt.val}>
            {opt.label}
          </option>
        ))}
      </select>
      )}
      <div className="bg-[#2d2d33] text-gray-400 text-xs px-2 py-1 flex items-center justify-center font-mono">
        {unit}
      </div>
    </div>
  );
}
function Input({
  value,
  onChange,
  type = "text",
  placeholder = "",
  min,
  max,
  step,
  className,
}: any) {
  return (
    <input
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      min={min}
      max={max}
      step={step}
      className={cn(
        "w-full bg-[#0f0f13] px-2 py-1 rounded border border-[#2d2d33] text-right focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 outline-none text-white text-xs transition-all",
        type === "number" && "font-mono",
        className,
      )}
    />
  );
}

function McuCodeEditor({ comp, updateElement }: { comp: ComponentEntity; updateElement: any }) {
  const { setIsSimulating, language } = useEditor();
  const isEn = language === 'en';
  const [localCode, setLocalCode] = React.useState(comp.customProps?.code || "");
  const prevIdRef = React.useRef(comp.id);

  React.useEffect(() => {
    if (prevIdRef.current !== comp.id) {
      setLocalCode(comp.customProps?.code || "");
      prevIdRef.current = comp.id;
    }
  }, [comp.id, comp.customProps?.code]);

  return (
    <Section title={isEn ? "C++ Code (Microcontroller)" : "Código C++ (Microcontrolador)"} icon={Code}>
      <p className="text-[9px] text-gray-500 mb-2 leading-tight">
        {isEn ? "Code specific to this component. (Overrides global code)." : "Código específico para este componente. (Substitui o código global)."}
      </p>
      <textarea
        value={localCode}
        onChange={(e: any) => setLocalCode(e.target.value)}
        className="w-full h-48 bg-[#0f0f13] text-gray-300 font-mono text-[10px] p-2 border border-[#2d2d33] rounded focus:border-blue-500 outline-none resize-none custom-scrollbar"
        placeholder="void setup() {&#10;  pinMode(13, OUTPUT);&#10;}&#10;&#10;void loop() {&#10;  digitalWrite(13, HIGH);&#10;  delay(1000);&#10;  digitalWrite(13, LOW);&#10;  delay(1000);&#10;}"
      />
      <div className="flex gap-2 mt-2">
        <button 
          onClick={() => {
            updateElement(comp.id, {
              customProps: {
                ...(comp as ComponentEntity).customProps,
                code: localCode,
              },
            });
            const btn = document.getElementById("btn-compile-" + comp.id);
            if(btn) {
              const original = btn.innerText;
              btn.innerText = isEn ? "Saved & Updated!" : "Salvo e Atualizado!";
              btn.classList.add("bg-green-600");
              setTimeout(() => {
                btn.innerText = original;
                btn.classList.remove("bg-green-600");
              }, 2000);
            }
            setIsSimulating(true);
          }}
          id={`btn-compile-${comp.id}`}
          type="button"
          className="flex-1 bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold py-1.5 rounded transition-colors"
        >
          {isEn ? "Compile & Update" : "Compilar & Atualizar"}
        </button>
      </div>
    </Section>
  );
}

function AIAssistantTip({ componentType, mode, tutorialId }: { componentType?: string, mode: string, tutorialId?: string | null }) {
  const { language } = useEditor();
  const isEn = language === 'en';
  const [tip, setTip] = React.useState("");
  const [typingIndex, setTypingIndex] = React.useState(0);

  React.useEffect(() => {
    let newTip = "";
    
    if (isEn) {
      if (tutorialId) {
        if (tutorialId === 'blink') {
          newTip = "Welcome to the LED Blink example! Your goal is to connect the LED to Arduino and program it. 1. Add a resistor in series with the LED. 2. Connect to Arduino pin 13. 3. Open Code/Blocks and run Simulate!";
        } else if (tutorialId === 'motor') {
          newTip = "DC Motor Control example! The motor draws higher current, so we use a 9V battery. Connect the switch in series so you can turn the circuit on and off.";
        } else if (tutorialId === 'simple') {
          newTip = "Simple Battery and LED Circuit. A 3V battery needs a small resistor (e.g., 100Ω) to protect the LED from burning out. Wire the loop and press Simulate!";
        } else {
          newTip = "Explore this example project. Inspect the connections and change component values to see live simulation results.";
        }
      } else if (componentType) {
        if (mode === 'pcb') {
          const pcbTipsEn: Record<string, string> = {
            'arduino_uno': "On PCBs, modules like Arduino typically mount via Pin Headers. Route power rails with wider traces.",
            'led': "LEDs are polarized! The square pad usually marks pin 1 (Anode or Cathode depending on footprint).",
            'resistor': "Hand soldering? Through-hole resistors are great to start, while SMD 0805/1206 are easy with tweezers.",
            'battery': "Battery power lines (VCC and GND) should use wider traces (0.5mm to 1mm) to carry current safely.",
            'cr2032': "CR2032 coin-cell holders take extra board space. Keep clearance around them so battery insertion is not blocked.",
            'switch': "Place switches near the board edge if they need to be accessible outside the enclosure.",
            'motor': "Motors should not sit directly on the PCB—use terminal blocks or solder pads for external leads.",
            'pad': "Pads provide solder points for external wires or building custom footprints.",
            'via': "Vias connect Top and Bottom copper layers. Keep drill sizes within your fab house limits (0.3mm is safe).",
            'copper_pour': "A Copper Pour fills empty areas with GND, improving heat dissipation and reducing electrical noise.",
            'fiducial': "Fiducial markers help pick-and-place machines align SMD parts accurately during assembly.",
            'mounting_hole': "Remember mounting holes so your PCB can be secured inside an enclosure.",
            'test_point': "Test points let you probe signals with a multimeter or oscilloscope without shorting IC pins.",
            'dip8': "DIP-8 through-hole ICs work great with sockets for easy chip replacement.",
            'smd': "SMD pads save board space and work well with solder paste or fine-tip irons.",
            'sot23': "SOT-23 is common for small transistors and MOSFETs. Double-check pin order before routing.",
            'to220': "TO-220 packages dissipate heat—leave clearance around the tab for a heatsink if needed.",
            'sop': "SOP/SOIC are SMD IC packages; pin 1 is marked by a dot or chamfer.",
            'qfp': "QFP packages have pins on all 4 sides—use flux and drag-soldering techniques.",
            'pinheader': "Pin Headers are ideal for connecting displays, sensors, and external programmers.",
            'bga': "BGA chips have solder balls underneath and require hot-air reflow assembly.",
            'usb_c': "USB-C connectors carry high-speed D+/D- differential pairs—route them tightly parallel.",
            'micro_usb': "Micro-USB ports experience mechanical stress—use heavy anchor pads.",
            'ldr_smd': "Keep tall components away from the LDR so shadows do not block light.",
            'ntc_smd': "Place the NTC thermistor close to the IC or heatsink whose temperature you want to monitor.",
            'crystal': "Keep crystal oscillators as close as possible to MCU clock pins to reduce noise.",
            'silkscreen_text': "Silkscreen labels mark polarity (+/-), pin names, and project identification.",
          };
          newTip = pcbTipsEn[componentType] || "Layout Tip: Keep connected components close together to avoid long, tangled traces.";
        } else {
          const schTipsEn: Record<string, string> = {
            'arduino_uno': "Arduino UNO is the controller brain! Connect LEDs and sensors to digital/analog pins and power them with 5V and GND.",
            'led': "LEDs are directional (+ Anode, - Cathode) and should always be paired with a current-limiting resistor (e.g., 220Ω–330Ω).",
            'resistor': "Resistors limit current flow. Higher Ohms mean less current; color bands encode resistance value.",
            'capacitor': "Ceramic capacitors store small charges and filter high-frequency noise. Non-polarized.",
            'capacitor_elec': "Electrolytic capacitors store larger energy and ARE polarized: match + to positive supply.",
            'ic': "Integrated Circuits perform dedicated tasks. Check the datasheet for VCC and GND pins.",
            'ground': "Ground (GND) is the 0V reference node. Every circuit needs a complete return path to GND.",
            'transistor': "NPN Transistor: a small Base current controls a larger Collector-to-Emitter current.",
            'transistor_pnp': "PNP Transistor: conducts from Emitter to Collector when Base is pulled toward GND.",
            'inductor': "Inductors store energy in a magnetic field, often used in filters and boost/buck converters.",
            'diode': "Diodes let current flow in one direction only (Anode to Cathode), protecting against reverse polarity.",
            'battery': "Portable DC voltage source. Never short Red (+) directly to Black (-)!",
            'switch': "Pushbutton / Switch opens or closes a circuit path to control current flow.",
            'lamp': "Incandescent lamp draws significantly more current than an LED.",
            'powersupply': "Bench DC power supply: set regulated voltage (V) and current limit (A) safely.",
            'esp32': "ESP32 offers built-in Wi-Fi and Bluetooth on 3.3V logic—avoid applying 5V directly to GPIO pins.",
            'esp32s3': "ESP32-S3 adds AI vector instructions, native USB OTG, and extra GPIO pins.",
            'esp32_cam': "ESP32-CAM includes a camera connector and requires a stable 5V power supply.",
            'raspberry_pi': "Raspberry Pi is a full Linux SBC—use drivers/transistors instead of driving heavy loads directly from GPIO.",
            'buzzer': "Active buzzers beep when powered; passive buzzers need a PWM frequency from an MCU.",
            'relay': "Relays use an electromagnetic coil so low-voltage logic can switch higher-power loads.",
            'potentiometer': "Variable resistor! Wire outer pins to VCC/GND and the center wiper to an analog input (e.g., A0).",
            'oled': "OLED displays use I2C (VCC, GND, SDA, SCL) to render graphics and text.",
            'motor': "DC motors draw high current—drive them via a transistor, MOSFET, or H-bridge.",
            'servo_motor': "Servo motors rotate to precise angles (0–180°) via a PWM control signal.",
            'attiny85': "Compact 8-pin AVR microcontroller ideal for minimalist embedded builds.",
            'stm32_bluepill': "32-bit ARM Cortex-M3 board running on 3.3V with fast ADC and timers.",
            'mosfet': "N-channel MOSFET acts as an efficient voltage-controlled switch for heavy loads.",
            'mosfet_p': "P-channel MOSFET is suited for high-side switching on the VCC rail.",
            'timer555': "Classic 555 Timer IC for oscillators, LED blinkers, and precision delays.",
            'opamp': "Operational Amplifier boosts weak analog signals or compares two voltages.",
            'logic_gate': "Logic gates execute boolean operations (AND, OR, NOT, XOR) on digital levels.",
            'logic_and': "AND Gate: output goes HIGH only when ALL inputs are HIGH.",
            'logic_or': "OR Gate: output goes HIGH if AT LEAST ONE input is HIGH.",
            'logic_nand': "NAND Gate: inverted AND—output goes LOW only when ALL inputs are HIGH.",
            'logic_nor': "NOR Gate: inverted OR—output goes HIGH only when ALL inputs are LOW.",
            'logic_xor': "XOR Gate: output goes HIGH when inputs differ from each other.",
            'ac_source': "Alternating Current (AC) voltage source that periodically reverses direction.",
            'voltmeter': "Voltmeter measures potential difference (Volts) when wired in PARALLEL.",
            'ammeter': "Ammeter measures electric current (Amps) when wired in SERIES.",
            'oscilloscope': "Oscilloscope plots voltage waveforms over time—great for PWM, I2C, and SPI debugging.",
            'seven_segment': "7-Segment display packs 7+ LEDs; limit each segment with a series resistor.",
            'protoboard': "Solderless breadboard with horizontal power rails and vertical 5-pin terminal strips.",
            'usb_c': "USB-C supplies 5V power; 5.1kΩ pull-down resistors on CC1/CC2 request host power.",
            'micro_usb': "Micro-USB carries 5V/GND power plus D+/D- USB data lines.",
            'cr2032': "3V coin-cell battery suitable for low-power sensors and RTC clocks.",
            'ldr': "Light Dependent Resistor (LDR): resistance drops as light intensity increases.",
            'ntc': "NTC Thermistor: resistance drops as temperature rises; pair with a voltage divider.",
            'crystal': "Quartz crystal oscillator generating stable clock pulses for microcontrollers.",
            'ultrasonic': "HC-SR04 Ultrasonic sensor measures distance using Trigger/Echo sound pulses.",
            'hc05': "HC-05 Bluetooth Classic serial module (use 3.3V-safe RX levels).",
            'dht11': "DHT11 digital temperature and humidity sensor over a single data pin.",
            'stepper_motor': "Stepper motor rotates in precise steps when driven by a stepper driver like A4988.",
            'motor_driver': "Motor driver / H-bridge lets an MCU control motor speed and direction safely.",
            'esp8266': "Compact 3.3V Wi-Fi IoT microcontroller module.",
            'gas_sensor': "MQ-series gas sensor detects smoke/gas concentration using an internal heater element.",
            'accelerometer': "3-axis accelerometer/IMU reporting tilt and acceleration over I2C (SDA/SCL).",
            'gps': "NEO-6M GPS module outputting NMEA satellite coordinates via UART TX/RX.",
          };
          newTip = schTipsEn[componentType] || "Every electronic circuit needs a closed loop: current leaves positive (+), passes through the load, and returns to Ground (GND).";
        }
      }
      setTip(newTip);
      setTypingIndex(0);
      return;
    }
    
    if (tutorialId) {
      if (tutorialId === 'blink') {
        newTip = "Bem-vindo ao exemplo Pisca LED! O seu objetivo é ligar o LED ao Arduino e programá-lo. 1. Adicione um resistor em série com o LED. 2. Ligue ao pino 13 do Arduino. 3. Clique em 'AllvaCreator' para ver o código!";
      } else if (tutorialId === 'motor') {
        newTip = "Exemplo Controle de Motor DC! O motor puxa muita energia, por isso usamos uma bateria de 9V. Ligue o botão em série para poder ligar e desligar o circuito. Tente adicionar o botão e simular.";
      } else if (tutorialId === 'simple') {
        newTip = "Circuito Simples com Bateria e LED. A bateria 3V precisa de um pequeno resistor (ex: 100Ω) para não queimar o LED. Ligue o circuito e pressione 'Play' para simular!";
      } else {
        newTip = "Explore este projeto exemplo. Analise as conexões e tente alterar valores para ver o que acontece na simulação.";
      }
    } else if (componentType) {
      if (mode === 'pcb') {
       const pcbTips: Record<string, string> = {
         'arduino_uno': "No PCB, componentes como o Arduino muitas vezes usam conectores 'pinheader' para serem encaixados externamente. Rotear as conexões de alimentação requer trilhas mais largas.",
         'led': "LEDs têm polaridade estrita! O pad quadrado costuma indicar o pino 1 (Anodo ou Catodo, dependendo do footprint).",
         'resistor': "Vai soldar à mão? Resistores Through-Hole são perfeitos para começar. SMD 0805 ou 1206 também são fáceis de soldar com pinça.",
         'battery': "As linhas de alimentação da bateria (VCC e GND) devem usar trilhas mais grossas (ex: 0.5mm a 1mm) para suportar a corrente.",
         'cr2032': "Suportes de bateria CR2032 ocupam espaço. Garanta que a inserção da bateria não seja bloqueada por outros componentes.",
         'switch': "Quando colocar um botão no PCB, alinhe bem com a borda da placa se quiser que ele fique acessível do lado de fora da caixa.",
         'motor': "Motores não são montados diretamente na placa! Colocamos blocos de terminais (Terminal Block) ou pads para soldar os fios do motor.",
         'pad': "Pads são pontos de solda para fios externos ou para criar seus próprios componentes (footprints customizados).",
         'via': "Vias conectam a camada superior (Top) à inferior (Bottom). Não faça vias muito pequenas se o fabricante de PCB não suportar (padrão seguro: broca de 0.3mm).",
         'copper_pour': "O Plano de Cobre (Copper Pour) preenche o espaço vazio com GND, ajudando na dissipação de calor e reduzindo ruídos elétricos.",
         'fiducial': "Marcas fiduciais ajudam as máquinas pick-and-place a alinhar os componentes SMD com precisão na montagem automática.",
         'mounting_hole': "Não se esqueça dos furos de montagem! Sem eles, como vai prender a sua placa na caixa do projeto?",
         'test_point': "Test points são úteis para debugar a placa com um multímetro ou osciloscópio sem correr o risco de dar curto nos pinos dos CIs.",
         'dip8': "CIs DIP8 (Through-Hole) são ótimos para soquetes. Você solda o soquete e depois encaixa o CI, facilitando a substituição.",
         'smd': "Componentes SMD economizam muito espaço na placa, mas requerem pinças e um bom ferro de solda ou estação de ar quente.",
         'sot23': "O encapsulamento SOT-23 é comum para Transistores e MOSFETs pequenos. Cuidado com a orientação dos pinos (Gate, Drain, Source).",
         'to220': "O TO-220 dissipa muito calor! Deixe espaço em volta para um dissipador de alumínio, se necessário.",
         'sop': "SOP e SOIC são versões SMD de CIs comuns. O pino 1 é geralmente indicado por um ponto ou chanfro no corpo do CI.",
         'qfp': "Encapsulamentos QFP têm pinos nos 4 lados. Soldar isso à mão requer fluxo de solda e técnica de 'drag soldering'.",
         'pinheader': "Barras de pinos (Pin Headers) são a melhor forma de conectar módulos como displays, sensores ou até programadores externos.",
         'bga': "Componentes BGA têm as esferas de solda em baixo. Impossível soldar à mão sem equipamento especializado e raio-X para inspeção!",
         'usb_c': "Conectores USB-C têm muitos pinos apertados. O roteamento dos sinais diferenciais (D+ e D-) deve ser feito com trilhas paralelas (differential pairs).",
         'micro_usb': "Pads do Micro USB costumam arrancar com força mecânica. Reforce a solda dos 4 furos de ancoragem grandes.",
         'ldr_smd': "Atenção: A luz precisa chegar ao LDR! Não posicione componentes altos em volta que possam criar sombra.",
         'ntc_smd': "Se o NTC for usado para medir a temperatura de um CI, coloque-o no PCB o mais próximo possível do CI alvo.",
         'crystal': "Cristais osciladores devem ficar o mais próximo possível dos pinos do microcontrolador para evitar ruídos e variação de frequência.",
         'silkscreen_text': "Silkscreen é a tinta branca. Use-a para marcar a polaridade (+/-), nome dos pinos e o nome do seu projeto!",
       };
       newTip = pcbTips[componentType] || "Dica de Layout: Mantenha os componentes que se conectam entre si próximos uns dos outros para evitar trilhas longas e embaraçadas.";
    } else {
       const schTips: Record<string, string> = {
         'arduino_uno': "O Arduino UNO é o cérebro! No simulador, ligue LEDs e Sensores nele. Use os pinos GND e 5V para alimentar o seu circuito.",
         'led': "O LED precisa de direção (+ para o Anodo, - para o Catodo) e NUNCA deve ser ligado sem um resistor (ex: 220Ω a 330Ω) para evitar queimar.",
         'resistor': "O Resistor limita a corrente. Quanto maior o valor (Ohms), menos energia passa. Cores diferentes representam valores diferentes.",
         'capacitor': "O Capacitor de cerâmica guarda pequenas quantidades de energia e filtra ruídos. Não tem polaridade (+/-), ligue de qualquer lado.",
         'capacitor_elec': "Capacitores Eletrolíticos armazenam mais energia. TÊM POLARIDADE: o pino longo ou marca positiva vai no + da fonte.",
         'ic': "Circuitos Integrados (CIs) são chips com funções específicas. Veja o datasheet para saber onde ligar VCC (energia) e GND.",
         'ground': "Ground (GND) ou Terra é o ponto de referência 0V. Todos os caminhos de retorno da energia devem ir para o GND.",
         'transistor': "Transistor NPN (BJT): Uma pequena corrente na Base (meio) permite uma corrente maior fluir do Coletor para o Emissor. Funciona como chave eletrônica.",
         'transistor_pnp': "Transistor PNP: A energia flui do Emissor para o Coletor, e ele é ativado quando aplicamos GND na Base. O oposto do NPN.",
         'inductor': "O Indutor (Bobina) armazena energia em campo magnético. É muito usado com capacitores para criar filtros ou em conversores de tensão.",
         'diode': "O Diodo é uma válvula de via única! A corrente só flui do Anodo para o Catodo (lado com a faixa). Útil para proteger contra polaridade reversa.",
         'battery': "Fonte de energia portátil. Cuidado: ligar o Vermelho (+) diretamente no Preto (-) causará um curto-circuito perigoso!",
         'switch': "Interruptor básico. Interrompe ou liga a passagem de corrente. Pode ser usado no VCC ou no GND para ligar o circuito.",
         'lamp': "Lâmpada incandescente. Fica brilhante, mas consome muito mais corrente que um LED e esquenta bastante.",
         'powersupply': "Fonte de alimentação de bancada. Ajuste a tensão (V) e limite a corrente (A) para testar os seus projetos com segurança.",
         'esp32': "O ESP32 é incrivelmente poderoso, tem Wi-Fi e Bluetooth nativos! Funciona a 3.3V, cuidado para não colocar 5V nos pinos de dados.",
         'esp32s3': "O ESP32-S3 é uma versão aprimorada do ESP32 com suporte a instruções vetoriais para IA, mais pinos GPIO e USB OTG nativo.",
         'esp32_cam': "Uma versão do ESP32 com conector para câmera. Requer muita corrente (use fonte boa) e tem poucos pinos disponíveis para uso geral.",
         'raspberry_pi': "O Raspberry Pi é um microcomputador completo! Roda Linux. Evite ligar componentes de alto consumo diretamente nos pinos dele.",
         'buzzer': "O Buzzer Ativo apita apenas ligando a energia. O Buzzer Passivo precisa de um sinal PWM (ondas) do Arduino para criar notas musicais.",
         'relay': "O Relé é um interruptor mecânico ativado eletricamente. Permite que o Arduino (5V) ligue uma lâmpada grande ou motor.",
         'potentiometer': "Um Resistor Variável! Rode o botão para mudar a resistência. Ligue as pontas ao VCC/GND e o pino central a um pino Analógico (ex: A0 do Arduino).",
         'oled': "Displays OLED comunicam por I2C (pinos SDA e SCL). O Arduino envia imagens ou texto usando apenas 4 fios (VCC, GND, SDA, SCL).",
         'motor': "Motores DC requerem correntes altas e criam ruído elétrico. Use um Transistor ou Ponte H (L298N) para controlá-lo a partir do Arduino.",
         'servo_motor': "O Servo Motor vai para um ângulo exato (0 a 180 graus). Tem 3 fios: VCC, GND e Sinal (ligado a um pino PWM do Arduino).",
         'attiny85': "O irmão mais novo do Arduino. Tem apenas 8 pinos, mas é perfeito para projetos minúsculos e definitivos para poupar dinheiro e espaço.",
         'stm32_bluepill': "Uma placa baseada em ARM Cortex-M3 de 32 bits, mais rápida que o Arduino e com mais resolução analógica. Funciona a 3.3V.",
         'mosfet': "O MOSFET canal-N atua como uma chave extremamente eficiente para cargas pesadas. Ele é ativado pela tensão no Gate, não pela corrente.",
         'mosfet_p': "O MOSFET canal-P atua na linha de VCC (high-side switching). Ele liga a carga quando conectamos o Gate ao GND.",
         'timer555': "O clássico CI 555. Pode piscar LEDs, criar sons ou gerar temporizações baseadas em cálculos com resistores e capacitores externos.",
         'opamp': "O Amplificador Operacional pega num sinal analógico fraco e amplifica-o (multiplica), ou pode comparar qual de dois sinais é mais forte.",
         'logic_gate': "Portas lógicas realizam operações matemáticas binárias. Verifique qual função (AND, OR, NOT) esta porta específica executa.",
         'logic_and': "Porta AND (E): A saída só é ligada (High) se TODAS as entradas também estiverem ligadas.",
         'logic_or': "Porta OR (OU): A saída liga se PELO MENOS UMA das entradas estiver ligada.",
         'logic_nand': "Porta NAND: É o oposto da AND. A saída desliga apenas se TODAS as entradas estiverem ligadas.",
         'logic_nor': "Porta NOR: O oposto da OR. A saída só liga se NENHUMA entrada estiver ligada.",
         'logic_xor': "Porta XOR (OU Exclusivo): A saída liga se as entradas forem DIFERENTES entre si.",
         'ac_source': "Fonte de Tensão Alternada (AC). Como a tomada da parede. A corrente muda de direção constantemente em forma de onda.",
         'voltmeter': "O Voltímetro mede a Tensão (Volts). Para medir, ele deve ser ligado em PARALELO ao componente que você quer investigar.",
         'ammeter': "O Amperímetro mede a Corrente (Amperes). Ele deve ser ligado em SÉRIE, ou seja, corte o fio e faça a energia passar por dentro dele.",
         'oscilloscope': "O Osciloscópio mostra um gráfico da energia elétrica ao longo do tempo. Essencial para ver a comunicação I2C, SPI ou ondas PWM.",
         'seven_segment': "Display de 7 Segmentos possui 7 ou 8 LEDs dentro. Ligue cada pino através de um resistor. Pode ser Cátodo Comum ou Ânodo Comum.",
         'protoboard': "A Protoboard é onde testa o circuito sem soldar. As linhas laterais ligam na horizontal e as centrais ligam na vertical (em grupos de 5).",
         'usb_c': "O conector USB-C entrega 5V, e os pinos CC1 e CC2 precisam de resistores de 5.1kΩ aterrados para dispositivos pedirem energia ao PC.",
         'micro_usb': "Usado para energia (5V e GND) e dados (D+ e D-). Comum em placas antigas, sendo substituído pelo USB-C.",
         'cr2032': "Bateria tipo botão (Moeda) de 3V. Perfeita para relógios RTC e controles remotos. Capacidade limitada de energia.",
         'ldr': "LDR (Light Dependent Resistor): Um sensor de luz. No escuro, a resistência é alta. Na luz, a resistência diminui e deixa passar mais energia.",
         'ntc': "Termistor NTC: Um sensor de temperatura simples. Quanto mais quente fica, mais a sua resistência cai. Costuma ser usado com um Divisor de Tensão.",
         'crystal': "Oscilador a Cristal. Gera o pulso de 'clock' preciso (o batimento cardíaco) para os microcontroladores executarem instruções no tempo certo.",
         'ultrasonic': "Sensor Ultrassônico (HC-SR04): Emite um som e escuta o eco. Sabendo a velocidade do som e o tempo do eco, calcula a distância dos objetos.",
         'hc05': "Módulo Bluetooth HC-05 (Classic). O pino RX opera a 3.3V! Use um divisor de tensão do TX de 5V do Arduino para não queimar o RX do Bluetooth.",
         'dht11': "Sensor de Temperatura e Umidade. Fácil de usar, com um único pino de dados, mas não é extremamente rápido nem o mais preciso.",
         'stepper_motor': "Motor de Passo. Move-se 'passo a passo' com precisão absoluta (ex: impressoras 3D). Exige um Driver (ex: A4988) para enviar os pulsos certos.",
         'motor_driver': "Driver L298N ou Ponte H. Consegue inverter a polaridade para um motor girar para os dois lados, alimentando o motor com bateria externa.",
         'esp8266': "A primeira revolução do Wi-Fi IoT barato (ex: NodeMCU). Trabalha a 3.3V. Usa comandos AT ou programação nativa como no Arduino.",
         'gas_sensor': "Sensores MQ (ex: MQ-2, MQ-3). Precisam aquecer uma resistência interna e consomem muita corrente. Evite ligar no pino 5V do Arduino por longos períodos.",
         'accelerometer': "Acelerômetro (ex: MPU6050). Mede a gravidade (G-force) e inclinação em 3 eixos (X, Y, Z). Comunicação feita via I2C (SDA e SCL).",
         'gps': "Módulo GPS (ex: NEO-6M). Precisa de céu aberto (linha de visão para satélites). Recebe os dados brutos de localização via porta Serial (TX/RX).",
       };
       newTip = schTips[componentType] || "Tudo em eletrónica precisa de um circuito fechado: a energia sai do positivo, passa pelo componente e regressa pelo terra (GND).";
    }
    }

    setTip(newTip);
    setTypingIndex(0);
  }, [componentType, mode, tutorialId, isEn]);

  React.useEffect(() => {
    if (typingIndex < tip.length) {
      const timeout = setTimeout(() => {
        setTypingIndex(prev => prev + 1);
      }, 10); // slightly faster for long texts
      return () => clearTimeout(timeout);
    }
  }, [typingIndex, tip]);

  if (!tip) return null;

  return (
    <div className="mb-4 p-3 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/30 rounded-lg relative overflow-hidden shadow-inner">
      <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500"></div>
      <h4 className="text-[11px] font-bold text-indigo-400 mb-2 flex items-center">
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-1"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/></svg>
        {isEn ? "AI Learning Assistant" : "Assistente IA Educativo"}
      </h4>
      <p className="text-[10px] text-gray-300 leading-relaxed min-h-[30px] font-medium">
        {tip.substring(0, typingIndex)}
        {typingIndex < tip.length && <span className="inline-block w-1.5 h-3 bg-indigo-400 animate-pulse ml-0.5 align-middle"></span>}
      </p>
    </div>
  );
}

export function PropertiesPanel() {
  const { mode, elements, pcbElements, selectedIds, updateElement, updateElements, userMode, activeTutorialId, language } =
    useEditor();
  const isEn = language === 'en';

  const activeElements = mode === "schematic" ? elements : pcbElements;
  const selectedElement = activeElements.find((el) => el.id === selectedIds[0]);

  if (!selectedElement) {
    return (
      <div className="w-64 h-full shrink-0 bg-[#16161a] md:border-r border-[#2d2d33] flex flex-col shadow-xl z-20">
        <div className="h-10 border-b border-[#2d2d33] flex items-center justify-between px-4">
          <span className="text-xs font-medium text-gray-400">
            {isEn ? "PROPERTIES" : "ESPECIFICAÇÕES"}
          </span>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("close-properties-panel"))}
            className="md:hidden text-gray-400 hover:text-white p-1"
            title={isEn ? "Close panel" : "Fechar painel"}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 flex flex-col overflow-y-auto p-4 custom-scrollbar">
          {userMode === 'beginner' && activeTutorialId && (
            <AIAssistantTip mode={mode} tutorialId={activeTutorialId} />
          )}
          <div className="flex-1 flex flex-col items-center justify-center text-center text-gray-500 mt-10">
            <Settings2 className="w-8 h-8 mb-3 opacity-20" />
            <span className="text-sm">{isEn ? "No element selected" : "Nenhum elemento selecionado"}</span>
            <span className="text-[10px] mt-2 opacity-60">
              {isEn ? "Select a component to edit its properties" : "Selecione um componente para editar suas propriedades"}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const isSchemaComponent = selectedElement.type === "component";
    const isPcbComponent = selectedElement.type === "pcb_component";
  
  const handleTransformChange = (comp, updates) => {
    if (mode === "pcb" && comp.type === "pcb_component" && comp.componentType !== "pad") {
       const updatesArray = [{ id: comp.id, updates }];
       const newX = updates.x !== undefined ? updates.x : comp.x;
       const newY = updates.y !== undefined ? updates.y : comp.y;
       const newRot = updates.rotation !== undefined ? updates.rotation : comp.rotation;
       
       const oldX = comp.x;
       const oldY = comp.y;
       const oldRot = comp.rotation || 0;
       
       const deltaRot = newRot - oldRot;
       const rad = deltaRot * (Math.PI / 180);
       const cos = Math.cos(rad);
       const sin = Math.sin(rad);

       pcbElements.forEach(p => {
          if (p.type === "pcb_component" && p.customProps?.parentId === comp.id) {
             const px = p.x - oldX;
             const py = p.y - oldY;
             const rotatedPx = px * cos - py * sin;
             const rotatedPy = px * sin + py * cos;
             
             const dx = newX - oldX;
             const dy = newY - oldY;
             
             updatesArray.push({ id: p.id, updates: { x: oldX + rotatedPx + dx, y: oldY + rotatedPy + dy } });
          }
       });
       updateElements(updatesArray);
    } else {
       updateElement(comp.id, updates);
    }
  };
  const isBoard = selectedElement.type === "board";
  const isComponent = isSchemaComponent || isPcbComponent;

  const comp = selectedElement as ComponentEntity | PcbComponentEntity;

  const getTypeName = (el: AnyElement) => {
    if (el.type === "component") return el.componentType.replace("_", " ");
    if (el.type === "pcb_component") return el.componentType.replace("_", " ");
    if (el.type === "trace") return isEn ? "Trace (Track)" : "Trilha (Track)";
    if (el.type === "board") return isEn ? "Board" : "Placa (Board)";
    return isEn ? "Wire" : "Fio (Wire)";
  };

  return (
    <div className="w-64 h-full shrink-0 bg-[#16161a] md:border-r border-[#2d2d33] flex flex-col shadow-xl z-20">
      <div className="h-10 border-b border-[#2d2d33] flex items-center justify-between px-4 bg-[#1a1a1f]">
        <span className="text-xs font-medium text-gray-200">{isEn ? "PROPERTIES" : "ESPECIFICAÇÕES"}</span>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent("close-properties-panel"))}
          className="md:hidden text-gray-400 hover:text-white p-1"
          title={isEn ? "Close panel" : "Fechar painel"}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
        {userMode === 'beginner' && (isComponent || activeTutorialId) && (
          <AIAssistantTip componentType={isComponent ? (comp as ComponentEntity).componentType : undefined} mode={mode} tutorialId={activeTutorialId} />
        )}
        <Section title={isEn ? "General" : "Geral"} icon={AlignLeft}>
          <PropertyRow label={isEn ? "Type" : "Tipo"}>
            <span className="text-xs text-blue-400 capitalize bg-blue-400/10 px-2 py-0.5 rounded font-medium">
              {getTypeName(selectedElement)}
            </span>
          </PropertyRow>

          {isComponent && (
            <PropertyRow label={isEn ? "Name" : "Nome"}>
              <Input
                value={comp.name}
                onChange={(e: any) =>
                  updateElement(comp.id, { name: e.target.value })
                }
              />
            </PropertyRow>
          )}
        </Section>

        {isComponent && (() => {
          const phys = getComponentPhysicalDimensions((comp as ComponentEntity).componentType);
          return (
            <Section title={isEn ? "Dimensions (Actual Size)" : "Dimensões (Tamanho Real)"} icon={Ruler}>
              <div className="grid grid-cols-3 gap-1.5 text-center bg-[#0f0f13] p-2 rounded-lg border border-[#2d2d33]">
                <div>
                  <span className="block text-[9px] text-gray-500">{isEn ? "Len." : "Comp."}</span>
                  <span className="text-[11px] font-mono font-bold text-teal-400">{phys.lengthMm} mm</span>
                </div>
                <div>
                  <span className="block text-[9px] text-gray-500">{isEn ? "Wid." : "Larg."}</span>
                  <span className="text-[11px] font-mono font-bold text-sky-400">{phys.widthMm} mm</span>
                </div>
                <div>
                  <span className="block text-[9px] text-gray-500">{isEn ? "Hgt." : "Alt."}</span>
                  <span className="text-[11px] font-mono font-bold text-amber-400">{phys.heightMm} mm</span>
                </div>
              </div>
              {phys.packageNote && (
                <div className="flex items-center justify-between text-[10px] text-gray-400 px-1">
                  <span>{isEn ? "Package" : "Encapsulamento"}</span>
                  <span className="font-mono text-gray-200">{phys.packageNote}</span>
                </div>
              )}
            </Section>
          );
        })()}

        {isComponent && userMode === 'pro' && (
          <Section title={isEn ? "Position / Transform" : "Posição / Transformação"} icon={Crosshair}>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-[10px] text-gray-500 mb-1 block">
                  X (mm)
                </label>
                <Input
                  type="number"
                  value={comp.x}
                  onChange={(e: any) =>
                    handleTransformChange(comp, { x: parseInt(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-500 mb-1 block">
                  Y (mm)
                </label>
                <Input
                  type="number"
                  value={comp.y}
                  onChange={(e: any) =>
                    handleTransformChange(comp, { y: parseInt(e.target.value) || 0 })
                  }
                />
              </div>
            </div>

            <PropertyRow label={isEn ? "Rotation" : "Rotação"}>
              <div className="flex bg-[#0f0f13] rounded border border-[#2d2d33] overflow-hidden focus-within:border-blue-500 transition-colors w-full">
                <input
                  type="number"
                  value={comp.rotation}
                  onChange={(e) =>
                    handleTransformChange(comp, { rotation: parseInt(e.target.value) || 0 })
                  }
                  className="w-full bg-transparent px-2 py-1 outline-none text-white text-xs font-mono text-right"
                />
                <button
                  onClick={() =>
                    handleTransformChange(comp, { rotation: (comp.rotation + 90) % 360 })
                  }
                  className="px-2 bg-[#2d2d33] hover:bg-gray-600 transition text-gray-300 border-l border-[#2d2d33] flex items-center justify-center"
                  title={isEn ? "Rotate 90°" : "Rotacionar 90°"}
                >
                  <RotateCw className="w-3 h-3" />
                </button>
              </div>
            </PropertyRow>
          </Section>
        )}

        {(isPcbComponent || selectedElement.type === "trace") && (
          <Section title={isEn ? "Physical Layer" : "Camada Física"} icon={Layers}>
            <PropertyRow label="Layer">
              <div className="flex bg-[#0f0f13] p-0.5 rounded border border-[#2d2d33] w-full">
                <button
                  onClick={() =>
                    updateElement(selectedElement.id, { layer: "top" })
                  }
                  className={cn(
                    "flex-1 py-1 text-[10px] uppercase font-bold rounded transition-colors tracking-wider",
                    (selectedElement as any).layer === "top"
                      ? "bg-red-500 text-white"
                      : "text-gray-500 hover:text-gray-300 hover:bg-[#2d2d33]",
                  )}
                >
                  Top
                </button>
                <button
                  onClick={() =>
                    updateElement(selectedElement.id, { layer: "bottom" })
                  }
                  className={cn(
                    "flex-1 py-1 text-[10px] uppercase font-bold rounded transition-colors tracking-wider",
                    (selectedElement as any).layer === "bottom"
                      ? "bg-blue-500 text-white"
                      : "text-gray-500 hover:text-gray-300 hover:bg-[#2d2d33]",
                  )}
                >
                  Bottom
                </button>
              </div>
            </PropertyRow>
          </Section>
        )}

        {["arduino_uno", "esp32", "esp32s3", "esp32_cam", "raspberry_pi", "attiny85", "stm32_bluepill", "esp8266"].includes(
          (comp as ComponentEntity).componentType,
        ) && (
          <McuCodeEditor comp={comp as ComponentEntity} updateElement={updateElement} />
        )}

        {isPcbComponent && (comp as PcbComponentEntity).componentType === "silkscreen_text" && (
          <Section title={isEn ? "Parameters" : "Parâmetros"} icon={Zap}>
            <PropertyRow label={isEn ? "Text" : "Texto"}>
              <Input
                value={comp.customProps?.text || "TEXT"}
                onChange={(e: any) =>
                  updateElement(comp.id, {
                    customProps: {
                      ...comp.customProps,
                      text: e.target.value
                    }
                  })
                }
              />
            </PropertyRow>
          </Section>
        )}

        {isSchemaComponent &&
          (comp as ComponentEntity).componentType !== "ground" && (
            <Section title={isEn ? "Parameters" : "Parâmetros"} icon={Zap}>
              <PropertyRow
                label={
                  ["powersupply", "battery", "ac_source", "dc_source", "lamp"].includes(
                    (comp as ComponentEntity).componentType,
                  )
                    ? (isEn ? "Voltage" : "Tensão")
                    : (isEn ? "Value" : "Valor")
                }
              >
                <ValueUnitInput
                  value={(comp as ComponentEntity).value || ""}
                  componentType={(comp as ComponentEntity).componentType}
                  isEn={isEn}
                  onChange={(val: string) =>
                    updateElement(comp.id, { value: val })
                  }
                />
              </PropertyRow>

              {["ac_source", "dc_source", "powersupply", "battery"].includes(
                (comp as ComponentEntity).componentType,
              ) && (
                <PropertyRow label={isEn ? "Current (A)" : "Corrente (A)"}>
                  <Input
                    type="number"
                    min="0.05"
                    step="0.1"
                    value={
                      (comp as ComponentEntity).customProps?.current ??
                      ((comp as ComponentEntity).componentType === "ac_source"
                        ? 2
                        : (comp as ComponentEntity).componentType === "battery"
                          ? 0.5
                          : 1.5)
                    }
                    onChange={(e: any) =>
                      updateElement(comp.id, {
                        customProps: {
                          ...(comp as ComponentEntity).customProps,
                          current: Math.max(0.05, parseFloat(e.target.value) || 1),
                        },
                      })
                    }
                  />
                </PropertyRow>
              )}

              {(comp as ComponentEntity).componentType === "ac_source" && (
                <>
                  <PropertyRow label={isEn ? "Frequency (Hz)" : "Frequência (Hz)"}>
                    <Input
                      type="number"
                      min="0.1"
                      step="1"
                      value={(comp as ComponentEntity).customProps?.frequency ?? 50}
                      onChange={(e: any) =>
                        updateElement(comp.id, {
                          customProps: {
                            ...(comp as ComponentEntity).customProps,
                            frequency: Math.max(0.1, parseFloat(e.target.value) || 50),
                          },
                        })
                      }
                    />
                  </PropertyRow>
                  <PropertyRow label={isEn ? "Phase (°)" : "Fase (°)"}>
                    <Input
                      type="number"
                      step="15"
                      value={(comp as ComponentEntity).customProps?.phase ?? 0}
                      onChange={(e: any) =>
                        updateElement(comp.id, {
                          customProps: {
                            ...(comp as ComponentEntity).customProps,
                            phase: parseFloat(e.target.value) || 0,
                          },
                        })
                      }
                    />
                  </PropertyRow>
                  <PropertyRow label={isEn ? "DC Offset (V)" : "Offset DC (V)"}>
                    <Input
                      type="number"
                      step="0.5"
                      value={(comp as ComponentEntity).customProps?.dcOffset ?? 0}
                      onChange={(e: any) =>
                        updateElement(comp.id, {
                          customProps: {
                            ...(comp as ComponentEntity).customProps,
                            dcOffset: parseFloat(e.target.value) || 0,
                          },
                        })
                      }
                    />
                  </PropertyRow>
                  <PropertyRow label={isEn ? "Spec Mode" : "Modo Tensão"}>
                    <select
                      value={(comp as ComponentEntity).customProps?.voltageMode || "RMS"}
                      onChange={(e: any) =>
                        updateElement(comp.id, {
                          customProps: {
                            ...(comp as ComponentEntity).customProps,
                            voltageMode: e.target.value,
                          },
                        })
                      }
                      className="w-full bg-[#121215] border border-[#2d2d33] rounded px-2 py-1 text-xs text-white focus:border-blue-500 outline-none"
                    >
                      <option value="RMS">{isEn ? "Vrms (Effective)" : "Vrms (Eficaz)"}</option>
                      <option value="Peak">{isEn ? "Vp (Peak)" : "Vp (Pico)"}</option>
                    </select>
                  </PropertyRow>
                </>
              )}

              {(comp as ComponentEntity).componentType === "powersupply" && (
                <PropertyRow label={isEn ? "Regulation" : "Regulação"}>
                  <span className="text-[11px] font-mono text-emerald-400">
                    {isEn ? "DC CV/CC · <5mV ripple" : "DC CV/CC · <5mV ripple"}
                  </span>
                </PropertyRow>
              )}

              {userMode === 'pro' && ["powersupply", "battery", "ac_source"].includes(
                (comp as ComponentEntity).componentType,
              ) && (
                <PropertyRow label={isEn ? "Max Current (A)" : "Corrente Máx. (A)"}>
                  <Input
                    type="number"
                    min="0"
                    step="0.1"
                    value={
                      (comp as ComponentEntity).customProps?.currentLimit ?? 2
                    }
                    onChange={(e: any) =>
                      updateElement(comp.id, {
                        customProps: {
                          ...(comp as ComponentEntity).customProps,
                          currentLimit: parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                  />
                </PropertyRow>
              )}

              {(comp as ComponentEntity).componentType === "lamp" && (
                <PropertyRow label={isEn ? "Burnout Voltage" : "Tensão de Queima"}>
                  <Input
                    type="text"
                    value={
                      (comp as ComponentEntity).customProps?.burnoutVoltage ?? "264V"
                    }
                    onChange={(e: any) =>
                      updateElement(comp.id, {
                        customProps: {
                          ...(comp as ComponentEntity).customProps,
                          burnoutVoltage: e.target.value,
                        },
                      })
                    }
                  />
                </PropertyRow>
              )}

              {userMode === 'pro' && (comp as ComponentEntity).componentType === "resistor" && (
                <PropertyRow label={isEn ? "Max Power (W)" : "Potência Máx. (W)"}>
                  <select
                    value={
                      (
                        comp as ComponentEntity
                      ).customProps?.maxPower?.toString() || "0.25"
                    }
                    onChange={(e: any) =>
                      updateElement(comp.id, {
                        customProps: {
                          ...(comp as ComponentEntity).customProps,
                          maxPower: parseFloat(e.target.value),
                        },
                      })
                    }
                    className="bg-[#0f0f13] border border-[#2d2d33] rounded px-2 py-1 text-xs text-white outline-none focus:border-blue-500 w-full"
                  >
                    <option value="0.125">1/8 W (0.125W)</option>
                    <option value="0.25">1/4 W (0.25W)</option>
                    <option value="0.5">1/2 W (0.5W)</option>
                    <option value="1">1 W</option>
                    <option value="3">3 W</option>
                    <option value="5">5 W</option>
                    <option value="10">10 W</option>
                  </select>
                </PropertyRow>
              )}

              {userMode === 'pro' && ["transistor", "transistor_pnp", "mosfet", "mosfet_p", "ic"].includes((comp as ComponentEntity).componentType) && (
                <PropertyRow label={isEn ? "Part / Model" : "Referência / Modelo"}>
                  <Input
                    value={(comp as ComponentEntity).value || ""}
                    onChange={(val) => updateElement(comp.id, { value: val })}
                    placeholder="e.g. 2N3904, IRFZ44N"
                  />
                </PropertyRow>
              )}

              {["ldr", "ntc", "gas_sensor"].includes((comp as ComponentEntity).componentType) && (
                <div className="space-y-2 mt-2">
                  <div className="flex justify-between text-[10px] text-gray-500">
                    <span>
                      {(comp as ComponentEntity).componentType === "ldr"
                        ? (isEn ? "Brightness" : "Luminosidade")
                        : (comp as ComponentEntity).componentType === "ntc"
                          ? (isEn ? "Temperature" : "Temperatura")
                          : (isEn ? "Gas Level" : "Nível de Gás")}
                    </span>
                    <span className="text-teal-400 font-mono">
                      {(comp as ComponentEntity).customProps?.envValue ?? 50}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={(comp as ComponentEntity).customProps?.envValue ?? 50}
                    onChange={(e: any) =>
                      updateElement(comp.id, {
                        customProps: {
                          ...(comp as ComponentEntity).customProps,
                          envValue: parseInt(e.target.value),
                        },
                      })
                    }
                    className="w-full h-1 bg-[#2d2d33] rounded-lg appearance-none cursor-pointer accent-blue-500"
                  />
                </div>
              )}
              {(comp as ComponentEntity).componentType === "potentiometer" && (
                <div className="space-y-2 mt-2">
                  <div className="flex justify-between text-[10px] text-gray-500">
                    <span>{isEn ? "Wiper Position" : "Ajuste Real"}</span>
                    <span className="text-teal-400 font-mono">
                      {(comp as ComponentEntity).customProps?.setting ?? 50}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={(comp as ComponentEntity).customProps?.setting ?? 50}
                    onChange={(e) =>
                      updateElement(comp.id, {
                        customProps: {
                          ...(comp as ComponentEntity).customProps,
                          setting: parseInt(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full accent-teal-500 h-1.5 bg-[#2d2d33] rounded-lg appearance-none"
                  />
                </div>
              )}
              
              {(comp as ComponentEntity).componentType === "digital_multimeter" && (
                <>
                  <PropertyRow label={isEn ? "Mode" : "Modo"}>
                    <select
                      className="w-full bg-[#1e1e24] text-xs text-gray-300 rounded border border-[#2d2d33] px-2 py-1 outline-none focus:border-blue-500"
                      value={(comp as ComponentEntity).customProps?.dmmMode || "DCV"}
                      onChange={(e) => {
                        const m = e.target.value;
                        updateElement(comp.id, {
                          customProps: {
                            ...(comp as ComponentEntity).customProps,
                            dmmMode: m,
                            dmmScale:
                              m === "DCV" ? "20" :
                              m === "ACV" ? "200" :
                              (m === "DCA" || m === "ACA") ? "200m" : "20k",
                          },
                        });
                      }}
                    >
                      <option value="DCV">{isEn ? "DC Voltage (DCV)" : "Tensão Contínua (DCV)"}</option>
                      <option value="ACV">{isEn ? "AC Voltage (ACV ~)" : "Tensão Alternada (ACV ~)"}</option>
                      <option value="DCA">{isEn ? "DC Current (DCA)" : "Corrente Contínua (DCA)"}</option>
                      <option value="ACA">{isEn ? "AC Current (ACA ~ RMS)" : "Corrente Alternada (ACA ~ RMS)"}</option>
                      <option value="RES">{isEn ? "Resistance (Ω)" : "Resistência (Ω)"}</option>
                      <option value="CONT">{isEn ? "Continuity (Beep < 50Ω)" : "Continuidade (Bip < 50Ω)"}</option>
                    </select>
                  </PropertyRow>
                  <PropertyRow label={isEn ? "Range" : "Escala"}>
                    <select
                      className="w-full bg-[#1e1e24] text-xs text-gray-300 rounded border border-[#2d2d33] px-2 py-1 outline-none focus:border-blue-500"
                      value={(comp as ComponentEntity).customProps?.dmmScale || "20"}
                      onChange={(e) =>
                        updateElement(comp.id, {
                          customProps: {
                            ...(comp as ComponentEntity).customProps,
                            dmmScale: e.target.value,
                          },
                        })
                      }
                    >
                      {((comp as ComponentEntity).customProps?.dmmMode || "DCV") === "DCV" && (
                        <>
                          <option value="200m">200mV</option>
                          <option value="2">2V</option>
                          <option value="20">20V</option>
                          <option value="200">200V</option>
                          <option value="1000">1000V</option>
                        </>
                      )}
                      {((comp as ComponentEntity).customProps?.dmmMode) === "ACV" && (
                        <>
                          <option value="200">200V~</option>
                          <option value="750">750V~</option>
                        </>
                      )}
                      {((comp as ComponentEntity).customProps?.dmmMode) === "DCA" && (
                        <>
                          <option value="2m">2mA</option>
                          <option value="20m">20mA</option>
                          <option value="200m">200mA</option>
                          <option value="10A">10A</option>
                        </>
                      )}
                      {((comp as ComponentEntity).customProps?.dmmMode) === "ACA" && (
                        <>
                          <option value="2m">2mA~ (RMS)</option>
                          <option value="20m">20mA~ (RMS)</option>
                          <option value="200m">200mA~ (RMS)</option>
                          <option value="10A">10A~ (RMS)</option>
                        </>
                      )}
                      {((comp as ComponentEntity).customProps?.dmmMode) === "RES" && (
                        <>
                          <option value="200">200 Ω</option>
                          <option value="2k">2 kΩ</option>
                          <option value="20k">20 kΩ</option>
                          <option value="200k">200 kΩ</option>
                          <option value="2M">2 MΩ</option>
                          <option value="20M">20 MΩ</option>
                        </>
                      )}
                      {((comp as ComponentEntity).customProps?.dmmMode) === "CONT" && (
                        <>
                          <option value="200">{isEn ? "Continuity (< 50 Ω)" : "Continuidade (< 50 Ω)"}</option>
                        </>
                      )}
                    </select>
                  </PropertyRow>
                </>
              )}

              {(comp as ComponentEntity).componentType === "oscilloscope" && (
                <div className="space-y-2 mt-2">
                  <PropertyRow label={isEn ? "Scale (V/div)" : "Escala (V/div)"}>
                    <Input
                      type="number"
                      value={(comp as ComponentEntity).customProps?.scale ?? 20}
                      onChange={(val) =>
                        updateElement(comp.id, {
                          customProps: {
                            ...(comp as ComponentEntity).customProps,
                            scale: parseFloat(val) || 20,
                          },
                        })
                      }
                      placeholder="e.g. 20"
                    />
                  </PropertyRow>
                </div>
              )}

              {(comp as ComponentEntity).componentType === "led" && (
                <PropertyRow label={isEn ? "LED Color" : "Cor do LED"}>
                  <select
                    className="w-full bg-[#1e1e24] text-xs text-gray-300 rounded border border-[#2d2d33] px-2 py-1 outline-none focus:border-blue-500"
                    value={(comp as ComponentEntity).customProps?.color || "red"}
                    onChange={(e) =>
                      updateElement(comp.id, {
                        customProps: {
                          ...(comp as ComponentEntity).customProps,
                          color: e.target.value,
                        },
                      })
                    }
                  >
                    <option value="red">{isEn ? "Red (1.8V)" : "Vermelho (1.8V)"}</option>
                    <option value="green">{isEn ? "Green (2.2V)" : "Verde (2.2V)"}</option>
                    <option value="blue">{isEn ? "Blue (3.0V)" : "Azul (3.0V)"}</option>
                    <option value="yellow">{isEn ? "Yellow (2.1V)" : "Amarelo (2.1V)"}</option>
                    <option value="white">{isEn ? "White (3.0V)" : "Branco (3.0V)"}</option>
                  </select>
                </PropertyRow>
              )}
            </Section>
          )}

        {["wire", "trace"].includes(selectedElement.type) && (
          <Section
            title={isEn ? "Line Properties" : "Propriedades de Linha"}
            icon={AlignVerticalSpaceAround}
          >
            <div className="space-y-3">
              <div className="flex justify-between text-[10px] text-gray-500">
                <span>{isEn ? "Thickness (Width)" : "Espessura (Largura)"}</span>
                <span className="font-mono text-gray-300">
                  {(selectedElement as any).width ||
                    (selectedElement.type === "trace" ? 4 : 2)}{" "}
                  px
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="20"
                value={
                  (selectedElement as any).width ||
                  (selectedElement.type === "trace" ? 4 : 2)
                }
                onChange={(e) =>
                  updateElement(selectedElement.id, {
                    width: parseInt(e.target.value) || 2,
                  })
                }
                className="w-full accent-blue-500 h-1.5 bg-[#2d2d33] rounded-lg appearance-none"
              />
            </div>
          </Section>
        )}

        {isBoard && (
          <Section title={isEn ? "Board Dimensions" : "Dimensões da Placa"} icon={Scale3d}>
            <div className="grid grid-cols-2 gap-3 mb-2">
              <div>
                <label className="text-[10px] text-gray-500 mb-1 block">
                  {isEn ? "Width (mm, 200–500)" : "Largura (mm, 200–500)"}
                </label>
                <Input
                  type="number"
                  min={200}
                  max={500}
                  value={Math.min(500, Math.max(200, (selectedElement as any).width || 200))}
                  onChange={(e: any) => {
                    const parsed = parseInt(e.target.value);
                    const nextW = isNaN(parsed) ? 200 : Math.min(500, Math.max(200, parsed));
                    updateElement(selectedElement.id, { width: nextW });
                  }}
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-500 mb-1 block">
                  {isEn ? "Height (mm, 200–500)" : "Altura (mm, 200–500)"}
                </label>
                <Input
                  type="number"
                  min={200}
                  max={500}
                  value={Math.min(500, Math.max(200, (selectedElement as any).height || 200))}
                  onChange={(e: any) => {
                    const parsed = parseInt(e.target.value);
                    const nextH = isNaN(parsed) ? 200 : Math.min(500, Math.max(200, parsed));
                    updateElement(selectedElement.id, { height: nextH });
                  }}
                />
              </div>
            </div>
            <p className="text-[10px] text-slate-500 mb-3">
              {isEn ? "Professional PCB size range: 200 × 200 mm to 500 × 500 mm." : "Faixa profissional da placa PCB: 200 × 200 mm até 500 × 500 mm."}
            </p>
            <PropertyRow label={isEn ? "Board Shape" : "Formato da Placa"}>
              <select
                className="w-full bg-[#1e1e24] text-xs text-gray-300 p-1.5 rounded border border-[#2d2d33] focus:border-blue-500 focus:outline-none"
                value={(selectedElement as any).boardShape || "rect"}
                onChange={(e) =>
                  updateElement(selectedElement.id, { boardShape: e.target.value as any })
                }
              >
                <option value="rect">{isEn ? "Rectangle / Square" : "Retângulo / Quadrado"}</option>
                <option value="circle">{isEn ? "Circle" : "Círculo"}</option>
                <option value="triangle">{isEn ? "Triangle" : "Triângulo"}</option>
              </select>
            </PropertyRow>
            <PropertyRow label={isEn ? "Solder Mask Color" : "Cor da Placa (Solder Mask)"}>
              <select
                className="w-full bg-[#1e1e24] text-xs text-gray-300 p-1.5 rounded border border-[#2d2d33] focus:border-blue-500 focus:outline-none"
                value={(selectedElement as any).boardColor || "green"}
                onChange={(e) =>
                  updateElement(selectedElement.id, { boardColor: e.target.value })
                }
              >
                <option value="green">{isEn ? "Classic Green" : "Verde Clássico"}</option>
                <option value="red">{isEn ? "Red" : "Vermelho"}</option>
                <option value="blue">{isEn ? "Blue" : "Azul"}</option>
                <option value="black">{isEn ? "Matte Black" : "Preto Fosco"}</option>
                <option value="white">{isEn ? "White" : "Branco"}</option>
                <option value="purple">{isEn ? "Purple (OSH Park)" : "Roxo (OSH Park)"}</option>
              </select>
            </PropertyRow>
            <PropertyRow label={isEn ? "Trace Finish" : "Cor das Trilhas"}>
              <select
                className="w-full bg-[#1e1e24] text-xs text-gray-300 p-1.5 rounded border border-[#2d2d33] focus:border-blue-500 focus:outline-none"
                value={(selectedElement as any).traceColor || "silver"}
                onChange={(e) =>
                  updateElement(selectedElement.id, { traceColor: e.target.value })
                }
              >
                <option value="silver">{isEn ? "HASL / ENIG (Silver/Gold)" : "HASL / ENIG (Prata/Ouro)"}</option>
                <option value="copper">{isEn ? "Bare Copper" : "Cobre Nu"}</option>
                <option value="gold">{isEn ? "Gold (ENIG)" : "Ouro (ENIG)"}</option>
              </select>
            </PropertyRow>
            <PropertyRow label={isEn ? "Layers" : "Camadas"}>
              <Input
                type="number"
                step="2"
                min="2"
                max="16"
                value={(selectedElement as any).customProps?.layers || 2}
                onChange={(e: any) =>
                  updateElement(selectedElement.id, {
                    customProps: {
                      ...(selectedElement as any).customProps,
                      layers: parseInt(e.target.value) || 2,
                    },
                  })
                }
              />
            </PropertyRow>
            <div className="flex items-center justify-between text-[10px] text-gray-400 pt-1">
              <span>{isEn ? "FR4 Thickness" : "Espessura FR4"}</span>
              <span className="font-mono text-amber-400">1.6 mm</span>
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}
