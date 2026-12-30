import React from "react";
import { Text } from "@react-three/drei";

export function renderExtraMesh3D(
  type: string,
  value?: string,
  isActive?: boolean,
  isBroken?: boolean
): React.ReactNode | null {
  switch (type) {
    case "audio_amp":
      return (
        <group position={[0, 5, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[34, 8, 22]} />
            <meshPhysicalMaterial color="#18181b" roughness={0.55} />
          </mesh>
          <mesh position={[-16, 4.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[3, 16]} />
            <meshStandardMaterial color="#475569" />
          </mesh>
          {[-12, -4, 4, 12].map((px) => (
            <React.Fragment key={px}>
              <mesh position={[px, -3, -12.5]}>
                <boxGeometry args={[2.2, 6, 3]} />
                <meshStandardMaterial color="#d4d4d8" metalness={0.95} roughness={0.18} />
              </mesh>
              <mesh position={[px, -3, 12.5]}>
                <boxGeometry args={[2.2, 6, 3]} />
                <meshStandardMaterial color="#d4d4d8" metalness={0.95} roughness={0.18} />
              </mesh>
            </React.Fragment>
          ))}
          <Text position={[0, 4.2, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={5.5} color="#38bdf8" anchorX="center" anchorY="middle">
            {value || "LM386"}
          </Text>
        </group>
      );

    case "microphone":
      return (
        <group position={[0, 9, 0]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[12, 12, 14, 32]} />
            <meshPhysicalMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
          </mesh>
          <mesh position={[0, 7.1, 0]}>
            <cylinderGeometry args={[9.5, 9.5, 0.8, 32]} />
            <meshStandardMaterial color="#0f172a" roughness={0.95} />
          </mesh>
          <mesh position={[-7, -10, 0]}>
            <cylinderGeometry args={[1.1, 1.1, 7, 12]} />
            <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[7, -10, 0]}>
            <cylinderGeometry args={[1.1, 1.1, 7, 12]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      );

    case "photodiode":
      return (
        <group position={[0, 3.5, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[20, 6, 15]} />
            <meshPhysicalMaterial color="#0f172a" roughness={0.25} clearcoat={0.9} />
          </mesh>
          <mesh position={[0, 3.2, 0]}>
            <boxGeometry args={[12, 0.8, 10]} />
            <meshPhysicalMaterial color="#1d4ed8" metalness={0.4} roughness={0.12} clearcoat={1} />
          </mesh>
          {[-14, 14].map((px) => (
            <mesh key={px} position={[px, -1.5, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[1.1, 1.1, 9, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.18} />
            </mesh>
          ))}
        </group>
      );

    case "phototransistor":
      return (
        <group position={[0, 10, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[9, 9.5, 14, 24]} />
            <meshPhysicalMaterial color="#e0f2fe" transmission={0.85} opacity={0.82} transparent roughness={0.08} ior={1.5} />
          </mesh>
          <mesh position={[0, 7, 0]} castShadow>
            <sphereGeometry args={[9, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshPhysicalMaterial color="#e0f2fe" transmission={0.85} opacity={0.82} transparent roughness={0.08} ior={1.5} />
          </mesh>
          <mesh position={[0, -2, 0]}>
            <boxGeometry args={[6, 3, 2]} />
            <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.3} />
          </mesh>
          {[-4, 4].map((px) => (
            <mesh key={px} position={[px, -9, 0]}>
              <cylinderGeometry args={[0.9, 0.9, 8, 10]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.2} />
            </mesh>
          ))}
        </group>
      );

    case "audio_jack":
      return (
        <group position={[0, 7, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[26, 12, 22]} />
            <meshPhysicalMaterial color="#18181b" roughness={0.45} />
          </mesh>
          <mesh position={[-15, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[5.5, 5.5, 6, 24]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[-18.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[3.5, 3.5, 0.4, 24]} />
            <meshStandardMaterial color="#020617" />
          </mesh>
        </group>
      );

    case "dc_jack":
      return (
        <group position={[0, 10, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[30, 18, 20]} />
            <meshPhysicalMaterial color="#0f172a" roughness={0.45} />
          </mesh>
          <mesh position={[-15.2, 1, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[6.8, 6.8, 1.4, 24]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[-15.6, 1, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[5.2, 5.2, 0.6, 24]} />
            <meshStandardMaterial color="#020617" />
          </mesh>
          <mesh position={[-13, 1, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[1.6, 1.6, 6, 16]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
          </mesh>
        </group>
      );

    case "terminal_block":
      return (
        <group position={[0, 11, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[28, 20, 20]} />
            <meshPhysicalMaterial color="#15803d" roughness={0.45} />
          </mesh>
          {[-7, 7].map((px) => (
            <group key={px}>
              <mesh position={[px, 10.2, 0]}>
                <cylinderGeometry args={[5.2, 5.2, 1.5, 24]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.22} />
              </mesh>
              <mesh position={[px, 11.1, 0]} rotation={[0, 0.4, 0]}>
                <boxGeometry args={[7.5, 0.8, 1.4]} />
                <meshStandardMaterial color="#334155" />
              </mesh>
            </group>
          ))}
        </group>
      );

    case "transformer":
      return (
        <group position={[0, 26, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[68, 50, 44]} />
            <meshStandardMaterial color="#475569" metalness={0.78} roughness={0.38} />
          </mesh>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[36, 40, 56]} />
            <meshPhysicalMaterial color="#d97706" metalness={0.7} roughness={0.28} clearcoat={0.4} />
          </mesh>
          <mesh position={[0, 26, 0]}>
            <boxGeometry args={[76, 3, 28]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.3} />
          </mesh>
          <Text position={[0, 28, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={7.5} color="#0f172a" anchorX="center" anchorY="middle">
            {value || "12V-0-12V"}
          </Text>
        </group>
      );

    case "fuse":
      return (
        <group position={[0, 7, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[6.5, 6.5, 28, 24]} />
            <meshPhysicalMaterial color="#f8fafc" transmission={0.88} opacity={0.45} transparent roughness={0.05} />
          </mesh>
          {[-16, 16].map((px) => (
            <mesh key={px} position={[px, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[7.2, 7.2, 8, 24]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.18} />
            </mesh>
          ))}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.7, 0.7, 26, 10]} />
            <meshStandardMaterial color={isBroken ? "#ef4444" : "#facc15"} metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      );

    case "led_rgb":
      return (
        <group position={[0, 12, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[9, 9.8, 16, 28]} />
            <meshPhysicalMaterial
              color={isActive ? "#c084fc" : "#f1f5f9"}
              emissive={isActive ? "#a855f7" : "#000000"}
              emissiveIntensity={isActive ? 2.2 : 0}
              transmission={0.8}
              opacity={0.86}
              transparent
              roughness={0.1}
            />
          </mesh>
          <mesh position={[0, 8, 0]} castShadow>
            <sphereGeometry args={[9, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshPhysicalMaterial
              color={isActive ? "#e879f9" : "#f1f5f9"}
              emissive={isActive ? "#a855f7" : "#000000"}
              emissiveIntensity={isActive ? 2.4 : 0}
              transmission={0.8}
              opacity={0.86}
              transparent
              roughness={0.1}
            />
          </mesh>
          {[-9, -3, 3, 9].map((px, i) => (
            <mesh key={px} position={[px, -11, 0]}>
              <cylinderGeometry args={[0.85, 0.85, 10, 10]} />
              <meshStandardMaterial color={i === 1 ? "#94a3b8" : "#cbd5e1"} metalness={0.95} roughness={0.2} />
            </mesh>
          ))}
          {isActive && !isBroken && <pointLight color="#a855f7" intensity={2.4} distance={45} />}
        </group>
      );

    case "capacitor_var":
      return (
        <group position={[0, 8, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[22, 10, 20]} />
            <meshPhysicalMaterial color="#0284c7" roughness={0.35} />
          </mesh>
          <mesh position={[0, 6.2, 0]} castShadow>
            <cylinderGeometry args={[8.5, 8.5, 3, 28]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.22} />
          </mesh>
          <mesh position={[0, 7.8, 0]}>
            <boxGeometry args={[10, 1.2, 2]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        </group>
      );

    case "temp_sensor":
      return (
        <group position={[0, 10, 0]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[8, 8, 12, 18, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#18181b" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0, -4]} castShadow>
            <boxGeometry args={[16, 12, 8]} />
            <meshStandardMaterial color="#18181b" roughness={0.5} />
          </mesh>
          {[-5, 0, 5].map((px) => (
            <mesh key={px} position={[px, -9, 0]}>
              <cylinderGeometry args={[0.85, 0.85, 8, 10]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.2} />
            </mesh>
          ))}
        </group>
      );

    case "current_sensor":
      return (
        <group position={[0, 5, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[52, 4, 24]} />
            <meshStandardMaterial color="#1d4ed8" roughness={0.45} />
          </mesh>
          <mesh position={[0, 4.5, 0]} castShadow>
            <boxGeometry args={[14, 5, 14]} />
            <meshStandardMaterial color="#111827" roughness={0.5} />
          </mesh>
          <mesh position={[-18, 7, 0]} castShadow>
            <boxGeometry args={[14, 10, 12]} />
            <meshStandardMaterial color="#15803d" roughness={0.45} />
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
            <meshStandardMaterial color="#18181b" roughness={0.5} />
          </mesh>
          <mesh position={[0, 16, -2.5]} castShadow>
            <boxGeometry args={[26, 14, 4]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0, 17, -0.4]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[4, 4, 1, 20]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          {[-8, 0, 8].map((px) => (
            <mesh key={px} position={[px, -13, 0]}>
              <boxGeometry args={[2.2, 10, 1.8]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.2} />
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
            <boxGeometry args={[28, 8, 22]} />
            <meshStandardMaterial color="#111827" roughness={0.5} />
          </mesh>
          <Text position={[0, 4.2, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={5.5} color="#38bdf8" anchorX="center" anchorY="middle">
            {value || "DB107"}
          </Text>
        </group>
      );

    case "optocoupler":
      return (
        <group position={[0, 5, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[26, 8, 18]} />
            <meshStandardMaterial color="#18181b" roughness={0.45} />
          </mesh>
          <Text position={[0, 4.2, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={5.2} color="#e2e8f0" anchorX="center" anchorY="middle">
            {value || "PC817"}
          </Text>
        </group>
      );

    default:
      return null;
  }
}
