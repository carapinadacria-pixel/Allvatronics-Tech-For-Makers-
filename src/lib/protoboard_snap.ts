import { Point } from '../types';
import { pinMap } from './pinmap';

export function calculatePinOffsetsForProtoboard(
  comp: any,
  newX: number,
  newY: number,
  elements: any[]
): { pinOffsets: Record<number, Point>; onProtoboard: boolean; snappedBodyDelta?: Point } | null {
  if (comp.componentType === 'protoboard' || comp.componentType === 'digital_multimeter' || comp.type !== 'component') return null;

  // Find protoboards
  const pbs = elements.filter(e => e.componentType === 'protoboard');
  if (pbs.length === 0) return null;

  // Get base pins without offsets
  const basePins = pinMap[comp.componentType] || [{ x: 0, y: 0 }];
  if (basePins.length === 0) return { pinOffsets: {}, onProtoboard: false };

  const compRad = ((comp.rotation || 0) * Math.PI) / 180;
  const cosC = Math.cos(compRad);
  const sinC = Math.sin(compRad);

  // First check whether the first pin is near a protoboard hole so the whole body can shift cleanly onto the hole grid
  let bestFirstDelta: Point | null = null;
  let bestFirstDist = 20;
  const p0 = basePins[0];
  const p0gx = newX + p0.x * cosC - p0.y * sinC;
  const p0gy = newY + p0.x * sinC + p0.y * cosC;

  for (const pb of pbs) {
    const pbRad = ((pb.rotation || 0) * Math.PI) / 180;
    const cosP = Math.cos(pbRad);
    const sinP = Math.sin(pbRad);
    const holes = pinMap['protoboard'] || [];

    for (const h of holes) {
      const hx = pb.x + h.x * cosP - h.y * sinP;
      const hy = pb.y + h.x * sinP + h.y * cosP;
      const d = Math.hypot(p0gx - hx, p0gy - hy);
      if (d < bestFirstDist) {
        bestFirstDist = d;
        bestFirstDelta = { x: hx - p0gx, y: hy - p0gy };
      }
    }
  }

  const shiftedX = bestFirstDelta ? newX + bestFirstDelta.x : newX;
  const shiftedY = bestFirstDelta ? newY + bestFirstDelta.y : newY;

  const pinOffsets: Record<number, Point> = {};
  let snappedCount = 0;

  for (let i = 0; i < basePins.length; i++) {
    const p = basePins[i];
    const pGlobalX = shiftedX + p.x * cosC - p.y * sinC;
    const pGlobalY = shiftedY + p.x * sinC + p.y * cosC;

    let closestDist = 18;
    let snappedHole: Point | null = null;

    for (const pb of pbs) {
      const pbRad = ((pb.rotation || 0) * Math.PI) / 180;
      const cosP = Math.cos(pbRad);
      const sinP = Math.sin(pbRad);
      const holes = pinMap['protoboard'] || [];

      for (const h of holes) {
        const hGlobalX = pb.x + h.x * cosP - h.y * sinP;
        const hGlobalY = pb.y + h.x * sinP + h.y * cosP;

        const dist = Math.hypot(pGlobalX - hGlobalX, pGlobalY - hGlobalY);
        if (dist < closestDist) {
          closestDist = dist;
          snappedHole = { x: hGlobalX, y: hGlobalY };
        }
      }
    }

    if (snappedHole) {
      const dx = snappedHole.x - pGlobalX;
      const dy = snappedHole.y - pGlobalY;
      const localDx = Math.round((dx * Math.cos(-compRad) - dy * Math.sin(-compRad)) * 100) / 100;
      const localDy = Math.round((dx * Math.sin(-compRad) + dy * Math.cos(-compRad)) * 100) / 100;
      pinOffsets[i] = { x: localDx, y: localDy };
      snappedCount++;
    }
  }

  if (snappedCount > 0) {
    return {
      pinOffsets,
      onProtoboard: true,
      snappedBodyDelta: bestFirstDelta
        ? { x: Math.round(bestFirstDelta.x * 100) / 100, y: Math.round(bestFirstDelta.y * 100) / 100 }
        : { x: 0, y: 0 },
    };
  }

  return { pinOffsets: {}, onProtoboard: false };
}

export function isComponentOnProtoboard(comp: any, elements: any[]): boolean {
  if (!comp || comp.type !== 'component' || comp.componentType === 'protoboard') return false;
  if (comp.customProps?.onProtoboard === true) return true;

  const pbs = elements.filter((e) => e.type === 'component' && e.componentType === 'protoboard');
  if (pbs.length === 0) return false;

  const basePins = pinMap[comp.componentType] || [];
  if (basePins.length === 0) return false;
  const offsets = comp.customProps?.pinOffsets || {};
  const rad = ((comp.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  for (let i = 0; i < basePins.length; i++) {
    const p = basePins[i];
    const off = offsets[i];
    const lx = p.x + (off?.x || 0);
    const ly = p.y + (off?.y || 0);
    const gx = comp.x + lx * cos - ly * sin;
    const gy = comp.y + lx * sin + ly * cos;
    const snap = snapPointToProtoboardHole({ x: gx, y: gy }, pbs, 4.5);
    if (snap.onProtoboard) return true;
  }
  return false;
}

export function isPointNearProtoboard(pt: Point, elements: any[], margin = 12): boolean {
  if (!pt) return false;
  return elements.some((el) => {
    if (el.type !== 'component' || el.componentType !== 'protoboard') return false;
    const rad = -((el.rotation || 0) * Math.PI) / 180;
    const dx = pt.x - el.x;
    const dy = pt.y - el.y;
    const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
    return Math.abs(lx) <= 305 + margin && Math.abs(ly) <= 105 + margin;
  });
}

export function snapPointToProtoboardHole(
  pt: Point,
  elements: any[],
  maxDist = 14
): { point: Point; onProtoboard: boolean } {
  if (!pt) return { point: pt, onProtoboard: false };
  const pbs = elements.filter((e) => e.type === 'component' && e.componentType === 'protoboard');
  if (pbs.length === 0) return { point: pt, onProtoboard: false };

  const holes = pinMap['protoboard'] || [];
  let bestDist = maxDist;
  let bestHole: Point | null = null;

  for (const pb of pbs) {
    const rad = ((pb.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    // Quick bounding box reject
    const dx0 = pt.x - pb.x;
    const dy0 = pt.y - pb.y;
    const lx = dx0 * cos + dy0 * sin;
    const ly = -dx0 * sin + dy0 * cos;
    if (Math.abs(lx) > 315 + maxDist || Math.abs(ly) > 115 + maxDist) continue;

    for (const h of holes) {
      const hx = pb.x + h.x * cos - h.y * sin;
      const hy = pb.y + h.x * sin + h.y * cos;
      const d = Math.hypot(pt.x - hx, pt.y - hy);
      if (d < bestDist) {
        bestDist = d;
        bestHole = { x: Math.round(hx * 100) / 100, y: Math.round(hy * 100) / 100 };
      }
    }
  }

  return bestHole ? { point: bestHole, onProtoboard: true } : { point: pt, onProtoboard: false };
}
