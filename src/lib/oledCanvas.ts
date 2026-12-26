export type OledCommand =
  | {
      kind?: 'text';
      text: string;
      x: number;
      y: number;
      size?: number;
      color?: number;
    }
  | {
      kind: 'pixel';
      x: number;
      y: number;
      color?: number;
    }
  | {
      kind: 'line';
      x0: number;
      y0: number;
      x1: number;
      y1: number;
      color?: number;
    }
  | {
      kind: 'rect' | 'fillRect';
      x: number;
      y: number;
      w: number;
      h: number;
      color?: number;
    }
  | {
      kind: 'roundRect' | 'fillRoundRect';
      x: number;
      y: number;
      w: number;
      h: number;
      r: number;
      color?: number;
    }
  | {
      kind: 'circle' | 'fillCircle';
      x: number;
      y: number;
      r: number;
      color?: number;
    }
  | {
      kind: 'triangle' | 'fillTriangle';
      x0: number;
      y0: number;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color?: number;
    };

export const OLED_WIDTH = 128;
export const OLED_HEIGHT = 64;

const OLED_BG = '#030812';
const OLED_YELLOW = '#facc15';
const OLED_CYAN = '#38bdf8';

function resolveColor(colorVal: number | undefined, inverted: boolean, yHint: number): string {
  const isLit = colorVal === undefined ? true : colorVal !== 0;
  const fg = yHint < 16 ? OLED_YELLOW : OLED_CYAN;
  if (inverted) {
    return isLit ? OLED_BG : fg;
  }
  return isLit ? fg : OLED_BG;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius);
  } else {
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }
}

export function renderOledBufferToCanvas(
  ctx: CanvasRenderingContext2D,
  buffer: OledCommand[] | undefined,
  inverted: boolean = false,
  isActive: boolean = true,
  placeholderText: string = 'OLED I2C'
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sx = w / OLED_WIDTH;
  const sy = h / OLED_HEIGHT;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Base background
  ctx.fillStyle = OLED_BG;
  ctx.fillRect(0, 0, w, h);

  if (!isActive) {
    // Subtle powered-off dark glass sheen
    ctx.fillStyle = '#060c16';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = Math.max(1, sx);
    ctx.strokeRect(sx * 0.5, sy * 0.5, w - sx, h - sy);
    ctx.restore();
    return;
  }

  // Dual-zone SSD1306 inverted background support (top 16px yellow zone, bottom 48px cyan zone)
  if (inverted) {
    ctx.fillStyle = OLED_YELLOW;
    ctx.fillRect(0, 0, w, 16 * sy);
    ctx.fillStyle = OLED_CYAN;
    ctx.fillRect(0, 16 * sy, w, (OLED_HEIGHT - 16) * sy);
  }

  const cmds = Array.isArray(buffer) ? buffer : [];

  if (cmds.length === 0) {
    // Clean dark active OLED surface when no MCU draw commands have been pushed yet
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = Math.max(1, sx * 0.6);
    ctx.strokeRect(sx * 0.5, sy * 0.5, w - sx, h - sy);
    if (placeholderText) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.font = `bold ${Math.round(11 * sy)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(placeholderText, (OLED_WIDTH / 2) * sx, (OLED_HEIGHT / 2) * sy);
    }
    ctx.restore();
    return;
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  for (let i = 0; i < cmds.length; i++) {
    const cmd = cmds[i];
    if (!cmd) continue;
    const kind = cmd.kind || 'text';

    if (kind === 'text') {
      const t = cmd as { text: string; x: number; y: number; size?: number; color?: number };
      const size = Math.max(1, Number(t.size) || 1);
      const tx = Number(t.x) || 0;
      const ty = Number(t.y) || 0;
      const text = String(t.text ?? '');
      // Handle dual-zone rendering cleanly if text straddles y=16
      ctx.fillStyle = resolveColor(t.color, inverted, ty + 2);
      ctx.font = `bold ${Math.round(8 * size * sy)}px monospace`;
      ctx.fillText(text, Math.round(tx * sx), Math.round(ty * sy));
    } else if (kind === 'pixel') {
      const p = cmd as { x: number; y: number; color?: number };
      ctx.fillStyle = resolveColor(p.color, inverted, p.y);
      ctx.fillRect(Math.round(p.x * sx), Math.round(p.y * sy), Math.max(1, sx), Math.max(1, sy));
    } else if (kind === 'line') {
      const l = cmd as { x0: number; y0: number; x1: number; y1: number; color?: number };
      ctx.strokeStyle = resolveColor(l.color, inverted, (l.y0 + l.y1) / 2);
      ctx.lineWidth = Math.max(1, sx);
      ctx.beginPath();
      ctx.moveTo(l.x0 * sx, l.y0 * sy);
      ctx.lineTo(l.x1 * sx, l.y1 * sy);
      ctx.stroke();
    } else if (kind === 'rect') {
      const r = cmd as { x: number; y: number; w: number; h: number; color?: number };
      ctx.strokeStyle = resolveColor(r.color, inverted, r.y);
      ctx.lineWidth = Math.max(1, sx);
      ctx.strokeRect(r.x * sx, r.y * sy, r.w * sx, r.h * sy);
    } else if (kind === 'fillRect') {
      const r = cmd as { x: number; y: number; w: number; h: number; color?: number };
      ctx.fillStyle = resolveColor(r.color, inverted, r.y + r.h / 2);
      ctx.fillRect(r.x * sx, r.y * sy, r.w * sx, r.h * sy);
    } else if (kind === 'roundRect') {
      const r = cmd as { x: number; y: number; w: number; h: number; r: number; color?: number };
      ctx.strokeStyle = resolveColor(r.color, inverted, r.y);
      ctx.lineWidth = Math.max(1, sx);
      drawRoundedRectPath(ctx, r.x * sx, r.y * sy, r.w * sx, r.h * sy, (r.r || 2) * sx);
      ctx.stroke();
    } else if (kind === 'fillRoundRect') {
      const r = cmd as { x: number; y: number; w: number; h: number; r: number; color?: number };
      ctx.fillStyle = resolveColor(r.color, inverted, r.y + r.h / 2);
      drawRoundedRectPath(ctx, r.x * sx, r.y * sy, r.w * sx, r.h * sy, (r.r || 2) * sx);
      ctx.fill();
    } else if (kind === 'circle') {
      const c = cmd as { x: number; y: number; r: number; color?: number };
      ctx.strokeStyle = resolveColor(c.color, inverted, c.y);
      ctx.lineWidth = Math.max(1, sx);
      ctx.beginPath();
      ctx.arc(c.x * sx, c.y * sy, Math.max(0.5, c.r * sx), 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'fillCircle') {
      const c = cmd as { x: number; y: number; r: number; color?: number };
      ctx.fillStyle = resolveColor(c.color, inverted, c.y);
      ctx.beginPath();
      ctx.arc(c.x * sx, c.y * sy, Math.max(0.5, c.r * sx), 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'triangle' || kind === 'fillTriangle') {
      const tr = cmd as { x0: number; y0: number; x1: number; y1: number; x2: number; y2: number; color?: number };
      const col = resolveColor(tr.color, inverted, (tr.y0 + tr.y1 + tr.y2) / 3);
      ctx.beginPath();
      ctx.moveTo(tr.x0 * sx, tr.y0 * sy);
      ctx.lineTo(tr.x1 * sx, tr.y1 * sy);
      ctx.lineTo(tr.x2 * sx, tr.y2 * sy);
      ctx.closePath();
      if (kind === 'fillTriangle') {
        ctx.fillStyle = col;
        ctx.fill();
      } else {
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(1, sx);
        ctx.stroke();
      }
    }
  }

  // Subtle OLED pixel scanline texture
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let py = 0; py < h; py += Math.max(2, sy * 2)) {
    ctx.fillRect(0, py, w, Math.max(0.5, sy * 0.45));
  }

  ctx.restore();
}
