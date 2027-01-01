import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import { getPcbComponentPins } from './pinmap';

export type PcbExportFormat = 'gerber_zip' | 'svg' | 'png' | 'pdf' | 'bom_csv';
export type PcbExportLayer = 'top' | 'bottom' | 'both';
export type PcbExportTheme = 'dark' | 'light';

export interface PcbExportOptions {
  projectName: string;
  format: PcbExportFormat;
  layer: PcbExportLayer;
  includeSilkscreen: boolean;
  includeDrills: boolean;
  includeOutline: boolean;
  mirrorBottom: boolean;
  includeDimensions?: boolean;
  theme?: PcbExportTheme;
  pngScale: 2 | 3 | 4;
}

interface BoardBounds {
  minX: number;
  minY: number;
  width: number;
  height: number;
  outlinePoints: Array<{ x: number; y: number }>;
}

interface ExportPad {
  x: number;
  y: number;
  diameterMm: number;
  drillMm: number;
  layer: 'both' | 'top' | 'bottom';
  label: string;
}

interface ExportTrace {
  points: Array<{ x: number; y: number }>;
  widthMm: number;
  layer: 'top' | 'bottom';
}

interface ExportComponentBox {
  x: number;
  y: number;
  rotation: number;
  label: string;
  value: string;
  footprint: string;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  pin1?: { x: number; y: number };
}

interface DrillScheduleRow {
  tool: string;
  drillMm: string;
  padMm: string;
  count: number;
}

interface BomRow {
  designators: string[];
  partName: string;
  footprint: string;
  quantity: number;
}

// KiCad 100-mil (2.54 mm) standard THT pitch mapped cleanly to 10 canvas px
const PX_PER_MM = 10 / 2.54;

function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeFilename(raw: string): string {
  return (
    String(raw || 'AllvaTronics_PCB')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'AllvaTronics_PCB'
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function normalizeTraceLayer(t: any): 'top' | 'bottom' {
  const raw = String(t?.layer || '').toLowerCase();
  if (raw.includes('bot') || raw === 'b.cu' || raw === 'back') return 'bottom';
  return 'top';
}

export function computeRecommendedBoardSizeMm(pcbElements: any[]) {
  const comps = pcbElements.filter((e) => e.type === 'pcb_component');
  const tracesRaw = pcbElements.filter(
    (e) => e.type === 'trace' && Array.isArray(e.points) && e.points.length >= 2
  );
  const padsRaw = pcbElements.filter((e) => e.type === 'pad' || e.type === 'via');

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const include = (x: number, y: number, padPx = 0) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    minX = Math.min(minX, x - padPx);
    maxX = Math.max(maxX, x + padPx);
    minY = Math.min(minY, y - padPx);
    maxY = Math.max(maxY, y + padPx);
  };

  for (const c of comps) {
    const cx = Number(c.x) || 0;
    const cy = Number(c.y) || 0;
    const rotDeg = Number(c.rotation) || 0;
    const rad = (rotDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const pins = getPcbComponentPins(c) || [];
    if (pins.length > 0) {
      for (const p of pins) {
        const px = cx + (Number(p.x) || 0) * cos - (Number(p.y) || 0) * sin;
        const py = cy + (Number(p.x) || 0) * sin + (Number(p.y) || 0) * cos;
        include(px, py, 8);
      }
    } else {
      include(cx, cy, 16);
    }
  }

  for (const t of tracesRaw) {
    const halfW = Math.max(2, (Number(t.width) || 3) * 0.5);
    for (const pt of t.points) {
      include(Number(pt.x) || 0, Number(pt.y) || 0, halfW + 3);
    }
  }

  for (const p of padsRaw) {
    include(Number(p.x) || 0, Number(p.y) || 0, (Number(p.radius) || 4) + 3);
  }

  if (!Number.isFinite(minX)) {
    return {
      minX: 150,
      minY: 150,
      widthPx: Math.round(40 * PX_PER_MM),
      heightPx: Math.round(30 * PX_PER_MM),
      widthMm: 40,
      heightMm: 30,
      areaCm2: 12,
    };
  }

  // Realistic KiCad edge clearance: 5 mm per side (10 mm total)
  const edgeMarginPx = 5 * PX_PER_MM;
  const rawMinX = minX - edgeMarginPx;
  const rawMinY = minY - edgeMarginPx;
  const rawWidthMm = Math.max(25, Math.ceil(((maxX - minX) + edgeMarginPx * 2) / PX_PER_MM));
  const rawHeightMm = Math.max(20, Math.ceil(((maxY - minY) + edgeMarginPx * 2) / PX_PER_MM));
  const widthPx = Math.round(rawWidthMm * PX_PER_MM);
  const heightPx = Math.round(rawHeightMm * PX_PER_MM);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return {
    minX: Math.round(centerX - widthPx / 2),
    minY: Math.round(centerY - heightPx / 2),
    widthPx,
    heightPx,
    widthMm: rawWidthMm,
    heightMm: rawHeightMm,
    areaCm2: Number(((rawWidthMm * rawHeightMm) / 100).toFixed(2)),
    rawMinX,
    rawMinY,
  };
}

export function autoFitPcbBoard<T extends { type?: string; x?: number; y?: number; width?: number; height?: number }>(
  pcbElements: T[]
): T[] {
  const rec = computeRecommendedBoardSizeMm(pcbElements);
  const hasBoard = pcbElements.some((el) => el.type === 'board');
  if (!hasBoard) {
    return [
      {
        id: 'board_autofit',
        type: 'board',
        x: rec.minX,
        y: rec.minY,
        width: rec.widthPx,
        height: rec.heightPx,
      } as unknown as T,
      ...pcbElements,
    ];
  }
  return pcbElements.map((el) =>
    el.type === 'board'
      ? {
          ...el,
          x: rec.minX,
          y: rec.minY,
          width: rec.widthPx,
          height: rec.heightPx,
        }
      : el
  );
}

export function getPcbBoardMetrics(pcbElements: any[]) {
  const { bounds, comps, traces, pads, drillSchedule, bom } = extractPcbGeometry(pcbElements);
  const recommended = computeRecommendedBoardSizeMm(pcbElements);
  const widthMm = bounds.width / PX_PER_MM;
  const heightMm = bounds.height / PX_PER_MM;
  const areaCm2 = (widthMm * heightMm) / 100;
  const topTraces = traces.filter((t) => t.layer === 'top').length;
  const bottomTraces = traces.filter((t) => t.layer === 'bottom').length;
  const minTraceMm = traces.length ? Math.min(...traces.map((t) => t.widthMm)) : 0;
  const maxTraceMm = traces.length ? Math.max(...traces.map((t) => t.widthMm)) : 0;
  return {
    widthMm,
    heightMm,
    areaCm2,
    recommendedWidthMm: recommended.widthMm,
    recommendedHeightMm: recommended.heightMm,
    recommendedAreaCm2: recommended.areaCm2,
    boardDiffersFromRecommended:
      Math.abs(widthMm - recommended.widthMm) > 3 || Math.abs(heightMm - recommended.heightMm) > 3,
    compCount: comps.length,
    topTraces,
    bottomTraces,
    padCount: pads.length,
    drillSchedule,
    bom,
    minTraceMm,
    maxTraceMm,
  };
}

function extractPcbGeometry(pcbElements: any[]) {
  const board = pcbElements.find((e) => e.type === 'board');
  const comps = pcbElements.filter((e) => e.type === 'pcb_component');
  const tracesRaw = pcbElements.filter(
    (e) => e.type === 'trace' && Array.isArray(e.points) && e.points.length >= 2
  );
  const padsRaw = pcbElements.filter((e) => e.type === 'pad' || e.type === 'via');

  const traces: ExportTrace[] = tracesRaw.map((t) => ({
    points: t.points.map((p: any) => ({ x: Number(p.x) || 0, y: Number(p.y) || 0 })),
    widthMm: Math.max(0.2, (Number(t.width) || 3) / PX_PER_MM),
    layer: normalizeTraceLayer(t),
  }));

  const pads: ExportPad[] = [];
  const compBoxes: ExportComponentBox[] = [];
  const bomMap = new Map<string, BomRow>();

  for (const c of comps) {
    const cx = Number(c.x) || 0;
    const cy = Number(c.y) || 0;
    const rotDeg = Number(c.rotation) || 0;
    const rad = (rotDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const pins = getPcbComponentPins(c) || [];

    let lMinX = -14;
    let lMinY = -10;
    let lMaxX = 14;
    let lMaxY = 10;

    if (pins.length > 0) {
      const pxs = pins.map((p: any) => Number(p.x) || 0);
      const pys = pins.map((p: any) => Number(p.y) || 0);
      lMinX = Math.min(...pxs) - 7;
      lMaxX = Math.max(...pxs) + 7;
      lMinY = Math.min(...pys) - 7;
      lMaxY = Math.max(...pys) + 7;
    }

    const isDenseMCU = ['raspberry_pi', 'esp32', 'esp32s3', 'esp32_cam', 'stm32_bluepill'].includes(
      c.componentType
    );
    const isMCU = isDenseMCU || ['arduino_uno', 'xiao_esp32_sense', 'esp8266', 'attiny85'].includes(c.componentType);
    const isHeavyPower = ['battery_9v', 'battery', 'powersupply', 'ac_source', 'dc_source', 'transformer', 'terminal_block', 'relay', 'dc_jack'].includes(
      c.componentType
    );
    const defaultPadDia = isDenseMCU ? 1.35 : isMCU ? 1.55 : isHeavyPower ? 2.0 : 1.75;
    const defaultDrillDia = isDenseMCU ? 0.7 : isMCU ? 0.8 : isHeavyPower ? 1.0 : 0.9;

    // Guarantee clean annular clearance so adjacent pads never overlap into figure-8 shapes
    let minPinPitchMm = Infinity;
    for (let i = 0; i < pins.length; i++) {
      for (let j = i + 1; j < pins.length; j++) {
        const dx = (Number(pins[i].x) || 0) - (Number(pins[j].x) || 0);
        const dy = (Number(pins[i].y) || 0) - (Number(pins[j].y) || 0);
        const distMm = Math.hypot(dx, dy) / PX_PER_MM;
        if (distMm > 0.1 && distMm < minPinPitchMm) minPinPitchMm = distMm;
      }
    }
    const maxSafePadMm = Number.isFinite(minPinPitchMm) ? Math.max(0.75, minPinPitchMm * 0.72) : defaultPadDia;
    const padDia = Number(Math.min(defaultPadDia, maxSafePadMm).toFixed(2));
    const drillDia = Number(Math.min(defaultDrillDia, padDia * 0.54).toFixed(2));

    for (const p of pins) {
      const px = cx + (Number(p.x) || 0) * cos - (Number(p.y) || 0) * sin;
      const py = cy + (Number(p.x) || 0) * sin + (Number(p.y) || 0) * cos;
      pads.push({
        x: px,
        y: py,
        diameterMm: padDia,
        drillMm: drillDia,
        layer: 'both',
        label: String((p as any).name || (p as any).id || ''),
      });
    }

    compBoxes.push({
      x: cx,
      y: cy,
      rotation: rotDeg,
      label: String(c.name || c.label || c.componentType || '').slice(0, 14),
      value: String(c.value || '').slice(0, 14),
      footprint: String(c.footprint || c.componentType || 'THT'),
      minX: lMinX,
      minY: lMinY,
      maxX: lMaxX,
      maxY: lMaxY,
      pin1: pins.length > 0 ? { x: Number(pins[0].x) || 0, y: Number(pins[0].y) || 0 } : undefined,
    });

    const partName = String(c.value || c.label || c.componentType || c.footprint || 'Part');
    const footprint = String(c.footprint || c.componentType || 'THT');
    const key = `${partName}::${footprint}`;
    const existing = bomMap.get(key);
    const ref = String(c.name || c.id || 'U?').slice(0, 12);
    if (existing) {
      existing.designators.push(ref);
      existing.quantity += 1;
    } else {
      bomMap.set(key, { designators: [ref], partName, footprint, quantity: 1 });
    }
  }

  for (const p of padsRaw) {
    const isVia = p.type === 'via';
    const rawDia = ((Number(p.radius) || 4) * 2) / PX_PER_MM;
    pads.push({
      x: Number(p.x) || 0,
      y: Number(p.y) || 0,
      diameterMm: isVia ? 1.0 : Number(Math.min(2.8, Math.max(1.2, rawDia)).toFixed(2)),
      drillMm: isVia ? 0.5 : 0.9,
      layer: 'both',
      label: '',
    });
  }

  const drillMap = new Map<string, { drillMm: string; padMm: number; count: number }>();
  for (const p of pads) {
    const key = p.drillMm.toFixed(2);
    const prev = drillMap.get(key);
    if (prev) {
      prev.count += 1;
      prev.padMm = Math.max(prev.padMm, p.diameterMm);
    } else {
      drillMap.set(key, { drillMm: key, padMm: p.diameterMm, count: 1 });
    }
  }
  const drillSchedule: DrillScheduleRow[] = Array.from(drillMap.values())
    .sort((a, b) => Number(a.drillMm) - Number(b.drillMm))
    .map((d, idx) => ({
      tool: `T${String(idx + 1).padStart(2, '0')}`,
      drillMm: d.drillMm,
      padMm: d.padMm.toFixed(2),
      count: d.count,
    }));

  let bounds: BoardBounds;
  if (board) {
    const bx = Number(board.x) || 0;
    const by = Number(board.y) || 0;
    const bw = Math.max(120, Number(board.width) || 400);
    const bh = Math.max(100, Number(board.height) || 300);
    bounds = {
      minX: bx,
      minY: by,
      width: bw,
      height: bh,
      outlinePoints: [
        { x: bx, y: by },
        { x: bx + bw, y: by },
        { x: bx + bw, y: by + bh },
        { x: bx, y: by + bh },
        { x: bx, y: by },
      ],
    };
  } else {
    const allX = [
      ...pads.map((p) => p.x),
      ...traces.flatMap((t) => t.points.map((pt) => pt.x)),
      ...compBoxes.flatMap((b) => [b.x + b.minX, b.x + b.maxX]),
    ];
    const allY = [
      ...pads.map((p) => p.y),
      ...traces.flatMap((t) => t.points.map((pt) => pt.y)),
      ...compBoxes.flatMap((b) => [b.y + b.minY, b.y + b.maxY]),
    ];
    const minX = (allX.length ? Math.min(...allX) : 0) - 32;
    const maxX = (allX.length ? Math.max(...allX) : 400) + 32;
    const minY = (allY.length ? Math.min(...allY) : 0) - 32;
    const maxY = (allY.length ? Math.max(...allY) : 300) + 32;
    const bw = Math.max(180, maxX - minX);
    const bh = Math.max(140, maxY - minY);
    bounds = {
      minX,
      minY,
      width: bw,
      height: bh,
      outlinePoints: [
        { x: minX, y: minY },
        { x: minX + bw, y: minY },
        { x: minX + bw, y: minY + bh },
        { x: minX, y: minY + bh },
        { x: minX, y: minY },
      ],
    };
  }

  return {
    bounds,
    comps,
    compBoxes,
    traces,
    pads,
    drillSchedule,
    bom: Array.from(bomMap.values()),
  };
}

function fmtGerberCoord(px: number, origin: number, invert = false): string {
  const mm = (px - origin) / PX_PER_MM;
  const val = invert ? -mm : mm;
  return String(Math.round(val * 10000)); // 4.4 format in mm (0.0001mm)
}

function buildGerberCopper(
  layer: 'top' | 'bottom',
  bounds: BoardBounds,
  traces: ExportTrace[],
  pads: ExportPad[],
  isMask = false
): string {
  const title = isMask
    ? layer === 'top'
      ? 'Top Solder Mask (GTS)'
      : 'Bottom Solder Mask (GBS)'
    : layer === 'top'
      ? 'Top Copper (GTL)'
      : 'Bottom Copper (GBL)';

  let g = `G04 AllvaTronics Pro — ${title}*\n`;
  g += `%FSLAX44Y44*%\n%MOMM*%\n%LPD*%\n`;

  const layerTraces = traces.filter((t) => t.layer === layer);
  const widths = Array.from(new Set(layerTraces.map((t) => t.widthMm.toFixed(2))));
  const widthMap = new Map<string, number>();
  let dCode = 10;
  for (const w of widths) {
    g += `%ADD${dCode}C,${w}*%\n`;
    widthMap.set(w, dCode++);
  }
  const padDiameters = Array.from(
    new Set(pads.map((p) => (p.diameterMm + (isMask ? 0.15 : 0)).toFixed(2)))
  );
  const padMap = new Map<string, number>();
  for (const d of padDiameters) {
    g += `%ADD${dCode}C,${d}*%\n`;
    padMap.set(d, dCode++);
  }

  g += `G01*\n`;

  if (!isMask) {
    for (const tr of layerTraces) {
      const code = widthMap.get(tr.widthMm.toFixed(2)) || 10;
      g += `D${code}*\n`;
      for (let i = 0; i < tr.points.length; i++) {
        const x = fmtGerberCoord(tr.points[i].x, bounds.minX);
        const y = fmtGerberCoord(tr.points[i].y, bounds.minY, true);
        g += `X${x}Y${y}${i === 0 ? 'D02' : 'D01'}*\n`;
      }
    }
  }

  for (const p of pads) {
    const key = (p.diameterMm + (isMask ? 0.15 : 0)).toFixed(2);
    const code = padMap.get(key) || 10;
    g += `D${code}*\n`;
    const x = fmtGerberCoord(p.x, bounds.minX);
    const y = fmtGerberCoord(p.y, bounds.minY, true);
    g += `X${x}Y${y}D03*\n`;
  }

  g += `M02*\n`;
  return g;
}

function buildGerberOutline(bounds: BoardBounds): string {
  let g = `G04 AllvaTronics Pro — Board Outline (GKO)*\n`;
  g += `%FSLAX44Y44*%\n%MOMM*%\n%LPD*%\n%ADD10C,0.20*%\nG01*\nD10*\n`;
  bounds.outlinePoints.forEach((pt, idx) => {
    const x = fmtGerberCoord(pt.x, bounds.minX);
    const y = fmtGerberCoord(pt.y, bounds.minY, true);
    g += `X${x}Y${y}${idx === 0 ? 'D02' : 'D01'}*\n`;
  });
  g += `M02*\n`;
  return g;
}

function buildGerberSilkscreen(bounds: BoardBounds, compBoxes: ExportComponentBox[]): string {
  let g = `G04 AllvaTronics Pro — Top Silkscreen (GTO)*\n`;
  g += `%FSLAX44Y44*%\n%MOMM*%\n%LPD*%\n%ADD10C,0.18*%\nG01*\nD10*\n`;
  for (const b of compBoxes) {
    const rad = (b.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rotPt = (lx: number, ly: number) => ({
      x: b.x + lx * cos - ly * sin,
      y: b.y + lx * sin + ly * cos,
    });
    const box = [
      rotPt(b.minX, b.minY),
      rotPt(b.maxX, b.minY),
      rotPt(b.maxX, b.maxY),
      rotPt(b.minX, b.maxY),
      rotPt(b.minX, b.minY),
    ];
    box.forEach((pt, idx) => {
      g += `X${fmtGerberCoord(pt.x, bounds.minX)}Y${fmtGerberCoord(pt.y, bounds.minY, true)}${idx === 0 ? 'D02' : 'D01'}*\n`;
    });
  }
  g += `M02*\n`;
  return g;
}

function buildExcellonDrill(bounds: BoardBounds, pads: ExportPad[]): string {
  const drills = Array.from(new Set(pads.map((p) => p.drillMm.toFixed(2)))).sort(
    (a, b) => Number(a) - Number(b)
  );
  const toolMap = new Map<string, number>();
  let d = `M48\n; AllvaTronics Pro Excellon Drill File\nMETRIC,TZ\n`;
  drills.forEach((size, idx) => {
    const tNum = idx + 1;
    toolMap.set(size, tNum);
    d += `T${String(tNum).padStart(2, '0')}C${size}\n`;
  });
  d += `%\nG90\nG05\n`;
  for (const size of drills) {
    const tNum = toolMap.get(size)!;
    d += `T${String(tNum).padStart(2, '0')}\n`;
    for (const p of pads) {
      if (p.drillMm.toFixed(2) !== size) continue;
      const x = ((p.x - bounds.minX) / PX_PER_MM).toFixed(3);
      const y = (-(p.y - bounds.minY) / PX_PER_MM).toFixed(3);
      d += `X${x}Y${y}\n`;
    }
  }
  d += `M30\n`;
  return d;
}

export function buildBomCsv(bom: BomRow[]): string {
  const header = 'Designators,Component,Footprint,Quantity\n';
  const rows = bom.map((r) => {
    const des = `"${r.designators.join(' ')}"`;
    const name = `"${r.partName.replace(/"/g, '""')}"`;
    const fp = `"${r.footprint.replace(/"/g, '""')}"`;
    return `${des},${name},${fp},${r.quantity}`;
  });
  return header + rows.join('\n');
}

export function buildPcbSvgString(
  pcbElements: any[],
  options: Pick<
    PcbExportOptions,
    'layer' | 'includeSilkscreen' | 'includeDrills' | 'includeOutline' | 'mirrorBottom'
  > & {
    projectName?: string;
    includeDimensions?: boolean;
    theme?: PcbExportTheme;
    showFrame?: boolean;
  }
): { svg: string; width: number; height: number } {
  const { bounds, compBoxes, traces, pads } = extractPcbGeometry(pcbElements);
  const theme: PcbExportTheme = options.theme || 'dark';
  const isLight = theme === 'light';
  const showDims = options.includeDimensions !== false;
  const showFrame = options.showFrame !== false;

  const palette = isLight
    ? {
        sheetBg: '#f8fafc',
        frameStroke: '#0f172a',
        headerBg: '#e2e8f0',
        titleText: '#0f172a',
        mutedText: '#475569',
        boardFill: '#f1f5f9',
        boardEdge: '#0f766e',
        gridDot: '#cbd5e1',
        topTrace: '#c2410c',
        bottomTrace: '#0369a1',
        padFill: '#d97706',
        padStroke: '#78350f',
        drillFill: '#ffffff',
        silkStroke: '#1e293b',
        silkText: '#0f172a',
        dimColor: '#0f172a',
        dimLine: '#334155',
        accent: '#059669',
      }
    : {
        sheetBg: '#090d14',
        frameStroke: '#334155',
        headerBg: '#0f172a',
        titleText: '#f8fafc',
        mutedText: '#94a3b8',
        boardFill: '#0b3824',
        boardEdge: '#10b981',
        gridDot: '#1b5a3d',
        topTrace: '#f59e0b',
        bottomTrace: '#38bdf8',
        padFill: '#eab308',
        padStroke: '#a16207',
        drillFill: '#090d14',
        silkStroke: '#f1f5f9',
        silkText: '#f8fafc',
        dimColor: '#34d399',
        dimLine: '#6ee7b7',
        accent: '#10b981',
      };

  const marginLeft = showDims ? 62 : 34;
  const marginRight = showDims ? 76 : 34;
  const marginTop = showFrame ? 58 : 34;
  const marginBottom = showDims ? (showFrame ? 96 : 62) : showFrame ? 68 : 34;

  const vbX = bounds.minX - marginLeft;
  const vbY = bounds.minY - marginTop;
  const vbW = bounds.width + marginLeft + marginRight;
  const vbH = bounds.height + marginTop + marginBottom;

  const widthMm = bounds.width / PX_PER_MM;
  const heightMm = bounds.height / PX_PER_MM;
  const layerLabel =
    options.layer === 'both'
      ? 'TOP + BOTTOM (F.Cu / B.Cu)'
      : options.layer === 'top'
        ? 'TOP (F.Cu)'
        : options.layer === 'bottom'
          ? `BOTTOM (B.Cu)${options.mirrorBottom ? ' · MIRRORED' : ''}`
          : '';

  const mirror = options.layer === 'bottom' && options.mirrorBottom;
  const transformAttr = mirror
    ? `transform="translate(${bounds.minX * 2 + bounds.width}, 0) scale(-1, 1)"`
    : '';

  const showTop = options.layer === 'top' || options.layer === 'both';
  const showBottom = options.layer === 'bottom' || options.layer === 'both';

  let inner = '';
  // Board substrate
  inner += `<rect x="${bounds.minX}" y="${bounds.minY}" width="${bounds.width}" height="${bounds.height}" rx="6" fill="${palette.boardFill}" />`;

  // Subtle 5mm internal reference grid lines
  if (showDims) {
    const stepPx = 5 * PX_PER_MM; // true 5 mm
    for (let gx = bounds.minX + stepPx; gx < bounds.minX + bounds.width - 6; gx += stepPx) {
      inner += `<line x1="${gx.toFixed(2)}" y1="${bounds.minY}" x2="${gx.toFixed(2)}" y2="${bounds.minY + bounds.height}" stroke="${palette.gridDot}" stroke-width="0.45" stroke-dasharray="2 4" opacity="0.55" />`;
    }
    for (let gy = bounds.minY + stepPx; gy < bounds.minY + bounds.height - 6; gy += stepPx) {
      inner += `<line x1="${bounds.minX}" y1="${gy.toFixed(2)}" x2="${bounds.minX + bounds.width}" y2="${gy.toFixed(2)}" stroke="${palette.gridDot}" stroke-width="0.45" stroke-dasharray="2 4" opacity="0.55" />`;
    }
  }

  if (options.includeOutline) {
    inner += `<rect x="${bounds.minX}" y="${bounds.minY}" width="${bounds.width}" height="${bounds.height}" rx="6" fill="none" stroke="${palette.boardEdge}" stroke-width="2" />`;
    // Origin crosshair marker (0,0 mm)
    inner += `<g stroke="${palette.boardEdge}" stroke-width="1" opacity="0.85">`;
    inner += `<line x1="${bounds.minX - 6}" y1="${bounds.minY}" x2="${bounds.minX + 6}" y2="${bounds.minY}" />`;
    inner += `<line x1="${bounds.minX}" y1="${bounds.minY - 6}" x2="${bounds.minX}" y2="${bounds.minY + 6}" />`;
    inner += `</g>`;
  }

  // Bottom copper traces
  if (showBottom) {
    for (const t of traces.filter((tr) => tr.layer === 'bottom')) {
      const d = t.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
      inner += `<path d="${d}" fill="none" stroke="${palette.bottomTrace}" stroke-opacity="0.92" stroke-width="${(t.widthMm * PX_PER_MM).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" />`;
    }
  }

  // Top copper traces
  if (showTop) {
    for (const t of traces.filter((tr) => tr.layer === 'top')) {
      const d = t.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
      inner += `<path d="${d}" fill="none" stroke="${palette.topTrace}" stroke-opacity="0.96" stroke-width="${(t.widthMm * PX_PER_MM).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" />`;
    }
  }

  // Pads & plated drills
  for (const p of pads) {
    const r = (p.diameterMm * PX_PER_MM) / 2;
    inner += `<circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="${r.toFixed(2)}" fill="${palette.padFill}" stroke="${palette.padStroke}" stroke-width="0.65" />`;
    if (options.includeDrills) {
      const dr = (p.drillMm * PX_PER_MM) / 2;
      inner += `<circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="${dr.toFixed(2)}" fill="${palette.drillFill}" />`;
    }
  }

  // Proportional component silkscreen footprints + Pin-1 marker
  if (options.includeSilkscreen) {
    for (const b of compBoxes) {
      const fw = Math.max(14, b.maxX - b.minX);
      const fh = Math.max(12, b.maxY - b.minY);
      inner += `<g transform="translate(${b.x.toFixed(2)},${b.y.toFixed(2)}) rotate(${b.rotation})">`;
      inner += `<rect x="${b.minX.toFixed(1)}" y="${b.minY.toFixed(1)}" width="${fw.toFixed(1)}" height="${fh.toFixed(1)}" rx="2" fill="none" stroke="${palette.silkStroke}" stroke-opacity="0.72" stroke-width="0.95" stroke-dasharray="3.5 2" />`;
      if (b.pin1) {
        inner += `<circle cx="${(b.pin1.x - 4.5).toFixed(1)}" cy="${(b.pin1.y - 4.5).toFixed(1)}" r="1.4" fill="${palette.silkStroke}" opacity="0.9" />`;
      }
      if (b.label) {
        inner += `<text x="0" y="${(b.minY - 3.5).toFixed(1)}" text-anchor="middle" fill="${palette.silkText}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="8.2" font-weight="700">${escapeXml(b.label)}</text>`;
      }
      inner += `</g>`;
    }
  }

  // Engineering CAD dimension lines & arrows
  let dimsSvg = '';
  if (showDims) {
    const dimY = bounds.minY + bounds.height + 24;
    const dimX = bounds.minX + bounds.width + 26;
    const arrow = 4.2;

    // Horizontal width dimension (bottom)
    dimsSvg += `<g stroke="${palette.dimLine}" stroke-width="1.05" fill="${palette.dimColor}">`;
    dimsSvg += `<line x1="${bounds.minX}" y1="${bounds.minY + bounds.height + 4}" x2="${bounds.minX}" y2="${dimY + 7}" opacity="0.65" />`;
    dimsSvg += `<line x1="${bounds.minX + bounds.width}" y1="${bounds.minY + bounds.height + 4}" x2="${bounds.minX + bounds.width}" y2="${dimY + 7}" opacity="0.65" />`;
    dimsSvg += `<line x1="${bounds.minX}" y1="${dimY}" x2="${bounds.minX + bounds.width}" y2="${dimY}" />`;
    dimsSvg += `<polygon points="${bounds.minX},${dimY} ${bounds.minX + arrow * 1.4},${dimY - arrow * 0.55} ${bounds.minX + arrow * 1.4},${dimY + arrow * 0.55}" />`;
    dimsSvg += `<polygon points="${bounds.minX + bounds.width},${dimY} ${bounds.minX + bounds.width - arrow * 1.4},${dimY - arrow * 0.55} ${bounds.minX + bounds.width - arrow * 1.4},${dimY + arrow * 0.55}" />`;
    dimsSvg += `</g>`;
    const wText = `${widthMm.toFixed(1)} mm`;
    dimsSvg += `<rect x="${bounds.minX + bounds.width / 2 - 28}" y="${dimY - 7.5}" width="56" height="14" rx="2" fill="${palette.sheetBg}" />`;
    dimsSvg += `<text x="${bounds.minX + bounds.width / 2}" y="${dimY + 2.8}" text-anchor="middle" fill="${palette.dimColor}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="9.5" font-weight="700">${wText}</text>`;

    // Vertical height dimension (right)
    dimsSvg += `<g stroke="${palette.dimLine}" stroke-width="1.05" fill="${palette.dimColor}">`;
    dimsSvg += `<line x1="${bounds.minX + bounds.width + 4}" y1="${bounds.minY}" x2="${dimX + 7}" y2="${bounds.minY}" opacity="0.65" />`;
    dimsSvg += `<line x1="${bounds.minX + bounds.width + 4}" y1="${bounds.minY + bounds.height}" x2="${dimX + 7}" y2="${bounds.minY + bounds.height}" opacity="0.65" />`;
    dimsSvg += `<line x1="${dimX}" y1="${bounds.minY}" x2="${dimX}" y2="${bounds.minY + bounds.height}" />`;
    dimsSvg += `<polygon points="${dimX},${bounds.minY} ${dimX - arrow * 0.55},${bounds.minY + arrow * 1.4} ${dimX + arrow * 0.55},${bounds.minY + arrow * 1.4}" />`;
    dimsSvg += `<polygon points="${dimX},${bounds.minY + bounds.height} ${dimX - arrow * 0.55},${bounds.minY + bounds.height - arrow * 1.4} ${dimX + arrow * 0.55},${bounds.minY + bounds.height - arrow * 1.4}" />`;
    dimsSvg += `</g>`;
    const hText = `${heightMm.toFixed(1)} mm`;
    const midY = bounds.minY + bounds.height / 2;
    dimsSvg += `<g transform="translate(${dimX}, ${midY}) rotate(90)">`;
    dimsSvg += `<rect x="-28" y="-7.5" width="56" height="14" rx="2" fill="${palette.sheetBg}" />`;
    dimsSvg += `<text x="0" y="2.8" text-anchor="middle" fill="${palette.dimColor}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="9.5" font-weight="700">${hText}</text>`;
    dimsSvg += `</g>`;

    // Left-edge 10mm ruler ticks (true real-world scale)
    const tickX = bounds.minX - 10;
    const total10mm = Math.floor(heightMm / 10);
    dimsSvg += `<line x1="${tickX}" y1="${bounds.minY}" x2="${tickX}" y2="${bounds.minY + bounds.height}" stroke="${palette.mutedText}" stroke-width="0.7" opacity="0.6" />`;
    for (let i = 0; i <= total10mm; i++) {
      const ty = bounds.minY + i * 10 * PX_PER_MM;
      dimsSvg += `<line x1="${tickX - 4}" y1="${ty.toFixed(2)}" x2="${tickX}" y2="${ty.toFixed(2)}" stroke="${palette.mutedText}" stroke-width="0.8" />`;
      dimsSvg += `<text x="${tickX - 7}" y="${(ty + 3).toFixed(2)}" text-anchor="end" fill="${palette.mutedText}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="7.5">${i * 10}</text>`;
    }

    // Origin label
    dimsSvg += `<text x="${bounds.minX}" y="${bounds.minY - 7}" fill="${palette.mutedText}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="7.5">0,0 mm</text>`;
  }

  // Professional CAD Outer Border, Header & Title Block
  let frameSvg = '';
  if (showFrame) {
    const fPad = 8;
    const fx = vbX + fPad;
    const fy = vbY + fPad;
    const fw = vbW - fPad * 2;
    const fh = vbH - fPad * 2;
    const headerH = 26;
    const footerY = fy + fh - 30;
    const projTitle = escapeXml(options.projectName || 'AllvaTronics_PCB');
    const dateStr = new Date().toLocaleDateString('pt-PT');

    frameSvg += `<rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" fill="none" stroke="${palette.frameStroke}" stroke-width="1.3" />`;
    // Header strip
    frameSvg += `<rect x="${fx}" y="${fy}" width="${fw}" height="${headerH}" fill="${palette.headerBg}" stroke="${palette.frameStroke}" stroke-width="0.9" />`;
    frameSvg += `<text x="${fx + 10}" y="${fy + 16.5}" fill="${palette.accent}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="10.5" font-weight="800">ALLVATRONICS PRO</text>`;
    frameSvg += `<text x="${fx + fw / 2}" y="${fy + 16.5}" text-anchor="middle" fill="${palette.titleText}" font-family="ui-sans-serif, system-ui, sans-serif" font-size="10.5" font-weight="700">${projTitle}</text>`;
    frameSvg += `<text x="${fx + fw - 10}" y="${fy + 16.5}" text-anchor="end" fill="${palette.mutedText}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="8.2">${escapeXml(layerLabel)}</text>`;

    // Footer legend & mini title block
    frameSvg += `<rect x="${fx}" y="${footerY}" width="${fw}" height="30" fill="${palette.headerBg}" stroke="${palette.frameStroke}" stroke-width="0.9" />`;
    // Layer swatches (left zone)
    let lx = fx + 10;
    const ly = footerY + 15;
    if (showTop) {
      frameSvg += `<line x1="${lx}" y1="${ly}" x2="${lx + 12}" y2="${ly}" stroke="${palette.topTrace}" stroke-width="2.8" stroke-linecap="round" />`;
      frameSvg += `<text x="${lx + 16}" y="${ly + 2.8}" fill="${palette.titleText}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="7.2">F.Cu</text>`;
      lx += 48;
    }
    if (showBottom) {
      frameSvg += `<line x1="${lx}" y1="${ly}" x2="${lx + 12}" y2="${ly}" stroke="${palette.bottomTrace}" stroke-width="2.8" stroke-linecap="round" />`;
      frameSvg += `<text x="${lx + 16}" y="${ly + 2.8}" fill="${palette.titleText}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="7.2">B.Cu</text>`;
      lx += 48;
    }
    frameSvg += `<circle cx="${lx + 4}" cy="${ly}" r="3.8" fill="${palette.padFill}" stroke="${palette.padStroke}" stroke-width="0.6" />`;
    frameSvg += `<circle cx="${lx + 4}" cy="${ly}" r="1.6" fill="${palette.drillFill}" />`;
    frameSvg += `<text x="${lx + 12}" y="${ly + 2.8}" fill="${palette.titleText}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="7.2">Pad/Drill</text>`;
    const legendEndX = lx + 56;

    // Right-aligned title block info (reserve ~195px max)
    const rightBlockLeft = fx + fw - 195;
    frameSvg += `<text x="${fx + fw - 10}" y="${footerY + 12.5}" text-anchor="end" fill="${palette.titleText}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="7.2" font-weight="700">${widthMm.toFixed(1)}×${heightMm.toFixed(1)} mm · ${compBoxes.length} cmp · ${pads.length} pads</text>`;
    frameSvg += `<text x="${fx + fw - 10}" y="${footerY + 23}" text-anchor="end" fill="${palette.mutedText}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="6.4">${dateStr} · Scale 1:1 (100 mil · ${PX_PER_MM.toFixed(2)} px/mm)</text>`;

    // True 10mm graphic scale bar centered strictly between legend and right text
    const barHalfPx = 5 * PX_PER_MM;
    const barTotalPx = 10 * PX_PER_MM;
    if (rightBlockLeft - legendEndX > barTotalPx + 24) {
      const sbX = legendEndX + (rightBlockLeft - legendEndX - barTotalPx) / 2;
      frameSvg += `<rect x="${sbX.toFixed(2)}" y="${footerY + 10}" width="${barHalfPx.toFixed(2)}" height="3.8" fill="${palette.titleText}" opacity="0.85" />`;
      frameSvg += `<rect x="${(sbX + barHalfPx).toFixed(2)}" y="${footerY + 10}" width="${barHalfPx.toFixed(2)}" height="3.8" fill="none" stroke="${palette.titleText}" stroke-width="0.8" />`;
      frameSvg += `<text x="${sbX.toFixed(2)}" y="${footerY + 22.5}" fill="${palette.mutedText}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="6.2">0</text>`;
      frameSvg += `<text x="${(sbX + barHalfPx).toFixed(2)}" y="${footerY + 22.5}" text-anchor="middle" fill="${palette.mutedText}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="6.2">5</text>`;
      frameSvg += `<text x="${(sbX + barTotalPx).toFixed(2)}" y="${footerY + 22.5}" text-anchor="end" fill="${palette.mutedText}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="6.2">10mm</text>`;
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${vbW}" height="${vbH}"><rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="${palette.sheetBg}" /><g ${transformAttr}>${inner}</g>${dimsSvg}${frameSvg}</svg>`;
  return { svg, width: vbW, height: vbH };
}

function svgToPngDataUrl(svg: string, width: number, height: number, scale: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const maxEdge = 4096;
      const ratio = Math.min(scale, maxEdge / Math.max(1, width), maxEdge / Math.max(1, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        return reject(new Error('Canvas unavailable'));
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to render PCB image'));
    };
    img.src = url;
  });
}

export async function exportPcbProject(
  pcbElements: any[],
  options: PcbExportOptions
): Promise<{ filename: string; summary: string }> {
  const baseName = sanitizeFilename(options.projectName);
  const { bounds, compBoxes, traces, pads, drillSchedule, bom } = extractPcbGeometry(pcbElements);
  const layerSuffix = options.layer === 'both' ? 'TOP_BOTTOM' : options.layer.toUpperCase();
  const widthMm = bounds.width / PX_PER_MM;
  const heightMm = bounds.height / PX_PER_MM;
  const areaCm2 = (widthMm * heightMm) / 100;
  const isLight = options.theme === 'light';

  if (options.format === 'bom_csv') {
    const csv = buildBomCsv(bom);
    const filename = `${baseName}_BOM.csv`;
    triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), filename);
    return { filename, summary: `${bom.length} row(s)` };
  }

  if (options.format === 'gerber_zip') {
    const zip = new JSZip();
    if (options.layer === 'top' || options.layer === 'both') {
      zip.file(`${baseName}_Top_Copper.GTL`, buildGerberCopper('top', bounds, traces, pads, false));
      zip.file(`${baseName}_Top_SolderMask.GTS`, buildGerberCopper('top', bounds, traces, pads, true));
    }
    if (options.layer === 'bottom' || options.layer === 'both') {
      zip.file(`${baseName}_Bottom_Copper.GBL`, buildGerberCopper('bottom', bounds, traces, pads, false));
      zip.file(`${baseName}_Bottom_SolderMask.GBS`, buildGerberCopper('bottom', bounds, traces, pads, true));
    }
    if (options.includeSilkscreen) {
      zip.file(`${baseName}_Top_Silkscreen.GTO`, buildGerberSilkscreen(bounds, compBoxes));
    }
    if (options.includeOutline) {
      zip.file(`${baseName}_Board_Outline.GKO`, buildGerberOutline(bounds));
    }
    if (options.includeDrills) {
      zip.file(`${baseName}_Drill.DRL`, buildExcellonDrill(bounds, pads));
    }
    zip.file(`${baseName}_BOM.csv`, buildBomCsv(bom));
    zip.file(
      'README.txt',
      [
        'AllvaTronics Pro — Professional Gerber Export Package',
        `Project: ${options.projectName}`,
        `Layer(s): ${layerSuffix}`,
        `Board Dimensions: ${widthMm.toFixed(1)} mm x ${heightMm.toFixed(1)} mm (${areaCm2.toFixed(2)} cm2)`,
        `Components: ${compBoxes.length} | Traces: ${traces.length} | Pads/Vias: ${pads.length}`,
        `Drill Schedule:`,
        ...drillSchedule.map((d) => `  - ${d.tool}: ${d.drillMm} mm (pad ${d.padMm} mm) x ${d.count}`),
        `Generated: ${new Date().toISOString()}`,
      ].join('\n')
    );

    const blob = await zip.generateAsync({ type: 'blob' });
    const filename = `${baseName}_Gerber_${layerSuffix}.zip`;
    triggerDownload(blob, filename);
    return { filename, summary: `${Object.keys(zip.files).length} files · ${widthMm.toFixed(1)}×${heightMm.toFixed(1)} mm` };
  }

  const { svg, width, height } = buildPcbSvgString(pcbElements, {
    ...options,
    includeDimensions: options.includeDimensions !== false,
    theme: options.theme || 'dark',
    showFrame: true,
  });

  if (options.format === 'svg') {
    const filename = `${baseName}_${layerSuffix}.svg`;
    triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), filename);
    return { filename, summary: `${widthMm.toFixed(1)}×${heightMm.toFixed(1)} mm` };
  }

  const pngDataUrl = await svgToPngDataUrl(svg, width, height, options.pngScale || 3);

  if (options.format === 'png') {
    const res = await fetch(pngDataUrl);
    const blob = await res.blob();
    const filename = `${baseName}_${layerSuffix}_${options.pngScale}x.png`;
    triggerDownload(blob, filename);
    return { filename, summary: `${options.pngScale}× HD · ${widthMm.toFixed(1)}×${heightMm.toFixed(1)} mm` };
  }

  // Professional A4 Engineering PDF Sheet via jsPDF
  const isLandscape = width >= height;
  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  const paintPageBg = () => {
    if (isLight) {
      doc.setFillColor(250, 252, 255);
      doc.rect(0, 0, pageW, pageH, 'F');
      doc.setDrawColor(30, 41, 59);
    } else {
      doc.setFillColor(10, 14, 21);
      doc.rect(0, 0, pageW, pageH, 'F');
      doc.setDrawColor(51, 65, 85);
    }
    doc.setLineWidth(0.45);
    doc.rect(6, 6, pageW - 12, pageH - 12);
  };

  paintPageBg();

  // Header strip
  if (isLight) {
    doc.setFillColor(226, 232, 240);
    doc.rect(6, 6, pageW - 12, 18, 'F');
    doc.setTextColor(5, 150, 105);
  } else {
    doc.setFillColor(15, 23, 42);
    doc.rect(6, 6, pageW - 12, 18, 'F');
    doc.setTextColor(16, 185, 129);
  }
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(`ALLVATRONICS PRO — ${options.projectName}`, 11, 14.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(isLight ? 51 : 180, isLight ? 65 : 194, isLight ? 85 : 210);
  doc.text(
    `Layer: ${layerSuffix}  ·  Board: ${widthMm.toFixed(1)} × ${heightMm.toFixed(1)} mm (${areaCm2.toFixed(2)} cm²)  ·  Traces: ${traces.length}  ·  Pads/Vias: ${pads.length}  ·  Components: ${compBoxes.length}`,
    11,
    20.5
  );

  // Reserve bottom technical tables band
  const tableBandH = 38;
  const availW = pageW - 22;
  const availH = pageH - 28 - tableBandH - 10;
  const ratio = Math.min(availW / width, availH / height);
  const drawW = width * ratio;
  const drawH = height * ratio;
  const offsetX = (pageW - drawW) / 2;
  const offsetY = 27 + (availH - drawH) / 2;
  doc.addImage(pngDataUrl, 'PNG', offsetX, offsetY, drawW, drawH);

  // Bottom Technical Tables (Drill Schedule + Fabrication Specs) strictly inside A4 margins
  const tblY = pageH - 8 - tableBandH;
  const boxGap = 4;
  const boxW = (pageW - 20 - boxGap) / 2;

  // Left Box: Drill Schedule Table
  doc.setFillColor(isLight ? 241 : 15, isLight ? 245 : 23, isLight ? 249 : 42);
  doc.setDrawColor(isLight ? 148 : 51, isLight ? 163 : 65, isLight ? 184 : 85);
  doc.rect(10, tblY, boxW, tableBandH - 4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.0);
  doc.setTextColor(isLight ? 15 : 52, isLight ? 23 : 211, isLight ? 42 : 153);
  doc.text('DRILL SCHEDULE / TABELA DE FURAÇÃO', 13, tblY + 5.5);

  const dColTool = 13;
  const dColHole = 13 + boxW * 0.22;
  const dColPad = 13 + boxW * 0.50;
  const dColQty = 13 + boxW * 0.78;
  doc.setFont('courier', 'bold');
  doc.setFontSize(6.9);
  doc.setTextColor(isLight ? 51 : 203, isLight ? 65 : 213, isLight ? 85 : 225);
  doc.text('TOOL', dColTool, tblY + 10.5);
  doc.text('HOLE Ø', dColHole, tblY + 10.5);
  doc.text('PAD Ø', dColPad, tblY + 10.5);
  doc.text('COUNT', dColQty, tblY + 10.5);

  doc.setFont('courier', 'normal');
  drillSchedule.slice(0, 5).forEach((d, i) => {
    const ry = tblY + 15 + i * 3.8;
    doc.text(d.tool, dColTool, ry);
    doc.text(`${d.drillMm} mm`, dColHole, ry);
    doc.text(`${d.padMm} mm`, dColPad, ry);
    doc.text(String(d.count), dColQty, ry);
  });
  if (drillSchedule.length === 0) {
    doc.text('No drill holes defined.', 13, tblY + 15);
  }

  // Right Box: Design Summary & Specs
  const rX = 10 + boxW + boxGap;
  doc.setFillColor(isLight ? 241 : 15, isLight ? 245 : 23, isLight ? 249 : 42);
  doc.rect(rX, tblY, boxW, tableBandH - 4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.0);
  doc.setTextColor(isLight ? 15 : 52, isLight ? 23 : 211, isLight ? 42 : 153);
  doc.text('FABRICATION SPECS / ESPECIFICAÇÕES', rX + 3, tblY + 5.5);
  const topCount = traces.filter((t) => t.layer === 'top').length;
  const botCount = traces.filter((t) => t.layer === 'bottom').length;
  const minW = traces.length ? Math.min(...traces.map((t) => t.widthMm)).toFixed(2) : '—';
  const maxW = traces.length ? Math.max(...traces.map((t) => t.widthMm)).toFixed(2) : '—';
  doc.setFont('courier', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(isLight ? 51 : 203, isLight ? 65 : 213, isLight ? 85 : 225);
  const specW = boxW - 6;
  const rec = computeRecommendedBoardSizeMm(pcbElements);
  doc.text(`Board Size : ${widthMm.toFixed(1)} × ${heightMm.toFixed(1)} mm (${areaCm2.toFixed(1)} cm²)`, rX + 3, tblY + 10.6, { maxWidth: specW });
  doc.text(`Rec. Size  : ${rec.widthMm.toFixed(1)} × ${rec.heightMm.toFixed(1)} mm (${rec.areaCm2.toFixed(1)} cm²)`, rX + 3, tblY + 14.5, { maxWidth: specW });
  doc.text(`Pitch/Scale: 100 mil (2.54 mm) · 1:1`, rX + 3, tblY + 18.4, { maxWidth: specW });
  doc.text(`Traces     : ${topCount} F.Cu / ${botCount} B.Cu (${minW}-${maxW} mm)`, rX + 3, tblY + 22.3, { maxWidth: specW });
  doc.text(`Silkscreen : ${options.includeSilkscreen ? 'Yes' : 'No'}  Drills: ${options.includeDrills ? 'Yes' : 'No'}`, rX + 3, tblY + 26.2, { maxWidth: specW });
  doc.text(`Mirror Bot : ${options.mirrorBottom ? 'Yes' : 'No'}  Date: ${new Date().toLocaleDateString('pt-PT')}`, rX + 3, tblY + 30.1, { maxWidth: specW });

  // Page 2: Clean Bill of Materials (BOM) Sheet with explicit column X positions inside A4 margins
  if (bom.length > 0) {
    doc.addPage();
    paintPageBg();
    if (isLight) {
      doc.setFillColor(226, 232, 240);
      doc.rect(6, 6, pageW - 12, 16, 'F');
      doc.setTextColor(5, 150, 105);
    } else {
      doc.setFillColor(15, 23, 42);
      doc.rect(6, 6, pageW - 12, 16, 'F');
      doc.setTextColor(16, 185, 129);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text(`BILL OF MATERIALS (BOM) — ${options.projectName}`, 11, 16, { maxWidth: pageW - 22 });

    const usableW = pageW - 24;
    const cNum = 12;
    const cQty = cNum + usableW * 0.06;
    const cDes = cNum + usableW * 0.14;
    const cVal = cNum + usableW * 0.42;
    const cFp = cNum + usableW * 0.72;

    const drawBomHeader = (y: number) => {
      doc.setFont('courier', 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(isLight ? 15 : 248, isLight ? 23 : 250, isLight ? 42 : 252);
      doc.text('#', cNum, y);
      doc.text('QTY', cQty, y);
      doc.text('DESIGNATORS', cDes, y);
      doc.text('COMPONENT / VALUE', cVal, y);
      doc.text('FOOTPRINT', cFp, y);
      doc.line(11, y + 2, pageW - 11, y + 2);
    };

    let yPos = 30;
    drawBomHeader(yPos);
    yPos += 7;

    doc.setFont('courier', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(isLight ? 51 : 203, isLight ? 65 : 213, isLight ? 85 : 225);
    bom.forEach((row, idx) => {
      if (yPos > pageH - 16) {
        doc.addPage();
        paintPageBg();
        yPos = 22;
        drawBomHeader(yPos);
        yPos += 7;
        doc.setFont('courier', 'normal');
        doc.setFontSize(7.2);
        doc.setTextColor(isLight ? 51 : 203, isLight ? 65 : 213, isLight ? 85 : 225);
      }
      doc.text(String(idx + 1), cNum, yPos);
      doc.text(String(row.quantity), cQty, yPos);
      doc.text(row.designators.join(',').slice(0, 26), cDes, yPos, { maxWidth: cVal - cDes - 2 });
      doc.text(row.partName.slice(0, 28), cVal, yPos, { maxWidth: cFp - cVal - 2 });
      doc.text(row.footprint.slice(0, 22), cFp, yPos, { maxWidth: pageW - 12 - cFp });
      yPos += 5.4;
    });
  }

  const filename = `${baseName}_${layerSuffix}.pdf`;
  doc.save(filename);
  return { filename, summary: `A4 PDF (${bom.length > 0 ? '2+ pp.' : '1 p.'}) · ${widthMm.toFixed(1)}×${heightMm.toFixed(1)} mm` };
}
