import { astarRoute } from "../lib/astar";
import { alignAndRouteConvertedCircuit } from "../lib/circuitAutoAlign";
import React, { useRef, useState, useEffect, useMemo } from "react";
import { Stage, Layer, Circle, Line, Text, Group, Rect, Ellipse, Path, Arc } from "react-konva";
import { useEditor } from "../store";
import { BuzzerAudio } from "../lib/BuzzerAudio";
import { PcbExportModal } from "./PcbExportModal";
import { autoFitPcbBoard } from "../lib/pcbExport";
import {
  ResistorSymbol,
  CapacitorSymbol,
  CapacitorElectrolyticSymbol,
  GroundSymbol,
  ICSymbol,
  ModuleSymbol,
  LDRSymbol,
  NTCSymbol,
  GasSensorSymbol,
  AccelerometerSymbol,
  GPSSymbol,
  CR2032Symbol,
  CrystalSymbol,
  UltrasonicSymbol,
  HC05Symbol,
  DHT11Symbol,
  ESP8266Symbol,
  InductorSymbol,
  DiodeSymbol,
  BatterySymbol,
  SwitchSymbol,
  LEDSymbol,
  LampSymbol,
  PowerSupplySymbol,
  PCBDIP8Symbol,
  PCBSMDSymbol,
  PCBPadSymbol,
  PCBViaSymbol,
  ArduinoUnoSymbol,
  ESP32Symbol,
  ESP32CamSymbol,
  XIAOESP32SenseSymbol,
  RaspberryPiSymbol,
  ServoMotorSymbol,
  ATtiny85Symbol,
  STM32BluePillSymbol,
  BuzzerSymbol,
  RelaySymbol,
  RelayModuleSymbol,
  ZenerDiodeSymbol,
  PotentiometerSymbol,
  OLEDSymbol,
  MotorSymbol,
  PCBSot23Symbol,
  PCBTo220Symbol,
  PCBSopSymbol,
  PCBQfpSymbol,
  TransistorSymbol,
  TransistorPNPSymbol,
  PCBBGASymbol,
  PCBPinHeaderSymbol,
  PCBUSBCSymbol,
  PCBMicroUSBSymbol,
  MosfetSymbol,
  MosfetPSymbol,
  Timer555Symbol,
  OpampSymbol,
  LogicGateSymbol,
  LogicAndSymbol,
  LogicOrSymbol,
  LogicNandSymbol,
  LogicNorSymbol,
  LogicXorSymbol,
  LogicNotSymbol,
  ACSourceSymbol,
  VoltmeterSymbol,
  AmmeterSymbol,
  OscilloscopeSymbol,
  SevenSegmentSymbol,
  PCBCR2032Symbol,
  PCBLDRSMDSymbol,
  PCBNTCSMDSymbol,
  PCBCrystalSymbol,
  PCBCopperPourSymbol,
  PCBFiducialSymbol,
  PCBMountingHoleSymbol,
  PCBTestPointSymbol,
  PCBSilkscreenTextSymbol,
  ProtoboardSymbol,
  USBCSymbol,
  MicroUSBSymbol, PCBAccelerometerSymbol, PCBGPSSymbol, PCBGasSensorSymbol, StepperMotorSymbol, MotorDriverSymbol, DigitalMultimeterSymbol, ESP32S3Symbol} from "./Symbols";
import { EXTRA_SYMBOLS_MAP } from "./ExtraComponents2D";
import { snapToGrid, GRID_SIZE, cn } from "../lib/utils";
import {
  ComponentType,
  WireEntity,
  ComponentEntity,
  Point,
  PcbComponentType,
  PcbComponentEntity,
  TraceEntity,
  PcbBoardEntity,
  PcbElement,
} from "../types";
import { v4 as uuidv4 } from "uuid";
import { pinMap, getComponentPins, pcbPinMap, getPcbComponentPins } from "../lib/pinmap";
import { stepMcuSimulation, stopAllMcus } from "../lib/mcuRunner";
import { calculatePinOffsetsForProtoboard, isComponentOnProtoboard, snapPointToProtoboardHole } from "../lib/protoboard_snap";
import { ProtoboardPinContext } from "../lib/protoboardPinContext";
import { simulateDC } from "../lib/simulator";
import { TriangleAlert, ZoomIn, ZoomOut } from "lucide-react";
import { CanvasViewer3D } from "./CanvasViewer3D";


const CopperPourGroup = ({ board, pcbElements, activePcbLayer, copperPourElement }: any) => {
  const groupRef = React.useRef<any>(null);
  
  React.useEffect(() => {
    if (groupRef.current) {
      groupRef.current.cache();
      groupRef.current.getLayer()?.batchDraw();
    }
  }, [board, pcbElements, activePcbLayer, copperPourElement]);

  if (!board) return null;

  // Use the layer of the copper pour to determine color
  const isTop = copperPourElement.layer === "top";
  // Only show if the active layer matches or if we show all
  if (activePcbLayer !== copperPourElement.layer) return null;

  const color = isTop ? "rgba(185, 28, 28, 0.6)" : "rgba(29, 78, 216, 0.6)";

  return (
    <Group ref={groupRef} x={0} y={0}>
      {/* 1. Draw the copper area (currently fills the board) */}
      {(!board.boardShape || board.boardShape === "rect") && (
         <Rect x={0} y={0} width={board.width} height={board.height} fill={color} />
      )}
      {board.boardShape === "circle" && (
         <Ellipse x={board.width / 2} y={board.height / 2} radiusX={board.width / 2} radiusY={board.height / 2} fill={color} />
      )}
      {board.boardShape === "triangle" && (
         <Line points={[board.width / 2, 0, board.width, board.height, 0, board.height]} closed fill={color} />
      )}

      {/* 2. Punch holes for traces and pads */}
      <Group globalCompositeOperation="destination-out">
        {pcbElements.map((el: any) => {
           if (el.type === 'trace' && el.layer === copperPourElement.layer) {
              return (
                 <Line
                    key={"clear_"+el.id}
                    points={((el as any).points || []).flatMap((p: any) => [p.x - board.x, p.y - board.y])}
                    stroke="black"
                    strokeWidth={(el.width || 4) + 6} // Clearance 3px on each side
                    lineCap="round"
                    lineJoin="round"
                 />
              );
           }
           if (el.type === 'pcb_component' && el.componentType !== 'copper_pour' && el.componentType !== 'board') {
              // Thermal relief for GND (we assume pad name GND)
              const isGnd = el.name && el.name.toLowerCase().includes("gnd");
              const px = el.x - board.x;
              const py = el.y - board.y;
              if (isGnd) {
                 // Thermal relief: Erase a ring, but leave 4 thin spokes
                 return (
                    <Group key={"clear_"+el.id} x={px} y={py}>
                       <Circle x={0} y={0} radius={12} stroke="black" strokeWidth={6} />
                       {/* Spokes are NOT erased, so we draw with destination-in or just erase sections.
                           Actually, to erase sections, we can draw 4 arcs.
                       */}
                       <Arc x={0} y={0} innerRadius={9} outerRadius={15} angle={70} rotation={10} fill="black" />
                       <Arc x={0} y={0} innerRadius={9} outerRadius={15} angle={70} rotation={100} fill="black" />
                       <Arc x={0} y={0} innerRadius={9} outerRadius={15} angle={70} rotation={190} fill="black" />
                       <Arc x={0} y={0} innerRadius={9} outerRadius={15} angle={70} rotation={280} fill="black" />
                    </Group>
                 )
              } else {
                 return <Circle key={"clear_"+el.id} x={px} y={py} radius={12} fill="black" />;
              }
           }
           return null;
        })}
      </Group>
    </Group>
  );
};

function getOrthogonalPoints(p1: Point, p2: Point, obstacles?: {x: number, y: number, width: number, height: number}[], direction: "auto" | "h-first" | "v-first" = "auto"): Point[] {
  if (obstacles && obstacles.length > 0 && direction === "auto") {
     return astarRoute(p1, p2, obstacles, 10, "orthogonal");
  }
  // If aligned horizontally or vertically already
  if (Math.abs(p1.x - p2.x) < 5 || Math.abs(p1.y - p2.y) < 5) {
    return [p1, p2];
  }

  if (direction === "h-first") {
    return [p1, { x: p2.x, y: p1.y }, p2];
  } else if (direction === "v-first") {
    return [p1, { x: p1.x, y: p2.y }, p2];
  }

  // Add an elbow (L shape)
  // We determine direction based on longest distance
  if (Math.abs(p1.x - p2.x) > Math.abs(p1.y - p2.y)) {
    return [p1, { x: p2.x, y: p1.y }, p2];
  } else {
    return [p1, { x: p1.x, y: p2.y }, p2];
  }
}

function get45DegreePoints(p1: Point, p2: Point, direction: "auto" | "h-first" | "v-first" = "auto"): Point[] {
  const dx = Math.abs(p2.x - p1.x);
  const dy = Math.abs(p2.y - p1.y);

  if (dx < 5 || dy < 5 || Math.abs(dx - dy) < 5) {
    return [p1, p2];
  }

  const signX = p2.x > p1.x ? 1 : -1;
  const signY = p2.y > p1.y ? 1 : -1;

  // Option 1: 45 degree first, then orthogonal
  const opt1 = dx > dy ? { x: p1.x + dy * signX, y: p2.y } : { x: p2.x, y: p1.y + dx * signY };
  // Option 2: orthogonal first, then 45 degree
  const opt2 = dx > dy ? { x: p2.x - dy * signX, y: p1.y } : { x: p1.x, y: p2.y - dx * signY };

  if (direction === "h-first") {
    return [p1, opt1, p2];
  } else if (direction === "v-first") {
    return [p1, opt2, p2];
  }

  return [p1, opt1, p2];
}


function simplifyTracePath(path: Point[]): Point[] {
   if (path.length <= 2) return path;
   let simplified = [path[0]];
   for (let i = 1; i < path.length - 1; i++) {
      let prev = path[i-1];
      let curr = path[i];
      let next = path[i+1];
      let dx1 = curr.x - prev.x;
      let dy1 = curr.y - prev.y;
      let dx2 = next.x - curr.x;
      let dy2 = next.y - curr.y;
      if (dx1 * dy2 !== dx2 * dy1) {
         simplified.push(curr);
      }
   }
   simplified.push(path[path.length-1]);
   return simplified;
}

function computeShiftedSegmentPoints(
  origPts: Point[],
  segIdx: number,
  isHoriz: boolean,
  targetCoord: number,
): Point[] {
  const next = origPts.map((p) => ({ x: p.x, y: p.y }));
  if (segIdx < 0 || segIdx >= next.length - 1) return next;
  const isStartSeg = segIdx === 0;
  const isEndSeg = segIdx + 1 === next.length - 1;

  if (isHoriz) {
    const origY = origPts[segIdx].y;
    next[segIdx].y = targetCoord;
    next[segIdx + 1].y = targetCoord;
    if (isEndSeg && targetCoord !== origY) {
      next.push({ x: origPts[origPts.length - 1].x, y: origPts[origPts.length - 1].y });
    }
    if (isStartSeg && targetCoord !== origY) {
      next.unshift({ x: origPts[0].x, y: origPts[0].y });
    }
  } else {
    const origX = origPts[segIdx].x;
    next[segIdx].x = targetCoord;
    next[segIdx + 1].x = targetCoord;
    if (isEndSeg && targetCoord !== origX) {
      next.push({ x: origPts[origPts.length - 1].x, y: origPts[origPts.length - 1].y });
    }
    if (isStartSeg && targetCoord !== origX) {
      next.unshift({ x: origPts[0].x, y: origPts[0].y });
    }
  }
  return next;
}

export const calculateNets = (elements: any[]) => {
  const wireAdj = new Map<string, Set<string>>();
  const pointId = (x: number, y: number) => Math.round(x / 5) * 5 + "," + Math.round(y / 5) * 5;
  const addWireEdge = (p1: any, p2: any) => {
    const id1 = pointId(p1.x, p1.y);
    const id2 = pointId(p2.x, p2.y);
    if (!wireAdj.has(id1)) wireAdj.set(id1, new Set());
    if (!wireAdj.has(id2)) wireAdj.set(id2, new Set());
    wireAdj.get(id1)!.add(id2);
    wireAdj.get(id2)!.add(id1);
  };
  elements.forEach((el) => {
    if (el.type === "wire") {
      const w = el as any;
      for (let i = 0; i < w.points.length - 1; i++) {
        addWireEdge(w.points[i], w.points[i + 1]);
      }
    }
  });

  const schComponents = elements.filter((el) => el.type === "component");
  const compPins = new Map<string, string[]>();
  schComponents.forEach((comp) => {
    const localPins = getComponentPins(comp) || [{ x: 0, y: 0 }];
    const rad = (comp.rotation * Math.PI) / 180;
    const pins = localPins.map((p: any) => ({
      x: comp.x + p.x * Math.cos(rad) - p.y * Math.sin(rad),
      y: comp.y + p.x * Math.sin(rad) + p.y * Math.cos(rad),
    }));
    const ids = pins.map((p: any) => pointId(p.x, p.y));
    if (comp.name) {
      compPins.set(comp.name, ids);
    }
    ids.forEach((id: any) => {
      if (!wireAdj.has(id)) wireAdj.set(id, new Set());
    });
  });

  const visited = new Set<string>();
  const nets: Set<string>[] = [];
  for (const node of wireAdj.keys()) {
    if (!visited.has(node)) {
      const net = new Set<string>();
      const queue = [node];
      visited.add(node);
      while (queue.length > 0) {
        const curr = queue.shift();
        if(!curr) continue;
        net.add(curr);
        for (const neighbor of wireAdj.get(curr) || []) {
          if (!visited.has(neighbor)) {
            visited.add(neighbor);
            queue.push(neighbor);
          }
        }
      }
      if (net.size > 1) {
        nets.push(net);
      }
    }
  }
  return { nets, compPins };
};

const doAutoRoute = (
  elements: any[],
  pcbElements: any[],
  setPcbElements: any,
  pinMap: any,
  astarRoute: any,
  uuidv4: any,
) => {
  const newPcbElements = [...pcbElements.filter((el) => el.type !== "trace")];
  const components = newPcbElements.filter(
    (el) => el.type === "pcb_component",
  ) as any[];
  
  if (components.length < 2) return;

  const { nets, compPins } = calculateNets(elements);


  nets.forEach((net, i) => {
    const pcbPoints: { x: number; y: number; compId: string }[] = [];
    components.forEach((pcbComp) => {
      if (!pcbComp.name) return;
      const schPins = compPins.get(pcbComp.name);
      if (schPins) {
        schPins.forEach((pinId, idx) => {
          if (net.has(pinId)) {
            const localPins = getPcbComponentPins(pcbComp);
            if (localPins && localPins[idx]) {
              const rad = (pcbComp.rotation * Math.PI) / 180;
              const pbp = localPins[idx];
              pcbPoints.push({
                x: pcbComp.x + pbp.x * Math.cos(rad) - pbp.y * Math.sin(rad),
                y: pcbComp.y + pbp.x * Math.sin(rad) + pbp.y * Math.cos(rad),
                compId: pcbComp.id,
              });
            } else {
              pcbPoints.push({ x: pcbComp.x, y: pcbComp.y, compId: pcbComp.id });
            }
          }
        });
      }
    });

    if (pcbPoints.length > 1) {
      // Nearest-neighbor Minimum Spanning Tree ordering to eliminate spaghetti traces
      const connected = [pcbPoints[0]];
      const remaining = pcbPoints.slice(1);
      const edges: Array<[typeof pcbPoints[0], typeof pcbPoints[0]]> = [];
      while (remaining.length > 0) {
        let bestI = 0;
        let bestC = 0;
        let bestD = Infinity;
        for (let r = 0; r < remaining.length; r++) {
          for (let c = 0; c < connected.length; c++) {
            const d = Math.hypot(remaining[r].x - connected[c].x, remaining[r].y - connected[c].y);
            if (d < bestD) {
              bestD = d;
              bestI = r;
              bestC = c;
            }
          }
        }
        const nextPt = remaining.splice(bestI, 1)[0];
        edges.push([connected[bestC], nextPt]);
        connected.push(nextPt);
      }

      edges.forEach(([p1, p2], eIdx) => {
        const obstacles = components
          .filter((c) => c.id !== p1.compId && c.id !== p2.compId)
          .map((c) => {
            const ct = String(c.componentType || '').toLowerCase();
            const isMcu = ct.includes('arduino') || ct.includes('esp32') || ct.includes('raspberry');
            const isDip = ct.includes('dip') || ct.includes('qfp') || ct.includes('sop') || ct.includes('ic');
            return {
              x: c.x,
              y: c.y,
              width: isMcu ? 90 : isDip ? 42 : 24,
              height: isMcu ? 70 : isDip ? 32 : 24,
            };
          });
        const dx = Math.abs(p2.x - p1.x);
        const dy = Math.abs(p2.y - p1.y);
        // Prefer Top copper for horizontal runs & Bottom copper for vertical runs (classic 2-layer PCB discipline)
        const layer = dx >= dy ? "top" : eIdx % 2 === 0 && i % 2 === 0 ? "bottom" : "bottom";
        const pts = astarRoute(p1, p2, obstacles, 10, "pcb");
        newPcbElements.push({
          id: uuidv4(),
          type: "trace",
          points: pts && pts.length >= 2 ? pts : [{ x: p1.x, y: p1.y }, { x: p2.x, y: p1.y }, { x: p2.x, y: p2.y }],
          layer,
          width: 4,
        } as any);
      });
    }
  });

  setPcbElements(newPcbElements);
};
export function CanvasEditor() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<any>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const {
    mode,
    setMode,
    elements,
    setElements,
    pcbElements,
    setPcbElements,
    tool,
    pcbTool,
    activePcbLayer,
    setTool,
    setPcbTool,
    zoom,
    setZoom,
    pan,
    setPan,
    selectedIds,
    setSelectedIds,
    addElement,
    updateElement,
    updateElements,
    removeElement,
    boardTheme,
    isSimulating,
    activeWireColor,
    smartWiring,
    wireDirection,
    diffPairActive,
    undo,
    takeSnapshot,
    currentProjectName,
    language,
  } = useEditor();
  const isEnEditor = language === "en";

  const [probePos, setProbePos] = useState<Point | null>(null);
  const [pcbExportOpen, setPcbExportOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    targetId: string | null;
  } | null>(null);
  const clipboardRef = useRef<{ mode: "schematic" | "pcb"; items: any[] } | null>(null);
  const redoStackRef = useRef<Array<{ elements: any[]; pcbElements: any[] }>>([]);

  const [wiring, setWiring] = useState<{
    active: boolean;
    start: Point | null;
    current: Point | null;
  }>({
    active: false,
    start: null,
    current: null,
  });

  const [snappedPin, setSnappedPin] = useState<Point | null>(null);
  const [draggingWire, setDraggingWire] = useState<{
    id: string;
    points: Point[];
  } | null>(null);
  const segDragStartRef = useRef<{
    wireId: string;
    segIdx: number;
    isHoriz: boolean;
    origPts: Point[];
    startLocalX: number;
    startLocalY: number;
  } | null>(null);

  const activeTool = mode === "schematic" ? tool : pcbTool;

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setSize({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight,
        });
      }
    };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  const rotateSelectedBy = (deltaDeg: number) => {
    if (selectedIds.length === 0) return;
    takeSnapshot();
    selectedIds.forEach((id) => {
      const el =
        mode === "schematic"
          ? elements.find((item) => item.id === id)
          : pcbElements.find((item) => item.id === id);

      if (el && "rotation" in el) {
        const prevRot = (el as any).rotation || 0;
        const nextRot = (prevRot + deltaDeg + 360) % 360;
        if (mode === "pcb") {
          const cx = (el as any).x;
          const cy = (el as any).y;
          const rad = ((nextRot - prevRot) * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const updates: any[] = [{ id, updates: { rotation: nextRot } }];
          pcbElements.forEach((p) => {
            if (p.type === "pcb_component" && (p as any).customProps?.parentId === id) {
              const px = (p as any).x - cx;
              const py = (p as any).y - cy;
              updates.push({
                id: p.id,
                updates: { x: cx + px * cos - py * sin, y: cy + px * sin + py * cos },
              });
            }
          });
          updateElements(updates);
        } else {
          updateElement(id, { rotation: nextRot });
        }
      }
    });
  };

  const copySelected = () => {
    if (selectedIds.length === 0) return;
    const pool = mode === "schematic" ? elements : pcbElements;
    const items = pool
      .filter((el) => selectedIds.includes(el.id))
      .map((el) => JSON.parse(JSON.stringify(el)));
    if (items.length > 0) {
      clipboardRef.current = { mode, items };
    }
  };

  const deleteSelected = () => {
    if (selectedIds.length === 0) return;
    takeSnapshot();
    selectedIds.forEach((id) => removeElement(id));
    setSelectedIds([]);
  };

  const cutSelected = () => {
    if (selectedIds.length === 0) return;
    copySelected();
    deleteSelected();
  };

  const pasteItems = (sourceItems?: any[]) => {
    const src = sourceItems || clipboardRef.current?.items;
    if (!src || src.length === 0) return;
    takeSnapshot();
    const cloned = src.map((el) => {
      const next = JSON.parse(JSON.stringify(el));
      next.id = uuidv4();
      if (typeof next.x === "number") next.x += 24;
      if (typeof next.y === "number") next.y += 24;
      if (Array.isArray(next.points)) {
        next.points = next.points.map((p: any) => ({ x: p.x + 24, y: p.y + 24 }));
      }
      return next;
    });
    if (mode === "schematic") {
      setElements((prev) => [...prev, ...cloned]);
    } else {
      setPcbElements((prev) => [...prev, ...cloned]);
    }
    setSelectedIds(cloned.map((c) => c.id));
    clipboardRef.current = { mode, items: cloned.map((c) => JSON.parse(JSON.stringify(c))) };
  };

  const duplicateSelected = () => {
    if (selectedIds.length === 0) return;
    const pool = mode === "schematic" ? elements : pcbElements;
    const items = pool.filter((el) => selectedIds.includes(el.id));
    pasteItems(items);
  };

  const mirrorSelected = () => {
    if (selectedIds.length === 0) return;
    takeSnapshot();
    selectedIds.forEach((id) => {
      const pool = mode === "schematic" ? elements : pcbElements;
      const el: any = pool.find((item) => item.id === id);
      if (!el) return;
      if (el.type === "component" || el.type === "pcb_component") {
        const nextFlipX = !Boolean(el.customProps?.flipX);
        updateElement(id, {
          customProps: { ...(el.customProps || {}), flipX: nextFlipX },
        } as any);
      }
    });
  };

  const reorderSelected = (dir: "front" | "back") => {
    if (selectedIds.length === 0) return;
    takeSnapshot();
    const apply = (list: any[]) => {
      const picked = list.filter((el) => selectedIds.includes(el.id));
      const rest = list.filter((el) => !selectedIds.includes(el.id));
      return dir === "front" ? [...rest, ...picked] : [...picked, ...rest];
    };
    if (mode === "schematic") setElements(apply);
    else setPcbElements(apply);
  };

  const performUndo = () => {
    redoStackRef.current.push({
      elements: JSON.parse(JSON.stringify(elements)),
      pcbElements: JSON.parse(JSON.stringify(pcbElements)),
    });
    if (redoStackRef.current.length > 40) redoStackRef.current.shift();
    undo();
  };

  const performRedo = () => {
    const next = redoStackRef.current.pop();
    if (!next) return;
    setElements(next.elements);
    setPcbElements(next.pcbElements);
    setSelectedIds([]);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName || "";
      const isInput =
        ["INPUT", "TEXTAREA", "SELECT"].includes(tag) ||
        (document.activeElement as HTMLElement | null)?.isContentEditable;
      if (isInput) return;

      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (e.key === "Escape") {
        setWiring({ active: false, start: null, current: null });
        setSnappedPin(null);
        setDraggingWire(null);
        setContextMenu(null);
        segDragStartRef.current = null;
        return;
      }

      if (mod && key === "c") {
        e.preventDefault();
        copySelected();
        return;
      }
      if (mod && key === "x") {
        e.preventDefault();
        cutSelected();
        return;
      }
      if (mod && key === "v") {
        e.preventDefault();
        pasteItems();
        return;
      }
      if (mod && key === "d") {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      if (mod && key === "a") {
        e.preventDefault();
        const pool = mode === "schematic" ? elements : pcbElements;
        setSelectedIds(pool.map((el) => el.id));
        return;
      }
      if (mod && key === "z" && !e.shiftKey) {
        e.preventDefault();
        performUndo();
        return;
      }
      if ((mod && key === "y") || (mod && key === "z" && e.shiftKey)) {
        e.preventDefault();
        performRedo();
        return;
      }
      if (mod && key === "r") {
        e.preventDefault();
        rotateSelectedBy(90);
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelected();
      } else if (key === "r" && !mod) {
        rotateSelectedBy(90);
      } else if (key === "m" && !mod) {
        if (mode === "schematic") setTool("select");
        else setPcbTool("select");
      } else if (key === "w" && !mod) {
        if (mode === "schematic") setTool("wire");
        else setPcbTool("trace");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    selectedIds,
    removeElement,
    setSelectedIds,
    mode,
    elements,
    pcbElements,
    updateElement,
    updateElements,
    setTool,
    setPcbTool,
    undo,
    takeSnapshot,
  ]);

  useEffect(() => {
    const handleAddHoles = () => {
      if (mode !== "pcb" || selectedIds.length === 0) return;
      
      const toAdd: PcbElement[] = [];
      selectedIds.forEach((id) => {
        const comp = pcbElements.find((e) => e.id === id);
        if (comp && comp.type === "pcb_component") {
            const rot = comp.rotation * (Math.PI / 180);
            const getPos = (px: number, py: number) => {
                return {
                    x: comp.x + px * Math.cos(rot) - py * Math.sin(rot),
                    y: comp.y + px * Math.sin(rot) + py * Math.cos(rot)
                };
            };
            
            let points: {x: number, y: number}[] = [];
            
            if (comp.componentType === "dip8") {
                const is14Pin = comp.name && comp.name.startsWith("U"); // roughly
                const xs = is14Pin ? [-30, -20, -10, 0, 10, 20, 30] : [-15, -5, 5, 15];
                xs.forEach(px => {
                    points.push(getPos(px, -20));
                    points.push(getPos(px, 20));
                });
            } else if (comp.componentType === "to220") {
                points.push(getPos(-10, 15));
                points.push(getPos(0, 15));
                points.push(getPos(10, 15));
            } else if (comp.componentType === "sot23") {
                points.push(getPos(-10, 10));
                points.push(getPos(10, 10));
                points.push(getPos(0, -10));
            } else {
                // Generic 2 pins
                points.push(getPos(-15, 0));
                points.push(getPos(15, 0));
            }
            
            points.forEach((pt, i) => {
                toAdd.push({
                  id: uuidv4(),
                  type: "pcb_component",
                  componentType: "pad", // Through hole pad
                  x: pt.x,
                  y: pt.y,
                  rotation: 0,
                  name: "",
                  layer: "all"
                });
            });
        }
      });
      if (toAdd.length > 0) {
        setPcbElements(prev => [...prev, ...toAdd]);
      }
    };
    
    
  }, [mode, selectedIds, pcbElements, setPcbElements]);

  useEffect(() => {
    const handleExport = (e: any) => {
      const format = e.detail?.format || "png";
      if (stageRef.current) {
        // Create a temporary stage to export without grid if in PCB mode?
        // Keep it simple for now and export as is.
        const uri = stageRef.current.toDataURL({ pixelRatio: 2 });
        if (format === "png") {
          const link = document.createElement("a");
          link.download = `AllvaTronics-${mode}.png`;
          link.href = uri;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } else if (format === "pdf") {
          import("jspdf").then(({ jsPDF }) => {
            const pdf = new jsPDF("l", "px", [size.width, size.height]);
            pdf.addImage(uri, "PNG", 0, 0, size.width, size.height);
            pdf.save(`AllvaTronics-${mode}.pdf`);
          });
        }
      }
    };

    const handleExportToPcb = () => {
      const newPcbElements: PcbElement[] = [];

      // Map schematic components to real-world PCB footprints
      // Bench instruments & external AC/DC sources become clearly labeled screw terminal blocks
      const instrumentLabelMap: Record<string, string> = {
        multimeter: "DMM",
        digital_multimeter: "DMM",
        voltmeter: "V_PROBE",
        ammeter: "I_SENSE",
        oscilloscope: "SCOPE",
        ac_source: "AC_IN",
        dc_source: "DC_IN",
        powersupply: "PWR_IN",
      };
      const instrumentCounts: Record<string, number> = {};

      let pcbX = 200;
      let pcbY = 200;
      const rowHeight = 70;
      const colWidth = 75;

      elements.forEach((el) => {
        if (el.type === "component") {
          const comp = el as ComponentEntity;
          const sType = String(comp.componentType || "").toLowerCase();
          let pcbType: PcbComponentType = comp.componentType as PcbComponentType;
          let pcbName = comp.name;
          let pcbValue = comp.value;

          if (instrumentLabelMap[sType]) {
            pcbType = "terminal_block" as PcbComponentType;
            const baseLabel = instrumentLabelMap[sType];
            instrumentCounts[baseLabel] = (instrumentCounts[baseLabel] || 0) + 1;
            const idx = instrumentCounts[baseLabel];
            pcbName = idx === 1 ? baseLabel : `${baseLabel}${idx}`;
            const cur = comp.customProps?.current;
            pcbValue = comp.value
              ? cur
                ? `${comp.value}/${cur}A`
                : comp.value
              : baseLabel;
          } else if (comp.componentType === "battery") pcbType = "battery_9v";
          else if (comp.componentType === "ldr") pcbType = "ldr_smd";
          else if (comp.componentType === "ntc") pcbType = "ntc_smd";
          else if (comp.componentType === "gas_sensor") pcbType = "gas_sensor_pcb";
          else if (comp.componentType === "accelerometer") pcbType = "accelerometer_pcb";
          else if (comp.componentType === "gps") pcbType = "gps_pcb";

          let finalCustomProps: Record<string, any> = { ...comp.customProps, flipX: false };
          if (((comp.componentType as string) === "pinheader" || (comp.componentType as string).includes("header")) && !finalCustomProps.pins) {
            const schPins2 = getComponentPins(comp);
            if (schPins2.length > 0) {
              finalCustomProps.pins = String(schPins2.length);
            }
          }

          const compId = uuidv4();
          newPcbElements.push({
            id: compId,
            type: "pcb_component",
            componentType: pcbType as PcbComponentType,
            x: pcbX,
            y: pcbY,
            rotation: 0,
            name: pcbName,
            value: pcbValue,
            layer: "top",
            customProps: finalCustomProps,
          });

          pcbX += colWidth;
          if (pcbX > 580) {
            pcbX = 200;
            pcbY += rowHeight;
          }
        }
      });

      // Use alignAndRouteConvertedCircuit for professional alignment, tight real-world board sizing, and 45-degree routing
      const aligned = alignAndRouteConvertedCircuit(elements, newPcbElements, {
        boardShape: "rect",
        boardColor: "#105232",
        traceColor: "#eab308",
      });

      // Update state
      setPcbElements(aligned.pcbElements);
      setMode("pcb");
    };

    const handleAutoRoute = () => {
      doAutoRoute(
        elements,
        pcbElements,
        setPcbElements,
        pinMap,
        astarRoute,
        uuidv4,
      );
      alert("Auto-Routing baseado no esquemático concluído!");
    };

    const handleRunDRC = () => {
      let errorCount = 0;
      let errors: string[] = [];

      // 1. Components outside board
      const board = pcbElements.find((el) => el.type === "board") as any;
      const components = pcbElements.filter(
        (el) => el.type === "pcb_component",
      ) as any[];
      if (board) {
        const rx = board.x;
        const ry = board.y;
        const rx2 = board.x + board.width;
        const ry2 = board.y + board.height;

        components.forEach((c) => {
          if (c.x < rx || c.x > rx2 || c.y < ry || c.y > ry2) {
            errorCount++;
            errors.push(`Componente fora da placa: ID ${c.id.substring(0, 4)}`);
          }
        });
      }

      // 2. Trace clearance check and intersections
      const traces = pcbElements.filter((el) => el.type === "trace") as any[];
      const lineIntersects = (p1: any, p2: any, p3: any, p4: any) => {
        const det =
          (p2.x - p1.x) * (p4.y - p3.y) - (p4.x - p3.x) * (p2.y - p1.y);
        if (det === 0) return false;
        const lambda =
          ((p4.y - p3.y) * (p4.x - p1.x) + (p3.x - p4.x) * (p4.y - p1.y)) / det;
        const gamma =
          ((p1.y - p2.y) * (p4.x - p1.x) + (p2.x - p1.x) * (p4.y - p1.y)) / det;
        return 0 < lambda && lambda < 1 && 0 < gamma && gamma < 1;
      };

      for (let i = 0; i < traces.length; i++) {
        for (let j = i + 1; j < traces.length; j++) {
          const t1 = traces[i],
            t2 = traces[j];
          if (t1.layer === t2.layer && t1.points && t2.points) {
            for (let m = 0; m < t1.points.length - 1; m++) {
              for (let n = 0; n < t2.points.length - 1; n++) {
                const p1 = t1.points[m],
                  p2 = t1.points[m + 1];
                const p3 = t2.points[n],
                  p4 = t2.points[n + 1];

                // Very simple overlap check
                if (lineIntersects(p1, p2, p3, p4)) {
                  errorCount++;
                  if (errors.length < 10)
                    errors.push(
                      `Trilhas em curto/sobrepostas na camada ${t1.layer || "top"}.`,
                    );
                }
              }
            }
          }
        }
      }

      // 3. Unconnected components based on schematic constraints
      if (traces.length === 0 && components.length > 1) {
        errorCount++;
        errors.push(`Nenhuma trilha desenhada. Faltam conexões.`);
      }

      // 4. Trace width limits (DRC trace width minimum)
      const minClearance = 0.2; // mm
      traces.forEach((t) => {
        const w = t.width || 2;
        if (w < 1) {
          // let's assume < 1mm is warning for this simple demo
          errorCount++;
          if (errors.length < 10)
            errors.push(
              `Aviso: Largura da trilha muito fina (${w}mm). ID: ${t.id.substring(0, 4)}`,
            );
        }
      });

      if (errorCount === 0) {
        alert("DRC Passou! Nenhuma violação encontrada.");
      } else {
        alert(
          `Erros de DRC encontrados (${errorCount}):\n` +
            errors.slice(0, 10).join("\n") +
            (errors.length > 10 ? "\n..." : ""),
        );
      }
    };

    const handleExportGerber = () => {
      let gerber =
        "%FSLAX26Y26*%\n%MOMM*%\n%ADD10C,0.2000*%\n%ADD11C,1.5000*%\n";
      gerber += "G01*\n";

      const traces = pcbElements.filter(
        (e: any) => e.type === "trace",
      ) as any[];
      gerber += "D10*\n";
      traces.forEach((t) => {
        if (!t.points || t.points.length === 0) return;
        gerber += `X${Math.round(t.points[0].x * 1000)}Y${Math.round(-t.points[0].y * 1000)}D02*\n`; // negate Y for gerber
        for (let i = 1; i < t.points.length; i++) {
          gerber += `X${Math.round(t.points[i].x * 1000)}Y${Math.round(-t.points[i].y * 1000)}D01*\n`;
        }
      });

      gerber += "M02*\n";

      // Just a simulated export
      const blob = new Blob([gerber], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "board.gbr";
      a.click();
      URL.revokeObjectURL(url);
    };

    const handleExportBOM = () => {
      let bom = "ID,Designator,Component,Value\n";
      elements.forEach((el) => {
        if (el.type === "component") {
          const comp = el as ComponentEntity;
          const val = comp.value || "";
          bom += `${comp.id},${comp.name || ""},${comp.componentType},${val}\n`;
        }
      });
      const blob = new Blob([bom], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "BOM.csv";
      a.click();
      URL.revokeObjectURL(url);
    };

    
    const handleAIReview = async () => {
      if (elements.length === 0) {
        alert("O esquemático está vazio.");
        return;
      }
      
      const isConfirmed = window.confirm("Você deseja enviar o esquemático atual para revisão da IA? (Pode levar alguns segundos)");
      if (!isConfirmed) return;

      try {
        const res = await fetch("/api/circuit-review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ circuit: elements }),
        });
        if (!res.ok) {
           const errText = await res.text();
           let errMsg = "Erro na Revisão IA";
           try { errMsg = JSON.parse(errText).error || errMsg; } catch(e) {}
           alert(errMsg);
           return;
        }
        const data = await res.json();
        if (data.error) {
           alert("Erro na Revisão IA: " + data.error);
        } else {
           alert("Resultado da Revisão IA (DRC):\n\n" + data.review);
        }
      } catch (err: any) {
        alert("Erro de conexão ao realizar revisão: " + err.message);
      }
    };

    const handleOpenPcbExport = () => {
      setPcbExportOpen(true);
    };

    window.addEventListener("export-canvas", handleExport);
    window.addEventListener("export-to-pcb", handleExportToPcb);
    window.addEventListener("auto-route-pcb", handleAutoRoute);
    window.addEventListener("run-drc", handleRunDRC);
    window.addEventListener("ai-circuit-review", handleAIReview);
    window.addEventListener("open-pcb-export", handleOpenPcbExport);

    return () => {
      window.removeEventListener("export-canvas", handleExport);
      window.removeEventListener("export-to-pcb", handleExportToPcb);
      window.removeEventListener("auto-route-pcb", handleAutoRoute);
      window.removeEventListener("run-drc", handleRunDRC);
      window.removeEventListener("ai-circuit-review", handleAIReview);
      window.removeEventListener("open-pcb-export", handleOpenPcbExport);
    };
  }, [mode, size, elements]);

  const handlePointerDown = (e: any) => {
    const stage = e.target.getStage();
    const pos = stage?.getPointerPosition();
    if (!pos) return;
    // Transform position relative to pan/zoom
    const x = (pos.x - pan.x) / zoom;
    const y = (pos.y - pan.y) / zoom;
    let snappedX = snapToGrid(x);
    let snappedY = snapToGrid(y);
    let foundPin: Point | null = null;

    if (activeTool === "wire" || activeTool === "trace") {
      let closestDist = Math.min(60, Math.max(32, 36 / Math.max(zoom, 0.5)));
      const targetElements = activeTool === "trace" ? pcbElements : elements;
      const targetPinMap = activeTool === "trace" ? pcbPinMap : pinMap;
      const targetCompType = activeTool === "trace" ? "pcb_component" : "component";
      
      targetElements.forEach((el) => {
        if (el.type === targetCompType) {
          const comp = el as any;
          const localPins = targetPinMap[comp.componentType] || [];
          const rad = ((comp.rotation || 0) * Math.PI) / 180;
          localPins.forEach((p: any) => {
            const pinGlobalX =
              comp.x + p.x * Math.cos(rad) - p.y * Math.sin(rad);
            const pinGlobalY =
              comp.y + p.x * Math.sin(rad) + p.y * Math.cos(rad);
            const dist = Math.sqrt(
              Math.pow(x - pinGlobalX, 2) + Math.pow(y - pinGlobalY, 2),
            );
            if (dist < closestDist) {
              closestDist = dist;
              snappedX = pinGlobalX;
              snappedY = pinGlobalY;
              foundPin = { x: pinGlobalX, y: pinGlobalY };
            }
          });
        }
      });
      setSnappedPin(foundPin);
    }

    if (
      e.evt.button === 1 ||
      (e.evt.button === 0 && activeTool === "select" && e.target === stage)
    ) {
      // Middle click pan start, or background drag
      setSelectedIds([]); // deselect
      return;
    }

    if (activeTool === "eraser") {
      return; // Handle on child clicks
    }

    if (mode === "schematic") {
      if (tool === "wire") {
        if (!wiring.active) {
          setWiring({
            active: true,
            start: { x: snappedX, y: snappedY },
            current: { x: snappedX, y: snappedY },
          });
        } else {
          // Finish drawing wire
          if (wiring.start && wiring.current) {
            const endPt = { x: snappedX, y: snappedY };
            const obstacles = elements.filter(el => el.type === "component").map(c => ({x: (c as any).x, y: (c as any).y, width: 40, height: 40}));
            const pts = simplifyTracePath(
              getOrthogonalPoints(wiring.start, endPt, obstacles, wireDirection),
            );
            addElement({
              type: "wire",
              points: pts,
              color: activeWireColor,
            });
          }
          setWiring({ active: false, start: null, current: null });
          setSnappedPin(null);
        }
        return;
      }

      if (tool !== "select") {
        const typeLetters: Record<string, string> = {
          resistor: "R",
          capacitor: "C",
          inductor: "L",
          diode: "D",
          zener_diode: "D",
          led: "LED",
          lamp: "LAMP",
          powersupply: "PSU",
          battery: "BT",
          switch: "SW",
          ic: "U",
          seven_segment: "DS",
          ground: "GND",
          arduino_uno: "UNO",
          esp32: "ESP",
          esp32_cam: "CAM",
          xiao_esp32_sense: "XIAO",
          raspberry_pi: "RPI",
          buzzer: "BZ",
          relay: "K",
          relay_module: "K",
          potentiometer: "RV",
          oled: "DISP",
          motor: "M",
          transistor: "Q",
          transistor_pnp: "Q",
          capacitor_elec: "C",
          capacitor_var: "VC",
          audio_amp: "AMP",
          microphone: "MIC",
          photodiode: "PD",
          phototransistor: "PT",
          audio_jack: "J",
          dc_jack: "DC",
          terminal_block: "TB",
          transformer: "TR",
          fuse: "F",
          led_rgb: "RGB",
          temp_sensor: "TEMP",
          current_sensor: "IS",
          voltage_reg: "VR",
          bridge_rectifier: "BR",
          optocoupler: "OPT",
        };

        const count =
          elements.filter(
            (el) =>
              el.type === "component" &&
              (el as ComponentEntity).componentType === tool,
          ).length + 1;

        const prefix = typeLetters[tool] || tool.toUpperCase().slice(0, 2);
        
        let defValue: string | undefined = undefined;
        if (tool === "ac_source") defValue = "220V";
        else if (tool === "battery") defValue = "9V";
        else if (tool === "powersupply") defValue = "5V";
        else if (tool === "resistor") defValue = "1k";
        else if (tool === "capacitor" || tool === "capacitor_elec") defValue = "10uF";
        else if (tool === "capacitor_var") defValue = "10-100pF";
        else if (tool === "inductor") defValue = "1mH";
        else if (tool === "transistor") defValue = "2N2222";
        else if (tool === "transistor_pnp") defValue = "2N3906";
        else if (tool === "mosfet") defValue = "IRFZ44N";
        else if (tool === "mosfet_p") defValue = "IRF4905";
        else if (tool === "ic") defValue = "LM358";
        else if (tool === "timer555") defValue = "NE555";
        else if (tool === "opamp") defValue = "LM741";
        else if (tool === "oled") defValue = "SSD1306";
        else if (tool === "audio_amp") defValue = "LM386";
        else if (tool === "microphone") defValue = "Electret";
        else if (tool === "photodiode") defValue = "IR 5mm 2P";
        else if (tool === "phototransistor") defValue = "IR 5mm 3P";
        else if (tool === "transformer") defValue = "220V/12V";
        else if (tool === "fuse") defValue = "1A 250V";
        else if (tool === "led_rgb") defValue = "RGB CC";
        else if (tool === "temp_sensor") defValue = "DS18B20";
        else if (tool === "current_sensor") defValue = "ACS712";
        else if (tool === "voltage_reg") defValue = "LM7805";
        else if (tool === "bridge_rectifier") defValue = "DB107";
        else if (tool === "optocoupler") defValue = "PC817";
        else if (tool === "audio_jack") defValue = "3.5mm TRS";
        else if (tool === "dc_jack") defValue = "5.5x2.1mm";
        else if (tool === "terminal_block") defValue = "2P 5.08mm";
        else if (tool === "lamp") defValue = "220V";
        else if (["arduino_uno", "attiny85", "raspberry_pi"].includes(tool)) defValue = "5V";
        else if (["esp32", "esp32s3", "esp32_cam", "xiao_esp32_sense", "stm32_bluepill", "esp8266"].includes(tool)) defValue = "3.3V";

        const defaultCustomProps: Record<string, any> = {};
        if (tool === "ac_source") {
          defaultCustomProps.current = 2;
          defaultCustomProps.frequency = 50;
          defaultCustomProps.voltageMode = "RMS";
        } else if (tool === "powersupply" || (tool as string) === "dc_source") {
          defaultCustomProps.current = 1.5;
        } else if (tool === "battery") {
          defaultCustomProps.current = 0.5;
        }

        const newComp: any = {
          type: "component",
          componentType: tool as ComponentType,
          x: snappedX,
          y: snappedY,
          rotation: 0,
          value: defValue,
          name: `${prefix}${count}`,
          customProps: defaultCustomProps,
        };
        const offsets = calculatePinOffsetsForProtoboard(newComp, snappedX, snappedY, elements);
        if (offsets) {
          if (offsets.snappedBodyDelta && offsets.onProtoboard) {
            newComp.x = Math.round((newComp.x + offsets.snappedBodyDelta.x) * 100) / 100;
            newComp.y = Math.round((newComp.y + offsets.snappedBodyDelta.y) * 100) / 100;
          }
          newComp.customProps.pinOffsets = offsets.pinOffsets;
          newComp.customProps.onProtoboard = offsets.onProtoboard;
        }
        addElement(newComp);
      }
    } else {
      // PCB mode
      if (pcbTool === "board") {
        addElement({
          type: "board",
          x: snappedX,
          y: snappedY,
          width: 200,
          height: 150,
        });
        return;
      }

      if (pcbTool === "trace") {
        if (!wiring.active) {
          setWiring({
            active: true,
            start: { x: snappedX, y: snappedY },
            current: { x: snappedX, y: snappedY },
          });
        } else {
          if (wiring.start && wiring.current) {
            const obstaclesList = (() => {
               const comps = pcbElements.filter(el => el.type === "pcb_component").map(c => ({
                  x: (c as any).x, y: (c as any).y, width: 20, height: 20
               }));
               const traceLines = [];
               pcbElements.filter(el => el.type === "trace" && (el as any).layer === activePcbLayer).forEach(t => {
                  const tracePts = (t as any).points;
                  if (tracePts && tracePts.length > 1) {
                     for (let i = 0; i < tracePts.length - 1; i++) {
                        traceLines.push({ p1: tracePts[i], p2: tracePts[i+1] });
                     }
                  }
               });
               (comps as any).traceLines = traceLines;
               return comps;
            })();
            const pts = smartWiring ? astarRoute(wiring.start, wiring.current, obstaclesList as any, 5, "pcb") : get45DegreePoints(wiring.start, wiring.current, wireDirection);
            addElement({
              type: "trace",
              points: pts,
              layer: activePcbLayer,
            });
            if (diffPairActive) {
               // Add a second trace parallel to the first
               const pts2 = pts.map(p => ({ x: p.x + 5, y: p.y + 5 }));
               addElement({
                 type: "trace",
                 points: pts2,
                 layer: activePcbLayer,
               });
            }
          }
          setWiring({ active: false, start: null, current: null });
        }
        return;
      }

      const isVia = pcbTool === "via";
      if (
        [
          "pad",
          "via",
          "dip8",
          "smd",
          "sot23",
          "to220",
          "sop",
          "qfp",
          "bga",
          "pinheader",
          "usb_c",
          "micro_usb",
          "cr2032",
          "ldr_smd",
          "ntc_smd",
          "crystal",
          "copper_pour",
          "fiducial",
          "mounting_hole",
          "test_point",
        ].includes(pcbTool)
      ) {
        const pcbTypeLetters: Record<string, string> = {
          pad: "P",
          via: "V",
          dip8: "U",
          smd: "J",
          sot23: "Q",
          to220: "Q",
          sop: "U",
          qfp: "U",
          bga: "U",
          pinheader: "J",
          usb_c: "J",
          micro_usb: "J",
          cr2032: "BT",
          ldr_smd: "LDR",
          ntc_smd: "NTC",
          crystal: "Y",
          copper_pour: "POUR",
          fiducial: "FID",
          mounting_hole: "H",
          test_point: "TP",
    accelerometer_pcb: "ACC",
    gps_pcb: "GPS",
    gas_sensor_pcb: "GAS",
    };
        const count =
          pcbElements.filter(
            (el) =>
              el.type === "pcb_component" &&
              (el as PcbComponentEntity).componentType === pcbTool,
          ).length + 1;

        addElement({
          type: "pcb_component",
          componentType: pcbTool as PcbComponentType,
          x: snappedX,
          y: snappedY,
          rotation: 0,
          name: `${pcbTypeLetters[pcbTool]}${count}`,
          layer: isVia ? undefined : activePcbLayer,
        });
      }
    }
  };

  const handlePointerMove = (e: any) => {
    const stage = e.target.getStage();
    const pos = stage?.getPointerPosition();
    if (!pos) return;
    const x = (pos.x - pan.x) / zoom;
    const y = (pos.y - pan.y) / zoom;
    let snappedX = snapToGrid(x);
    let snappedY = snapToGrid(y);

    if (activeTool === "probe") {
      let bestProbeX = snappedX;
      let bestProbeY = snappedY;
      let bestDist = Math.min(34, Math.max(22, 26 / Math.max(zoom, 0.5)));
      let snapped = false;
      elements.forEach((el) => {
        if (el.type === "component") {
          const comp = el as ComponentEntity;
          if (comp.componentType === "digital_multimeter") return;
          const rad = ((comp.rotation || 0) * Math.PI) / 180;
          (getComponentPins(comp) || []).forEach((p: any) => {
            const gx = comp.x + p.x * Math.cos(rad) - p.y * Math.sin(rad);
            const gy = comp.y + p.x * Math.sin(rad) + p.y * Math.cos(rad);
            const d = Math.hypot(x - gx, y - gy);
            if (d < bestDist) {
              bestDist = d;
              bestProbeX = gx;
              bestProbeY = gy;
              snapped = true;
            }
          });
        } else if (el.type === "wire") {
          const w = el as WireEntity;
          (w.points || []).forEach((p) => {
            const d = Math.hypot(x - p.x, y - p.y);
            if (d < bestDist) {
              bestDist = d;
              bestProbeX = p.x;
              bestProbeY = p.y;
              snapped = true;
            }
          });
        }
      });
      setProbePos({ x: bestProbeX, y: bestProbeY });
      setSnappedPin(snapped ? { x: bestProbeX, y: bestProbeY } : null);
    } else if (probePos) {
      setProbePos(null);
    }

    if (wiring.active || activeTool === "wire" || activeTool === "trace") {
      let closestDist = Math.min(60, Math.max(32, 36 / Math.max(zoom, 0.5)));
      let foundPin: Point | null = null;
      const isPcb = activeTool === "trace" || mode === "pcb";
      const targetElements = isPcb ? pcbElements : elements;
      const targetPinMap = isPcb ? pcbPinMap : pinMap;
      const targetCompType = isPcb ? "pcb_component" : "component";
      
      targetElements.forEach((el) => {
        if (el.type === targetCompType) {
          const comp = el as any;
          const localPins = targetPinMap[comp.componentType] || [];
          const rad = ((comp.rotation || 0) * Math.PI) / 180;
          localPins.forEach((p: any) => {
            const pinGlobalX =
              comp.x + p.x * Math.cos(rad) - p.y * Math.sin(rad);
            const pinGlobalY =
              comp.y + p.x * Math.sin(rad) + p.y * Math.cos(rad);
            const dist = Math.sqrt(
              Math.pow(x - pinGlobalX, 2) + Math.pow(y - pinGlobalY, 2),
            );
            if (dist < closestDist) {
              closestDist = dist;
              snappedX = pinGlobalX;
              snappedY = pinGlobalY;
              foundPin = { x: pinGlobalX, y: pinGlobalY };
            }
          });
        }
      });
      setSnappedPin(foundPin);
      if (wiring.active) {
        setWiring((prev) => {
          if (prev.current && prev.current.x === snappedX && prev.current.y === snappedY) {
            return prev;
          }
          return { ...prev, current: { x: snappedX, y: snappedY } };
        });
      }
    } else if (snappedPin) {
      setSnappedPin(null);
    }
  };

  const handleWheel = (e: any) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    const pos = stage.getPointerPosition();
    const x = (pos.x - pan.x) / zoom;
    const y = (pos.y - pan.y) / zoom;

    // Check if we are hovering a selected component
    // If so, mouse wheel rotates it instead of zooming
    let hoveringSelected = false;
    let hoveringId = null;
    if (selectedIds.length > 0) {
      for (const el of [...elements, ...pcbElements]) {
        if (selectedIds.includes(el.id)) {
          const cx = (el as any).x;
          const cy = (el as any).y;
          if (
            cx !== undefined &&
            cy !== undefined &&
            Math.abs(cx - x) < 30 &&
            Math.abs(cy - y) < 30
          ) {
            hoveringSelected = true;
            hoveringId = el.id;
            break;
          }
        }
      }
    }

    if (!e.evt.ctrlKey && !e.evt.metaKey && !hoveringSelected && !e.evt.shiftKey) {
      setPan({
        x: pan.x - e.evt.deltaX,
        y: pan.y - e.evt.deltaY,
      });
      return;
    }

    if (hoveringSelected || e.evt.shiftKey) {
      const angleDelta = e.evt.deltaY > 0 ? 90 : -90; // Snap to 90 degrees by default for PCB components
      selectedIds.forEach((id) => {
        const el =
          mode === "schematic"
            ? elements.find((e) => e.id === id)
            : pcbElements.find((e) => e.id === id);

        if (el && "rotation" in el) {
          let rot = ((el as any).rotation || 0) + (e.evt.deltaY > 0 ? 15 : -15);
          if (!e.evt.shiftKey) rot = Math.round(rot / 90) * 90;
          
          if (mode === "pcb") {
             const cx = (el as any).x;
             const cy = (el as any).y;
             const deltaRot = rot - ((el as any).rotation || 0);
             const rad = deltaRot * (Math.PI / 180);
             const cos = Math.cos(rad);
             const sin = Math.sin(rad);
             
             const updates: any[] = [{ id, updates: { rotation: rot } }];
             pcbElements.forEach((p) => {
                 if (p.type === "pcb_component" && (p as any).customProps?.parentId === id) {
                     const px = (p as any).x - cx;
                     const py = (p as any).y - cy;
                     const newX = cx + px * cos - py * sin;
                     const newY = cy + px * sin + py * cos;
                     updates.push({ id: p.id, updates: { x: newX, y: newY } });
                 }
             });
             updateElements(updates);
             setTimeout(() => {
                 const currentPcbElements = pcbElements.map((p) => {
                     const u = updates.find((up) => up.id === p.id);
                     return u ? { ...p, ...u.updates } as any : p;
                 });
                 doAutoRoute(elements, currentPcbElements, setPcbElements, pinMap, astarRoute, uuidv4);
             }, 50);
          } else {
             updateElement(id, { rotation: rot });
          }
        }
      });
      return;
    }

    const scaleBy = 1.1;
    const oldScale = zoom;
    const pointer = stage.getPointerPosition();

    const mousePointTo = {
      x: (pointer.x - pan.x) / oldScale,
      y: (pointer.y - pan.y) / oldScale,
    };

    let newScale = e.evt.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy;
    newScale = Math.max(0.1, Math.min(newScale, 10)); // limits

    setZoom(newScale);
    setPan({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    });
  };

  const drawGrid = useMemo(() => {
    const minX = -pan.x / zoom;
    const minY = -pan.y / zoom;
    const maxX = (size.width - pan.x) / zoom;
    const maxY = (size.height - pan.y) / zoom;

    const renderGridSize = 10;

    const startX = Math.floor(minX / renderGridSize) * renderGridSize;
    const endX = Math.ceil(maxX / renderGridSize) * renderGridSize;
    const startY = Math.floor(minY / renderGridSize) * renderGridSize;
    const endY = Math.ceil(maxY / renderGridSize) * renderGridSize;

    const dotColor =
      mode === "pcb"
        ? boardTheme === "light"
          ? "#94a3b8"
          : "#3a3a45"
        : boardTheme === "light" ? "#94a3b8" : "#475569"; // darker grid for light schematic

    const dots = [];
    for (let x = startX; x <= endX; x += renderGridSize) {
      for (let y = startY; y <= endY; y += renderGridSize) {
        dots.push(
          <Circle key={`${x}-${y}`} x={x} y={y} radius={1} fill={dotColor} />,
        );
      }
    }
    return dots;
  }, [pan, zoom, size, mode, boardTheme]);

  const [simTime, setSimTime] = useState(0);

  useEffect(() => {
    let frameId: number;
    let startTime = performance.now() - simTime * 1000;
    const loop = (time: number) => {
      setSimTime((time - startTime) / 1000);
      frameId = requestAnimationFrame(loop);
    };
    if (isSimulating) {
      startTime = performance.now() - simTime * 1000;
      frameId = requestAnimationFrame(loop);
    } else {
      setSimTime(0);
    }
    return () => cancelAnimationFrame(frameId);
  }, [isSimulating]);

  // Reset simulator state when simulation starts or stops
  useEffect(() => {
    if (isSimulating) {
      stopAllMcus();
      (window as any)._transientState = undefined;
      (window as any)._logicState = {};
    } else {
      stopAllMcus();
    }
  }, [isSimulating]);

  const circuitState = useMemo(() => {
    if (mode !== "schematic")
      return {
        active: new Set<string>(),
        hasShortCircuit: false,
        readings: {} as Record<string, string>,
        pointVoltages: {} as Record<string, number>,
        wireFlows: {} as Record<string, { current: number; direction: 1 | -1 | 0; isAC: boolean; freqHz: number; phaseDeg: number }>,
      };

    stepMcuSimulation(elements, isSimulating, (window as any)._globalAppCode);

    try {
      return simulateDC(elements, pinMap, simTime);
    } catch(err) {
      console.error("simulateDC error:", err);
      return { elements: [], wires: [], readings: {}, hasShortCircuit: false, pointVoltages: {}, active: new Set<string>(), wireFlows: {} as Record<string, { current: number; direction: 1 | -1 | 0; isAC: boolean; freqHz: number; phaseDeg: number }> };
    }
  }, [elements, mode, isSimulating, simTime]);

  
  const { ratsnestLines, netList } = useMemo(() => {
    if (mode !== "pcb" || pcbElements.length === 0 || elements.length === 0) return { ratsnestLines: [], netList: [] };
    const { nets, compPins } = calculateNets(elements);
    const pcbComps = pcbElements.filter((el) => el.type === "pcb_component");
    
    // Build a map of traces to see what's already routed
    // We will do a simple point distance check or just show all unrouted 
    // for ratsnest:
    const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
    
    nets.forEach((net) => {
      const pcbPoints: { x: number; y: number }[] = [];
      pcbComps.forEach((pcbComp: any) => {
        if (!pcbComp.name) return;
        const schPins = compPins.get(pcbComp.name);
        if (schPins) {
          schPins.forEach((pinId, idx) => {
            if (net.has(pinId)) {
              const pcbType = pcbComp.componentType;
              const localPins = getPcbComponentPins(pcbComp);
              if (localPins && localPins[idx]) {
                const rad = (pcbComp.rotation * Math.PI) / 180;
                const pbp = localPins[idx];
                pcbPoints.push({
                  x: pcbComp.x + pbp.x * Math.cos(rad) - pbp.y * Math.sin(rad),
                  y: pcbComp.y + pbp.x * Math.sin(rad) + pbp.y * Math.cos(rad),
                });
              } else {
                pcbPoints.push({ x: pcbComp.x, y: pcbComp.y });
              }
            }
          });
        }
      });
      if (pcbPoints.length > 1) {
        for (let j = 0; j < pcbPoints.length - 1; j++) {
           // We could check if trace exists between p1 and p2. 
           // For simplicity in ratsnest, we just draw if they are far and no trace is near them.
           // Better: just draw all for now if no traces exist, or refine.
           lines.push({ x1: pcbPoints[j].x, y1: pcbPoints[j].y, x2: pcbPoints[j+1].x, y2: pcbPoints[j+1].y });
        }
      }
    });

    // Remove ratsnest lines that are covered by traces
    const traces = pcbElements.filter(el => el.type === "trace") as TraceEntity[];
    const isRouted = (x1: number, y1: number, x2: number, y2: number) => {
       for(const t of traces) {
         if(!t.points || t.points.length < 2) continue;
         const ptFirst = t.points[0];
         const ptLast = t.points[t.points.length - 1];
         const d1 = Math.hypot(ptFirst.x - x1, ptFirst.y - y1) + Math.hypot(ptLast.x - x2, ptLast.y - y2);
         const d2 = Math.hypot(ptFirst.x - x2, ptFirst.y - y2) + Math.hypot(ptLast.x - x1, ptLast.y - y1);
         if (d1 < 10 || d2 < 10) return true;
       }
       return false;
    };
    
    const finalLines = lines.filter(l => !isRouted(l.x1, l.y1, l.x2, l.y2));
    
    return { ratsnestLines: finalLines, netList: nets };
  }, [elements, pcbElements, mode]);

  const activeElements = mode === "schematic" ? elements : pcbElements;
  const sortedActiveElements = [...activeElements].sort((a, b) => {
    const isBgA =
      a.type === "board" ||
      (a.type === "component" &&
        [
          "protoboard",
          "arduino_uno",
          "raspberry_pi",
          "esp32",
          "esp32_cam",
        ].includes(a.componentType));
    const isBgB =
      b.type === "board" ||
      (b.type === "component" &&
        [
          "protoboard",
          "arduino_uno",
          "raspberry_pi",
          "esp32",
          "esp32_cam",
        ].includes(b.componentType));
    if (isBgA && !isBgB) return -1;
    if (!isBgA && isBgB) return 1;
    return 0;
  });

  const bgColor = mode === "pcb" ? boardTheme === "light" ? "bg-[#f1f5f9]" : "bg-[#000000]" : boardTheme === "light" ? "bg-[#ffffe6]" : "bg-[#1e1e24]";

  
  const drcErrors = useMemo(() => {
    if (mode !== "pcb") return [];
    const errors: {x: number, y: number}[] = [];
    const traces = pcbElements.filter((el) => el.type === "trace") as any[];
    const lineIntersects = (p1: any, p2: any, p3: any, p4: any) => {
      const det = (p2.x - p1.x) * (p4.y - p3.y) - (p4.x - p3.x) * (p2.y - p1.y);
      if (det === 0) return null;
      const lambda = ((p4.y - p3.y) * (p4.x - p1.x) + (p3.x - p4.x) * (p4.y - p1.y)) / det;
      const gamma = ((p1.y - p2.y) * (p4.x - p1.x) + (p2.x - p1.x) * (p4.y - p1.y)) / det;
      if (0 < lambda && lambda < 1 && 0 < gamma && gamma < 1) {
        return { x: p1.x + lambda * (p2.x - p1.x), y: p1.y + lambda * (p2.y - p1.y) };
      }
      return null;
    };

    for (let i = 0; i < traces.length; i++) {
      for (let j = i + 1; j < traces.length; j++) {
        const t1 = traces[i], t2 = traces[j];
        if (t1.layer === t2.layer && t1.points && t2.points) {
          for (let m = 0; m < t1.points.length - 1; m++) {
            for (let n = 0; n < t2.points.length - 1; n++) {
              const p1 = t1.points[m], p2 = t1.points[m + 1];
              const p3 = t2.points[n], p4 = t2.points[n + 1];
              const inter = lineIntersects(p1, p2, p3, p4);
              if (inter) errors.push(inter);
            }
          }
        }
      }
    }
    return errors;
  }, [pcbElements, mode]);

  const junctionPoints = useMemo(() => {
    if (mode !== "schematic") return [];
    const ptCounts = new Map<string, number>();

    elements.forEach((el) => {
      if (el.type === "wire") {
        const w = el as any;
        if (w.points && w.points.length >= 2) {
          for (let i = 0; i < w.points.length; i++) {
            const pt = w.points[i];
            const id = `${Math.round(pt.x / 5) * 5},${Math.round(pt.y / 5) * 5}`;
            const isEnd = i === 0 || i === w.points.length - 1;
            ptCounts.set(id, (ptCounts.get(id) || 0) + (isEnd ? 1 : 2));
          }
        }
      } else if (el.type === "component") {
        const pins = getComponentPins(el) || [];
        const rot = ((el as any).rotation || 0) * (Math.PI / 180);
        pins.forEach((pin: any) => {
          const px = pin.x * Math.cos(rot) - pin.y * Math.sin(rot) + (el as any).x;
          const py = pin.x * Math.sin(rot) + pin.y * Math.cos(rot) + (el as any).y;
          const id = `${Math.round(px / 5) * 5},${Math.round(py / 5) * 5}`;
          ptCounts.set(id, (ptCounts.get(id) || 0) + 1);
        });
      }
    });

    const jcts: { x: number; y: number }[] = [];
    ptCounts.forEach((count, id) => {
      if (count >= 3) {
        const [x, y] = id.split(",").map(Number);
        jcts.push({ x, y });
      }
    });
    return jcts;
  }, [elements, mode]);

  return (
    <div
      ref={containerRef}
      className={cn("flex-1 relative overflow-hidden", bgColor)}
      style={{ cursor: activeTool === "select" ? "default" : "crosshair" }}
    >
      {isSimulating && circuitState.hasShortCircuit && mode === "schematic" && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-red-600 border border-red-500/50 text-white px-4 py-2 rounded-md font-bold shadow-[0_0_20px_rgba(220,38,38,0.4)] animate-pulse flex items-center space-x-2 pointer-events-none">
          <TriangleAlert className="w-5 h-5 text-red-100" />
          <span>CURTO-CIRCUITO DETECTADO</span>
        </div>
      )}
      
      {elements
        .filter((el) => el.type === "component" && (el as any).componentType === "buzzer")
        .map((buzzer) => (
          <BuzzerAudio key={buzzer.id} isAlive={isSimulating && circuitState.active.has(buzzer.id)} />
      ))}
      
      {size.width > 0 && size.height > 0 && (
        <Stage
          ref={stageRef}
          width={size.width}
          height={size.height}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onWheel={handleWheel}
          draggable={activeTool === "select"}
          dragDistance={4}
          onDragMove={(e) => {
            if (e.target === e.target.getStage() && activeTool === "select") {
              setPan({ x: e.target.x(), y: e.target.y() });
            }
          }}
          x={pan.x}
          y={pan.y}
          scaleX={zoom}
          scaleY={zoom}
          onClick={(e) => {
            setContextMenu(null);
            if (e.target === stageRef.current) setSelectedIds([]);
          }}
          onTap={(e) => {
            setContextMenu(null);
            if (e.target === stageRef.current) setSelectedIds([]);
          }}
          onContextMenu={(e) => {
            e.evt.preventDefault();
            const stage = stageRef.current;
            if (!stage) return;
            const rect = containerRef.current?.getBoundingClientRect();
            const mx = rect ? e.evt.clientX - rect.left : e.evt.clientX;
            const my = rect ? e.evt.clientY - rect.top : e.evt.clientY;
            const pos = stage.getPointerPosition();
            let hitId: string | null = null;
            if (pos) {
              const cx = (pos.x - stage.x()) / stage.scaleX();
              const cy = (pos.y - stage.y()) / stage.scaleY();
              const pool = mode === "schematic" ? elements : pcbElements;
              for (let i = pool.length - 1; i >= 0; i--) {
                const item: any = pool[i];
                if (item.type === "component" || item.type === "pcb_component") {
                  if (Math.hypot(cx - (item.x || 0), cy - (item.y || 0)) <= 45) {
                    hitId = item.id;
                    break;
                  }
                }
              }
            }
            if (hitId && !selectedIds.includes(hitId)) {
              setSelectedIds([hitId]);
            }
            setContextMenu({ x: mx, y: my, targetId: hitId });
          }}
        >
          <Layer listening={false}>{drawGrid}</Layer>

          <Layer>
            
            {/* Ratsnest rendering */}
            {mode === "pcb" && ratsnestLines.map((line, i) => (
              <Line
                key={`ratsnest-${i}`}
                points={[line.x1, line.y1, line.x2, line.y2]}
                stroke="rgba(255, 255, 255, 0.4)"
                strokeWidth={1}
                dash={[4, 4]}
                listening={false}
              />
            ))}
            
            {sortedActiveElements.map((el) => {

              const isSelected = selectedIds.includes(el.id);

              if (el.type === "board") {
                const board = el as PcbBoardEntity;
                return (
                  <Group
                    key={board.id}
                    x={board.x}
                    y={board.y}
                    draggable={pcbTool === "select"}
                    dragDistance={3}
                    onDragStart={(e) => {
                      e.cancelBubble = true;
                    }}
                    onDragMove={(e) => {
                      e.cancelBubble = true;
                    }}
                    onDragEnd={(e) => {
                      e.cancelBubble = true;
                      let newX = snapToGrid(e.target.x());
                      let newY = snapToGrid(e.target.y());
                      e.target.position({ x: newX, y: newY });
                      updateElement(board.id, { x: newX, y: newY });
                    }}
                    onClick={(e) => {
                      if (pcbTool === "eraser") {
                        e.cancelBubble = true;
                        removeElement(board.id);
                      } else if (pcbTool === "select") {
                        e.cancelBubble = true;
                        setSelectedIds([board.id]);
                      }
                    }}
                    onTap={(e) => {
                      if (pcbTool === "eraser") {
                        e.cancelBubble = true;
                        removeElement(board.id);
                      } else if (pcbTool === "select") {
                        e.cancelBubble = true;
                        setSelectedIds([board.id]);
                      }
                    }}
                  >
                    
                    {(!(board as any).boardShape || (board as any).boardShape === "rect") && (
                      <Rect
                        x={0}
                        y={0}
                        width={board.width}
                        height={board.height}
                        stroke={isSelected ? "#a78bfa" : "#fbbf24"}
                        strokeWidth={isSelected ? 4 : 2}
                        fill={(board as any).boardColor ? 
                           ({
                             green: "rgba(21, 128, 61, 0.8)",
                             red: "rgba(185, 28, 28, 0.8)",
                             blue: "rgba(29, 78, 216, 0.8)",
                             black: "rgba(20, 20, 20, 0.9)",
                             white: "rgba(240, 240, 240, 0.9)",
                             purple: "rgba(126, 34, 206, 0.8)"
                           }[(board as any).boardColor as string] || (boardTheme === "dark" ? "rgba(20,20,30,0.8)" : "rgba(240,240,250,0.8)"))
                           : (boardTheme === "dark" ? "rgba(20,20,30,0.8)" : "rgba(240,240,250,0.8)")}
                        cornerRadius={10}
                      />
                    )}
                    {(board as any).boardShape === "circle" && (
                      <Ellipse
                        x={board.width / 2}
                        y={board.height / 2}
                        radiusX={board.width / 2}
                        radiusY={board.height / 2}
                        stroke={isSelected ? "#a78bfa" : "#fbbf24"}
                        strokeWidth={isSelected ? 4 : 2}
                        fill={(board as any).boardColor ? 
                           ({
                             green: "rgba(21, 128, 61, 0.8)",
                             red: "rgba(185, 28, 28, 0.8)",
                             blue: "rgba(29, 78, 216, 0.8)",
                             black: "rgba(20, 20, 20, 0.9)",
                             white: "rgba(240, 240, 240, 0.9)",
                             purple: "rgba(126, 34, 206, 0.8)"
                           }[(board as any).boardColor as string] || (boardTheme === "dark" ? "rgba(20,20,30,0.8)" : "rgba(240,240,250,0.8)"))
                           : (boardTheme === "dark" ? "rgba(20,20,30,0.8)" : "rgba(240,240,250,0.8)")}
                      />
                    )}
                    {(board as any).boardShape === "triangle" && (
                      <Line
                        points={[board.width / 2, 0, board.width, board.height, 0, board.height]}
                        closed={true}
                        stroke={isSelected ? "#a78bfa" : "#fbbf24"}
                        strokeWidth={isSelected ? 4 : 2}
                        fill={(board as any).boardColor ? 
                           ({
                             green: "rgba(21, 128, 61, 0.8)",
                             red: "rgba(185, 28, 28, 0.8)",
                             blue: "rgba(29, 78, 216, 0.8)",
                             black: "rgba(20, 20, 20, 0.9)",
                             white: "rgba(240, 240, 240, 0.9)",
                             purple: "rgba(126, 34, 206, 0.8)"
                           }[(board as any).boardColor as string] || (boardTheme === "dark" ? "rgba(20,20,30,0.8)" : "rgba(240,240,250,0.8)"))
                           : (boardTheme === "dark" ? "rgba(20,20,30,0.8)" : "rgba(240,240,250,0.8)")}
                        lineJoin="round"
                      />
                    )}
                    
                    {/* Render copper pours here */}
                    {mode === "pcb" && pcbElements.filter((p: any) => p.type === 'pcb_component' && p.componentType === 'copper_pour').map((cp: any) => (
                       <CopperPourGroup 
                           key={"cp_" + cp.id} 
                           board={board} 
                           pcbElements={pcbElements} 
                           activePcbLayer={activePcbLayer}
                           copperPourElement={cp}
                       />
                    ))}


                    {/* Mounting holes at corners */}
                    
                    {(!(board as any).boardShape || (board as any).boardShape === "rect") && (
                      <>
                        <Circle x={10} y={10} radius={4} stroke="#fbbf24" strokeWidth={1} fill="transparent" />
                        <Circle x={board.width - 10} y={10} radius={4} stroke="#fbbf24" strokeWidth={1} fill="transparent" />
                        <Circle x={10} y={board.height - 10} radius={4} stroke="#fbbf24" strokeWidth={1} fill="transparent" />
                        <Circle x={board.width - 10} y={board.height - 10} radius={4} stroke="#fbbf24" strokeWidth={1} fill="transparent" />
                        
                        <Group x={board.width - 40} y={board.height - 40} scaleX={0.2} scaleY={0.2}>
                          <Path data="M 50 25 L 75 70" stroke={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} strokeWidth={8} lineCap="round" />
                          <Path data="M 37.5 47.5 L 75 70" stroke={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} strokeWidth={8} lineCap="round" />
                          <Circle x={50} y={25} radius={12} fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                          <Circle x={75} y={70} radius={12} fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                          <Circle x={25} y={70} radius={12} fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                          <Circle x={37.5} y={47.5} radius={6} fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                          <Text x={-40} y={95} text="ALLVATRONICS" fontSize={26} fontStyle="bold" fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                        </Group>
                      </>
                    )}
                    {(board as any).boardShape === "circle" && (
                      <>
                        <Circle x={board.width/2 + (board.width/2 - 15) * Math.cos(Math.PI/4)} y={board.height/2 + (board.height/2 - 15) * Math.sin(Math.PI/4)} radius={4} stroke="#fbbf24" strokeWidth={1} fill="transparent" />
                        <Circle x={board.width/2 + (board.width/2 - 15) * Math.cos(3*Math.PI/4)} y={board.height/2 + (board.height/2 - 15) * Math.sin(3*Math.PI/4)} radius={4} stroke="#fbbf24" strokeWidth={1} fill="transparent" />
                        <Circle x={board.width/2 + (board.width/2 - 15) * Math.cos(5*Math.PI/4)} y={board.height/2 + (board.height/2 - 15) * Math.sin(5*Math.PI/4)} radius={4} stroke="#fbbf24" strokeWidth={1} fill="transparent" />
                        <Circle x={board.width/2 + (board.width/2 - 15) * Math.cos(7*Math.PI/4)} y={board.height/2 + (board.height/2 - 15) * Math.sin(7*Math.PI/4)} radius={4} stroke="#fbbf24" strokeWidth={1} fill="transparent" />

                        <Group x={board.width/2 - 10} y={board.height - 40} scaleX={0.2} scaleY={0.2}>
                          <Path data="M 50 25 L 75 70" stroke={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} strokeWidth={8} lineCap="round" />
                          <Path data="M 37.5 47.5 L 75 70" stroke={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} strokeWidth={8} lineCap="round" />
                          <Circle x={50} y={25} radius={12} fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                          <Circle x={75} y={70} radius={12} fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                          <Circle x={25} y={70} radius={12} fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                          <Circle x={37.5} y={47.5} radius={6} fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                          <Text x={-40} y={95} text="ALLVATRONICS" fontSize={26} fontStyle="bold" fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                        </Group>
                      </>
                    )}
                    {(board as any).boardShape === "triangle" && (
                      <>
                        <Circle x={board.width/2} y={20} radius={4} stroke="#fbbf24" strokeWidth={1} fill="transparent" />
                        <Circle x={20} y={board.height - 10} radius={4} stroke="#fbbf24" strokeWidth={1} fill="transparent" />
                        <Circle x={board.width - 20} y={board.height - 10} radius={4} stroke="#fbbf24" strokeWidth={1} fill="transparent" />

                        <Group x={board.width/2 - 10} y={board.height - 40} scaleX={0.2} scaleY={0.2}>
                          <Path data="M 50 25 L 75 70" stroke={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} strokeWidth={8} lineCap="round" />
                          <Path data="M 37.5 47.5 L 75 70" stroke={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} strokeWidth={8} lineCap="round" />
                          <Circle x={50} y={25} radius={12} fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                          <Circle x={75} y={70} radius={12} fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                          <Circle x={25} y={70} radius={12} fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                          <Circle x={37.5} y={47.5} radius={6} fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                          <Text x={-40} y={95} text="ALLVATRONICS" fontSize={26} fontStyle="bold" fill={(boardTheme === "light" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.4)")} />
                        </Group>
                      </>
                    )}
                  </Group>
                );
              }
              if (el.type === "wire") {
                const rawPts: Point[] = (el as any).points || [];
                const activePts: Point[] =
                  draggingWire && draggingWire.id === el.id
                    ? draggingWire.points
                    : rawPts;
                const snapStart =
                  activePts.length >= 2
                    ? snapPointToProtoboardHole(activePts[0], elements, 14)
                    : { point: activePts[0], onProtoboard: false };
                const snapEnd =
                  activePts.length >= 2
                    ? snapPointToProtoboardHole(activePts[activePts.length - 1], elements, 14)
                    : { point: activePts[activePts.length - 1], onProtoboard: false };
                const isJumper =
                  mode === "schematic" && (snapStart.onProtoboard || snapEnd.onProtoboard);
                const renderPts = activePts.map((p, idx) => {
                  if (idx === 0 && snapStart.onProtoboard) return snapStart.point;
                  if (idx === activePts.length - 1 && snapEnd.onProtoboard) return snapEnd.point;
                  return p;
                });
                const points = renderPts.map((p) => [p.x, p.y]).flat();
                const wireHitWidth = Math.max(18, 22 / Math.max(zoom, 0.25));
                const handleRadius = Math.max(5, 7 / Math.max(zoom, 0.25));
                const wireStroke = isSelected
                  ? "#4ade80"
                  : mode === "schematic"
                    ? ((el as any).color || "#008400")
                    : "#22c55e";
                const baseWidth = (el as any).width || 2;

                const wireFlow = isSimulating && mode === "schematic" ? (circuitState as any).wireFlows?.[el.id] : undefined;
                const hasLiveFlow = Boolean(wireFlow && wireFlow.current >= 1e-6 && wireFlow.direction !== 0);
                const flowSpeed = hasLiveFlow
                  ? Math.min(95, Math.max(22, 24 + (Math.log10(Math.max(1e-6, wireFlow.current)) + 6) * 10))
                  : 0;
                const visualAcFreq = wireFlow?.isAC
                  ? wireFlow.freqHz <= 5 ? Math.max(0.4, wireFlow.freqHz) : 1.0
                  : 0;
                const flowDashOffset = hasLiveFlow
                  ? wireFlow.isAC
                    ? -Math.sin(2 * Math.PI * visualAcFreq * simTime + ((wireFlow.phaseDeg || 0) * Math.PI) / 180) * 18
                    : -wireFlow.direction * simTime * flowSpeed
                  : 0;
                const flowColor = wireFlow?.isAC ? "#38bdf8" : "#fef08a";

                return (
                  <Group key={el.id}>
                    {isJumper && (
                      <Line
                        points={points}
                        stroke="rgba(15, 23, 42, 0.55)"
                        strokeWidth={isSelected ? baseWidth + 4.5 : baseWidth + 3.2}
                        lineCap="round"
                        lineJoin="round"
                        tension={0.28}
                        listening={false}
                      />
                    )}
                    <Line
                      points={points}
                      stroke={wireStroke}
                      strokeWidth={isSelected ? baseWidth + 1.4 : isJumper ? baseWidth + 1.2 : baseWidth}
                      lineCap="round"
                      lineJoin="round"
                      tension={isJumper ? 0.28 : 0}
                      hitStrokeWidth={wireHitWidth}
                      onPointerDown={(e) => {
                        if (tool === "select") {
                          e.cancelBubble = true;
                          setSelectedIds([el.id]);
                        }
                      }}
                      onClick={(e) => {
                        if (tool === "eraser") {
                          e.cancelBubble = true;
                          removeElement(el.id);
                        } else if (tool === "select") {
                          e.cancelBubble = true;
                          setSelectedIds([el.id]);
                        }
                      }}
                      onTap={(e) => {
                        if (tool === "eraser") {
                          e.cancelBubble = true;
                          removeElement(el.id);
                        } else if (tool === "select") {
                          e.cancelBubble = true;
                          setSelectedIds([el.id]);
                        }
                      }}
                    />
                    {hasLiveFlow && (
                      <Line
                        points={points}
                        stroke={flowColor}
                        strokeWidth={Math.max(1.8, baseWidth * 0.85)}
                        dash={wireFlow?.isAC ? [6, 8] : [5, 10]}
                        dashOffset={flowDashOffset}
                        lineCap="round"
                        lineJoin="round"
                        tension={isJumper ? 0.28 : 0}
                        opacity={0.92}
                        listening={false}
                      />
                    )}
                    {isJumper && renderPts.length >= 2 && (
                      <>
                        {/* Dupont Jumper Plug Boots & Metallic Pins Seated on Exact Holes/Pins */}
                        {[renderPts[0], renderPts[renderPts.length - 1]].map((endPt, endIdx) => (
                          <Group key={`jboot_${el.id}_${endIdx}`} x={endPt.x} y={endPt.y} listening={false}>
                            <Rect x={-3.6} y={-3.6} width={7.2} height={7.2} cornerRadius={1.4} fill="#0f172a" stroke={wireStroke} strokeWidth={1.1} />
                            <Circle x={0} y={0} radius={1.6} fill="#e2e8f0" stroke="#475569" strokeWidth={0.5} />
                          </Group>
                        ))}
                      </>
                    )}
                    {isSelected &&
                      tool === "select" &&
                      Array.from({ length: Math.max(0, activePts.length - 1) }).map((_, i) => {
                        const p1 = activePts[i];
                        const p2 = activePts[i + 1];
                        if (!p1 || !p2) return null;
                        const isHoriz = Math.abs(p1.y - p2.y) <= Math.abs(p1.x - p2.x);
                        const mx = (p1.x + p2.x) / 2;
                        const my = (p1.y + p2.y) / 2;
                        const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
                        if (segLen < 8) return null;
                        const pillW = isHoriz ? Math.min(20, Math.max(10, segLen * 0.4)) : 6;
                        const pillH = isHoriz ? 6 : Math.min(20, Math.max(10, segLen * 0.4));

                        return (
                          <Group key={`seg-${i}`}>
                            <Line
                              points={[p1.x, p1.y, p2.x, p2.y]}
                              stroke="transparent"
                              strokeWidth={Math.max(18, 22 / Math.max(zoom, 0.25))}
                              hitStrokeWidth={Math.max(20, 24 / Math.max(zoom, 0.25))}
                              draggable
                              dragDistance={2}
                              onPointerDown={(e) => {
                                e.cancelBubble = true;
                              }}
                              onDragStart={(e) => {
                                e.cancelBubble = true;
                                const stage = e.target.getStage();
                                const pos = stage?.getPointerPosition();
                                if (!pos) return;
                                segDragStartRef.current = {
                                  wireId: el.id,
                                  segIdx: i,
                                  isHoriz,
                                  origPts: rawPts.map((p) => ({ x: p.x, y: p.y })),
                                  startLocalX: (pos.x - pan.x) / zoom,
                                  startLocalY: (pos.y - pan.y) / zoom,
                                };
                                e.target.position({ x: 0, y: 0 });
                                setDraggingWire({ id: el.id, points: rawPts.map((p) => ({ x: p.x, y: p.y })) });
                              }}
                              onDragMove={(e) => {
                                e.cancelBubble = true;
                                const drag = segDragStartRef.current;
                                if (!drag || drag.wireId !== el.id) return;
                                const stage = e.target.getStage();
                                const pos = stage?.getPointerPosition();
                                if (!pos) return;
                                e.target.position({ x: 0, y: 0 });
                                const lx = (pos.x - pan.x) / zoom;
                                const ly = (pos.y - pan.y) / zoom;
                                const targetCoord = drag.isHoriz
                                  ? snapToGrid(drag.origPts[drag.segIdx].y + (ly - drag.startLocalY))
                                  : snapToGrid(drag.origPts[drag.segIdx].x + (lx - drag.startLocalX));
                                const nextPts = computeShiftedSegmentPoints(
                                  drag.origPts,
                                  drag.segIdx,
                                  drag.isHoriz,
                                  targetCoord,
                                );
                                setDraggingWire({ id: el.id, points: nextPts });
                              }}
                              onDragEnd={(e) => {
                                e.cancelBubble = true;
                                e.target.position({ x: 0, y: 0 });
                                const drag = segDragStartRef.current;
                                segDragStartRef.current = null;
                                if (draggingWire && draggingWire.id === el.id) {
                                  updateElement(el.id, { points: simplifyTracePath(draggingWire.points) });
                                } else if (drag && drag.wireId === el.id) {
                                  updateElement(el.id, { points: simplifyTracePath(drag.origPts) });
                                }
                                setDraggingWire(null);
                              }}
                            />
                            <Rect
                              x={mx - pillW / 2}
                              y={my - pillH / 2}
                              width={pillW}
                              height={pillH}
                              cornerRadius={3}
                              fill="#4ade80"
                              stroke="#0f172a"
                              strokeWidth={1}
                              opacity={0.9}
                              listening={false}
                            />
                          </Group>
                        );
                      })}
                    {isSelected &&
                      tool === "select" &&
                      activePts.map((pt: Point, i: number) => (
                        <Circle
                          key={`handle-${i}`}
                          x={pt.x}
                          y={pt.y}
                          radius={handleRadius}
                          hitStrokeWidth={14}
                          fill="#4ade80"
                          stroke="#0f172a"
                          strokeWidth={1.5}
                          draggable
                          dragDistance={2}
                          onPointerDown={(e) => {
                            e.cancelBubble = true;
                          }}
                          onDragStart={(e) => {
                            e.cancelBubble = true;
                            setDraggingWire({
                              id: el.id,
                              points: rawPts.map((p) => ({ x: p.x, y: p.y })),
                            });
                          }}
                          onDragMove={(e) => {
                            e.cancelBubble = true;
                            const nx = snapToGrid(e.target.x());
                            const ny = snapToGrid(e.target.y());
                            e.target.position({ x: nx, y: ny });
                            const basePts =
                              draggingWire && draggingWire.id === el.id
                                ? draggingWire.points
                                : rawPts;
                            const nextPts = basePts.map((p, idx) =>
                              idx === i ? { x: nx, y: ny } : { x: p.x, y: p.y },
                            );
                            setDraggingWire({ id: el.id, points: nextPts });
                          }}
                          onDragEnd={(e) => {
                            e.cancelBubble = true;
                            const nx = snapToGrid(e.target.x());
                            const ny = snapToGrid(e.target.y());
                            const basePts =
                              draggingWire && draggingWire.id === el.id
                                ? draggingWire.points
                                : rawPts;
                            const newPts = basePts.map((p, idx) =>
                              idx === i ? { x: nx, y: ny } : { x: p.x, y: p.y },
                            );
                            setDraggingWire(null);
                            updateElement(el.id, { points: simplifyTracePath(newPts) });
                          }}
                        />
                      ))}
                  </Group>
                );
              }
              if (el.type === "trace") {
                const trace = el as TraceEntity;
                const points = trace.points.map((p) => [p.x, p.y]).flat();
                const isTop = trace.layer === "top";
                const traceHitWidth = Math.max(18, 22 / Math.max(zoom, 0.25));
                let stroke = isSelected
                  ? "#a78bfa"
                  : isTop
                    ? "#ef4444"
                    : "#3b82f6"; // purple if selected, red/blue for layer
                return (
                  <Group key={el.id}>
                    <Line
                      points={points}
                      stroke={stroke}
                      strokeWidth={trace.width || 4}
                      lineCap="round"
                      lineJoin="round"
                      hitStrokeWidth={traceHitWidth}
                      opacity={0.85}
                      onPointerDown={(e) => {
                        if (pcbTool === "select") {
                          e.cancelBubble = true;
                          setSelectedIds([el.id]);
                        }
                      }}
                      onClick={(e) => {
                        if (pcbTool === "eraser") {
                          e.cancelBubble = true;
                          removeElement(el.id);
                        } else if (pcbTool === "select") {
                          e.cancelBubble = true;
                          setSelectedIds([el.id]);
                        }
                      }}
                      onTap={(e) => {
                        if (pcbTool === "eraser") {
                          e.cancelBubble = true;
                          removeElement(el.id);
                        } else if (pcbTool === "select") {
                          e.cancelBubble = true;
                          setSelectedIds([el.id]);
                        }
                      }}
                    />
                    {isSelected && pcbTool === "select" && trace.points.map((pt: any, i: number) => (
                      <Circle
                        key={`handle-${i}`}
                        x={pt.x}
                        y={pt.y}
                        radius={4}
                        fill="#a78bfa"
                        stroke="#fff"
                        strokeWidth={1}
                        draggable
                        onDragMove={(e) => {
                           e.cancelBubble = true;
                        }}
                        onDragEnd={(e) => {
                          e.cancelBubble = true;
                          const newPts = [...trace.points];
                          const targetPt = { x: snapToGrid(e.target.x()), y: snapToGrid(e.target.y()) };
                          if (i === 0) {
                             if (newPts.length > 1) {
                                const pts = get45DegreePoints(targetPt, newPts[1]);
                                newPts.splice(0, 2, ...pts);
                             } else {
                                newPts[0] = targetPt;
                             }
                          } else if (i === trace.points.length - 1) {
                             const pts = get45DegreePoints(newPts[i-1], targetPt);
                             newPts.splice(i-1, 2, ...pts);
                          } else {
                             const pts1 = get45DegreePoints(newPts[i-1], targetPt);
                             const pts2 = get45DegreePoints(targetPt, newPts[i+1]);
                             newPts.splice(i-1, 3, ...pts1, ...pts2.slice(1));
                          }
                          updateElement(el.id, { points: simplifyTracePath(newPts) });
                        }}
                      />
                    ))}
                    {isSelected && pcbTool === "select" && Array.from({ length: trace.points.length - 1 }).map((_, i) => {
                      const p1 = trace.points[i];
                      const p2 = trace.points[i+1];
                      if (!p1 || !p2) return null;
                      const mx = (p1.x + p2.x) / 2;
                      const my = (p1.y + p2.y) / 2;
                      return (
                         <Circle
                           key={`mid-${i}`}
                           x={mx}
                           y={my}
                           radius={4}
                           fill="#a78bfa"
                           opacity={0.5}
                           stroke="#fff"
                           strokeWidth={1}
                           draggable
                           onDragMove={(e) => {
                             e.cancelBubble = true;
                           }}
                           onDragEnd={(e) => {
                             e.cancelBubble = true;
                             const newPts = [...trace.points];
                             const targetPt = { x: snapToGrid(e.target.x()), y: snapToGrid(e.target.y()) };
                             const pts1 = get45DegreePoints(newPts[i], targetPt);
                             const pts2 = get45DegreePoints(targetPt, newPts[i+1]);
                             newPts.splice(i, 2, ...pts1, ...pts2.slice(1));
                             updateElement(el.id, { points: simplifyTracePath(newPts) });
                           }}
                         />
                      );
                    })}
                  </Group>
                );
              }

              if (el.type === "component") {
                const comp = el as ComponentEntity;
                const props = {
                  x: comp.x,
                  y: comp.y,
                  rotation: comp.rotation,
                  selected: isSelected,
                };

                let SymbolView;
                switch (comp.componentType) {
                  case "resistor":
                    SymbolView = ResistorSymbol;
                    break;
                  case "capacitor":
                    SymbolView = CapacitorSymbol;
                    break;
                  case "capacitor_elec":
                    SymbolView = CapacitorElectrolyticSymbol;
                    break;
                  case "inductor":
                    SymbolView = InductorSymbol;
                    break;
                  case "diode":
                    SymbolView = DiodeSymbol;
                    break;
                  case "zener_diode":
                    SymbolView = ZenerDiodeSymbol;
                    break;
                  case "transistor":
                    SymbolView = TransistorSymbol;
                    break;
                  case "transistor_pnp":
                    SymbolView = TransistorPNPSymbol;
                    break;
                  case "mosfet":
                    SymbolView = MosfetSymbol;
                    break;
                  case "mosfet_p":
                    SymbolView = MosfetPSymbol;
                    break;
                  case "timer555":
                    SymbolView = Timer555Symbol;
                    break;
                  case "opamp":
                    SymbolView = OpampSymbol;
                    break;
                  case "logic_gate":
                    SymbolView = LogicGateSymbol;
                    break;
                  case "logic_and":
                    SymbolView = LogicAndSymbol;
                    break;
                  case "logic_or":
                    SymbolView = LogicOrSymbol;
                    break;
                  case "logic_nand":
                    SymbolView = LogicNandSymbol;
                    break;
                  case "logic_not":
                    SymbolView = LogicNotSymbol;
                    break;
                  case "logic_nor":
                    SymbolView = LogicNorSymbol;
                    break;
                  case "logic_xor":
                    SymbolView = LogicXorSymbol;
                    break;
                  case "ac_source":
                    SymbolView = ACSourceSymbol;
                    break;
                  case "voltmeter":
                    SymbolView = VoltmeterSymbol;
                    break;
                  case "ammeter":
                    SymbolView = AmmeterSymbol;
                    break;
                  case "oscilloscope":
                    SymbolView = OscilloscopeSymbol;
                    break;
                  case "seven_segment":
                    SymbolView = SevenSegmentSymbol;
                    break;
                  case "led":
                    SymbolView = LEDSymbol;
                    break;
                  case "powersupply":
                    SymbolView = PowerSupplySymbol;
                    break;
                  case "battery":
                    SymbolView = BatterySymbol;
                    break;
                  case "lamp":
                    SymbolView = LampSymbol;
                    break;
                  case "switch":
                    SymbolView = SwitchSymbol;
                    break;
                  case "ic":
                    SymbolView = ICSymbol;
                    break;
                  case "ground":
                    SymbolView = GroundSymbol;
                    break;
                  case "arduino_uno":
                    SymbolView = ArduinoUnoSymbol;
                    break;
                  case "esp32":
                    SymbolView = ESP32Symbol;
                    break;
                  case "esp32_cam":
                    SymbolView = ESP32CamSymbol;
                    break;
                  case "xiao_esp32_sense":
                    SymbolView = XIAOESP32SenseSymbol;
                    break;
                  case "raspberry_pi":
                    SymbolView = RaspberryPiSymbol;
                    break;
                  case "buzzer":
                    SymbolView = BuzzerSymbol;
                    break;
                  case "relay":
                    SymbolView = RelaySymbol;
                    break;
                  case "relay_module":
                    SymbolView = RelayModuleSymbol;
                    break;
                  case "potentiometer":
                    SymbolView = PotentiometerSymbol;
                    break;
                  case "oled":
                    SymbolView = OLEDSymbol;
                    break;
                  case "motor":
                    SymbolView = MotorSymbol;
                    break;
                  case "servo_motor":
                    SymbolView = ServoMotorSymbol;
                    break;
                  case "attiny85":
                    SymbolView = ATtiny85Symbol;
                    break;
                  case "stm32_bluepill":
                    SymbolView = STM32BluePillSymbol;
                    break;
                  case "protoboard":
                    SymbolView = ProtoboardSymbol;
                    break;
                  case "usb_c":
                    SymbolView = USBCSymbol;
                    break;
                  
                  case "accelerometer_pcb":
                    SymbolView = PCBAccelerometerSymbol;
                    break;
                  case "gps_pcb":
                    SymbolView = PCBGPSSymbol;
                    break;
                  case "gas_sensor_pcb":
                    SymbolView = PCBGasSensorSymbol;
                    break;
                  

                  case "digital_multimeter":
                    SymbolView = DigitalMultimeterSymbol;
                    break;
                  case "esp32s3":
                    SymbolView = ESP32S3Symbol;
                    break;
                  case "micro_usb":
                    SymbolView = MicroUSBSymbol;
                    break;
                                                                        case "ultrasonic":
                    SymbolView = UltrasonicSymbol;
                    break;
                  case "hc05":
                    SymbolView = HC05Symbol;
                    break;
                  case "dht11":
                    SymbolView = DHT11Symbol;
                    break;
                  case "esp8266":
                    SymbolView = ESP8266Symbol;
                    break;
                  case "ldr":
                    SymbolView = LDRSymbol;
                    break;
                  case "ntc":
                    SymbolView = NTCSymbol;
                    break;
                  case "gas_sensor":
                    SymbolView = GasSensorSymbol;
                    break;
                  case "stepper_motor":
                    SymbolView = StepperMotorSymbol;
                    break;
                  case "motor_driver":
                    SymbolView = MotorDriverSymbol;
                    break;
                  case "accelerometer":
                    SymbolView = AccelerometerSymbol;
                    break;
                  case "gps":
                    SymbolView = GPSSymbol;
                    break;
                  case "cr2032":
                    SymbolView = CR2032Symbol;
                    break;
                  case "crystal":
                    SymbolView = CrystalSymbol;
                    break;
                  
                  default:
                    SymbolView = EXTRA_SYMBOLS_MAP[comp.componentType] || GroundSymbol;
                }

                return (
                  <Group
                    key={el.id}
                    x={comp.x}
                    y={comp.y}
                    rotation={comp.rotation}
                    scaleX={comp.customProps?.flipX ? -1 : 1}
                    ref={(node) => {
                      if (!node) return;
                      const flipped = Boolean(comp.customProps?.flipX);
                      node.find("Text").forEach((t: any) => {
                        const prevFlipped = Boolean(t.getAttr("__mirrorCounterFlipped"));
                        if (flipped === prevFlipped) return;
                        const w = typeof t.width === "function" ? t.width() : 0;
                        const prevOffset = t.getAttr("__origOffsetX");
                        if (flipped) {
                          if (prevOffset === undefined) t.setAttr("__origOffsetX", t.offsetX());
                          t.scaleX(-Math.abs(t.scaleX() || 1));
                          t.offsetX((prevOffset ?? t.offsetX()) + w);
                        } else {
                          t.scaleX(Math.abs(t.scaleX() || 1));
                          if (prevOffset !== undefined) t.offsetX(prevOffset);
                        }
                        t.setAttr("__mirrorCounterFlipped", flipped);
                      });
                    }}
                    draggable={tool === "select"}
                    onDragEnd={(e) => {
                      let newX = snapToGrid(e.target.x());
                      let newY = snapToGrid(e.target.y());
                      e.target.position({ x: newX, y: newY });
                      
                      const dx = newX - comp.x;
                      const dy = newY - comp.y;
                      
                      const updates: {id: string, updates: any}[] = [{ id: comp.id, updates: { x: newX, y: newY } }];
                      
                      const offsets = calculatePinOffsetsForProtoboard(comp, newX, newY, elements);
                      if (offsets) {
                        if (offsets.snappedBodyDelta && offsets.onProtoboard) {
                          newX = Math.round((newX + offsets.snappedBodyDelta.x) * 100) / 100;
                          newY = Math.round((newY + offsets.snappedBodyDelta.y) * 100) / 100;
                          e.target.position({ x: newX, y: newY });
                          updates[0].updates.x = newX;
                          updates[0].updates.y = newY;
                        }
                        updates[0].updates.customProps = {
                          ...comp.customProps,
                          pinOffsets: offsets.pinOffsets,
                          onProtoboard: offsets.onProtoboard,
                        };
                      }
                      
                      const movedComponents = [comp];
                      
                      if (comp.componentType === 'protoboard') {
                        elements.forEach(el => {
                          if (el.type === 'component' && el.id !== comp.id) {
                            if (el.x >= comp.x - 315 && el.x <= comp.x + 315 && el.y >= comp.y - 110 && el.y <= comp.y + 110) {
                              const elNewX = snapToGrid(el.x + dx);
                              const elNewY = snapToGrid(el.y + dy);
                              updates.push({
                                id: el.id,
                                updates: { x: elNewX, y: elNewY }
                              });
                              movedComponents.push(el as any);
                            }
                          }
                        });
                      }

                      // Move wires connected to moved components
                      const oldPins: {x: number, y: number}[] = [];
                      movedComponents.forEach(mc => {
                          const rad = (mc.rotation * Math.PI) / 180;
                          (getComponentPins(mc) || []).forEach((p: any) => {
                            const px = mc.x + p.x * Math.cos(rad) - p.y * Math.sin(rad);
                            const py = mc.y + p.x * Math.sin(rad) + p.y * Math.cos(rad);
                            oldPins.push({x: Math.round(px), y: Math.round(py)});
                          });
                      });

                      elements.forEach(el => {
                         if (el.type === "wire") {
                             const wire = el as WireEntity;
                             let changed = false;
                             let isStartConnected = false;
                             let isEndConnected = false;
                             let startPt = wire.points[0];
                             let endPt = wire.points[wire.points.length - 1];

                             if (oldPins.some(op => Math.abs(op.x - Math.round(startPt.x)) < 5 && Math.abs(op.y - Math.round(startPt.y)) < 5)) {
                                 isStartConnected = true;
                                 changed = true;
                             }
                             if (oldPins.some(op => Math.abs(op.x - Math.round(endPt.x)) < 5 && Math.abs(op.y - Math.round(endPt.y)) < 5)) {
                                 isEndConnected = true;
                                 changed = true;
                             }

                             if (changed) {
                                 const newStart = isStartConnected ? { x: startPt.x + dx, y: startPt.y + dy } : startPt;
                                 const newEnd = isEndConnected ? { x: endPt.x + dx, y: endPt.y + dy } : endPt;
                                 const obstacles = elements.filter(el => el.type === "component").map(c => ({x: (c as any).x, y: (c as any).y, width: 40, height: 40}));
                                 updates.push({ id: wire.id, updates: { points: getOrthogonalPoints(newStart, newEnd, obstacles, wireDirection) } });
                             }
                         }
                      });


                      updateElements(updates);

                      // Run auto-route professionally on component move
                      setTimeout(() => {
                        const currentElements = elements.map((el) => {
                          const matchingUpdate = updates.find(u => u.id === el.id);
                          return matchingUpdate ? { ...el, ...matchingUpdate.updates } as any : el;
                        });
                        doAutoRoute(
                          currentElements,
                          pcbElements,
                          setPcbElements,
                          pinMap,
                          astarRoute,
                          uuidv4,
                        );
                      }, 50);
                    }}
                    onClick={(e) => {
                      if (tool === "eraser") {
                        e.cancelBubble = true;
                        removeElement(comp.id);
                      } else if (tool === "select") {
                        e.cancelBubble = true;
                        if (isSimulating && comp.componentType === "switch") {
                          updateElement(comp.id, {
                            customProps: {
                              ...(comp as any).customProps,
                              closed: !(comp as any).customProps?.closed,
                            },
                          });
                        } else {
                          setSelectedIds([comp.id]);
                        }
                      }
                    }}
                    onTap={(e) => {
                      if (tool === "eraser") {
                        e.cancelBubble = true;
                        removeElement(comp.id);
                      } else if (tool === "select") {
                        e.cancelBubble = true;
                        if (isSimulating && comp.componentType === "switch") {
                          updateElement(comp.id, {
                            customProps: {
                              ...(comp as any).customProps,
                              closed: !(comp as any).customProps?.closed,
                            },
                          });
                        } else {
                          setSelectedIds([comp.id]);
                        }
                      }
                    }}
                  >
                    <ProtoboardPinContext.Provider
                      value={{
                        hidePinDots: isComponentOnProtoboard(comp, elements),
                        pinCoords: getComponentPins(comp) || [],
                      }}
                    >
                    <SymbolView
                      x={0}
                      y={0}
                      rotation={0}
                      selected={isSelected}
                      value={comp.value}
                      isOn={
                        isSimulating &&
                        [
                          "led",
                          "motor",
                          "servo_motor",
                          "buzzer",
                          "voltmeter",
                          "ammeter",
                          "oscilloscope",
                          "lamp",
                        ].includes(comp.componentType)
                          ? circuitState.active.has(comp.id)
                          : comp.componentType === "switch"
                            ? comp.customProps?.closed
                            : undefined
                      }
                      voltages={
                        isSimulating &&
                        ["seven_segment", "oled"].includes(comp.componentType)
                          ? (() => {
                              const rad = (comp.rotation * Math.PI) / 180;
                              return (getComponentPins(comp) || []).map(
                                (p) => {
                                  const px =
                                    Math.round(
                                      (comp.x +
                                        p.x * Math.cos(rad) -
                                        p.y * Math.sin(rad)) /
                                        5,
                                    ) * 5;
                                  const py =
                                    Math.round(
                                      (comp.y +
                                        p.x * Math.sin(rad) +
                                        p.y * Math.cos(rad)) /
                                        5,
                                    ) * 5;
                                  return (
                                    (circuitState as any).pointVoltages?.[
                                      `${px},${py}`
                                    ] || 0
                                  );
                                },
                              );
                            })()
                          : undefined
                      }
                      reading={
                        isSimulating && circuitState.active.has(comp.id)
                          ? circuitState.readings[comp.id]
                          : undefined
                      }
                      hasAC={
                        isSimulating &&
                        elements.some(
                          (e) =>
                            e.type === "component" &&
                            (e as ComponentEntity).componentType ===
                              "ac_source",
                        )
                      }
                      broken={
                        isSimulating &&
                        circuitState.readings[comp.id] === "BROKEN!"
                      }
                      customProps={comp.customProps}
                      onUpdate={(updates) => updateElement(comp.id, updates)}
                      isActive={
                        isSimulating && circuitState.active.has(comp.id)
                      }
                      isBroken={
                        isSimulating &&
                        circuitState.readings[comp.id] === "BROKEN!"
                      }
                      draggable={false}
                      id={comp.id}
                      name={comp.name}
                      probeSnapTargets={
                        comp.componentType === "digital_multimeter"
                          ? (() => {
                              const targets: Array<{ x: number; y: number; label?: string }> = [];
                              const mRad = ((comp.rotation || 0) * Math.PI) / 180;
                              const cosM = Math.cos(-mRad);
                              const sinM = Math.sin(-mRad);
                              const toLocal = (gx: number, gy: number) => {
                                const dx = gx - comp.x;
                                const dy = gy - comp.y;
                                return {
                                  x: dx * cosM - dy * sinM,
                                  y: dx * sinM + dy * cosM,
                                };
                              };
                              elements.forEach((other) => {
                                if (other.id === comp.id) return;
                                if (other.type === "component") {
                                  const oc = other as ComponentEntity;
                                  const oRad = ((oc.rotation || 0) * Math.PI) / 180;
                                  (getComponentPins(oc) || []).forEach((p: any, idx: number) => {
                                    const gx = oc.x + p.x * Math.cos(oRad) - p.y * Math.sin(oRad);
                                    const gy = oc.y + p.x * Math.sin(oRad) + p.y * Math.cos(oRad);
                                    const loc = toLocal(gx, gy);
                                    targets.push({ x: loc.x, y: loc.y, label: `${oc.name || oc.componentType}:${idx + 1}` });
                                  });
                                } else if (other.type === "wire") {
                                  ((other as WireEntity).points || []).forEach((pt) => {
                                    const loc = toLocal(pt.x, pt.y);
                                    targets.push({ x: loc.x, y: loc.y });
                                  });
                                }
                              });
                              return targets;
                            })()
                          : undefined
                      }
                    />
                    </ProtoboardPinContext.Provider>

                    <Group
                      x={
                        comp.componentType === "led"
                          ? -16
                          : comp.componentType === "led_rgb"
                            ? -18
                            : comp.componentType === "phototransistor" || comp.componentType === "photodiode"
                              ? -18
                              : comp.componentType === "xiao_esp32_sense"
                                ? -18
                                : 0
                      }
                      y={
                        comp.componentType === "digital_multimeter"
                          ? -106
                          : comp.componentType === "arduino_uno"
                            ? -106
                            : comp.componentType === "raspberry_pi"
                              ? -66
                              : comp.componentType === "oled"
                                ? -70
                                : comp.componentType === "motor_driver"
                                  ? -62
                                  : comp.componentType === "led"
                                    ? -68
                                    : comp.componentType === "led_rgb"
                                      ? -60
                                      : comp.componentType === "xiao_esp32_sense"
                                        ? -54
                                        : comp.componentType === "phototransistor"
                                          ? -52
                                          : comp.componentType === "photodiode"
                                            ? -50
                                            : comp.componentType === "esp32" || comp.componentType === "esp32s3"
                                              ? -98
                                              : comp.componentType === "esp32_cam" || comp.componentType === "stm32_bluepill"
                                                ? -90
                                                : comp.componentType === "esp8266"
                                                  ? -56
                                                  : comp.componentType === "transformer"
                                                    ? -54
                                                    : comp.componentType === "bridge_rectifier" || comp.componentType === "audio_amp"
                                                      ? -48
                                                      : comp.componentType === "gps" || comp.componentType === "gas_sensor" || comp.componentType === "microphone" || comp.componentType === "temp_sensor" || comp.componentType === "voltage_reg" || comp.componentType === "optocoupler" || comp.componentType === "current_sensor"
                                                        ? -44
                                                        : comp.componentType === "fuse"
                                                          ? -40
                                                          : comp.componentType === "ultrasonic" || comp.componentType === "servo_motor"
                                                            ? -38
                                                            : -30
                      }
                      rotation={-comp.rotation}
                    >
                      <Text
                        text={comp.name || ""}
                        fill="#cbd5e1"
                        fontSize={11.5}
                        fontFamily="monospace"
                        fontStyle="bold"
                        align="center"
                      />
                      {!!comp.value && (
                        <Text
                          text={(() => {
                            const ct = comp.componentType as string;
                            if (["ac_source", "dc_source", "powersupply", "battery"].includes(ct)) {
                              const cur =
                                comp.customProps?.current ??
                                (ct === "ac_source" ? 2 : ct === "battery" ? 0.5 : 1.5);
                              const suffix = ct === "ac_source" ? " AC" : " DC";
                              return `${comp.value} · ${cur}A${suffix}`;
                            }
                            return comp.value;
                          })()}
                          y={13}
                          fill="#4ade80"
                          fontSize={10.5}
                          fontFamily="monospace"
                        />
                      )}
                    </Group>
                  </Group>
                );
              }

              if (el.type === "pcb_component") {
                const comp = el as PcbComponentEntity;

                let SymbolView;
                switch (comp.componentType) {
                  case "dip8":
                    SymbolView = PCBDIP8Symbol;
                    break;
                  case "smd":
                    SymbolView = PCBSMDSymbol;
                    break;
                  case "pad":
                    SymbolView = PCBPadSymbol;
                    break;
                  case "via":
                    SymbolView = PCBViaSymbol;
                    break;
                  case "sot23":
                    SymbolView = PCBSot23Symbol;
                    break;
                  case "to220":
                    SymbolView = PCBTo220Symbol;
                    break;
                  case "sop":
                    SymbolView = PCBSopSymbol;
                    break;
                  case "qfp":
                    SymbolView = PCBQfpSymbol;
                    break;
                  case "bga":
                    SymbolView = PCBBGASymbol;
                    break;
                  case "pinheader":
                    SymbolView = PCBPinHeaderSymbol;
                    break;
                  case "usb_c":
                    SymbolView = PCBUSBCSymbol;
                    break;
                  case "micro_usb":
                    SymbolView = PCBMicroUSBSymbol;
                    break;
                  case "cr2032":
                    SymbolView = PCBCR2032Symbol;
                    break;
                  case "ldr_smd":
                    SymbolView = PCBLDRSMDSymbol;
                    break;
                  case "ntc_smd":
                    SymbolView = PCBNTCSMDSymbol;
                    break;
                  case "crystal":
                    SymbolView = PCBCrystalSymbol;
                    break;
                  case "copper_pour":
                    SymbolView = PCBCopperPourSymbol;
                    break;
                  case "fiducial":
                    SymbolView = PCBFiducialSymbol;
                    break;
                  case "mounting_hole":
                    SymbolView = PCBMountingHoleSymbol;
                    break;
                  case "test_point":
                    SymbolView = PCBTestPointSymbol;
                    break;
                  case "silkscreen_text":
                    SymbolView = PCBSilkscreenTextSymbol;
                    break;
                  default:
                    {
                      const typeForSchematic = comp.componentType as any;
                      let InnerSymbol: any = PCBPadSymbol;
                      switch (typeForSchematic) {
                          case "resistor":
                            InnerSymbol = ResistorSymbol;
                            break;
                          case "capacitor":
                            InnerSymbol = CapacitorSymbol;
                            break;
                          case "capacitor_elec":
                            InnerSymbol = CapacitorElectrolyticSymbol;
                            break;
                          case "inductor":
                            InnerSymbol = InductorSymbol;
                            break;
                          case "diode":
                            InnerSymbol = DiodeSymbol;
                            break;
                          case "zener_diode":
                            InnerSymbol = ZenerDiodeSymbol;
                            break;
                          case "transistor":
                            InnerSymbol = TransistorSymbol;
                            break;
                          case "transistor_pnp":
                            InnerSymbol = TransistorPNPSymbol;
                            break;
                          case "mosfet":
                            InnerSymbol = MosfetSymbol;
                            break;
                          case "mosfet_p":
                            InnerSymbol = MosfetPSymbol;
                            break;
                          case "timer555":
                            InnerSymbol = Timer555Symbol;
                            break;
                          case "opamp":
                            InnerSymbol = OpampSymbol;
                            break;
                          case "logic_gate":
                          case "logic_and":
                          case "logic_or":
                          case "logic_nand":
                          case "logic_not":
                          case "logic_nor":
                          case "logic_xor":
                            InnerSymbol = LogicGateSymbol;
                            break;
                          case "ac_source":
                          case "dc_source":
                            InnerSymbol = ACSourceSymbol;
                            break;
                          case "switch":
                          case "pushbutton":
                            InnerSymbol = ACSourceSymbol; /* TODO */
                            break;
                          case "led":
                            InnerSymbol = ACSourceSymbol;
                            break;
                          case "lamp":
                            InnerSymbol = ACSourceSymbol;
                            break;
                          case "motor":
                          case "servo_motor":
                          case "stepper_motor":
                            InnerSymbol = MotorSymbol;
                            break;
                          case "buzzer":
                          case "speaker":
                            InnerSymbol = BuzzerSymbol;
                            break;
                          case "antenna":
                            InnerSymbol = ModuleSymbol;
                            break;
                          case "microphone":
                            InnerSymbol = ModuleSymbol;
                            break;
                          case "battery":
                            InnerSymbol = PowerSupplySymbol;
                            break;
                          case "voltmeter":
                          case "ammeter":
                          case "ohmmeter":
                          case "oscilloscope":
                          case "multimeter":
                          case "digital_multimeter":
                            InnerSymbol = VoltmeterSymbol;
                            break;
                          case "ldr":
                          case "photodiode":
                          case "thermistor":
                            InnerSymbol = ModuleSymbol;
                            break;
                          case "potentiometer":
                            InnerSymbol = PotentiometerSymbol;
                            break;
                          case "transformer":
                            InnerSymbol = ModuleSymbol;
                            break;
                          case "relay":
                            InnerSymbol = RelaySymbol;
                            break;
                          case "arduino_uno":
                          case "esp32":
                          case "esp32_cam":
                          case "xiao_esp32_sense":
                          case "raspberry_pi":
                          case "attiny85":
                          case "stm32_bluepill":
                            InnerSymbol = ICSymbol;
                            break;
                          case "ic":
                            InnerSymbol = ICSymbol;
                            break;
                          default:
                            InnerSymbol = PCBPadSymbol;
                      }

                      const PCBGenericSymbol = ({ x, y, rotation, selected, customProps, compName, componentType, layer, value }: any) => {
                          let w = 40, h = 40;
                          let cx = 0, cy = 0;
                          const pins = getPcbComponentPins({ componentType, name: compName, customProps });
                          const isUno = componentType === "arduino_uno";
                          const isPi = componentType === "raspberry_pi";

                          if (isUno) {
                              w = 112;
                              h = 86;
                              cx = 0;
                              cy = 0;
                          } else if (isPi) {
                              w = 136;
                              h = 90;
                              cx = 0;
                              cy = 0;
                          } else if (pins && pins.length > 0) {
                              const xs = pins.map((p: any) => p.x);
                              const ys = pins.map((p: any) => p.y);
                              xs.push(0);
                              ys.push(0);
                              const minX = Math.min(...xs);
                              const maxX = Math.max(...xs);
                              const minY = Math.min(...ys);
                              const maxY = Math.max(...ys);
                              w = Math.max(28, (maxX - minX) + 18);
                              h = Math.max(28, (maxY - minY) + 18);
                              cx = (minX + maxX) / 2;
                              cy = (minY + maxY) / 2;
                          }

                          const unoTopLabels = ["G", "13", "12", "11", "10", "9", "8", "7", "6", "5", "4", "3", "2", "1"];
                          const unoPwrLabels = ["R", "3V", "5V", "G", "G", "VI"];
                          const unoAnalogLabels = ["A0", "A1", "A2", "A3", "A4", "A5"];
                          const isLightBoard = boardTheme === "light";
                          const silkStroke = isLightBoard ? "#0f172a" : "#ffffff";
                          const silkText = isLightBoard ? "#0f172a" : "#e2e8f0";
                          const silkSub = isLightBoard ? "#334155" : "#94a3b8";
                          const padColor = layer === "bottom" ? "#60a5fa" : "#d4af37";
                          return (
                             <Group x={x} y={y} rotation={rotation} draggable={false}>
                                {/* Silkscreen outline */}
                                <Rect
                                  x={cx - w/2}
                                  y={cy - h/2}
                                  width={w}
                                  height={h}
                                  fill={isUno ? (isLightBoard ? "rgba(0, 115, 120, 0.16)" : "rgba(0, 115, 120, 0.14)") : isPi ? "rgba(22, 101, 52, 0.14)" : isLightBoard ? "rgba(15,23,42,0.03)" : "rgba(255,255,255,0.02)"}
                                  stroke={silkStroke}
                                  strokeWidth={1.6}
                                  cornerRadius={isUno || isPi ? 5 : 2}
                                />
                                {isUno && (
                                  <>
                                    {/* Mounting holes matching 3D board corners */}
                                    {[[-48, -36], [48, -36], [-48, 36], [48, 36]].map(([hx, hy], idx) => (
                                      <Group key={`mh-${idx}`} x={hx} y={hy}>
                                        <Circle radius={3.2} stroke={silkStroke} strokeWidth={0.9} />
                                        <Circle radius={1.7} fill="#0f0f13" />
                                      </Group>
                                    ))}
                                    {/* USB-B & Barrel Jack outlines */}
                                    <Rect x={-60} y={-24} width={22} height={18} stroke={silkSub} strokeWidth={1.1} fill={isLightBoard ? "rgba(71,85,105,0.16)" : "rgba(148,163,184,0.12)"} cornerRadius={2} />
                                    <Text text="USB" x={-57} y={-18} fontSize={5.5} fill={silkText} />
                                    <Rect x={-58} y={10} width={20} height={16} stroke={silkSub} strokeWidth={1.1} fill={isLightBoard ? "rgba(15,23,42,0.22)" : "rgba(15,23,42,0.45)"} cornerRadius={2} />
                                    <Text text="UNO R3" x={-16} y={-5} fontSize={8.5} fontStyle="bold" fill={silkText} />
                                    <Text text="POWER" x={-26} y={24} fontSize={4.8} fontStyle="bold" fill={isLightBoard ? "#b91c1c" : "#fca5a5"} />
                                    <Text text="ANALOG" x={16} y={24} fontSize={4.8} fontStyle="bold" fill={isLightBoard ? "#6d28d9" : "#c4b5fd"} />
                                    {/* Pin labels synced tightly to ARDUINO_UNO_3D_PINS */}
                                    {unoTopLabels.map((lbl, i) => (
                                      <Text key={`ut-${i}`} text={lbl} x={4 + (-27 + i * 4.15) - 4} y={-33} fontSize={3.6} fill={lbl === "G" ? (isLightBoard ? "#0369a1" : "#38bdf8") : silkText} width={8} align="center" />
                                    ))}
                                    {unoPwrLabels.map((lbl, i) => (
                                      <Text key={`up-${i}`} text={lbl} x={-14 + (-10.5 + i * 4.2) - 4} y={30.5} fontSize={3.2} fill={lbl === "5V" || lbl === "VI" ? (isLightBoard ? "#b91c1c" : "#fca5a5") : lbl === "3V" ? (isLightBoard ? "#b45309" : "#fcd34d") : (isLightBoard ? "#0369a1" : "#7dd3fc")} width={8} align="center" />
                                    ))}
                                    {unoAnalogLabels.map((lbl, i) => (
                                      <Text key={`ua-${i}`} text={lbl} x={26 + (-10.5 + i * 4.2) - 4} y={30.5} fontSize={3.2} fontStyle="bold" fill={isLightBoard ? "#5b21b6" : "#ddd6fe"} width={8} align="center" />
                                    ))}
                                  </>
                                )}
                                {/* Silkscreen component value hint for other large boards */}
                                {!isUno && value && (
                                  <Text text={String(value)} x={cx - w/2 + 4} y={cy - 5} width={w - 8} align="center" fontSize={7} fill={silkSub} listening={false} />
                                )}
                                {/* Crisp non-overlapping annular rings */}
                                {pins && pins.map((p, i) => {
                                  const isUnoAnalog = isUno && i >= 20;
                                  const isDenseMcu = ["raspberry_pi", "esp32", "esp32s3", "esp32_cam", "stm32_bluepill"].includes(componentType);
                                  const isStdMcu = ["arduino_uno", "xiao_esp32_sense", "esp8266", "attiny85"].includes(componentType);
                                  const ringRadius = isDenseMcu ? 1.75 : isStdMcu ? 2.05 : 2.9;
                                  return (
                                    <Group key={i} x={p.x} y={p.y}>
                                      <Circle radius={ringRadius} fill={isUnoAnalog ? "#a78bfa" : padColor} stroke="#0f172a" strokeWidth={0.55} />
                                      <Circle radius={ringRadius * 0.44} fill="#0f0f13" />
                                    </Group>
                                  );
                                })}
                                {selected && <Rect x={cx - w/2 - 3} y={cy - h/2 - 3} width={w + 6} height={h + 6} stroke="#a78bfa" strokeWidth={2} dash={[4,4]} listening={false} />}
                             </Group>
                          );
                      };
                      SymbolView = (props: any) => <PCBGenericSymbol {...props} compName={comp.name} componentType={comp.componentType} layer={comp.layer} value={comp.value} />;
                    }
                }

                let dimText = "";
                switch (comp.componentType) {
                  case "dip8": dimText = "L:9.5mm W:6.5mm"; break;
                  case "smd": dimText = "L:3.2mm W:1.6mm"; break;
                  case "sot23": dimText = "L:2.9mm W:1.3mm"; break;
                  case "to220": dimText = "L:10mm W:4.5mm"; break;
                  case "sop": dimText = "L:5mm W:6mm"; break;
                  case "qfp": dimText = "L:10mm W:10mm"; break;
                  case "bga": dimText = "L:12mm W:12mm"; break;
                  case "cr2032": dimText = "D:20mm"; break;
                  case "crystal": dimText = "L:11.5mm W:4.7mm"; break;
                  case "pad":
                  case "via":
                  case "mounting_hole":
                  case "test_point":
                  case "fiducial":
                    dimText = ""; break;
                  default: dimText = "L:- W:-"; break;
                }

                const compPins = getPcbComponentPins({
                  componentType: comp.componentType,
                  name: comp.name,
                  customProps: comp.customProps,
                });
                const xs = compPins.length > 0 ? [...compPins.map((p: any) => p.x), 0] : [0];
                const ys = compPins.length > 0 ? [...compPins.map((p: any) => p.y), 0] : [0];
                const pad = 12;
                const minX = Math.min(...xs) - pad;
                const maxX = Math.max(...xs) + pad;
                const minY = Math.min(...ys) - pad;
                const maxY = Math.max(...ys) + pad;
                const hitW = Math.max(40, maxX - minX);
                const hitH = Math.max(40, maxY - minY);
                const hitX = (minX + maxX) / 2 - hitW / 2;
                const hitY = (minY + maxY) / 2 - hitH / 2;

                return (
                  <Group
                    key={el.id}
                    x={comp.x}
                    y={comp.y}
                    rotation={comp.rotation}
                    scaleX={comp.customProps?.flipX ? -1 : 1}
                    ref={(node) => {
                      if (!node) return;
                      const flipped = Boolean(comp.customProps?.flipX);
                      node.find("Text").forEach((t: any) => {
                        const prevFlipped = Boolean(t.getAttr("__mirrorCounterFlipped"));
                        if (flipped === prevFlipped) return;
                        const w = typeof t.width === "function" ? t.width() : 0;
                        const prevOffset = t.getAttr("__origOffsetX");
                        if (flipped) {
                          if (prevOffset === undefined) t.setAttr("__origOffsetX", t.offsetX());
                          t.scaleX(-Math.abs(t.scaleX() || 1));
                          t.offsetX((prevOffset ?? t.offsetX()) + w);
                        } else {
                          t.scaleX(Math.abs(t.scaleX() || 1));
                          if (prevOffset !== undefined) t.offsetX(prevOffset);
                        }
                        t.setAttr("__mirrorCounterFlipped", flipped);
                      });
                    }}
                    draggable={pcbTool === "select"}
                    dragDistance={2}
                    onPointerDown={(e) => {
                      if (pcbTool === "select") {
                        e.cancelBubble = true;
                        setSelectedIds([comp.id]);
                      }
                    }}
                    onDragStart={(e) => {
                      e.cancelBubble = true;
                      setSelectedIds([comp.id]);
                    }}
                    onDragMove={(e) => {
                      e.cancelBubble = true;
                    }}
                    onDragEnd={(e) => {
                      e.cancelBubble = true;
                      let newX = snapToGrid(e.target.x());
                      let newY = snapToGrid(e.target.y());
                      e.target.position({ x: newX, y: newY });
                      
                      const dx = newX - comp.x;
                      const dy = newY - comp.y;
                      const updates: {id: string, updates: any}[] = [{ id: comp.id, updates: { x: newX, y: newY } }];
                      pcbElements.forEach((p) => {
                         if (p.type === "pcb_component" && (p as any).customProps?.parentId === comp.id) {
                            updates.push({ id: p.id, updates: { x: (p as any).x + dx, y: (p as any).y + dy } });
                         }
                      });
                      updateElements(updates);

                      // Run auto-route professionally on component move
                      setTimeout(() => {
                        const currentPcbElements = pcbElements.map((el) => {
                          const u = updates.find((up) => up.id === el.id);
                          return u ? { ...el, ...u.updates } as any : el;
                        });
                        doAutoRoute(
                          elements,
                          currentPcbElements,
                          setPcbElements,
                          pinMap,
                          astarRoute,
                          uuidv4,
                        );
                      }, 50);
                    }}
                    onClick={(e) => {
                      if (pcbTool === "eraser") {
                        e.cancelBubble = true;
                        removeElement(comp.id);
                      } else if (pcbTool === "select") {
                        e.cancelBubble = true;
                        setSelectedIds([comp.id]);
                      }
                    }}
                    onTap={(e) => {
                      if (pcbTool === "eraser") {
                        e.cancelBubble = true;
                        removeElement(comp.id);
                      } else if (pcbTool === "select") {
                        e.cancelBubble = true;
                        setSelectedIds([comp.id]);
                      }
                    }}
                  >
                    {/* Generous transparent hit area for fluid touch & click selection */}
                    <Rect
                      x={hitX}
                      y={hitY}
                      width={hitW}
                      height={hitH}
                      fill={isSelected ? "rgba(167, 139, 250, 0.08)" : "rgba(0, 0, 0, 0.001)"}
                      stroke={isSelected ? "rgba(167, 139, 250, 0.45)" : undefined}
                      strokeWidth={isSelected ? 1 : 0}
                      cornerRadius={4}
                      dash={isSelected ? [3, 3] : undefined}
                      listening={true}
                    />
                    <SymbolView
                      x={0}
                      y={0}
                      rotation={0}
                      selected={isSelected}
                      layer={comp.layer}
                      value={comp.value}
                      customProps={comp.customProps}
                      onUpdate={(updates) => updateElement(comp.id, updates)}
                    />

                    <Group x={minX} y={minY - 14} rotation={-comp.rotation}>
                      <Text
                        text={comp.name || ""}
                        fill={boardTheme === "light" ? "#0f172a" : "#e2e8f0"}
                        fontSize={11}
                        fontFamily="monospace"
                        fontStyle="bold"
                      />
                    </Group>
                  </Group>
                );
              }

              return null;
            })}

                        {mode === "pcb" && drcErrors.map((err, i) => (
              <Group key={`drc-${i}`} x={err.x} y={err.y}>
                 <Circle radius={6} stroke="yellow" strokeWidth={2} />
                 <Line points={[-4, -4, 4, 4]} stroke="yellow" strokeWidth={2} />
                 <Line points={[-4, 4, 4, -4]} stroke="yellow" strokeWidth={2} />
              </Group>
            ))}
            {junctionPoints.map((pt, idx) => (
              <Circle
                key={`junction-${idx}`}
                x={pt.x}
                y={pt.y}
                radius={3.5}
                fill="#008400"
              />
            ))}

            {wiring.active &&
              wiring.start &&
              wiring.current &&
              (() => {
                const obs = mode === "schematic" ? 
    elements.filter(el => el.type === "component").map(c => ({x: (c as any).x, y: (c as any).y, width: 40, height: 40})) 
  : (() => {
      // In PCB mode, gather components and traces for intelligent obstacle avoidance
      const comps = pcbElements.filter(el => el.type === "pcb_component").map(c => ({
         x: (c as any).x, y: (c as any).y, width: 20, height: 20
      }));
      const traceLines = [];
      pcbElements.filter(el => el.type === "trace" && (el as any).layer === activePcbLayer).forEach(t => {
         const pts = (t as any).points;
         if (pts && pts.length > 1) {
            for (let i = 0; i < pts.length - 1; i++) {
               traceLines.push({ p1: pts[i], p2: pts[i+1] });
            }
         }
      });
      (comps as any).traceLines = traceLines;
      return comps;
  })();

                 const pts = mode === "pcb" ? (smartWiring ? astarRoute(wiring.start!, wiring.current!, obs as any, 5, "pcb") : get45DegreePoints(wiring.start!, wiring.current!, wireDirection)) : getOrthogonalPoints(wiring.start!, wiring.current!, obs, wireDirection);
                return (
                  <Line
                    points={pts.flatMap((p) => [p.x, p.y])}
                    stroke={
                      mode === "pcb"
                        ? activePcbLayer === "top"
                          ? "#ef4444"
                          : "#3b82f6"
                        : activeWireColor
                    }
                    strokeWidth={mode === "pcb" ? 4 : 2}
                    lineCap="round"
                    lineJoin="round"
                    dash={mode === "pcb" ? [] : [4, 4]}
                    opacity={mode === "pcb" ? 0.85 : 1}
                    listening={false}
                  />
                );
              })()}

            {snappedPin && (activeTool === "wire" || activeTool === "trace") && (
              <Group x={snappedPin.x} y={snappedPin.y} listening={false}>
                <Circle
                  radius={Math.max(8, 10 / Math.max(zoom, 0.5))}
                  stroke="#4ade80"
                  strokeWidth={2}
                  fill="rgba(74, 222, 128, 0.18)"
                />
                <Circle radius={3} fill="#4ade80" />
              </Group>
            )}

            {activeTool === "probe" &&
              probePos &&
              isSimulating &&
              (() => {
                const ptId =
                  Math.round(probePos.x / 5) * 5 +
                  "," +
                  Math.round(probePos.y / 5) * 5;
                let volt = (circuitState as any).pointVoltages?.[ptId];
                // Fuzzy lookup if slightly off 5px grid
                if (volt === undefined && (circuitState as any).pointVoltages) {
                  const pv = (circuitState as any).pointVoltages;
                  let bestD = 12;
                  for (const key of Object.keys(pv)) {
                    const [kx, ky] = key.split(",").map(Number);
                    const d = Math.hypot(probePos.x - kx, probePos.y - ky);
                    if (d < bestD) {
                      bestD = d;
                      volt = pv[key];
                    }
                  }
                }
                const hasContact = volt !== undefined && !isNaN(volt) && isFinite(volt);

                return (
                  <Group x={probePos.x} y={probePos.y} listening={false}>
                    {snappedPin && (
                      <Circle
                        x={0}
                        y={0}
                        radius={10}
                        fill="rgba(34, 197, 94, 0.22)"
                        stroke="#22c55e"
                        strokeWidth={1.8}
                      />
                    )}
                    <Line
                      points={[0, 0, 10, -10, 10, -30]}
                      stroke={hasContact ? "#22c55e" : "#f59e0b"}
                      strokeWidth={2}
                    />
                    <Circle x={0} y={0} radius={4} fill={hasContact ? "#22c55e" : "#f59e0b"} />
                    <Rect
                      x={8}
                      y={-48}
                      width={56}
                      height={18}
                      fill="#0f172a"
                      cornerRadius={3}
                      stroke={hasContact ? "#22c55e" : "#f59e0b"}
                      strokeWidth={1.2}
                    />
                    <Text
                      x={11}
                      y={-43}
                      width={50}
                      align="center"
                      text={
                        hasContact
                          ? `${Math.abs(volt) >= 1e-3 || volt === 0 ? volt.toFixed(2) : (volt * 1000).toFixed(1)} ${Math.abs(volt) < 1e-3 && volt !== 0 ? "mV" : "V"}`
                          : "N/C"
                      }
                      fill={hasContact ? "#4ade80" : "#fbbf24"}
                      fontSize={9}
                      fontFamily="monospace"
                      fontStyle="bold"
                    />
                  </Group>
                );
              })()}
          </Layer>
        </Stage>
      )}

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          className="fixed inset-0 z-[95]"
          onClick={() => setContextMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            setContextMenu(null);
          }}
        >
          <div
            className="absolute min-w-[205px] rounded-xl bg-[#161722]/98 backdrop-blur-md border border-[#2f3244] shadow-2xl py-1.5 text-xs text-slate-200 overflow-hidden"
            style={{
              left: Math.min(
                (containerRef.current?.getBoundingClientRect().left || 0) + contextMenu.x,
                window.innerWidth - 220
              ),
              top: Math.min(
                (containerRef.current?.getBoundingClientRect().top || 0) + contextMenu.y,
                window.innerHeight - 360
              ),
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {selectedIds.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    rotateSelectedBy(90);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 hover:bg-emerald-600/20 hover:text-emerald-300 flex items-center justify-between cursor-pointer"
                >
                  <span>{isEnEditor ? "Rotate +90°" : "Rodar +90°"}</span>
                  <span className="text-[10px] font-mono text-slate-400">Ctrl+R</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    rotateSelectedBy(-90);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 hover:bg-emerald-600/20 hover:text-emerald-300 flex items-center justify-between cursor-pointer"
                >
                  <span>{isEnEditor ? "Rotate -90°" : "Rodar -90°"}</span>
                  <span className="text-[10px] font-mono text-slate-400">↺</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    mirrorSelected();
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 hover:bg-emerald-600/20 hover:text-emerald-300 flex items-center justify-between cursor-pointer"
                >
                  <span>
                    {isEnEditor
                      ? "Mirror Polarity (Flip X)"
                      : "Espelhar Polaridade (sem girar)"}
                  </span>
                </button>
                <div className="my-1 border-t border-[#262837]" />
                <button
                  type="button"
                  onClick={() => {
                    copySelected();
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 hover:bg-emerald-600/20 hover:text-emerald-300 flex items-center justify-between cursor-pointer"
                >
                  <span>{isEnEditor ? "Copy" : "Copiar"}</span>
                  <span className="text-[10px] font-mono text-slate-400">Ctrl+C</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cutSelected();
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 hover:bg-emerald-600/20 hover:text-emerald-300 flex items-center justify-between cursor-pointer"
                >
                  <span>{isEnEditor ? "Cut" : "Cortar"}</span>
                  <span className="text-[10px] font-mono text-slate-400">Ctrl+X</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    duplicateSelected();
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 hover:bg-emerald-600/20 hover:text-emerald-300 flex items-center justify-between cursor-pointer"
                >
                  <span>{isEnEditor ? "Duplicate" : "Duplicar"}</span>
                  <span className="text-[10px] font-mono text-slate-400">Ctrl+D</span>
                </button>
                <div className="my-1 border-t border-[#262837]" />
                <button
                  type="button"
                  onClick={() => {
                    reorderSelected("front");
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 hover:bg-emerald-600/20 hover:text-emerald-300 flex items-center justify-between cursor-pointer"
                >
                  <span>{isEnEditor ? "Bring Forward" : "Trazer para a Frente"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    reorderSelected("back");
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 hover:bg-emerald-600/20 hover:text-emerald-300 flex items-center justify-between cursor-pointer"
                >
                  <span>{isEnEditor ? "Send Backward" : "Enviar para Trás"}</span>
                </button>
                <div className="my-1 border-t border-[#262837]" />
                <button
                  type="button"
                  onClick={() => {
                    deleteSelected();
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 hover:bg-rose-500/20 text-rose-400 flex items-center justify-between cursor-pointer"
                >
                  <span>{isEnEditor ? "Delete" : "Apagar"}</span>
                  <span className="text-[10px] font-mono text-rose-400/70">Del</span>
                </button>
              </>
            )}
            {selectedIds.length === 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    pasteItems();
                    setContextMenu(null);
                  }}
                  disabled={!clipboardRef.current?.items?.length}
                  className="w-full px-3 py-1.5 hover:bg-emerald-600/20 hover:text-emerald-300 disabled:opacity-40 flex items-center justify-between cursor-pointer"
                >
                  <span>{isEnEditor ? "Paste" : "Colar"}</span>
                  <span className="text-[10px] font-mono text-slate-400">Ctrl+V</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    performUndo();
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 hover:bg-emerald-600/20 hover:text-emerald-300 flex items-center justify-between cursor-pointer"
                >
                  <span>{isEnEditor ? "Undo" : "Retroceder"}</span>
                  <span className="text-[10px] font-mono text-slate-400">Ctrl+Z</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    performRedo();
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 hover:bg-emerald-600/20 hover:text-emerald-300 flex items-center justify-between cursor-pointer"
                >
                  <span>{isEnEditor ? "Redo" : "Refazer"}</span>
                  <span className="text-[10px] font-mono text-slate-400">Ctrl+Y</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const pool = mode === "schematic" ? elements : pcbElements;
                    setSelectedIds(pool.map((el) => el.id));
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 hover:bg-emerald-600/20 hover:text-emerald-300 flex items-center justify-between cursor-pointer"
                >
                  <span>{isEnEditor ? "Select All" : "Selecionar Tudo"}</span>
                  <span className="text-[10px] font-mono text-slate-400">Ctrl+A</span>
                </button>
                {mode === "pcb" && (
                  <>
                    <div className="my-1 border-t border-[#262837]" />
                    <button
                      type="button"
                      onClick={() => {
                        setPcbExportOpen(true);
                        setContextMenu(null);
                      }}
                      className="w-full px-3 py-1.5 hover:bg-emerald-600/20 text-emerald-300 flex items-center justify-between cursor-pointer"
                    >
                      <span>{isEnEditor ? "Export PCB..." : "Exportar PCB..."}</span>
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* PCB Export Modal (Gerber ZIP, SVG, PNG HD, PDF, BOM CSV) */}
      <PcbExportModal
        isOpen={pcbExportOpen}
        onClose={() => setPcbExportOpen(false)}
        pcbElements={pcbElements}
        defaultProjectName={currentProjectName || "AllvaTronics_PCB"}
        isEn={isEnEditor}
        onAutoFitBoard={() => setPcbElements((prev) => autoFitPcbBoard(prev))}
      />

      {/* Zoom Controls Overlay */}
      <div className="absolute bottom-4 right-4 flex items-center bg-[#1a1a1f] border border-[#2d2d33] rounded-md shadow-lg overflow-hidden pointer-events-auto">
        <button
          onClick={() => setZoom(Math.max(0.1, zoom - 0.1))}
          className="p-2 text-gray-400 hover:text-white hover:bg-[#2d2d33] transition"
          title={isEnEditor ? "Zoom Out" : "Reduzir (Zoom Out)"}
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <div className="px-2 w-14 text-center text-xs font-mono text-gray-300">
          {Math.round(zoom * 100)}%
        </div>
        <button
          onClick={() => setZoom(Math.min(10, zoom + 0.1))}
          className="p-2 text-gray-400 hover:text-white hover:bg-[#2d2d33] transition"
          title={isEnEditor ? "Zoom In" : "Ampliar (Zoom In)"}
        >
          <ZoomIn className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
