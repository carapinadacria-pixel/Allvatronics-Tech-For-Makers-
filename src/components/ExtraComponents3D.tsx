import React, { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Text } from "./CanvasText3D";
import { EXTRA_3D_PINS } from "../lib/pinmap";

/** Reusable tinned gull-wing / bent SMD-THT lead descending from body edge into exact PCB pad [padX, 0, padZ] */
const BentLead = ({
  bodyX,
  bodyY,
  padX,
  padZ,
  width = 2.0,
  color = "#d4d4d8",
}: {
  bodyX: number;
  bodyY: number;
  padX: number;
  padZ: number;
  width?: number;
  color?: string;
}) => {
  const span = Math.abs(padX - bodyX);
  const midX = (padX + bodyX) / 2;
  const legH = Math.max(2.0, bodyY + 1.4);
  return (
    <group>
      {/* Horizontal shoulder exiting molded body */}
      {span > 0.2 && (
        <mesh position={[midX, bodyY, padZ]} castShadow>
          <boxGeometry args={[span + 1.0, 0.9, width]} />
          <meshStandardMaterial color={color} metalness={0.94} roughness={0.19} />
        </mesh>
      )}
      {/* Vertical shank entering exact PCB pad center */}
      <mesh position={[padX, bodyY - legH / 2 + 0.45, padZ]} castShadow>
        <boxGeometry args={[1.0, legH, width]} />
        <meshStandardMaterial color={color} metalness={0.95} roughness={0.18} />
      </mesh>
    </group>
  );
};

function RgbLed3DMesh({
  id,
  isActive,
  isBroken,
  isPCB,
}: {
  id?: string;
  isActive?: boolean;
  isBroken?: boolean;
  isPCB?: boolean;
}) {
  const bodyMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const domeMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const dieRRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const dieGRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const dieBRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const lightRef = useRef<THREE.PointLight | null>(null);
  const pins = EXTRA_3D_PINS.led_rgb; // [-12,0], [-4,0], [4,0], [12,0]

  useFrame(() => {
    const map = typeof window !== "undefined" ? (window as any)._rgbLedColors : undefined;
    const data = id && map ? map[id] : undefined;
    const broken = Boolean(isBroken);
    const r = broken ? 0 : data ? data.r : isActive ? 0.65 : 0;
    const g = broken ? 0 : data ? data.g : isActive ? 0.25 : 0;
    const b = broken ? 0 : data ? data.b : isActive ? 0.95 : 0;
    const anyOn = r > 0.01 || g > 0.01 || b > 0.01;
    const mixColor = new THREE.Color(anyOn ? r : 0.92, anyOn ? g : 0.95, anyOn ? b : 0.98);
    const emitColor = new THREE.Color(r, g, b);

    if (bodyMatRef.current) {
      bodyMatRef.current.color.copy(
        anyOn ? mixColor.clone().lerp(new THREE.Color("#ffffff"), 0.35) : new THREE.Color("#e2e8f0")
      );
      bodyMatRef.current.emissive.copy(emitColor);
      bodyMatRef.current.emissiveIntensity = anyOn ? 0.85 : 0;
      bodyMatRef.current.opacity = anyOn ? 0.44 : 0.32;
    }
    if (domeMatRef.current) {
      domeMatRef.current.color.copy(
        anyOn ? mixColor.clone().lerp(new THREE.Color("#ffffff"), 0.3) : new THREE.Color("#f1f5f9")
      );
      domeMatRef.current.emissive.copy(emitColor);
      domeMatRef.current.emissiveIntensity = anyOn ? 1.05 : 0;
      domeMatRef.current.opacity = anyOn ? 0.46 : 0.32;
    }
    if (dieRRef.current) dieRRef.current.emissiveIntensity = r > 0.01 ? 1.6 + r * 1.4 : 0.15;
    if (dieGRef.current) dieGRef.current.emissiveIntensity = g > 0.01 ? 1.6 + g * 1.4 : 0.15;
    if (dieBRef.current) dieBRef.current.emissiveIntensity = b > 0.01 ? 1.6 + b * 1.4 : 0.15;
    if (lightRef.current) {
      lightRef.current.color.copy(emitColor);
      lightRef.current.intensity = anyOn ? 2.2 : 0;
    }
  });

  const domeY = isPCB ? 14.2 : 14.5;

  return (
    <group position={[0, 0, 0]}>
      {/* 4 external metallic leads routed strictly into EXTRA_3D_PINS.led_rgb (pin 2 = Common Cathode K− LONGEST) */}
      {pins.map((p, i) => {
        const innerX = [-6.2, -2.1, 2.1, 6.2][i];
        const legColor = i === 1 ? "#f8fafc" : i === 0 ? "#fca5a5" : i === 2 ? "#86efac" : "#93c5fd";
        const span = Math.abs(p.x - innerX);
        const midX = (p.x + innerX) / 2;
        const dropH = i === 1 && !isPCB ? 9.5 : 7.0;
        return (
          <group key={`rgb-pin-${i}`}>
            {/* Angled splay inside lower flange gap down to exact PCB pad X */}
            <mesh position={[midX, 5.2, 0]} castShadow>
              <boxGeometry args={[span + 0.9, 0.9, 0.9]} />
              <meshStandardMaterial color={legColor} metalness={0.92} roughness={0.2} />
            </mesh>
            {/* Vertical pin dropping directly into pad center [p.x, 0, 0] */}
            <mesh position={[p.x, 5.2 - dropH / 2, 0]} castShadow>
              <cylinderGeometry args={[0.72, 0.72, dropH, 12]} />
              <meshStandardMaterial color={legColor} metalness={0.94} roughness={0.18} />
            </mesh>
          </group>
        );
      })}

      {/* Translucent 5mm optical body & internal structure */}
      <group position={[0, domeY, 0]}>
        {/* Internal metal posts cleanly INSIDE the glass dome */}
        <mesh position={[-6.2, -3.4, 0.8]}>
          <boxGeometry args={[0.85, 10.6, 0.6]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.2} />
        </mesh>
        {/* Common Cathode (K/−) wider reflector anvil post inside dome */}
        <mesh position={[-2.1, -2.6, -0.5]}>
          <boxGeometry args={[1.65, 12.2, 0.75]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.94} roughness={0.18} />
        </mesh>
        {/* Curved silver reflector cup cradling the R, G, B dies */}
        <mesh position={[0, 1.2, 0]}>
          <cylinderGeometry args={[5.4, 2.8, 3.2, 20]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.24} />
        </mesh>
        <mesh position={[2.1, -3.4, 0.8]}>
          <boxGeometry args={[0.85, 10.6, 0.6]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.2} />
        </mesh>
        <mesh position={[6.2, -3.4, 0.8]}>
          <boxGeometry args={[0.85, 10.6, 0.6]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.2} />
        </mesh>

        {/* Gold bond wires inside dome */}
        <mesh position={[-4.1, 4.1, 0.8]} rotation={[0, 0, -0.45]}>
          <cylinderGeometry args={[0.14, 0.14, 3.9, 6]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.95} roughness={0.2} />
        </mesh>
        <mesh position={[0, 4.9, -0.2]} rotation={[0.4, 0, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 3.2, 6]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.95} roughness={0.2} />
        </mesh>
        <mesh position={[4.1, 4.1, 0.8]} rotation={[0, 0, 0.45]}>
          <cylinderGeometry args={[0.14, 0.14, 3.9, 6]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.95} roughness={0.2} />
        </mesh>

        {/* Individual R, G, B semiconductor dies seated in reflector cup */}
        <mesh position={[-2.9, 3.2, 1.1]}>
          <sphereGeometry args={[1.55, 16, 16]} />
          <meshStandardMaterial ref={dieRRef} color="#ef4444" emissive="#ef4444" emissiveIntensity={0.15} />
        </mesh>
        <mesh position={[0, 3.9, -1.1]}>
          <sphereGeometry args={[1.55, 16, 16]} />
          <meshStandardMaterial ref={dieGRef} color="#22c55e" emissive="#22c55e" emissiveIntensity={0.15} />
        </mesh>
        <mesh position={[2.9, 3.2, 1.1]}>
          <sphereGeometry args={[1.55, 16, 16]} />
          <meshStandardMaterial ref={dieBRef} color="#3b82f6" emissive="#3b82f6" emissiveIntensity={0.15} />
        </mesh>

        {/* Base flange rim with flat cathode notch bar */}
        <mesh position={[0, -8.2, 0]}>
          <cylinderGeometry args={[11.2, 11.2, 2.0, 32]} />
          <meshPhysicalMaterial color="#cbd5e1" transparent opacity={0.52} roughness={0.18} clearcoat={0.8} depthWrite={false} />
        </mesh>
        <mesh position={[-4.0, -8.1, 10.6]}>
          <boxGeometry args={[5.5, 2.3, 1.2]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.35} />
        </mesh>

        {/* Translucent iOS-safe glass cylindrical body */}
        <mesh renderOrder={2}>
          <cylinderGeometry args={[9.2, 9.8, 16.5, 32]} />
          <meshPhysicalMaterial
            ref={bodyMatRef}
            color="#e2e8f0"
            emissive="#000000"
            emissiveIntensity={0}
            transparent
            opacity={0.32}
            roughness={0.07}
            metalness={0.05}
            clearcoat={1}
            depthWrite={false}
          />
        </mesh>
        {/* Smooth rounded dome top */}
        <mesh position={[0, 8.2, 0]} renderOrder={2}>
          <sphereGeometry args={[9.2, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshPhysicalMaterial
            ref={domeMatRef}
            color="#f1f5f9"
            emissive="#000000"
            emissiveIntensity={0}
            transparent
            opacity={0.32}
            roughness={0.06}
            metalness={0.05}
            clearcoat={1}
            depthWrite={false}
          />
        </mesh>

        <Text position={[-4, -8.0, 12.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.4} color="#f8fafc" anchorX="center" anchorY="middle">
          K−
        </Text>
        <pointLight ref={lightRef} color="#ffffff" intensity={0} distance={48} />
      </group>
    </group>
  );
}

export function renderExtraMesh3D(
  type: string,
  value?: string,
  isActive?: boolean,
  isBroken?: boolean,
  id?: string,
  isPCB?: boolean
): React.ReactNode | null {
  switch (type) {
    case "audio_amp":
      return (
        <group position={[0, 0, 0]}>
          {/* Molded DIP-8 epoxy body oriented along Z to align 1:1 with EXTRA_3D_PINS.audio_amp */}
          <mesh position={[0, 4.8, 0]} castShadow receiveShadow>
            <boxGeometry args={[28, 7.6, 38]} />
            <meshPhysicalMaterial color="#18181b" roughness={0.58} clearcoat={0.18} />
          </mesh>
          {/* Matte bevel top lid plate */}
          <mesh position={[0, 8.65, 0]} receiveShadow>
            <boxGeometry args={[25.5, 0.25, 35.5]} />
            <meshStandardMaterial color="#27272a" roughness={0.68} />
          </mesh>
          {/* Orientation notch at north end (z = -19) & Pin-1 dimple */}
          <mesh position={[0, 8.78, -18.5]} rotation={[0, 0, 0]}>
            <cylinderGeometry args={[3.2, 3.2, 0.35, 18]} />
            <meshStandardMaterial color="#09090b" roughness={0.92} />
          </mesh>
          <mesh position={[-9.5, 8.82, -13]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.6, 16]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.35} />
          </mesh>
          {/* 8 real bent gull-wing DIP legs plunging straight into EXTRA_3D_PINS.audio_amp */}
          {EXTRA_3D_PINS.audio_amp.map((p, i) => (
            <BentLead
              key={`amp-leg-${i}`}
              bodyX={p.x < 0 ? -13.6 : 13.6}
              bodyY={3.6}
              padX={p.x}
              padZ={p.y}
              width={2.4}
            />
          ))}
          <Text position={[0, 8.95, 1.2]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]} fontSize={5.4} color="#38bdf8" anchorX="center" anchorY="middle">
            {value || "LM386"}
          </Text>
          <Text position={[-6.2, 8.95, 1.2]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]} fontSize={2.4} color="#94a3b8" anchorX="center" anchorY="middle">
            AUDIO AMP
          </Text>
        </group>
      );

    case "microphone":
      return (
        <group position={[0, 0, 0]}>
          {/* Brushed aluminum electret capsule centered slightly behind the two terminal pins */}
          <group position={[0, 7.2, -2]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[13.5, 13.5, 14.2, 36]} />
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.92} roughness={0.22} clearcoat={0.45} />
            </mesh>
            {/* Machined chamfer rim */}
            <mesh position={[0, 7.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[10.2, 13.2, 36]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
            </mesh>
            {/* Dark acoustic felt diaphragm */}
            <mesh position={[0, 7.18, 0]}>
              <cylinderGeometry args={[10.1, 10.1, 0.5, 36]} />
              <meshStandardMaterial color="#0f172a" roughness={0.95} />
            </mesh>
            {/* Subtle woven mesh accent rings */}
            {[4.0, 7.2].map((rr) => (
              <mesh key={rr} position={[0, 7.46, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[rr - 0.35, rr + 0.35, 32]} />
                <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.4} />
              </mesh>
            ))}
            {/* Plastic rear sealing disc */}
            <mesh position={[0, -6.9, 0]}>
              <cylinderGeometry args={[12.8, 12.8, 0.6, 32]} />
              <meshStandardMaterial color="#18181b" roughness={0.82} />
            </mesh>
          </group>
          {/* Rear terminal bridge & 2 metal pins (gold +, nickel −) descending straight into EXTRA_3D_PINS.microphone */}
          <mesh position={[0, 1.5, 12]} castShadow>
            <boxGeometry args={[20, 2.2, 6.2]} />
            <meshStandardMaterial color="#18181b" roughness={0.75} />
          </mesh>
          {EXTRA_3D_PINS.microphone.map((p, i) => (
            <group key={`mic-pin-${i}`}>
              <mesh position={[p.x, 1.8, 9.5]} castShadow>
                <boxGeometry args={[2.0, 1.0, 10.0]} />
                <meshStandardMaterial color={i === 0 ? "#eab308" : "#cbd5e1"} metalness={0.95} roughness={0.18} />
              </mesh>
              <mesh position={[p.x, 0.2, p.y]} castShadow>
                <cylinderGeometry args={[1.05, 1.05, 4.4, 14]} />
                <meshStandardMaterial color={i === 0 ? "#eab308" : "#cbd5e1"} metalness={0.95} roughness={0.18} />
              </mesh>
            </group>
          ))}
          <Text position={[-8, 2.75, 14]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.6} color="#ef4444" anchorX="center" anchorY="middle">
            +
          </Text>
          <Text position={[8, 2.75, 14]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.6} color="#cbd5e1" anchorX="center" anchorY="middle">
            −
          </Text>
        </group>
      );

    case "photodiode":
      return (
        <group position={[0, 0, 0]}>
          {/* Ø5mm glossy black glass/epoxy IR dome seated above board */}
          <group position={[0, 12.2, 0]}>
            {/* Internal dark base flange with cathode flat edge */}
            <mesh position={[0, -5.8, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[10.4, 10.6, 2.2, 32]} />
              <meshPhysicalMaterial color="#090d14" roughness={0.28} metalness={0.18} clearcoat={0.9} clearcoatRoughness={0.12} />
            </mesh>
            <mesh position={[9.4, -5.8, 0]} castShadow>
              <boxGeometry args={[2.2, 2.2, 6.2]} />
              <meshPhysicalMaterial color="#1e293b" roughness={0.35} metalness={0.25} clearcoat={0.6} />
            </mesh>
            {/* Glossy black obsidian glass barrel */}
            <mesh position={[0, 0.2, 0]} castShadow>
              <cylinderGeometry args={[8.8, 9.2, 10.6, 32]} />
              <meshPhysicalMaterial color="#05080f" roughness={0.07} metalness={0.15} clearcoat={1.0} clearcoatRoughness={0.05} reflectivity={1.0} />
            </mesh>
            {/* Glossy black hemispherical optical glass dome */}
            <mesh position={[0, 5.5, 0]} castShadow>
              <sphereGeometry args={[8.8, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshPhysicalMaterial color="#060a14" roughness={0.06} metalness={0.18} clearcoat={1.0} clearcoatRoughness={0.04} reflectivity={1.0} />
            </mesh>
            {/* Subtle glossy rim highlight ring */}
            <mesh position={[0, 5.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[8.6, 0.22, 10, 32]} />
              <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.2} />
            </mesh>
          </group>
          {/* 2 splayed metallic legs plunging exactly into EXTRA_3D_PINS.photodiode (x = ±20, z = 0) */}
          {EXTRA_3D_PINS.photodiode.map((p, i) => (
            <group key={`pd-pin-${i}`}>
              <mesh position={[p.x * 0.55, 3.6, 0]} castShadow>
                <boxGeometry args={[Math.abs(p.x) * 0.9, 1.1, 1.2]} />
                <meshStandardMaterial color={i === 1 ? "#93c5fd" : "#d4d4d8"} metalness={0.95} roughness={0.18} />
              </mesh>
              <mesh position={[p.x, 1.8, p.y]} castShadow>
                <cylinderGeometry args={[0.85, 0.85, 5.8, 12]} />
                <meshStandardMaterial color={i === 1 ? "#93c5fd" : "#d4d4d8"} metalness={0.95} roughness={0.18} />
              </mesh>
            </group>
          ))}
          <Text position={[-14.5, 0.5, 11.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.6} color="#e2e8f0" anchorX="center" anchorY="middle">
            A+
          </Text>
          <Text position={[14.5, 0.5, 11.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.6} color="#93c5fd" anchorX="center" anchorY="middle">
            K−
          </Text>
        </group>
      );

    case "phototransistor":
      return (
        <group position={[0, 0, 0]}>
          {/* Ø5mm glossy black glass/epoxy IR dome seated above board */}
          <group position={[0, 12.6, 0]}>
            {/* Internal dark base flange with emitter orientation tab */}
            <mesh position={[0, -5.8, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[10.8, 11.0, 2.2, 32]} />
              <meshPhysicalMaterial color="#090d14" roughness={0.28} metalness={0.18} clearcoat={0.9} clearcoatRoughness={0.12} />
            </mesh>
            <mesh position={[10.0, -5.8, 0]} castShadow>
              <boxGeometry args={[2.8, 2.2, 2.8]} />
              <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.25} />
            </mesh>
            {/* Glossy black obsidian glass barrel */}
            <mesh position={[0, 0.4, 0]} castShadow>
              <cylinderGeometry args={[9.0, 9.4, 11.0, 32]} />
              <meshPhysicalMaterial color="#05080f" roughness={0.07} metalness={0.15} clearcoat={1.0} clearcoatRoughness={0.05} reflectivity={1.0} />
            </mesh>
            {/* Glossy black hemispherical optical glass dome */}
            <mesh position={[0, 5.9, 0]} castShadow>
              <sphereGeometry args={[9.0, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshPhysicalMaterial color="#060a14" roughness={0.06} metalness={0.18} clearcoat={1.0} clearcoatRoughness={0.04} reflectivity={1.0} />
            </mesh>
            {/* Subtle glossy rim highlight ring */}
            <mesh position={[0, 5.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[8.8, 0.22, 10, 32]} />
              <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.2} />
            </mesh>
          </group>
          {/* 3 metallic legs entering exact EXTRA_3D_PINS.phototransistor (C: -10, B: 0, E: +10) */}
          {EXTRA_3D_PINS.phototransistor.map((p, i) => (
            <group key={`pt-pin-${i}`}>
              {p.x !== 0 && (
                <mesh position={[p.x * 0.56, 3.8, 0]} castShadow>
                  <boxGeometry args={[Math.abs(p.x) * 0.85 + 0.8, 0.95, 1.05]} />
                  <meshStandardMaterial color={i === 0 ? "#93c5fd" : i === 1 ? "#facc15" : "#d4d4d8"} metalness={0.95} roughness={0.18} />
                </mesh>
              )}
              <mesh position={[p.x, 1.8, p.y]} castShadow>
                <cylinderGeometry args={[0.82, 0.82, 6.2, 12]} />
                <meshStandardMaterial color={i === 0 ? "#93c5fd" : i === 1 ? "#facc15" : "#d4d4d8"} metalness={0.95} roughness={0.18} />
              </mesh>
            </group>
          ))}
          <Text position={[-10, 0.6, 12.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.6} color="#93c5fd" anchorX="center" anchorY="middle">
            C
          </Text>
          <Text position={[0, 0.6, 12.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.6} color="#facc15" anchorX="center" anchorY="middle">
            B
          </Text>
          <Text position={[10, 0.6, 12.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.6} color="#e2e8f0" anchorX="center" anchorY="middle">
            E
          </Text>
        </group>
      );

    case "audio_jack":
      return (
        <group position={[0, 0, 0]}>
          {/* Matte black molded TRS stereo housing seated flush on board */}
          <mesh position={[0, 6.2, -1]} castShadow receiveShadow>
            <boxGeometry args={[36, 12.2, 22]} />
            <meshPhysicalMaterial color="#18181b" roughness={0.55} clearcoat={0.15} />
          </mesh>
          {/* Top molded cover seam */}
          <mesh position={[0, 12.4, -1]}>
            <boxGeometry args={[32, 0.5, 18]} />
            <meshStandardMaterial color="#27272a" roughness={0.62} />
          </mesh>
          {/* Chrome threaded 3.5mm bushing & inner sleeve */}
          <mesh position={[-20.8, 6.2, -1]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[5.8, 5.8, 6.2, 28]} />
            <meshStandardMaterial color="#d1d5db" metalness={0.95} roughness={0.17} />
          </mesh>
          <mesh position={[-22.2, 6.2, -1]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[4.4, 4.4, 3.8, 24]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.28} />
          </mesh>
          <mesh position={[-24.0, 6.2, -1]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[3.4, 3.4, 0.4, 24]} />
            <meshStandardMaterial color="#020617" roughness={0.95} />
          </mesh>
          {/* 3 gold TRS solder lugs extending straight into EXTRA_3D_PINS.audio_jack (x=-15,0,15, z=14) */}
          {EXTRA_3D_PINS.audio_jack.map((p, i) => (
            <group key={`aj-pin-${i}`}>
              <mesh position={[p.x, 1.4, 10.5]} castShadow>
                <boxGeometry args={[2.2, 1.2, 8.2]} />
                <meshStandardMaterial color="#eab308" metalness={0.94} roughness={0.2} />
              </mesh>
              <mesh position={[p.x, 0.1, p.y]} castShadow>
                <boxGeometry args={[2.2, 4.2, 1.2]} />
                <meshStandardMaterial color="#eab308" metalness={0.94} roughness={0.2} />
              </mesh>
            </group>
          ))}
          <Text position={[2, 12.75, -1]} rotation={[-Math.PI / 2, 0, 0]} fontSize={3.6} color="#38bdf8" anchorX="center" anchorY="middle">
            3.5mm TRS
          </Text>
        </group>
      );

    case "dc_jack":
      return (
        <group position={[0, 0, 0]}>
          {/* Molded DC-005 barrel jack body */}
          <mesh position={[0, 9.0, -1]} castShadow receiveShadow>
            <boxGeometry args={[38, 17.8, 20]} />
            <meshPhysicalMaterial color="#0f172a" roughness={0.54} clearcoat={0.2} />
          </mesh>
          {/* Barrel face collar */}
          <mesh position={[-19.2, 9.5, -1]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[7.4, 7.4, 2.0, 28]} />
            <meshStandardMaterial color="#1e293b" roughness={0.48} />
          </mesh>
          <mesh position={[-20.1, 9.5, -1]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[5.4, 5.4, 0.6, 28]} />
            <meshStandardMaterial color="#020617" roughness={0.95} />
          </mesh>
          {/* Chrome center positive pin */}
          <mesh position={[-16.8, 9.5, -1]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[1.65, 1.65, 6.8, 18]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.96} roughness={0.14} />
          </mesh>
          {/* Side strain relief ribs */}
          {[-9, 1, 11].map((rx) => (
            <mesh key={rx} position={[rx, 9.0, -11.3]}>
              <boxGeometry args={[1.8, 15.0, 0.8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.62} />
            </mesh>
          ))}
          {/* 3 brass/silver solder blades aligned straight into EXTRA_3D_PINS.dc_jack */}
          {EXTRA_3D_PINS.dc_jack.map((p, i) => (
            <group key={`dc-pin-${i}`}>
              <mesh position={[p.x, 1.4, 10.5]} castShadow>
                <boxGeometry args={[2.8, 1.1, 8.2]} />
                <meshStandardMaterial color={i === 0 ? "#f59e0b" : "#cbd5e1"} metalness={0.94} roughness={0.2} />
              </mesh>
              <mesh position={[p.x, 0.1, p.y]} castShadow>
                <boxGeometry args={[2.8, 4.2, 1.2]} />
                <meshStandardMaterial color={i === 0 ? "#f59e0b" : "#cbd5e1"} metalness={0.94} roughness={0.2} />
              </mesh>
            </group>
          ))}
          <Text position={[2, 18.0, -1]} rotation={[-Math.PI / 2, 0, 0]} fontSize={3.6} color="#fbbf24" anchorX="center" anchorY="middle">
            DC 5.5mm
          </Text>
        </group>
      );

    case "terminal_block":
      return (
        <group position={[0, 0, 0]}>
          {/* Green Phoenix-style 2-pin screw terminal housing */}
          <mesh position={[0, 10.0, 10]} castShadow receiveShadow>
            <boxGeometry args={[34, 19.8, 19]} />
            <meshPhysicalMaterial color="#15803d" roughness={0.58} clearcoat={0.18} />
          </mesh>
          {/* Divider ridge */}
          <mesh position={[0, 10.5, 10]}>
            <boxGeometry args={[1.4, 20.4, 19.6]} />
            <meshStandardMaterial color="#166534" roughness={0.62} />
          </mesh>
          {EXTRA_3D_PINS.terminal_block.map((p, i) => (
            <group key={`tb-pin-${i}`}>
              {/* Shiny slotted nickel screw head */}
              <mesh position={[p.x, 20.2, 10]} castShadow>
                <cylinderGeometry args={[5.4, 5.4, 1.6, 28]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.18} />
              </mesh>
              <mesh position={[p.x, 21.05, 10]} rotation={[0, 0.4, 0]}>
                <boxGeometry args={[7.8, 0.85, 1.4]} />
                <meshStandardMaterial color="#334155" roughness={0.65} />
              </mesh>
              {/* Front wire entry cavity + internal brass clamp cage */}
              <mesh position={[p.x, 8.2, 19.0]}>
                <boxGeometry args={[10.5, 10.5, 1.8]} />
                <meshStandardMaterial color="#052e16" roughness={0.95} />
              </mesh>
              <mesh position={[p.x, 6.2, 18.2]}>
                <boxGeometry args={[7.8, 4.2, 2.2]} />
                <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.25} />
              </mesh>
              {/* Sturdy tinned rectangular PCB pin dropping directly into EXTRA_3D_PINS.terminal_block */}
              <mesh position={[p.x, -0.4, p.y]} castShadow>
                <boxGeometry args={[2.2, 4.8, 1.4]} />
                <meshStandardMaterial color="#d4d4d8" metalness={0.95} roughness={0.18} />
              </mesh>
            </group>
          ))}
        </group>
      );

    case "transformer":
      return (
        <group position={[0, 0, 0]}>
          {/* Molded black bobbin base flange resting flush on PCB */}
          <mesh position={[0, 2.0, 0]} castShadow receiveShadow>
            <boxGeometry args={[66, 4.0, 44]} />
            <meshStandardMaterial color="#18181b" roughness={0.65} />
          </mesh>
          {/* Laminated silicon steel E-I core */}
          <mesh position={[0, 24.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[52, 44, 34]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.32} />
          </mesh>
          {/* Subtle lamination accent plates */}
          {[-12, -4, 4, 12].map((lz) => (
            <mesh key={lz} position={[0, 24.5, lz]}>
              <boxGeometry args={[52.4, 43.2, 0.5]} />
              <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.38} />
            </mesh>
          ))}
          {/* Glossy enameled copper bobbin winding & yellow tape collar */}
          <mesh position={[0, 24.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[30, 36, 44]} />
            <meshPhysicalMaterial color="#b45309" metalness={0.78} roughness={0.28} clearcoat={0.5} />
          </mesh>
          <mesh position={[0, 24.5, 0]}>
            <boxGeometry args={[26, 36.6, 44.6]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.45} />
          </mesh>
          {/* Brushed steel mounting strap & corner rivets */}
          <mesh position={[0, 47.0, 0]} castShadow>
            <boxGeometry args={[58, 2.6, 22]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.22} />
          </mesh>
          {[-24, 24].map((bx) => (
            <mesh key={bx} position={[bx, 48.2, 0]}>
              <cylinderGeometry args={[2.8, 2.8, 1.8, 16]} />
              <meshStandardMaterial color="#1e293b" roughness={0.7} />
            </mesh>
          ))}
          {/* 5 sturdy tinned bobbin pins entering exact EXTRA_3D_PINS.transformer */}
          {EXTRA_3D_PINS.transformer.map((p, i) => (
            <group key={`xf-pin-${i}`}>
              <mesh position={[p.x < 0 ? p.x + 1.5 : p.x - 1.5, 1.2, p.y]} castShadow>
                <boxGeometry args={[6.0, 1.4, 2.2]} />
                <meshStandardMaterial color="#eab308" metalness={0.94} roughness={0.2} />
              </mesh>
              <mesh position={[p.x, -0.5, p.y]} castShadow>
                <cylinderGeometry args={[1.25, 1.25, 4.6, 12]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
              </mesh>
            </group>
          ))}
          <Text position={[0, 48.6, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={5.8} color="#0f172a" anchorX="center" anchorY="middle">
            {value || "12V-0-12V"}
          </Text>
        </group>
      );

    case "fuse":
      return (
        <group position={[0, 0, 0]}>
          {/* Clear iOS-safe glass cartridge tube */}
          <mesh position={[0, 8.2, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={2}>
            <cylinderGeometry args={[6.4, 6.4, 30, 28]} />
            <meshPhysicalMaterial color="#e2e8f0" opacity={0.28} transparent roughness={0.06} clearcoat={1} depthWrite={false} />
          </mesh>
          {/* End caps & spring-loaded PCB mounting clips descending straight into EXTRA_3D_PINS.fuse */}
          {EXTRA_3D_PINS.fuse.map((p, i) => (
            <group key={`fuse-cap-${i}`}>
              {/* Cartridge nickel end cap */}
              <mesh position={[p.x < 0 ? -18.5 : 18.5, 8.2, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[7.2, 7.2, 8.5, 28]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
              </mesh>
              {/* Spring clip saddle holding the glass fuse */}
              <mesh position={[p.x < 0 ? -20.0 : 20.0, 5.2, 0]} castShadow>
                <boxGeometry args={[6.2, 9.6, 15.2]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.24} />
              </mesh>
              {/* Flat PCB solder tab entering exact pad [±24, 0, 0] */}
              <BentLead
                bodyX={p.x < 0 ? -21.0 : 21.0}
                bodyY={1.6}
                padX={p.x}
                padZ={p.y}
                width={3.2}
                color="#e2e8f0"
              />
            </group>
          ))}
          {/* Internal fuse wire element (splits visibly when blown!) */}
          {isBroken ? (
            <>
              <mesh position={[-7.5, 8.8, 0]} rotation={[0, 0, Math.PI / 2 + 0.16]}>
                <cylinderGeometry args={[0.7, 0.7, 11.5, 10]} />
                <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.6} roughness={0.5} />
              </mesh>
              <mesh position={[7.5, 7.6, 0]} rotation={[0, 0, Math.PI / 2 - 0.16]}>
                <cylinderGeometry args={[0.7, 0.7, 11.5, 10]} />
                <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.6} roughness={0.5} />
              </mesh>
            </>
          ) : (
            <mesh position={[0, 8.2, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.78, 0.78, 28, 12]} />
              <meshStandardMaterial color="#facc15" metalness={0.92} roughness={0.18} />
            </mesh>
          )}
        </group>
      );

    case "led_rgb":
      return <RgbLed3DMesh id={id} isActive={isActive} isBroken={isBroken} isPCB={isPCB} />;

    case "capacitor_var":
      return (
        <group position={[0, 0, 0]}>
          {/* Ceramic sky-blue trimmer body seated flush on board */}
          <mesh position={[0, 5.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[24, 9.8, 20]} />
            <meshPhysicalMaterial color="#0284c7" roughness={0.48} clearcoat={0.28} />
          </mesh>
          {/* Matte ceramic stator side band */}
          <mesh position={[0, 5.2, 0]}>
            <boxGeometry args={[24.4, 3.0, 20.4]} />
            <meshStandardMaterial color="#e0f2fe" roughness={0.72} />
          </mesh>
          {/* Brushed metallic rotary adjustment plate */}
          <mesh position={[0, 10.6, 0]} castShadow>
            <cylinderGeometry args={[8.4, 8.4, 2.2, 32]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
          </mesh>
          {/* Cross screwdriver slot */}
          <mesh position={[0, 11.8, 0]}>
            <boxGeometry args={[10.8, 0.9, 1.9]} />
            <meshStandardMaterial color="#1e293b" roughness={0.75} />
          </mesh>
          <mesh position={[0, 11.8, 0]}>
            <boxGeometry args={[1.9, 0.9, 6.2]} />
            <meshStandardMaterial color="#1e293b" roughness={0.75} />
          </mesh>
          {/* 2 bent flat metal terminals entering exact EXTRA_3D_PINS.capacitor_var (x=±18, z=0) */}
          {EXTRA_3D_PINS.capacitor_var.map((p, i) => (
            <BentLead
              key={`cvar-pin-${i}`}
              bodyX={p.x < 0 ? -12.0 : 12.0}
              bodyY={3.0}
              padX={p.x}
              padZ={p.y}
              width={2.6}
            />
          ))}
        </group>
      );

    case "temp_sensor":
      return (
        <group position={[0, 0, 0]}>
          {/* Classic TO-92 semi-cylindrical D-package raised cleanly above 3 splayed legs */}
          <group position={[0, 10.8, 0]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[8.2, 8.2, 13.0, 24, 1, false, 0, Math.PI]} />
              <meshPhysicalMaterial color="#18181b" roughness={0.56} clearcoat={0.18} />
            </mesh>
            <mesh position={[0, 0, -3.9]} castShadow>
              <boxGeometry args={[16.4, 13.0, 7.8]} />
              <meshPhysicalMaterial color="#18181b" roughness={0.56} clearcoat={0.18} />
            </mesh>
            <Text position={[0, 1.4, -7.95]} rotation={[0, Math.PI, 0]} fontSize={2.8} color="#e2e8f0" anchorX="center" anchorY="middle">
              {value || "DS18B20"}
            </Text>
          </group>
          {/* 3 splayed metallic TO-92 leads entering exact EXTRA_3D_PINS.temp_sensor (x=-8,0,8, z=0) */}
          {EXTRA_3D_PINS.temp_sensor.map((p, i) => (
            <group key={`ts-pin-${i}`}>
              <mesh position={[p.x * 0.65, 3.8, 0]} castShadow>
                <boxGeometry args={[Math.abs(p.x) * 0.72 + 1.1, 1.0, 1.1]} />
                <meshStandardMaterial color="#d4d4d8" metalness={0.95} roughness={0.18} />
              </mesh>
              <mesh position={[p.x, 1.0, p.y]} castShadow>
                <cylinderGeometry args={[0.85, 0.85, 6.2, 12]} />
                <meshStandardMaterial color="#d4d4d8" metalness={0.95} roughness={0.18} />
              </mesh>
            </group>
          ))}
        </group>
      );

    case "current_sensor":
      return (
        <group position={[0, 0, 0]}>
          {/* Blue ACS712 breakout PCB */}
          <mesh position={[0, 3.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[48, 2.8, 28]} />
            <meshPhysicalMaterial color="#1d4ed8" roughness={0.54} clearcoat={0.22} />
          </mesh>
          {/* Central SOIC-8 Hall current sensor IC with metal legs */}
          <mesh position={[2, 6.2, 0]} castShadow>
            <boxGeometry args={[12.5, 3.6, 11.5]} />
            <meshStandardMaterial color="#111827" roughness={0.58} />
          </mesh>
          {[-4.2, -1.4, 1.4, 4.2].map((lz) => (
            <React.Fragment key={`cs-leg-${lz}`}>
              <mesh position={[-5.2, 5.0, lz]}>
                <boxGeometry args={[2.2, 0.9, 1.2]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
              </mesh>
              <mesh position={[9.2, 5.0, lz]}>
                <boxGeometry args={[2.2, 0.9, 1.2]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
              </mesh>
            </React.Fragment>
          ))}
          {/* Green 2-pin high-current screw terminal on left side */}
          <mesh position={[-15.5, 8.8, 0]} castShadow>
            <boxGeometry args={[14, 9.2, 22]} />
            <meshStandardMaterial color="#15803d" roughness={0.58} />
          </mesh>
          {[-6, 6].map((sz) => (
            <mesh key={sz} position={[-15.5, 13.7, sz]}>
              <cylinderGeometry args={[4.2, 4.2, 1.1, 20]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.2} />
            </mesh>
          ))}
          {/* Black 3-pin header housing on right side */}
          <mesh position={[20.5, 5.8, 0]} castShadow>
            <boxGeometry args={[5.5, 3.8, 24]} />
            <meshStandardMaterial color="#18181b" roughness={0.68} />
          </mesh>
          {/* Power indicator micro LED */}
          <mesh position={[12, 5.0, -9]}>
            <boxGeometry args={[2.8, 1.4, 1.8]} />
            <meshStandardMaterial
              color="#ef4444"
              emissive="#ef4444"
              emissiveIntensity={isActive ? 1.8 : 0.15}
            />
          </mesh>
          {/* 5 real PCB pins entering exact EXTRA_3D_PINS.current_sensor */}
          {EXTRA_3D_PINS.current_sensor.map((p, i) => (
            <group key={`cs-pin-${i}`}>
              <mesh position={[p.x < 0 ? -20.0 : 21.8, 2.2, p.y]} castShadow>
                <boxGeometry args={[6.8, 1.1, 2.0]} />
                <meshStandardMaterial color={p.x < 0 ? "#eab308" : "#cbd5e1"} metalness={0.95} roughness={0.18} />
              </mesh>
              <mesh position={[p.x, -0.2, p.y]} castShadow>
                <cylinderGeometry args={[1.05, 1.05, 5.0, 12]} />
                <meshStandardMaterial color={p.x < 0 ? "#eab308" : "#e2e8f0"} metalness={0.95} roughness={0.18} />
              </mesh>
            </group>
          ))}
          <Text position={[2, 8.2, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={3.6} color="#e0f2fe" anchorX="center" anchorY="middle">
            {value || "ACS712"}
          </Text>
        </group>
      );

    case "voltage_reg":
      return (
        <group position={[0, 0, 0]}>
          {/* Classic TO-220 upright epoxy package & aluminum heatsink tab */}
          <group position={[0, 15.2, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[26, 20, 10]} />
              <meshPhysicalMaterial color="#18181b" roughness={0.58} clearcoat={0.18} />
            </mesh>
            {/* Brushed aluminum heatsink back tab */}
            <mesh position={[0, 15.5, -2.5]} castShadow>
              <boxGeometry args={[26, 13.5, 4.0]} />
              <meshStandardMaterial color="#d1d5db" metalness={0.94} roughness={0.19} />
            </mesh>
            {/* Dark mounting screw hole */}
            <mesh position={[0, 16.5, -0.3]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[4.1, 4.1, 1.0, 24]} />
              <meshStandardMaterial color="#0f172a" roughness={0.9} />
            </mesh>
            <Text position={[0, 1.6, 5.25]} fontSize={4.8} color="#f8fafc" anchorX="center" anchorY="middle">
              {value || "LM7805"}
            </Text>
          </group>
          {/* 3 flat TO-220 metallic pins descending straight into EXTRA_3D_PINS.voltage_reg (x=-10,0,10, z=0) */}
          {EXTRA_3D_PINS.voltage_reg.map((p, i) => (
            <group key={`vr-pin-${i}`}>
              <mesh position={[p.x * 0.85, 5.2, 0]} castShadow>
                <boxGeometry args={[Math.abs(p.x) * 0.35 + 2.2, 1.2, 1.8]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.18} />
              </mesh>
              <mesh position={[p.x, 1.8, p.y]} castShadow>
                <boxGeometry args={[2.2, 7.6, 1.6]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
              </mesh>
            </group>
          ))}
        </group>
      );

    case "bridge_rectifier":
      return (
        <group position={[0, 0, 0]}>
          {/* Molded DB107 DIP-4 charcoal package seated cleanly above board */}
          <mesh position={[0, 4.8, 0]} castShadow receiveShadow>
            <boxGeometry args={[26, 7.8, 30]} />
            <meshPhysicalMaterial color="#111827" roughness={0.58} clearcoat={0.18} />
          </mesh>
          {/* Chamfered polarity band marking DC side */}
          <mesh position={[11.6, 8.8, 0]}>
            <boxGeometry args={[2.4, 0.25, 28]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.42} />
          </mesh>
          {/* 4 bent gull-wing metallic leads descending directly into EXTRA_3D_PINS.bridge_rectifier */}
          {EXTRA_3D_PINS.bridge_rectifier.map((p, i) => (
            <BentLead
              key={`br-pin-${i}`}
              bodyX={p.x < 0 ? -12.8 : 12.8}
              bodyY={3.6}
              padX={p.x}
              padZ={p.y}
              width={2.6}
            />
          ))}
          <Text position={[-8.8, 8.92, -10]} rotation={[-Math.PI / 2, 0, 0]} fontSize={4.8} color="#facc15" anchorX="center" anchorY="middle">
            ~
          </Text>
          <Text position={[-8.8, 8.92, 10]} rotation={[-Math.PI / 2, 0, 0]} fontSize={4.8} color="#facc15" anchorX="center" anchorY="middle">
            ~
          </Text>
          <Text position={[8.6, 8.92, -10]} rotation={[-Math.PI / 2, 0, 0]} fontSize={5.0} color="#ef4444" anchorX="center" anchorY="middle">
            +
          </Text>
          <Text position={[8.6, 8.92, 10]} rotation={[-Math.PI / 2, 0, 0]} fontSize={5.0} color="#cbd5e1" anchorX="center" anchorY="middle">
            −
          </Text>
          <Text position={[0, 8.92, 0]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]} fontSize={4.8} color="#38bdf8" anchorX="center" anchorY="middle">
            {value || "DB107"}
          </Text>
        </group>
      );

    case "optocoupler":
      return (
        <group position={[0, 0, 0]}>
          {/* Molded DIP-4 black epoxy body */}
          <mesh position={[0, 4.8, 0]} castShadow receiveShadow>
            <boxGeometry args={[30, 7.6, 26]} />
            <meshPhysicalMaterial color="#18181b" roughness={0.58} clearcoat={0.18} />
          </mesh>
          {/* Pin-1 orientation notch & dot */}
          <mesh position={[-14.6, 8.65, -8.0]}>
            <cylinderGeometry args={[2.0, 2.0, 0.35, 16]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.35} />
          </mesh>
          {/* Subtle optical isolation barrier stripe */}
          <mesh position={[0, 8.68, 0]}>
            <boxGeometry args={[1.0, 0.16, 23.0]} />
            <meshStandardMaterial color="#475569" roughness={0.75} />
          </mesh>
          {/* 4 real gull-wing bent DIP legs descending straight into EXTRA_3D_PINS.optocoupler */}
          {EXTRA_3D_PINS.optocoupler.map((p, i) => (
            <BentLead
              key={`opt-pin-${i}`}
              bodyX={p.x < 0 ? -14.8 : 14.8}
              bodyY={3.6}
              padX={p.x}
              padZ={p.y}
              width={2.6}
            />
          ))}
          <Text position={[0, 8.85, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={5.0} color="#e2e8f0" anchorX="center" anchorY="middle">
            {value || "PC817"}
          </Text>
        </group>
      );

    default:
      return null;
  }
}
