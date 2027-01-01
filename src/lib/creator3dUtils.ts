export const VALID_SHAPE_TYPES = new Set([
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

export function normalizeShapeType(raw: any): string {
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
  if (Number.isFinite(Number(sub.tubeRadius))) {
    out.tubeRadius = Math.max(0.015, Number(sub.tubeRadius));
  }
  if (Number.isFinite(Number(sub.bevelRadius))) {
    out.bevelRadius = Math.max(0.02, Number(sub.bevelRadius));
  }
  if (Number.isFinite(Number(sub.archHeight))) {
    out.archHeight = clamp(Number(sub.archHeight), -5, 5);
  }
  if (Number.isFinite(Number(sub.wrapDepth))) {
    out.wrapDepth = clamp(Number(sub.wrapDepth), 0, 1.5);
  }
  if (Number.isFinite(Number(sub.taperTop))) {
    out.taperTop = clamp(Number(sub.taperTop), 0.35, 1.15);
  }
  if (Number.isFinite(Number(sub.subdivisions))) {
    out.subdivisions = clamp(Math.round(Number(sub.subdivisions)), 1, 3);
  }
  if (Number.isFinite(Number(sub.wrapAngle))) {
    out.wrapAngle = clamp(Number(sub.wrapAngle), 0.1, Math.PI);
  }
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

// Rotated half-extent in world Y for axis-aligned bounding box [hx, hy, hz] rotated by Euler XYZ
function computeRotatedHalfY(hx: number, hy: number, hz: number, rot: [number, number, number]): number {
  const [rx, ry, rz] = rot;
  if (Math.abs(rx) < 1e-4 && Math.abs(ry) < 1e-4 && Math.abs(rz) < 1e-4) {
    return hy;
  }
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
        const z1 = pz;
        const y2 = y1;
        const z2 = -x1 * sy + z1 * cy;
        const y3 = y2 * cx - z2 * sx;
        if (Math.abs(y3) > maxAbsY) maxAbsY = Math.abs(y3);
      }
    }
  }
  return maxAbsY;
}

export function normalizeBuild3DParts(
  rawParts: any[],
  shouldGround = true
): any[] {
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

      if (shapeType === "custom" && (!subShapes || subShapes.length === 0)) {
        shapeType = "box";
      }
      if (shapeType === "lathe" && !lathePoints) {
        shapeType = "cylinder";
      }
      if (shapeType === "tube_curve" && !curvePoints) {
        shapeType = "capsule";
      }

      const pos = toVec3(p.position || p.transform?.position, [0, 0, 0]);
      const rot = toVec3(p.rotation || p.transform?.rotation, [0, 0, 0]);
      const rawScale = toVec3(p.scale || p.transform?.scale, [2, 2, 2]);
      const scale: [number, number, number] = [
        Math.max(0.02, Math.abs(rawScale[0]) || 1),
        Math.max(0.02, Math.abs(rawScale[1]) || 1),
        Math.max(0.02, Math.abs(rawScale[2]) || 1),
      ];

      // Auto-derive scale bounding hints for tube_curve with realistic thinness for wires & delicate frames
      let finalScale = scale;
      const pNameLowerEarly = String(p.name || "").toLowerCase();
      const isWireCable = /\b(fio|wire|cabo|cable|condutor|trilha|vcc|gnd|scl|sda|rx|tx|jumper|harness|chicote)\b/.test(pNameLowerEarly);
      const isDelicateFrame = /\b(aro|haste|temple|ponte|nose_bridge|bridge|friso|trim|aleta|louver|antena|antenna|raio|spoke|wiper|limpador)\b/.test(pNameLowerEarly);
      let tubeRadius = Number.isFinite(Number(p.tubeRadius))
        ? Math.max(0.015, Number(p.tubeRadius))
        : isWireCable
          ? 0.028
          : Math.max(0.025, Math.min(scale[0], scale[1]) * 0.25);
      if (isWireCable) {
        tubeRadius = clamp(tubeRadius, 0.015, 0.045);
      } else if (isDelicateFrame && tubeRadius > 0.12) {
        tubeRadius = 0.11;
      }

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
        const isSharpElectronics = /\b(pcb|placa|board|chip|ic|pin|pino|connector|conector|lcd|oled|display|tela|screen|floor|grid|piso|parede|wall|aleta|louver|friso|trim|splitter|blade|lâmina)\b/.test(pNameLower);
        const minDim = Math.min(finalScale[0], finalScale[1], finalScale[2]);
        if (!isSharpElectronics && minDim >= 0.30) {
          shapeType = "subd_box";
        }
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
      if (Number.isFinite(Number(p.archHeight))) {
        out.archHeight = clamp(Number(p.archHeight), -5, 5);
      }
      if (Number.isFinite(Number(p.wrapDepth))) {
        out.wrapDepth = clamp(Number(p.wrapDepth), 0, 1.5);
      }
      if (Number.isFinite(Number(p.taperTop))) {
        out.taperTop = clamp(Number(p.taperTop), 0.35, 1.15);
      }
      if (Number.isFinite(Number(p.wrapAngle))) {
        out.wrapAngle = clamp(Number(p.wrapAngle), 0.1, Math.PI);
      }
      if (subShapes && subShapes.length > 0) {
        out.subShapes = subShapes;
      }
      return out;
    });

  // Gentle curvature sanity clamping so panels & fenders don't balloon unrealistically
  for (const p of normalized) {
    if (p.shapeType === "curved_panel" && p.archHeight !== undefined && p.archHeight > 0.55) {
      p.archHeight = 0.45;
    }
    if (p.shapeType === "fender_arch" && p.wrapDepth !== undefined && p.wrapDepth > 0.45) {
      p.wrapDepth = 0.35;
    }
  }

  // Deterministic Assembly Seating: eliminate floating gaps between sub-parts (joints, bolts, roofs, wings, stems)
  if (shouldGround && normalized.length >= 2) {
    const computeRotatedHalfExtents = (hx: number, hy: number, hz: number, rot: [number, number, number]): [number, number, number] => {
      const [rx, ry, rz] = rot;
      if (Math.abs(rx) < 1e-4 && Math.abs(ry) < 1e-4 && Math.abs(rz) < 1e-4) {
        return [hx, hy, hz];
      }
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
            const z1 = pz;
            const x2 = x1 * cy + z1 * sy;
            const y2 = y1;
            const z2 = -x1 * sy + z1 * cy;
            const x3 = x2;
            const y3 = y2 * cx - z2 * sx;
            const z3 = y2 * sx + z2 * cx;
            mx = Math.max(mx, Math.abs(x3));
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

    // Anchor root: part with largest horizontal footprint (chassis / baseplate)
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
    const touchTolerance = 0.08;
    const isTouchingOrOverlapping = (a: ReturnType<typeof getAABB>, b: ReturnType<typeof getAABB>) =>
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

    for (let pass = 0; pass < 10; pass++) {
      let anyMoved = false;
      for (let i = 0; i < normalized.length; i++) {
        if (connected.has(i)) continue;
        const b = boxes[i];
        const bHalfY = Math.max(0.03, (b.maxY - b.minY) / 2);
        const minHalfExtent = Math.max(0.025, Math.min((b.maxX - b.minX) / 2, bHalfY, (b.maxZ - b.minZ) / 2));
        const overlapAmt = Math.min(0.14, Math.max(0.03, minHalfExtent * 0.45));
        const nameLower = (normalized[i].name || "").toLowerCase();
        const isWheelOrFoot = /roda|pneu|wheel|tire|pé|foot|base/.test(nameLower);
        const isFenderArch = normalized[i].shapeType === "fender_arch" || /paralama|fender|wheel_arch|arco_roda/.test(nameLower);

        // Special lateral seating for fender arches so they always hug the chassis sides without floating
        if (isFenderArch) {
          const bMidX = (b.minX + b.maxX) / 2;
          let bestSideIdx = -1;
          let bestSideShiftX = 0;
          let bestAbsX = Infinity;
          for (const cIdx of connected) {
            const cb = boxes[cIdx];
            const overlapZ = b.minZ <= cb.maxZ + 0.5 && b.maxZ >= cb.minZ - 0.5;
            const overlapY = b.minY <= cb.maxY + 0.6 && b.maxY >= cb.minY - 0.6;
            if (!overlapZ || !overlapY) continue;
            const shiftX =
              bMidX >= (cb.minX + cb.maxX) / 2
                ? cb.maxX - b.minX - overlapAmt
                : cb.minX - b.maxX + overlapAmt;
            if (Math.abs(shiftX) < bestAbsX && Math.abs(shiftX) < 12.0) {
              bestAbsX = Math.abs(shiftX);
              bestSideIdx = cIdx;
              bestSideShiftX = shiftX;
            }
          }
          if (bestSideIdx !== -1 && Math.abs(bestSideShiftX) > 0.02) {
            normalized[i].position = [
              Number((normalized[i].position[0] + bestSideShiftX).toFixed(3)),
              normalized[i].position[1],
              normalized[i].position[2],
            ];
            boxes[i] = getAABB(normalized[i]);
            connected.add(i);
            anyMoved = true;
            continue;
          }
        }

        // First check if XZ overlaps a connected part strictly below it (floating roofs, glass, turrets, arms, caps)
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
          if (gapY > 0.02 && gapY < 16.0) {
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

        // Next, pull any isolated/floating sub-part directly into its nearest connected parent joint/hull
        let bestTargetIdx = -1;
        let bestDist = Infinity;
        let bestShift: [number, number, number] = [0, 0, 0];

        for (const cIdx of connected) {
          const cb = boxes[cIdx];
          const gx = b.maxX < cb.minX ? cb.minX - b.maxX : b.minX > cb.maxX ? -(b.minX - cb.maxX) : 0;
          const gy = b.maxY < cb.minY ? cb.minY - b.maxY : b.minY > cb.maxY ? -(b.minY - cb.maxY) : 0;
          const gz = b.maxZ < cb.minZ ? cb.minZ - b.maxZ : b.minZ > cb.maxZ ? -(b.minZ - cb.maxZ) : 0;
          const dist = Math.hypot(gx, gy, gz);
          if (dist < bestDist && dist < 20.0) {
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
        for (const pt of p.curvePoints) {
          minY = Math.min(minY, py + pt[1] - r);
        }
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
        p.position = [
          p.position[0],
          Number((p.position[1] + shiftY).toFixed(3)),
          p.position[2],
        ];
      }
    }
  }

  return normalized;
}

function stripJsonNoise(raw: string): string {
  // Remove trailing commas before } or ] without disturbing strings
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
      if (raw[j] === "]" || raw[j] === "}") {
        continue;
      }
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

    if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        lastCompletePartEnd = i;
      } else if (depth < 0) {
        break;
      }
    } else if (ch === "]" && depth === 0) {
      break;
    }
  }

  if (lastCompletePartEnd === -1) return null;
  const repaired = stripJsonNoise(`${prefix}${rest.slice(0, lastCompletePartEnd + 1)}\n  ]\n}`);
  try {
    return JSON.parse(repaired);
  } catch {
    return null;
  }
}

export interface StreamingPartsExtraction {
  displayReply: string;
  parts: any[];
  projectName?: string;
  replace: boolean;
  inJsonBlock: boolean;
}

export function extractStreamingPartsFromText(rawText: string): StreamingPartsExtraction {
  if (!rawText || typeof rawText !== "string") {
    return { displayReply: "", parts: [], replace: true, inJsonBlock: false };
  }

  const fenceIdx = rawText.search(/```(?:json)?/i);
  const bareJsonIdx = fenceIdx === -1 ? rawText.search(/\{\s*"(?:action|projectName|parts)"/) : -1;
  const splitIdx = fenceIdx !== -1 ? fenceIdx : bareJsonIdx;

  const displayReply = splitIdx !== -1 ? rawText.slice(0, splitIdx).trim() : rawText.trim();
  if (splitIdx === -1) {
    return { displayReply, parts: [], replace: true, inJsonBlock: false };
  }

  const jsonSection = rawText.slice(splitIdx);
  const projectMatch = jsonSection.match(/"projectName"\s*:\s*"([^"]+)"/);
  const replaceMatch = jsonSection.match(/"replace"\s*:\s*(true|false)/);
  const projectName = projectMatch?.[1]?.trim();
  const replace = replaceMatch ? replaceMatch[1] === "true" : true;

  const partsKeyMatch = jsonSection.match(/"parts"\s*:\s*\[/);
  if (!partsKeyMatch || partsKeyMatch.index === undefined) {
    return { displayReply, parts: [], projectName, replace, inJsonBlock: true };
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
          if (parsedObj && typeof parsedObj === "object") {
            rawObjects.push(parsedObj);
          }
        } catch {
          // Ignore malformed partial chunk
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

export interface ExtractedActionJson {
  data: any;
  fullMatch?: string;
}

export function extractActionJsonFromReply(replyText: string): ExtractedActionJson | null {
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

  // 1) Check ALL fenced blocks (closed or unclosed) and prioritize one with action/parts
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)(?:```|$)/gi;
  let match: RegExpExecArray | null;
  let firstParsed: ExtractedActionJson | null = null;
  while ((match = fenceRegex.exec(replyText)) !== null) {
    const inner = (match[1] || "").trim();
    if (!inner.startsWith("{")) continue;
    const data = tryParseCandidate(inner);
    if (data && typeof data === "object") {
      if (!data.action && Array.isArray(data.parts) && data.parts.length > 0) {
        data.action = "build_3d";
      }
      if (data.action === "build_3d" || data.action === "autocomplete" || Array.isArray(data.parts)) {
        return { data, fullMatch: match[0] };
      }
      if (!firstParsed) firstParsed = { data, fullMatch: match[0] };
    }
  }

  // 2) Fallback: unfenced bare JSON starting with action/projectName/parts
  const actionIdx = replyText.search(/\{\s*"(?:action|projectName|parts)"/);
  if (actionIdx !== -1) {
    const rawSlice = replyText.slice(actionIdx).trim();
    const data = tryParseCandidate(rawSlice);
    if (data && typeof data === "object") {
      if (!data.action && Array.isArray(data.parts) && data.parts.length > 0) {
        data.action = "build_3d";
      }
      return { data, fullMatch: rawSlice };
    }
  }

  return firstParsed;
}
