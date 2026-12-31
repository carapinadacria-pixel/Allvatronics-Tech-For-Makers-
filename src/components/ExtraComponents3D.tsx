import React, { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";

function RgbLed3DMesh({ id, isActive, isBroken }: { id?: string; isActive?: boolean; isBroken?: boolean }) {
  const bodyMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const domeMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const dieRRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const dieGRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const dieBRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const lightRef = useRef<THREE.PointLight | null>(null);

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
      bodyMatRef.current.color.copy(anyOn ? mixColor.clone().lerp(new THREE.Color("#ffffff"), 0.35) : new THREE.Color("#e2e8f0"));
      bodyMatRef.current.emissive.copy(emitColor);
      bodyMatRef.current.emissiveIntensity = anyOn ? 0.85 : 0;
      bodyMatRef.current.opacity = anyOn ? 0.44 : 0.32;
    }
    if (domeMatRef.current) {
      domeMatRef.current.color.copy(anyOn ? mixColor.clone().lerp(new THREE.Color("#ffffff"), 0.3) : new THREE.Color("#f1f5f9"));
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

  return (
    <group position={[0, 14.5, 0]}>
      {/* Internal metal posts cleanly INSIDE the glass dome */}
      {/* R anode post */}
      <mesh position={[-5.2, -3.2, 0.8]}>
        <boxGeometry args={[0.8, 10.5, 0.6]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.22} />
      </mesh>
      {/* Common Cathode (K/−) wider reflector anvil post inside dome */}
      <mesh position={[-1.7, -2.5, -0.5]}>
        <boxGeometry args={[1.6, 12.2, 0.7]} />
        <meshStandardMaterial color="#f8fafc" metalness={0.92} roughness={0.2} />
      </mesh>
      {/* Curved silver reflector cup cradling the R,G,B dies inside the glass */}
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[5.4, 2.8, 3.2, 20]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.24} />
      </mesh>
      {/* G anode post */}
      <mesh position={[1.7, -3.2, 0.8]}>
        <boxGeometry args={[0.8, 10.5, 0.6]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.22} />
      </mesh>
      {/* B anode post */}
      <mesh position={[5.2, -3.2, 0.8]}>
        <boxGeometry args={[0.8, 10.5, 0.6]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.22} />
      </mesh>

      {/* Gold bond wires inside dome */}
      <mesh position={[-3.6, 4.2, 0.8]} rotation={[0, 0, -0.45]}>
        <cylinderGeometry args={[0.14, 0.14, 3.8, 6]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.95} roughness={0.2} />
      </mesh>
      <mesh position={[0, 4.9, -0.2]} rotation={[0.4, 0, 0]}>
        <cylinderGeometry args={[0.14, 0.14, 3.2, 6]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.95} roughness={0.2} />
      </mesh>
      <mesh position={[3.6, 4.2, 0.8]} rotation={[0, 0, 0.45]}>
        <cylinderGeometry args={[0.14, 0.14, 3.8, 6]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.95} roughness={0.2} />
      </mesh>

      {/* Individual R, G, B semiconductor dies seated in reflector cup inside dome */}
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

      {/* Base flange rim with flat side indicating Cathode (K/−) */}
      <mesh position={[0, -8.2, 0]}>
        <cylinderGeometry args={[11.2, 11.2, 2.0, 32]} />
        <meshPhysicalMaterial color="#cbd5e1" transparent opacity={0.55} roughness={0.18} clearcoat={0.8} depthWrite={false} />
      </mesh>
      {/* Flat notch marker bar marking Cathode side */}
      <mesh position={[-3.0, -8.1, 10.6]}>
        <boxGeometry args={[5.5, 2.3, 1.2]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.35} />
      </mesh>

      {/* Translucent iOS-safe glass cylindrical body (depthWrite=false so internal posts show clearly inside) */}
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

      {/* 4 external metallic leads below flange (pin 1 = R, pin 2 = Common Cathode K/− LONGEST, pin 3 = G, pin 4 = B) */}
      {[-9, -3, 3, 9].map((px, i) => (
        <mesh key={px} position={[px, i === 1 ? -12.6 : -11.4, 0]} castShadow>
          <cylinderGeometry args={[0.72, 0.72, i === 1 ? 10.2 : 7.8, 12]} />
          <meshStandardMaterial
            color={i === 1 ? "#f8fafc" : i === 0 ? "#fca5a5" : i === 2 ? "#86efac" : "#93c5fd"}
            metalness={0.9}
            roughness={0.22}
          />
        </mesh>
      ))}
      <Text position={[-3, -8.0, 12.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.4} color="#f8fafc" anchorX="center" anchorY="middle">
        K−
      </Text>
      <pointLight ref={lightRef} color="#ffffff" intensity={0} distance={48} />
    </group>
  );
}

export function renderExtraMesh3D(
  type: string,
  value?: string,
  isActive?: boolean,
  isBroken?: boolean,
  id?: string
): React.ReactNode | null {
  switch (type) {
    case "audio_amp":
      return (
        <group position={[0, 5.5, 0]}>
          {/* Molded DIP-8 epoxy body */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[34, 8.2, 22]} />
            <meshPhysicalMaterial color="#18181b" roughness={0.52} clearcoat={0.25} />
          </mesh>
          {/* Pin-1 dimple & notch */}
          <mesh position={[-17.05, 0.8, 0]} rotation={[0, Math.PI / 2, 0]}>
            <cylinderGeometry args={[3, 3, 0.6, 18]} />
            <meshStandardMaterial color="#09090b" roughness={0.9} />
          </mesh>
          <mesh position={[-12, 4.18, -6]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.6, 16]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.4} />
          </mesh>
          {/* Bent gull-wing DIP legs */}
          {[-12, -4, 4, 12].map((px) => (
            <React.Fragment key={px}>
              <mesh position={[px, -3.2, -12.6]} castShadow>
                <boxGeometry args={[2.2, 7.2, 2.4]} />
                <meshStandardMaterial color="#d4d4d8" metalness={0.95} roughness={0.18} />
              </mesh>
              <mesh position={[px, -3.2, 12.6]} castShadow>
                <boxGeometry args={[2.2, 7.2, 2.4]} />
                <meshStandardMaterial color="#d4d4d8" metalness={0.95} roughness={0.18} />
              </mesh>
            </React.Fragment>
          ))}
          <Text position={[0, 4.25, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={5.2} color="#38bdf8" anchorX="center" anchorY="middle">
            {value || "LM386"}
          </Text>
        </group>
      );

    case "microphone":
      return (
        <group position={[0, 9.5, 0]}>
          {/* Brushed aluminum electret capsule */}
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[12.5, 12.5, 14.5, 36]} />
            <meshPhysicalMaterial color="#d1d5db" metalness={0.92} roughness={0.2} clearcoat={0.5} />
          </mesh>
          {/* Recessed bevel ring */}
          <mesh position={[0, 7.25, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[9.6, 12.3, 36]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
          </mesh>
          {/* Dark acoustic felt grille */}
          <mesh position={[0, 7.35, 0]}>
            <cylinderGeometry args={[9.6, 9.6, 0.7, 36]} />
            <meshStandardMaterial color="#0f172a" roughness={0.95} />
          </mesh>
          {/* Gold-plated positive & nickel negative pins */}
          <mesh position={[-7, -10.5, 0]} castShadow>
            <cylinderGeometry args={[1.1, 1.1, 7.5, 12]} />
            <meshStandardMaterial color="#eab308" metalness={0.95} roughness={0.18} />
          </mesh>
          <mesh position={[7, -10.5, 0]} castShadow>
            <cylinderGeometry args={[1.1, 1.1, 7.5, 12]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.18} />
          </mesh>
        </group>
      );

    case "photodiode":
      return (
        <group position={[0, 3.8, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[20, 6.2, 15]} />
            <meshPhysicalMaterial color="#0b1120" roughness={0.2} clearcoat={1} />
          </mesh>
          {/* Glossy blue silicon window */}
          <mesh position={[0, 3.2, 0]}>
            <boxGeometry args={[13.2, 0.9, 10.6]} />
            <meshPhysicalMaterial color="#1d4ed8" metalness={0.45} roughness={0.08} clearcoat={1} />
          </mesh>
          {/* Silver bus frame */}
          <mesh position={[-5.2, 3.7, 0]}>
            <boxGeometry args={[1.1, 0.25, 9.6]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
          </mesh>
          {[-14, 14].map((px) => (
            <mesh key={px} position={[px, -1.6, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[1.1, 1.1, 9.5, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.18} />
            </mesh>
          ))}
        </group>
      );

    case "phototransistor":
      return (
        <group position={[0, 10.5, 0]}>
          {/* Internal silicon die & reflector cup inside dome */}
          <mesh position={[0, -1.8, 0]}>
            <boxGeometry args={[6.2, 3.2, 2.2]} />
            <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.28} />
          </mesh>
          <mesh position={[-2.2, -3.5, 0]}>
            <cylinderGeometry args={[0.6, 0.6, 6.2, 10]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.22} />
          </mesh>
          <mesh position={[2.2, -3.5, 0]}>
            <cylinderGeometry args={[0.6, 0.6, 6.2, 10]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.22} />
          </mesh>
          {/* Clear iOS-safe optical epoxy dome */}
          <mesh renderOrder={2}>
            <cylinderGeometry args={[9, 9.6, 14, 28]} />
            <meshPhysicalMaterial color="#bfdbfe" opacity={0.34} transparent roughness={0.07} clearcoat={1} depthWrite={false} />
          </mesh>
          <mesh position={[0, 7, 0]} renderOrder={2}>
            <sphereGeometry args={[9, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshPhysicalMaterial color="#dbeafe" opacity={0.34} transparent roughness={0.07} clearcoat={1} depthWrite={false} />
          </mesh>
          {/* Base flange */}
          <mesh position={[0, -6.5, 0]}>
            <cylinderGeometry args={[10.5, 10.5, 2, 28]} />
            <meshPhysicalMaterial color="#93c5fd" opacity={0.45} transparent roughness={0.14} depthWrite={false} />
          </mesh>
          {[-4, 4].map((px) => (
            <mesh key={px} position={[px, -9.8, 0]} castShadow>
              <cylinderGeometry args={[0.85, 0.85, 6.5, 10]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
            </mesh>
          ))}
        </group>
      );

    case "audio_jack":
      return (
        <group position={[0, 7, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[26, 12.2, 22]} />
            <meshPhysicalMaterial color="#18181b" roughness={0.42} clearcoat={0.2} />
          </mesh>
          {/* Chrome threaded bushing */}
          <mesh position={[-15.2, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[5.7, 5.7, 6.4, 28]} />
            <meshStandardMaterial color="#d1d5db" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[-18.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[3.5, 3.5, 0.5, 28]} />
            <meshStandardMaterial color="#020617" />
          </mesh>
          {/* Gold TRS solder lugs */}
          {[-8, 0, 8].map((pz) => (
            <mesh key={pz} position={[4, -7.2, pz]}>
              <boxGeometry args={[2.2, 3.2, 1.2]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.92} roughness={0.22} />
            </mesh>
          ))}
        </group>
      );

    case "dc_jack":
      return (
        <group position={[0, 10, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[30, 18, 20]} />
            <meshPhysicalMaterial color="#0f172a" roughness={0.42} clearcoat={0.22} />
          </mesh>
          <mesh position={[-15.2, 1, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[7, 7, 1.6, 28]} />
            <meshStandardMaterial color="#1e293b" roughness={0.4} />
          </mesh>
          <mesh position={[-15.8, 1, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[5.2, 5.2, 0.7, 28]} />
            <meshStandardMaterial color="#020617" />
          </mesh>
          {/* Chrome center positive pin */}
          <mesh position={[-13, 1, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[1.65, 1.65, 6.2, 18]} />
            <meshStandardMaterial color="#f1f5f9" metalness={0.96} roughness={0.14} />
          </mesh>
        </group>
      );

    case "terminal_block":
      return (
        <group position={[0, 11, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[28, 20, 20]} />
            <meshPhysicalMaterial color="#15803d" roughness={0.42} clearcoat={0.25} />
          </mesh>
          {[-7, 7].map((px) => (
            <group key={px}>
              <mesh position={[px, 10.3, 0]}>
                <cylinderGeometry args={[5.4, 5.4, 1.8, 28]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.2} />
              </mesh>
              <mesh position={[px, 11.2, 0]} rotation={[0, 0.35, 0]}>
                <boxGeometry args={[7.8, 0.9, 1.4]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
              {/* Front wire entry cavity */}
              <mesh position={[px, -2, 9.8]}>
                <boxGeometry args={[9, 9, 1.5]} />
                <meshStandardMaterial color="#052e16" />
              </mesh>
            </group>
          ))}
        </group>
      );

    case "transformer":
      return (
        <group position={[0, 26, 0]}>
          {/* Laminated E-I silicon steel core */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[68, 50, 44]} />
            <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.34} />
          </mesh>
          {/* Enameled copper bobbin winding */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[36, 40, 56]} />
            <meshPhysicalMaterial color="#d97706" metalness={0.78} roughness={0.26} clearcoat={0.55} />
          </mesh>
          {/* Steel mounting strap */}
          <mesh position={[0, 26, 0]}>
            <boxGeometry args={[78, 3, 28]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.26} />
          </mesh>
          {[-35, 35].map((bx) => (
            <mesh key={bx} position={[bx, 25.5, 0]}>
              <cylinderGeometry args={[3.2, 3.2, 3.4, 16]} />
              <meshStandardMaterial color="#1e293b" roughness={0.7} />
            </mesh>
          ))}
          <Text position={[0, 28, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={7.2} color="#0f172a" anchorX="center" anchorY="middle">
            {value || "12V-0-12V"}
          </Text>
        </group>
      );

    case "fuse":
      return (
        <group position={[0, 7, 0]}>
          {/* Glass cartridge tube (iOS-safe transparency) */}
          <mesh rotation={[0, 0, Math.PI / 2]} renderOrder={2}>
            <cylinderGeometry args={[6.6, 6.6, 28, 28]} />
            <meshPhysicalMaterial color="#e2e8f0" opacity={0.28} transparent roughness={0.06} clearcoat={1} depthWrite={false} />
          </mesh>
          {/* Nickel end caps */}
          {[-16, 16].map((px) => (
            <mesh key={px} position={[px, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[7.4, 7.4, 8.2, 28]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.24} />
            </mesh>
          ))}
          {/* Internal fuse wire element */}
          {isBroken ? (
            <>
              <mesh position={[-7, 0.6, 0]} rotation={[0, 0, Math.PI / 2 + 0.14]}>
                <cylinderGeometry args={[0.7, 0.7, 11, 10]} />
                <meshStandardMaterial color="#ef4444" roughness={0.5} />
              </mesh>
              <mesh position={[7, -0.6, 0]} rotation={[0, 0, Math.PI / 2 - 0.14]}>
                <cylinderGeometry args={[0.7, 0.7, 11, 10]} />
                <meshStandardMaterial color="#ef4444" roughness={0.5} />
              </mesh>
            </>
          ) : (
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.75, 0.75, 26, 12]} />
              <meshStandardMaterial color="#facc15" metalness={0.9} roughness={0.18} />
            </mesh>
          )}
        </group>
      );

    case "led_rgb":
      return <RgbLed3DMesh id={id} isActive={isActive} isBroken={isBroken} />;

    case "capacitor_var":
      return (
        <group position={[0, 8, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[22, 10, 20]} />
            <meshPhysicalMaterial color="#0284c7" roughness={0.32} clearcoat={0.4} />
          </mesh>
          <mesh position={[0, 6.2, 0]} castShadow>
            <cylinderGeometry args={[8.5, 8.5, 3, 32]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0, 7.8, 0]}>
            <boxGeometry args={[10.5, 1.2, 2]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        </group>
      );

    case "temp_sensor":
      return (
        <group position={[0, 10, 0]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[8, 8, 12.5, 24, 1, false, 0, Math.PI]} />
            <meshPhysicalMaterial color="#18181b" roughness={0.45} clearcoat={0.2} />
          </mesh>
          <mesh position={[0, 0, -4]} castShadow>
            <boxGeometry args={[16, 12.5, 8]} />
            <meshPhysicalMaterial color="#18181b" roughness={0.45} clearcoat={0.2} />
          </mesh>
          <Text position={[0, 1.5, -8.1]} rotation={[0, Math.PI, 0]} fontSize={2.8} color="#cbd5e1" anchorX="center" anchorY="middle">
            {value || "DS18B20"}
          </Text>
          {[-5, 0, 5].map((px) => (
            <mesh key={px} position={[px, -9.5, 0]} castShadow>
              <cylinderGeometry args={[0.85, 0.85, 8.5, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.18} />
            </mesh>
          ))}
        </group>
      );

    case "current_sensor":
      return (
        <group position={[0, 5, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[52, 4, 24]} />
            <meshPhysicalMaterial color="#1d4ed8" roughness={0.42} clearcoat={0.3} />
          </mesh>
          <mesh position={[0, 4.5, 0]} castShadow>
            <boxGeometry args={[14, 5, 14]} />
            <meshStandardMaterial color="#111827" roughness={0.48} />
          </mesh>
          <mesh position={[-18, 7, 0]} castShadow>
            <boxGeometry args={[14, 10, 12]} />
            <meshStandardMaterial color="#15803d" roughness={0.42} />
          </mesh>
          <Text position={[0, 7.2, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={4.2} color="#e2e8f0" anchorX="center" anchorY="middle">
            {value || "ACS712"}
          </Text>
        </group>
      );

    case "voltage_reg":
      return (
        <group position={[0, 14, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[26, 20, 10]} />
            <meshPhysicalMaterial color="#18181b" roughness={0.46} clearcoat={0.22} />
          </mesh>
          <mesh position={[0, 16, -2.5]} castShadow>
            <boxGeometry args={[26, 14, 4]} />
            <meshStandardMaterial color="#d1d5db" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0, 17, -0.4]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[4, 4, 1.2, 24]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          {[-8, 0, 8].map((px) => (
            <mesh key={px} position={[px, -13, 0]} castShadow>
              <boxGeometry args={[2.2, 10, 1.8]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.18} />
            </mesh>
          ))}
          <Text position={[0, 2, 5.2]} fontSize={4.8} color="#e2e8f0" anchorX="center" anchorY="middle">
            {value || "LM7805"}
          </Text>
        </group>
      );

    case "bridge_rectifier":
      return (
        <group position={[0, 5, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[28, 8.5, 22]} />
            <meshPhysicalMaterial color="#111827" roughness={0.46} clearcoat={0.25} />
          </mesh>
          {[-9, 9].map((px) => (
            <React.Fragment key={px}>
              <mesh position={[px, -3.5, -12.2]}>
                <boxGeometry args={[2.4, 5.5, 2.2]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.18} />
              </mesh>
              <mesh position={[px, -3.5, 12.2]}>
                <boxGeometry args={[2.4, 5.5, 2.2]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.18} />
              </mesh>
            </React.Fragment>
          ))}
          <Text position={[0, 4.4, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={5.5} color="#38bdf8" anchorX="center" anchorY="middle">
            {value || "DB107"}
          </Text>
        </group>
      );

    case "optocoupler":
      return (
        <group position={[0, 5, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[26, 8.2, 18]} />
            <meshPhysicalMaterial color="#18181b" roughness={0.45} clearcoat={0.2} />
          </mesh>
          <mesh position={[-9, 4.2, -5]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.4, 16]} />
            <meshStandardMaterial color="#94a3b8" />
          </mesh>
          <Text position={[0, 4.25, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={5.2} color="#e2e8f0" anchorX="center" anchorY="middle">
            {value || "PC817"}
          </Text>
        </group>
      );

    default:
      return null;
  }
}
