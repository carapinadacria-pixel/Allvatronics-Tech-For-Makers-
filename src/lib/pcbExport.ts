import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import { getPcbComponentPins } from './pinmap';

export type PcbExportFormat = 'gerber_zip' | 'svg' | 'png' | 'pdf' | 'bom_csv';
export type PcbExportLayer = 'top' | 'bottom' | 'both';

export interface PcbExportOptions {
  projectName: string;
  format: PcbExportFormat;
  layer: PcbExportLayer;
  includeSilkscreen: boolean;
  includeDrills: boolean;
  includeOutline: boolean;
  mirrorBottom: boolean;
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

interface BomRow {
  designators: string[];
  partName: string;
  footprint: string;
  quantity: number;
}

// Convert canvas pixels (~10px per mm fallback) to mm
const PX_PER_MM = 10;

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

function extractPcbGeometry(pcbElements: any[]) {
  const board = pcbElements.find((e) => e.type === 'board');
  const comps = pcbElements.filter((e) => e.type === 'pcb_component');
  const tracesRaw = pcbElements.filter((e) => e.type === 'trace' && Array.isArray(e.points) && e.points.length >= 2);
  const padsRaw = pcbElements.filter((e) => e.type === 'pad' || e.type === 'via');

  const traces: ExportTrace[] = tracesRaw.map((t) => ({
    points: t.points.map((p: any) => ({ x: Number(p.x) || 0, y: Number(p.y) || 0 })),
    widthMm: Math.max(0.2, (Number(t.width) || 3) / PX_PER_MM),
    layer: normalizeTraceLayer(t),
  }));

  const pads: ExportPad[] = [];
  const bomMap = new Map<string, BomRow>();

  for (const c of comps) {
    const cx = Number(c.x) || 0;
    const cy = Number(c.y) || 0;
    const rad = ((Number(c.rotation) || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const pins = getPcbComponentPins(c) || [];

    for (const p of pins) {
      const px = cx + (Number(p.x) || 0) * cos - (Number(p.y) || 0) * sin;
      const py = cy + (Number(p.x) || 0) * sin + (Number(p.y) || 0) * cos;
      pads.push({
        x: px,
        y: py,
        diameterMm: 1.6,
        drillMm: 0.9,
        layer: 'both',
        label: String((p as any).name || (p as any).id || ''),
      });
    }

    const partName = String(c.label || c.componentType || c.footprint || 'Part');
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
    pads.push({
      x: Number(p.x) || 0,
      y: Number(p.y) || 0,
      diameterMm: isVia ? 1.0 : Math.max(0.8, (Number(p.radius) || 6) * 0.2),
      drillMm: isVia ? 0.5 : 0.8,
      layer: 'both',
      label: '',
    });
  }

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
    const allX = [...pads.map((p) => p.x), ...traces.flatMap((t) => t.points.map((pt) => pt.x))];
    const allY = [...pads.map((p) => p.y), ...traces.flatMap((t) => t.points.map((pt) => pt.y))];
    const minX = (allX.length ? Math.min(...allX) : 0) - 40;
    const maxX = (allX.length ? Math.max(...allX) : 400) + 40;
    const minY = (allY.length ? Math.min(...allY) : 0) - 40;
    const maxY = (allY.length ? Math.max(...allY) : 300) + 40;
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
    traces,
    pads,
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

function buildGerberSilkscreen(bounds: BoardBounds, comps: any[]): string {
  let g = `G04 AllvaTronics Pro — Top Silkscreen (GTO)*\n`;
  g += `%FSLAX44Y44*%\n%MOMM*%\n%LPD*%\n%ADD10C,0.18*%\nG01*\nD10*\n`;
  for (const c of comps) {
    const w = 40;
    const h = 24;
    const cx = Number(c.x) || 0;
    const cy = Number(c.y) || 0;
    const box = [
      { x: cx - w / 2, y: cy - h / 2 },
      { x: cx + w / 2, y: cy - h / 2 },
      { x: cx + w / 2, y: cy + h / 2 },
      { x: cx - w / 2, y: cy + h / 2 },
      { x: cx - w / 2, y: cy - h / 2 },
    ];
    box.forEach((pt, idx) => {
      g += `X${fmtGerberCoord(pt.x, bounds.minX)}Y${fmtGerberCoord(pt.y, bounds.minY, true)}${idx === 0 ? 'D02' : 'D01'}*\n`;
    });
  }
  g += `M02*\n`;
  return g;
}

function buildExcellonDrill(bounds: BoardBounds, pads: ExportPad[]): string {
  const drills = Array.from(new Set(pads.map((p) => p.drillMm.toFixed(2))));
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
  >
): { svg: string; width: number; height: number } {
  const { bounds, comps, traces, pads } = extractPcbGeometry(pcbElements);
  const padMargin = 32;
  const vbX = bounds.minX - padMargin;
  const vbY = bounds.minY - padMargin;
  const vbW = bounds.width + padMargin * 2;
  const vbH = bounds.height + padMargin * 2;

  const mirror = options.layer === 'bottom' && options.mirrorBottom;
  const transformAttr = mirror
    ? `transform="translate(${bounds.minX * 2 + bounds.width}, 0) scale(-1, 1)"`
    : '';

  const showTop = options.layer === 'top' || options.layer === 'both';
  const showBottom = options.layer === 'bottom' || options.layer === 'both';

  let inner = '';
  // Board substrate
  inner += `<rect x="${bounds.minX}" y="${bounds.minY}" width="${bounds.width}" height="${bounds.height}" rx="8" fill="#0d3b26" />`;

  if (options.includeOutline) {
    inner += `<rect x="${bounds.minX}" y="${bounds.minY}" width="${bounds.width}" height="${bounds.height}" rx="8" fill="none" stroke="#10b981" stroke-width="2" />`;
  }

  // Bottom copper traces
  if (showBottom) {
    for (const t of traces.filter((tr) => tr.layer === 'bottom')) {
      const d = t.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
      inner += `<path d="${d}" fill="none" stroke="#38bdf8" stroke-opacity="0.9" stroke-width="${(t.widthMm * PX_PER_MM).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" />`;
    }
  }

  // Top copper traces
  if (showTop) {
    for (const t of traces.filter((tr) => tr.layer === 'top')) {
      const d = t.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
      inner += `<path d="${d}" fill="none" stroke="#f59e0b" stroke-opacity="0.95" stroke-width="${(t.widthMm * PX_PER_MM).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" />`;
    }
  }

  // Pads
  for (const p of pads) {
    const r = (p.diameterMm * PX_PER_MM) / 2;
    inner += `<circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="${r.toFixed(2)}" fill="#eab308" stroke="#ca8a04" stroke-width="0.6" />`;
    if (options.includeDrills) {
      const dr = (p.drillMm * PX_PER_MM) / 2;
      inner += `<circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="${dr.toFixed(2)}" fill="#090a0f" />`;
    }
  }

  // Silkscreen
  if (options.includeSilkscreen) {
    for (const c of comps) {
      const label = String(c.name || c.label || c.componentType || '').replace(/[<>&]/g, '');
      inner += `<g transform="translate(${Number(c.x) || 0},${Number(c.y) || 0}) rotate(${Number(c.rotation) || 0})">`;
      inner += `<rect x="-18" y="-10" width="36" height="20" rx="2" fill="none" stroke="#f8fafc" stroke-opacity="0.7" stroke-width="0.9" stroke-dasharray="3 2" />`;
      inner += `<text x="0" y="-13" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="9" font-weight="600">${label}</text>`;
      inner += `</g>`;
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${vbW}" height="${vbH}"><rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="#0a0d12" /><g ${transformAttr}>${inner}</g></svg>`;
  return { svg, width: vbW, height: vbH };
}

function svgToPngDataUrl(svg: string, width: number, height: number, scale: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(4096, Math.round(width * scale));
      canvas.height = Math.min(4096, Math.round(height * scale));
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
  const { bounds, comps, traces, pads, bom } = extractPcbGeometry(pcbElements);
  const layerSuffix = options.layer === 'both' ? 'TOP_BOTTOM' : options.layer.toUpperCase();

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
      zip.file(`${baseName}_Top_Silkscreen.GTO`, buildGerberSilkscreen(bounds, comps));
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
      `AllvaTronics Pro Gerber Export\nProject: ${options.projectName}\nLayer: ${layerSuffix}\nDimensions: ${(bounds.width / PX_PER_MM).toFixed(1)}mm x ${(bounds.height / PX_PER_MM).toFixed(1)}mm\nGenerated: ${new Date().toISOString()}\n`
    );

    const blob = await zip.generateAsync({ type: 'blob' });
    const filename = `${baseName}_Gerber_${layerSuffix}.zip`;
    triggerDownload(blob, filename);
    return { filename, summary: `${Object.keys(zip.files).length} files` };
  }

  const { svg, width, height } = buildPcbSvgString(pcbElements, options);

  if (options.format === 'svg') {
    const filename = `${baseName}_${layerSuffix}.svg`;
    triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), filename);
    return { filename, summary: `${Math.round(width)}×${Math.round(height)} px` };
  }

  const pngDataUrl = await svgToPngDataUrl(svg, width, height, options.pngScale || 3);

  if (options.format === 'png') {
    const res = await fetch(pngDataUrl);
    const blob = await res.blob();
    const filename = `${baseName}_${layerSuffix}_${options.pngScale}x.png`;
    triggerDownload(blob, filename);
    return { filename, summary: `${options.pngScale}× HD PNG` };
  }

  // PDF export via jsPDF
  const isLandscape = width >= height;
  const doc = new jsPDF({ orientation: isLandscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  doc.setFillColor(12, 16, 22);
  doc.rect(0, 0, pageW, pageH, 'F');

  doc.setTextColor(16, 185, 129);
  doc.setFontSize(14);
  doc.text(`AllvaTronics Pro — ${options.projectName}`, 12, 14);
  doc.setTextColor(180, 190, 205);
  doc.setFontSize(9);
  doc.text(
    `Layer: ${layerSuffix}  ·  Board: ${(bounds.width / PX_PER_MM).toFixed(1)} × ${(bounds.height / PX_PER_MM).toFixed(1)} mm  ·  Traces: ${traces.length}  ·  Pads: ${pads.length}`,
    12,
    20
  );

  const availW = pageW - 24;
  const availH = pageH - 42;
  const ratio = Math.min(availW / width, availH / height);
  const drawW = width * ratio;
  const drawH = height * ratio;
  const offsetX = (pageW - drawW) / 2;
  const offsetY = 26 + (availH - drawH) / 2;
  doc.addImage(pngDataUrl, 'PNG', offsetX, offsetY, drawW, drawH);

  doc.setFontSize(8);
  doc.setTextColor(120, 130, 145);
  doc.text(
    `Generated ${new Date().toLocaleString()} · Top Copper: Amber · Bottom Copper: Cyan · Mirror Bottom: ${options.mirrorBottom ? 'Yes' : 'No'}`,
    12,
    pageH - 8
  );

  const filename = `${baseName}_${layerSuffix}.pdf`;
  doc.save(filename);
  return { filename, summary: 'A4 PDF' };
}
