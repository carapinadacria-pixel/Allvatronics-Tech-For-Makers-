import { GoogleGenAI } from "@google/genai";

// ============================================================================
// Self-contained 3D JSON Extraction, Repair & Normalization Helpers
// (Kept inline inside /api/ai-chat.ts so Vercel ESM serverless never fails
// with ERR_MODULE_NOT_FOUND trying to import relative files outside /api/.)
// ============================================================================

const VALID_SHAPE_TYPES = new Set([
  "box",
  "rounded_box",
  "subd_box",
  "cylinder",
  "sphere",
  "torus",
  "cone",
  "plane",
  "pyramid",
  "prism",
  "capsule",
  "ring",
  "curved_line",
  "curved_hook",
  "bent_tube",
  "curved_panel",
  "curved_glass",
  "curved_bumper",
  "fender_arch",
  "elbow_90",
  "elbow_45",
  "u_bend",
  "s_bend",
  "wedge",
  "hemisphere",
  "dodecahedron",
  "icosahedron",
  "octahedron",
  "tetrahedron",
  "torusKnot",
  "lathe",
  "tube_curve",
  "custom",
]);

const SHAPE_ALIASES: Record<string, string> = {
  cube: "box",
  rect: "box",
  rectangular: "box",
  roundedbox: "rounded_box",
  "rounded-box": "rounded_box",
  bevel_box: "rounded_box",
  chamfer_box: "rounded_box",
  subd: "subd_box",
  subdivision: "subd_box",
  subdbox: "subd_box",
  "subd-box": "subd_box",
  smooth_box: "subd_box",
  organic_box: "subd_box",
  ergonomic_box: "subd_box",
  extrude_smooth: "subd_box",
  sculpted_box: "subd_box",
  revolve: "lathe",
  turned: "lathe",
  lathe_profile: "lathe",
  tube: "tube_curve",
  curved_tube: "tube_curve",
  spline: "tube_curve",
  pipe: "tube_curve",
  dome: "hemisphere",
  half_sphere: "hemisphere",
  arch: "fender_arch",
  wheel_arch: "fender_arch",
  hook: "curved_hook",
  ear_hook: "curved_hook",
  shell: "curved_panel",
  panel: "curved_panel",
  roof: "curved_panel",
  curved_roof: "curved_panel",
  aerodynamic_roof: "curved_panel",
  hood: "curved_panel",
  curved_hood: "curved_panel",
  door_panel: "curved_panel",
  windshield: "curved_glass",
  curved_windshield: "curved_glass",
  canopy: "curved_glass",
  panoramic_glass: "curved_glass",
  visor: "curved_glass",
  rear_glass: "curved_glass",
  "curved-glass": "curved_glass",
  bumper: "curved_bumper",
  front_bumper: "curved_bumper",
  rear_bumper: "curved_bumper",
  sport_bumper: "curved_bumper",
  diffuser_bumper: "curved_bumper",
  "curved-bumper": "curved_bumper",
  ramp: "wedge",
  triangle_prism: "wedge",
  torus_knot: "torusKnot",
};

function normalizeShapeType(raw: any): string {
  if (typeof raw !== "string" || !raw.trim()) return "box";
  const key = raw.trim();
  if (VALID_SHAPE_TYPES.has(key)) return key;
  const lower = key.toLowerCase();
  if (VALID_SHAPE_TYPES.has(lower)) return lower;
  if (SHAPE_ALIASES[lower]) return SHAPE_ALIASES[lower];
  return "box";
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function toVec3(val: any, fallback: [number, number, number]): [number, number, number] {
  if (!Array.isArray(val) || val.length < 3) return fallback;
  const x = Number(val[0]);
  const y = Number(val[1]);
  const z = Number(val[2]);
  return [
    Number.isFinite(x) ? x : fallback[0],
    Number.isFinite(y) ? y : fallback[1],
    Number.isFinite(z) ? z : fallback[2],
  ];
}

function toSafeHex(val: any, fallback = "#cbd5e1"): string {
  if (typeof val !== "string") return fallback;
  const trimmed = val.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed) || /^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed}`;
  return fallback;
}

function normalizeLathePoints(raw: any): Array<[number, number]> | undefined {
  if (!Array.isArray(raw)) return undefined;
  const pts: Array<[number, number]> = [];
  for (const pt of raw) {
    if (Array.isArray(pt) && pt.length >= 2) {
      const r = Number(pt[0]);
      const y = Number(pt[1]);
      if (Number.isFinite(r) && Number.isFinite(y)) {
        pts.push([Math.max(0, r), y]);
      }
    } else if (pt && typeof pt === "object") {
      const r = Number(pt.r ?? pt.x ?? pt.radius);
      const y = Number(pt.y ?? pt.h ?? pt.height);
      if (Number.isFinite(r) && Number.isFinite(y)) {
        pts.push([Math.max(0, r), y]);
      }
    }
  }
  return pts.length >= 2 ? pts : undefined;
}

function normalizeCurvePoints(raw: any): Array<[number, number, number]> | undefined {
  if (!Array.isArray(raw)) return undefined;
  const pts: Array<[number, number, number]> = [];
  for (const pt of raw) {
    if (Array.isArray(pt) && pt.length >= 3) {
      const x = Number(pt[0]);
      const y = Number(pt[1]);
      const z = Number(pt[2]);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        pts.push([x, y, z]);
      }
    } else if (pt && typeof pt === "object") {
      const x = Number(pt.x);
      const y = Number(pt.y);
      const z = Number(pt.z);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        pts.push([x, y, z]);
      }
    }
  }
  return pts.length >= 2 ? pts : undefined;
}

function normalizeSubShape(sub: any): any | null {
  if (!sub || typeof sub !== "object") return null;
  let type = normalizeShapeType(sub.type || sub.shapeType);
  const lathePoints = normalizeLathePoints(sub.lathePoints || sub.profile);
  const curvePoints = normalizeCurvePoints(sub.curvePoints || sub.points);
  if (type === "lathe" && !lathePoints) type = "cylinder";
  if (type === "tube_curve" && !curvePoints) type = "capsule";

  const out: any = {
    type,
    position: toVec3(sub.position, [0, 0, 0]),
    rotation: toVec3(sub.rotation, [0, 0, 0]),
    color: toSafeHex(sub.color || sub.hexColor, "#cbd5e1"),
  };
  if (Array.isArray(sub.args) && sub.args.length > 0) {
    out.args = sub.args.map((n: any) => (Number.isFinite(Number(n)) ? Number(n) : 1));
  }
  if (lathePoints) out.lathePoints = lathePoints;
  if (curvePoints) out.curvePoints = curvePoints;
  if (Number.isFinite(Number(sub.tubeRadius))) out.tubeRadius = Math.max(0.04, Number(sub.tubeRadius));
  if (Number.isFinite(Number(sub.bevelRadius))) out.bevelRadius = Math.max(0.02, Number(sub.bevelRadius));
  if (Number.isFinite(Number(sub.archHeight))) out.archHeight = clamp(Number(sub.archHeight), -5, 5);
  if (Number.isFinite(Number(sub.wrapDepth))) out.wrapDepth = clamp(Number(sub.wrapDepth), 0, 1.5);
  if (Number.isFinite(Number(sub.taperTop))) out.taperTop = clamp(Number(sub.taperTop), 0.35, 1.15);
  if (Number.isFinite(Number(sub.subdivisions))) out.subdivisions = clamp(Math.round(Number(sub.subdivisions)), 1, 3);
  if (Number.isFinite(Number(sub.wrapAngle))) out.wrapAngle = clamp(Number(sub.wrapAngle), 0.1, Math.PI);
  if (out.type === "box" && !sub.keepSharp && Array.isArray(out.args)) {
    const minArg = Math.min(Math.abs(out.args[0] ?? 1), Math.abs(out.args[1] ?? 1), Math.abs(out.args[2] ?? 1));
    if (minArg >= 0.35) {
      out.type = "subd_box";
      out.bevelRadius = out.bevelRadius ?? Math.max(0.05, minArg * 0.18);
      out.subdivisions = out.subdivisions ?? 2;
    }
  }
  if (sub.closed !== undefined) out.closed = Boolean(sub.closed);
  if (sub.metalness !== undefined) out.metalness = clamp(Number(sub.metalness) || 0, 0, 1);
  if (sub.roughness !== undefined) out.roughness = clamp(Number(sub.roughness) || 0.4, 0.04, 1);
  if (sub.clearcoat !== undefined) out.clearcoat = clamp(Number(sub.clearcoat) || 0, 0, 1);
  if (sub.clearcoatRoughness !== undefined) out.clearcoatRoughness = clamp(Number(sub.clearcoatRoughness) || 0.15, 0.04, 1);
  if (sub.ior !== undefined) out.ior = clamp(Number(sub.ior) || 1.45, 1.0, 2.33);
  if (sub.reflectivity !== undefined) out.reflectivity = clamp(Number(sub.reflectivity) || 0.6, 0, 1);
  if (sub.envMapIntensity !== undefined) out.envMapIntensity = clamp(Number(sub.envMapIntensity) || 1.2, 0.2, 3);
  if (sub.sheen !== undefined) out.sheen = clamp(Number(sub.sheen) || 0, 0, 1);
  if (sub.opacity !== undefined) {
    out.opacity = clamp(Number(sub.opacity) || 1, 0.08, 1);
    if (out.opacity < 1) out.transparent = true;
  }
  if (sub.transparent !== undefined) out.transparent = Boolean(sub.transparent);
  if (sub.emissive) {
    out.emissive = toSafeHex(sub.emissive, "#000000");
    out.emissiveIntensity = clamp(Number(sub.emissiveIntensity ?? 1.5), 0, 6);
  }
  return out;
}

function computeRotatedHalfY(hx: number, hy: number, hz: number, rot: [number, number, number]): number {
  const [rx, ry, rz] = rot;
  if (Math.abs(rx) < 1e-4 && Math.abs(ry) < 1e-4 && Math.abs(rz) < 1e-4) return hy;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  let maxAbsY = 0;
  for (const ix of [-1, 1]) {
    for (const iy of [-1, 1]) {
      for (const iz of [-1, 1]) {
        const px = ix * hx;
        const py = iy * hy;
        const pz = iz * hz;
        const x1 = px * cz - py * sz;
        const y1 = px * sz + py * cz;
        const y2 = y1;
        const z2 = -x1 * sy + pz * cy;
        const y3 = y2 * cx - z2 * sx;
        if (Math.abs(y3) > maxAbsY) maxAbsY = Math.abs(y3);
      }
    }
  }
  return maxAbsY;
}

function normalizeBuild3DParts(rawParts: any[], shouldGround = true): any[] {
  if (!Array.isArray(rawParts)) return [];

  const normalized = rawParts
    .filter((p) => p && typeof p === "object")
    .map((p: any, idx: number) => {
      let shapeType = normalizeShapeType(p.shapeType || p.type);
      const lathePoints = normalizeLathePoints(p.lathePoints || p.profile);
      const curvePoints = normalizeCurvePoints(p.curvePoints || p.points);
      const subShapes = Array.isArray(p.subShapes)
        ? p.subShapes.map(normalizeSubShape).filter(Boolean)
        : undefined;

      if (shapeType === "custom" && (!subShapes || subShapes.length === 0)) shapeType = "box";
      if (shapeType === "lathe" && !lathePoints) shapeType = "cylinder";
      if (shapeType === "tube_curve" && !curvePoints) shapeType = "capsule";

      const pos = toVec3(p.position || p.transform?.position, [0, 0, 0]);
      const rot = toVec3(p.rotation || p.transform?.rotation, [0, 0, 0]);
      const rawScale = toVec3(p.scale || p.transform?.scale, [2, 2, 2]);
      const scale: [number, number, number] = [
        Math.max(0.06, Math.abs(rawScale[0]) || 1),
        Math.max(0.06, Math.abs(rawScale[1]) || 1),
        Math.max(0.06, Math.abs(rawScale[2]) || 1),
      ];

      let finalScale = scale;
      const tubeRadius = Number.isFinite(Number(p.tubeRadius))
        ? Math.max(0.05, Number(p.tubeRadius))
        : Math.max(0.08, Math.min(scale[0], scale[1]) * 0.45);

      if (shapeType === "tube_curve" && curvePoints && (!p.scale || (rawScale[0] === 2 && rawScale[1] === 2))) {
        let minX = Infinity, minY = Infinity, minZ = Infinity;
        let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
        curvePoints.forEach(([cx, cy, cz]) => {
          minX = Math.min(minX, cx); maxX = Math.max(maxX, cx);
          minY = Math.min(minY, cy); maxY = Math.max(maxY, cy);
          minZ = Math.min(minZ, cz); maxZ = Math.max(maxZ, cz);
        });
        finalScale = [
          Math.max(tubeRadius * 2, maxX - minX + tubeRadius * 2),
          Math.max(tubeRadius * 2, maxY - minY + tubeRadius * 2),
          Math.max(tubeRadius * 2, maxZ - minZ + tubeRadius * 2),
        ];
      }

      const pNameLowerForMat = String(p.name || "").toLowerCase();
      const isTireRubber = /\b(pneu|tire|tyre|borracha|rubber|grip|sole|sola|almofada|pad_nasal|gasket|vedação)\b/.test(pNameLowerForMat);
      const isGlassPart = shapeType === "curved_glass" || /\b(vidro|glass|lente|lens|para-brisa|parabrisa|windshield|canopy|visor|janela|window)\b/.test(pNameLowerForMat);
      const isAlloyMetal = /\b(aro|rim|jante|cromo|chrome|aço|steel|alum[íi]nio|aluminum|dobradi[çc]a|hinge|parafuso|bolt|screw|eixo|shaft|escapamento|exhaust|disco|brake)\b/.test(pNameLowerForMat);
      const isPaintedBody = /\b(carroceria|body|chassi_sup|cap[ôo]|hood|teto|roof|porta|door|para-choque|parachoque|bumper|aerof[óo]lio|spoiler|paralama|fender|carenagem|fairing|saia|skirt|casco|shell|carca[çc]a)\b/.test(pNameLowerForMat);
      const isLightEmissive = /\b(farol|headlight|lanterna|taillight|led|luz|light|drl|pisca|beacon)\b/.test(pNameLowerForMat);

      const metalness = clamp(
        Number.isFinite(Number(p.metalness))
          ? Number(p.metalness)
          : isGlassPart
            ? 0.08
            : isTireRubber
              ? 0.04
              : isAlloyMetal
                ? 0.9
                : isPaintedBody
                  ? 0.42
                  : 0.45,
        0,
        1
      );
      const roughness = clamp(
        Number.isFinite(Number(p.roughness))
          ? Number(p.roughness)
          : isGlassPart
            ? 0.04
            : isTireRubber
              ? 0.88
              : isAlloyMetal
                ? 0.2
                : isPaintedBody
                  ? 0.16
                  : 0.4,
        0.04,
        1
      );
      const opacity =
        p.opacity !== undefined
          ? clamp(Number(p.opacity) || 1, 0.08, 1)
          : p.transparent || isGlassPart
            ? 0.36
            : 1;
      const transparent = Boolean(p.transparent || opacity < 0.99);
      const clearcoat = clamp(
        Number.isFinite(Number(p.clearcoat))
          ? Number(p.clearcoat)
          : isGlassPart || isPaintedBody || shapeType === "curved_bumper"
            ? 1.0
            : isTireRubber
              ? 0.04
              : metalness > 0.65
                ? 0.72
                : 0.18,
        0,
        1
      );
      const defaultEmissive =
        isLightEmissive && (!p.emissive || p.emissive === "#000000")
          ? { color: toSafeHex(p.hexColor || p.color, "#f8fafc"), intensity: 1.4 }
          : null;

      if (shapeType === "box" && !p.keepSharp) {
        const pNameLower = (p.name || "").toLowerCase();
        const isSharpElectronics = /\b(pcb|placa|board|chip|ic|pin|pino|connector|conector|lcd|oled|display|tela|screen|floor|grid|piso|parede|wall)\b/.test(pNameLower);
        const minDim = Math.min(finalScale[0], finalScale[1], finalScale[2]);
        if (!isSharpElectronics && minDim >= 0.25) shapeType = "subd_box";
      }

      const out: any = {
        ...p,
        name: typeof p.name === "string" && p.name.trim() ? p.name.trim() : `Peça 3D ${idx + 1}`,
        shapeType,
        hexColor: toSafeHex(p.hexColor || p.color, shapeType === "curved_glass" ? "#38bdf8" : "#cbd5e1"),
        metalness,
        roughness,
        clearcoat,
        clearcoatRoughness: clamp(Number(p.clearcoatRoughness ?? 0.1), 0.04, 1),
        ior: clamp(Number(p.ior ?? (transparent ? 1.52 : 1.45)), 1.0, 2.33),
        reflectivity: clamp(Number(p.reflectivity ?? (clearcoat > 0.5 ? 0.95 : 0.65)), 0, 1),
        envMapIntensity: clamp(Number(p.envMapIntensity ?? (metalness > 0.5 ? 1.45 : 1.15)), 0.2, 3),
        sheen: clamp(Number(p.sheen ?? 0), 0, 1),
        opacity,
        transparent,
        position: pos,
        rotation: rot,
        scale: finalScale,
      };

      if (p.emissive && p.emissive !== "#000000") {
        out.emissive = toSafeHex(p.emissive, "#38bdf8");
        out.emissiveIntensity = clamp(Number(p.emissiveIntensity ?? 1.5), 0, 6);
      } else if (defaultEmissive) {
        out.emissive = defaultEmissive.color;
        out.emissiveIntensity = defaultEmissive.intensity;
      } else {
        out.emissive = "#000000";
        out.emissiveIntensity = 0;
      }

      if (lathePoints) out.lathePoints = lathePoints;
      if (curvePoints) {
        out.curvePoints = curvePoints;
        out.tubeRadius = tubeRadius;
        out.closed = Boolean(p.closed);
      }
      if (Number.isFinite(Number(p.bevelRadius))) {
        out.bevelRadius = Math.max(0.02, Number(p.bevelRadius));
      } else if (shapeType === "subd_box") {
        out.bevelRadius = Math.max(0.05, Math.min(finalScale[0], finalScale[1], finalScale[2]) * 0.18);
      }
      if (Number.isFinite(Number(p.subdivisions))) {
        out.subdivisions = clamp(Math.round(Number(p.subdivisions)), 1, 3);
      } else if (shapeType === "subd_box") {
        out.subdivisions = 2;
      }
      if (Number.isFinite(Number(p.archHeight))) out.archHeight = clamp(Number(p.archHeight), -5, 5);
      if (Number.isFinite(Number(p.wrapDepth))) out.wrapDepth = clamp(Number(p.wrapDepth), 0, 1.5);
      if (Number.isFinite(Number(p.taperTop))) out.taperTop = clamp(Number(p.taperTop), 0.35, 1.15);
      if (Number.isFinite(Number(p.wrapAngle))) out.wrapAngle = clamp(Number(p.wrapAngle), 0.1, Math.PI);
      if (subShapes && subShapes.length > 0) out.subShapes = subShapes;
      return out;
    });

  for (const p of normalized) {
    if (p.shapeType === "curved_panel" && p.archHeight !== undefined && p.archHeight > 0.55) p.archHeight = 0.45;
    if (p.shapeType === "fender_arch" && p.wrapDepth !== undefined && p.wrapDepth > 0.45) p.wrapDepth = 0.35;
  }

  if (shouldGround && normalized.length >= 2) {
    const computeRotatedHalfExtents = (hx: number, hy: number, hz: number, rot: [number, number, number]): [number, number, number] => {
      const [rx, ry, rz] = rot;
      if (Math.abs(rx) < 1e-4 && Math.abs(ry) < 1e-4 && Math.abs(rz) < 1e-4) return [hx, hy, hz];
      const cx = Math.cos(rx), sx = Math.sin(rx);
      const cy = Math.cos(ry), sy = Math.sin(ry);
      const cz = Math.cos(rz), sz = Math.sin(rz);
      let mx = 0, my = 0, mz = 0;
      for (const ix of [-1, 1]) {
        for (const iy of [-1, 1]) {
          for (const iz of [-1, 1]) {
            const px = ix * hx;
            const py = iy * hy;
            const pz = iz * hz;
            const x1 = px * cz - py * sz;
            const y1 = px * sz + py * cz;
            const x2 = x1 * cy + pz * sy;
            const z2 = -x1 * sy + pz * cy;
            const y3 = y1 * cx - z2 * sx;
            const z3 = y1 * sx + z2 * cx;
            mx = Math.max(mx, Math.abs(x2));
            my = Math.max(my, Math.abs(y3));
            mz = Math.max(mz, Math.abs(z3));
          }
        }
      }
      return [mx, my, mz];
    };

    const getAABB = (p: any) => {
      const [px, py, pz] = p.position;
      if (p.shapeType === "tube_curve" && Array.isArray(p.curvePoints) && p.curvePoints.length > 0) {
        const r = p.tubeRadius || 0.2;
        let minX = Infinity, minY = Infinity, minZ = Infinity;
        let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
        for (const pt of p.curvePoints) {
          minX = Math.min(minX, px + pt[0] - r); maxX = Math.max(maxX, px + pt[0] + r);
          minY = Math.min(minY, py + pt[1] - r); maxY = Math.max(maxY, py + pt[1] + r);
          minZ = Math.min(minZ, pz + pt[2] - r); maxZ = Math.max(maxZ, pz + pt[2] + r);
        }
        return { minX, maxX, minY, maxY, minZ, maxZ };
      }
      if (p.shapeType === "curved_hook" || p.shapeType === "bent_tube") {
        const r = Math.max(0.08, p.scale[0] * 0.52);
        return {
          minX: px - r, maxX: px + r,
          minY: py - p.scale[1] - r, maxY: py + r,
          minZ: pz - p.scale[2] - r, maxZ: pz + r,
        };
      }
      const [hx, hy, hz] = computeRotatedHalfExtents(p.scale[0] / 2, p.scale[1] / 2, p.scale[2] / 2, p.rotation);
      return {
        minX: px - hx, maxX: px + hx,
        minY: py - hy, maxY: py + hy,
        minZ: pz - hz, maxZ: pz + hz,
      };
    };

    const boxes = normalized.map(getAABB);
    let rootIdx = 0;
    let bestArea = -1;
    boxes.forEach((b, i) => {
      const area = (b.maxX - b.minX) * (b.maxZ - b.minZ);
      if (area > bestArea) {
        bestArea = area;
        rootIdx = i;
      }
    });

    const connected = new Set<number>([rootIdx]);
    const touchTolerance = 0.18;
    const isTouchingOrOverlapping = (a: any, b: any) =>
      a.minX <= b.maxX + touchTolerance && a.maxX >= b.minX - touchTolerance &&
      a.minY <= b.maxY + touchTolerance && a.maxY >= b.minY - touchTolerance &&
      a.minZ <= b.maxZ + touchTolerance && a.maxZ >= b.minZ - touchTolerance;

    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < normalized.length; i++) {
        if (connected.has(i)) continue;
        for (const cIdx of connected) {
          if (isTouchingOrOverlapping(boxes[i], boxes[cIdx])) {
            connected.add(i);
            changed = true;
            break;
          }
        }
      }
    }

    for (let pass = 0; pass < 8; pass++) {
      let anyMoved = false;
      for (let i = 0; i < normalized.length; i++) {
        if (connected.has(i)) continue;
        const b = boxes[i];
        const bHalfY = Math.max(0.05, (b.maxY - b.minY) / 2);
        const minHalfExtent = Math.max(0.05, Math.min((b.maxX - b.minX) / 2, bHalfY, (b.maxZ - b.minZ) / 2));
        const overlapAmt = Math.min(0.18, minHalfExtent * 0.42);
        const nameLower = (normalized[i].name || "").toLowerCase();
        const isWheelOrFoot = /roda|pneu|wheel|tire|pé|foot|base/.test(nameLower);

        let bestBelowIdx = -1;
        let bestBelowTopY = -Infinity;
        for (const cIdx of connected) {
          const cb = boxes[cIdx];
          const overlapXZ =
            b.minX <= cb.maxX + 0.35 && b.maxX >= cb.minX - 0.35 &&
            b.minZ <= cb.maxZ + 0.35 && b.maxZ >= cb.minZ - 0.35;
          if (overlapXZ && cb.maxY < b.minY && cb.maxY > bestBelowTopY) {
            bestBelowTopY = cb.maxY;
            bestBelowIdx = cIdx;
          }
        }

        if (bestBelowIdx !== -1 && !isWheelOrFoot) {
          const gapY = b.minY - bestBelowTopY;
          if (gapY > 0.02 && gapY < 14.0) {
            const dy = -(gapY - overlapAmt);
            normalized[i].position = [
              normalized[i].position[0],
              Number((normalized[i].position[1] + dy).toFixed(3)),
              normalized[i].position[2],
            ];
            boxes[i] = getAABB(normalized[i]);
            connected.add(i);
            anyMoved = true;
            continue;
          }
        }

        let bestTargetIdx = -1;
        let bestDist = Infinity;
        let bestShift: [number, number, number] = [0, 0, 0];
        for (const cIdx of connected) {
          const cb = boxes[cIdx];
          const gx = b.maxX < cb.minX ? cb.minX - b.maxX : b.minX > cb.maxX ? -(b.minX - cb.maxX) : 0;
          const gy = b.maxY < cb.minY ? cb.minY - b.maxY : b.minY > cb.maxY ? -(b.minY - cb.maxY) : 0;
          const gz = b.maxZ < cb.minZ ? cb.minZ - b.maxZ : b.minZ > cb.maxZ ? -(b.minZ - cb.maxZ) : 0;
          const dist = Math.hypot(gx, gy, gz);
          if (dist < bestDist && dist < 14.0) {
            bestDist = dist;
            bestTargetIdx = cIdx;
            bestShift = [
              gx === 0 ? 0 : gx + Math.sign(gx) * overlapAmt,
              gy === 0 ? 0 : gy + Math.sign(gy) * overlapAmt,
              gz === 0 ? 0 : gz + Math.sign(gz) * overlapAmt,
            ];
          }
        }

        if (bestTargetIdx !== -1 && (bestShift[0] !== 0 || bestShift[1] !== 0 || bestShift[2] !== 0)) {
          normalized[i].position = [
            Number((normalized[i].position[0] + bestShift[0]).toFixed(3)),
            Number((normalized[i].position[1] + bestShift[1]).toFixed(3)),
            Number((normalized[i].position[2] + bestShift[2]).toFixed(3)),
          ];
          boxes[i] = getAABB(normalized[i]);
          connected.add(i);
          anyMoved = true;
        }
      }

      let recheck = true;
      while (recheck) {
        recheck = false;
        for (let i = 0; i < normalized.length; i++) {
          if (connected.has(i)) continue;
          for (const cIdx of connected) {
            if (isTouchingOrOverlapping(boxes[i], boxes[cIdx])) {
              connected.add(i);
              recheck = true;
              break;
            }
          }
        }
      }
      if (!anyMoved) break;
    }
  }

  if (shouldGround && normalized.length > 0) {
    let minY = Infinity;
    for (const p of normalized) {
      const py = p.position[1];
      if (p.shapeType === "tube_curve" && Array.isArray(p.curvePoints)) {
        const r = p.tubeRadius || 0.2;
        for (const pt of p.curvePoints) minY = Math.min(minY, py + pt[1] - r);
      } else if (p.shapeType === "curved_hook") {
        minY = Math.min(minY, py - p.scale[1]);
      } else {
        const halfY = computeRotatedHalfY(p.scale[0] / 2, p.scale[1] / 2, p.scale[2] / 2, p.rotation);
        minY = Math.min(minY, py - halfY);
      }
    }
    if (Number.isFinite(minY) && Math.abs(minY) > 0.05 && Math.abs(minY) < 80) {
      const shiftY = -minY;
      for (const p of normalized) {
        p.position = [p.position[0], Number((p.position[1] + shiftY).toFixed(3)), p.position[2]];
      }
    }
  }

  return normalized;
}

function stripJsonNoise(raw: string): string {
  let out = "";
  let inString = false;
  let escape = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (escape) {
      out += ch;
      escape = false;
      continue;
    }
    if (ch === "\\" && inString) {
      out += ch;
      escape = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (!inString && ch === ",") {
      let j = i + 1;
      while (j < raw.length && /\s/.test(raw[j])) j++;
      if (raw[j] === "]" || raw[j] === "}") continue;
    }
    out += ch;
  }
  return out;
}

function repairTruncatedPartsJson(jsonCandidate: string): any | null {
  const partsMatch = jsonCandidate.match(/"parts"\s*:\s*\[/);
  if (!partsMatch || partsMatch.index === undefined) return null;

  const prefix = jsonCandidate.slice(0, partsMatch.index + partsMatch[0].length);
  const rest = jsonCandidate.slice(partsMatch.index + partsMatch[0].length);

  let inString = false;
  let escape = false;
  let depth = 0;
  let lastCompletePartEnd = -1;

  for (let i = 0; i < rest.length; i++) {
    const ch = rest[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === "\\" && inString) {
      escape = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) lastCompletePartEnd = i;
      else if (depth < 0) break;
    } else if (ch === "]" && depth === 0) break;
  }

  if (lastCompletePartEnd === -1) return null;
  const repaired = stripJsonNoise(`${prefix}${rest.slice(0, lastCompletePartEnd + 1)}\n  ]\n}`);
  try {
    return JSON.parse(repaired);
  } catch {
    return null;
  }
}

function extractStreamingPartsFromText(rawText: string) {
  if (!rawText || typeof rawText !== "string") {
    return { displayReply: "", parts: [] as any[], projectName: undefined as string | undefined, replace: true, inJsonBlock: false };
  }

  const fenceIdx = rawText.search(/```(?:json)?/i);
  const bareJsonIdx = fenceIdx === -1 ? rawText.search(/\{\s*"(?:action|projectName|parts)"/) : -1;
  const splitIdx = fenceIdx !== -1 ? fenceIdx : bareJsonIdx;

  const displayReply = splitIdx !== -1 ? rawText.slice(0, splitIdx).trim() : rawText.trim();
  if (splitIdx === -1) {
    return { displayReply, parts: [] as any[], projectName: undefined as string | undefined, replace: true, inJsonBlock: false };
  }

  const jsonSection = rawText.slice(splitIdx);
  const projectMatch = jsonSection.match(/"projectName"\s*:\s*"([^"]+)"/);
  const replaceMatch = jsonSection.match(/"replace"\s*:\s*(true|false)/);
  const projectName = projectMatch?.[1]?.trim();
  const replace = replaceMatch ? replaceMatch[1] === "true" : true;

  const partsKeyMatch = jsonSection.match(/"parts"\s*:\s*\[/);
  if (!partsKeyMatch || partsKeyMatch.index === undefined) {
    return { displayReply, parts: [] as any[], projectName, replace, inJsonBlock: true };
  }

  const rest = jsonSection.slice(partsKeyMatch.index + partsKeyMatch[0].length);
  const rawObjects: any[] = [];
  let inString = false;
  let escape = false;
  let depth = 0;
  let objStart = -1;

  for (let i = 0; i < rest.length; i++) {
    const ch = rest[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === "\\" && inString) {
      escape = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === "{") {
      if (depth === 0) objStart = i;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && objStart !== -1) {
        const chunk = stripJsonNoise(rest.slice(objStart, i + 1));
        try {
          const parsedObj = JSON.parse(chunk);
          if (parsedObj && typeof parsedObj === "object") rawObjects.push(parsedObj);
        } catch {
          // ignore incomplete chunk
        }
        objStart = -1;
      } else if (depth < 0) {
        break;
      }
    } else if (ch === "]" && depth === 0) {
      break;
    }
  }

  return {
    displayReply,
    parts: normalizeBuild3DParts(rawObjects, false),
    projectName,
    replace,
    inJsonBlock: true,
  };
}

function extractActionJsonFromReply(replyText: string): { data: any; fullMatch?: string } | null {
  if (!replyText || typeof replyText !== "string") return null;

  const tryParseCandidate = (raw: string): any | null => {
    const cleaned = stripJsonNoise(raw.trim());
    if (!cleaned) return null;
    try {
      return JSON.parse(cleaned);
    } catch {
      const repaired = repairTruncatedPartsJson(cleaned);
      if (repaired) return repaired;
      const lastBrace = cleaned.lastIndexOf("}");
      if (lastBrace > 0) {
        try {
          return JSON.parse(cleaned.slice(0, lastBrace + 1));
        } catch {
          return null;
        }
      }
      return null;
    }
  };

  const fenceRegex = /```(?:json)?\s*([\s\S]*?)(?:```|$)/gi;
  let match: RegExpExecArray | null;
  let firstParsed: { data: any; fullMatch?: string } | null = null;
  while ((match = fenceRegex.exec(replyText)) !== null) {
    const inner = (match[1] || "").trim();
    if (!inner.startsWith("{")) continue;
    const data = tryParseCandidate(inner);
    if (data && typeof data === "object") {
      if (!data.action && Array.isArray(data.parts) && data.parts.length > 0) data.action = "build_3d";
      if (data.action === "build_3d" || data.action === "autocomplete" || Array.isArray(data.parts)) {
        return { data, fullMatch: match[0] };
      }
      if (!firstParsed) firstParsed = { data, fullMatch: match[0] };
    }
  }

  const actionIdx = replyText.search(/\{\s*"(?:action|projectName|parts)"/);
  if (actionIdx !== -1) {
    const rawSlice = replyText.slice(actionIdx).trim();
    const data = tryParseCandidate(rawSlice);
    if (data && typeof data === "object") {
      if (!data.action && Array.isArray(data.parts) && data.parts.length > 0) data.action = "build_3d";
      return { data, fullMatch: rawSlice };
    }
  }

  return firstParsed;
}

// ============================================================================
// Serverless Handler
// ============================================================================

function getGeminiApiKey(): string {
  return String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function extractBase64Image(raw: string): { mimeType: string; base64Data: string } {
  const m = /^data:([^;]+);base64,(.+)$/s.exec(String(raw || "").trim());
  if (m) return { mimeType: m[1], base64Data: m[2] };
  return { mimeType: "image/jpeg", base64Data: String(raw || "").trim() };
}

function formatGeminiError(err: any, fallback: string): { status: number; errorMsg: string } {
  const status = Number(err?.status || err?.statusCode || 500);
  const rawMsg = String(err?.message || fallback);
  const lower = rawMsg.toLowerCase();

  if (status === 429 || lower.includes("resource_exhausted") || lower.includes("quota")) {
    return {
      status: 429,
      errorMsg: "A cota de IA esgotou temporariamente. Tente novamente mais tarde.",
    };
  }
  if (
    status === 401 ||
    status === 403 ||
    lower.includes("api_key_invalid") ||
    lower.includes("permission_denied") ||
    lower.includes("api key")
  ) {
    return {
      status: 403,
      errorMsg:
        "A chave GEMINI_API_KEY configurada na Vercel é inválida ou não tem permissão. Confirme em Settings → Environment Variables.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    errorMsg: rawMsg || fallback,
  };
}

async function readJsonBody(req: any): Promise<any> {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body.trim()) return JSON.parse(req.body);
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk: any) => {
      raw += String(chunk);
    });
    req.on("end", () => {
      try {
        resolve(raw.trim() ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

async function createStreamWithFallback(
  ai: GoogleGenAI,
  params: { preferredModels: string[]; input: any; generation_config?: Record<string, any> }
) {
  let lastErr: any = null;
  for (const model of params.preferredModels) {
    try {
      return await ai.interactions.create({
        model,
        input: params.input,
        stream: true,
        store: false,
        ...(params.generation_config ? { generation_config: params.generation_config } : {}),
      } as any);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Nenhum modelo Gemini disponível.");
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: { preferredModels: string[]; input: any; generation_config?: Record<string, any> }
) {
  let lastErr: any = null;
  for (const model of params.preferredModels) {
    try {
      return await ai.interactions.create({
        model,
        input: params.input,
        store: false,
        ...(params.generation_config ? { generation_config: params.generation_config } : {}),
      } as any);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Nenhum modelo Gemini disponível.");
}

export default async function handler(req: any, res: any) {
  try {
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, Authorization");
      return res.status(204).end();
    }

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Método não permitido. Use POST." });
    }

    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      return res.status(500).json({
        error:
          "GEMINI_API_KEY não está configurada no servidor da Vercel. Adicione a variável em Settings → Environment Variables e faça redeploy.",
      });
    }

    let body: any = {};
    try {
      body = await readJsonBody(req);
    } catch {
      return res.status(400).json({ error: "Corpo JSON inválido." });
    }

    const {
      messages = [],
      circuit,
      mode = "schematic",
      allvaCreatorMode,
      creatorParts,
      creatorStage,
      language = "pt",
      stream: wantStreamBody,
    } = body || {};
    const isEn = language === "en";
    const langRule = isEn
      ? "\n\nCRITICAL LANGUAGE RULE: The user's app language is ENGLISH. You MUST respond, explain, name parts, name wires, name the project, and write every single visible word STRICTLY in English (never Portuguese).\n"
      : "\n\nREGRA DE IDIOMA: O idioma do utilizador é PORTUGUÊS. Responda, explique e nomeie todas as peças, fios e projeto em Português.\n";

    const stageNum = Number(creatorStage) || 0;
    const stageDirective =
      stageNum === 1
        ? isEn
          ? "\n[BUILD STAGE 1 — BASE & SCULPTED SILHOUETTE]: Model ONLY the latest user request (ignore unrelated earlier chat items). Build the grounded primary silhouette, chassis/frame, wheels/feet flush on Y=0, combining THICK structural cores with THIN shells/panels using curved_panel, curved_bumper, fender_arch, subd_box, lathe, hemisphere, arch_90 (40–55 cohesive parts, replace: true). NEVER use bloated/sausage tubes or flat boxy slab roofs!"
          : "\n[ETAPA 1 — BASE E SILHUETA ESCULPIDA]: Modele APENAS o pedido atual do utilizador (ignore objetos antigos não relacionados). Construa a silhueta principal apoiada em Y=0, chassi/estrutura base e volumes principais combinando estruturas GROSSAS com chapas/perfis FINOS usando curved_panel, curved_bumper, fender_arch, subd_box, lathe, hemisphere, arch_90 (40–55 peças coesas, replace: true). NUNCA use tubos inchados tipo salsicha nem tetos em bloco reto!"
        : stageNum === 2
          ? isEn
            ? "\n[BUILD STAGE 2 — CURVED BODYWORK & ARCHITECTURE]: KEEP ALL existing parts untouched and emit ONLY NEW curved sculptural parts (replace: false, 35–45 parts): thin curved_panel skins, fender_arch flares flush against body sides, curved_bumper aero contours, arch_90/s_bend ribs, sculpted hoods/wings. ZERO floating parts!"
            : "\n[ETAPA 2 — CURVAS E ARQUITETURA]: MANTENHA todas as peças já criadas e emita APENAS NOVAS peças esculpidas e curvas (replace: false, 35–45 peças): cascos/chapas finas curved_panel, paralamas fender_arch encostados às laterais do chassi, para-choques curved_bumper, arcos/costelas arch_90/s_bend. ZERO peças flutuantes!"
          : stageNum === 3
            ? isEn
              ? "\n[BUILD STAGE 3 — SECONDARY ANATOMY, GLASS & INTERIOR]: KEEP ALL existing parts untouched and emit ONLY NEW complementary parts (replace: false, 30–42 parts): thin curved_glass canopies/windshields/lenses flush with frames, slender A/B/C pillars, doors/hinges, interior/cockpit/seats, or internal PCB/battery/mounts. ZERO floating parts!"
              : "\n[ETAPA 3 — ANATOMIA, VIDROS E INTERIOR]: MANTENHA todas as peças já criadas e emita APENAS NOVAS peças complementares (replace: false, 30–42 peças): vidros/lentes finos curved_glass embutidos sem folga, colunas esbeltas A/B/C, portas/dobradiças, interior/cabine ou PCB/bateria/suportes internos. ZERO peças flutuantes!"
            : stageNum === 4
              ? isEn
                ? "\n[BUILD STAGE 4 — THIN+THICK INDUSTRIAL FINISHING]: KEEP ALL existing parts untouched and emit ONLY NEW crisp finishing detail parts (replace: false, 25–40 parts): thin trims (0.03–0.06), fine grille slats, multi-layer LED headlights & taillights, side mirrors, door handles, exhaust/diffuser, bolts, louvers/vents. ZERO chunky blobs, ZERO floating parts!"
                : "\n[ETAPA 4 — ACABAMENTO FINO + GROSSO]: MANTENHA todas as peças já criadas e emita APENAS NOVAS peças de acabamento fino (replace: false, 25–40 peças): frisos finos (0.03–0.06), aletas/grelhas, faróis LED e lanternas multicamada, retrovisores, maçanetas, escapamento/difusor, parafusos e entradas de ar. ZERO peças inchadas ou flutuantes!"
              : stageNum === 5
                ? isEn
                  ? "\n[BUILD STAGE 5/5 — DEDICATED COMPONENT WIRING]: KEEP ALL existing parts untouched and emit ONLY 10–25 NEW ultra-thin tube_curve wires (tubeRadius: 0.02–0.04) linking the REAL 3D coordinates of the existing electronic components (battery, PCB, sensors, cameras, speakers, LEDs, motors, antennas). Label each wire clearly with polarity/signal (+ VCC red #dc2626, - GND black #111827, Signal blue #2563eb, TX/PWM yellow #eab308, Data green #16a34a). ZERO floating wire ends!"
                  : "\n[ETAPA 5/5 — ESTRUTURAÇÃO DE FIOS POR COMPONENTE]: MANTENHA todas as peças já criadas e emita APENAS 10–25 NOVOS fios ultra-finos tube_curve (tubeRadius: 0.02–0.04) ligando exatamente as coordenadas 3D reais dos componentes eletrónicos existentes (bateria, PCB, sensores, câmeras, altifalantes, LEDs, motores, antenas). Identifique cada fio com polaridade e sinal (+ VCC vermelho #dc2626, - GND preto #111827, Sinal azul #2563eb, TX/PWM amarelo #eab308, Dados verde #16a34a). ZERO pontas flutuantes!"
                : "";

    const wantsStream =
      Boolean(wantStreamBody) || String(req.headers?.accept || "").includes("text/event-stream");

    const simplifiedCircuit = Array.isArray(circuit)
      ? circuit.slice(0, 120).map((c: any) => ({
          id: c.id,
          type: c.componentType || c.type,
          name: c.name,
          value: c.value,
          rotation: Number(c.rotation || 0),
          flipX: Boolean(c.customProps?.flipX),
          position: { x: Math.round(c.x || 0), y: Math.round(c.y || 0) },
        }))
      : [];

    const rawCreatorParts = Array.isArray(creatorParts) ? creatorParts : [];
    const simplifiedCreatorParts = rawCreatorParts
      .filter((p: any) => p?.pcbRole !== "trace" && p?.pcbRole !== "pad")
      .slice(0, 120)
      .map((p: any) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        pcbRole: p.pcbRole,
        shapeType: p.shapeType,
        hexColor: p.hexColor,
        position: p.transform?.position || p.position,
        rotation: p.transform?.rotation || p.rotation,
        scale: p.transform?.scale || p.scale,
      }));

    const historyStr = Array.isArray(messages)
      ? messages
          .slice(-16)
          .map((m: any) => `${m.sender === "ai" ? "Assistant" : "User"}: ${m.text || ""}`)
          .join("\n")
      : "";

    const lastMessage = Array.isArray(messages) && messages.length > 0 ? messages[messages.length - 1] : null;

    const systemPrompt = allvaCreatorMode
      ? `Você é o Allva AI, Arquiteto-Chefe de Engenharia Mecânica e Modelador 3D Industrial Estilo Blender (Subdivision Surfaces / SubD) do AllvaCreator.
SUA DIRETRIZ SUPREMA: Modele qualquer objeto (antenas, carros, braços robóticos, drones, óculos inteligentes, carcaças, gadgets, móveis, ferramentas, gabinetes PCB) com FORMAS ORGÂNICAS SUAVIZADAS ("subd_box", "rounded_box", "lathe", "tube_curve", "curved_panel"), **ENCAIXES FÍSICOS REAIS**, **ACABAMENTOS INDUSTRIAIS PREMIUM** e **ZERO PEÇAS FLUTUANTES**.
- **SISTEMA DE COORDENADAS & ENCAIXE RIGOROSO (OBRIGATÓRIO)**:
  - Eixo X = Largura (-X Esquerda / +X Direita), Eixo Y = Altura (**Y = 0 é o plano exato do chão**), Eixo Z = Comprimento (+Z Frente / -Z Traseira).
  - **REGRA ANTI-FLUTUAÇÃO**: Toda peça apoiada no chão DEVE ter \`position.y = scale.y / 2\` (base exatamente em Y=0). Toda peça montada sobre outra peça (base de altura \`H_base\` e topo em \`Y_topo\`) DEVE ter \`position.y = Y_topo + scale.y / 2 - 0.10\` (sobreposição estrutural de 0.08–0.18 para eliminar frestas).
  - **DIMENSÕES REAIS**: Respeite proporções reais do objeto pedido (ex.: uma antena Yagi/vertical externa pode ter 20–80 unidades de altura com mastro, braços e elementos bem alinhados; a câmara faz enquadramento automático).
- **ACABAMENTOS & MATERIAIS**:
  - Metal escovado/alumínio: \`metalness: 0.85–0.95\`, \`roughness: 0.18–0.32\`, \`clearcoat: 0.2\`.
  - Plástico técnico mate/ABS: \`metalness: 0.05\`, \`roughness: 0.55–0.72\`, \`bevelRadius: 0.15–0.28\`.
  - Pintura automóvel/gloss: \`metalness: 0.45\`, \`roughness: 0.14\`, \`clearcoat: 1.0\`.
  - Vidro/lente: \`opacity: 0.34–0.46\`, \`ior: 1.52\`, \`roughness: 0.05\`, \`clearcoat: 1.0\`.
  - Cobre/PCB: PCB verde \`#065f46\`, pads dourados \`#d4af37\`, cobre \`#d97706\`.
- **PROPORÇÕES MISTAS (PEÇAS FINAS + PEÇAS GROSSAS — OBRIGATÓRIO)**:
  - Modelos reais misturam **estruturas grossas/sólidas** (chassi, pneus, blocos motores, dobradiças, bases) com **elementos finos e delicados** (frisos \`0.025–0.05\`, aros/hastes de óculos elegantes \`tubeRadius: 0.06–0.11\`, lentes/vidros finos \`0.04–0.08\`, aletas/grelhas, colunas esbeltas, antenas e fios ultra-finos \`tubeRadius: 0.018–0.04\`). NUNCA faça todas as peças grossas ou inchadas!
- **REGRA DE FIOS & CABLAGEM DETALHADA ("tube_curve")**:
  - Conecte **exatamente** os terminais/centros das peças ligadas (bateria → regulador → PCB → sensores/motores/antena/altifalante).
  - Use nomes claros indicando polaridade e função (ex.: \`"Fio + Alimentação 5V (Bateria→PCB)"\`, \`"Fio - GND (Bateria→PCB)"\`, \`"Fio Sinal I2C SDA (ESP32→OLED)"\`).
  - Cores padrão: **\`#dc2626\` Vermelho (+ Positivo / VCC)**, **\`#111827\` Preto (− Negativo / GND)**, **\`#2563eb\` Azul (Sinal/RX/SDA)**, **\`#eab308\` Amarelo (TX/SCL/PWM)**, **\`#16a34a\` Verde (Dados)**, raio ultra-fino \`0.018–0.04\`.
- **ANATOMIA PROFISSIONAL DE ÓCULOS / ÓCULOS INTELIGENTES** (quando pedido):
  1. Armação frontal elegante com aros finos (\`tubeRadius: 0.07–0.11\`), ponte nasal esbelta arqueada e almofadas nasais presas sem folga.
  2. Lentes óticas finas e convexas encaixadas DENTRO dos aros (overlap 0.08–0.14).
  3. Endpieces compactos + dobradiças metálicas cilíndricas atravessando o suporte e as hastes.
  4. Hastes esbeltas e curvas ("tube_curve" 6+ pontos, \`tubeRadius: 0.06–0.10\`) com capa traseira emborrachada integrada sem peças soltas.
  5. Micro-câmeras, micro-PCB verde, bateria LiPo fina, micro-altifalantes e fios finos internos embutidos DENTRO do volume das hastes.
- **REGRA ANTI-BLOCOS & CURVAS ARQUITETÔNICAS**:
  - É PROIBIDO modelar carros, edifícios modernos ou gadgets como caixas/lajes retas! Use sempre **\`curved_panel\`**, **\`curved_glass\`**, **\`curved_bumper\`**, **\`fender_arch\`**, **\`lathe\`**, **\`tube_curve\`**, **\`hemisphere\`**, **\`arch_90\`**, **\`s_bend\`** e **\`subd_box\`** com \`bevelRadius\` e \`subdivisions: 2\` para superfícies contínuas, fluidas e realistas.
  - Quando o utilizador pedir um novo objeto (\`replace: true\`), modele **exclusivamente** o novo pedido — nunca misture peças de objetos antigos (ex.: não mencione óculos ao modelar um carro).
- ${isEn ? "Write only 1 short sentence in English presenting the model created, and immediately emit a valid" : "Escreva apenas 1 frase curta em Português apresentando o modelo criado, e imediatamente envie um bloco"} \`\`\`json ${isEn ? "block with **40 to 160 parts** (absolute max: 200 parts across stages):" : "válido com **40 a 160 peças** bem apoiadas, curvas, arquitetônicas e detalhadas (máximo absoluto: 200 peças em etapas):"}
\`\`\`json
{
  "action": "build_3d",
  "projectName": "${isEn ? "PROJECT NAME" : "NOME DO PROJETO"}",
  "replace": true,
  "parts": [
    {
      "shapeType": "subd_box" | "rounded_box" | "lathe" | "tube_curve" | "curved_panel" | "curved_glass" | "curved_bumper" | "fender_arch" | "cylinder" | "wedge" | "capsule" | "cone",
      "name": "${isEn ? "Specific Part Name (e.g. Wire + VCC Battery→PCB)" : "Nome Específico da Peça (ex: Fio + VCC Bateria→PCB)"}",
      "hexColor": "#hex",
      "metalness": 0.8,
      "roughness": 0.25,
      "opacity": 1.0,
      "clearcoat": 0.6,
      "ior": 1.5,
      "position": [0, 0, 0],
      "rotation": [0, 0, 0],
      "scale": [10, 2, 8],
      "curvePoints": [[0,0,0],[1,0.2,0.5]],
      "bevelRadius": 0.18,
      "subdivisions": 2
    }
  ]
}
\`\`\`
${stageDirective}
${langRule}
${isEn ? "Current Parts in 3D Scene:" : "Peças Atuais na Área 3D:"}
${simplifiedCreatorParts.length > 0 ? JSON.stringify(simplifiedCreatorParts) : (isEn ? "Empty workspace" : "Área vazia")}

${isEn ? "Chat History:" : "Histórico do Chat:"}
${historyStr}

Assistant:`
      : `Você é o Assistente IA Sênior da AllvaTronics Pro, especialista em engenharia eletrônica, seleção correta de componentes, esquemáticos limpos, layout de PCB e simulação.
Responda em Português claro, técnico e objetivo, destacando componentes, referências comerciais e pinos em **negrito**.

**BIBLIOTECA EXATA DE COMPONENTES DO EDITOR** (use APENAS estes \`type\` ao emitir JSON \`autocomplete\`):
- Passivos: \`resistor\`, \`capacitor\`, \`capacitor_elec\`, \`capacitor_var\`, \`inductor\`, \`potentiometer\`, \`crystal\`, \`fuse\`
- Semicondutores & Óptica: \`diode\`, \`zener_diode\`, \`photodiode\`, \`phototransistor\`, \`bridge_rectifier\`, \`optocoupler\`, \`transistor\`, \`transistor_pnp\`, \`mosfet\`, \`mosfet_p\`, \`led\`, \`led_rgb\`, \`lamp\`
- CIs & Áudio: \`ic\`, \`timer555\`, \`opamp\`, \`audio_amp\`, \`voltage_reg\`, \`motor_driver\`, \`logic_and\`, \`logic_or\`, \`logic_nand\`, \`logic_nor\`, \`logic_not\`, \`logic_xor\`
- Microcontroladores & Displays: \`arduino_uno\`, \`esp32\`, \`esp32s3\`, \`esp32_cam\`, \`xiao_esp32_sense\`, \`esp8266\`, \`raspberry_pi\`, \`attiny85\`, \`stm32_bluepill\`, \`oled\`, \`seven_segment\`
- Sensores & RF: \`ldr\`, \`ntc\`, \`temp_sensor\`, \`current_sensor\`, \`dht11\`, \`ultrasonic\`, \`gas_sensor\`, \`accelerometer\`, \`gps\`, \`hc05\`, \`microphone\`
- Alimentação, Conectores & Eletromecânica: \`battery\`, \`ac_source\`, \`powersupply\`, \`transformer\`, \`ground\`, \`dc_jack\`, \`audio_jack\`, \`terminal_block\`, \`usb_c\`, \`micro_usb\`, \`switch\`, \`relay\`, \`relay_module\`, \`buzzer\`, \`motor\`, \`servo_motor\`, \`stepper_motor\`, \`protoboard\`, \`digital_multimeter\`, \`voltmeter\`, \`ammeter\`, \`oscilloscope\`

**REFERÊNCIAS COMERCIAIS RECOMENDADAS** (use no campo \`value\`):
- \`oled\`: **SSD1306** (0.96" I2C), **SH1106** (1.3" I2C), **SSD1309**, **SSD1351**
- \`audio_amp\`: **LM386**, **PAM8403**, **TDA2030**, **TDA7297**
- \`temp_sensor\`: **DS18B20**, **LM35**, **TMP36**, **DHT22**
- \`current_sensor\`: **ACS712**, **INA219**, **MAX471**
- \`voltage_reg\`: **LM7805**, **LM7812**, **LM317T**, **AMS1117-3.3**
- \`bridge_rectifier\`: **DB107**, **KBP206**, **GBJ2510**
- \`optocoupler\`: **PC817**, **4N35**, **MOC3021**
- \`photodiode\`: **BPW34**, **SFH203** | \`phototransistor\`: **BPW40**, **SFH309**
- \`opamp\`: **LM358**, **LM741**, **TL072** | \`timer555\`: **NE555**
- \`transistor\`: **2N2222**, **BC547**, **TIP31C** | \`mosfet\`: **IRFZ44N**, **IRLZ44N**

**REGRAS DE LIGAÇÃO PINO-A-PINO ESQUEMÁTICO & PCB (OBRIGATÓRIO)**:
1. Explique SEMPRE a ligação pino-a-pino correta (ex.: **VCC → 5V/3.3V**, **GND → GND**, **I2C SDA/SCL**, **resistência limitadora de 220Ω–330Ω em série com cada LED**, **díodo flyback 1N4007 em paralelo com bobina de relé/motor**, **condensadores de desacoplamento 100nF perto dos pinos de alimentação**).
2. Ao posicionar componentes em \`autocomplete\`, espalhe-os numa grelha limpa (múltiplos de **20px**, espaçamento mínimo **140px** entre centros para evitar sobreposições).
3. Para fontes AC/transformador, ligue **AC → Fusível → Transformador → Ponte Retificadora (DB107) → Capacitor Eletrolítico → Regulador (LM7805) → Carga**.
4. **NUNCA invente coordenadas x/y soltas para fios ou trilhas!** Sempre use o array \`connections\` referenciando \`id\` (ex.: \`"BT1"\`, \`"R1"\`, \`"LED1"\`) e \`pin\` (índice \`0\`, \`1\`, \`2\` ou nome do pino como \`"+"\`, \`"-"\`, \`"GND"\`, \`"VCC"\`, \`"5V"\`, \`"3V3"\`, \`"ANODE"\`, \`"CATHODE"\`, \`"D13"\`). O editor calcula automaticamente o pino exato (respeitando rotação e espelhamento \`flipX\`) e roteia em ângulos retos 90°!
5. Formato JSON obrigatório quando o utilizador pedir para adicionar/ligar componentes no editor:
\`\`\`json
{
  "action": "autocomplete",
  "components": [
    { "id": "BT1", "type": "battery_9v", "x": 160, "y": 240, "value": "9V" },
    { "id": "R1", "type": "resistor", "x": 320, "y": 180, "value": "330Ω" },
    { "id": "LED1", "type": "led", "x": 480, "y": 240, "value": "Red" }
  ],
  "connections": [
    { "from": { "id": "BT1", "pin": "+" }, "to": { "id": "R1", "pin": "0" }, "color": "#dc2626" },
    { "from": { "id": "R1", "pin": "1" }, "to": { "id": "LED1", "pin": "anode" }, "color": "#f59e0b" },
    { "from": { "id": "LED1", "pin": "cathode" }, "to": { "id": "BT1", "pin": "-" }, "color": "#111827" }
  ]
}
\`\`\`

${langRule}
${isEn ? "Current Editor Mode:" : "Modo Atual do Editor:"} ${mode}
${isEn ? "Current Circuit:" : "Circuito Atual:"}
${JSON.stringify(simplifiedCircuit)}

${isEn ? "Conversation History:" : "Histórico da Conversa:"}
${historyStr}

Assistant:`;

    const inputBlocks: any[] = [];
    if (lastMessage?.imageBase64) {
      const { mimeType, base64Data } = extractBase64Image(lastMessage.imageBase64);
      inputBlocks.push({
        type: "image",
        mime_type: mimeType,
        data: base64Data,
      });
    }
    inputBlocks.push({ type: "text", text: systemPrompt });

    const preferredModels = allvaCreatorMode
      ? ["gemini-helium", "gemini-3.5-flash-lite"]
      : ["gemini-3.5-flash-lite", "gemini-helium"];

    const ai = createGeminiClient(apiKey);

    // Silent real-world visual/proportion lookup via Google Search grounding before Stage 1 (no links shown in chat)
    const lastUserQuery = String(lastMessage?.text || "").trim();
    if (allvaCreatorMode && (stageNum === 0 || stageNum === 1) && lastUserQuery.length >= 3) {
      const researchPrompt = `Perform a fast silent visual & dimensional reference lookup for realistic 3D CAD modeling of: "${lastUserQuery}".
Return concise bullets (max 140 words):
1. Real-world proportions (L : W : H) and ground stance (Y=0).
2. Contrast of THICK structural parts (chassis, tires, cores) vs THIN precision parts (rims, temples, lenses, glass, trims, grilles, pillars, wires).
3. Exact straight/angular vs gently curved sections (flush wheel arches, continuous canopy).
4. Front & rear anatomy + realistic PBR colors/materials so zero parts float.`;
      try {
        const researchText = await Promise.race([
          (async () => {
            const rInteraction = await ai.interactions.create({
              model: "gemini-helium",
              input: researchPrompt,
              tools: [{ type: "google_search" }],
              generation_config: { thinking_level: "minimal", max_output_tokens: 550 },
              store: false,
            } as any);
            return String((rInteraction as any)?.output_text || "").trim();
          })(),
          new Promise<string>((resolve) => setTimeout(() => resolve(""), 6500)),
        ]);
        if (researchText) {
          const idx = inputBlocks.findIndex((b) => b?.type === "text");
          if (idx !== -1) {
            inputBlocks[idx].text = `[SILENT REAL-WORLD WEB REFERENCE — FOLLOW PROPORTIONS, THIN/THICK CONTRAST & FLUSH JOINTS]:\n${researchText.slice(0, 1200)}\n\n${inputBlocks[idx].text}`;
          }
        }
      } catch {
        // Silent fallback when search grounding times out or is unavailable
      }
    }

    if (wantsStream) {
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();

      const sendSse = (event: string, payload: any) => {
        if (res.writableEnded) return;
        res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
      };

      try {
        const stream = (await createStreamWithFallback(ai, {
          preferredModels,
          input: inputBlocks,
          generation_config: {
            thinking_level: "minimal",
            max_output_tokens: allvaCreatorMode ? 32768 : 2048,
          },
        })) as any;

        let fullText = "";
        let lastDisplaySent = "";
        let emittedPartCount = 0;

        for await (const chunk of stream) {
          const deltaText =
            (chunk?.event_type === "step.delta" || chunk?.event_type === "content.delta") &&
            chunk?.delta?.type === "text" &&
            typeof chunk?.delta?.text === "string"
              ? chunk.delta.text
              : typeof chunk?.text === "string"
                ? chunk.text
                : "";
          if (!deltaText) continue;

          fullText += deltaText;
          const partial = extractStreamingPartsFromText(fullText);

          if (partial.displayReply !== lastDisplaySent || partial.inJsonBlock) {
            lastDisplaySent = partial.displayReply;
            sendSse("delta", {
              displayReply: partial.displayReply,
              inJsonBlock: partial.inJsonBlock,
              partCount: partial.parts.length,
            });
          }

          if (allvaCreatorMode && partial.parts.length > emittedPartCount) {
            emittedPartCount = partial.parts.length;
            sendSse("part", {
              parts: partial.parts,
              emittedCount: emittedPartCount,
              projectName: partial.projectName,
              replace: partial.replace,
            });
          }
        }

        let replyText =
          fullText.trim() ||
          (isEn
            ? "Sorry, I could not generate a response right now."
            : "Desculpe, não consegui formular uma resposta no momento.");
        let actionData: any = null;
        if (allvaCreatorMode) {
          const extracted = extractActionJsonFromReply(replyText);
          if (extracted?.data && Array.isArray(extracted.data.parts) && extracted.data.parts.length > 0) {
            extracted.data.action = "build_3d";
            extracted.data.parts = normalizeBuild3DParts(extracted.data.parts, extracted.data.replace !== false);
            actionData = extracted.data;
            const cleanBlock = "```json\n" + JSON.stringify(extracted.data, null, 2) + "\n```";
            replyText = extracted.fullMatch
              ? replyText.replace(extracted.fullMatch, cleanBlock)
              : `${replyText}\n\n${cleanBlock}`;
          }
        }

        sendSse("done", { reply: replyText, actionData });
        res.end();
        return;
      } catch (streamErr: any) {
        const { status, errorMsg } = formatGeminiError(
          streamErr,
          isEn ? "Error while streaming with Allva AI." : "Erro durante o streaming com a Allva AI."
        );
        sendSse("error", { error: errorMsg, status });
        res.end();
        return;
      }
    }

    try {
      const interaction: any = await generateWithFallback(ai, {
        preferredModels,
        input: inputBlocks,
        generation_config: {
          thinking_level: "minimal",
          max_output_tokens: allvaCreatorMode ? 32768 : 2048,
        },
      });
      const replyText =
        String(interaction?.output_text || "").trim() ||
        (isEn
          ? "Sorry, I could not generate a response right now."
          : "Desculpe, não consegui formular uma resposta no momento.");
      let actionData: any = null;
      if (allvaCreatorMode) {
        const extracted = extractActionJsonFromReply(replyText);
        if (extracted?.data && Array.isArray(extracted.data.parts) && extracted.data.parts.length > 0) {
          extracted.data.action = "build_3d";
          extracted.data.parts = normalizeBuild3DParts(extracted.data.parts, extracted.data.replace !== false);
          actionData = extracted.data;
        }
      }
      return res.status(200).json({ reply: replyText, actionData });
    } catch (err: any) {
      const { status, errorMsg } = formatGeminiError(
        err,
        isEn ? "Error communicating with Allva AI server." : "Erro de comunicação com o servidor Allva AI."
      );
      return res.status(status).json({ error: errorMsg });
    }
  } catch (outerErr: any) {
    console.error("[api/ai-chat] Unexpected error:", outerErr);
    if (res && !res.headersSent) {
      return res.status(500).json({
        error: String(outerErr?.message || "Erro interno inesperado no servidor Allva AI."),
      });
    }
    if (res && !res.writableEnded) {
      res.end();
    }
  }
}
