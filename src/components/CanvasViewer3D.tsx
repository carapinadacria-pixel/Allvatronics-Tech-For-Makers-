import React, { useMemo, useState, useEffect, Suspense } from "react";
import * as THREE from "three";
import { HighQualityMesh } from "./Meshes3D";
import { Canvas, useFrame } from "@react-three/fiber";
import { 
  OrbitControls, RoundedBox,

  ContactShadows,
  Grid,
  Html,
 } from "@react-three/drei";
import { Text } from "./CanvasText3D";
import { EffectComposer, Bloom, N8AO } from "@react-three/postprocessing";
import { useEditor } from "../store";
import { Point } from "../types";
import { simulateDC } from "../lib/simulator";
import { pinMap, getPcbComponentPins, ARDUINO_UNO_3D_PINS, MCU_3D_PINS } from "../lib/pinmap";
import { stepMcuSimulation, stopAllMcus } from "../lib/mcuRunner";
import { getComponentPhysicalDimensions } from "../lib/dimensions3d";
import { snapPointToProtoboardHole } from "../lib/protoboard_snap";
import { calculateNets } from "./CanvasEditor";
import { Line as Line3D } from "@react-three/drei";
import { BuzzerAudio } from "../lib/BuzzerAudio";
import { v4 as uuidv4 } from "uuid";
import { Ruler, Play, Square, SlidersHorizontal, Sun, Moon } from "lucide-react";

function DimensionCaliper3D({
  widthScene,
  depthScene,
  heightScene,
  lengthMm,
  widthMm,
  heightMm,
  selected,
  showAllDetails,
  baseY = 0.25,
  isEn = false,
}: {
  widthScene: number;
  depthScene: number;
  heightScene: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  selected: boolean;
  showAllDetails: boolean;
  baseY?: number;
  isEn?: boolean;
}) {
  const hw = Math.max(8, widthScene / 2);
  const hd = Math.max(8, depthScene / 2);
  const h = Math.max(4, heightScene);
  const tick = 2.4;
  const offset = 5.5;
  const lineW = selected ? 2.0 : 1.2;
  const xColor = selected ? "#2dd4bf" : "#14b8a6";
  const zColor = selected ? "#38bdf8" : "#0ea5e9";
  const yColor = "#fbbf24";
  const fontSizeX = Math.min(5.5, Math.max(3.2, widthScene * 0.1));
  const fontSizeZ = Math.min(5.5, Math.max(3.2, depthScene * 0.1));

  return (
    <group>
      {/* Highlight border when selected */}
      {selected && (
        <Line3D
          points={[
            [-hw - 1.5, baseY + 0.15, -hd - 1.5],
            [hw + 1.5, baseY + 0.15, -hd - 1.5],
            [hw + 1.5, baseY + 0.15, hd + 1.5],
            [-hw - 1.5, baseY + 0.15, hd + 1.5],
            [-hw - 1.5, baseY + 0.15, -hd - 1.5],
          ]}
          color="#2dd4bf"
          lineWidth={2}
        />
      )}

      {/* Length (X) caliper */}
      <Line3D
        points={[
          [-hw, baseY, hd + offset],
          [hw, baseY, hd + offset],
        ]}
        color={xColor}
        lineWidth={lineW}
      />
      <Line3D
        points={[
          [-hw, baseY, hd + 1.5],
          [-hw, baseY, hd + offset + tick],
        ]}
        color={xColor}
        lineWidth={1}
      />
      <Line3D
        points={[
          [hw, baseY, hd + 1.5],
          [hw, baseY, hd + offset + tick],
        ]}
        color={xColor}
        lineWidth={1}
      />
      <Text
        position={[0, baseY + 0.3, hd + offset + 4.8]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={fontSizeX}
        color={selected ? "#5eead4" : "#99f6e4"}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.35}
        outlineColor="#000000"
      >
        {`${lengthMm.toFixed(1)} mm`}
      </Text>

      {/* Width (Z) caliper */}
      <Line3D
        points={[
          [hw + offset, baseY, -hd],
          [hw + offset, baseY, hd],
        ]}
        color={zColor}
        lineWidth={lineW}
      />
      <Line3D
        points={[
          [hw + 1.5, baseY, -hd],
          [hw + offset + tick, baseY, -hd],
        ]}
        color={zColor}
        lineWidth={1}
      />
      <Line3D
        points={[
          [hw + 1.5, baseY, hd],
          [hw + offset + tick, baseY, hd],
        ]}
        color={zColor}
        lineWidth={1}
      />
      <Text
        position={[hw + offset + 5.0, baseY + 0.3, 0]}
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        fontSize={fontSizeZ}
        color={selected ? "#7dd3fc" : "#bae6fd"}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.35}
        outlineColor="#000000"
      >
        {`${widthMm.toFixed(1)} mm`}
      </Text>

      {/* Height (Y) caliper */}
      {(selected || showAllDetails) && (
        <group>
          <Line3D
            points={[
              [-hw - offset, baseY, hd],
              [-hw - offset, baseY + h, hd],
            ]}
            color={yColor}
            lineWidth={lineW}
          />
          <Line3D
            points={[
              [-hw - 1.5, baseY, hd],
              [-hw - offset - tick, baseY, hd],
            ]}
            color={yColor}
            lineWidth={1}
          />
          <Line3D
            points={[
              [-hw - 1.5, baseY + h, hd],
              [-hw - offset - tick, baseY + h, hd],
            ]}
            color={yColor}
            lineWidth={1}
          />
          <Text
            position={[-hw - offset - 3.5, baseY + h / 2, hd]}
            fontSize={3.6}
            color="#fde68a"
            anchorX="right"
            anchorY="middle"
            outlineWidth={0.35}
            outlineColor="#000000"
          >
            {`${isEn ? "H" : "A"}: ${heightMm.toFixed(1)} mm`}
          </Text>
        </group>
      )}
    </group>
  );
}

function PcbBoardCalipers3D({
  width,
  height,
  selected,
  isEn = false,
}: {
  width: number;
  height: number;
  selected: boolean;
  isEn?: boolean;
}) {
  const hw = width / 2;
  const hd = height / 2;
  const offset = 16;
  const y = 0.2;
  const col = selected ? "#2dd4bf" : "#38bdf8";

  return (
    <group>
      {/* Front Width Caliper */}
      <Line3D
        points={[
          [-hw, y, hd + offset],
          [hw, y, hd + offset],
        ]}
        color={col}
        lineWidth={selected ? 2.2 : 1.5}
      />
      <Line3D
        points={[
          [-hw, y, hd + 3],
          [-hw, y, hd + offset + 5],
        ]}
        color={col}
        lineWidth={1.2}
      />
      <Line3D
        points={[
          [hw, y, hd + 3],
          [hw, y, hd + offset + 5],
        ]}
        color={col}
        lineWidth={1.2}
      />
      <Text
        position={[0, y + 0.3, hd + offset + 8]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={7.5}
        fontWeight="bold"
        color="#5eead4"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.5}
        outlineColor="#000000"
      >
        {`${isEn ? "Board" : "Placa"}: ${Math.round(width)} mm`}
      </Text>

      {/* Right Height Caliper */}
      <Line3D
        points={[
          [hw + offset, y, -hd],
          [hw + offset, y, hd],
        ]}
        color={col}
        lineWidth={selected ? 2.2 : 1.5}
      />
      <Line3D
        points={[
          [hw + 3, y, -hd],
          [hw + offset + 5, y, -hd],
        ]}
        color={col}
        lineWidth={1.2}
      />
      <Line3D
        points={[
          [hw + 3, y, hd],
          [hw + offset + 5, y, hd],
        ]}
        color={col}
        lineWidth={1.2}
      />
      <Text
        position={[hw + offset + 9, y + 0.3, 0]}
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        fontSize={7.5}
        fontWeight="bold"
        color="#7dd3fc"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.5}
        outlineColor="#000000"
      >
        {`${Math.round(height)} mm`}
      </Text>

      {/* Thickness indicator */}
      <Line3D
        points={[
          [-hw - 10, 0, hd],
          [-hw - 10, -1.6, hd],
        ]}
        color="#fbbf24"
        lineWidth={1.8}
      />
      <Text
        position={[-hw - 14, -0.8, hd + 6]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={4.8}
        color="#fde68a"
        anchorX="right"
        anchorY="middle"
        outlineWidth={0.35}
        outlineColor="#000000"
      >
        {"1.6 mm FR4"}
      </Text>
    </group>
  );
}

function ScaleReferenceBar3D({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <Line3D
        points={[
          [-25, 0, 0],
          [25, 0, 0],
        ]}
        color="#2dd4bf"
        lineWidth={2}
      />
      {[-25, -15, -5, 5, 15, 25].map((tx, idx) => (
        <Line3D
          key={idx}
          points={[
            [tx, 0, -2],
            [tx, 0, 2],
          ]}
          color="#2dd4bf"
          lineWidth={1.4}
        />
      ))}
      <Text
        position={[0, 0.2, 6.5]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={5.5}
        color="#5eead4"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.4}
        outlineColor="#000000"
      >
        {"1:1 (50 mm)"}
      </Text>
    </group>
  );
}

function CurvedWire({
  pts,
  isAlive,
  baseColor,
  startY,
  endY,
  isJumperStart = false,
  isJumperEnd = false,
  wireIndex = 0,
  flow,
}: {
  pts: Point[];
  isAlive: boolean;
  baseColor: string;
  startY: number;
  endY: number;
  isJumperStart?: boolean;
  isJumperEnd?: boolean;
  wireIndex?: number;
  flow?: { current: number; direction: 1 | -1 | 0; isAC: boolean; freqHz: number; phaseDeg: number };
}) {
  if (!pts || pts.length < 2) return null;

  const curvePts = useMemo(() => {
    const first = pts[0];
    const last = pts[pts.length - 1];
    const sx = Number(first.x);
    const sz = Number(first.y);
    const ex = Number(last.x);
    const ez = Number(last.y);
    const dx = ex - sx;
    const dz = ez - sz;
    const dist = Math.hypot(dx, dz);
    const maxY = Math.max(startY, endY);
    const laneOffset = ((wireIndex % 5) - 2) * 1.15;
    const nx = dist > 0.1 ? -dz / dist : 0;
    const nz = dist > 0.1 ? dx / dist : 0;
    const archLift = Math.min(34, Math.max(12, dist * 0.18 + Math.abs(wireIndex % 3) * 2.5));
    const bootExitStart = startY + (isJumperStart ? 4.3 : 3.9);
    const bootExitEnd = endY + (isJumperEnd ? 4.3 : 3.9);

    if (pts.length === 2) {
      const midX = (sx + ex) / 2 + nx * laneOffset;
      const midZ = (sz + ez) / 2 + nz * laneOffset;
      const c1x = sx + dx * 0.16 + nx * laneOffset * 0.45;
      const c1z = sz + dz * 0.16 + nz * laneOffset * 0.45;
      const c2x = sx + dx * 0.84 + nx * laneOffset * 0.45;
      const c2z = sz + dz * 0.84 + nz * laneOffset * 0.45;
      return [
        new THREE.Vector3(sx, bootExitStart, sz),
        new THREE.Vector3(sx, bootExitStart + 5.2, sz),
        new THREE.Vector3(c1x, maxY + archLift * 0.86, c1z),
        new THREE.Vector3(midX, maxY + archLift, midZ),
        new THREE.Vector3(c2x, maxY + archLift * 0.86, c2z),
        new THREE.Vector3(ex, bootExitEnd + 5.2, ez),
        new THREE.Vector3(ex, bootExitEnd, ez),
      ];
    }

    const cp: THREE.Vector3[] = [];
    for (let i = 0; i < pts.length; i++) {
      const x = Number(pts[i].x);
      const z = Number(pts[i].y);
      if (i === 0) {
        cp.push(new THREE.Vector3(x, bootExitStart, z));
        cp.push(new THREE.Vector3(x, bootExitStart + 5.0, z));
      } else if (i === pts.length - 1) {
        cp.push(new THREE.Vector3(x, bootExitEnd + 5.0, z));
        cp.push(new THREE.Vector3(x, bootExitEnd, z));
      } else {
        const t = i / (pts.length - 1);
        const interpY = startY + (endY - startY) * t;
        cp.push(
          new THREE.Vector3(
            x + nx * laneOffset * 0.35,
            Math.max(maxY, interpY) + archLift * 0.82,
            z + nz * laneOffset * 0.35
          )
        );
      }
    }
    return cp;
  }, [pts, startY, endY, isJumperStart, isJumperEnd, wireIndex]);

  const curve = useMemo(
    () => new THREE.CatmullRomCurve3(curvePts, false, "centripetal", 0.5),
    [curvePts]
  );

  const tubeGeom = useMemo(() => {
    return new THREE.TubeGeometry(curve, Math.min(72, Math.max(36, curvePts.length * 12)), 0.78, 12, false);
  }, [curve, curvePts]);

  useEffect(() => {
    return () => {
      tubeGeom.dispose();
    };
  }, [tubeGeom]);

  const beadRefs = React.useRef<Array<THREE.Mesh | null>>([]);
  const hasFlow = Boolean(isAlive && flow && flow.current >= 1e-6 && flow.direction !== 0);
  const isACFlow = Boolean(hasFlow && flow?.isAC);
  const beadColor = isACFlow ? "#38bdf8" : "#fef08a";
  const beadCount = 4;

  useFrame((state) => {
    if (!hasFlow || !flow) return;
    const tNow = state.clock.elapsedTime;
    const speed = Math.min(0.85, Math.max(0.22, 0.25 + (Math.log10(Math.max(1e-6, flow.current)) + 6) * 0.08));
    const vFreq = flow.freqHz <= 5 ? Math.max(0.4, flow.freqHz) : 1.0;
    const phaseRad = ((flow.phaseDeg || 0) * Math.PI) / 180;
    for (let i = 0; i < beadCount; i++) {
      const m = beadRefs.current[i];
      if (!m) continue;
      let u: number;
      if (flow.isAC) {
        const baseU = (i + 0.5) / beadCount;
        u = Math.max(0.02, Math.min(0.98, baseU + Math.sin(2 * Math.PI * vFreq * tNow + phaseRad) * 0.14));
      } else {
        const rawU = (i / beadCount + flow.direction * tNow * speed) % 1;
        u = rawU < 0 ? rawU + 1 : rawU;
      }
      const p = curve.getPointAt(u);
      m.position.set(p.x, p.y, p.z);
    }
  });

  const mainColor = hasFlow ? (isACFlow ? "#0ea5e9" : baseColor) : baseColor;
  const sPts = pts;

  return (
    <group>
      <mesh geometry={tubeGeom} castShadow>
        <meshPhysicalMaterial
          color={mainColor}
          emissive={hasFlow ? (isACFlow ? "#0284c7" : "#facc15") : "#000000"}
          emissiveIntensity={hasFlow ? 0.35 : 0}
          roughness={0.34}
          metalness={0.08}
          clearcoat={0.55}
        />
      </mesh>
      {hasFlow &&
        Array.from({ length: beadCount }).map((_, idx) => (
          <mesh
            key={`bead-${idx}`}
            ref={(el) => {
              beadRefs.current[idx] = el;
            }}
          >
            <sphereGeometry args={[1.38, 12, 12]} />
            <meshStandardMaterial
              color={beadColor}
              emissive={beadColor}
              emissiveIntensity={1.9}
              roughness={0.2}
            />
          </mesh>
        ))}

      {/* Start Dupont Connector Boot */}
      <group position={[Number(sPts[0].x), startY, Number(sPts[0].y)]}>
        <mesh position={[0, 3.8, 0]} castShadow>
          <cylinderGeometry args={[isJumperStart ? 1.05 : 0.95, isJumperStart ? 1.25 : 1.15, 2.2, 12]} />
          <meshStandardMaterial color={mainColor} roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.85, 0]} castShadow>
          <boxGeometry args={[isJumperStart ? 2.45 : 2.35, 3.7, isJumperStart ? 2.45 : 2.35]} />
          <meshStandardMaterial color="#0f172a" roughness={0.62} />
        </mesh>
        <mesh position={[0, -0.55, 0]}>
          <cylinderGeometry args={[0.38, 0.38, isJumperStart ? 2.8 : 2.2, 8]} />
          <meshStandardMaterial color={isJumperStart ? "#e2e8f0" : "#fbbf24"} metalness={0.94} roughness={0.18} />
        </mesh>
      </group>

      {/* End Dupont Connector Boot */}
      <group position={[Number(sPts[sPts.length - 1].x), endY, Number(sPts[sPts.length - 1].y)]}>
        <mesh position={[0, 3.8, 0]} castShadow>
          <cylinderGeometry args={[isJumperEnd ? 1.05 : 0.95, isJumperEnd ? 1.25 : 1.15, 2.2, 12]} />
          <meshStandardMaterial color={mainColor} roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.85, 0]} castShadow>
          <boxGeometry args={[isJumperEnd ? 2.45 : 2.35, 3.7, isJumperEnd ? 2.45 : 2.35]} />
          <meshStandardMaterial color="#0f172a" roughness={0.62} />
        </mesh>
        <mesh position={[0, -0.55, 0]}>
          <cylinderGeometry args={[0.38, 0.38, isJumperEnd ? 2.8 : 2.2, 8]} />
          <meshStandardMaterial color={isJumperEnd ? "#e2e8f0" : "#fbbf24"} metalness={0.94} roughness={0.18} />
        </mesh>
      </group>
    </group>
  );
}

function getCapacitorCode(value: string | undefined): string {
  if (!value) return "104";
  const match = value.match(/^([\d.]+)\s*(p|n|u|m)?(?:[fF])?$/);
  if (!match) return value;

  let val = parseFloat(match[1]);
  const multStr = match[2];

  let multiplier = 1; // pf
  if (multStr === "n") multiplier = 1000;
  if (multStr === "u") multiplier = 1000000;
  if (multStr === "m") multiplier = 1000000000;

  let pf = val * multiplier;
  if (pf < 100) return Math.floor(pf).toString(); // e.g., 22 -> 22

  // Need to represent as two digits and a multiplier
  let exp = 0;
  while (pf >= 100) {
    pf /= 10;
    exp++;
  }

  const digit12 = Math.floor(pf);
  return `${digit12}${exp}`;
}

class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean}> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(error: any) {
    return { hasError: true };
  }
  componentDidCatch(error: any, errorInfo: any) {
    console.error("3D Canvas Error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#070709] text-gray-400">
          <p className="mb-4">3D Renderer Error / Ocorreu um erro no renderizador 3D.</p>
          <button 
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded cursor-pointer"
            onClick={() => this.setState({ hasError: false })}
          >
            Reload 3D / Recarregar 3D
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}


function Logo3D({ position, scale = 1 }: { position: [number, number, number], scale?: number }) {
  const line1Len = Math.sqrt(25 * 25 + 45 * 45);
  const line1Ang = -Math.atan2(45, 25);
  
  const line2Len = Math.sqrt(37.5 * 37.5 + 22.5 * 22.5);
  const line2Ang = -Math.atan2(22.5, 37.5);
  
  const silkMat = <meshStandardMaterial color="#ffffff" metalness={0.1} roughness={0.9} emissive="#ffffff" emissiveIntensity={0.2} />;
  const silkThickness = 2; // Making it very thick to ensure it shows up

  return (
    <group position={position} scale={scale * 0.35}>
      {/* SVG Icon recreated in 3D (White, no background) */}
      <group position={[0, silkThickness/2, 0]}>
          <mesh position={[0, 0, -25]}>
             <cylinderGeometry args={[14, 14, silkThickness, 32]} />
             {silkMat}
          </mesh>
          <mesh position={[25, 0, 20]}>
             <cylinderGeometry args={[14, 14, silkThickness, 32]} />
             {silkMat}
          </mesh>
          <mesh position={[-25, 0, 20]}>
             <cylinderGeometry args={[14, 14, silkThickness, 32]} />
             {silkMat}
          </mesh>
          <mesh position={[-12.5, 0, -2.5]}>
             <cylinderGeometry args={[8, 8, silkThickness, 24]} />
             {silkMat}
          </mesh>
          <mesh position={[12.5, 0, -2.5]} rotation={[0, line1Ang, 0]}>
             <boxGeometry args={[line1Len, silkThickness, 8]} />
             {silkMat}
          </mesh>
          <mesh position={[6.25, 0, 8.75]} rotation={[0, line2Ang, 0]}>
             <boxGeometry args={[line2Len, silkThickness, 8]} />
             {silkMat}
          </mesh>
      </group>
      
      {/* Brand Name exactly as requested */}
      <Text 
         position={[0, silkThickness, 50]} 
         rotation={[-Math.PI/2, 0, 0]} 
         fontSize={24} 
         color="#ffffff" 
         fontWeight="bold" 
         letterSpacing={0.1}
         anchorX="center"
         anchorY="middle"
      >
        ALLVATRONICS
      </Text>
    </group>
  );
}

export function CanvasViewer3D() {
  const {
    language,
    elements,
    setElements,
    pcbElements,
    setPcbElements,
    isSimulating,
    setIsSimulating,
    mode,
    showPcbComponents,
    selectedIds,
    setSelectedIds,
    code,
  } = useEditor();
  const isEn = language === "en";

  const [simTime, setSimTime] = useState(0);
  const [lightIntensity, setLightIntensity] = useState(1.0);
  const [showMeasurements, setShowMeasurements] = useState(true);
  const [measureScope, setMeasureScope] = useState<"all" | "selected">("all");
  const [viewerTheme, setViewerTheme] = useState<"dark" | "light">(() => {
    try {
      return (localStorage.getItem("allvatronics_3d_viewer_theme") as "dark" | "light") || "dark";
    } catch {
      return "dark";
    }
  });
  const isLightMode = viewerTheme === "light";
  const toggleViewerTheme = () => {
    setViewerTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("allvatronics_3d_viewer_theme", next);
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    if (!isSimulating) {
      stopAllMcus();
    }
  }, [isSimulating]);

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

  
  const ratsnestLines = useMemo(() => {
    if (pcbElements.length === 0 || elements.length === 0) return [];
    const { nets, compPins } = calculateNets(elements);
    const pcbComps = pcbElements.filter((el) => el.type === "pcb_component");
    
    const lines = [];
    
    nets.forEach((net) => {
      const pcbPoints = [];
      pcbComps.forEach((pcbComp) => {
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
           lines.push({ x1: pcbPoints[j].x, y1: pcbPoints[j].y, x2: pcbPoints[j+1].x, y2: pcbPoints[j+1].y });
        }
      }
    });

    const traces = pcbElements.filter(el => el.type === "trace");
    const isRouted = (x1, y1, x2, y2) => {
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
    
    return lines.filter(l => !isRouted(l.x1, l.y1, l.x2, l.y2));
  }, [elements, pcbElements]);

  const circuitState = useMemo(() => {
    if (!isSimulating)
      return {
        active: new Set<string>(),
        hasShortCircuit: false,
        readings: {} as Record<string, string>,
        pointVoltages: {} as Record<string, number>,
      };
    stepMcuSimulation(elements, isSimulating, code);
    return simulateDC(elements, pinMap, simTime);
  }, [elements, isSimulating, simTime, code]);

  const boardEl = useMemo(() => pcbElements.find((el) => el.type === "board") as any, [pcbElements]);
  const boardShape = useMemo(() => {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    pcbElements.forEach((el) => {
      if (
        el.type === "pcb_component" ||
        el.type === "trace" ||
        el.type === "board"
      ) {
        if (Array.isArray((el as any).points)) {
          (el as any).points.forEach((p: Point) => {
            minX = Math.min(minX, Number(p.x) || 0);
            minY = Math.min(minY, Number(p.y) || 0);
            maxX = Math.max(maxX, Number(p.x) || 0);
            maxY = Math.max(maxY, Number(p.y) || 0);
          });
        } else if ((el as any).x !== undefined) {
          minX = Math.min(minX, Number((el as any).x) || 0);
          minY = Math.min(minY, Number((el as any).y) || 0);
          maxX = Math.max(maxX, Number((el as any).x) || 0);
          maxY = Math.max(maxY, Number((el as any).y) || 0);
        }
      }
    });

    if (boardEl) {
      const w = Math.min(500, Math.max(200, Number(boardEl.width) || 200));
      const h = Math.min(500, Math.max(200, Number(boardEl.height) || 200));
      return {
        width: w,
        height: h,
        center: {
          x: (Number(boardEl.x) || 0) + w / 2,
          y: (Number(boardEl.y) || 0) + h / 2,
        },
      };
    }

    const shapeType = boardEl?.boardShape || "rect";
    
    if (minX === Infinity)
      return { width: 500, height: 500, center: { x: 0, y: 0 } };

    const rawW = Math.max(200, maxX - minX + 100);
    const rawH = Math.max(200, maxY - minY + 100);

    if (shapeType === "circle") {
      const diameter = Math.max(rawW, rawH);
      return {
        width: diameter,
        height: diameter,
        center: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 },
      };
    } else if (shapeType === "triangle") {
      return {
        width: rawW * 1.5,
        height: rawH * 1.5,
        center: { x: (minX + maxX) / 2, y: (minY + Math.max(maxY, minY + rawH)) / 2 }, // approximate center
      };
    }

    return {
      width: rawW,
      height: rawH,
      center: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 },
    };
  }, [pcbElements]);

  const boardGeom = useMemo(() => {
    if (mode !== "pcb") return null;
    const shape = new THREE.Shape();
    const w = boardShape.width;
    const h = boardShape.height;
    const r = 10; // corner radius
    const shapeType = boardEl?.boardShape || "rect";
    
    if (shapeType === "circle") {
      shape.moveTo(w / 2, 0);
      shape.absellipse(0, 0, w / 2, h / 2, 0, Math.PI * 2, false, 0);
    } else if (shapeType === "triangle") {
      shape.moveTo(0, -h / 2);
      shape.lineTo(w / 2, h / 2);
      shape.lineTo(-w / 2, h / 2);
      shape.lineTo(0, -h / 2);
    } else {
      shape.moveTo(-w / 2 + r, -h / 2);
      shape.lineTo(w / 2 - r, -h / 2);
      shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
      shape.lineTo(w / 2, h / 2 - r);
      shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
      shape.lineTo(-w / 2 + r, h / 2);
      shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
      shape.lineTo(-w / 2, -h / 2 + r);
      shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    }

    // Default mounting holes for the board corners/edges
    if (shapeType === "rect") {
      const hpts = [
        [-w/2 + 10, -h/2 + 10], [w/2 - 10, -h/2 + 10],
        [-w/2 + 10, h/2 - 10], [w/2 - 10, h/2 - 10]
      ];
      hpts.forEach(p => {
        const hp = new THREE.Path();
        hp.absarc(p[0], p[1], 4, 0, Math.PI * 2, false);
        shape.holes.push(hp);
      });
    } else if (shapeType === "circle") {
      const rx = w/2 - 15;
      const ry = h/2 - 15;
      const hpts = [
        [rx * Math.cos(Math.PI/4), ry * Math.sin(Math.PI/4)],
        [rx * Math.cos(3*Math.PI/4), ry * Math.sin(3*Math.PI/4)],
        [rx * Math.cos(5*Math.PI/4), ry * Math.sin(5*Math.PI/4)],
        [rx * Math.cos(7*Math.PI/4), ry * Math.sin(7*Math.PI/4)]
      ];
      hpts.forEach(p => {
        const hp = new THREE.Path();
        hp.absarc(p[0], p[1], 4, 0, Math.PI * 2, false);
        shape.holes.push(hp);
      });
    } else if (shapeType === "triangle") {
      const hpts = [
        [0, -h/2 + 20], [-w/2 + 20, h/2 - 10], [w/2 - 20, h/2 - 10]
      ];
      hpts.forEach(p => {
        const hp = new THREE.Path();
        hp.absarc(p[0], p[1], 4, 0, Math.PI * 2, false);
        shape.holes.push(hp);
      });
    }


    // Add holes for pads, vias, and mounting holes
    pcbElements.forEach((el) => {
      if (el.type === "pcb_component") {
        const type = (el as any).componentType;
        if (type === "pad" || type === "via" || type === "mounting_hole") {
          const cx = (Number(el.x) || 0) - boardShape.center.x;
          const cy = (Number(el.y) || 0) - boardShape.center.y;
          // Note: in PCB space, y is actually z in 3D (shape is x, z plane)
          const holePath = new THREE.Path();
          const radius = type === "via" ? 1.5 : (type === "pad" ? 1.5 : 5.8);
          // Canvas uses Y down, 3D shape uses standard coordinates
          // Since mapping is X -> X and Y -> Z, we just draw the circle at cx, cy
          holePath.absarc(cx, cy, radius, 0, Math.PI * 2, false);
          shape.holes.push(holePath);
        }
      }
    });

    const extrudeSettings = {
      depth: 1.6,
      bevelEnabled: false
    };
    
    try {
      // Extrude geometry defaults to X-Y plane, we will need to rotate it to X-Z plane
      return new THREE.ExtrudeGeometry(shape, extrudeSettings);
    } catch (err) {
      console.warn("ExtrudeGeometry failed:", err);
      return null;
    }
  }, [mode, boardShape, pcbElements]);

  const schematicShape = useMemo(() => {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    elements.forEach((el) => {
      if (el.type === "component") {
        minX = Math.min(minX, (Number(el.x) || 0) - 50);
        minY = Math.min(minY, (Number(el.y) || 0) - 50);
        maxX = Math.max(maxX, (Number(el.x) || 0) + 50);
        maxY = Math.max(maxY, (Number(el.y) || 0) + 50);
      } else if (el.type === "wire" && Array.isArray((el as any).points)) {
        (el as any).points.forEach((p: Point) => {
          minX = Math.min(minX, Number(p.x) || 0);
          minY = Math.min(minY, Number(p.y) || 0);
          maxX = Math.max(maxX, Number(p.x) || 0);
          maxY = Math.max(maxY, Number(p.y) || 0);
        });
      }
    });
    if (minX === Infinity)
      return { width: 1000, height: 1000, center: { x: 0, y: 0 } };
    return {
      width: Math.max(1000, maxX - minX + 400),
      height: Math.max(1000, maxY - minY + 400),
      center: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 },
    };
  }, [elements]);

  const selectedInfo = useMemo(() => {
    const selId = selectedIds[0];
    if (!selId) return null;
    const activeList = mode === "schematic" ? elements : pcbElements;
    const item = activeList.find((el) => el.id === selId) as any;
    if (!item) return null;
    if (item.type === "board") {
      return {
        id: item.id,
        title: isEn ? "PCB Board" : "Placa PCB",
        subtitle: `${Math.round(Number(item.width) || boardShape.width)} × ${Math.round(Number(item.height) || boardShape.height)} × 1.6 mm`,
        detail: `${item.customProps?.layers || 2} ${isEn ? "layers" : "camadas"} · FR4`,
      };
    }
    if (item.type === "component" || item.type === "pcb_component") {
      const phys = getComponentPhysicalDimensions(item.componentType, 24, 24, language);
      return {
        id: item.id,
        title: item.name ? `${item.name} · ${phys.label}` : phys.label,
        subtitle: `${phys.lengthMm} × ${phys.widthMm} × ${phys.heightMm} mm`,
        detail: phys.packageNote || "",
      };
    }
    return null;
  }, [selectedIds, mode, elements, pcbElements, boardShape, isEn, language]);

  const handleToggleInteractiveSwitch = (schComponentId: string, selectId: string) => {
    if (!isSimulating) {
      setIsSimulating(true);
    }
    setElements((prev) =>
      prev.map((item) =>
        item.id === schComponentId
          ? {
              ...item,
              customProps: {
                ...(item as any).customProps,
                closed: !((item as any).customProps?.closed),
              },
            }
          : item,
      ),
    );
    setSelectedIds([selectId]);
  };

  const handleInspectElement3D = (elId: string) => {
    setSelectedIds([elId]);
    window.dispatchEvent(new CustomEvent("open-properties-panel"));
  };

  const handleInspectBoard3D = () => {
    if (boardEl) {
      setSelectedIds([boardEl.id]);
    } else {
      const newBoardId = uuidv4();
      setPcbElements((prev) => [
        ...prev,
        {
          id: newBoardId,
          type: "board",
          x: Math.round(boardShape.center.x - boardShape.width / 2),
          y: Math.round(boardShape.center.y - boardShape.height / 2),
          width: Math.round(boardShape.width),
          height: Math.round(boardShape.height),
          boardShape: "rect",
          boardColor: "green",
          traceColor: "silver",
        },
      ]);
      setSelectedIds([newBoardId]);
    }
    window.dispatchEvent(new CustomEvent("open-properties-panel"));
  };

  return (
    <div className={`w-full h-full m-0 p-0 overflow-hidden outline-none relative transition-colors duration-300 ${isLightMode ? "bg-[#eef2f6]" : "bg-[#16161a]"}`}>
      {/* Audio Engine */}
      {elements
        .filter((el) => el.type === "component" && (el as any).componentType === "buzzer")
        .map((buzzer) => (
          <BuzzerAudio key={buzzer.id} isAlive={isSimulating && circuitState.active.has(buzzer.id)} />
        ))}

      {/* Top HUD: Real-Size Perspective Measurements & Controls */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          <div className="flex items-center gap-2 bg-[#16161a]/90 backdrop-blur-md px-3 py-1.5 rounded-lg border border-[#2d2d33] shadow-lg">
            <Ruler className="w-3.5 h-3.5 text-teal-400 shrink-0" />
            <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-gray-200">
              {isEn ? "1:1 Measurements (mm)" : "Medidas 1:1 (mm)"}
            </span>
            <button
              type="button"
              onClick={() => setShowMeasurements((v) => !v)}
              className={`ml-1 px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                showMeasurements
                  ? "bg-teal-600/30 text-teal-300 border border-teal-500/40"
                  : "bg-[#23232a] text-gray-400 border border-[#32323a]"
              }`}
            >
              {showMeasurements ? (isEn ? "Visible" : "Visível") : (isEn ? "Hidden" : "Oculto")}
            </button>
            {showMeasurements && (
              <button
                type="button"
                onClick={() => setMeasureScope((s) => (s === "all" ? "selected" : "all"))}
                className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#23232a] hover:bg-[#2f2f38] text-sky-300 border border-[#32323a] transition-colors"
              >
                {measureScope === "all" ? (isEn ? "All" : "Todos") : (isEn ? "Selected" : "Selecionado")}
              </button>
            )}
          </div>
          <div className={`backdrop-blur-md px-2.5 py-1 rounded-md border text-[10px] transition-colors ${isLightMode ? "bg-white/85 border-slate-300 text-slate-600" : "bg-[#16161a]/80 border-[#2d2d33]/80 text-gray-400"}`}>
            {isEn
              ? "Tap button/switch to simulate · Tap PCB or part for specs"
              : "Toque no botão/interruptor para simular · Toque na PCB ou peça para especificações"}
          </div>
        </div>

        <button
          type="button"
          onClick={toggleViewerTheme}
          className={`pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-bold shadow-lg backdrop-blur-md transition-all cursor-pointer ${
            isLightMode
              ? "bg-white/95 hover:bg-slate-100 text-slate-800 border-slate-300"
              : "bg-[#16161a]/90 hover:bg-[#23232a] text-amber-300 border-[#2d2d33]"
          }`}
          title={
            isLightMode
              ? (isEn ? "Switch 3D view to Dark Mode" : "Mudar vista 3D para Modo Escuro")
              : (isEn ? "Switch 3D view to Light Mode" : "Mudar vista 3D para Modo Claro")
          }
        >
          {isLightMode ? <Moon className="w-3.5 h-3.5 text-slate-700" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
          <span>{isLightMode ? (isEn ? "Dark" : "Escuro") : (isEn ? "Light" : "Claro")}</span>
        </button>
      </div>

      {/* Selected Component / PCB Measurement & Spec Card */}
      {selectedInfo && (
        <div className="absolute bottom-4 right-4 z-10 bg-[#16161a]/92 backdrop-blur-md p-3 rounded-xl border border-teal-500/40 shadow-2xl max-w-[235px] pointer-events-auto">
          <div className="flex items-start justify-between gap-2 mb-1">
            <span className="text-xs font-bold text-white leading-tight truncate">{selectedInfo.title}</span>
          </div>
          <div className="text-[11px] font-mono font-semibold text-teal-300">{selectedInfo.subtitle}</div>
          {selectedInfo.detail && (
            <div className="text-[10px] text-gray-400 mt-0.5">{selectedInfo.detail}</div>
          )}
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("open-properties-panel"))}
            className="mt-2 w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[11px] font-semibold transition-colors"
          >
            <SlidersHorizontal className="w-3 h-3" />
            {isEn ? "View Specifications" : "Ver Especificações"}
          </button>
        </div>
      )}

      <div className="absolute bottom-4 left-4 z-10 flex flex-col gap-1 bg-[#16161a]/80 backdrop-blur-md p-3 rounded-lg border border-[#2d2d33] shadow-lg pointer-events-auto">
        <label className="text-white/70 text-[10px] font-mono uppercase tracking-wider">
          {isEn ? "Studio Light" : "Luz de Estúdio"}
        </label>
        <input 
          type="range" 
          min="0.2" 
          max="3.0" 
          step="0.1" 
          value={lightIntensity}
          onChange={(e) => setLightIntensity(parseFloat(e.target.value))}
          className="w-32 accent-amber-500 cursor-pointer"
        />
      </div>
      <ErrorBoundary>
        <Canvas
          camera={{ position: [0, 250, 400], fov: 35, near: 1, far: 50000 }}
          shadows
          gl={{ antialias: false, powerPreference: "high-performance" }}
        >
          <Suspense fallback={null}>
          <color attach="background" args={[isLightMode ? "#e8eef5" : "#0b0d10"]} />

          {/* Fallback Lighting (No Environment to avoid fetch errors) */}
          <hemisphereLight
            intensity={(isLightMode ? 1.15 : (mode === "schematic" ? 0.2 : 0.6)) * lightIntensity}
            color={isLightMode ? "#ffffff" : "#e2e8f0"}
            groundColor={isLightMode ? "#cbd5e1" : "#000000"}
          />

          <ambientLight
            intensity={(isLightMode ? 0.65 : (mode === "schematic" ? 0.1 : 0.4)) * lightIntensity}
            color="#ffffff"
          />
          <directionalLight
            position={[200, 400, 200]}
            intensity={(mode === "schematic" ? 0.4 : 1.0) * lightIntensity}
            color="#ffffff"
            castShadow
            shadow-mapSize={2048}
            shadow-bias={-0.0005}
          >
            <orthographicCamera
              attach="shadow-camera"
              args={[-3000, 3000, 3000, -3000]}
              near={-1000}
              far={10000}
            />
          </directionalLight>
          <directionalLight
            position={[-200, 300, -200]}
            intensity={0.5}
            color="#e0f2fe"
          />
          <pointLight position={[0, -200, 0]} intensity={0.35} color="#ffffff" />
          <directionalLight position={[0, -300, 0]} intensity={0.45} color="#e0f2fe" />

          {isSimulating && circuitState.hasShortCircuit && (
            <pointLight color="red" intensity={8} position={[0, 100, 0]} />
          )}

          <Grid
            position={[schematicShape.center.x, -1.98, schematicShape.center.y]}
            args={[schematicShape.width * 2, schematicShape.height * 2]}
            cellSize={10}
            cellThickness={0.8}
            cellColor={isLightMode ? "#cbd5e1" : "#1a1a24"}
            sectionSize={50}
            sectionThickness={1.2}
            sectionColor={isLightMode ? "#94a3b8" : "#2d2d3d"}
            fadeDistance={900}
            fadeStrength={1.5}
            visible={mode === "schematic"}
          />

          {/* --- SCHEMATIC VIEW AREA --- */}
          {mode === "schematic" && (
            <group
              position={[-schematicShape.center.x, 0, -schematicShape.center.y]}
            >
              <mesh
                receiveShadow
                position={[
                  schematicShape.center.x,
                  -2.1,
                  schematicShape.center.y,
                ]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <planeGeometry
                  args={[schematicShape.width, schematicShape.height]}
                />
                <meshStandardMaterial
                  color={isLightMode ? "#f8fafc" : "#0f0f13"}
                  roughness={0.9}
                  metalness={0.05}
                  depthWrite={true}
                  depthTest={true}
                />
              </mesh>

              {elements.map((el) => {
                if (el.type === "wire") {
                  const pts = el.points as Point[];
                  if (!pts || pts.length === 0) return null;
                  return (
                    <group key={el.id} position={[0, 0, 0]}>
                      {(() => {
                        // Exact mapping from 2D Arduino UNO pinMap[idx] -> physical 3D female header socket (Meshes3D.tsx)
                        const snapPointToArduino3DSocket = (
                          pt: { x: number; y: number }
                        ): { point: { x: number; y: number }; y: number; matched: boolean } => {
                          const unoPins2D = pinMap.arduino_uno || [];
                          for (const b of elements) {
                            if (b.type !== "component" || (b as any).componentType !== "arduino_uno") continue;
                            const bx = Number((b as any).x) || 0;
                            const bz = Number((b as any).y) || 0;
                            const rotRad = ((Number((b as any).rotation) || 0) * Math.PI) / 180;
                            const cos = Math.cos(rotRad);
                            const sin = Math.sin(rotRad);
                            let bestIdx = -1;
                            let bestDist = 18;
                            for (let idx = 0; idx < unoPins2D.length; idx++) {
                              const p2 = unoPins2D[idx];
                              const wx = bx + p2.x * cos - p2.y * sin;
                              const wz = bz + p2.x * sin + p2.y * cos;
                              const d = Math.hypot(pt.x - wx, pt.y - wz);
                              if (d < bestDist) {
                                bestDist = d;
                                bestIdx = idx;
                              }
                            }
                            if (bestIdx >= 0) {
                              let lx = 0;
                              let lz = 0;
                              if (bestIdx < 14) {
                                // Digital header strip: group [4, 3.8, -38], hx = -27 + i * 4.15
                                lx = 4 + (-27 + bestIdx * 4.15);
                                lz = -38;
                              } else if (bestIdx < 20) {
                                // Power header strip: group [-14, 3.8, 38], hx = -10.5 + i * 4.2
                                lx = -14 + (-10.5 + (bestIdx - 14) * 4.2);
                                lz = 38;
                              } else {
                                // Analog header strip: group [26, 3.8, 38], hx = -10.5 + i * 4.2
                                lx = 26 + (-10.5 + (bestIdx - 20) * 4.2);
                                lz = 38;
                              }
                              // Match Three.js Y-rotation convention used in Meshes3D group rotation={[0, -rot, 0]}
                              const wx3 = bx + lx * cos - lz * sin;
                              const wz3 = bz + lx * sin + lz * cos;
                              return { point: { x: wx3, y: wz3 }, y: 8.65, matched: true };
                            }
                          }
                          return { point: pt, y: 1.5, matched: false };
                        };

                        const getPinSurfaceY = (px: number, pz: number): number => {
                          const board = elements.find((b) => {
                            if (b.type !== "component") return false;
                            const bt = (b as any).componentType;
                            const bx = Number((b as any).x) || 0;
                            const bz = Number((b as any).y) || 0;
                            const dx2 = px - bx;
                            const dz2 = pz - bz;
                            return (
                              (bt === "protoboard" &&
                                dx2 > -305 && dx2 < 305 && dz2 > -105 && dz2 < 105) ||
                              (bt === "arduino_uno" &&
                                dx2 > -72 && dx2 < 72 && dz2 > -96 && dz2 < 96) ||
                              (bt === "raspberry_pi" &&
                                dx2 > -78 && dx2 < 78 && dz2 > -55 && dz2 < 55) ||
                              ((bt === "esp32" || bt === "esp32_cam" || bt === "esp32s3" || bt === "xiao_esp32_sense") &&
                                dx2 > -36 && dx2 < 36 && dz2 > -96 && dz2 < 96) ||
                              (bt === "oled" &&
                                dx2 > -36 && dx2 < 36 && dz2 > -62 && dz2 < 62) ||
                              (bt === "gas_sensor" &&
                                dx2 > -28 && dx2 < 28 && dz2 > -28 && dz2 < 28) ||
                              (bt === "ultrasonic" &&
                                dx2 > -36 && dx2 < 36 && dz2 > -24 && dz2 < 24) ||
                              (bt === "gps" &&
                                dx2 > -24 && dx2 < 24 && dz2 > -28 && dz2 < 30) ||
                              (bt === "hc05" &&
                                dx2 > -24 && dx2 < 24 && dz2 > -28 && dz2 < 28) ||
                              (bt === "accelerometer" &&
                                dx2 > -28 && dx2 < 28 && dz2 > -24 && dz2 < 28) ||
                              (bt === "esp8266" &&
                                dx2 > -26 && dx2 < 26 && dz2 > -30 && dz2 < 30)
                            );
                          });
                          if (!board) return 1.5;
                          const bt = (board as any).componentType;
                          if (bt === "protoboard") return 2.2;
                          if (bt === "arduino_uno") return 8.65;
                          if (bt === "raspberry_pi") return 11.2;
                          if (bt === "esp32") return 9.5;
                          if (bt === "esp32_cam") return 8.4;
                          if (bt === "xiao_esp32_sense") return 4.2;
                          if (bt === "esp32s3") return 6.2;
                          if (bt === "oled") return 4.2;
                          if (bt === "gas_sensor" || bt === "ultrasonic" || bt === "gps" || bt === "hc05" || bt === "accelerometer" || bt === "esp8266") return 3.2;
                          return 3.5;
                        };
                        const unoStart = snapPointToArduino3DSocket(pts[0]);
                        const unoEnd = snapPointToArduino3DSocket(pts[pts.length - 1]);
                        const snapStart = unoStart.matched
                          ? { onProtoboard: false, point: unoStart.point }
                          : snapPointToProtoboardHole(pts[0], elements, 14);
                        const snapEnd = unoEnd.matched
                          ? { onProtoboard: false, point: unoEnd.point }
                          : snapPointToProtoboardHole(pts[pts.length - 1], elements, 14);
                        const snappedPts = pts.map((p, idx) => {
                          if (idx === 0) return unoStart.matched ? unoStart.point : snapStart.onProtoboard ? snapStart.point : p;
                          if (idx === pts.length - 1) return unoEnd.matched ? unoEnd.point : snapEnd.onProtoboard ? snapEnd.point : p;
                          return p;
                        });
                        const startY = unoStart.matched
                          ? unoStart.y
                          : snapStart.onProtoboard
                            ? 2.0
                            : getPinSurfaceY(Number(snappedPts[0].x), Number(snappedPts[0].y));
                        const endY = unoEnd.matched
                          ? unoEnd.y
                          : snapEnd.onProtoboard
                            ? 2.0
                            : getPinSurfaceY(Number(snappedPts[snappedPts.length - 1].x), Number(snappedPts[snappedPts.length - 1].y));
                        const wireFlow = isSimulating ? (circuitState as any).wireFlows?.[el.id] : undefined;
                        const isAlive = isSimulating && Boolean(circuitState.active.has(el.id) || (wireFlow && wireFlow.current >= 1e-6));
                        const baseColor = (el as any).color || "#15803d";

                        const wireHash = String(el.id || "").split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
                        return (
                          <CurvedWire
                            pts={snappedPts}
                            isAlive={isAlive}
                            baseColor={baseColor}
                            startY={startY}
                            endY={endY}
                            isJumperStart={snapStart.onProtoboard || unoStart.matched}
                            isJumperEnd={snapEnd.onProtoboard || unoEnd.matched}
                            wireIndex={wireHash}
                            flow={wireFlow}
                          />
                        );
                      })()}
                    </group>
                  );
                }
                if (el.type === "component") {
                  const cx = Number((el as any).x) || 0;
                  const cz = Number((el as any).y) || 0;
                  let cy = 0;
                  const cType = (el as any).componentType;
                  const isBg = [
                    "protoboard",
                    "arduino_uno",
                    "raspberry_pi",
                    "esp32",
                    "esp32_cam",
                    "xiao_esp32_sense",
                    "esp32s3",
                  ].includes(cType);
                  if (!isBg) {
                    const board = elements.find((b) => {
                      if (b.type !== "component") return false;
                      const bt = (b as any).componentType;
                      if (
                        ![
                          "protoboard",
                          "arduino_uno",
                          "raspberry_pi",
                          "esp32",
                          "esp32_cam",
                          "esp32s3",
                        ].includes(bt)
                      )
                        return false;
                      const dx = cx - (Number((b as any).x) || 0);
                      const dz = cz - (Number((b as any).y) || 0);
                      return (
                        (bt === "protoboard" &&
                          dx > -180 && dx < 180 && dz > -100 && dz < 100) ||
                        (bt === "arduino_uno" &&
                          dx > -100 && dx < 250 && dz > -100 && dz < 250) ||
                        (bt === "raspberry_pi" &&
                          dx > -150 && dx < 300 && dz > -100 && dz < 250) ||
                        ((bt === "esp32" || bt === "esp32_cam" || bt === "esp32s3") &&
                          dx > -100 && dx < 150 && dz > -100 && dz < 250)
                      );
                    });
                    if (board) {
                      const bt = (board as any).componentType;
                      
                      if (bt === 'protoboard') cy = 0.2;
                      else if (bt === 'arduino_uno') cy = 4 * 1.25;
                      else if (bt === 'raspberry_pi') cy = 4 * 2.27;
                      else if (bt === 'esp32') cy = 4 * 2.38;
                      else if (bt === 'esp32_cam') cy = 4 * 2.08;
                      else if (bt === 'esp32s3') cy = 4 * 1;
                      else if (bt === 'oled') cy = 4 * 1.5;
                      else cy = 4;

                    }
                  }
                  const rot =
                    Number((el as any).rotation || 0) * (Math.PI / 180);
                  const isBroken =
                    isSimulating && circuitState.readings[el.id] === "BROKEN!";
                  const isActive =
                    isSimulating && circuitState.active.has(el.id) && !isBroken;
                  const compType = (el as any).componentType;

                  
  let s = 1;
  let sY = 1;
  // Real-world proportional scaling relative to dev boards & protoboard
  if (['arduino_uno', 'raspberry_pi', 'protoboard', 'digital_multimeter'].includes(compType)) s = 1.05;
  else if (['esp32', 'esp32s3', 'esp32_cam', 'stm32_bluepill', 'xiao_esp32_sense', 'esp8266'].includes(compType)) s = 1.15;
  else if (['oled', 'seven_segment', 'ultrasonic', 'relay_module', 'motor_driver', 'stepper_motor', 'servo_motor', 'motor', 'transformer', 'powersupply'].includes(compType)) s = 1.32;
  else if (['resistor', 'capacitor', 'capacitor_elec', 'capacitor_var', 'inductor', 'diode', 'zener_diode', 'photodiode', 'phototransistor', 'led', 'led_rgb', 'fuse', 'crystal', 'ldr', 'ntc'].includes(compType)) s = 1.55;
  else if (['transistor', 'transistor_pnp', 'mosfet', 'mosfet_p', 'voltage_reg', 'optocoupler', 'bridge_rectifier', 'temp_sensor', 'current_sensor', 'microphone', 'audio_amp', 'audio_jack', 'dc_jack', 'terminal_block', 'timer555', 'opamp', 'ic', 'buzzer', 'switch', 'potentiometer', 'dht11', 'gas_sensor', 'accelerometer', 'gps', 'relay', 'hc05'].includes(compType)) s = 1.4;
  else if (compType === 'ground') s = 1.15;
  else s = 1.25;
  
  sY = s;

                  const isSwitch = compType === "switch" || compType === "pushbutton";
                  const isSelected = selectedIds.includes(el.id);
                  const phys = getComponentPhysicalDimensions(compType);

                  let Component3D = (
                    <HighQualityMesh
                      id={el.id}
                      type={compType}
                      isActive={isActive}
                      isBroken={isBroken}
                      isClosed={isSwitch && (el as any).customProps?.closed}
                      reading={circuitState.readings[el.id]}
                      customProps={(el as any).customProps}
                      value={(el as any).value}
                      isPCB={false}
                    />
                  );

                  return (
                    <group
                      key={el.id}
                      position={[cx, cy, cz]}
                      rotation={[0, -rot, 0]}
                      onClick={(e) => {
                        if (e.delta > 6) return;
                        e.stopPropagation();
                        if (isSwitch) {
                          handleToggleInteractiveSwitch(el.id, el.id);
                        } else {
                          handleInspectElement3D(el.id);
                        }
                      }}
                      onPointerOver={(e) => {
                        e.stopPropagation();
                        document.body.style.cursor = "pointer";
                      }}
                      onPointerOut={() => {
                        document.body.style.cursor = "auto";
                      }}
                    >
                      <group scale={[Boolean((el as any).customProps?.flipX) ? -s : s, s, s]}>{Component3D}</group>
                      {showMeasurements && (measureScope === "all" || isSelected) && (
                        <DimensionCaliper3D
                          widthScene={phys.sceneW}
                          depthScene={phys.sceneD}
                          heightScene={phys.sceneH}
                          lengthMm={phys.lengthMm}
                          widthMm={phys.widthMm}
                          heightMm={phys.heightMm}
                          selected={isSelected}
                          showAllDetails={isSelected}
                          isEn={isEn}
                        />
                      )}
                      {isActive && compType === "led" && (
                        <pointLight
                          color={
                            (el as any).customProps?.color?.toLowerCase() === "green" ? "#22c55e" :
                            (el as any).customProps?.color?.toLowerCase() === "blue" ? "#3b82f6" :
                            (el as any).customProps?.color?.toLowerCase() === "yellow" ? "#eab308" :
                            (el as any).customProps?.color?.toLowerCase() === "white" ? "#ffffff" :
                            "#ef4444"
                          }
                          intensity={2}
                          distance={100}
                          position={[25, 10, 0]}
                        />
                      )}
                    </group>
                  );
                }
                return null;
              })}
              {showMeasurements && (
                <ScaleReferenceBar3D
                  position={[
                    schematicShape.center.x,
                    -1.85,
                    schematicShape.center.y + Math.min(260, schematicShape.height * 0.25),
                  ]}
                />
              )}
            </group>
          )}
          {/* --- PCB BOARD AREA --- */}
          {mode === "pcb" && (
            <group>
              {/* PCB Base Platform - Looks like FR4 Material */}
              {/* PCB Base Platform - Smooth rendering, aligned naturally */}
              <group position={[0, 0, 0]}>
                
                {(() => {
                   let lx = boardShape.width / 2 - 55;
                   let lz = boardShape.height / 2 - 40;
                   const st = boardEl?.boardShape || "rect";
                   if (st === "circle") {
                     lx = (boardShape.width / 2 - 65) * Math.cos(Math.PI/4);
                     lz = (boardShape.height / 2 - 55) * Math.sin(Math.PI/4);
                   } else if (st === "triangle") {
                     lx = boardShape.width / 2 - 65;
                     lz = boardShape.height / 2 - 35;
                   }
                   return boardShape.width > 40 && boardShape.height > 40 ? (
                     <Logo3D position={[lx, 0.01, lz]} scale={0.5} />
                   ) : null;
                })()}
                
                {boardGeom ? (
                  <mesh
                    geometry={boardGeom}
                    rotation={[Math.PI / 2, 0, 0]}
                    position={[0, 0, 0]}
                    receiveShadow
                    castShadow
                    onClick={(e) => {
                      if (e.delta > 6) return;
                      e.stopPropagation();
                      handleInspectBoard3D();
                    }}
                    onPointerOver={() => {
                      document.body.style.cursor = "pointer";
                    }}
                    onPointerOut={() => {
                      document.body.style.cursor = "auto";
                    }}
                  >
                    <meshPhysicalMaterial 
                      color={
                        (boardEl?.boardColor || "green") === "green" ? "#0f4225" :
                        boardEl?.boardColor === "red" ? "#611111" :
                        boardEl?.boardColor === "blue" ? "#0f235e" :
                        boardEl?.boardColor === "black" ? "#1a1a1a" :
                        boardEl?.boardColor === "white" ? "#d4d4d4" :
                        boardEl?.boardColor === "purple" ? "#331366" : "#0f4225"
                      }
                      roughness={0.58}
                      metalness={0.12}
                      clearcoat={0.28}
                      clearcoatRoughness={0.48}
                    />
                  </mesh>
                ) : (
                  <mesh
                    receiveShadow
                    castShadow
                    position={[0, -0.8, 0]}
                    onClick={(e) => {
                      if (e.delta > 6) return;
                      e.stopPropagation();
                      handleInspectBoard3D();
                    }}
                    onPointerOver={() => {
                      document.body.style.cursor = "pointer";
                    }}
                    onPointerOut={() => {
                      document.body.style.cursor = "auto";
                    }}
                  >
                    <boxGeometry
                      args={[boardShape.width, 1.6, boardShape.height]}
                    />
                    <meshPhysicalMaterial 
                      color={
                        (boardEl?.boardColor || "green") === "green" ? "#0f4225" :
                        boardEl?.boardColor === "red" ? "#611111" :
                        boardEl?.boardColor === "blue" ? "#0f235e" :
                        boardEl?.boardColor === "black" ? "#1a1a1a" :
                        boardEl?.boardColor === "white" ? "#d4d4d4" :
                        boardEl?.boardColor === "purple" ? "#331366" : "#0f4225"
                      }
                      roughness={0.58}
                      metalness={0.12}
                      clearcoat={0.28}
                      clearcoatRoughness={0.48}
                    />
                  </mesh>
                )}

                {showMeasurements && (
                  <PcbBoardCalipers3D
                    width={boardShape.width}
                    height={boardShape.height}
                    selected={Boolean(boardEl && selectedIds.includes(boardEl.id))}
                    isEn={isEn}
                  />
                )}
              </group>

              {/* Copper Traces */}
              {pcbElements.map((el) => {
                if (el.type === "trace") {
                  const pts = el.points as Point[];
                  const isTop = el.layer !== "bottom";
                  const traceType = boardEl?.traceColor || "copper";
                  const traceColor =
                    traceType === "gold"
                      ? "#fbbf24"
                      : traceType === "silver"
                        ? "#e5e7eb"
                        : isTop
                          ? "#d97706" // Top F.Cu bright copper
                          : "#b45309"; // Bottom B.Cu deeper copper
                  // Offset Y precisely on top/bottom copper planes to avoid z-fighting
                  const safeId = el.id || "";
                  const stableRandom =
                    ((safeId.charCodeAt(0) || 0) +
                      (safeId.charCodeAt(safeId.length - 1) || 0)) /
                    20000;
                  const yOffset = isTop
                    ? 0.08 + stableRandom
                    : -1.68 - stableRandom;

                  // Better material properties for professional PCB traces (shiny copper/gold or tin)
                  const materialProps = {
                    color: traceColor,
                    metalness: 0.9,
                    roughness: 0.2,
                    clearcoat: 0.5,
                    clearcoatRoughness: 0.2,
                  };

                  return (
                    <group key={el.id} position={[0, 0, 0]}>
                      {(pts || []).map((p, i) => {
                        const width = Number(el.width) || 4;
                        const cx = (Number(p.x) || 0) - boardShape.center.x;
                        const cz = (Number(p.y) || 0) - boardShape.center.y;

                        let lineMesh = null;
                        if (i > 0) {
                          const prev = pts[i - 1];
                          const px = Number(p.x) || 0;
                          const py = Number(p.y) || 0;
                          const prevX = Number(prev.x) || 0;
                          const prevY = Number(prev.y) || 0;
                          const dx = px - prevX;
                          const dz = py - prevY;
                          const dist = Math.sqrt(dx * dx + dz * dz) || 0.1;
                          const angle = Math.atan2(dz, dx);
                          const midX = prevX + dx / 2 - boardShape.center.x;
                          const midZ = prevY + dz / 2 - boardShape.center.y;

                          lineMesh = (
                            <mesh
                              position={[midX, yOffset, midZ]}
                              rotation={[0, -angle, 0]}
                            >
                              <boxGeometry args={[dist, 0.05, width]} />
                              <meshPhysicalMaterial {...materialProps} />
                            </mesh>
                          );
                        }

                        return (
                          <group key={i}>
                            {lineMesh}
                            <mesh position={[cx, yOffset, cz]}>
                              <cylinderGeometry
                                args={[width / 2, width / 2, 0.05, 12]}
                              />
                              <meshPhysicalMaterial {...materialProps} />
                            </mesh>
                          </group>
                        );
                      })}
                    </group>
                  );
                }

                if (el.type === "pcb_component") {
                  const cx = (Number(el.x) || 0) - boardShape.center.x;
                  const cz = (Number(el.y) || 0) - boardShape.center.y;
                  const rot = (Number(el.rotation) || 0) * (Math.PI / 180);

                  const schNode = elements.find(
                    (e) =>
                      e.type === "component" &&
                      (e as any).name === (el as any).name,
                  );
                  const schType = schNode
                    ? (schNode as any).componentType
                    : null;
                  const schValue = schNode ? (schNode as any).value : undefined;
                  const isBroken = schNode
                    ? isSimulating &&
                      circuitState.readings[schNode.id] === "BROKEN!"
                    : false;
                  const isActive = schNode
                    ? isSimulating &&
                      circuitState.active.has(schNode.id) &&
                      !isBroken
                    : false;

                  const compType = el.componentType;

                  const isPcbSwitch =
                    (compType as string) === "switch" ||
                    (compType as string) === "pushbutton" ||
                    schType === "switch" ||
                    schType === "pushbutton";

                  return (
                    <PcbPcbComponentItem
                      key={el.id}
                      cx={cx}
                      cz={cz}
                      rot={rot}
                      layer={el.layer as any}
                      compType={compType as any}
                      schId={schNode ? schNode.id : el.id}
                      schType={schType}
                      schValue={schValue}
                      isActive={isActive}
                      isBroken={isBroken}
                      isClosed={Boolean(schNode ? (schNode as any).customProps?.closed : (el as any).customProps?.closed)}
                      isSelected={selectedIds.includes(el.id)}
                      showMeasurement={
                        showMeasurements &&
                        compType !== "pad" &&
                        compType !== "via" &&
                        compType !== "fiducial" &&
                        compType !== "copper_pour" &&
                        compType !== "silkscreen_text" &&
                        (measureScope === "all" || selectedIds.includes(el.id))
                      }
                      el={el}
                      showPcbComponents={showPcbComponents}
                      isEn={isEn}
                      reading={schNode ? (isSimulating ? circuitState.readings[schNode.id] : "") : ""}
                      onTap={() => {
                        if (isPcbSwitch && schNode) {
                          handleToggleInteractiveSwitch(schNode.id, el.id);
                        } else {
                          handleInspectElement3D(el.id);
                        }
                      }}
                    />
                  );
                }
                return null;
              })}
              {/* Clean PCB 3D view: only physical Top (F.Cu) and Bottom (B.Cu) copper traces are rendered — no floating ratsnest lines */}
            </group>
          )}

          {/* Global shadows contact floor */}
          <ContactShadows
            resolution={256}
            frames={1}
            position={[0, mode === "pcb" ? -5 : -2.5, 0]}
            opacity={0.6}
            scale={400}
            blur={2}
            far={20}
            color="#000000"
          />
          <EffectComposer multisampling={0}>
            <N8AO halfRes aoRadius={2} intensity={0.65} color="black" />
            <Bloom luminanceThreshold={2.2} mipmapBlur luminanceSmoothing={0.82} intensity={0.22} />
          </EffectComposer>
          <OrbitControls
            makeDefault
            minDistance={30}
            maxDistance={1500}
            maxPolarAngle={mode === "pcb" ? Math.PI : Math.PI / 2 - 0.05}
            panSpeed={2}
            zoomSpeed={1.5}
            dampingFactor={0.1}
          />
        </Suspense>
        </Canvas>
      </ErrorBoundary>
    </div>
  );
}

export function PcbPcbComponentItem({
  cx,
  cz,
  rot,
  layer,
  compType,
  schId,
  schType,
  schValue,
  isActive,
  isBroken,
  isClosed,
  isSelected,
  showMeasurement,
  el,
  showPcbComponents,
  isEn = false,
  reading,
  onTap,
}: any) {
  const groupRef = React.useRef<any>(null);
  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    if (isActive && schType === "motor") {
      const time = clock.getElapsedTime();
      const mesh = groupRef.current.getObjectByName("motorShaft");
      if (mesh) mesh.rotation.x = time * 20;
    }
    if (isActive && schType === "buzzer") {
      const t = clock.getElapsedTime();
      groupRef.current.position.x = cx + Math.sin(t * 100) * 0.5;
      groupRef.current.position.z = cz + Math.cos(t * 100) * 0.5;
    } else {
      groupRef.current.position.x = cx;
      groupRef.current.position.z = cz;
    }
  });

  const isSpecial = compType === "pad" || compType === "via" || compType === "copper_pour" || compType === "mounting_hole" || compType === "fiducial" || compType === "silkscreen_text";
  
  let w = 0, d = 0, scx = 0, scy = 0;
  if (!isSpecial) {
      const pins = getPcbComponentPins({ componentType: compType, name: el.name, customProps: el.customProps });
      if (pins && pins.length > 0) {
          const xs = pins.map((p: any) => p.x);
          const ys = pins.map((p: any) => p.y);
          xs.push(0);
          ys.push(0);
          const minX = Math.min(...xs);
          const maxX = Math.max(...xs);
          const minY = Math.min(...ys);
          const maxY = Math.max(...ys);
          w = (maxX - minX) + 12;
          d = (maxY - minY) + 12;
          scx = (minX + maxX) / 2;
          scy = (minY + maxY) / 2;
          if (w < 4) w = 4;
          if (d < 4) d = 4;
      }
  }

  let Component3D = (
    <group>
      {compType === "pad" || compType === "via" ? (
        <HighQualityMesh
          type={compType}
          isActive={isActive}
          isBroken={isBroken}
          isPCB={true}
          customProps={(el as any).customProps}
        />
      ) : null}

            {/* Silkscreen Outline */}
      {!isSpecial && w > 0 && d > 0 && (
          <group position={[scx, 1.25, scy]}>
             
             {compType === 'gps_pcb' ? (
                <group position={[-scx, 0, -scy]}>
                   <mesh position={[0, 0, 17.5]}><boxGeometry args={[28, 0.2, 1.0]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[0, 0, -17.5]}><boxGeometry args={[28, 0.2, 1.0]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[13.5, 0, 0]}><boxGeometry args={[1.0, 0.2, 36]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[-13.5, 0, 0]}><boxGeometry args={[1.0, 0.2, 36]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                </group>
             ) : compType === 'gas_sensor_pcb' ? (
                <group position={[-scx, 0, -scy]}>
                   <mesh position={[0, 0, 20.5]}><boxGeometry args={[42, 0.2, 1.0]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[0, 0, -20.5]}><boxGeometry args={[42, 0.2, 1.0]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[20.5, 0, 0]}><boxGeometry args={[1.0, 0.2, 42]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[-20.5, 0, 0]}><boxGeometry args={[1.0, 0.2, 42]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                </group>

             ) : compType === 'to220' ? (
                <group position={[-scx, 0, -scy]}>
                   <mesh position={[0, 0, 8]}><boxGeometry args={[22, 0.2, 1.0]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[0, 0, -8]}><boxGeometry args={[22, 0.2, 1.0]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[11, 0, 0]}><boxGeometry args={[1.0, 0.2, 16]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[-11, 0, 0]}><boxGeometry args={[1.0, 0.2, 16]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[0, 0, -6]}><boxGeometry args={[22, 0.2, 2.0]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                </group>
             ) : compType === 'accelerometer_pcb' ? (
                <group position={[-scx, 0, -scy]}>
                   <mesh position={[0, 0, 11]}><boxGeometry args={[18, 0.2, 1.0]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[0, 0, -11]}><boxGeometry args={[18, 0.2, 1.0]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[8.5, 0, 0]}><boxGeometry args={[1.0, 0.2, 22]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[-8.5, 0, 0]}><boxGeometry args={[1.0, 0.2, 22]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                </group>
             ) : compType === 'capacitor_elec' || compType === 'led' ? (


                <mesh position={[0, 0, 0]} rotation={[-Math.PI/2, 0, 0]}>
                   <ringGeometry args={[6.5, 7.5, 32]} />
                   <meshPhysicalMaterial color="#ffffff" roughness={0.8} side={2} />
                </mesh>
             ) : compType === 'cr2032' ? (
                <group position={[-scx, 0, -scy]}>
                   <mesh position={[0, 0, 0]} rotation={[-Math.PI/2, 0, 0]}>
                      <ringGeometry args={[24, 25, 32]} />
                      <meshPhysicalMaterial color="#ffffff" roughness={0.8} side={2} />
                   </mesh>
                </group>
             ) : compType === 'ultrasonic' ? (
                <group position={[-scx, 0, -scy]}>
                   <mesh position={[0, 0, 16]}><boxGeometry args={[62, 0.2, 1.0]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[0, 0, -16]}><boxGeometry args={[62, 0.2, 1.0]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[31, 0, 0]}><boxGeometry args={[1.0, 0.2, 32]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   <mesh position={[-31, 0, 0]}><boxGeometry args={[1.0, 0.2, 32]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                </group>
             ) : (
                <group position={[0, 0, 0]}>
                   {/* Intelligent Silkscreen: Main Outline */}
                   <mesh position={[0, 0, d/2]}><boxGeometry args={[w, 0.2, 0.8]}/><meshPhysicalMaterial color="#ffffff" roughness={0.4} emissive="#ffffff" emissiveIntensity={0.1} /></mesh>
                   <mesh position={[0, 0, -d/2]}><boxGeometry args={[w, 0.2, 0.8]}/><meshPhysicalMaterial color="#ffffff" roughness={0.4} emissive="#ffffff" emissiveIntensity={0.1} /></mesh>
                   <mesh position={[w/2, 0, 0]}><boxGeometry args={[0.8, 0.2, d]}/><meshPhysicalMaterial color="#ffffff" roughness={0.4} emissive="#ffffff" emissiveIntensity={0.1} /></mesh>
                   <mesh position={[-w/2, 0, 0]}><boxGeometry args={[0.8, 0.2, d]}/><meshPhysicalMaterial color="#ffffff" roughness={0.4} emissive="#ffffff" emissiveIntensity={0.1} /></mesh>
                   {/* Pin 1 indicator */}
                   <mesh position={[-w/2 + 2, 0, -d/2 + 2]}><cylinderGeometry args={[1, 1, 0.2, 16]}/><meshPhysicalMaterial color="#ffffff" roughness={0.2} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
                   {/* Crosshair indicator */}
                   <mesh position={[0, 0, 0]}><boxGeometry args={[2, 0.2, 0.2]}/><meshPhysicalMaterial color="#ffffff" roughness={0.4} emissive="#ffffff" emissiveIntensity={0.1} /></mesh>
                   <mesh position={[0, 0, 0]}><boxGeometry args={[0.2, 0.2, 2]}/><meshPhysicalMaterial color="#ffffff" roughness={0.4} emissive="#ffffff" emissiveIntensity={0.1} /></mesh>
                   {/* Inner Area Subtle Highlight */}
                   <mesh position={[0, -0.05, 0]} rotation={[-Math.PI/2, 0, 0]}>
                      <planeGeometry args={[w - 1, d - 1]} />
                      <meshPhysicalMaterial color="#ffffff" transparent opacity={0.03} />
                   </mesh>
                </group>
             )}
          </group>
      )}
      
      {/* Silkscreen Reference Designator */}
      {typeof el.name === "string" && !el.name.startsWith("Pad") && compType !== "via" && compType !== "pad" && (
        <Text
          position={[0, 1.26, 10]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={3}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.2}
          outlineColor="#000000"
        >
          {el.name}
        </Text>
      )}

      {/* Actual Component Mesh */}
      <HighQualityMesh
        id={schId || el.id}
        type={compType === "smd" && schType === "led" ? "smd_led" : compType}
        isActive={isActive}
        isBroken={isBroken}
        isClosed={isClosed}
        value={(el as any).value || schValue}
        customProps={(el as any).customProps}
        showBody={showPcbComponents}
        reading={reading}
        isPCB={true}
        bounds={w > 0 ? {w, d} : undefined}
      />
    </group>
  );

  const absoluteY = layer === "bottom" ? -1.6 : 0;
  // Exact 1:1 synchronized 3D header coordinates for ALL microcontrollers
  const pins = MCU_3D_PINS[compType]
    ? MCU_3D_PINS[compType]
    : getPcbComponentPins({ componentType: compType, name: el.name, customProps: (el as any).customProps });
  const isDenseMCU = ["raspberry_pi", "esp32", "esp32s3", "esp32_cam", "stm32_bluepill"].includes(compType);
  const isMCU = isDenseMCU || ["arduino_uno", "xiao_esp32_sense", "esp8266", "attiny85"].includes(compType);
  const isSMD = ["smd", "sot23", "sop", "soic", "cr2032", "gps_pcb", "accelerometer_pcb", "gas_sensor_pcb", "ldr_smd", "ntc_smd", "qfp", "bga"].includes(compType);
  const phys = getComponentPhysicalDimensions(compType, w || 20, d || 20);
  
  return (
    <group
      ref={groupRef}
      position={[cx, absoluteY, cz]}
      rotation={[0, -rot, 0]}
      scale={[Boolean((el as any).customProps?.flipX) ? -1 : 1, layer === "bottom" ? -1 : 1, 1]}
      onClick={(e) => {
        if (e.delta > 6) return;
        e.stopPropagation();
        if (onTap) onTap();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "auto";
      }}
    >
      {showMeasurement && (
        <DimensionCaliper3D
          widthScene={Math.max(w || 0, phys.sceneW)}
          depthScene={Math.max(d || 0, phys.sceneD)}
          heightScene={phys.sceneH}
          lengthMm={phys.lengthMm}
          widthMm={phys.widthMm}
          heightMm={phys.heightMm}
          selected={Boolean(isSelected)}
          showAllDetails={Boolean(isSelected)}
          baseY={0.35}
          isEn={isEn}
        />
      )}
      {/* Precision solder pads / through-holes aligned exactly to component terminals */}
      {compType !== "pad" && compType !== "via" && compType !== "copper_pour" && compType !== "mounting_hole" && pins.map((p: any, i: number) => {
         const px = p.x;
         const pz = p.y;
         
         if (isSMD) {
           return (
             <group key={'genpad_'+i} position={[px, 0, pz]}>
               {/* SMD Rectangular Pad */}
               <mesh castShadow receiveShadow position={[0, 0.05, 0]}>
                 <boxGeometry args={compType === 'sop' || compType === 'soic' ? [4.5, 0.1, 2.5] : [4.5, 0.1, 4.5]} />
                 <meshPhysicalMaterial color="#cbd5e1" metalness={0.95} roughness={0.2} clearcoat={0.5} />
               </mesh>
             </group>
           );
         } else {
           const padR = isDenseMCU ? 1.12 : isMCU ? 1.28 : 1.8;
           const holeR = isDenseMCU ? 0.5 : isMCU ? 0.56 : 0.8;
           const filletTop = isDenseMCU ? 0.58 : isMCU ? 0.65 : 0.9;
           const filletBot = isDenseMCU ? 0.88 : isMCU ? 0.96 : 1.32;
           return (
             <group key={'genpad_'+i} position={[px, 0, pz]}>
               {/* THT Top Copper Annular Ring Pad */}
               <mesh receiveShadow position={[0, 0.04, 0]}>
                 <cylinderGeometry args={[padR, padR, 0.08, 16]} />
                 <meshStandardMaterial color="#c89d2a" metalness={0.82} roughness={0.32} />
               </mesh>
               {/* THT Bottom Copper Annular Ring Pad */}
               <mesh receiveShadow position={[0, -1.64, 0]}>
                 <cylinderGeometry args={[padR, padR, 0.08, 16]} />
                 <meshStandardMaterial color="#c89d2a" metalness={0.82} roughness={0.32} />
               </mesh>
               {/* Plated Through Hole Barrel */}
               <mesh position={[0, -0.8, 0]}>
                 <cylinderGeometry args={[holeR, holeR, 1.7, 12]} />
                 <meshStandardMaterial color="#0f0f13" roughness={0.85} />
               </mesh>
               {/* Solder Fillet Ring at base of component lead */}
               <mesh position={[0, 0.22, 0]}>
                 <cylinderGeometry args={[filletTop, filletBot, 0.36, 12]} />
                 <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.28} />
               </mesh>
             </group>
           );
         }
      })}
      {Component3D}
    </group>
  );
}
