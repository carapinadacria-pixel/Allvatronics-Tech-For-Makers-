import { Point, SchemaElement, ComponentEntity, WireEntity, PcbElement, PcbComponentEntity, TraceEntity, PcbBoardEntity } from "../types";
import { getComponentPins, getPcbComponentPins } from "./pinmap";
import { snapToGrid } from "./utils";
import { astarRoute } from "./astar";

export interface PinConnectionSpec {
  fromComp: string;
  fromPin: number | string;
  toComp: string;
  toPin: number | string;
  wireColor?: string;
}

function resolvePinIndex(pinRef: number | string | undefined, pinCount: number): number {
  if (pinCount <= 0) return 0;
  if (typeof pinRef === "number" && Number.isFinite(pinRef)) {
    return Math.min(Math.max(0, Math.round(pinRef)), pinCount - 1);
  }
  const s = String(pinRef ?? "").trim().toLowerCase();
  if (!s) return 0;
  if (s === "+" || s === "vcc" || s === "vin" || s === "a" || s === "anode" || s === "in") return 0;
  if (s === "-" || s === "gnd" || s === "k" || s === "cathode" || s === "out") return pinCount - 1;
  const numMatch = s.match(/\d+/);
  if (numMatch) {
    const n = parseInt(numMatch[0], 10);
    // Pin numbers in schematics are often 1-based ("pino 1", "pino 2")
    const idx = n >= 1 && n <= pinCount ? n - 1 : n;
    return Math.min(Math.max(0, idx), pinCount - 1);
  }
  return 0;
}

export interface CircuitAlignmentOptions {
  boardShape?: "rect" | "circle" | "triangle" | "custom";
  boardColor?: string;
  traceColor?: string;
  gridSnap?: number;
  pinConnections?: PinConnectionSpec[];
}

/**
 * Computes strictly orthogonal (Manhattan 90-degree) line points between two terminals.
 * Never allows diagonal lines across schematic symbols.
 */
export function getCleanOrthogonalWire(p1: Point, p2: Point, preferHorizontalFirst = true): Point[] {
  const pStart = { x: Math.round(p1.x), y: Math.round(p1.y) };
  const pEnd = { x: Math.round(p2.x), y: Math.round(p2.y) };

  // Already horizontal or vertical
  if (Math.abs(pStart.x - pEnd.x) < 3) {
    return [pStart, { x: pStart.x, y: pEnd.y }];
  }
  if (Math.abs(pStart.y - pEnd.y) < 3) {
    return [pStart, { x: pEnd.x, y: pStart.y }];
  }

  if (preferHorizontalFirst) {
    return [pStart, { x: pEnd.x, y: pStart.y }, pEnd];
  } else {
    return [pStart, { x: pStart.x, y: pEnd.y }, pEnd];
  }
}

/**
 * Computes professional 45-degree (octilinear chamfer) routing points for PCB copper traces.
 * Conforms to industry IPC PCB routing standards with mitred 45-degree bends.
 */
export function getProfessional45Trace(p1: Point, p2: Point): Point[] {
  const pStart = { x: Math.round(p1.x), y: Math.round(p1.y) };
  const pEnd = { x: Math.round(p2.x), y: Math.round(p2.y) };

  const dx = pEnd.x - pStart.x;
  const dy = pEnd.y - pStart.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  // Directly aligned on horizontal or vertical
  if (absDx < 4) return [pStart, { x: pStart.x, y: pEnd.y }];
  if (absDy < 4) return [pStart, { x: pEnd.x, y: pStart.y }];

  // Already a clean 45-degree line
  if (Math.abs(absDx - absDy) < 4) {
    return [pStart, pEnd];
  }

  const sx = Math.sign(dx);
  const sy = Math.sign(dy);

  if (absDx > absDy) {
    // Chamfer 45-degree first, then horizontal run
    const chamferDist = absDy;
    const mid1 = {
      x: pStart.x + chamferDist * sx,
      y: pStart.y + chamferDist * sy,
    };
    return [pStart, mid1, pEnd];
  } else {
    // Chamfer 45-degree first, then vertical run
    const chamferDist = absDx;
    const mid1 = {
      x: pStart.x + chamferDist * sx,
      y: pStart.y + chamferDist * sy,
    };
    return [pStart, mid1, pEnd];
  }
}

/**
 * Categorizes a schematic component into functional circuit role for automated topological placement
 */
function getComponentCategory(type: string): "source" | "input" | "active" | "passive" | "load" | "ground" {
  const t = (type || "").toLowerCase();
  if (t === "ground") return "ground";
  if (t.includes("battery") || t.includes("power") || t.includes("source") || t.includes("usb")) return "source";
  if (t.includes("switch") || t.includes("button") || t.includes("potentiometer") || t.includes("key")) return "input";
  if (t.includes("arduino") || t.includes("esp") || t.includes("ic") || t.includes("timer") || t.includes("opamp") || t.includes("transistor") || t.includes("mosfet") || t.includes("gate")) return "active";
  if (t.includes("resistor") || t.includes("capacitor") || t.includes("diode") || t.includes("inductor")) return "passive";
  if (t.includes("lamp") || t.includes("led") || t.includes("buzzer") || t.includes("speaker") || t.includes("motor") || t.includes("oled") || t.includes("segment") || t.includes("relay")) return "load";
  return "passive";
}

/**
 * Checks if the converted schematic elements need topological layout (e.g. if they overlap,
 * are clustered at top-left, or are missing coordinates).
 */
function needsTopologicalLayout(components: ComponentEntity[]): boolean {
  if (components.length <= 1) return false;

  let hasZeroPos = false;
  let hasOverlap = false;

  for (let i = 0; i < components.length; i++) {
    const c1 = components[i];
    const x1 = c1.x ?? 0;
    const y1 = c1.y ?? 0;

    if (x1 < 80 || y1 < 80) {
      hasZeroPos = true;
      break;
    }

    for (let j = i + 1; j < components.length; j++) {
      const c2 = components[j];
      const x2 = c2.x ?? 0;
      const y2 = c2.y ?? 0;
      const dist = Math.hypot(x1 - x2, y1 - y2);
      if (dist < 90) {
        hasOverlap = true;
        break;
      }
    }
    if (hasOverlap) break;
  }

  return hasZeroPos || hasOverlap;
}

/**
 * Automatically places schematic components in a clean, professional, non-overlapping signal flow:
 * [Sources] -> [Switches/Inputs] -> [Active/Passives] -> [Loads/Outputs]
 * Wraps cleanly onto a second rail if needed so symbols never crowd.
 */
function applyTopologicalSchematicLayout(rawComponents: ComponentEntity[]): ComponentEntity[] {
  const roleWeights: Record<string, number> = {
    source: 1,
    input: 2,
    active: 3,
    passive: 4,
    load: 5,
    ground: 6,
  };

  const sorted = [...rawComponents].sort((a, b) => {
    const rA = roleWeights[getComponentCategory(a.componentType)] || 3;
    const rB = roleWeights[getComponentCategory(b.componentType)] || 3;
    return rA - rB;
  });

  const sources = sorted.filter(c => getComponentCategory(c.componentType) === "source");
  const grounds = sorted.filter(c => getComponentCategory(c.componentType) === "ground");
  const others = sorted.filter(c => {
    const cat = getComponentCategory(c.componentType);
    return cat !== "source" && cat !== "ground";
  });

  const result: ComponentEntity[] = [];

  let startX = 200;
  const mainY = 210;
  const secondRowY = 360;
  const returnY = 410;

  if (sources.length > 0) {
    sources.forEach((src, idx) => {
      result.push({
        ...src,
        x: snapToGrid(startX),
        y: snapToGrid(mainY + 110 + idx * 120),
        rotation: 0,
      });
    });
    startX += 150;
  }

  const maxPerRow = Math.max(4, Math.ceil(others.length / 2));
  others.forEach((comp, idx) => {
    const cat = getComponentCategory(comp.componentType);
    const col = idx < maxPerRow ? idx : idx - maxPerRow;
    const row = idx < maxPerRow ? 0 : 1;
    const rowX = startX + col * (cat === "passive" ? 135 : 155);
    const rowY = row === 0 ? mainY : secondRowY;

    result.push({
      ...comp,
      x: snapToGrid(rowX),
      y: snapToGrid(rowY),
      rotation: 0,
    });
  });

  grounds.forEach((gnd, idx) => {
    result.push({
      ...gnd,
      x: snapToGrid(220 + idx * 160),
      y: snapToGrid(returnY),
      rotation: 0,
    });
  });

  return result;
}

/**
 * Comprehensive alignment & auto-route engine for converted circuits (from Allva AI Photo Converter).
 * Uses A* obstacle-avoiding routing for both orthogonal schematic wires and dual-layer (top red / bottom blue) PCB traces.
 */
export function alignAndRouteConvertedCircuit(
  elements: SchemaElement[],
  pcbElements: PcbElement[],
  options: CircuitAlignmentOptions = {}
): { elements: SchemaElement[]; pcbElements: PcbElement[] } {
  const {
    boardShape = "rect",
    boardColor = "#105232",
    traceColor = "#ef4444",
    pinConnections = [],
  } = options;

  const safeElements = Array.isArray(elements) ? elements.filter((el): el is SchemaElement => Boolean(el && typeof el === "object")) : [];
  const safePcbElements = Array.isArray(pcbElements) ? pcbElements.filter((el): el is PcbElement => Boolean(el && typeof el === "object")) : [];

  // ==========================================
  // PART 1: SCHEMATIC ALIGNMENT & WIRE SNAPPING
  // ==========================================
  const rawComponents = safeElements.filter(
    (el): el is ComponentEntity => el.type === "component"
  );
  const rawWires = safeElements.filter(
    (el): el is WireEntity => el.type === "wire"
  );

  let alignedComponents: ComponentEntity[] = [];

  // Detect if components need complete topological layout or simple grid snapping
  if (needsTopologicalLayout(rawComponents)) {
    alignedComponents = applyTopologicalSchematicLayout(rawComponents);
  } else {
    // Normal grid snap & margin adjustment
    let minCompX = Infinity;
    let minCompY = Infinity;
    rawComponents.forEach((c) => {
      minCompX = Math.min(minCompX, c.x ?? 0);
      minCompY = Math.min(minCompY, c.y ?? 0);
    });

    const offsetX = minCompX < 120 ? 180 - minCompX : 0;
    const offsetY = minCompY < 120 ? 160 - minCompY : 0;

    alignedComponents = rawComponents.map((c) => {
      const x = snapToGrid((c.x || 0) + offsetX);
      const y = snapToGrid((c.y || 0) + offsetY);
      return {
        ...c,
        x,
        y,
        rotation: c.rotation || 0,
      };
    });
  }

  // Build a lookup table of world pin coordinates for every schematic component
  interface WorldPin {
    compId: string;
    compName: string;
    pinIndex: number;
    x: number;
    y: number;
  }
  const allWorldPins: WorldPin[] = [];
  alignedComponents.forEach((comp) => {
    const localPins = getComponentPins(comp);
    const rad = ((comp.rotation || 0) * Math.PI) / 180;
    localPins.forEach((p, idx) => {
      const wx = Math.round(comp.x + p.x * Math.cos(rad) - p.y * Math.sin(rad));
      const wy = Math.round(comp.y + p.x * Math.sin(rad) + p.y * Math.cos(rad));
      allWorldPins.push({
        compId: comp.id,
        compName: comp.name || comp.id,
        pinIndex: idx,
        x: wx,
        y: wy,
      });
    });
  });

  const findNearestPin = (pt: Point, maxDist = 90): WorldPin | null => {
    let nearest: WorldPin | null = null;
    let minDist = maxDist;
    for (const wp of allWorldPins) {
      const d = Math.hypot(wp.x - pt.x, wp.y - pt.y);
      if (d < minDist) {
        minDist = d;
        nearest = wp;
      }
    }
    return nearest;
  };

  // Process and align all wires orthogonally
  const alignedWires: WireEntity[] = [];
  const connectedPinPairs = new Set<string>();
  const usedWireIds = new Set<string>();
  const uniqueWireId = (preferred: string): string => {
    const base = (preferred || "wire").trim() || "wire";
    let candidate = base;
    let suffix = 1;
    while (usedWireIds.has(candidate)) {
      candidate = `${base}_${suffix++}`;
    }
    usedWireIds.add(candidate);
    return candidate;
  };

  // Helper: route schematic orthogonal wires around other component bodies using A*
  const schematicTraceLines: { p1: Point; p2: Point }[] = [];
  const routeSchematicOrthogonalAStar = (pStart: Point, pEnd: Point, excludeCompIds: string[] = []): Point[] => {
    const obstacles: any = alignedComponents
      .filter((c) => !excludeCompIds.includes(c.id))
      .map((c) => ({ x: c.x, y: c.y, width: 42, height: 42 }));
    obstacles.traceLines = schematicTraceLines;
    const pts = astarRoute(pStart, pEnd, obstacles, 10, "orthogonal");
    const validPts = pts && pts.length >= 2 ? pts : getCleanOrthogonalWire(pStart, pEnd, Math.abs(pEnd.x - pStart.x) >= Math.abs(pEnd.y - pStart.y));
    for (let k = 0; k < validPts.length - 1; k++) {
      schematicTraceLines.push({ p1: validPts[k], p2: validPts[k + 1] });
    }
    return validPts;
  };

  // First route any explicit AI pinConnections with exact terminal coordinates
  if (Array.isArray(pinConnections) && pinConnections.length > 0 && alignedComponents.length >= 2) {
    const resolveComp = (ref: string) => {
      const r = (ref || "").trim().toLowerCase();
      return (
        alignedComponents.find((c) => (c.id || "").toLowerCase() === r) ||
        alignedComponents.find((c) => (c.name || "").trim().toLowerCase() === r) ||
        alignedComponents.find((c) => (c.name || "").toLowerCase().includes(r))
      );
    };

    pinConnections.forEach((conn, idx) => {
      const cFrom = resolveComp(conn.fromComp);
      const cTo = resolveComp(conn.toComp);
      if (!cFrom || !cTo || cFrom.id === cTo.id) return;

      const pinsA = getComponentPins(cFrom);
      const pinsB = getComponentPins(cTo);
      const pinIdxA = resolvePinIndex(conn.fromPin, pinsA.length);
      const pinIdxB = resolvePinIndex(conn.toPin, pinsB.length);

      const radA = ((cFrom.rotation || 0) * Math.PI) / 180;
      const radB = ((cTo.rotation || 0) * Math.PI) / 180;

      const pA = {
        x: Math.round(cFrom.x + (pinsA[pinIdxA]?.x || 0) * Math.cos(radA) - (pinsA[pinIdxA]?.y || 0) * Math.sin(radA)),
        y: Math.round(cFrom.y + (pinsA[pinIdxA]?.x || 0) * Math.sin(radA) + (pinsA[pinIdxA]?.y || 0) * Math.cos(radA)),
      };
      const pB = {
        x: Math.round(cTo.x + (pinsB[pinIdxB]?.x || 0) * Math.cos(radB) - (pinsB[pinIdxB]?.y || 0) * Math.sin(radB)),
        y: Math.round(cTo.y + (pinsB[pinIdxB]?.x || 0) * Math.sin(radB) + (pinsB[pinIdxB]?.y || 0) * Math.cos(radB)),
      };

      const key1 = `${cFrom.id}_${pinIdxA}-${cTo.id}_${pinIdxB}`;
      const key2 = `${cTo.id}_${pinIdxB}-${cFrom.id}_${pinIdxA}`;
      if (connectedPinPairs.has(key1) || connectedPinPairs.has(key2)) return;
      connectedPinPairs.add(key1);

      if (pA.x === pB.x && pA.y === pB.y) return;

      const fromPinStr = String(conn.fromPin || "").toLowerCase();
      const toPinStr = String(conn.toPin || "").toLowerCase();
      const autoColor =
        conn.wireColor ||
        (fromPinStr.includes("gnd") || toPinStr.includes("gnd") || fromPinStr === "-" || toPinStr === "-"
          ? "#94a3b8"
          : fromPinStr.includes("vcc") || toPinStr.includes("vcc") || fromPinStr === "+" || toPinStr === "+"
          ? "#ef4444"
          : "#4ade80");

      alignedWires.push({
        id: uniqueWireId(`net_wire_${idx}`),
        type: "wire",
        points: routeSchematicOrthogonalAStar(pA, pB, [cFrom.id, cTo.id]),
        color: autoColor,
        width: 2,
      });
    });
  }

  rawWires.forEach((w) => {
    // Skip wires already generated by a previous alignment pass when pinConnections already routed them
    if (
      alignedWires.length > 0 &&
      typeof w.id === "string" &&
      (w.id.startsWith("net_wire_") || w.id.startsWith("auto_wire_"))
    ) {
      return;
    }
    if (!w.points || w.points.length < 2) return;
    const startRaw = w.points[0];
    const endRaw = w.points[w.points.length - 1];

    // Snap to nearest actual component pin
    const nearestStart = findNearestPin(startRaw);
    const nearestEnd = findNearestPin(endRaw);

    const pStart: Point = nearestStart
      ? { x: nearestStart.x, y: nearestStart.y }
      : { x: snapToGrid(startRaw.x), y: snapToGrid(startRaw.y) };
    const pEnd: Point = nearestEnd
      ? { x: nearestEnd.x, y: nearestEnd.y }
      : { x: snapToGrid(endRaw.x), y: snapToGrid(endRaw.y) };

    // Avoid zero-length wire
    if (pStart.x === pEnd.x && pStart.y === pEnd.y) return;

    if (nearestStart && nearestEnd) {
      const key1 = `${nearestStart.compId}_${nearestStart.pinIndex}-${nearestEnd.compId}_${nearestEnd.pinIndex}`;
      const key2 = `${nearestEnd.compId}_${nearestEnd.pinIndex}-${nearestStart.compId}_${nearestStart.pinIndex}`;
      if (connectedPinPairs.has(key1) || connectedPinPairs.has(key2)) return;
      connectedPinPairs.add(key1);
    }

    const excludeIds = [nearestStart?.compId, nearestEnd?.compId].filter((id): id is string => Boolean(id));
    alignedWires.push({
      ...w,
      id: uniqueWireId(w.id),
      points: routeSchematicOrthogonalAStar(pStart, pEnd, excludeIds),
      color: w.color || "#4ade80",
      width: w.width || 2,
    });
  });

  // If wires were missing or incomplete (e.g. AI did not generate wires, or layout was reset),
  // automatically create a pristine, closed circuit loop when no explicit pinConnections exist.
  if (pinConnections.length === 0 && alignedWires.length < Math.max(1, alignedComponents.length - 1) && alignedComponents.length >= 2) {
    alignedWires.length = 0; // Fresh clean wiring

    // Separate power source and circuit chain
    const sourceComp = alignedComponents.find(c => getComponentCategory(c.componentType) === "source") || alignedComponents[0];
    const chainComps = alignedComponents.filter(c => c.id !== sourceComp.id);

    if (chainComps.length > 0) {
      const srcPins = getComponentPins(sourceComp);
      const srcRad = ((sourceComp.rotation || 0) * Math.PI) / 180;

      // Positive / Pin 0 world coordinate
      const srcPositive = {
        x: Math.round(sourceComp.x + (srcPins[0]?.x || 0) * Math.cos(srcRad) - (srcPins[0]?.y || 0) * Math.sin(srcRad)),
        y: Math.round(sourceComp.y + (srcPins[0]?.x || 0) * Math.sin(srcRad) + (srcPins[0]?.y || 0) * Math.cos(srcRad)),
      };

      // Negative / Return Pin (usually last pin, e.g. pin 1 for battery)
      const srcNegative = {
        x: Math.round(sourceComp.x + (srcPins[srcPins.length - 1]?.x || 0) * Math.cos(srcRad) - (srcPins[srcPins.length - 1]?.y || 0) * Math.sin(srcRad)),
        y: Math.round(sourceComp.y + (srcPins[srcPins.length - 1]?.x || 0) * Math.sin(srcRad) + (srcPins[srcPins.length - 1]?.y || 0) * Math.cos(srcRad)),
      };

      // 1. Source positive -> First chain component
      const firstComp = chainComps[0];
      const firstPins = getComponentPins(firstComp);
      const firstRad = ((firstComp.rotation || 0) * Math.PI) / 180;
      const firstIn = {
        x: Math.round(firstComp.x + (firstPins[0]?.x || 0) * Math.cos(firstRad) - (firstPins[0]?.y || 0) * Math.sin(firstRad)),
        y: Math.round(firstComp.y + (firstPins[0]?.x || 0) * Math.sin(firstRad) + (firstPins[0]?.y || 0) * Math.cos(firstRad)),
      };

      alignedWires.push({
        id: "auto_wire_start",
        type: "wire",
        points: getCleanOrthogonalWire(srcPositive, firstIn, false),
        color: "#4ade80",
        width: 2,
      });

      // 2. Cascade through chain components
      for (let i = 0; i < chainComps.length - 1; i++) {
        const c1 = chainComps[i];
        const c2 = chainComps[i + 1];
        const p1s = getComponentPins(c1);
        const p2s = getComponentPins(c2);
        const r1 = ((c1.rotation || 0) * Math.PI) / 180;
        const r2 = ((c2.rotation || 0) * Math.PI) / 180;

        const pOut = {
          x: Math.round(c1.x + (p1s[p1s.length - 1]?.x || 0) * Math.cos(r1) - (p1s[p1s.length - 1]?.y || 0) * Math.sin(r1)),
          y: Math.round(c1.y + (p1s[p1s.length - 1]?.x || 0) * Math.sin(r1) + (p1s[p1s.length - 1]?.y || 0) * Math.cos(r1)),
        };
        const pIn = {
          x: Math.round(c2.x + (p2s[0]?.x || 0) * Math.cos(r2) - (p2s[0]?.y || 0) * Math.sin(r2)),
          y: Math.round(c2.y + (p2s[0]?.x || 0) * Math.sin(r2) + (p2s[0]?.y || 0) * Math.cos(r2)),
        };

        alignedWires.push({
          id: `auto_wire_${i}`,
          type: "wire",
          points: getCleanOrthogonalWire(pOut, pIn, true),
          color: "#4ade80",
          width: 2,
        });
      }

      // 3. Last chain component -> Source negative (return loop along bottom)
      const lastComp = chainComps[chainComps.length - 1];
      const lastPins = getComponentPins(lastComp);
      const lastRad = ((lastComp.rotation || 0) * Math.PI) / 180;
      const lastOut = {
        x: Math.round(lastComp.x + (lastPins[lastPins.length - 1]?.x || 0) * Math.cos(lastRad) - (lastPins[lastPins.length - 1]?.y || 0) * Math.sin(lastRad)),
        y: Math.round(lastComp.y + (lastPins[lastPins.length - 1]?.x || 0) * Math.sin(lastRad) + (lastPins[lastPins.length - 1]?.y || 0) * Math.cos(lastRad)),
      };

      const returnRailY = Math.max(sourceComp.y + 40, 380);
      const returnPoints: Point[] = [
        lastOut,
        { x: lastOut.x, y: returnRailY },
        { x: srcNegative.x, y: returnRailY },
        srcNegative,
      ];

      alignedWires.push({
        id: "auto_wire_return",
        type: "wire",
        points: returnPoints,
        color: "#4ade80",
        width: 2,
      });
    }
  }

  // ==========================================
  // PART 2: PCB COMPONENTS ALIGNMENT & BOARD FRAMING
  // ==========================================
  const rawPcbComponents = safePcbElements.filter(
    (el): el is PcbComponentEntity => el.type === "pcb_component"
  );
  const rawTraces = safePcbElements.filter(
    (el): el is TraceEntity => el.type === "trace"
  );

  // Helper: map schematic component to accurate native PCB footprint in pcbPinMap
  const mapSchematicToPcbFootprint = (st: string): string => {
    const s = (st || "").toLowerCase().trim();
    if (s === "arduino_uno" || s.includes("arduino")) return "arduino_uno";
    if (s === "esp32s3") return "esp32s3";
    if (s === "esp32_cam") return "esp32_cam";
    if (s === "xiao_esp32_sense" || s.includes("xiao")) return "xiao_esp32_sense";
    if (s === "esp32") return "esp32";
    if (s === "esp8266") return "esp8266";
    if (s === "stm32_bluepill" || s.includes("stm32")) return "stm32_bluepill";
    if (s.includes("raspberry")) return "raspberry_pi";
    if (s.includes("battery_9v") || s === "battery") return "battery_9v";
    if (s === "cr2032") return "cr2032";
    if (s === "lamp") return "lamp";
    if (s === "switch" || s === "pushbutton") return "switch";
    if (s === "resistor") return "resistor";
    if (s === "capacitor_elec") return "capacitor_elec";
    if (s === "capacitor") return "capacitor";
    if (s === "inductor") return "inductor";
    if (s === "zener_diode") return "zener_diode";
    if (s === "diode") return "diode";
    if (s === "led") return "led";
    if (s === "timer555") return "timer555";
    if (s === "opamp") return "opamp";
    if (s === "attiny85") return "attiny85";
    if (s.includes("ic")) return "dip8";
    if (s === "transistor_pnp" || s === "transistor" || s === "mosfet" || s === "mosfet_p") return "to220";
    if (s === "oled") return "oled";
    if (s === "seven_segment") return "seven_segment";
    if (s === "usb_c") return "usb_c";
    if (s === "micro_usb") return "micro_usb";
    if (s === "buzzer" || s === "speaker") return "buzzer";
    if (s === "motor") return "motor";
    if (s === "servo_motor") return "servo_motor";
    if (s === "stepper_motor") return "stepper_motor";
    if (s === "relay_module") return "relay_module";
    if (s === "relay") return "relay";
    if (s === "potentiometer") return "potentiometer";
    if (s === "ldr") return "ldr";
    if (s === "ntc") return "ntc";
    if (s === "crystal") return "crystal";
    if (s === "hc05") return "hc05";
    if (s === "dht11") return "dht11";
    if (s.includes("gas")) return "gas_sensor_pcb";
    if (s.includes("accel")) return "accelerometer_pcb";
    if (s.includes("gps")) return "gps_pcb";
    if (s.includes("ultrasonic")) return "ultrasonic";
    if (
      s === "multimeter" ||
      s === "digital_multimeter" ||
      s === "voltmeter" ||
      s === "ammeter" ||
      s === "oscilloscope" ||
      s === "ac_source" ||
      s === "dc_source" ||
      s === "powersupply" ||
      s.includes("source")
    ) {
      return "terminal_block";
    }
    if (s === "photodiode") return "photodiode";
    if (s === "phototransistor") return "phototransistor";
    if (s.includes("ground")) return "pad";
    return "pinheader";
  };

  const alignedPcbComponents: PcbComponentEntity[] = [];

  if (rawPcbComponents.length >= alignedComponents.length && rawPcbComponents.length > 0) {
    // PCB components provided - normalize footprints and space out with routing channels
    rawPcbComponents.forEach((pcbComp, idx) => {
      let compType = pcbComp.componentType;
      const matchingSch = alignedComponents.find(
        (c) => (c.name && c.name === pcbComp.name) || c.id === pcbComp.id || `pcb_${c.id}` === pcbComp.id
      );
      if ((!compType || compType === "pad") && matchingSch) {
        compType = mapSchematicToPcbFootprint(matchingSch.componentType) as any;
      }

      let x = snapToGrid(pcbComp.x || 240 + (idx % 4) * 110);
      let y = snapToGrid(pcbComp.y || 220 + Math.floor(idx / 4) * 100);

      if (x < 160) x += 160;
      if (y < 160) y += 140;

      alignedPcbComponents.push({
        ...pcbComp,
        x,
        y,
        rotation: pcbComp.rotation || 0,
        componentType: compType || "pad",
        layer: pcbComp.layer || "top",
      });
    });
  } else {
    // Generate PCB components synchronized with aligned schematic components in a compact grid
    const cols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(Math.max(1, alignedComponents.length)))));
    const originX = 240;
    const originY = 220;

    alignedComponents.forEach((schComp, idx) => {
      const pcbType = mapSchematicToPcbFootprint(schComp.componentType);
      const col = idx % cols;
      const row = Math.floor(idx / cols);

      alignedPcbComponents.push({
        id: `pcb_${schComp.id || idx}`,
        type: "pcb_component",
        componentType: pcbType as any,
        name: schComp.name || `COMP_${idx + 1}`,
        value: schComp.value,
        x: snapToGrid(originX + col * 115),
        y: snapToGrid(originY + row * 105),
        rotation: 0,
        layer: "top",
      });
    });
  }

  // Ensure PCB components have clean clearance (>= 85px) so A* has wide routing channels
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < alignedPcbComponents.length; i++) {
      for (let j = i + 1; j < alignedPcbComponents.length; j++) {
        const c1 = alignedPcbComponents[i];
        const c2 = alignedPcbComponents[j];
        const dist = Math.hypot(c1.x - c2.x, c1.y - c2.y);
        if (dist < 85) {
          c2.x = snapToGrid(c1.x + 100);
          if (c2.x > 680) {
            c2.x = snapToGrid(c1.x);
            c2.y = snapToGrid(c1.y + 95);
          }
        }
      }
    }
  }

  // ==========================================
  // PART 3: APP-STANDARD A* DUAL-LAYER PCB TRACE ROUTING
  // (Top Layer = Red #ef4444, Bottom Layer = Blue #3b82f6)
  // ==========================================
  interface PcbWorldPin {
    compId: string;
    compName: string;
    pinIndex: number;
    x: number;
    y: number;
  }
  const allPcbPins: PcbWorldPin[] = [];
  alignedPcbComponents.forEach((comp) => {
    const localPins = getPcbComponentPins(comp);
    const rad = ((comp.rotation || 0) * Math.PI) / 180;
    localPins.forEach((p, idx) => {
      const wx = Math.round(comp.x + p.x * Math.cos(rad) - p.y * Math.sin(rad));
      const wy = Math.round(comp.y + p.x * Math.sin(rad) + p.y * Math.cos(rad));
      allPcbPins.push({
        compId: comp.id,
        compName: comp.name || comp.id,
        pinIndex: idx,
        x: wx,
        y: wy,
      });
    });
  });

  const findNearestPcbPin = (pt: Point, maxDist = 95): PcbWorldPin | null => {
    let nearest: PcbWorldPin | null = null;
    let minDist = maxDist;
    for (const wp of allPcbPins) {
      const d = Math.hypot(wp.x - pt.x, wp.y - pt.y);
      if (d < minDist) {
        minDist = d;
        nearest = wp;
      }
    }
    return nearest;
  };

  const alignedTraces: TraceEntity[] = [];
  const connectedPcbPairs = new Set<string>();
  const topTraceLines: { p1: Point; p2: Point }[] = [];
  const bottomTraceLines: { p1: Point; p2: Point }[] = [];

  const routePcbTraceWithAStar = (
    p1: Point,
    p2: Point,
    preferredLayer: "top" | "bottom",
    excludeCompIds: string[] = []
  ): { points: Point[]; layer: "top" | "bottom" } => {
    const baseObstacles = alignedPcbComponents
      .filter((c) => !excludeCompIds.includes(c.id))
      .map((c) => ({ x: c.x, y: c.y, width: 22, height: 22 }));

    const runOnLayer = (layer: "top" | "bottom") => {
      const obs: any = baseObstacles.map((o) => ({ ...o }));
      obs.traceLines = layer === "top" ? topTraceLines : bottomTraceLines;
      return astarRoute(p1, p2, obs, 5, "pcb");
    };

    let chosenLayer: "top" | "bottom" = preferredLayer;
    let pts = runOnLayer(preferredLayer);

    // If preferred layer is heavily congested or fell back to direct line over existing trace, check alternate layer
    const activeLines = preferredLayer === "top" ? topTraceLines : bottomTraceLines;
    if (pts.length <= 3 && activeLines.length > 0) {
      const altLayer: "top" | "bottom" = preferredLayer === "top" ? "bottom" : "top";
      const altPts = runOnLayer(altLayer);
      if (altPts.length >= 2) {
        const altLines = altLayer === "top" ? topTraceLines : bottomTraceLines;
        if (altLines.length < activeLines.length) {
          chosenLayer = altLayer;
          pts = altPts;
        }
      }
    }

    const finalPts = pts && pts.length >= 2 ? pts : getProfessional45Trace(p1, p2);
    const targetLines = chosenLayer === "top" ? topTraceLines : bottomTraceLines;
    for (let k = 0; k < finalPts.length - 1; k++) {
      targetLines.push({ p1: finalPts[k], p2: finalPts[k + 1] });
    }
    return { points: finalPts, layer: chosenLayer };
  };

  if (Array.isArray(pinConnections) && pinConnections.length > 0 && alignedPcbComponents.length >= 2) {
    const resolvePcbComp = (ref: string) => {
      const r = (ref || "").trim().toLowerCase();
      return (
        alignedPcbComponents.find((c) => (c.id || "").toLowerCase() === r || (c.id || "").toLowerCase() === `pcb_${r}`) ||
        alignedPcbComponents.find((c) => (c.name || "").trim().toLowerCase() === r) ||
        alignedPcbComponents.find((c) => (c.name || "").toLowerCase().includes(r))
      );
    };

    pinConnections.forEach((conn, i) => {
      const cA = resolvePcbComp(conn.fromComp);
      const cB = resolvePcbComp(conn.toComp);
      if (!cA || !cB || cA.id === cB.id) return;

      const pinsA = getPcbComponentPins(cA);
      const pinsB = getPcbComponentPins(cB);
      const pIdxA = resolvePinIndex(conn.fromPin, pinsA.length);
      const pIdxB = resolvePinIndex(conn.toPin, pinsB.length);

      const radA = ((cA.rotation || 0) * Math.PI) / 180;
      const radB = ((cB.rotation || 0) * Math.PI) / 180;

      const p1 = {
        x: Math.round(cA.x + (pinsA[pIdxA]?.x || 0) * Math.cos(radA) - (pinsA[pIdxA]?.y || 0) * Math.sin(radA)),
        y: Math.round(cA.y + (pinsA[pIdxA]?.x || 0) * Math.sin(radA) + (pinsA[pIdxA]?.y || 0) * Math.cos(radA)),
      };
      const p2 = {
        x: Math.round(cB.x + (pinsB[pIdxB]?.x || 0) * Math.cos(radB) - (pinsB[pIdxB]?.y || 0) * Math.sin(radB)),
        y: Math.round(cB.y + (pinsB[pIdxB]?.x || 0) * Math.sin(radB) + (pinsB[pIdxB]?.y || 0) * Math.cos(radB)),
      };

      const k1 = `${cA.id}_${pIdxA}-${cB.id}_${pIdxB}`;
      const k2 = `${cB.id}_${pIdxB}-${cA.id}_${pIdxA}`;
      if (connectedPcbPairs.has(k1) || connectedPcbPairs.has(k2)) return;
      connectedPcbPairs.add(k1);

      if (p1.x === p2.x && p1.y === p2.y) return;
      const pinLabels = `${conn.fromPin || ""} ${conn.toPin || ""}`.toLowerCase();
      const isGroundOrReturn = pinLabels.includes("gnd") || pinLabels.includes("-") || pinLabels.includes("k");
      const preferredLayer: "top" | "bottom" = isGroundOrReturn ? "bottom" : i % 2 === 0 ? "top" : "bottom";
      const routed = routePcbTraceWithAStar(p1, p2, preferredLayer, [cA.id, cB.id]);

      alignedTraces.push({
        id: `net_trace_${i}`,
        type: "trace",
        points: routed.points,
        layer: routed.layer,
        width: isGroundOrReturn ? 4 : 3.5,
      });
    });
  }

  if (alignedTraces.length === 0 && rawTraces.length >= alignedPcbComponents.length - 1 && rawTraces.length > 0) {
    rawTraces.forEach((tr, i) => {
      if (!tr.points || tr.points.length < 2) return;
      const startRaw = tr.points[0];
      const endRaw = tr.points[tr.points.length - 1];

      const nearestStart = findNearestPcbPin(startRaw);
      const nearestEnd = findNearestPcbPin(endRaw);

      const pStart = nearestStart ? { x: nearestStart.x, y: nearestStart.y } : { x: snapToGrid(startRaw.x), y: snapToGrid(startRaw.y) };
      const pEnd = nearestEnd ? { x: nearestEnd.x, y: nearestEnd.y } : { x: snapToGrid(endRaw.x), y: snapToGrid(endRaw.y) };

      if (pStart.x === pEnd.x && pStart.y === pEnd.y) return;

      const preferredLayer: "top" | "bottom" = tr.layer === "bottom" || tr.layer === "top" ? tr.layer : (i % 2 === 0 ? "top" : "bottom");
      const excludeIds = [nearestStart?.compId, nearestEnd?.compId].filter((id): id is string => Boolean(id));
      const routed = routePcbTraceWithAStar(pStart, pEnd, preferredLayer, excludeIds);

      alignedTraces.push({
        ...tr,
        points: routed.points,
        layer: routed.layer,
        width: tr.width || 4,
      });
    });
  } else if (alignedTraces.length === 0 && alignedPcbComponents.length >= 2) {
    // Generate A* dual-layer traces connecting component pads (Top=Red, Bottom=Blue)
    for (let i = 0; i < alignedPcbComponents.length - 1; i++) {
      const c1 = alignedPcbComponents[i];
      const c2 = alignedPcbComponents[i + 1];
      const p1s = getPcbComponentPins(c1);
      const p2s = getPcbComponentPins(c2);
      const rad1 = ((c1.rotation || 0) * Math.PI) / 180;
      const rad2 = ((c2.rotation || 0) * Math.PI) / 180;

      const pt1 = {
        x: Math.round(c1.x + (p1s[p1s.length - 1]?.x || 0) * Math.cos(rad1) - (p1s[p1s.length - 1]?.y || 0) * Math.sin(rad1)),
        y: Math.round(c1.y + (p1s[p1s.length - 1]?.x || 0) * Math.sin(rad1) + (p1s[p1s.length - 1]?.y || 0) * Math.cos(rad1)),
      };
      const pt2 = {
        x: Math.round(c2.x + (p2s[0]?.x || 0) * Math.cos(rad2) - (p2s[0]?.y || 0) * Math.sin(rad2)),
        y: Math.round(c2.y + (p2s[0]?.x || 0) * Math.sin(rad2) + (p2s[0]?.y || 0) * Math.cos(rad2)),
      };

      const routed = routePcbTraceWithAStar(pt1, pt2, i % 2 === 0 ? "top" : "bottom", [c1.id, c2.id]);
      alignedTraces.push({
        id: `auto_trace_${i}`,
        type: "trace",
        points: routed.points,
        layer: routed.layer,
        width: 4,
      });
    }

    // Connect return trace from last component to first component on Bottom (Blue) layer via A*
    if (alignedPcbComponents.length > 2) {
      const cLast = alignedPcbComponents[alignedPcbComponents.length - 1];
      const cFirst = alignedPcbComponents[0];
      const pLastPins = getPcbComponentPins(cLast);
      const pFirstPins = getPcbComponentPins(cFirst);
      const rLast = ((cLast.rotation || 0) * Math.PI) / 180;
      const rFirst = ((cFirst.rotation || 0) * Math.PI) / 180;

      const p1 = {
        x: Math.round(cLast.x + (pLastPins[pLastPins.length - 1]?.x || 0) * Math.cos(rLast) - (pLastPins[pLastPins.length - 1]?.y || 0) * Math.sin(rLast)),
        y: Math.round(cLast.y + (pLastPins[pLastPins.length - 1]?.x || 0) * Math.sin(rLast) + (pLastPins[pLastPins.length - 1]?.y || 0) * Math.cos(rLast)),
      };
      const p2 = {
        x: Math.round(cFirst.x + (pFirstPins[0]?.x || 0) * Math.cos(rFirst) - (pFirstPins[0]?.y || 0) * Math.sin(rFirst)),
        y: Math.round(cFirst.y + (pFirstPins[0]?.x || 0) * Math.sin(rFirst) + (pFirstPins[0]?.y || 0) * Math.cos(rFirst)),
      };

      const routedReturn = routePcbTraceWithAStar(p1, p2, "bottom", [cLast.id, cFirst.id]);
      alignedTraces.push({
        id: "auto_trace_return",
        type: "trace",
        points: routedReturn.points,
        layer: routedReturn.layer,
        width: 4,
      });
    }
  }

  // ==========================================
  // PART 4: DYNAMIC PCB BOARD ENCLOSURE (Guarantees components & traces are 100% inside!)
  // ==========================================
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  alignedPcbComponents.forEach((c) => {
    const pins = getPcbComponentPins(c);
    const rad = ((c.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    if (pins.length > 0) {
      pins.forEach((p) => {
        const px = c.x + p.x * cos - p.y * sin;
        const py = c.y + p.x * sin + p.y * cos;
        minX = Math.min(minX, px - 8);
        maxX = Math.max(maxX, px + 8);
        minY = Math.min(minY, py - 8);
        maxY = Math.max(maxY, py + 8);
      });
    } else {
      minX = Math.min(minX, c.x - 16);
      maxX = Math.max(maxX, c.x + 16);
      minY = Math.min(minY, c.y - 16);
      maxY = Math.max(maxY, c.y + 16);
    }
  });

  alignedTraces.forEach((t) => {
    (t.points || []).forEach((p) => {
      minX = Math.min(minX, p.x - 6);
      maxX = Math.max(maxX, p.x + 6);
      minY = Math.min(minY, p.y - 6);
      maxY = Math.max(maxY, p.y + 6);
    });
  });

  if (minX === Infinity) {
    minX = 200; maxX = 400;
    minY = 160; maxY = 280;
  }

  // Tight real-world KiCad margin (~5 mm = ~20 px per side) instead of oversized 420×300 px minimum
  const marginX = 20;
  const marginY = 20;
  const rawW = maxX - minX + marginX * 2;
  const rawH = maxY - minY + marginY * 2;

  let boardWidth = Math.max(120, Math.ceil(rawW / 10) * 10);
  let boardHeight = Math.max(80, Math.ceil(rawH / 10) * 10);

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  let boardX = snapToGrid(centerX - boardWidth / 2);
  let boardY = snapToGrid(centerY - boardHeight / 2);

  if (boardShape === "circle") {
    const diameter = Math.max(boardWidth, boardHeight) + 20;
    boardWidth = diameter;
    boardHeight = diameter;
    boardX = snapToGrid(centerX - diameter / 2);
    boardY = snapToGrid(centerY - diameter / 2);
  } else if (boardShape === "triangle") {
    boardWidth = Math.max(boardWidth * 1.35, 220);
    boardHeight = Math.max(boardHeight * 1.35, 180);
    boardX = snapToGrid(centerX - boardWidth / 2);
    boardY = snapToGrid(centerY - boardHeight / 2);
  }

  // Ensure board and all enclosed items sit well within the viewport canvas
  const shiftX = boardX < 120 ? snapToGrid(140 - boardX) : 0;
  const shiftY = boardY < 100 ? snapToGrid(120 - boardY) : 0;

  if (shiftX !== 0 || shiftY !== 0) {
    boardX += shiftX;
    boardY += shiftY;
    alignedPcbComponents.forEach((c) => {
      c.x += shiftX;
      c.y += shiftY;
    });
    alignedTraces.forEach((t) => {
      (t.points || []).forEach((p) => {
        p.x += shiftX;
        p.y += shiftY;
      });
    });
  }

  const boardEntity: PcbBoardEntity = {
    id: "board_main",
    type: "board",
    x: boardX,
    y: boardY,
    width: boardWidth,
    height: boardHeight,
    boardShape: boardShape || "rect",
    boardColor: boardColor || "#105232",
    traceColor: traceColor || "#ef4444",
  };

  const dedupeById = <T extends { id: string }>(items: T[]): T[] => {
    const seen = new Set<string>();
    return items.map((item, idx) => {
      const rawId = (item.id || `el_${idx}`).trim() || `el_${idx}`;
      let nextId = rawId;
      let suffix = 1;
      while (seen.has(nextId)) {
        nextId = `${rawId}_${suffix++}`;
      }
      seen.add(nextId);
      return nextId === item.id ? item : { ...item, id: nextId };
    });
  };

  const finalElements: SchemaElement[] = dedupeById([...alignedComponents, ...alignedWires]);
  const finalPcbElements: PcbElement[] = dedupeById([boardEntity, ...alignedPcbComponents, ...alignedTraces]);

  return {
    elements: finalElements,
    pcbElements: finalPcbElements,
  };
}
