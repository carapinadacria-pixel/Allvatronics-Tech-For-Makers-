import { PcbBoardEntity, PcbComponentEntity, PcbElement, SchemaElement, TraceEntity, ComponentEntity, WireEntity } from '../types';
import { getComponentPins, getPcbComponentPins } from './pinmap';

export type CreatorWireSignalType = 'VCC' | 'GND' | 'DATA' | 'PWM';

export interface CreatorWiringConnection {
  fromPart: string;
  fromPin: string;
  toPart: string;
  toPin: string;
  color?: string;
  signalType?: CreatorWireSignalType;
}

export interface PendingCreatorImport {
  projectName: string;
  projectDesc: string;
  parts: any[];
  wiringConnections: CreatorWiringConnection[];
  sourceMode: 'pcb' | '3d';
}

const FREE_SIGNAL_COLORS = [
  '#3b82f6', // Azul
  '#10b981', // Verde
  '#f59e0b', // Âmbar
  '#06b6d4', // Ciano
  '#a855f7', // Roxo
  '#f97316', // Laranja
  '#e2e8f0', // Branco
];

export function isPositivePinName(pin: string, partName = ''): boolean {
  const p = (pin || '').trim().toUpperCase();
  const n = (partName || '').trim().toUpperCase();
  if (!p) return false;
  if (
    p === '+' ||
    p === 'VCC' ||
    p === 'VIN' ||
    p === 'VDD' ||
    p === '5V' ||
    p === '3V3' ||
    p === '3.3V' ||
    p === 'V+' ||
    p === 'BAT+' ||
    p.includes('(+)') ||
    p.includes('VCC') ||
    p.includes('VDD') ||
    p.includes('VIN') ||
    p.includes('ÂNODO') ||
    p.includes('ANODE')
  ) {
    return true;
  }
  if (/^(VCC|VIN|VDD|5V|3\.3V|3V3|\+)$/.test(p)) return true;
  if ((n.includes('BATERIA') || n.includes('BATTERY') || n.includes('POWER') || n.includes('FONTE')) && (p === '1' || p === 'P1' || p.includes('+'))) {
    return true;
  }
  return false;
}

export function isNegativePinName(pin: string, partName = ''): boolean {
  const p = (pin || '').trim().toUpperCase();
  const n = (partName || '').trim().toUpperCase();
  if (!p) return false;
  if (
    p === '-' ||
    p === 'GND' ||
    p === 'VSS' ||
    p === 'TERRA' ||
    p === 'NEG' ||
    p === 'V-' ||
    p === 'BAT-' ||
    p.includes('(-)') ||
    p.includes('GND') ||
    p.includes('VSS') ||
    p.includes('TERRA') ||
    p.includes('CÁTODO') ||
    p.includes('CATODO') ||
    p.includes('CATHODE')
  ) {
    return true;
  }
  if (/^(GND|VSS|TERRA|NEG|-)$/.test(p)) return true;
  if ((n.includes('BATERIA') || n.includes('BATTERY') || n.includes('POWER') || n.includes('FONTE')) && (p === '2' || p === 'P2' || p.includes('-'))) {
    return true;
  }
  return false;
}

export function getSemanticPinsForComponent(compType: string, pinCount: number, compName = ''): string[] {
  const t = (compType || '').toLowerCase();
  const count = Math.max(2, pinCount || 2);

  if (t.includes('battery') || t.includes('powersupply') || t.includes('cr2032') || t.includes('usb')) {
    const base = ['VCC (+)', 'GND (-)'];
    for (let i = 2; i < count; i++) base.push(`P${i + 1}`);
    return base;
  }
  if (t === 'ground') return ['GND'];
  if (t === 'led' || t.includes('diode') || t.includes('zener')) {
    return ['Ânodo (+)', 'Cátodo (-)'].slice(0, count);
  }
  if (t.includes('ultrasonic')) return ['VCC', 'TRIG', 'ECHO', 'GND'];
  if (t === 'dht11') return ['VCC', 'DATA', 'GND'];
  if (t.includes('oled') || t.includes('accel')) {
    return ['VCC', 'GND', 'SCL', 'SDA', ...Array.from({ length: Math.max(0, count - 4) }, (_, i) => `P${i + 5}`)];
  }
  if (t.includes('gps') || t.includes('hc05')) {
    return ['VCC', 'GND', 'TX', 'RX', ...Array.from({ length: Math.max(0, count - 4) }, (_, i) => `P${i + 5}`)];
  }
  if (t === 'timer555') {
    return ['GND', 'TRIG', 'OUT', 'RST', 'CTRL', 'THR', 'DIS', 'VCC'];
  }
  if (t.includes('arduino') || t.includes('esp') || t.includes('stm32') || t.includes('raspberry') || t.includes('attiny')) {
    const pins: string[] = [];
    for (let i = 0; i < count; i++) {
      if (i === 0) pins.push('VCC');
      else if (i === 1) pins.push('GND');
      else pins.push(`GPIO${i - 1}`);
    }
    return pins;
  }
  if (t.includes('relay')) return ['VCC', 'GND', 'IN', 'COM', 'NO', 'NC'].slice(0, count);
  if (t.includes('transistor') || t.includes('mosfet')) return ['Base/Gate', 'Coletor/Drain', 'Emissor/Source'];
  if (t.includes('potentiometer')) return ['VCC', 'WIPER', 'GND'];
  if (t.includes('motor') || t.includes('buzzer') || t.includes('lamp')) return ['+', '-'];
  if (compName.toLowerCase().includes('led')) return ['Ânodo (+)', 'Cátodo (-)'];

  return Array.from({ length: count }, (_, i) => `P${i + 1}`);
}

function resolveFr4HexColor(boardColor?: string): string {
  const c = (boardColor || 'green').trim().toLowerCase();
  if (c.startsWith('#')) return c;
  if (c === 'red') return '#611111';
  if (c === 'blue') return '#0f235e';
  if (c === 'black') return '#1a1a1a';
  if (c === 'white') return '#d4d4d4';
  if (c === 'purple') return '#331366';
  return '#0f4225';
}

function resolveTraceHexColor(traceColor?: string): string {
  const c = (traceColor || 'silver').trim().toLowerCase();
  if (c.startsWith('#')) return c;
  if (c === 'gold') return '#fbbf24';
  if (c === 'copper' || c === 'bronze') return '#b45309';
  return '#e2e8f0';
}

function detectPcbRole(compType: string, schType?: string): 'connector' | 'component' {
  const t = (schType || compType || '').toLowerCase();
  if (
    t.includes('usb') ||
    t.includes('hdmi') ||
    t.includes('jack') ||
    t.includes('switch') ||
    t.includes('pushbutton') ||
    t.includes('potentiometer') ||
    t.includes('pinheader')
  ) {
    return 'connector';
  }
  return 'component';
}

function get3DAppearanceForPcbPart(compType: string, schType?: string): {
  shapeType: string;
  hexColor: string;
  scale: [number, number, number];
  metalness: number;
  roughness: number;
  emissive?: string;
  emissiveIntensity?: number;
  subShapes?: any[];
} {
  const t = (schType || compType || '').toLowerCase();
  if (t.includes('arduino')) {
    return {
      shapeType: 'custom',
      hexColor: '#0284c7',
      scale: [8.5, 1.8, 11.5],
      metalness: 0.25,
      roughness: 0.4,
      subShapes: [
        { type: 'rounded_box', args: [8.2, 0.35, 11.2], position: [0, -0.7, 0], color: '#0369a1', metalness: 0.2, roughness: 0.45 },
        { type: 'rounded_box', args: [2.2, 1.4, 2.8], position: [-1.7, 0.2, -4.6], color: '#cbd5e1', metalness: 0.92, roughness: 0.18 },
        { type: 'cylinder', args: [0.65, 0.65, 1.8, 20], position: [2.3, 0.05, -4.6], rotation: [Math.PI / 2, 0, 0], color: '#0f172a', metalness: 0.2, roughness: 0.5 },
        { type: 'box', args: [1.5, 0.55, 4.6], position: [0.6, -0.25, 0.8], color: '#111827', metalness: 0.2, roughness: 0.5 },
        { type: 'box', args: [0.65, 0.95, 8.2], position: [-3.4, -0.05, 0.5], color: '#18181b', metalness: 0.15, roughness: 0.6 },
        { type: 'box', args: [0.65, 0.95, 8.2], position: [3.4, -0.05, 0.5], color: '#18181b', metalness: 0.15, roughness: 0.6 },
      ],
    };
  }
  if (t.includes('esp32') || t.includes('esp8266') || t.includes('stm32') || t.includes('raspberry')) {
    const isRpi = t.includes('raspberry');
    return {
      shapeType: 'custom',
      hexColor: isRpi ? '#15803d' : '#1e293b',
      scale: isRpi ? [10.2, 2.2, 7.0] : [5.2, 1.5, 9.6],
      metalness: 0.35,
      roughness: 0.35,
      subShapes: isRpi
        ? [
            { type: 'rounded_box', args: [10.0, 0.35, 6.8], position: [0, -0.9, 0], color: '#15803d', metalness: 0.2, roughness: 0.45 },
            { type: 'rounded_box', args: [2.2, 1.6, 2.2], position: [4.0, 0.05, 1.8], color: '#cbd5e1', metalness: 0.9, roughness: 0.2 },
            { type: 'rounded_box', args: [2.2, 1.6, 2.0], position: [4.0, 0.05, -0.8], color: '#cbd5e1', metalness: 0.9, roughness: 0.2 },
            { type: 'box', args: [7.6, 0.9, 0.8], position: [-0.8, -0.25, -2.5], color: '#111827', metalness: 0.3, roughness: 0.5 },
            { type: 'rounded_box', args: [2.1, 0.4, 2.1], position: [-0.5, -0.5, 0.4], color: '#0f172a', metalness: 0.7, roughness: 0.3 },
          ]
        : [
            { type: 'rounded_box', args: [5.0, 0.35, 9.4], position: [0, -0.55, 0], color: '#1e293b', metalness: 0.25, roughness: 0.4 },
            { type: 'rounded_box', args: [3.4, 0.62, 3.6], position: [0, -0.05, -1.6], color: '#cbd5e1', metalness: 0.92, roughness: 0.2 },
            { type: 'rounded_box', args: [1.5, 0.5, 1.1], position: [0, -0.15, 4.1], color: '#94a3b8', metalness: 0.9, roughness: 0.22 },
            { type: 'box', args: [0.55, 0.65, 6.8], position: [-2.05, -0.4, -0.2], color: '#0f172a', metalness: 0.4, roughness: 0.4 },
            { type: 'box', args: [0.55, 0.65, 6.8], position: [2.05, -0.4, -0.2], color: '#0f172a', metalness: 0.4, roughness: 0.4 },
          ],
    };
  }
  if (t.includes('battery_9v') || t.includes('battery') || t.includes('powersupply')) {
    return {
      shapeType: 'custom',
      hexColor: '#0f172a',
      scale: [5.5, 3.2, 8.5],
      metalness: 0.45,
      roughness: 0.35,
      subShapes: [
        { type: 'rounded_box', args: [5.4, 2.8, 8.2], position: [0, -0.15, 0], color: '#0f172a', metalness: 0.45, roughness: 0.38 },
        { type: 'rounded_box', args: [5.45, 0.6, 2.2], position: [0, -0.15, 3.0], color: '#d97706', metalness: 0.65, roughness: 0.3 },
        { type: 'cylinder', args: [0.45, 0.45, 0.55, 18], position: [-1.1, 1.4, -4.15], rotation: [Math.PI / 2, 0, 0], color: '#cbd5e1', metalness: 0.92, roughness: 0.2 },
        { type: 'cylinder', args: [0.55, 0.55, 0.55, 18], position: [1.1, 1.4, -4.15], rotation: [Math.PI / 2, 0, 0], color: '#cbd5e1', metalness: 0.92, roughness: 0.2 },
      ],
    };
  }
  if (t.includes('cr2032')) {
    return { shapeType: 'cylinder', hexColor: '#cbd5e1', scale: [4.2, 0.95, 4.2], metalness: 0.92, roughness: 0.18 };
  }
  if (t.includes('led')) {
    return {
      shapeType: 'custom',
      hexColor: '#ef4444',
      scale: [1.7, 2.4, 1.7],
      metalness: 0.1,
      roughness: 0.15,
      emissive: '#ef4444',
      emissiveIntensity: 1.6,
      subShapes: [
        { type: 'cylinder', args: [0.72, 0.82, 0.28, 24], position: [0, -0.55, 0], color: '#dc2626', metalness: 0.1, roughness: 0.2, opacity: 0.9 },
        { type: 'capsule', args: [0.62, 0.72, 12, 24], position: [0, 0.1, 0], color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.6, metalness: 0.05, roughness: 0.12, opacity: 0.85 },
        { type: 'cylinder', args: [0.09, 0.09, 0.75, 10], position: [-0.26, -0.92, 0], color: '#cbd5e1', metalness: 0.95, roughness: 0.2 },
        { type: 'cylinder', args: [0.09, 0.09, 0.75, 10], position: [0.26, -0.92, 0], color: '#cbd5e1', metalness: 0.95, roughness: 0.2 },
      ],
    };
  }
  if (t.includes('lamp')) {
    return { shapeType: 'sphere', hexColor: '#fde047', scale: [3.2, 3.2, 3.2], metalness: 0.05, roughness: 0.15, emissive: '#facc15', emissiveIntensity: 1.5 };
  }
  if (t.includes('resistor')) {
    return {
      shapeType: 'custom',
      hexColor: '#d6b48c',
      scale: [3.6, 1.0, 1.2],
      metalness: 0.1,
      roughness: 0.55,
      subShapes: [
        { type: 'capsule', args: [0.42, 1.3, 8, 20], position: [0, 0.05, 0], rotation: [0, 0, Math.PI / 2], color: '#d6b48c', metalness: 0.08, roughness: 0.55 },
        { type: 'cylinder', args: [0.44, 0.44, 0.18, 20], position: [-0.45, 0.05, 0], rotation: [0, 0, Math.PI / 2], color: '#ef4444', roughness: 0.4 },
        { type: 'cylinder', args: [0.44, 0.44, 0.18, 20], position: [0, 0.05, 0], rotation: [0, 0, Math.PI / 2], color: '#ef4444', roughness: 0.4 },
        { type: 'cylinder', args: [0.44, 0.44, 0.18, 20], position: [0.45, 0.05, 0], rotation: [0, 0, Math.PI / 2], color: '#78350f', roughness: 0.4 },
        { type: 'cylinder', args: [0.09, 0.09, 3.4, 10], position: [0, 0.05, 0], rotation: [0, 0, Math.PI / 2], color: '#cbd5e1', metalness: 0.92, roughness: 0.2 },
      ],
    };
  }
  if (t.includes('capacitor')) {
    return {
      shapeType: 'custom',
      hexColor: '#0369a1',
      scale: [2.0, 2.7, 2.0],
      metalness: 0.35,
      roughness: 0.35,
      subShapes: [
        { type: 'cylinder', args: [0.9, 0.9, 2.3, 28], position: [0, -0.05, 0], color: '#0369a1', metalness: 0.35, roughness: 0.35 },
        { type: 'cylinder', args: [0.76, 0.76, 0.12, 24], position: [0, 1.12, 0], color: '#e2e8f0', metalness: 0.9, roughness: 0.2 },
        { type: 'cylinder', args: [0.1, 0.1, 0.55, 10], position: [-0.32, -1.32, 0], color: '#cbd5e1', metalness: 0.92, roughness: 0.2 },
        { type: 'cylinder', args: [0.1, 0.1, 0.55, 10], position: [0.32, -1.32, 0], color: '#cbd5e1', metalness: 0.92, roughness: 0.2 },
      ],
    };
  }
  if (t.includes('dip') || t.includes('timer555') || t.includes('opamp') || t.includes('ic') || t.includes('sop') || t.includes('qfp') || t.includes('bga')) {
    return {
      shapeType: 'custom',
      hexColor: '#111827',
      scale: [3.2, 1.1, 3.8],
      metalness: 0.2,
      roughness: 0.45,
      subShapes: [
        { type: 'rounded_box', args: [2.8, 0.75, 3.6], position: [0, 0.05, 0], color: '#111827', metalness: 0.18, roughness: 0.5 },
        { type: 'box', args: [0.3, 0.5, 3.1], position: [-1.45, -0.25, 0], color: '#cbd5e1', metalness: 0.9, roughness: 0.22 },
        { type: 'box', args: [0.3, 0.5, 3.1], position: [1.45, -0.25, 0], color: '#cbd5e1', metalness: 0.9, roughness: 0.22 },
      ],
    };
  }
  if (t.includes('oled')) {
    return {
      shapeType: 'custom',
      hexColor: '#0f172a',
      scale: [5.6, 1.2, 4.9],
      metalness: 0.25,
      roughness: 0.2,
      subShapes: [
        { type: 'rounded_box', args: [5.5, 0.35, 4.8], position: [0, -0.35, 0], color: '#1e3a8a', metalness: 0.2, roughness: 0.4 },
        { type: 'rounded_box', args: [5.0, 0.45, 3.6], position: [0, 0.05, 0.1], color: '#020617', metalness: 0.15, roughness: 0.1 },
        { type: 'box', args: [4.3, 0.1, 2.7], position: [0, 0.3, 0.1], color: '#0ea5e9', emissive: '#0ea5e9', emissiveIntensity: 0.75, metalness: 0.1, roughness: 0.1 },
      ],
    };
  }
  if (t.includes('switch') || t.includes('pushbutton')) {
    return {
      shapeType: 'custom',
      hexColor: '#334155',
      scale: [2.4, 1.7, 2.4],
      metalness: 0.3,
      roughness: 0.45,
      subShapes: [
        { type: 'rounded_box', args: [2.2, 0.95, 2.2], position: [0, -0.3, 0], color: '#334155', metalness: 0.25, roughness: 0.45 },
        { type: 'cylinder', args: [0.68, 0.72, 0.72, 24], position: [0, 0.48, 0], color: '#0f172a', metalness: 0.1, roughness: 0.45 },
      ],
    };
  }
  if (t.includes('buzzer') || t.includes('speaker')) {
    return {
      shapeType: 'custom',
      hexColor: '#18181b',
      scale: [3.4, 2.2, 3.4],
      metalness: 0.2,
      roughness: 0.55,
      subShapes: [
        { type: 'cylinder', args: [1.65, 1.65, 2.0, 32], position: [0, 0, 0], color: '#18181b', metalness: 0.2, roughness: 0.5 },
        { type: 'cylinder', args: [0.42, 0.42, 0.22, 24], position: [0, 1.0, 0], color: '#94a3b8', metalness: 0.85, roughness: 0.25 },
      ],
    };
  }
  if (t.includes('usb')) {
    return {
      shapeType: 'custom',
      hexColor: '#94a3b8',
      scale: [2.6, 1.25, 2.6],
      metalness: 0.9,
      roughness: 0.2,
      subShapes: [
        { type: 'rounded_box', args: [2.5, 1.15, 2.4], position: [0, 0, 0], color: '#cbd5e1', metalness: 0.92, roughness: 0.18 },
        { type: 'box', args: [1.9, 0.6, 0.3], position: [0, 0, 1.15], color: '#0f172a', metalness: 0.2, roughness: 0.6 },
      ],
    };
  }
  if (t.includes('motor')) {
    return {
      shapeType: 'custom',
      hexColor: '#64748b',
      scale: [3.5, 4.5, 3.5],
      metalness: 0.8,
      roughness: 0.28,
      subShapes: [
        { type: 'cylinder', args: [1.6, 1.6, 3.4, 32], position: [0, -0.3, 0], color: '#94a3b8', metalness: 0.85, roughness: 0.25 },
        { type: 'cylinder', args: [0.35, 0.35, 1.4, 20], position: [0, 1.85, 0], color: '#cbd5e1', metalness: 0.95, roughness: 0.18 },
      ],
    };
  }
  if (t.includes('relay')) {
    return { shapeType: 'rounded_box', hexColor: '#0284c7', scale: [4.2, 3.2, 5.2], metalness: 0.15, roughness: 0.4 };
  }
  if (t.includes('ultrasonic')) {
    return {
      shapeType: 'custom',
      hexColor: '#0284c7',
      scale: [8.8, 3.0, 3.2],
      metalness: 0.2,
      roughness: 0.35,
      subShapes: [
        { type: 'rounded_box', args: [8.6, 2.8, 0.45], position: [0, 0, -0.9], color: '#0369a1', metalness: 0.2, roughness: 0.4 },
        { type: 'cylinder', args: [1.35, 1.35, 2.0, 28], position: [-2.4, 0, 0.2], rotation: [Math.PI / 2, 0, 0], color: '#cbd5e1', metalness: 0.92, roughness: 0.2 },
        { type: 'cylinder', args: [1.35, 1.35, 2.0, 28], position: [2.4, 0, 0.2], rotation: [Math.PI / 2, 0, 0], color: '#cbd5e1', metalness: 0.92, roughness: 0.2 },
      ],
    };
  }
  return { shapeType: 'rounded_box', hexColor: '#334155', scale: [3.0, 1.4, 3.0], metalness: 0.35, roughness: 0.4 };
}

export function buildCreatorImportFromPcb(
  elements: SchemaElement[],
  pcbElements: PcbElement[],
  projectName: string,
  sourceMode: 'pcb' | '3d' = 'pcb'
): PendingCreatorImport {
  const board = pcbElements.find((el): el is PcbBoardEntity => el.type === 'board');
  const pcbComps = pcbElements.filter((el): el is PcbComponentEntity => el.type === 'pcb_component');
  const traces = pcbElements.filter((el): el is TraceEntity => el.type === 'trace');
  const schComps = elements.filter((el): el is ComponentEntity => el.type === 'component');
  const wires = elements.filter((el): el is WireEntity => el.type === 'wire');

  const SCALE = 0.12;

  let centerX = 400;
  let centerY = 300;
  let boardW = 480;
  let boardH = 360;

  if (board) {
    boardW = board.width || 480;
    boardH = board.height || 360;
    centerX = (board.x || 0) + boardW / 2;
    centerY = (board.y || 0) + boardH / 2;
  } else if (pcbComps.length > 0) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pcbComps.forEach((c) => {
      minX = Math.min(minX, c.x - 45);
      maxX = Math.max(maxX, c.x + 45);
      minY = Math.min(minY, c.y - 45);
      maxY = Math.max(maxY, c.y + 45);
    });
    centerX = (minX + maxX) / 2;
    centerY = (minY + maxY) / 2;
    boardW = Math.max(320, maxX - minX);
    boardH = Math.max(240, maxY - minY);
  }

  const parts: any[] = [];
  const boardThickness = 1.6;
  const board3DW = Math.max(24, Number((boardW * SCALE).toFixed(2)));
  const board3DD = Math.max(18, Number((boardH * SCALE).toFixed(2)));
  const fr4Hex = resolveFr4HexColor(board?.boardColor);
  const traceHex = resolveTraceHexColor(board?.traceColor);

  parts.push({
    id: `pcb_board_${Date.now()}`,
    name: `Placa PCB Base (${projectName || 'Circuito'})`,
    category: 'PCB Importada',
    pcbRole: 'board',
    color: 'text-emerald-400',
    hexColor: fr4Hex,
    cost: 0,
    pins: [],
    defaultLogic: '',
    shapeType: board?.boardShape === 'circle' ? 'cylinder' : 'rounded_box',
    bevelRadius: 0.14,
    metalness: 0.18,
    roughness: 0.36,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
    emissive: '#000000',
    emissiveIntensity: 0,
    opacity: 1,
    transparent: false,
    transform: {
      position: [0, boardThickness / 2, 0],
      rotation: [0, 0, 0],
      scale: [board3DW, boardThickness, board3DD],
    },
  });

  // 4 Corner brass/gold mounting holes for authentic PCB look & AI standoff alignment
  const holeInset = Math.min(2.6, board3DW * 0.08, board3DD * 0.08);
  const cornerPositions: Array<[number, number, string]> = [
    [-board3DW / 2 + holeInset, -board3DD / 2 + holeInset, 'FL'],
    [board3DW / 2 - holeInset, -board3DD / 2 + holeInset, 'FR'],
    [-board3DW / 2 + holeInset, board3DD / 2 - holeInset, 'BL'],
    [board3DW / 2 - holeInset, board3DD / 2 - holeInset, 'BR'],
  ];
  cornerPositions.forEach(([hx, hz, label]) => {
    parts.push({
      id: `pcb_hole_${label}_${Date.now()}`,
      name: `Furo Fixação PCB (${label})`,
      category: 'PCB Importada — Furo',
      pcbRole: 'hole',
      color: 'text-amber-300',
      hexColor: '#d4af37',
      cost: 0,
      pins: [],
      defaultLogic: '',
      shapeType: 'custom',
      metalness: 0.92,
      roughness: 0.22,
      opacity: 1,
      transparent: false,
      subShapes: [
        { type: 'cylinder', args: [0.95, 0.95, boardThickness + 0.14, 24], position: [0, 0, 0], color: '#d4af37', metalness: 0.92, roughness: 0.2 },
        { type: 'cylinder', args: [0.55, 0.55, boardThickness + 0.22, 24], position: [0, 0, 0], color: '#0b0d10', metalness: 0.1, roughness: 0.9 },
      ],
      transform: {
        position: [Number(hx.toFixed(2)), boardThickness / 2, Number(hz.toFixed(2))],
        rotation: [0, 0, 0],
        scale: [1.9, boardThickness + 0.2, 1.9],
      },
    });
  });

  // Real 3D PCB copper/silver/gold trace segments on the board surface
  let traceCountExported = 0;
  traces.forEach((tr, tIdx) => {
    if (!tr.points || tr.points.length < 2) return;
    const isBottom = tr.layer === 'bottom';
    const traceY = isBottom ? -0.09 : boardThickness + 0.09;
    const traceWidth = Math.max(0.26, Math.min(1.1, (Number(tr.width) || 3) * SCALE * 1.15));
    const traceH = 0.16;

    for (let i = 0; i < tr.points.length - 1; i++) {
      const p1 = tr.points[i];
      const p2 = tr.points[i + 1];
      const x1 = (p1.x - centerX) * SCALE;
      const z1 = (p1.y - centerY) * SCALE;
      const x2 = (p2.x - centerX) * SCALE;
      const z2 = (p2.y - centerY) * SCALE;
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.08) continue;

      const mx = Number(((x1 + x2) / 2).toFixed(2));
      const mz = Number(((z1 + z2) / 2).toFixed(2));
      const angle = Number((-Math.atan2(dz, dx)).toFixed(4));

      parts.push({
        id: `pcb_trace_${tIdx}_${i}_${Date.now()}`,
        name: `Trilha PCB ${isBottom ? 'Bottom' : 'Top'} #${tIdx + 1}.${i + 1}`,
        category: 'PCB Importada — Trilha',
        pcbRole: 'trace',
        color: 'text-amber-400',
        hexColor: traceHex,
        cost: 0,
        pins: [],
        defaultLogic: '',
        shapeType: 'rounded_box',
        bevelRadius: 0.04,
        metalness: 0.92,
        roughness: 0.22,
        clearcoat: 0.35,
        opacity: 1,
        transparent: false,
        transform: {
          position: [mx, traceY, mz],
          rotation: [0, angle, 0],
          scale: [Number((len + traceWidth * 0.65).toFixed(2)), traceH, Number(traceWidth.toFixed(2))],
        },
      });
      traceCountExported++;
    }
  });

  // Lookup matching schematic component for richer names/types/pins
  const findMatchingSch = (pcbComp: PcbComponentEntity): ComponentEntity | undefined => {
    const cleanId = pcbComp.id.replace(/^pcb_/, '');
    return (
      schComps.find((s) => s.id === pcbComp.id || s.id === cleanId) ||
      schComps.find((s) => s.name && pcbComp.name && s.name.trim().toLowerCase() === pcbComp.name.trim().toLowerCase())
    );
  };

  interface PinWorldEntry {
    partId: string;
    partName: string;
    pinIndex: number;
    pinName: string;
    wx: number;
    wy: number;
  }

  const pcbPinWorldMap: PinWorldEntry[] = [];
  const schPinToCreatorMap = new Map<string, { partId: string; partName: string; pinName: string }>();
  const pcbIdToCreatorInfo = new Map<string, { partId: string; partName: string; pins: string[] }>();

  pcbComps.forEach((pc, idx) => {
    const matchingSch = findMatchingSch(pc);
    const localPcbPins = getPcbComponentPins(pc);
    const schType = matchingSch?.componentType;
    const semanticPins = getSemanticPinsForComponent(
      schType || pc.componentType,
      Math.max(localPcbPins.length, 2),
      pc.name || matchingSch?.name || ''
    );
    const appearance = get3DAppearanceForPcbPart(pc.componentType, schType);
    const partId = `pcb_part_${pc.id || idx}`;
    const partName = `${pc.name || matchingSch?.name || pc.componentType}${pc.value ? ` (${pc.value})` : ''}`;
    const isBottom = (pc as any).layer === 'bottom';

    const px = Number(((pc.x - centerX) * SCALE).toFixed(2));
    const pz = Number(((pc.y - centerY) * SCALE).toFixed(2));
    const py = isBottom
      ? Number((-appearance.scale[1] / 2 + 0.08).toFixed(2))
      : Number((boardThickness + appearance.scale[1] / 2 - 0.08).toFixed(2));
    const rotY = Number((-((pc.rotation || 0) * Math.PI) / 180).toFixed(4));

    parts.push({
      id: partId,
      name: partName,
      category: 'Eletrônica PCB',
      pcbRole: detectPcbRole(pc.componentType, schType),
      color: 'text-teal-300',
      hexColor: appearance.hexColor,
      cost: 0,
      pins: semanticPins,
      defaultLogic: '',
      shapeType: appearance.shapeType,
      subShapes: appearance.subShapes,
      bevelRadius: 0.12,
      metalness: appearance.metalness,
      roughness: appearance.roughness,
      clearcoat: 0.45,
      clearcoatRoughness: 0.15,
      emissive: appearance.emissive || '#000000',
      emissiveIntensity: appearance.emissiveIntensity || 0,
      opacity: 1,
      transparent: false,
      transform: {
        position: [px, py, pz],
        rotation: [isBottom ? Math.PI : 0, rotY, 0],
        scale: appearance.scale,
      },
    });

    pcbIdToCreatorInfo.set(pc.id, { partId, partName, pins: semanticPins });

    // Record PCB pad world coords AND emit visible metallic solder pad rings
    const rad = ((pc.rotation || 0) * Math.PI) / 180;
    const padSubShapes: any[] = [];
    localPcbPins.forEach((lp, pIdx) => {
      const wx = pc.x + lp.x * Math.cos(rad) - lp.y * Math.sin(rad);
      const wy = pc.y + lp.x * Math.sin(rad) + lp.y * Math.cos(rad);
      pcbPinWorldMap.push({
        partId,
        partName,
        pinIndex: pIdx,
        pinName: semanticPins[pIdx] || `P${pIdx + 1}`,
        wx,
        wy,
      });

      const relX = Number(((wx - centerX) * SCALE - px).toFixed(2));
      const relZ = Number(((wy - centerY) * SCALE - pz).toFixed(2));
      if (padSubShapes.length < 48) {
        padSubShapes.push({
          type: 'cylinder',
          args: [0.34, 0.34, 0.18, 16],
          position: [relX, 0, relZ],
          color: traceHex,
          metalness: 0.94,
          roughness: 0.18,
        });
      }
    });

    if (padSubShapes.length > 0 && pc.componentType !== 'mounting_hole') {
      parts.push({
        id: `pcb_pads_${pc.id || idx}`,
        name: `Ilhas/Pads (${partName})`,
        category: 'PCB Importada — Pad',
        pcbRole: 'pad',
        color: 'text-slate-300',
        hexColor: traceHex,
        cost: 0,
        pins: [],
        defaultLogic: '',
        shapeType: 'custom',
        subShapes: padSubShapes,
        metalness: 0.94,
        roughness: 0.18,
        opacity: 1,
        transparent: false,
        transform: {
          position: [px, isBottom ? -0.05 : boardThickness + 0.05, pz],
          rotation: [0, 0, 0],
          scale: [1, 0.2, 1],
        },
      });
    }

    // Record Schematic pin coords for netlist fallback matching
    if (matchingSch) {
      const schPins = getComponentPins(matchingSch) || [];
      const schRad = ((matchingSch.rotation || 0) * Math.PI) / 180;
      schPins.forEach((sp, pIdx) => {
        const wx = Math.round((matchingSch.x + sp.x * Math.cos(schRad) - sp.y * Math.sin(schRad)) / 5) * 5;
        const wy = Math.round((matchingSch.y + sp.x * Math.sin(schRad) + sp.y * Math.cos(schRad)) / 5) * 5;
        schPinToCreatorMap.set(`${wx},${wy}`, {
          partId,
          partName,
          pinName: semanticPins[pIdx] || `P${pIdx + 1}`,
        });
      });
    }
  });

  // Fallback if PCB had no pcb_components yet, import from schematic components
  if (pcbComps.length === 0 && schComps.length > 0) {
    schComps.forEach((sc, idx) => {
      const schPins = getComponentPins(sc) || [{ x: -15, y: 0 }, { x: 15, y: 0 }];
      const semanticPins = getSemanticPinsForComponent(sc.componentType, schPins.length, sc.name || '');
      const appearance = get3DAppearanceForPcbPart(sc.componentType);
      const partId = `sch_part_${sc.id || idx}`;
      const partName = `${sc.name || sc.componentType}${sc.value ? ` (${sc.value})` : ''}`;
      const px = Number((((sc.x || 300) - centerX) * SCALE).toFixed(2));
      const pz = Number((((sc.y || 250) - centerY) * SCALE).toFixed(2));
      const py = Number((boardThickness + appearance.scale[1] / 2 - 0.08).toFixed(2));

      parts.push({
        id: partId,
        name: partName,
        category: 'Eletrônica PCB',
        pcbRole: detectPcbRole(sc.componentType),
        color: 'text-teal-300',
        hexColor: appearance.hexColor,
        cost: 0,
        pins: semanticPins,
        defaultLogic: '',
        shapeType: appearance.shapeType,
        subShapes: appearance.subShapes,
        bevelRadius: 0.12,
        metalness: appearance.metalness,
        roughness: appearance.roughness,
        clearcoat: 0.45,
        clearcoatRoughness: 0.15,
        emissive: appearance.emissive || '#000000',
        emissiveIntensity: appearance.emissiveIntensity || 0,
        opacity: 1,
        transparent: false,
        transform: {
          position: [px, py, pz],
          rotation: [0, 0, 0],
          scale: appearance.scale,
        },
      });

      const schRad = ((sc.rotation || 0) * Math.PI) / 180;
      schPins.forEach((sp, pIdx) => {
        const wx = Math.round((sc.x + sp.x * Math.cos(schRad) - sp.y * Math.sin(schRad)) / 5) * 5;
        const wy = Math.round((sc.y + sp.x * Math.sin(schRad) + sp.y * Math.cos(schRad)) / 5) * 5;
        schPinToCreatorMap.set(`${wx},${wy}`, {
          partId,
          partName,
          pinName: semanticPins[pIdx] || `P${pIdx + 1}`,
        });
      });
    });
  }

  const wiringConnections: CreatorWiringConnection[] = [];
  const seenPairs = new Set<string>();
  let signalColorCounter = 0;

  const pushConnection = (
    from: { partId: string; partName: string; pinName: string },
    to: { partId: string; partName: string; pinName: string }
  ) => {
    if (from.partId === to.partId && from.pinName === to.pinName) return;
    const keyA = `${from.partId}:${from.pinName}->${to.partId}:${to.pinName}`;
    const keyB = `${to.partId}:${to.pinName}->${from.partId}:${from.pinName}`;
    if (seenPairs.has(keyA) || seenPairs.has(keyB)) return;
    seenPairs.add(keyA);

    const isPos = isPositivePinName(from.pinName, from.partName) || isPositivePinName(to.pinName, to.partName);
    const isNeg = isNegativePinName(from.pinName, from.partName) || isNegativePinName(to.pinName, to.partName);

    let signalType: CreatorWireSignalType = 'DATA';
    let color = FREE_SIGNAL_COLORS[signalColorCounter % FREE_SIGNAL_COLORS.length];
    if (isNeg) {
      signalType = 'GND';
      color = '#000000'; // Preto estrito para Negativo
    } else if (isPos) {
      signalType = 'VCC';
      color = '#ef4444'; // Vermelho estrito para Positivo
    } else {
      signalColorCounter++;
    }

    wiringConnections.push({
      fromPart: from.partId,
      fromPin: from.pinName,
      toPart: to.partId,
      toPin: to.pinName,
      color,
      signalType,
    });
  };

  // 1. Extract connections directly from PCB traces
  const findNearestPcbPin = (pt: { x: number; y: number }): PinWorldEntry | null => {
    let best: PinWorldEntry | null = null;
    let minDist = 34;
    for (const entry of pcbPinWorldMap) {
      const d = Math.hypot(entry.wx - pt.x, entry.wy - pt.y);
      if (d < minDist) {
        minDist = d;
        best = entry;
      }
    }
    return best;
  };

  traces.forEach((tr) => {
    if (!tr.points || tr.points.length < 2) return;
    const pStart = findNearestPcbPin(tr.points[0]);
    const pEnd = findNearestPcbPin(tr.points[tr.points.length - 1]);
    if (pStart && pEnd && pStart.partId !== pEnd.partId) {
      pushConnection(
        { partId: pStart.partId, partName: pStart.partName, pinName: pStart.pinName },
        { partId: pEnd.partId, partName: pEnd.partName, pinName: pEnd.pinName }
      );
    }
  });

  // 2. Also extract connections from Schematic wires (covers any unrouted net or schematic-verified net)
  if (wires.length > 0 && schPinToCreatorMap.size > 0) {
    const ptKey = (p: { x: number; y: number }) => `${Math.round(p.x / 5) * 5},${Math.round(p.y / 5) * 5}`;
    const adj = new Map<string, Set<string>>();
    wires.forEach((w) => {
      for (let i = 0; i < w.points.length - 1; i++) {
        const k1 = ptKey(w.points[i]);
        const k2 = ptKey(w.points[i + 1]);
        if (!adj.has(k1)) adj.set(k1, new Set());
        if (!adj.has(k2)) adj.set(k2, new Set());
        adj.get(k1)!.add(k2);
        adj.get(k2)!.add(k1);
      }
    });

    const visited = new Set<string>();
    for (const startKey of adj.keys()) {
      if (visited.has(startKey)) continue;
      const queue = [startKey];
      visited.add(startKey);
      const pinsInNet: Array<{ partId: string; partName: string; pinName: string }> = [];

      while (queue.length > 0) {
        const curr = queue.shift()!;
        const hit = schPinToCreatorMap.get(curr);
        if (hit) pinsInNet.push(hit);
        for (const nb of adj.get(curr) || []) {
          if (!visited.has(nb)) {
            visited.add(nb);
            queue.push(nb);
          }
        }
      }

      for (let i = 0; i < pinsInNet.length - 1; i++) {
        pushConnection(pinsInNet[i], pinsInNet[i + 1]);
      }
    }
  }

  return {
    projectName: `${(projectName || 'PROJETO_PCB').toUpperCase()} — PROTÓTIPO`,
    projectDesc: `Protótipo / Maquete importada da PCB com ${pcbComps.length || schComps.length} componentes e ${wiringConnections.length} ligações preservadas. Use a biblioteca manual ou a Allva AI para criar a carcaça ao redor da placa.`,
    parts,
    wiringConnections,
    sourceMode,
  };
}
