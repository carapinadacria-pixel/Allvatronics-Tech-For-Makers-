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
          {/* Clear optical epoxy dome */}
          <mesh castShadow>
            <cylinderGeometry args={[9, 9.6, 14, 32]} />
            <meshPhysicalMaterial color="#dbeafe" transmission={0.86} opacity={0.8} transparent roughness={0.06} ior={1.5} clearcoat={1} />
          </mesh>
          <mesh position={[0, 7, 0]} castShadow>
            <sphereGeometry args={[9, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshPhysicalMaterial color="#dbeafe" transmission={0.86} opacity={0.8} transparent roughness={0.06} ior={1.5} clearcoat={1} />
          </mesh>
          {/* Base flange */}
          <mesh position={[0, -6.5, 0]}>
            <cylinderGeometry args={[10.5, 10.5, 2, 32]} />
            <meshPhysicalMaterial color="#e0f2fe" transmission={0.78} opacity={0.75} transparent roughness={0.12} />
          </mesh>
          {/* Internal silicon die & reflector cup */}
          <mesh position={[0, -1.8, 0]}>
            <boxGeometry args={[6.2, 3.2, 2.2]} />
            <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.28} />
          </mesh>
          {[-4, 4].map((px) => (
            <mesh key={px} position={[px, -10, 0]} castShadow>
              <cylinderGeometry args={[0.9, 0.9, 9, 10]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.18} />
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
          {/* Glass cartridge tube */}
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[6.6, 6.6, 28, 28]} />
            <meshPhysicalMaterial color="#f8fafc" transmission={0.9} opacity={0.42} transparent roughness={0.04} ior={1.5} clearcoat={1} />
          </mesh>
          {/* Nickel end caps */}
          {[-16, 16].map((px) => (
            <mesh key={px} position={[px, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[7.4, 7.4, 8.2, 28]} />
              <meshStandardMaterial color="#d1d5db" metalness={0.95} roughness={0.16} />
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

    case "led_rgb": {
      const active = Boolean(isActive && !isBroken);
      return (
        <group position={[0, 12.5, 0]}>
          {/* Clear 5mm glass cylindrical body */}
          <mesh castShadow>
            <cylinderGeometry args={[9.2, 9.8, 16.5, 36]} />
            <meshPhysicalMaterial
              color={active ? "#f3e8ff" : "#f8fafc"}
              emissive={active ? "#a855f7" : "#000000"}
              emissiveIntensity={active ? 1.5 : 0}
              transmission={0.86}
              opacity={active ? 0.85 : 0.76}
              transparent
              roughness={0.05}
              ior={1.52}
              clearcoat={1}
            />
          </mesh>
          {/* Smooth rounded dome top */}
          <mesh position={[0, 8.2, 0]} castShadow>
            <sphereGeometry args={[9.2, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshPhysicalMaterial
              color={active ? "#fae8ff" : "#f8fafc"}
              emissive={active ? "#c084fc" : "#000000"}
              emissiveIntensity={active ? 1.7 : 0}
              transmission={0.86}
              opacity={active ? 0.85 : 0.76}
              transparent
              roughness={0.05}
              ior={1.52}
              clearcoat={1}
            />
          </mesh>
          {/* Base flange rim */}
          <mesh position={[0, -7.8, 0]}>
            <cylinderGeometry args={[11.2, 11.2, 2.2, 36]} />
            <meshPhysicalMaterial
              color={active ? "#e879f9" : "#e2e8f0"}
              transmission={0.78}
              opacity={0.72}
              transparent
              roughness={0.1}
            />
          </mesh>
          {/* Internal silver reflector cup */}
          <mesh position={[0, -3.2, 0]}>
            <cylinderGeometry args={[6.2, 3.8, 4.2, 20]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.22} />
          </mesh>
          {/* Individual R, G, B semiconductor dies */}
          <mesh position={[-3.4, 0.2, 1.5]}>
            <sphereGeometry args={[2.1, 16, 16]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={active ? 4.2 : 0.35} />
          </mesh>
          <mesh position={[0, 2.2, -1.6]}>
            <sphereGeometry args={[2.1, 16, 16]} />
            <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={active ? 4.2 : 0.35} />
          </mesh>
          <mesh position={[3.4, 0.2, 1.5]}>
            <sphereGeometry args={[2.1, 16, 16]} />
            <meshStandardMaterial color="#3b82f6" emissive="#3b82f6" emissiveIntensity={active ? 4.2 : 0.35} />
          </mesh>
          {/* 4 stepped metal leads (common cathode longest) */}
          {[-9, -3, 3, 9].map((px, i) => (
            <mesh key={px} position={[px, i === 1 ? -12.6 : -11.4, 0]} castShadow>
              <cylinderGeometry args={[0.82, 0.82, i === 1 ? 13 : 10.5, 12]} />
              <meshStandardMaterial
                color={i === 1 ? "#f1f5f9" : i === 0 ? "#fca5a5" : i === 2 ? "#86efac" : "#93c5fd"}
                metalness={0.95}
                roughness={0.18}
              />
            </mesh>
          ))}
          {active && <pointLight color="#c084fc" intensity={2.8} distance={50} />}
        </group>
      );
    }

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
