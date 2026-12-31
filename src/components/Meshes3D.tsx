import React from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import { Text } from "./CanvasText3D";
import { getResistorColors } from "./Symbols";
import { useEditor } from "../store";
import { mcuLabels } from "../lib/mcu_pins";
import { renderOledBufferToCanvas, OLED_WIDTH, OLED_HEIGHT } from "../lib/oledCanvas";
import { renderExtraMesh3D } from "./ExtraComponents3D";

function useOledCanvasTexture(isActive: boolean, isBroken: boolean) {
  const textureRef = React.useRef<THREE.CanvasTexture | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  const texture = React.useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = OLED_WIDTH * 2;
    canvas.height = OLED_HEIGHT * 2;
    canvasRef.current = canvas;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    textureRef.current = tex;
    return tex;
  }, []);

  React.useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  React.useEffect(() => {
    let lastVer = -1;
    let lastPowered = !isBroken && isActive;
    const redraw = () => {
      const canvas = canvasRef.current;
      const tex = textureRef.current;
      if (!canvas || !tex) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      renderOledBufferToCanvas(
        ctx,
        (window as any)._oledDisplayBuffer,
        Boolean((window as any)._oledInverted),
        !isBroken && isActive,
        "OLED I2C"
      );
      tex.needsUpdate = true;
    };

    redraw();
    const timer = window.setInterval(() => {
      const ver = (window as any)._oledBufferVersion || 0;
      const powered = !isBroken && isActive;
      if (ver !== lastVer || powered !== lastPowered) {
        lastVer = ver;
        lastPowered = powered;
        redraw();
      }
    }, 80);

    return () => {
      window.clearInterval(timer);
    };
  }, [isActive, isBroken]);

  return texture;
}

function OscilloscopeScreen3D({ id, isActive, customProps }: { id?: string, isActive: boolean, customProps?: any }) {
  const [data, setData] = React.useState<{time: number, value: number}[]>([]);
  const [wfMeta, setWfMeta] = React.useState<any>(null);
  React.useEffect(() => {
    if (!isActive || !id) return;
    const interval = setInterval(() => {
      const readings = (window as any)._circuitReadings || {};
      const rawVoltages = (window as any)._circuitVoltagesRaw || {};
      const wfMap = (window as any)._circuitWaveforms || {};
      const readingStr = String(readings[id] || "0V");
      let val = typeof rawVoltages[id] === "number" && Number.isFinite(rawVoltages[id])
        ? rawVoltages[id]
        : (() => {
            const parsed = parseFloat(readingStr.replace(/[^\d.-]/g, ""));
            if (!Number.isFinite(parsed)) return 0;
            if (readingStr.includes("mV")) return parsed / 1000;
            if (readingStr.includes("uV") || readingStr.includes("µV")) return parsed / 1e6;
            if (readingStr.includes("kV")) return parsed * 1000;
            return parsed;
          })();
      setWfMeta(wfMap[id] || null);
      const now = Date.now();
      setData(prev => {
        const filtered = prev.filter((p) => now - p.time < 3000);
        return [...filtered, { time: now, value: val }];
      });
    }, 50);
    return () => clearInterval(interval);
  }, [isActive, id]);

  if (!isActive || !id || (data.length < 2 && !wfMeta)) return null;

  const w = 400;
  const h = 260;
  const now = Date.now();
  const scale = customProps?.scale || (wfMeta?.type === "ac" ? Math.max(10, Math.ceil((Math.abs(wfMeta.amplitude) + Math.abs(wfMeta.offsetV || 0)) * 1.25)) : 20);
  const mapY = (v: number) => h / 2 - (v / scale) * (h / 2);
  const mapX = (t: number) => w - ((now - t) / 3000) * w;

  let dPath = "";
  let vpp = 0;
  let amp = 0;
  let max = 0;
  let min = 0;
  if (wfMeta?.type === "ac" && wfMeta.amplitude > 0.05) {
    const cycles = 3.5;
    const phaseShift = (now / 1000) * 2.2;
    const samples = 120;
    const offsetV = wfMeta.offsetV || 0;
    for (let i = 0; i <= samples; i++) {
      const xPx = (i / samples) * w;
      const theta = (i / samples) * cycles * Math.PI * 2 + phaseShift + ((wfMeta.phaseDeg || 0) * Math.PI) / 180;
      const val = offsetV + wfMeta.amplitude * Math.sin(theta);
      dPath += `${i === 0 ? "M" : "L"} ${xPx.toFixed(1)} ${mapY(val).toFixed(1)} `;
    }
    amp = wfMeta.amplitude;
    vpp = amp * 2;
    max = offsetV + amp;
    min = offsetV - amp;
  } else {
    dPath = data.map((p, i) => `${i === 0 ? "M" : "L"} ${mapX(p.time)} ${mapY(p.value)}`).join(" ");
    const values = data.map(p => p.value);
    max = values.length > 0 ? Math.max(...values) : 0;
    min = values.length > 0 ? Math.min(...values) : 0;
    vpp = max - min;
    amp = vpp / 2;
  }

  return (
    <Html transform distanceFactor={1.5} position={[-15, 0, -32.2]} rotation={[0, Math.PI, 0]} scale={0.1}>
       <div style={{ 
         width: 400, 
         height: 260, 
         background: 'rgba(10, 10, 15, 0.9)', 
         border: '2px solid #22c55e',
         position: 'relative', 
         overflow: 'hidden', 
         borderRadius: '4px',
         fontFamily: 'monospace',
         boxShadow: '0 0 10px rgba(34, 197, 94, 0.5)'
       }}>
          {/* Subtle grid pattern background */}
          <div style={{
            position: 'absolute',
            top: 0, left: 0, right: 0, bottom: 0,
            backgroundImage: 'linear-gradient(rgba(34, 197, 94, 0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(34, 197, 94, 0.15) 1px, transparent 1px)',
            backgroundSize: '25px 25px',
            pointerEvents: 'none'
          }} />

          {/* Core Waveform Path */}
          <svg width="400" height="260" style={{ position: 'absolute', top: 0, left: 0, overflow: 'visible' }}>
             {/* Main voltage center reference line */}
             <line x1="0" y1="130" x2="400" y2="130" stroke="rgba(34, 197, 94, 0.3)" strokeDasharray="5,5" strokeWidth="1" />
             <path d={dPath} fill="none" stroke="#22c55e" strokeWidth="4" style={{ filter: 'drop-shadow(0px 0px 4px #22c55e)' }} />
          </svg>

          {/* High-visibility Digital Display Text (Oscilloscope Readings / Wave Amplitudes) */}
          <div style={{
            position: 'absolute',
            top: 10,
            left: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            color: '#22c55e',
            fontSize: '12px',
            fontWeight: 'bold',
            textShadow: '0 0 2px #22c55e',
            background: 'rgba(0, 0, 0, 0.65)',
            padding: '4px 8px',
            borderRadius: '3px',
            border: '1px solid rgba(34,197,94,0.3)'
          }}>
            <div>CH1 (A0)</div>
            <div style={{ color: '#ffffff' }}>Scale: {scale}V/div</div>
          </div>

          <div style={{
            position: 'absolute',
            top: 10,
            right: 10,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 2,
            color: '#22c55e',
            fontSize: '12px',
            fontWeight: 'bold',
            textShadow: '0 0 2px #22c55e',
            background: 'rgba(0, 0, 0, 0.65)',
            padding: '4px 8px',
            borderRadius: '3px',
            border: '1px solid rgba(34,197,94,0.3)'
          }}>
            <div style={{ color: '#fff' }}>AMP: {amp.toFixed(2)}V</div>
            <div>VPP: {vpp.toFixed(2)}V</div>
          </div>

          <div style={{
            position: 'absolute',
            bottom: 10,
            right: 10,
            display: 'flex',
            gap: 10,
            color: '#22c55e',
            fontSize: '11px',
            fontWeight: 'bold',
            textShadow: '0 0 2px #22c55e',
            background: 'rgba(0, 0, 0, 0.65)',
            padding: '4px 8px',
            borderRadius: '3px',
            border: '1px solid rgba(34,197,94,0.3)'
          }}>
            <div>MAX: {max.toFixed(2)}V</div>
            <div>MIN: {min.toFixed(2)}V</div>
          </div>

          {/* Scanning / Trigger indicator */}
          <div style={{
            position: 'absolute',
            bottom: 10,
            left: 10,
            color: '#22c55e',
            fontSize: '11px',
            textShadow: '0 0 2px #22c55e',
            background: 'rgba(0, 0, 0, 0.65)',
            padding: '4px 8px',
            borderRadius: '3px',
            border: '1px solid rgba(34,197,94,0.3)'
          }}>
            TRG: AUTO
          </div>
       </div>
    </Html>
  );
}

function IC_SMD({
  position,
  pins,
  length,
  width,
}: {
  position: [number, number, number];
  pins: number;
  length: number;
  width: number;
}) {
  
  const pinGap = length / (pins / 2 + 1);
  return (
    <group position={position}>
      <mesh castShadow receiveShadow position={[0, Math.max(1, width / 4), 0]}>
        <boxGeometry args={[length, Math.max(2, width / 2), width]} />
        <meshPhysicalMaterial
          color="#141414"
          roughness={0.7}
          metalness={0.9}
          clearcoat={0.15}
          clearcoatRoughness={0.8}
        />
      </mesh>
      <mesh castShadow receiveShadow position={[-length / 2 + 2, Math.max(1.5, width / 4 + 0.5), 0]}>
        <circleGeometry args={[Math.min(1, width / 8), 8]} />
        <meshPhysicalMaterial color="#333" />
      </mesh>
      {Array.from({ length: pins / 2 }).map((_, i) => (
        <group key={"pin" + i}>
          <mesh castShadow receiveShadow
            position={[-length / 2 + pinGap * (i + 1), 0, width / 2 + 0.5]}
           
          >
            <boxGeometry args={[pinGap * 0.4, 0.5, 2]} />
            <meshPhysicalMaterial
              color="#cbd5e1"
              metalness={0.9}
              clearcoat={1}
              clearcoatRoughness={0.1}
              roughness={0.3}
            />
          </mesh>
          <mesh castShadow receiveShadow
            position={[-length / 2 + pinGap * (i + 1), 0, -width / 2 - 0.5]}
           
          >
            <boxGeometry args={[pinGap * 0.4, 0.5, 2]} />
            <meshPhysicalMaterial
              color="#cbd5e1"
              metalness={0.9}
              clearcoat={1}
              clearcoatRoughness={0.1}
              roughness={0.3}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}



function ScrewTerminalBlock3D({ scale = [1, 1, 1] }: { scale?: [number, number, number] }) {
  return (
    <group position={[0, 4, 0]} scale={scale}>
      {/* Plastic Body */}
      <mesh castShadow receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[26, 8, 14]} />
        <meshPhysicalMaterial color="#16a34a" roughness={0.7} metalness={0.1} />
      </mesh>
      
      {/* Wire holes */}
      <mesh castShadow receiveShadow position={[-10, 0, 7.1]} rotation={[Math.PI/2, 0, 0]}>
        <cylinderGeometry args={[2.5, 2.5, 0.2, 16]} />
        <meshPhysicalMaterial color="#111" />
      </mesh>
      <mesh castShadow receiveShadow position={[10, 0, 7.1]} rotation={[Math.PI/2, 0, 0]}>
        <cylinderGeometry args={[2.5, 2.5, 0.2, 16]} />
        <meshPhysicalMaterial color="#111" />
      </mesh>

      {/* Screws */}
      <mesh castShadow receiveShadow position={[-10, 4.1, 0]}>
        <cylinderGeometry args={[2.5, 2.5, 0.2, 16]} />
        <meshPhysicalMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh castShadow receiveShadow position={[10, 4.1, 0]}>
        <cylinderGeometry args={[2.5, 2.5, 0.2, 16]} />
        <meshPhysicalMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
      </mesh>
      
      {/* Screw slots */}
      <mesh castShadow receiveShadow position={[-10, 4.2, 0]}>
        <boxGeometry args={[4, 0.1, 0.8]} />
        <meshPhysicalMaterial color="#333" />
      </mesh>
      <mesh castShadow receiveShadow position={[10, 4.2, 0]}>
        <boxGeometry args={[4, 0.1, 0.8]} />
        <meshPhysicalMaterial color="#333" />
      </mesh>

      {/* Pins to PCB */}
      <mesh castShadow receiveShadow position={[-10, -5, 0]}>
        <cylinderGeometry args={[0.5, 0.5, 2]} />
        <meshPhysicalMaterial color="#94a3b8" metalness={0.9} roughness={0.1} />
      </mesh>
      <mesh castShadow receiveShadow position={[10, -5, 0]}>
        <cylinderGeometry args={[0.5, 0.5, 2]} />
        <meshPhysicalMaterial color="#94a3b8" metalness={0.9} roughness={0.1} />
      </mesh>

      {/* PCB Pads */}
      <mesh castShadow receiveShadow position={[-10, -5.65, 0]}>
        <cylinderGeometry args={[2.0, 2.0, 0.12, 16]} />
        <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh castShadow receiveShadow position={[10, -5.65, 0]}>
        <cylinderGeometry args={[2.0, 2.0, 0.12, 16]} />
        <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh castShadow receiveShadow position={[-10, -5.65, 0]}>
        <cylinderGeometry args={[1.2, 1.2, 0.15, 16]} />
        <meshPhysicalMaterial color="#1a1a1a" />
      </mesh>
      <mesh castShadow receiveShadow position={[10, -5.65, 0]}>
        <cylinderGeometry args={[1.2, 1.2, 0.15, 16]} />
        <meshPhysicalMaterial color="#1a1a1a" />
      </mesh>
    </group>
  );
}

function DIP_IC3D({ pins, length, width, value, type, isPCB }: { pins: number, length: number, width: number, value?: string, type?: string, isPCB?: boolean }) {
  // Always use standard spacing (10 for pins distance, 30 for distance between rows for standard DIP)
  const pinGap = 10;
  const calcLength = (pins / 2) * pinGap;
  const pinDist = 15; // 0.3 inch spacing (30 units apart: -15 and +15)
  const bodyWidth = 26; // 6.6mm width for 0.3" DIP
  const displayText = value || (type ? type.toUpperCase() : "IC");

  const totalLength = calcLength + 2; 

  return (
    <group position={[0, 0, 0]} rotation={[0, 0, 0]}>
      {isPCB && (
        <mesh castShadow receiveShadow position={[0, 0.05, 0]}>
          <boxGeometry args={[totalLength + 2, 0.1, bodyWidth + 2]} />
          <meshPhysicalMaterial color="#ffffff" metalness={0.1} roughness={0.9} transparent opacity={0.8} />
        </mesh>
      )}
      {/* Body */}
      <mesh castShadow receiveShadow position={[0, 4.5, 0]}>
        <boxGeometry args={[totalLength, 5, bodyWidth]} />
        <meshPhysicalMaterial color="#1a1c1e" roughness={0.9} metalness={0.1} clearcoat={0.1} />
      </mesh>
      {/* Notch */}
      <mesh castShadow receiveShadow position={[-totalLength / 2, 7.0, 0]}>
        <cylinderGeometry args={[2, 2, 0.5, 16]} />
        <meshPhysicalMaterial color="#0a0a0a" roughness={0.9} />
      </mesh>
      {/* Pin 1 dot */}
      <mesh castShadow receiveShadow position={[-totalLength / 2 + 3, 7.0, bodyWidth/2 - 3]}>
        <cylinderGeometry args={[1, 1, 0.2, 16]} />
        <meshPhysicalMaterial color="#0a0a0a" roughness={0.9} />
      </mesh>
      {/* Text on top */}
      <Text
        position={[0, 7.05, 0]}
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        fontSize={Math.min(4, totalLength / displayText.length * 1.5)}
        color="#a1a1aa"
        anchorX="center"
        anchorY="middle"
      >
        {displayText}
      </Text>
      {/* Pins */}
      {Array.from({ length: pins / 2 }).map((_, i) => {
         const px = (i - (pins / 2 - 1) / 2) * pinGap;
         return (
           <group key={"pin"+i}>
              {/* Left Pin (Z negative) */}
              <mesh castShadow receiveShadow position={[px, 4.5, -bodyWidth/2 - 1]}>
                <boxGeometry args={[2, 0.5, 3]} />
                <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
              </mesh>
              <mesh castShadow receiveShadow position={[px, 2.5, -pinDist]}>
                <boxGeometry args={[1.5, 4.5, 1.0]} />
                <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
              </mesh>
              {isPCB && (
                <mesh castShadow receiveShadow position={[px, -0.8, -pinDist]}>
                  <cylinderGeometry args={[0.4, 0.2, 2.0, 8]} />
                  <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
                </mesh>
              )}
              {/* Right Pin (Z positive) */}
              <mesh castShadow receiveShadow position={[px, 4.5, bodyWidth/2 + 1]}>
                <boxGeometry args={[2, 0.5, 3]} />
                <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
              </mesh>
              <mesh castShadow receiveShadow position={[px, 2.5, pinDist]}>
                <boxGeometry args={[1.2, 4.5, 0.8]} />
                <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
              </mesh>
              {isPCB && (
                <mesh castShadow receiveShadow position={[px, -0.8, pinDist]}>
                  <cylinderGeometry args={[0.4, 0.2, 2.0, 8]} />
                  <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
                </mesh>
              )}
           </group>
         );
      })}
    </group>
  );
}

function SOP_IC3D({ pins, length, width, value, type, isPCB }: { pins: number, length: number, width: number, value?: string, type?: string, isPCB?: boolean }) {
  
  const pinGap = 5;
  const calcLength = (pins / 2) * pinGap;
  const pinDist = 15;
  const bodyWidth = 20;
  const displayText = value || (type ? type.toUpperCase() : "IC");

  const totalLength = calcLength + 2;

  return (
    <group position={[0, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
      {isPCB && (
        <mesh castShadow receiveShadow position={[0, 0.05, 0]}>
          <boxGeometry args={[totalLength + 2, 0.1, bodyWidth + 2]} />
          <meshPhysicalMaterial color="#ffffff" metalness={0.1} roughness={0.9} transparent opacity={0.8} />
        </mesh>
      )}
      {/* Body */}
      <mesh castShadow receiveShadow position={[0, 2.0, 0]}>
        <boxGeometry args={[totalLength, 2.5, bodyWidth]} />
        <meshPhysicalMaterial color="#1a1c1e" roughness={0.9} metalness={0.1} clearcoat={0.2} />
      </mesh>
      {/* Pin 1 dot */}
      <mesh castShadow receiveShadow position={[-totalLength / 2 + 2, 3.25, bodyWidth/2 - 2]}>
        <cylinderGeometry args={[0.5, 0.5, 0.1, 16]} />
        <meshPhysicalMaterial color="#0a0a0a" roughness={0.9} />
      </mesh>
      {/* Text on top */}
      <Text
        position={[0, 3.3, 0]}
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        fontSize={Math.min(3, totalLength / displayText.length * 1.5)}
        color="#a1a1aa"
        anchorX="center"
        anchorY="middle"
      >
        {displayText}
      </Text>
      {/* Pins */}
      {Array.from({ length: pins / 2 }).map((_, i) => {
         const px = (i - (pins / 2 - 1) / 2) * pinGap;
         return (
           <group key={"pin"+i}>
              {/* Left Pin (Z negative) */}
              {/* Gull-wing leg going out */}
              <mesh castShadow receiveShadow position={[px, 1.25, -bodyWidth/2 - 1]}>
                <boxGeometry args={[1.5, 0.2, 2]} />
                <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
              </mesh>
              {/* Gull-wing leg going down */}
              <mesh castShadow receiveShadow position={[px, 0.8, -bodyWidth/2 - 2]}>
                <boxGeometry args={[1.5, 0.9, 0.2]} />
                <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
              </mesh>
              {/* Gull-wing leg flat on pad */}
              <mesh castShadow receiveShadow position={[px, 0.45, -pinDist + 0.5]}>
                <boxGeometry args={[1.5, 0.2, (pinDist - bodyWidth/2 - 2 + 1)]} />
                <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
              </mesh>

              {/* Right Pin (Z positive) */}
              <mesh castShadow receiveShadow position={[px, 1.25, bodyWidth/2 + 1]}>
                <boxGeometry args={[1.5, 0.2, 2]} />
                <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
              </mesh>
              <mesh castShadow receiveShadow position={[px, 0.8, bodyWidth/2 + 2]}>
                <boxGeometry args={[1.5, 0.9, 0.2]} />
                <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
              </mesh>
              <mesh castShadow receiveShadow position={[px, 0.45, pinDist - 0.5]}>
                <boxGeometry args={[1.5, 0.2, (pinDist - bodyWidth/2 - 2 + 1)]} />
                <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
              </mesh>
           </group>
         );
      })}
    </group>
  );
}

function Resistor_SMD({ position, rotation = [0, 0, 0] }: any) {
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow receiveShadow position={[0, 0.5, 0]}>
        <boxGeometry args={[2, 1, 1]} />
        <meshPhysicalMaterial
          color="#111"
          roughness={0.6}
          clearcoat={0.3}
          clearcoatRoughness={0.8}
        />
      </mesh>
      <mesh castShadow receiveShadow position={[-1.2, 0.5, 0]}>
        <boxGeometry args={[0.4, 1.1, 1.1]} />
        <meshPhysicalMaterial
          color="#cbd5e1"
          metalness={0.9}
          clearcoat={1}
          clearcoatRoughness={0.1}
        />
      </mesh>
      <mesh castShadow receiveShadow position={[1.2, 0.5, 0]}>
        <boxGeometry args={[0.4, 1.1, 1.1]} />
        <meshPhysicalMaterial
          color="#cbd5e1"
          metalness={0.9}
          clearcoat={1}
          clearcoatRoughness={0.1}
        />
      </mesh>
    </group>
  );
}

function Capacitor_SMD({ position, rotation = [0, 0, 0] }: any) {
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow receiveShadow position={[0, 0.5, 0]}>
        <boxGeometry args={[2, 1, 1.2]} />
        <meshPhysicalMaterial color="#cda87a" />
      </mesh>
      <mesh castShadow receiveShadow position={[-1.2, 0.5, 0]}>
        <boxGeometry args={[0.4, 1.1, 1.3]} />
        <meshPhysicalMaterial
          color="#cbd5e1"
          metalness={0.9}
          clearcoat={1}
          clearcoatRoughness={0.1}
        />
      </mesh>
      <mesh castShadow receiveShadow position={[1.2, 0.5, 0]}>
        <boxGeometry args={[0.4, 1.1, 1.3]} />
        <meshPhysicalMaterial
          color="#cbd5e1"
          metalness={0.9}
          clearcoat={1}
          clearcoatRoughness={0.1}
        />
      </mesh>
    </group>
  );
}

const unoShapeData = new THREE.Shape();
unoShapeData.moveTo(-34, -26);
unoShapeData.lineTo(32, -26);
unoShapeData.lineTo(34.3, -24);
unoShapeData.lineTo(34.3, 10);
unoShapeData.lineTo(32, 12);
unoShapeData.lineTo(32, 26);
unoShapeData.lineTo(-34, 26);
unoShapeData.lineTo(-34, -26);

const rpiShapeData = new THREE.Shape();
(() => {
  const w = 85 / 2;
  const h = 56 / 2;
  const r = 3;
  rpiShapeData.moveTo(-w + r, -h);
  rpiShapeData.lineTo(w - r, -h);
  rpiShapeData.quadraticCurveTo(w, -h, w, -h + r);
  rpiShapeData.lineTo(w, h - r);
  rpiShapeData.quadraticCurveTo(w, h, w - r, h);
  rpiShapeData.lineTo(-w + r, h);
  rpiShapeData.quadraticCurveTo(-w, h, -w, h - r);
  rpiShapeData.lineTo(-w, -h + r);
  rpiShapeData.quadraticCurveTo(-w, -h, -w + r, -h);
})();

const espShapeData = new THREE.Shape();
(() => {
  const w = 28 / 2;
  const h = 54 / 2;
  const r = 1;
  espShapeData.moveTo(-w + r, -h);
  espShapeData.lineTo(w - r, -h);
  espShapeData.quadraticCurveTo(w, -h, w, -h + r);
  espShapeData.lineTo(w, h - r);
  espShapeData.quadraticCurveTo(w, h, w - r, h);
  espShapeData.lineTo(-w + r, h);
  espShapeData.quadraticCurveTo(-w, h, -w, h - r);
  espShapeData.lineTo(-w, -h + r);
  espShapeData.quadraticCurveTo(-w, -h, -w + r, -h);
})();

const esp32s3ShapeData = new THREE.Shape();
(() => {
  const w = 25.4 / 2;
  const h = 50.8 / 2;
  const r = 1;
  esp32s3ShapeData.moveTo(-w + r, -h);
  esp32s3ShapeData.lineTo(w - r, -h);
  esp32s3ShapeData.quadraticCurveTo(w, -h, w, -h + r);
  esp32s3ShapeData.lineTo(w, h - r);
  esp32s3ShapeData.quadraticCurveTo(w, h, w - r, h);
  esp32s3ShapeData.lineTo(-w + r, h);
  esp32s3ShapeData.quadraticCurveTo(-w, h, -w, h - r);
  esp32s3ShapeData.lineTo(-w, -h + r);
  esp32s3ShapeData.quadraticCurveTo(-w, -h, -w + r, -h);
})();

const to92Shape = new THREE.Shape();
(() => {
  // D-shape: straight bottom line from x=-8 to 8, at y=3
  to92Shape.moveTo(-8, 3);
  to92Shape.lineTo(8, 3);
  // Curve from 8 to -8 at the top
  to92Shape.absarc(0, 3, 8, 0, Math.PI, false);
})();


function DMMScreen3D({ id, isActive, customProps, readingProp }: { id?: string, isActive: boolean, customProps?: any, readingProp?: string }) {
  const [reading, setReading] = React.useState("0.00");
  React.useEffect(() => {
    const computeDisp = () => {
      if (!isActive) return customProps?.dmmMode === "RES" || customProps?.dmmMode === "CONT" ? "OL" : "0.00";
      const readings = (typeof window !== "undefined" ? (window as any)._circuitReadings : null) || {};
      const r = (id && readings[id] !== undefined) ? readings[id] : readingProp;
      const mode = customProps?.dmmMode || "DCV";
      let disp = mode === "RES" || mode === "CONT" ? "OL" : "0.00";
      if (r === "OL") {
        disp = "OL";
      } else if (r === "SHORT!" || r === "BROKEN!") {
        disp = r;
      } else if (typeof r === "string" && r.startsWith("BEEP")) {
        const ohmPart = r.replace("BEEP", "").trim();
        disp = `${ohmPart || "0.0"}Ω•`;
      } else if (r !== undefined) {
        const rawVal = parseFloat(r);
        if (!isNaN(rawVal)) {
          const scaleStr = customProps?.dmmScale || (mode === "RES" ? "20k" : mode === "ACV" ? "250" : "20");
          let maxVal = 20;
          if (scaleStr.endsWith('m')) maxVal = parseFloat(scaleStr) * 1e-3;
          else if (scaleStr.endsWith('k')) maxVal = parseFloat(scaleStr) * 1e3;
          else if (scaleStr.endsWith('M')) maxVal = parseFloat(scaleStr) * 1e6;
          else maxVal = parseFloat(scaleStr) || 20;

          const absVal = Math.abs(rawVal);
          if (absVal > maxVal) {
            disp = "OL";
          } else {
            const sign = rawVal < 0 && mode !== "RES" ? "-" : "";
            if (mode === "RES" || mode === "CONT") {
              if (absVal >= 1e6) disp = `${(absVal / 1e6).toFixed(2)}MΩ`;
              else if (absVal >= 1e3) disp = `${(absVal / 1e3).toFixed(2)}kΩ`;
              else disp = `${absVal.toFixed(1)}Ω`;
            } else if (mode === "DCA" || mode === "ACA") {
              const suf = mode === "ACA" ? "A~" : "A";
              disp = absVal > 0 && absVal < 1 ? `${sign}${(absVal * 1e3).toFixed(1)}m${suf}` : `${sign}${absVal.toFixed(2)}${suf}`;
            } else {
              const suf = mode === "ACV" ? "V~" : "V";
              disp = absVal > 0 && absVal < 1 ? `${sign}${(absVal * 1e3).toFixed(0)}m${suf}` : `${sign}${absVal.toFixed(2)}${suf}`;
            }
          }
        }
      }
      return disp;
    };
    setReading(computeDisp());
    if (!isActive || (!id && readingProp === undefined)) return;
    const interval = setInterval(() => {
      setReading(computeDisp());
    }, 100);
    return () => clearInterval(interval);
  }, [isActive, id, customProps, readingProp]);

  const fSize = reading.length >= 8 ? 1.55 : reading.length >= 7 ? 1.75 : reading.length >= 6 ? 2.0 : 2.35;

  return (
    <group position={[0, 2.1, -6]}>
      <mesh castShadow receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 4]} />
        <meshBasicMaterial color="#a7f3d0" />
      </mesh>
      <Text
        position={[4.1, 0.1, -0.1]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={fSize}
        color="#022c22"
        anchorX="right"
        anchorY="middle"
      >
        {reading}
      </Text>
      <Text
        position={[4.1, 0.1, 1.55]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.78}
        color="#0f172a"
        anchorX="right"
        anchorY="middle"
      >
        {customProps?.dmmMode === "ACA"
          ? "A~ RMS"
          : customProps?.dmmMode === "ACV"
            ? "V~ RMS"
            : customProps?.dmmMode === "CONT"
              ? "CONT •)))"
              : customProps?.dmmMode || "DCV"}
      </Text>
    </group>
  );
}

function DMMProbeWire({ start, end, color }: { start: [number, number, number], end: [number, number, number], color: string }) {
  const curvePts = React.useMemo(() => {
    const pts = [];
    const safeStart = start.map(v => (isNaN(v) || v === null) ? 0 : Number(v)) as [number, number, number];
    const safeEnd = end.map(v => (isNaN(v) || v === null) ? 0 : Number(v)) as [number, number, number];

    pts.push(new THREE.Vector3(...safeStart));
    // add slack
    pts.push(new THREE.Vector3(safeStart[0] * 1.5, safeStart[1] - 4, safeStart[2] + 4));
    pts.push(new THREE.Vector3(safeEnd[0] * 1.5, safeEnd[1] - 4, safeEnd[2] - 4));
    pts.push(new THREE.Vector3(...safeEnd));
    return pts;
  }, [start, end]);

  const curve = React.useMemo(() => new THREE.CatmullRomCurve3(curvePts), [curvePts]);

  return (
    <mesh castShadow receiveShadow>
      <tubeGeometry args={[curve, 32, 0.25, 12, false]} />
      <meshPhysicalMaterial color={color} roughness={0.7} clearcoat={0.2} />
    </mesh>
  );
}

function DigitalMultimeter3D({ id, isActive, customProps, reading }: { id?: string, isActive: boolean, customProps?: any, reading?: string }) {
  let dialRot = 0;
  const mode = customProps?.dmmMode || "DCV";
  if (mode === "DCV") dialRot = -Math.PI / 4;
  if (mode === "ACV") dialRot = Math.PI / 4;
  if (mode === "ACA") dialRot = Math.PI / 2;
  if (mode === "DCA") dialRot = 3 * Math.PI / 4;
  if (mode === "RES") dialRot = -3 * Math.PI / 4;
  if (mode === "CONT") dialRot = -Math.PI / 2;

  const parseCoord = (val: any, def: number) => {
    if (val === undefined || val === null || val === "") return def;
    const n = Number(val);
    return isNaN(n) ? def : n;
  };

  const blackX = parseCoord(customProps?.probeBlackX, -10) / 5;
  const blackZ = parseCoord(customProps?.probeBlackY, 115) / 5;
  const redX = parseCoord(customProps?.probeRedX, 10) / 5;
  const redZ = parseCoord(customProps?.probeRedY, 115) / 5;

  const bodyScale = 1.72;

  return (
    <group position={[0, 2.4, 0]}>
      <group scale={[bodyScale, bodyScale, bodyScale]}>
        {/* Outer Yellow Protective Rubber Holster */}
        <mesh castShadow receiveShadow position={[0, -0.25, 0]}>
          <boxGeometry args={[14.2, 3.6, 20.4]} />
          <meshPhysicalMaterial color="#f59e0b" roughness={0.82} metalness={0.05} clearcoat={0.08} />
        </mesh>

        {/* Side Grip Ribs */}
        {[-7.25, 7.25].map((sx) => (
          <mesh key={sx} castShadow receiveShadow position={[sx, -0.1, 0]}>
            <boxGeometry args={[0.45, 2.6, 14]} />
            <meshPhysicalMaterial color="#d97706" roughness={0.9} />
          </mesh>
        ))}

        {/* Main Dark Slate Instrument Body */}
        <mesh castShadow receiveShadow position={[0, 0.05, 0]}>
          <boxGeometry args={[12.8, 3.8, 18.8]} />
          <meshPhysicalMaterial color="#1e293b" roughness={0.62} metalness={0.1} />
        </mesh>

        {/* Brand Header */}
        <Text position={[0, 2.02, -8.35]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.68} color="#fbbf24" anchorX="center" anchorY="middle">
          ALLVATRONICS · RMS
        </Text>

        {/* Screen Bezel */}
        <mesh castShadow receiveShadow position={[0, 2.05, -5.2]}>
          <boxGeometry args={[10.8, 0.25, 6.2]} />
          <meshPhysicalMaterial color="#0f172a" roughness={0.7} />
        </mesh>

        {/* Screen Glass */}
        <mesh position={[0, 2.22, -5.2]}>
          <boxGeometry args={[9.6, 0.08, 4.9]} />
          <meshPhysicalMaterial color="#a7f3d0" roughness={0.12} opacity={0.18} transparent />
        </mesh>

        <group position={[0, 0.1, 0.7]}>
          <DMMScreen3D id={id} isActive={isActive} customProps={customProps} readingProp={reading} />
        </group>

        {/* Dial Bezel & Markings */}
        <group position={[0, 2.05, 2.4]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[3.35, 3.7, 0.35, 36]} />
            <meshPhysicalMaterial color="#334155" roughness={0.75} />
          </mesh>

          <Text position={[-3.9, 0.15, -2.5]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.65} color={mode === "DCV" ? "#fbbf24" : "#e2e8f0"}>V⎓</Text>
          <Text position={[3.9, 0.15, -2.5]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.65} color={mode === "ACV" ? "#fbbf24" : "#e2e8f0"}>V~</Text>
          <Text position={[4.7, 0.15, 0.1]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.65} color={mode === "ACA" ? "#38bdf8" : "#e2e8f0"}>A~</Text>
          <Text position={[3.7, 0.15, 2.6]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.65} color={mode === "DCA" ? "#fbbf24" : "#e2e8f0"}>A⎓</Text>
          <Text position={[-3.9, 0.15, 2.6]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.7} color={mode === "RES" ? "#4ade80" : "#e2e8f0"}>Ω</Text>

          {/* Dial Knob */}
          <group rotation={[0, dialRot, 0]}>
            <mesh castShadow receiveShadow position={[0, 0.42, 0]}>
              <cylinderGeometry args={[2.5, 2.6, 0.65, 32]} />
              <meshPhysicalMaterial color="#0f172a" roughness={0.45} />
            </mesh>
            {/* Raised selector ridge */}
            <mesh castShadow receiveShadow position={[0, 0.72, 0]}>
              <boxGeometry args={[0.85, 0.52, 4.4]} />
              <meshPhysicalMaterial color="#334155" roughness={0.5} />
            </mesh>
            {/* Pointer arrow */}
            <mesh castShadow receiveShadow position={[0, 1.0, -1.55]}>
              <boxGeometry args={[0.42, 0.12, 1.25]} />
              <meshPhysicalMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={0.25} />
            </mesh>
          </group>
        </group>

        {/* Jacks Panel */}
        <mesh castShadow receiveShadow position={[0, 2.0, 7.6]}>
          <boxGeometry args={[10.8, 0.28, 3.2]} />
          <meshPhysicalMaterial color="#0f172a" roughness={0.75} />
        </mesh>

        <group position={[0, 2.18, 7.6]}>
          {/* COM Jack */}
          <mesh castShadow receiveShadow position={[-3.1, 0, 0]}>
            <cylinderGeometry args={[1.05, 1.1, 0.26, 20]} />
            <meshPhysicalMaterial color="#64748b" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh castShadow receiveShadow position={[-3.1, 0.12, 0]}>
            <cylinderGeometry args={[0.68, 0.68, 0.22, 20]} />
            <meshPhysicalMaterial color="#020617" roughness={0.8} />
          </mesh>

          {/* V/Ohm/A~ Jack */}
          <mesh castShadow receiveShadow position={[3.1, 0, 0]}>
            <cylinderGeometry args={[1.05, 1.1, 0.26, 20]} />
            <meshPhysicalMaterial color="#dc2626" roughness={0.45} />
          </mesh>
          <mesh castShadow receiveShadow position={[3.1, 0.12, 0]}>
            <cylinderGeometry args={[0.68, 0.68, 0.22, 20]} />
            <meshPhysicalMaterial color="#450a0a" roughness={0.8} />
          </mesh>

          <Text position={[-3.1, 0.22, -1.85]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.68} color="#cbd5e1" anchorX="center" anchorY="middle">COM</Text>
          <Text position={[3.1, 0.22, -1.85]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.62} color="#fca5a5" anchorX="center" anchorY="middle">V/Ω/A~</Text>
        </group>
      </group>

      {/* Flexible Wires to Probes anchored to scaled jacks */}
      <DMMProbeWire start={[-3.1 * bodyScale, 2.35 * bodyScale, 7.6 * bodyScale]} end={[blackX, 6, blackZ + 3]} color="#111827" />
      <DMMProbeWire start={[3.1 * bodyScale, 2.35 * bodyScale, 7.6 * bodyScale]} end={[redX, 6, redZ + 3]} color="#ef4444" />

      {/* Black Probe Handle & Tip */}
      <group position={[blackX, -2, blackZ]}>
        <group rotation={[Math.PI / 6, 0, 0]}>
           <mesh castShadow receiveShadow position={[0, 1.5, 0]}>
             <cylinderGeometry args={[0.08, 0.12, 3, 16]} />
             <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
           </mesh>
           <mesh castShadow receiveShadow position={[0, 5, 0]}>
             <cylinderGeometry args={[0.45, 0.45, 4.5, 16]} />
             <meshPhysicalMaterial color="#111827" roughness={0.8} />
           </mesh>
           <mesh castShadow receiveShadow position={[0, 3.2, 0]}>
             <cylinderGeometry args={[0.7, 0.7, 0.3, 16]} />
             <meshPhysicalMaterial color="#111827" />
           </mesh>
        </group>
      </group>

      {/* Red Probe Handle & Tip */}
      <group position={[redX, -2, redZ]}>
        <group rotation={[Math.PI / 6, 0, 0]}>
           <mesh castShadow receiveShadow position={[0, 1.5, 0]}>
             <cylinderGeometry args={[0.08, 0.12, 3, 16]} />
             <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
           </mesh>
           <mesh castShadow receiveShadow position={[0, 5, 0]}>
             <cylinderGeometry args={[0.45, 0.45, 4.5, 16]} />
             <meshPhysicalMaterial color="#ef4444" roughness={0.8} />
           </mesh>
           <mesh castShadow receiveShadow position={[0, 3.2, 0]}>
             <cylinderGeometry args={[0.7, 0.7, 0.3, 16]} />
             <meshPhysicalMaterial color="#ef4444" />
           </mesh>
        </group>
      </group>
    </group>
  );
}
function MeterScreen3D({ id, isActive, type }: { id?: string, isActive: boolean, type: string }) {
  const [reading, setReading] = React.useState("0.00");
  React.useEffect(() => {
    if (!isActive || !id) {
      setReading("0.00");
      return;
    }
    const interval = setInterval(() => {
      const readings = (window as any)._circuitReadings || {};
      let r = readings[id] || "0.00";
      if (type === "voltmeter" && !r.includes("V") && r !== "SHORT!") {
        r += " V";
      } else if (type === "ammeter" && !r.includes("A") && r !== "SHORT!") {
        r += " A";
      }
      setReading(r);
    }, 100);
    return () => clearInterval(interval);
  }, [isActive, id, type]);
  
  const isAC = reading.includes("~");
  const modeBadge =
    type === "voltmeter"
      ? (isAC ? "V~ RMS" : "VOLT DC")
      : (isAC ? "A~ RMS" : "AMP DC");

  return (
    <group position={[0, 8.1, 8]}>
      <mesh castShadow receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[28, 13]} />
        <meshBasicMaterial color="#0f172a" />
      </mesh>
      <Text
        position={[0, 0.12, -1]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={5.2}
        color={type === "voltmeter" ? "#4ade80" : "#38bdf8"}
        anchorX="center"
        anchorY="middle"
      >
        {reading}
      </Text>
      <Text
        position={[0, 0.12, 4.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={2.3}
        color="#cbd5e1"
        anchorX="center"
        anchorY="middle"
      >
        {modeBadge}
      </Text>
    </group>
  );
}

function PowerSupplyDisplay3D({ id, isActive, defaultValue, defaultMaxCurrent }: { id?: string, isActive: boolean, defaultValue: string, defaultMaxCurrent: number }) {
  const [v, setV] = React.useState(defaultValue || "5.0");
  const [i, setI] = React.useState("0.00A");
  
  React.useEffect(() => {
    if (!isActive || !id) {
       setI("0.00A");
       setV(defaultValue || "5.0");
       return;
    }
    const interval = setInterval(() => {
      const readings = (window as any)._circuitReadings || {};
      let cv = defaultValue || "5.0";
      let ca = "0.00A";
      if (readings[id]) {
         const parts = readings[id].split(" ");
         if (parts.length > 1) {
            cv = parts[0]; ca = parts[1];
         }
      }
      setV(cv);
      setI(ca);
    }, 100);
    return () => clearInterval(interval);
  }, [isActive, id, defaultValue]);

  const cleanV = String(v || "5.0").replace(/V$/i, "");
  return (
    <group position={[0, 0, 0.2]}>
      <Text position={[-6, 1.0, 0]} fontSize={4.4} color="#ef4444" anchorX="center" anchorY="middle">{cleanV}V</Text>
      <Text position={[6, 1.0, 0]} fontSize={4.4} color="#38bdf8" anchorX="center" anchorY="middle">{i}</Text>
      <Text position={[0, -3.0, 0]} fontSize={1.7} color="#94a3b8" anchorX="center" anchorY="middle">DC CV/CC</Text>
    </group>
  );
}

function ServoHornGroup({ id, isActive }: { id?: string, isActive: boolean }) {
  const [angle, setAngle] = React.useState(0);
  
  React.useEffect(() => {
     if (!isActive || !id) {
       setAngle(0);
       return;
     }
     const interval = setInterval(() => {
        const readings = (window as any)._circuitReadings || {};
        let a = readings[id] || "0";
        setAngle(parseFloat(a) || 0);
     }, 100);
     return () => clearInterval(interval);
  }, [isActive, id]);

  return (
    <group position={[0, 16, 0]} rotation={[0, (angle * Math.PI) / 180, 0]}>
      <mesh castShadow receiveShadow position={[0, 0, -10]}>
        <boxGeometry args={[4, 2, 20]} />
        <meshPhysicalMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

function OLED3DMesh({ isActive, isBroken }: { isActive: boolean, isBroken: boolean }) {
  const screenTexture = useOledCanvasTexture(isActive, isBroken);
  const powered = isActive && !isBroken;

  return (
    <group position={[0, 4, 15]}>
      {/* Main Dark-Blue PCB */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[92, 4.5, 88]} />
        <meshPhysicalMaterial color="#0c2d5e" roughness={0.62} metalness={0.12} clearcoat={0.2} />
      </mesh>
      {/* Corner Brass Mounting Rings */}
      {[[-39, -37], [39, -37], [-39, 37], [39, 37]].map(([hx, hz], i) => (
        <mesh key={`oled_mh_${i}`} position={[hx, 0.3, hz]}>
          <cylinderGeometry args={[4.2, 4.2, 4.8, 20]} />
          <meshStandardMaterial color="#d97706" metalness={0.82} roughness={0.28} />
        </mesh>
      ))}
      {/* Glossy Glass Bezel */}
      <mesh castShadow receiveShadow position={[0, 3.2, 4]}>
        <boxGeometry args={[78, 3.2, 52]} />
        <meshPhysicalMaterial
          color="#020617"
          metalness={0.35}
          clearcoatRoughness={0.08}
          roughness={0.12}
          clearcoat={1.0}
        />
      </mesh>
      {/* Live Programmable Canvas OLED Screen */}
      <mesh position={[0, 4.95, 4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[72, 36]} />
        <meshStandardMaterial
          map={screenTexture}
          emissive="#ffffff"
          emissiveMap={screenTexture}
          emissiveIntensity={powered ? 1.35 : 0.08}
          roughness={0.18}
          metalness={0.05}
        />
      </mesh>
      {/* Amber FPC Flex Ribbon */}
      <mesh castShadow receiveShadow position={[0, 2.5, -26]}>
        <boxGeometry args={[36, 0.8, 12]} />
        <meshStandardMaterial color="#b45309" roughness={0.5} metalness={0.2} />
      </mesh>
      {/* Pin Header Strip */}
      <mesh castShadow receiveShadow position={[0, 2.6, 39]}>
        <boxGeometry args={[54, 4, 7]} />
        <meshStandardMaterial color="#0f172a" roughness={0.75} />
      </mesh>
      {[-22, -7.3, 7.3, 22].map((x, i) => (
        <mesh castShadow receiveShadow key={i} position={[x, -4, 40]}>
          <cylinderGeometry args={[2, 2, 10, 12]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.22} />
        </mesh>
      ))}
      <Text position={[-22, 2.6, 31.5]} rotation={[-Math.PI / 2, 0, 0]} fontSize={3.6} color="#e2e8f0">GND</Text>
      <Text position={[-7.3, 2.6, 31.5]} rotation={[-Math.PI / 2, 0, 0]} fontSize={3.6} color="#f87171">VCC</Text>
      <Text position={[7.3, 2.6, 31.5]} rotation={[-Math.PI / 2, 0, 0]} fontSize={3.6} color="#facc15">SCL</Text>
      <Text position={[22, 2.6, 31.5]} rotation={[-Math.PI / 2, 0, 0]} fontSize={3.6} color="#38bdf8">SDA</Text>
    </group>
  );
}



function ArduinoUno3D({ isPCB }: { isPCB?: boolean }) {
  return <ArduinoUno3DInner isPCB={isPCB} />;
}function ArduinoUno3DInner({ isPCB }: { isPCB?: boolean }) {
  // Authentic Arduino UNO R3 layout scaled to 1:1 editor footprint
  const mountingHoles: [number, number][] = [
    [-46, -34],
    [45, -34],
    [-46, 34],
    [45, 29],
  ];
  return (
    <group position={[0, isPCB ? 1.5 : 2, 0]}>
      {/* Main Teal Solder Mask PCB */}
      <mesh castShadow receiveShadow position={[-1, 0, 0]}>
        <boxGeometry args={[108, 1.8, 86]} />
        <meshPhysicalMaterial color="#006d77" roughness={0.62} metalness={0.08} clearcoat={0.25} />
      </mesh>
      {/* Subtle Silkscreen Inner Border */}
      <mesh position={[-1, 0.92, 0]}>
        <boxGeometry args={[105.5, 0.04, 83.5]} />
        <meshPhysicalMaterial color="#00818a" roughness={0.55} />
      </mesh>

      {/* Gold Mounting Holes */}
      {mountingHoles.map(([hx, hz], idx) => (
        <group key={`mh_${idx}`} position={[hx, 0.05, hz]}>
          <mesh>
            <cylinderGeometry args={[3.2, 3.2, 1.88, 20]} />
            <meshPhysicalMaterial color="#f59e0b" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[1.9, 1.9, 2.02, 20]} />
            <meshPhysicalMaterial color="#0f172a" roughness={0.95} />
          </mesh>
        </group>
      ))}

      {/* Decorative PCB Copper Traces */}
      <mesh position={[-4, 0.95, 8]}><boxGeometry args={[48, 0.04, 0.7]} /><meshPhysicalMaterial color="#0e9aa7" roughness={0.45} metalness={0.25} /></mesh>
      <mesh position={[12, 0.95, -6]}><boxGeometry args={[34, 0.04, 0.7]} /><meshPhysicalMaterial color="#0e9aa7" roughness={0.45} metalness={0.25} /></mesh>
      <mesh position={[2, 0.95, -24]}><boxGeometry args={[0.7, 0.04, 24]} /><meshPhysicalMaterial color="#0e9aa7" roughness={0.45} metalness={0.25} /></mesh>

      {/* Silkscreen Branding */}
      <Text position={[18, 1.0, 2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={6.5} color="#ffffff" fontStyle="italic" anchorX="center" anchorY="middle">UNO</Text>
      <Text position={[-6, 1.0, 2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={4.2} color="#e2e8f0" anchorX="center" anchorY="middle">ARDUINO</Text>
      <Text position={[18, 1.0, 8]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.1} color="#bae6fd" anchorX="center" anchorY="middle">REV3 · 5V</Text>

      {/* Brushed Steel USB-B Port */}
      <group position={[-47, 6.2, -16]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[18, 11.2, 13.5]} />
          <meshPhysicalMaterial color="#cbd5e1" metalness={0.92} roughness={0.24} clearcoat={0.4} />
        </mesh>
        <mesh position={[-9.05, 0, 0]}>
          <boxGeometry args={[0.25, 7.8, 9.6]} />
          <meshPhysicalMaterial color="#09090b" roughness={0.9} />
        </mesh>
        {/* White plastic tongue inside USB-B */}
        <mesh position={[-8.6, 0, 0]}>
          <boxGeometry args={[0.8, 3.6, 4.2]} />
          <meshPhysicalMaterial color="#e2e8f0" roughness={0.6} />
        </mesh>
      </group>

      {/* DC Barrel Power Jack */}
      <group position={[-46, 5.5, 22]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[16, 10.6, 10.5]} />
          <meshPhysicalMaterial color="#111827" roughness={0.55} />
        </mesh>
        <mesh position={[-8.06, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[3.4, 3.4, 0.25, 20]} />
          <meshPhysicalMaterial color="#020617" roughness={0.95} />
        </mesh>
        <mesh position={[-7.9, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.05, 1.05, 1.1, 16]} />
          <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
        </mesh>
      </group>

      {/* ATmega328P DIP-28 Microcontroller in Socket */}
      <group position={[18, 3.0, 20]}>
        <mesh castShadow receiveShadow position={[0, -1.0, 0]}>
          <boxGeometry args={[38, 1.8, 13.5]} />
          <meshPhysicalMaterial color="#0f172a" roughness={0.7} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 0.4, 0]}>
          <boxGeometry args={[36.5, 3.2, 11.4]} />
          <meshPhysicalMaterial color="#1f2937" roughness={0.72} />
        </mesh>
        {Array.from({ length: 14 }).map((_, i) => (
          <group key={i}>
            <mesh castShadow position={[-16.25 + i * 2.5, -0.7, 6.2]}>
              <boxGeometry args={[0.8, 2.8, 1.1]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
            </mesh>
            <mesh castShadow position={[-16.25 + i * 2.5, -0.7, -6.2]}>
              <boxGeometry args={[0.8, 2.8, 1.1]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
            </mesh>
          </group>
        ))}
        {/* Pin-1 Notch */}
        <mesh position={[-18.0, 1.1, 0]}>
          <cylinderGeometry args={[1.7, 1.7, 2.2, 16]} />
          <meshPhysicalMaterial color="#09090b" roughness={0.9} />
        </mesh>
        <Text position={[0, 2.06, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.3} color="#cbd5e1" anchorX="center" anchorY="middle">ATMEGA328P-PU</Text>
      </group>

      {/* ATmega16U2 USB-Serial Chip */}
      <group position={[-24, 1.7, -14]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[6.5, 1.4, 6.5]} />
          <meshPhysicalMaterial color="#111827" roughness={0.65} />
        </mesh>
        <mesh position={[0, -0.3, 0]}>
          <boxGeometry args={[8.1, 0.4, 4.5]} />
          <meshPhysicalMaterial color="#e2e8f0" metalness={0.9} roughness={0.25} />
        </mesh>
      </group>

      {/* 16MHz Metal Crystal Oscillator */}
      <group position={[-7, 2.2, 8]}>
        <mesh castShadow receiveShadow rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[2.0, 6.2, 8, 16]} />
          <meshPhysicalMaterial color="#cbd5e1" metalness={0.94} roughness={0.18} clearcoat={0.5} />
        </mesh>
      </group>

      {/* 5V Linear Regulator (SOT-223) */}
      <group position={[-27, 2.2, 18]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[7, 2.4, 7]} />
          <meshPhysicalMaterial color="#111827" roughness={0.65} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, -0.5, -4.4]}>
          <boxGeometry args={[6.2, 0.6, 2.2]} />
          <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
        </mesh>
      </group>

      {/* Electrolytic Filter Capacitors */}
      {[-28, -19].map((cx, idx) => (
        <group key={`cap_${idx}`} position={[cx, 3.8, 4]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[2.6, 2.6, 5.2, 20]} />
            <meshPhysicalMaterial color="#0f172a" roughness={0.5} metalness={0.2} />
          </mesh>
          <mesh position={[0, 2.65, 0]}>
            <cylinderGeometry args={[2.45, 2.45, 0.15, 20]} />
            <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
          </mesh>
        </group>
      ))}

      {/* Status LEDs (ON, TX, RX, L) */}
      {[
        { x: -13, z: -22, c: "#facc15", label: "TX" },
        { x: -8, z: -22, c: "#facc15", label: "RX" },
        { x: -3, z: -22, c: "#f59e0b", label: "L" },
        { x: 26, z: -22, c: "#22c55e", label: "ON" },
      ].map((led) => (
        <group key={led.label} position={[led.x, 1.35, led.z]}>
          <mesh castShadow>
            <boxGeometry args={[2.2, 0.9, 1.4]} />
            <meshPhysicalMaterial color={led.c} emissive={led.c} emissiveIntensity={led.label === "ON" ? 0.9 : 0.35} />
          </mesh>
          <Text position={[0, -0.35, -2.1]} rotation={[-Math.PI / 2, 0, 0]} fontSize={1.5} color="#ffffff">{led.label}</Text>
        </group>
      ))}

      {/* Digital Female Header Strip (Top, aligned with z=-38 / pinmap) */}
      <group position={[4, 3.8, -38]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[62, 6.4, 5.4]} />
          <meshPhysicalMaterial color="#0f172a" roughness={0.62} />
        </mesh>
        {Array.from({ length: 14 }).map((_, i) => {
          const hx = -27 + i * 4.15;
          return (
            <group key={`d_${i}`}>
              <mesh position={[hx, 3.25, 0]}>
                <boxGeometry args={[1.7, 0.14, 1.7]} />
                <meshPhysicalMaterial color="#020617" roughness={0.95} />
              </mesh>
              <mesh position={[hx, 2.9, 0]}>
                <cylinderGeometry args={[0.35, 0.35, 0.8, 8]} />
                <meshPhysicalMaterial color="#fbbf24" metalness={0.9} roughness={0.22} />
              </mesh>
              {!isPCB && (
                <mesh castShadow position={[hx, -6, 0]}>
                  <cylinderGeometry args={[0.38, 0.38, 8, 8]} />
                  <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
                </mesh>
              )}
              {mcuLabels.arduino_uno[i] && (
                <Text position={[hx, -2.7, 5.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={1.75} color="#e2e8f0" anchorX="center" anchorY="middle">
                  {mcuLabels.arduino_uno[i]}
                </Text>
              )}
            </group>
          );
        })}
      </group>

      {/* Power Female Header Strip (Bottom Left) */}
      <group position={[-14, 3.8, 38]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[28, 6.4, 5.4]} />
          <meshPhysicalMaterial color="#0f172a" roughness={0.62} />
        </mesh>
        {Array.from({ length: 6 }).map((_, i) => {
          const hx = -10.5 + i * 4.2;
          return (
            <group key={`p_${i}`}>
              <mesh position={[hx, 3.25, 0]}>
                <boxGeometry args={[1.7, 0.14, 1.7]} />
                <meshPhysicalMaterial color="#020617" roughness={0.95} />
              </mesh>
              {!isPCB && (
                <mesh castShadow position={[hx, -6, 0]}>
                  <cylinderGeometry args={[0.38, 0.38, 8, 8]} />
                  <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
                </mesh>
              )}
              {mcuLabels.arduino_uno[14 + i] && (
                <Text position={[hx, -2.7, -5.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={1.65} color="#fca5a5" anchorX="center" anchorY="middle">
                  {mcuLabels.arduino_uno[14 + i]}
                </Text>
              )}
            </group>
          );
        })}
      </group>

      {/* Analog In Female Header Strip (Bottom Right) */}
      <group position={[26, 3.8, 38]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[28, 6.4, 5.4]} />
          <meshPhysicalMaterial color="#0f172a" roughness={0.62} />
        </mesh>
        {Array.from({ length: 6 }).map((_, i) => {
          const hx = -10.5 + i * 4.2;
          return (
            <group key={`a_${i}`}>
              <mesh position={[hx, 3.25, 0]}>
                <boxGeometry args={[1.7, 0.14, 1.7]} />
                <meshPhysicalMaterial color="#020617" roughness={0.95} />
              </mesh>
              {!isPCB && (
                <mesh castShadow position={[hx, -6, 0]}>
                  <cylinderGeometry args={[0.38, 0.38, 8, 8]} />
                  <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
                </mesh>
              )}
              {mcuLabels.arduino_uno[20 + i] && (
                <Text position={[hx, -2.7, -5.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={1.65} color="#93c5fd" anchorX="center" anchorY="middle">
                  {mcuLabels.arduino_uno[20 + i]}
                </Text>
              )}
            </group>
          );
        })}
      </group>

      {/* Tactile Reset Button */}
      <group position={[-42, 2.1, -33]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[5.8, 2.2, 5.8]} />
          <meshPhysicalMaterial color="#cbd5e1" metalness={0.85} roughness={0.26} />
        </mesh>
        <mesh castShadow position={[0, 1.45, 0]}>
          <cylinderGeometry args={[1.55, 1.65, 1.2, 18]} />
          <meshPhysicalMaterial color="#ef4444" roughness={0.45} />
        </mesh>
      </group>

      {/* ICSP 2x3 Programming Header */}
      <group position={[43, 2.6, 2]}>
        <mesh castShadow receiveShadow position={[0, -0.8, 0]}>
          <boxGeometry args={[6.4, 2.2, 8.6]} />
          <meshPhysicalMaterial color="#0f172a" roughness={0.75} />
        </mesh>
        {[-1.5, 1.5].map((x) =>
          [-2.5, 0, 2.5].map((z) => (
            <mesh key={`icsp_${x}_${z}`} castShadow position={[x, 1.5, z]}>
              <cylinderGeometry args={[0.36, 0.36, 5.5, 10]} />
              <meshPhysicalMaterial color="#fbbf24" metalness={0.92} roughness={0.2} />
            </mesh>
          ))
        )}
      </group>
    </group>
  );
}

function ESP32_CAM3D({ isPCB }: { isPCB?: boolean }) {
  const w = 43.2; // 27 * 1.6
  const l = 64; // 40 * 1.6
  return (
    <group position={[0, 1.5, 0]}>
      {/* PCB - Dark almost black */}
      <mesh castShadow receiveShadow>
         <boxGeometry args={[w, 1.5, l]} />
         <meshPhysicalMaterial color="#111827" roughness={0.8} />
      </mesh>
      
      {/* Metal Shield (ESP32-S) */}
      <group position={[0, 3, l/2 - 15]}>
        <mesh castShadow receiveShadow>
           <boxGeometry args={[w - 12, 3, 16]} />
           <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
        </mesh>
        <Text position={[0, 1.6, 2]} rotation={[-Math.PI/2, 0, 0]} fontSize={2} color="#334155" anchorX="center" anchorY="middle">
           ESP32-S
        </Text>
        <Text position={[0, 1.6, -4]} rotation={[-Math.PI/2, 0, 0]} fontSize={1} color="#334155" anchorX="center" anchorY="middle">
           Ai-Thinker
        </Text>
        {/* Antenna Trace Area */}
        <mesh castShadow receiveShadow position={[0, -0.5, 12]}>
           <boxGeometry args={[w - 12, 1, 6]} />
           <meshPhysicalMaterial color="#020617" />
        </mesh>
        {/* Zig zag trace (Gold) */}
        <group position={[0, 0.01, 12]}>
          {[[-4,0], [-2,0], [0,0], [2,0], [4,0]].map((pos, i) => (
            <mesh key={i} castShadow receiveShadow position={[pos[0], 0, 0]}>
              <boxGeometry args={[1, 0.1, 4]} />
              <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.3} />
            </mesh>
          ))}
          <mesh castShadow receiveShadow position={[-3, 0, 2]}>
            <boxGeometry args={[2, 0.1, 1]} />
            <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.3} />
          </mesh>
          <mesh castShadow receiveShadow position={[-1, 0, -2]}>
            <boxGeometry args={[2, 0.1, 1]} />
            <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.3} />
          </mesh>
          <mesh castShadow receiveShadow position={[1, 0, 2]}>
            <boxGeometry args={[2, 0.1, 1]} />
            <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.3} />
          </mesh>
          <mesh castShadow receiveShadow position={[3, 0, -2]}>
            <boxGeometry args={[2, 0.1, 1]} />
            <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.3} />
          </mesh>
        </group>
      </group>

      {/* OV2640 Camera Module */}
      <group position={[0, 3, -4]}>
        {/* Camera Base/Socket */}
        <mesh castShadow receiveShadow>
           <boxGeometry args={[16, 2, 16]} />
           <meshPhysicalMaterial color="#1f2937" />
        </mesh>
        {/* Camera Lens Barrel (Silver) */}
        <mesh castShadow receiveShadow position={[0, 2, 0]}>
           <cylinderGeometry args={[5, 5, 2.5, 32]} />
           <meshPhysicalMaterial color="#cbd5e1" metalness={0.8} roughness={0.4} />
        </mesh>
        {/* Lens Inner Ring (Black) */}
        <mesh castShadow receiveShadow position={[0, 3.3, 0]}>
           <cylinderGeometry args={[4, 4, 0.2, 32]} />
           <meshPhysicalMaterial color="#111" />
        </mesh>
        {/* Lens Glass (Reflective) */}
        <mesh castShadow receiveShadow position={[0, 3.35, 0]}>
           <cylinderGeometry args={[2.5, 2.5, 0.2, 32]} />
           <meshPhysicalMaterial color="#020617" roughness={0.1} clearcoat={1.0} />
        </mesh>
        {/* Orange FPC Ribbon */}
        <mesh castShadow receiveShadow position={[0, -0.5, 10]}>
           <boxGeometry args={[10, 0.2, 6]} />
           <meshPhysicalMaterial color="#d97706" roughness={0.5} />
        </mesh>
      </group>

      {/* Flash LED (High-power SMD LED) */}
      <group position={[0, 2, -22]}>
        <mesh castShadow receiveShadow>
           <boxGeometry args={[8, 1, 8]} />
           <meshPhysicalMaterial color="#f8fafc" />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 0.6, 0]}>
           <cylinderGeometry args={[3, 3, 0.2, 16]} />
           <meshPhysicalMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={0.2} />
        </mesh>
      </group>

      {/* MicroSD Card Slot */}
      <mesh castShadow receiveShadow position={[0, -1.5, 8]} rotation={[0, 0, Math.PI]}>
         <boxGeometry args={[22, 1.2, 25]} />
         <meshPhysicalMaterial color="#cbd5e1" metalness={0.9} roughness={0.4} />
      </mesh>
      {/* MicroSD Card inserted */}
      <mesh castShadow receiveShadow position={[0, -1.5, 23]} rotation={[0, 0, Math.PI]}>
         <boxGeometry args={[18, 0.5, 8]} />
         <meshPhysicalMaterial color="#111" />
      </mesh>

      {/* Header Pins */}
      {!isPCB && Array.from({length: 8}).map((_, i) => {
        const z = -14 + i * 4;
        return (
          <group key={i}>
            <mesh castShadow receiveShadow position={[-19.4, -6, z]}>
               <cylinderGeometry args={[0.4, 0.4, 12]} />
               <meshPhysicalMaterial color="#e2e8f0" metalness={0.9} roughness={0.25} clearcoat={0.4} />
            </mesh>
            <mesh castShadow receiveShadow position={[19.4, -6, z]}>
               <cylinderGeometry args={[0.4, 0.4, 12]} />
               <meshPhysicalMaterial color="#e2e8f0" metalness={0.9} roughness={0.25} clearcoat={0.4} />
            </mesh>
          </group>
        )
      })}
    </group>
  );
}

function RaspberryPi3D({ isPCB }: { isPCB?: boolean }) {
  const w = 85 * 1.6;
  const l = 56 * 1.6;
  const holes: [number, number][] = [
    [-w / 2 + 6, -l / 2 + 6],
    [w / 2 - 22, -l / 2 + 6],
    [-w / 2 + 6, l / 2 - 6],
    [w / 2 - 22, l / 2 - 6],
  ];
  return (
    <group position={[0, isPCB ? 1.5 : 2, 0]}>
      {/* Emerald Raspberry Pi PCB */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, 1.8, l]} />
        <meshPhysicalMaterial color="#15803d" roughness={0.62} metalness={0.08} clearcoat={0.22} />
      </mesh>

      {/* Gold-Plated Mounting Holes */}
      {holes.map(([hx, hz], idx) => (
        <group key={`rpi_h_${idx}`} position={[hx, 0.05, hz]}>
          <mesh>
            <cylinderGeometry args={[3.8, 3.8, 1.9, 20]} />
            <meshPhysicalMaterial color="#fbbf24" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[2.1, 2.1, 2.02, 20]} />
            <meshPhysicalMaterial color="#0f172a" roughness={0.95} />
          </mesh>
        </group>
      ))}

      {/* Broadcom BCM2711 SoC Heatspreader */}
      <group position={[-4, 1.7, 3]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[17, 1.6, 17]} />
          <meshPhysicalMaterial color="#111827" roughness={0.7} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 1.0, 0]}>
          <boxGeometry args={[14.5, 0.7, 14.5]} />
          <meshPhysicalMaterial color="#cbd5e1" metalness={0.92} roughness={0.22} clearcoat={0.4} />
        </mesh>
        <Text position={[0, 1.42, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.0} color="#1e293b" anchorX="center" anchorY="middle">
          BROADCOM
        </Text>
      </group>

      {/* LPDDR4 RAM Package */}
      <mesh castShadow receiveShadow position={[16, 1.7, 3]}>
        <boxGeometry args={[12, 1.4, 15]} />
        <meshPhysicalMaterial color="#0f172a" roughness={0.68} />
      </mesh>

      {/* Wi-Fi / Bluetooth Metal RF Shield */}
      <group position={[-w / 2 + 23, 2.3, l / 2 - 22]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[16, 2.8, 14]} />
          <meshPhysicalMaterial color="#e2e8f0" metalness={0.92} roughness={0.24} />
        </mesh>
        <mesh position={[0, 1.46, 0]}>
          <cylinderGeometry args={[3.4, 3.4, 0.14, 20]} />
          <meshPhysicalMaterial color="#94a3b8" metalness={0.85} roughness={0.3} />
        </mesh>
        <Text position={[0, 1.56, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={1.6} color="#475569" anchorX="center" anchorY="middle">
          WiFi/BT
        </Text>
      </group>

      <Text position={[0, 1.02, 24]} rotation={[-Math.PI / 2, 0, 0]} fontSize={4.2} color="#f8fafc" anchorX="center" anchorY="middle">
        Raspberry Pi
      </Text>

      {/* Ethernet RJ45 Cage with dark port opening */}
      <group position={[w / 2 - 8, 7.2, l / 2 - 15]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[21, 13.5, 16]} />
          <meshPhysicalMaterial color="#cbd5e1" metalness={0.94} roughness={0.22} clearcoat={0.45} />
        </mesh>
        <mesh position={[10.55, -1.2, 0]}>
          <boxGeometry args={[0.25, 8.8, 12.2]} />
          <meshPhysicalMaterial color="#09090b" roughness={0.92} />
        </mesh>
        {/* Amber & Green Link LEDs */}
        <mesh position={[10.6, 4.8, -5.5]}><boxGeometry args={[0.3, 1.4, 2.2]} /><meshPhysicalMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.8} /></mesh>
        <mesh position={[10.6, 4.8, 5.5]}><boxGeometry args={[0.3, 1.4, 2.2]} /><meshPhysicalMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.7} /></mesh>
      </group>

      {/* Dual USB 3.0 Stack (Blue tongues) */}
      <group position={[w / 2 - 8, 7.8, l / 2 - 36]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[19, 15.2, 14]} />
          <meshPhysicalMaterial color="#cbd5e1" metalness={0.94} roughness={0.22} clearcoat={0.45} />
        </mesh>
        <mesh position={[9.55, 3.2, 0]}><boxGeometry args={[0.25, 4.8, 11.4]} /><meshPhysicalMaterial color="#09090b" roughness={0.9} /></mesh>
        <mesh position={[9.55, -3.2, 0]}><boxGeometry args={[0.25, 4.8, 11.4]} /><meshPhysicalMaterial color="#09090b" roughness={0.9} /></mesh>
        <mesh position={[9.1, 3.9, 0]}><boxGeometry args={[1.0, 1.3, 9.8]} /><meshPhysicalMaterial color="#2563eb" roughness={0.4} /></mesh>
        <mesh position={[9.1, -2.5, 0]}><boxGeometry args={[1.0, 1.3, 9.8]} /><meshPhysicalMaterial color="#2563eb" roughness={0.4} /></mesh>
      </group>

      {/* Dual USB 2.0 Stack (Black tongues) */}
      <group position={[w / 2 - 8, 7.8, l / 2 - 55]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[19, 15.2, 14]} />
          <meshPhysicalMaterial color="#cbd5e1" metalness={0.94} roughness={0.22} clearcoat={0.45} />
        </mesh>
        <mesh position={[9.55, 3.2, 0]}><boxGeometry args={[0.25, 4.8, 11.4]} /><meshPhysicalMaterial color="#09090b" roughness={0.9} /></mesh>
        <mesh position={[9.55, -3.2, 0]}><boxGeometry args={[0.25, 4.8, 11.4]} /><meshPhysicalMaterial color="#09090b" roughness={0.9} /></mesh>
        <mesh position={[9.1, 3.9, 0]}><boxGeometry args={[1.0, 1.3, 9.8]} /><meshPhysicalMaterial color="#1f2937" roughness={0.5} /></mesh>
        <mesh position={[9.1, -2.5, 0]}><boxGeometry args={[1.0, 1.3, 9.8]} /><meshPhysicalMaterial color="#1f2937" roughness={0.5} /></mesh>
      </group>

      {/* Side Edge Ports: USB-C Power, 2x Micro-HDMI, 3.5mm Audio */}
      <mesh castShadow receiveShadow position={[-w / 2 + 16, 2.2, l / 2 - 2]}>
        <boxGeometry args={[9.5, 3.2, 7.5]} />
        <meshPhysicalMaterial color="#e2e8f0" metalness={0.94} roughness={0.22} />
      </mesh>
      <mesh castShadow receiveShadow position={[-w / 2 + 34, 2.0, l / 2 - 2]}>
        <boxGeometry args={[7.2, 2.8, 6.5]} />
        <meshPhysicalMaterial color="#e2e8f0" metalness={0.94} roughness={0.22} />
      </mesh>
      <mesh castShadow receiveShadow position={[-w / 2 + 48, 2.0, l / 2 - 2]}>
        <boxGeometry args={[7.2, 2.8, 6.5]} />
        <meshPhysicalMaterial color="#e2e8f0" metalness={0.94} roughness={0.22} />
      </mesh>
      <group position={[-w / 2 + 65, 3.2, l / 2 - 4]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[7.5, 5.8, 10]} />
          <meshPhysicalMaterial color="#111827" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0, 5.4]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[2.5, 2.5, 2.6, 18]} />
          <meshPhysicalMaterial color="#cbd5e1" metalness={0.9} roughness={0.25} />
        </mesh>
      </group>

      {/* CSI Camera & DSI Display Ribbon Slots */}
      <group position={[-w / 2 + 5, 2.4, 2]}>
        <mesh castShadow receiveShadow><boxGeometry args={[4.2, 4.4, 22]} /><meshPhysicalMaterial color="#f8fafc" roughness={0.5} /></mesh>
        <mesh position={[0, 2.2, 0]}><boxGeometry args={[2.6, 1.0, 20]} /><meshPhysicalMaterial color="#1e293b" roughness={0.65} /></mesh>
      </group>
      <group position={[w / 2 - 42, 2.4, l / 2 - 15]}>
        <mesh castShadow receiveShadow><boxGeometry args={[4.2, 4.4, 22]} /><meshPhysicalMaterial color="#f8fafc" roughness={0.5} /></mesh>
        <mesh position={[0, 2.2, 0]}><boxGeometry args={[2.6, 1.0, 20]} /><meshPhysicalMaterial color="#1e293b" roughness={0.65} /></mesh>
      </group>

      {/* Color-Coded 40-Pin GPIO Header Plastic Base */}
      <mesh castShadow receiveShadow position={[-15.5, 2.6, -l / 2 + 7.5]}>
        <boxGeometry args={[102, 2.4, 10.6]} />
        <meshPhysicalMaterial color="#0f172a" roughness={0.65} />
      </mesh>
      {/* Accent Color Stripe for 3.3V / 5V / GND Orientation */}
      <mesh position={[-63, 3.85, -l / 2 + 5]}>
        <boxGeometry args={[3.2, 0.2, 3.2]} />
        <meshPhysicalMaterial color="#f97316" roughness={0.5} />
      </mesh>
      <mesh position={[-63, 3.85, -l / 2 + 10]}>
        <boxGeometry args={[3.2, 0.2, 3.2]} />
        <meshPhysicalMaterial color="#ef4444" roughness={0.5} />
      </mesh>

      {/* 40 Gold GPIO Pins aligned cleanly to pinmap (-63 + i*5, z=-40 / -35) */}
      {Array.from({ length: 20 }).map((_, i) => {
        const x = -63 + i * 5;
        return (
          <group key={i}>
            <mesh castShadow position={[x, 6.2, -l / 2 + 5]}>
              <boxGeometry args={[0.72, 6.8, 0.72]} />
              <meshPhysicalMaterial color="#fbbf24" metalness={0.92} roughness={0.2} />
            </mesh>
            <mesh castShadow position={[x, 6.2, -l / 2 + 10]}>
              <boxGeometry args={[0.72, 6.8, 0.72]} />
              <meshPhysicalMaterial color="#fbbf24" metalness={0.92} roughness={0.2} />
            </mesh>
            {!isPCB && (
              <>
                <mesh castShadow position={[x, -6, -l / 2 + 5]}>
                  <cylinderGeometry args={[0.38, 0.38, 8, 8]} />
                  <meshPhysicalMaterial color="#fbbf24" metalness={0.9} roughness={0.26} />
                </mesh>
                <mesh castShadow position={[x, -6, -l / 2 + 10]}>
                  <cylinderGeometry args={[0.38, 0.38, 8, 8]} />
                  <meshPhysicalMaterial color="#fbbf24" metalness={0.9} roughness={0.26} />
                </mesh>
              </>
            )}
          </group>
        );
      })}

      {/* Micro SD Slot (Underside) */}
      <mesh castShadow receiveShadow position={[-w / 2 + 8, -1.2, 0]}>
        <boxGeometry args={[16, 2.0, 14]} />
        <meshPhysicalMaterial color="#94a3b8" metalness={0.9} roughness={0.28} />
      </mesh>
      <mesh castShadow receiveShadow position={[-w / 2 - 2, -1.2, 0]}>
        <boxGeometry args={[10, 0.6, 11]} />
        <meshPhysicalMaterial color="#111827" roughness={0.7} />
      </mesh>
    </group>
  );
}


function STM32BluePill3D({ isPCB }: { isPCB?: boolean }) {
  const w = 22 * 1.6;
  const l = 53 * 1.6;
  return (
    <group position={[0, isPCB ? 1.5 : 2, 0]}>
      {/* PCB */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, 1.5, l]} />
        <meshPhysicalMaterial color="#1d4ed8" roughness={0.8} />
      </mesh>
      
      {/* STM32 Microcontroller (LQFP48) - Rotated 45 degrees */}
      <group position={[0, 1.5, 5]}>
        <mesh castShadow receiveShadow rotation={[0, Math.PI / 4, 0]}>
          <boxGeometry args={[10, 1.2, 10]} />
          <meshPhysicalMaterial color="#111827" />
        </mesh>
        {/* Dimple */}
        <mesh castShadow receiveShadow position={[-3, 0.6, 0]} rotation={[0, Math.PI / 4, 0]}>
          <cylinderGeometry args={[0.5, 0.5, 0.2]} />
          <meshPhysicalMaterial color="#111" />
        </mesh>
        <Text position={[0, 0.61, 0]} rotation={[-Math.PI/2, 0, Math.PI / 4]} fontSize={1.6} color="#94a3b8">STM32</Text>
      </group>

      {/* Micro USB Port */}
      <group position={[0, 2.5, -l/2 + 4]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[8, 3.5, 6]} />
          <meshPhysicalMaterial color="#d1d5db" metalness={0.9} roughness={0.3} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 0, -2]}>
          <boxGeometry args={[5, 1, 4]} />
          <meshPhysicalMaterial color="#111" />
        </mesh>
      </group>

      {/* Reset Button */}
      <mesh castShadow receiveShadow position={[0, 1.5, -l/2 + 15]}>
        <boxGeometry args={[4, 1.5, 4]} />
        <meshPhysicalMaterial color="#e2e8f0" metalness={0.8} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 2.5, -l/2 + 15]}>
        <cylinderGeometry args={[1, 1, 0.5]} />
        <meshPhysicalMaterial color="#ef4444" />
      </mesh>

      {/* Crystals */}
      {/* 8MHz Crystal */}
      <mesh castShadow receiveShadow position={[8, 2, -l/2 + 15]} rotation={[0, 0, Math.PI/2]}>
        <cylinderGeometry args={[1.5, 1.5, 4, 16]} />
        <meshPhysicalMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
      </mesh>
      {/* 32.768kHz Crystal */}
      <mesh castShadow receiveShadow position={[8, 1.5, -l/2 + 22]} rotation={[0, 0, Math.PI/2]}>
        <cylinderGeometry args={[0.8, 0.8, 3, 16]} />
        <meshPhysicalMaterial color="#111" metalness={0.5} />
      </mesh>

      {/* BOOT0 / BOOT1 Jumpers */}
      <group position={[-8, 2, -l/2 + 28]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[4, 1, 8]} />
          <meshPhysicalMaterial color="#eab308" />
        </mesh>
        {/* Jumper Cap 1 */}
        <mesh castShadow receiveShadow position={[0, 2, -2]}>
          <boxGeometry args={[2, 3, 3]} />
          <meshPhysicalMaterial color="#111" />
        </mesh>
        {/* Jumper Cap 2 */}
        <mesh castShadow receiveShadow position={[0, 2, 2]}>
          <boxGeometry args={[2, 3, 3]} />
          <meshPhysicalMaterial color="#111" />
        </mesh>
      </group>

      {/* ST-Link Header (4 pins at bottom edge) */}
      <group position={[0, 2, l/2 - 2]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[16, 2, 2.5]} />
          <meshPhysicalMaterial color="#111" />
        </mesh>
        {Array.from({length: 4}).map((_, i) => (
          <mesh key={i} castShadow receiveShadow position={[-6 + i * 4, 2, 0]}>
            <cylinderGeometry args={[0.3, 0.3, 4]} />
            <meshPhysicalMaterial color="#e2e8f0" metalness={0.9} />
          </mesh>
        ))}
      </group>

      {/* Power LED (Red) & User LED PC13 (Green) */}
      <mesh castShadow receiveShadow position={[-6, 1.5, -l/2 + 10]}>
        <boxGeometry args={[1.5, 0.5, 2.5]} />
        <meshPhysicalMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.5} />
      </mesh>
      <mesh castShadow receiveShadow position={[-6, 1.5, -l/2 + 15]}>
        <boxGeometry args={[1.5, 0.5, 2.5]} />
        <meshPhysicalMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.2} />
      </mesh>

      {/* Side Pin Headers */}
      {/* Plastic Bases */}
      <mesh castShadow receiveShadow position={[-w/2 + 3, 1.5, 0.6]}>
        <boxGeometry args={[2.5, 2, 20 * 4]} />
        <meshPhysicalMaterial color="#eab308" />
      </mesh>
      <mesh castShadow receiveShadow position={[w/2 - 3, 1.5, 0.6]}>
        <boxGeometry args={[2.5, 2, 20 * 4]} />
        <meshPhysicalMaterial color="#eab308" />
      </mesh>

      {Array.from({length: 20}).map((_, i) => (
        <group key={i}>
          {/* Left Pins */}
          <mesh castShadow receiveShadow position={[-w/2 + 3, 4, -l/2 + 5 + i * 4]}>
             <cylinderGeometry args={[0.3, 0.3, 4]} />
             <meshPhysicalMaterial color="#e2e8f0" metalness={0.9} roughness={0.25} />
          </mesh>
          {!isPCB && (
            <mesh castShadow receiveShadow position={[-w/2 + 3, -6, -l/2 + 5 + i * 4]}>
               <cylinderGeometry args={[0.3, 0.3, 8]} />
               <meshPhysicalMaterial color="#e2e8f0" metalness={0.9} roughness={0.25} />
            </mesh>
          )}

          {/* Right Pins */}
          <mesh castShadow receiveShadow position={[w/2 - 3, 4, -l/2 + 5 + i * 4]}>
             <cylinderGeometry args={[0.3, 0.3, 4]} />
             <meshPhysicalMaterial color="#e2e8f0" metalness={0.9} roughness={0.25} />
          </mesh>
          {!isPCB && (
            <mesh castShadow receiveShadow position={[w/2 - 3, -6, -l/2 + 5 + i * 4]}>
               <cylinderGeometry args={[0.3, 0.3, 8]} />
               <meshPhysicalMaterial color="#e2e8f0" metalness={0.9} roughness={0.25} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

function LDR3D({ isPCB }: { isPCB?: boolean }) {
  return (
    <group position={[0, isPCB ? 1.5 : 4, 0]}>
      {/* Leads */}
      <mesh castShadow receiveShadow position={[-5, isPCB ? -1 : -4, 0]}>
         <cylinderGeometry args={[0.4, 0.4, isPCB ? 4 : 8]} />
         <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} />
      </mesh>
      <mesh castShadow receiveShadow position={[5, isPCB ? -1 : -4, 0]}>
         <cylinderGeometry args={[0.4, 0.4, isPCB ? 4 : 8]} />
         <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} />
      </mesh>
      
      {/* Ceramic Base */}
      <mesh castShadow receiveShadow position={[0, 0, 0]}>
         <cylinderGeometry args={[7, 7, 1.5, 32]} />
         <meshPhysicalMaterial color="#fef08a" roughness={0.9} />
      </mesh>
      
      {/* CdS Track (Snake pattern representation) */}
      <mesh castShadow receiveShadow position={[0, 0.8, 0]}>
         <cylinderGeometry args={[5, 5, 0.2, 32]} />
         <meshPhysicalMaterial color="#d97706" roughness={0.4} />
      </mesh>
      {/* Track cutouts to make zigzag */}
      <mesh castShadow receiveShadow position={[0, 0.85, 1.5]}>
         <boxGeometry args={[8, 0.2, 0.5]} />
         <meshPhysicalMaterial color="#fef08a" roughness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 0.85, -1.5]}>
         <boxGeometry args={[8, 0.2, 0.5]} />
         <meshPhysicalMaterial color="#fef08a" roughness={0.9} />
      </mesh>
      
      {/* Clear Epoxy Coating (iOS WebGL-safe) */}
      <mesh renderOrder={2} position={[0, 1, 0]}>
         <cylinderGeometry args={[7.2, 7.2, 2.5, 28]} />
         <meshPhysicalMaterial color="#ffffff" opacity={0.34} transparent roughness={0.08} clearcoat={1} depthWrite={false} />
      </mesh>
    </group>
  );
}

function CR20323D({ isPCB }: { isPCB?: boolean }) {
  return (
    <group position={[0, isPCB ? 1.5 : 2, 0]}>
      <mesh castShadow receiveShadow position={[-10, isPCB ? -1 : -2, 0]}>
         <cylinderGeometry args={[0.4, 0.4, isPCB ? 4 : 6]} />
         <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} />
      </mesh>
      <mesh castShadow receiveShadow position={[10, isPCB ? -1 : -2, 0]}>
         <cylinderGeometry args={[0.4, 0.4, isPCB ? 4 : 6]} />
         <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 10, 0]} rotation={[Math.PI/2, 0, 0]}>
         <cylinderGeometry args={[10, 10, 2, 32]} />
         <meshPhysicalMaterial color="#d1d5db" metalness={0.9} />
      </mesh>
    </group>
  );
}
function ESP32_3D({ isPCB, isS3 = false }: { isPCB?: boolean, isS3?: boolean }) {
  // ESP32 DevKit V1 typically 30 pins, ~ 52x28 mm
  const w = 28 * 1.6;
  const l = 52 * 1.6;
  return (
    <group position={[0, 1.5, 0]}>
      {/* PCB */}
      <mesh castShadow receiveShadow>
         <boxGeometry args={[w, 1.5, l]} />
         <meshPhysicalMaterial color="#111827" roughness={0.8} />
      </mesh>
      
      {/* Module Base PCB (Green/Blue/Black under shield) */}
      <mesh castShadow receiveShadow position={[0, 1.5, 15]}>
         <boxGeometry args={[w - 10, 1.6, 26]} />
         <meshPhysicalMaterial color="#1e293b" />
      </mesh>
      
      {/* Metal Shield */}
      <mesh castShadow receiveShadow position={[0, 3, 15]}>
         <boxGeometry args={[w - 12, 3, 24]} />
         <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
      </mesh>
      {/* Shield Dimples */}
      <mesh castShadow receiveShadow position={[-w/2 + 8, 4.5, 10]}>
         <cylinderGeometry args={[0.8, 0.8, 0.2]} />
         <meshPhysicalMaterial color="#94a3b8" metalness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow position={[w/2 - 8, 4.5, 10]}>
         <cylinderGeometry args={[0.8, 0.8, 0.2]} />
         <meshPhysicalMaterial color="#94a3b8" metalness={0.9} />
      </mesh>
      
      <Text position={[0, 4.6, 17]} rotation={[-Math.PI/2, 0, 0]} fontSize={2.5} color="#334155" anchorX="center" anchorY="middle">
         {isS3 ? "ESP32-S3-WROOM" : "ESP32-WROOM-32"}
      </Text>
      <Text position={[0, 4.6, 12]} rotation={[-Math.PI/2, 0, 0]} fontSize={1.2} color="#334155" anchorX="center" anchorY="middle">
         ESPRESSIF
      </Text>

      {/* Antenna Trace Area */}
      <mesh castShadow receiveShadow position={[0, 2, 35]}>
         <boxGeometry args={[w - 12, 1, 8]} />
         <meshPhysicalMaterial color="#020617" />
      </mesh>
      {/* Zig zag trace (Gold) */}
      <group position={[0, 2.51, 35]}>
         <mesh castShadow receiveShadow position={[-5, 0, 0]}>
           <boxGeometry args={[1, 0.1, 5]} />
           <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.3} />
         </mesh>
         <mesh castShadow receiveShadow position={[-2, 0, 0]}>
           <boxGeometry args={[1, 0.1, 5]} />
           <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.3} />
         </mesh>
         <mesh castShadow receiveShadow position={[1, 0, 0]}>
           <boxGeometry args={[1, 0.1, 5]} />
           <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.3} />
         </mesh>
         <mesh castShadow receiveShadow position={[4, 0, 0]}>
           <boxGeometry args={[1, 0.1, 5]} />
           <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.3} />
         </mesh>
         {/* Connecting horizontal bits */}
         <mesh castShadow receiveShadow position={[-3.5, 0, 2.5]}>
           <boxGeometry args={[3, 0.1, 1]} />
           <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.3} />
         </mesh>
         <mesh castShadow receiveShadow position={[-0.5, 0, -2.5]}>
           <boxGeometry args={[3, 0.1, 1]} />
           <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.3} />
         </mesh>
         <mesh castShadow receiveShadow position={[2.5, 0, 2.5]}>
           <boxGeometry args={[3, 0.1, 1]} />
           <meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.3} />
         </mesh>
      </group>

      {/* USB Port (Micro or Type-C) */}
      <group position={[0, 2.5, -l/2 + 2]}>
        <mesh castShadow receiveShadow>
           <boxGeometry args={[10, 3, 7]} />
           <meshPhysicalMaterial color="#cbd5e1" metalness={0.9} />
        </mesh>
        <mesh position={[0, 0, -3.6]}>
           <boxGeometry args={[8, 1, 0.2]} />
           <meshPhysicalMaterial color="#111" />
        </mesh>
      </group>
      
      {/* USB-to-UART chip (CP2102 or CH340) */}
      <mesh castShadow receiveShadow position={[0, 1.5, -l/2 + 15]}>
         <boxGeometry args={[5, 1, 5]} />
         <meshPhysicalMaterial color="#1f2937" />
      </mesh>

      {/* AMS1117 3.3V Regulator */}
      <mesh castShadow receiveShadow position={[-10, 1.5, -l/2 + 10]}>
         <boxGeometry args={[4, 1, 6]} />
         <meshPhysicalMaterial color="#1f2937" />
      </mesh>
      
      {/* Buttons EN / BOOT */}
      <group position={[-12, 1.5, -l/2 + 20]}>
        <mesh castShadow receiveShadow position={[0, 1, 0]}>
           <boxGeometry args={[4, 1.5, 5]} />
           <meshPhysicalMaterial color="#cbd5e1" metalness={0.8} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 2, 0]}>
           <cylinderGeometry args={[1, 1, 0.5]} />
           <meshPhysicalMaterial color="#111" />
        </mesh>
      </group>

      <group position={[12, 1.5, -l/2 + 20]}>
        <mesh castShadow receiveShadow position={[0, 1, 0]}>
           <boxGeometry args={[4, 1.5, 5]} />
           <meshPhysicalMaterial color="#cbd5e1" metalness={0.8} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 2, 0]}>
           <cylinderGeometry args={[1, 1, 0.5]} />
           <meshPhysicalMaterial color="#111" />
        </mesh>
      </group>

      {/* Headers (Black Plastic) */}
      <mesh castShadow receiveShadow position={[-w/2 + 3, 3, 0]}>
         <boxGeometry args={[4, 4, l - 4]} />
         <meshPhysicalMaterial color="#111" />
      </mesh>
      <mesh castShadow receiveShadow position={[w/2 - 3, 3, 0]}>
         <boxGeometry args={[4, 4, l - 4]} />
         <meshPhysicalMaterial color="#111" />
      </mesh>
      
      {/* Pins sticking up/down */}
      {Array.from({length: isS3 ? 22 : 15}).map((_, i) => {
        const pinCount = isS3 ? 22 : 15;
        const spacing = 4;
        const offset = isS3 ? -42 : -28;
        const z = offset + i * spacing;
        
        return (
          <group key={i}>
            {!isPCB && (
              <mesh castShadow receiveShadow position={[-19.4, -4, z]}>
                 <cylinderGeometry args={[0.4, 0.4, 10]} />
                 <meshPhysicalMaterial color="#e2e8f0" metalness={0.9} roughness={0.25} />
              </mesh>
            )}
            <Text position={[-w/2 + 8, 5, z]} rotation={[-Math.PI/2, 0, 0]} fontSize={2} color="#fff">
               {isS3 ? (mcuLabels.esp32s3 ? mcuLabels.esp32s3[i] : '') : (mcuLabels.esp32 ? mcuLabels.esp32[i] : '')}
            </Text>
            
            {!isPCB && (
              <mesh castShadow receiveShadow position={[19.4, -4, z]}>
                 <cylinderGeometry args={[0.4, 0.4, 10]} />
                 <meshPhysicalMaterial color="#e2e8f0" metalness={0.9} roughness={0.25} />
              </mesh>
            )}
            <Text position={[w/2 - 8, 5, z]} rotation={[-Math.PI/2, 0, 0]} fontSize={2} color="#fff">
               {isS3 ? (mcuLabels.esp32s3 ? mcuLabels.esp32s3[i + 22] : '') : (mcuLabels.esp32 ? mcuLabels.esp32[i + 15] : '')}
            </Text>
          </group>
        );
      })}
    </group>
  );
}

function OLED3D({ isActive, isBroken }: { isActive?: boolean, isBroken?: boolean }) {
  return <OLED3DInner isActive={isActive} isBroken={isBroken} />;
}
function OLED3DInner({ isActive, isBroken }: { isActive?: boolean, isBroken?: boolean }) {
  const powered = Boolean(isActive) && !Boolean(isBroken);
  const screenTexture = useOledCanvasTexture(Boolean(isActive), Boolean(isBroken));

  return (
    <group position={[0, 2, 0]} scale={[1.25, 1.25, 1.25]}>
      {/* PCB - Dark Blue */}
      <mesh castShadow receiveShadow>
         <boxGeometry args={[28, 1.6, 28]} />
         <meshPhysicalMaterial color="#0c2d5e" roughness={0.62} metalness={0.1} clearcoat={0.2} />
      </mesh>

      {/* Corner Brass Mounting Holes */}
      {[[-11.8, -11.8], [11.8, -11.8], [-11.8, 11.8], [11.8, 11.8]].map((pos, i) => (
        <mesh key={i} position={[pos[0], 0.1, pos[1]]}>
          <cylinderGeometry args={[1.5, 1.5, 1.9, 16]} />
          <meshStandardMaterial color="#d97706" metalness={0.8} roughness={0.28} />
        </mesh>
      ))}

      {/* Pins Header */}
      <mesh castShadow receiveShadow position={[0, 2.2, -9.6]}>
         <boxGeometry args={[16, 2.8, 2.2]} />
         <meshStandardMaterial color="#0f172a" roughness={0.75} />
      </mesh>
      {[-6, -2, 2, 6].map((x, idx) => (
        <mesh castShadow receiveShadow key={idx} position={[x, -1.8, -9.6]}>
           <cylinderGeometry args={[0.36, 0.36, 10, 10]} />
           <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
        </mesh>
      ))}
      <Text position={[-6, 1.0, -7.2]} rotation={[-Math.PI/2, 0, 0]} fontSize={1.05} color="#fff">GND</Text>
      <Text position={[-2, 1.0, -7.2]} rotation={[-Math.PI/2, 0, 0]} fontSize={1.05} color="#f87171">VCC</Text>
      <Text position={[2, 1.0, -7.2]} rotation={[-Math.PI/2, 0, 0]} fontSize={1.05} color="#facc15">SCL</Text>
      <Text position={[6, 1.0, -7.2]} rotation={[-Math.PI/2, 0, 0]} fontSize={1.05} color="#38bdf8">SDA</Text>

      {/* OLED Glass Bezel */}
      <mesh castShadow receiveShadow position={[0, 1.5, 0.8]}>
         <boxGeometry args={[26.5, 1.8, 16]} />
         <meshPhysicalMaterial color="#020617" roughness={0.1} clearcoat={1.0} clearcoatRoughness={0.08} />
      </mesh>

      {/* Amber FPC Ribbon at bottom */}
      <mesh castShadow receiveShadow position={[0, 1.4, 9.6]}>
         <boxGeometry args={[12, 0.35, 3.6]} />
         <meshStandardMaterial color="#b45309" roughness={0.5} metalness={0.25} />
      </mesh>

      {/* Live Programmable 128x64 Canvas Screen */}
      <mesh position={[0, 2.48, 0.8]} rotation={[-Math.PI / 2, 0, 0]}>
         <planeGeometry args={[24, 12]} />
         <meshStandardMaterial
           map={screenTexture}
           emissive="#ffffff"
           emissiveMap={screenTexture}
           emissiveIntensity={powered ? 1.4 : 0.08}
           roughness={0.18}
           metalness={0.05}
         />
      </mesh>
    </group>
  );
}
function NTC3D({ isPCB }: { isPCB?: boolean }) {
  return <NTC3DInner isPCB={isPCB} />;
}

function NTC3DInner({ isPCB }: { isPCB?: boolean }) {
  return (
    <group position={[0, isPCB ? 1.5 : 3.5, 0]}>
      {/* Horizontal/Bent Leads matching exact pinmap (-15, 0) & (15, 0) */}
      <mesh castShadow receiveShadow position={[-15, isPCB ? -1.2 : -3.5, 0]}>
        <cylinderGeometry args={[0.45, 0.45, isPCB ? 3.5 : 7, 12]} />
        <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} clearcoat={0.5} />
      </mesh>
      <mesh castShadow receiveShadow position={[15, isPCB ? -1.2 : -3.5, 0]}>
        <cylinderGeometry args={[0.45, 0.45, isPCB ? 3.5 : 7, 12]} />
        <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} clearcoat={0.5} />
      </mesh>
      {/* Bent shoulders into bead */}
      <mesh castShadow receiveShadow position={[-9.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.45, 0.45, 11.5, 12]} />
        <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
      </mesh>
      <mesh castShadow receiveShadow position={[9.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.45, 0.45, 11.5, 12]} />
        <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
      </mesh>
      {/* Glossy Epoxy Thermistor Disc */}
      <mesh castShadow receiveShadow position={[0, 1.5, 0]} scale={[1.15, 1.0, 0.45]}>
        <sphereGeometry args={[7.2, 28, 18]} />
        <meshPhysicalMaterial color="#0d9488" roughness={0.16} clearcoat={0.9} clearcoatRoughness={0.12} />
      </mesh>
      {/* Epoxy neck collar */}
      <mesh castShadow receiveShadow position={[0, -1.2, 0]} scale={[1, 1, 0.48]}>
        <cylinderGeometry args={[4.0, 4.4, 3.0, 24]} />
        <meshPhysicalMaterial color="#0f766e" roughness={0.22} clearcoat={0.7} />
      </mesh>
      <Text position={[0, 1.6, 3.4]} fontSize={2.4} color="#ecfdf5" anchorX="center" anchorY="middle">
        NTC 10K
      </Text>
    </group>
  );
}

function SevenSegment3D({ isActive, value }: { isActive?: boolean, value?: string }) {
  return <SevenSegment3DInner isActive={isActive} value={value} />;
}
function SevenSegment3DInner({ isActive, value }: { isActive?: boolean, value?: string }) {
  // A typical 1-digit 7-segment display is a black plastic box with translucent segments.
  const isLit = isActive;
  const segColorLit = "#ef4444";
  const segColorOff = "#450a0a";
  const char = value || "8";
  
  // Very crude segment map just for visual flavor
  const segments = [
    { p: [0, 4.5, -8], s: [8, 1, 1.5] }, // A
    { p: [4.5, 4.5, -4], s: [1.5, 1, 8] }, // B
    { p: [4.5, 4.5, 4], s: [1.5, 1, 8] }, // C
    { p: [0, 4.5, 8], s: [8, 1, 1.5] }, // D
    { p: [-4.5, 4.5, 4], s: [1.5, 1, 8] }, // E
    { p: [-4.5, 4.5, -4], s: [1.5, 1, 8] }, // F
    { p: [0, 4.5, 0], s: [8, 1, 1.5] }, // G
  ];

  return (
    <group position={[0, 4, 0]}>
      {/* Plastic Body */}
      <mesh castShadow receiveShadow>
         <boxGeometry args={[26, 8, 36]} />
         <meshPhysicalMaterial color="#111827" roughness={0.8} />
      </mesh>
      
      {/* Pins */}
      {[-15, 15].map(z => 
        [-10, -5, 0, 5, 10].map(x => (
          <mesh castShadow receiveShadow key={x+z} position={[x, -8, z]}>
             <cylinderGeometry args={[0.3, 0.3, 8]} />
             <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} clearcoat={0.5} />
          </mesh>
        ))
      )}

      {/* Segments */}
      {segments.map((seg, i) => (
        <mesh castShadow receiveShadow key={i} position={seg.p as [number,number,number]}>
           <boxGeometry args={seg.s as [number,number,number]} />
           <meshPhysicalMaterial 
             color={isLit ? segColorLit : segColorOff} 
             emissive={isLit ? segColorLit : "#000"} 
             emissiveIntensity={isLit ? 2 : 0} 
             transparent opacity={0.9} 
           />
        </mesh>
      ))}
      {/* DP */}
      <mesh castShadow receiveShadow position={[6, 4.5, 9]}>
         <cylinderGeometry args={[1, 1, 1]} />
         <meshPhysicalMaterial 
             color={isLit ? segColorLit : segColorOff} 
             emissive={isLit ? segColorLit : "#000"} 
             emissiveIntensity={isLit ? 2 : 0} 
         />
      </mesh>
    </group>
  );
}



export function HighQualityMesh({
  id,
  type,
  isActive = false,
  isBroken = false,
  isClosed = false,
  customProps = {},
  value = "",
  showBody = true,
  reading = "",
  isPCB = false, bounds,
}: {
  isPCB?: boolean; bounds?: {w: number, d: number};
  reading?: string;
  showBody?: boolean;
  id?: string;
  type: string;
  isActive?: boolean;
  isBroken?: boolean;
  isClosed?: boolean;
  customProps?: any;
  value?: string;
}) {
  const { updateElement } = useEditor();
  const groupRef = React.useRef<any>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    if (isActive && type === "motor") {
      const mesh = groupRef.current.getObjectByName("motorShaft");
      if (mesh) mesh.rotateY(0.2); // Spin locally
    }
    if (isActive && type === "buzzer") {
      const t = clock.getElapsedTime();
      groupRef.current.position.y = Math.sin(t * 100) * 0.5;
    } else if (type === "buzzer") {
      groupRef.current.position.y = 0;
    }
  });

  const getMeshes = () => {
    switch (type) {
      case "pad":
      case "via": {
        const isVia = type === "via";
        // Via has smaller ring usually
        const innerRadius = 1.5;
        const outerRadius = isVia ? 2.5 : 3.5;
        // On PCB, pad is just a copper ring around the hole
        return (
          <group position={[0, 0, 0]}>
            <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[innerRadius, outerRadius, 16]} />
              <meshPhysicalMaterial color="#d4af37" metalness={1} roughness={0.2} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, -1.65, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[innerRadius, outerRadius, 16]} />
              <meshPhysicalMaterial color="#d4af37" metalness={1} roughness={0.2} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, -0.8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[innerRadius, innerRadius, 1.6, 16, 1, true]} />
              <meshPhysicalMaterial color="#d4af37" metalness={1} roughness={0.2} side={THREE.DoubleSide} />
            </mesh>
          </group>
        );
      }
      case "dip8":
      case "timer555":
      case "opamp":
      case "attiny85": {
        const p = customProps?.pins ? parseInt(customProps.pins) : 8;
        const l = (p / 2) * 2.5;
        return <DIP_IC3D pins={p} length={Math.max(10, l)} width={8} value={value} type={type} isPCB={isPCB} />;
      }
        
      case "ic":
      case "logic_gate":
      case "logic_and":
      case "logic_or":
      case "logic_not":
      case "logic_nand":
      case "logic_nor":
      case "logic_xor": {
        const p = customProps?.pins ? parseInt(customProps.pins) : 14;
        const l = (p / 2) * 2.5;
        return <DIP_IC3D pins={p} length={Math.max(10, l)} width={8} value={value} type={type} isPCB={isPCB} />;
      }

      case "stm32_bluepill":
        return <STM32BluePill3D isPCB={isPCB} />;

      
      case "sop":
      case "soic": {
        const p = customProps?.pins ? parseInt(customProps.pins) : 8;
        const l = (p / 2) * 1.5;
        return <SOP_IC3D pins={p} length={Math.max(6, l)} width={4} value={value} type={type} isPCB={isPCB} />;
      }
        
      case "qfp":
      case "bga": {
        const p = customProps?.pins ? parseInt(customProps.pins) : 16;
        const l = (p / 2) * 1.5;
        return <SOP_IC3D pins={p} length={Math.max(10, l)} width={10} value={value} type={type} isPCB={isPCB} />;
      }
      case "usb_c":
      case "micro_usb": {
        const isTypeC = type === "usb_c";
        const w = isTypeC ? 30 : 20;
        const h = isTypeC ? 20 : 16;
        return (
          <group position={[0, 0, 0]}>
            <mesh castShadow receiveShadow position={[0, 1.5, 0]}>
              <boxGeometry args={[w, 3, h]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[0, 1.5, -h/2 + 1]}>
              <boxGeometry args={[w-2, 2, 2]} />
              <meshPhysicalMaterial color="#111111" />
            </mesh>
            
            {isTypeC ? (
              <group position={[0, 0, h/2]}>
                {[...Array(12)].map((_, i) => (
                  <mesh castShadow receiveShadow key={`pad_${i}`} position={[-11.5 + i * 2, -1.65, 0]}>
                    <boxGeometry args={[1.5, 0.1, 4]} />
                    <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
                  </mesh>
                ))}
                <group position={[-12, 0, -8]}>
                  <mesh castShadow receiveShadow position={[0, 0.05, 0]}><boxGeometry args={[4, 0.1, 4]} /><meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.2} /></mesh>
                  
                  <mesh castShadow receiveShadow position={[0, 0.05, 0]}><boxGeometry args={[4, 0.1, 4]} /><meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.2} /></mesh>
                  
                </group>
                <group position={[12, 0, -8]}>
                  <mesh castShadow receiveShadow position={[0, 0.05, 0]}><boxGeometry args={[4, 0.1, 4]} /><meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.2} /></mesh>
                  
                  <mesh castShadow receiveShadow position={[0, 0.05, 0]}><boxGeometry args={[4, 0.1, 4]} /><meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.2} /></mesh>
                  
                </group>
              </group>
            ) : (
              <group position={[0, 0, h/2]}>
                {[...Array(5)].map((_, i) => (
                  <mesh castShadow receiveShadow key={`pad_${i}`} position={[-4.5 + i * 2, -1.65, 0]}>
                    <boxGeometry args={[1.5, 0.1, 4]} />
                    <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
                  </mesh>
                ))}
                <group position={[-9.5, 0, -6.5]}>
                  <mesh castShadow receiveShadow position={[0, 0.05, 0]}><boxGeometry args={[4, 0.1, 4]} /><meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.2} /></mesh>
                  
                  <mesh castShadow receiveShadow position={[0, 0.05, 0]}><boxGeometry args={[4, 0.1, 4]} /><meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.2} /></mesh>
                  
                </group>
                <group position={[9.5, 0, -6.5]}>
                  <mesh castShadow receiveShadow position={[0, 0.05, 0]}><boxGeometry args={[4, 0.1, 4]} /><meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.2} /></mesh>
                  
                  <mesh castShadow receiveShadow position={[0, 0.05, 0]}><boxGeometry args={[4, 0.1, 4]} /><meshPhysicalMaterial color="#d4af37" metalness={0.9} roughness={0.2} /></mesh>
                  
                </group>
              </group>
            )}
          </group>
        );
      }

      case "servo_motor": { return (<group position={[0, 0, 0]}>
            {/* Main Blue Body */}
            <mesh castShadow receiveShadow position={[0, 11, 0]}>
              <boxGeometry args={[22, 22, 12]} />
              <meshPhysicalMaterial color="#2563eb" roughness={0.6} />
            </mesh>
            {/* Mounting Ears */}
            <mesh castShadow receiveShadow position={[0, 18, 0]}>
              <boxGeometry args={[32, 2, 12]} />
              <meshPhysicalMaterial color="#2563eb" roughness={0.6} />
            </mesh>
            {/* Motor Cylinder Top */}
            <mesh castShadow receiveShadow position={[4, 23, 0]}>
              <cylinderGeometry args={[5, 5, 2, 32]} />
              <meshPhysicalMaterial color="#2563eb" roughness={0.6} />
            </mesh>
            {/* Gear / Horn */}
            <mesh castShadow receiveShadow position={[4, 24.5, 0]}>
              <cylinderGeometry args={[2, 2, 1, 16]} />
              <meshPhysicalMaterial color="#f8fafc" roughness={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[4, 25.5, 0]}>
              <boxGeometry args={[16, 1, 4]} />
              <meshPhysicalMaterial color="#f8fafc" roughness={0.8} />
            </mesh>
            {/* 3-pin servo DuPont strain relief & wide-spaced ribbon wires aligned 1:1 with PCB pads (z = -7, 0, +7) */}
            <group position={[-11, 0, 0]}>
              <mesh castShadow receiveShadow position={[0, 1.8, 0]}>
                <boxGeometry args={[3.4, 3.6, 17.5]} />
                <meshStandardMaterial color="#111827" roughness={0.62} />
              </mesh>
              {[
                { color: "#92400e", z: -7, label: "−" },
                { color: "#ef4444", z: 0, label: "+" },
                { color: "#f59e0b", z: 7, label: "S" },
              ].map((w, i) => (
                <group key={i} position={[0, 0, w.z]}>
                  {/* Insulated angled jumper lead from body into header */}
                  <mesh castShadow position={[0.4, 4.1, -w.z * 0.25]} rotation={[w.z * 0.045, 0, 0]}>
                    <cylinderGeometry args={[0.72, 0.72, 4.6, 10]} />
                    <meshStandardMaterial color={w.color} roughness={0.48} />
                  </mesh>
                  {/* Tinned metallic pin descending straight into PCB pad center */}
                  <mesh castShadow position={[0, -0.6, 0]}>
                    <cylinderGeometry args={[0.62, 0.62, 4.8, 12]} />
                    <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.2} />
                  </mesh>
                </group>
              ))}
            </group>
          </group>
        );
      }

      
      case "gps_pcb":
      case "gps": return (<group position={[0, 0, 0]}>
            {/* Blue NEO-6M Carrier PCB */}
            <mesh castShadow receiveShadow position={[0, 1.4, 0]}>
              <boxGeometry args={[30, 1.8, 38]} />
              <meshPhysicalMaterial color="#1e3a8a" roughness={0.62} clearcoat={0.2} />
            </mesh>
            {/* Gold Corner Mounting Holes */}
            {[[-12, -16], [12, -16], [-12, 16], [12, 16]].map(([hx, hz], idx) => (
              <group key={`gps_h_${idx}`} position={[hx, 1.45, hz]}>
                <mesh><cylinderGeometry args={[2.1, 2.1, 1.85, 16]} /><meshPhysicalMaterial color="#f59e0b" metalness={0.88} roughness={0.22} /></mesh>
                <mesh><cylinderGeometry args={[1.2, 1.2, 1.98, 16]} /><meshPhysicalMaterial color="#0f172a" roughness={0.95} /></mesh>
              </group>
            ))}
            {/* Ceramic Patch Antenna Collar & Patch */}
            <mesh castShadow receiveShadow position={[0, 3.0, 5]}>
              <boxGeometry args={[23.5, 1.5, 23.5]} />
              <meshPhysicalMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
            </mesh>
            <mesh castShadow receiveShadow position={[0, 4.7, 5]}>
              <boxGeometry args={[22, 2.6, 22]} />
              <meshPhysicalMaterial color="#d6d3d1" roughness={0.38} metalness={0.12} clearcoat={0.25} />
            </mesh>
            {/* Silver Electrode & Gold Center Feed Pin */}
            <mesh position={[0, 6.08, 5]}>
              <boxGeometry args={[18, 0.14, 18]} />
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh castShadow position={[0, 6.22, 5]}>
              <cylinderGeometry args={[1.8, 1.8, 0.35, 18]} />
              <meshPhysicalMaterial color="#fbbf24" metalness={0.95} roughness={0.18} />
            </mesh>
            {/* u-blox Shield IC & Backup Coin Cell */}
            <mesh castShadow receiveShadow position={[-5, 2.8, -11]}>
              <boxGeometry args={[10, 1.4, 8]} />
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.9} roughness={0.26} />
            </mesh>
            <mesh castShadow receiveShadow position={[8, 2.8, -11]}>
              <cylinderGeometry args={[3.4, 3.4, 1.2, 18]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.94} roughness={0.2} />
            </mesh>
            {/* Green Fix LED */}
            <mesh position={[-11, 2.5, -10]}>
              <boxGeometry args={[1.8, 0.7, 1.2]} />
              <meshPhysicalMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.8} />
            </mesh>
            <Text position={[0, 2.42, -16.8]} rotation={[-Math.PI / 2, 0, 0]} fontSize={1.7} color="#e2e8f0" anchorX="center" anchorY="middle">NEO-6M GPS</Text>
            {/* Header Pins */}
            <mesh castShadow position={[0, 0.3, -16]}>
              <boxGeometry args={[20, 1.8, 2.6]} />
              <meshPhysicalMaterial color="#0f172a" roughness={0.7} />
            </mesh>
            {[-7.5, -2.5, 2.5, 7.5].map((x, i) => (
              <mesh castShadow receiveShadow key={i} position={[x, isPCB ? -1.5 : -5.5, -16]}>
                <cylinderGeometry args={[0.42, 0.42, isPCB ? 4 : 11, 10]} />
                <meshPhysicalMaterial color="#fbbf24" metalness={0.94} roughness={0.2} />
              </mesh>
            ))}
          </group>
        );

      case "accelerometer_pcb":
      case "accelerometer":
        return (
          <group position={[0, 0, 0]}>
            {/* GY-521 MPU6050 Blue PCB */}
            <mesh castShadow receiveShadow position={[0, 1.2, -1.5]}>
              <boxGeometry args={[52, 2.2, 41]} />
              <meshPhysicalMaterial color="#1d4ed8" roughness={0.55} clearcoat={0.25} />
            </mesh>
            {/* Gold mounting rings */}
            {[-21.5, 21.5].map((mx) => (
              <mesh key={`am_${mx}`} position={[mx, 2.4, -17.5]}>
                <cylinderGeometry args={[2.6, 2.6, 0.3, 16]} />
                <meshPhysicalMaterial color="#eab308" metalness={0.9} roughness={0.25} />
              </mesh>
            ))}
            {/* QFN MPU-6050 IC */}
            <mesh castShadow receiveShadow position={[0, 3.0, -3]}>
              <boxGeometry args={[12, 1.6, 12]} />
              <meshPhysicalMaterial color="#0f172a" roughness={0.42} />
            </mesh>
            {/* Supporting voltage regulator & capacitors */}
            <mesh castShadow receiveShadow position={[-12, 3.1, -6]}>
              <boxGeometry args={[6, 1.8, 4]} />
              <meshPhysicalMaterial color="#1e293b" roughness={0.5} />
            </mesh>
            <mesh castShadow receiveShadow position={[12, 2.8, -5]}>
              <boxGeometry args={[4, 1.2, 2.5]} />
              <meshPhysicalMaterial color="#d97706" roughness={0.45} />
            </mesh>
            {/* Status green LED */}
            <mesh position={[-16, 2.6, -1]}>
              <boxGeometry args={[2.4, 0.9, 1.6]} />
              <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={1.0} />
            </mesh>
            {/* Black header strip */}
            <mesh castShadow receiveShadow position={[0, 2.2, 20]}>
              <boxGeometry args={[48, 3.0, 5]} />
              <meshPhysicalMaterial color="#111827" roughness={0.7} />
            </mesh>
            {/* 8 Header pins aligned to exact pinmap (-21..21 step 6, z=24) */}
            {[-21, -15, -9, -3, 3, 9, 15, 21].map((px, i) => (
              <mesh castShadow receiveShadow key={i} position={[px, isPCB ? -0.5 : -2.5, 24]}>
                <cylinderGeometry args={[0.5, 0.5, isPCB ? 4 : 9, 10]} />
                <meshPhysicalMaterial color="#fbbf24" metalness={0.92} roughness={0.18} />
              </mesh>
            ))}
            <Text position={[0, 2.55, -14.5]} rotation={[-Math.PI / 2, 0, 0]} fontSize={3.2} color="#f8fafc" anchorX="center" anchorY="middle">
              MPU-6050
            </Text>
          </group>
        );

                  case "gas_sensor_pcb":
      case "gas_sensor": return (<group position={[0, 0, 0]}>
            {/* Blue MQ-2 Carrier PCB */}
            <mesh castShadow receiveShadow position={[0, 1.0, 0]}>
              <boxGeometry args={[40, 1.8, 42]} />
              <meshPhysicalMaterial color="#1e40af" roughness={0.62} clearcoat={0.22} />
            </mesh>

            {/* Upright Closed Stainless Gas Sensor Head (MQ-2) */}
            <group position={[0, 1.9, -6]}>
              {/* Dark Bakelite Base Collar */}
              <mesh castShadow receiveShadow position={[0, 2.0, 0]}>
                <cylinderGeometry args={[10.5, 11.2, 4.0, 32]} />
                <meshPhysicalMaterial color="#0f172a" roughness={0.78} />
              </mesh>
              {/* Brushed Stainless Retaining Ring */}
              <mesh castShadow receiveShadow position={[0, 4.3, 0]}>
                <cylinderGeometry args={[10.8, 10.8, 1.1, 32]} />
                <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
              </mesh>
              {/* Upright Closed Steel Body Cylinder */}
              <mesh castShadow receiveShadow position={[0, 10.2, 0]}>
                <cylinderGeometry args={[9.8, 10.1, 11.0, 32]} />
                <meshPhysicalMaterial color="#cbd5e1" metalness={0.92} roughness={0.26} clearcoat={0.35} />
              </mesh>
              {/* Top Protective Rim Collar */}
              <mesh castShadow receiveShadow position={[0, 15.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[9.2, 0.85, 14, 32]} />
                <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
              </mesh>
              {/* Closed Fine Mesh Inner Screen Disk */}
              <mesh position={[0, 15.75, 0]}>
                <cylinderGeometry args={[8.8, 8.8, 0.35, 32]} />
                <meshPhysicalMaterial color="#475569" metalness={0.82} roughness={0.48} />
              </mesh>
              {/* Concentric Acoustic/Mesh Detail Ring */}
              <mesh position={[0, 15.96, 0]}>
                <cylinderGeometry args={[5.5, 5.5, 0.16, 24]} />
                <meshPhysicalMaterial color="#64748b" metalness={0.86} roughness={0.42} />
              </mesh>
            </group>

            {/* Blue Trim Potentiometer (Sensitivity) */}
            <group position={[10, 3.8, 10.5]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[8.5, 4.2, 8.5]} />
                <meshPhysicalMaterial color="#0284c7" roughness={0.55} />
              </mesh>
              <mesh castShadow receiveShadow position={[0, 2.35, 0]}>
                <cylinderGeometry args={[2.1, 2.1, 0.9, 18]} />
                <meshPhysicalMaterial color="#fbbf24" metalness={0.9} roughness={0.25} />
              </mesh>
              <mesh position={[0, 2.86, 0]}>
                <boxGeometry args={[3.2, 0.2, 0.55]} />
                <meshPhysicalMaterial color="#0f172a" roughness={0.8} />
              </mesh>
            </group>

            {/* LM393 Comparator IC */}
            <mesh castShadow receiveShadow position={[-8, 2.5, 10.5]}>
              <boxGeometry args={[6.5, 1.5, 8.0]} />
              <meshPhysicalMaterial color="#111827" roughness={0.68} />
            </mesh>

            {/* Power & DO Indicator LEDs */}
            <mesh position={[-15, 2.2, 8]}>
              <boxGeometry args={[2.2, 0.9, 1.4]} />
              <meshPhysicalMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.85} />
            </mesh>
            <mesh position={[-15, 2.2, 12]}>
              <boxGeometry args={[2.2, 0.9, 1.4]} />
              <meshPhysicalMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.3} />
            </mesh>

            <Text position={[-1, 2.02, 5.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={3.2} color="#ffffff" anchorX="center" anchorY="middle">MQ-2</Text>

            {/* Pins */}
            <group position={[0, 0, 20]}>
              <mesh castShadow position={[0, 0.5, -1.2]}>
                <boxGeometry args={[34, 1.8, 2.4]} />
                <meshPhysicalMaterial color="#0f172a" roughness={0.7} />
              </mesh>
              {[-15, -5, 5, 15].map((x, i) => (
                <mesh castShadow receiveShadow key={i} position={[x, isPCB ? -2 : -3.5, 0]}>
                  <cylinderGeometry args={[0.45, 0.45, isPCB ? 4 : 9, 10]} />
                  <meshPhysicalMaterial color="#fbbf24" metalness={0.94} roughness={0.2} />
                </mesh>
              ))}
              <Text position={[-15, 2.1, -3.5]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.0} color="#fde047" anchorX="center" anchorY="middle">AO</Text>
              <Text position={[-5, 2.1, -3.5]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.0} color="#93c5fd" anchorX="center" anchorY="middle">DO</Text>
              <Text position={[5, 2.1, -3.5]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.0} color="#e2e8f0" anchorX="center" anchorY="middle">GND</Text>
              <Text position={[15, 2.1, -3.5]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.0} color="#fca5a5" anchorX="center" anchorY="middle">VCC</Text>
            </group>
          </group>
        );
      case "esp8266":
        return (
          <group position={[0, 0, 0]}>
            {/* ESP-12E Matte Black Carrier PCB */}
            <mesh castShadow receiveShadow position={[0, 1.2, 0]}>
              <boxGeometry args={[44, 2.2, 52]} />
              <meshPhysicalMaterial color="#0f172a" roughness={0.68} />
            </mesh>
            {/* Brushed Aluminum RF Shield */}
            <mesh castShadow receiveShadow position={[0, 4.4, 4]}>
              <boxGeometry args={[28, 4.4, 31]} />
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.88} roughness={0.26} />
            </mesh>
            {/* Gold PCB Meander Antenna Traces */}
            {[-10, -5, 0, 5, 10].map((ax, i) => (
              <mesh key={`e82_ant_${i}`} position={[ax, 2.4, -20]}>
                <boxGeometry args={[2.0, 0.25, 8.5]} />
                <meshPhysicalMaterial color="#fbbf24" metalness={0.95} roughness={0.18} />
              </mesh>
            ))}
            <mesh position={[0, 2.4, -16]}>
              <boxGeometry args={[22, 0.25, 1.8]} />
              <meshPhysicalMaterial color="#fbbf24" metalness={0.95} roughness={0.18} />
            </mesh>
            {/* Blue Wi-Fi status LED */}
            <mesh position={[11, 2.7, -11]}>
              <boxGeometry args={[2.4, 0.9, 1.6]} />
              <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.1} />
            </mesh>
            <Text position={[0, 6.75, 4]} rotation={[-Math.PI / 2, 0, 0]} fontSize={3.2} color="#1e293b" anchorX="center" anchorY="middle">
              ESP-12E
            </Text>
            {/* 8 Left + 8 Right Gold Castellated Pads matching exact pinmap (±22, -17.5+i*5) */}
            {!isPCB && Array.from({ length: 8 }).map((_, i) => {
              const z = -17.5 + i * 5;
              return (
                <group key={i}>
                  <mesh castShadow receiveShadow position={[-22, -1.5, z]}>
                    <cylinderGeometry args={[0.6, 0.6, 7, 10]} />
                    <meshPhysicalMaterial color="#fbbf24" metalness={0.9} roughness={0.22} />
                  </mesh>
                  <mesh castShadow receiveShadow position={[22, -1.5, z]}>
                    <cylinderGeometry args={[0.6, 0.6, 7, 10]} />
                    <meshPhysicalMaterial color="#fbbf24" metalness={0.9} roughness={0.22} />
                  </mesh>
                </group>
              );
            })}
          </group>
        );

      case "motor_driver": return (<group position={[0, 0, 0]}>
            <mesh castShadow receiveShadow position={[0, 2, 0]}>
              <boxGeometry args={[35, 3, 80]} />
              <meshPhysicalMaterial color="#dc2626" roughness={0.7} />
            </mesh>
            <mesh castShadow receiveShadow position={[0, 6, 0]}>
              <boxGeometry args={[14, 5, 16]} />
              <meshPhysicalMaterial color="#111827" roughness={0.9} />
            </mesh>
            <mesh castShadow receiveShadow position={[0, 8.5, 0]}>
              <boxGeometry args={[14, 1, 16]} />
              <meshPhysicalMaterial color="#d1d5db" metalness={0.8} roughness={0.4} />
            </mesh>
            <mesh castShadow receiveShadow position={[0, 9.5, 0]}>
              <boxGeometry args={[16, 1, 18]} />
              <meshPhysicalMaterial color="#9ca3af" metalness={0.9} roughness={0.2} />
            </mesh>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
              const z = -35 + i * 10;
              return (
                <group key={i}>
                  <mesh castShadow receiveShadow position={[-15, -4, z]}>
                    <cylinderGeometry args={[0.5, 0.5, 12, 8]} />
                    <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} clearcoat={0.8} />
                  </mesh>
                  <mesh castShadow receiveShadow position={[15, -4, z]}>
                    <cylinderGeometry args={[0.5, 0.5, 12, 8]} />
                    <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} clearcoat={0.8} />
                  </mesh>
                </group>
              );
            })}
          </group>
        );

      case "stepper_motor": return (
          <group position={[0, 0, 0]}>
            {/* Brushed Aluminum Front End-Bell */}
            <mesh castShadow receiveShadow position={[0, 23, 18]}>
              <boxGeometry args={[48, 48, 8]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.78} roughness={0.32} />
            </mesh>
            {/* Black Anodized Stator Stack */}
            <mesh castShadow receiveShadow position={[0, 23, 0]}>
              <boxGeometry args={[46.5, 46.5, 28]} />
              <meshStandardMaterial color="#1f2937" roughness={0.68} metalness={0.35} />
            </mesh>
            {/* Brushed Aluminum Rear End-Bell */}
            <mesh castShadow receiveShadow position={[0, 23, -18]}>
              <boxGeometry args={[48, 48, 8]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.78} roughness={0.32} />
            </mesh>
            {/* 4 Corner Hex Screws */}
            {[[-19, 4], [19, 4], [-19, 42], [19, 42]].map(([sx, sy], idx) => (
              <mesh key={`sm_sc_${idx}`} position={[sx, sy, 22.4]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[2.2, 2.2, 1.4, 6]} />
                <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.3} />
              </mesh>
            ))}
            {/* Raised Machined Pilot Boss */}
            <mesh castShadow receiveShadow position={[0, 23, 23.5]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[12.5, 13, 3.5, 32]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.25} />
            </mesh>
            {/* Stainless Steel D-Shaft */}
            <mesh castShadow receiveShadow position={[0, 23, 32]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[3.2, 3.2, 16, 20]} />
              <meshStandardMaterial color="#e5e7eb" metalness={0.95} roughness={0.18} />
            </mesh>
            {/* White Connector Housing & Colored Harness Leads */}
            <mesh castShadow receiveShadow position={[0, 3, 24]}>
              <boxGeometry args={[36, 6, 6]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.65} />
            </mesh>
            {[-15, -5, 5, 15].map((x, i) => (
              <mesh castShadow receiveShadow key={i} position={[x, 1, 27]} rotation={[Math.PI / 4, 0, 0]}>
                <cylinderGeometry args={[1.0, 1.0, 12, 10]} />
                <meshStandardMaterial color={["#ef4444", "#3b82f6", "#22c55e", "#111827"][i]} roughness={0.55} />
              </mesh>
            ))}
          </group>
        );

      case "dht11":
        return (
          <group position={[0, 0, 0]}>
            {/* Iconic Sky-Blue Perforated DHT11 Housing standing upright */}
            <mesh castShadow receiveShadow position={[0, 11.5, -2]}>
              <boxGeometry args={[32, 24, 13]} />
              <meshPhysicalMaterial color="#0ea5e9" roughness={0.42} clearcoat={0.35} />
            </mesh>
            {/* Front inner vented dark recess */}
            <mesh position={[0, 10.5, 4.4]}>
              <boxGeometry args={[24, 14, 0.8]} />
              <meshPhysicalMaterial color="#075985" roughness={0.75} />
            </mesh>
            {/* Horizontal louver bars */}
            {[-4.5, -1.5, 1.5, 4.5].map((y, i) => (
              <mesh castShadow receiveShadow key={i} position={[0, 10.5 + y, 4.9]}>
                <boxGeometry args={[24.5, 1.0, 0.9]} />
                <meshPhysicalMaterial color="#0284c7" roughness={0.45} />
              </mesh>
            ))}
            {/* Vertical grid ribs */}
            {[-7, 0, 7].map((vx, i) => (
              <mesh key={`dv_${i}`} position={[vx, 10.5, 4.9]}>
                <boxGeometry args={[1.0, 14.2, 0.9]} />
                <meshPhysicalMaterial color="#0284c7" roughness={0.45} />
              </mesh>
            ))}
            <Text position={[0, 20.5, 4.7]} fontSize={3.2} color="#f8fafc" anchorX="center" anchorY="middle">
              DHT11
            </Text>
            {/* 3 Pins aligned to exact pinmap (-10, 0, 10, z=20) bent cleanly */}
            {[-10, 0, 10].map((px, i) => (
              <group key={i}>
                <mesh castShadow receiveShadow position={[px, 2.0, 9.5]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.55, 0.55, 22, 10]} />
                  <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
                </mesh>
                <mesh castShadow receiveShadow position={[px, isPCB ? -0.5 : -2.5, 20]}>
                  <cylinderGeometry args={[0.55, 0.55, isPCB ? 4.5 : 9, 10]} />
                  <meshPhysicalMaterial color="#fbbf24" metalness={0.92} roughness={0.2} />
                </mesh>
              </group>
            ))}
          </group>
        );

      case "hc05":
        return (
          <group position={[0, 0, 0]}>
            {/* Blue Base Carrier Board */}
            <mesh castShadow receiveShadow position={[0, 1.2, -3.5]}>
              <boxGeometry args={[42, 2.2, 45]} />
              <meshPhysicalMaterial color="#1d4ed8" roughness={0.58} clearcoat={0.2} />
            </mesh>
            {/* Green Bluetooth Daughter Module */}
            <mesh castShadow receiveShadow position={[0, 3.2, -6]}>
              <boxGeometry args={[32, 2.0, 29]} />
              <meshPhysicalMaterial color="#15803d" roughness={0.62} />
            </mesh>
            {/* Metal Bluetooth RF Shield */}
            <mesh castShadow receiveShadow position={[0, 5.2, -4]}>
              <boxGeometry args={[20, 2.2, 15]} />
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.86} roughness={0.28} />
            </mesh>
            {/* Gold PCB Antenna */}
            <mesh position={[0, 4.35, -16]}>
              <boxGeometry args={[20, 0.35, 6]} />
              <meshPhysicalMaterial color="#fbbf24" metalness={0.94} roughness={0.18} />
            </mesh>
            {/* Status Red LED & AT-mode tactile button */}
            <mesh position={[-13, 2.9, 10]}>
              <boxGeometry args={[2.5, 1.2, 2.0]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.1} />
            </mesh>
            <mesh castShadow receiveShadow position={[12, 3.2, 10]}>
              <boxGeometry args={[6, 2.2, 4.5]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.7} roughness={0.3} />
            </mesh>
            {/* Black 6-pin Header Strip */}
            <mesh castShadow receiveShadow position={[0, 2.3, 18]}>
              <boxGeometry args={[36, 3.2, 5.5]} />
              <meshPhysicalMaterial color="#111827" roughness={0.7} />
            </mesh>
            {/* 6 Header Pins aligned to exact pinmap (-15,-9,-3,3,9,15, z=24) */}
            {[-15, -9, -3, 3, 9, 15].map((px, i) => (
              <mesh castShadow receiveShadow key={i} position={[px, isPCB ? -0.5 : -2.5, 24]}>
                <cylinderGeometry args={[0.5, 0.5, isPCB ? 4.5 : 9, 10]} />
                <meshPhysicalMaterial color="#fbbf24" metalness={0.92} roughness={0.18} />
              </mesh>
            ))}
            <Text position={[0, 6.45, -4]} rotation={[-Math.PI / 2, 0, 0]} fontSize={3.0} color="#0f172a" anchorX="center" anchorY="middle">
              HC-05
            </Text>
          </group>
        );

                  case "ultrasonic": return (<group position={[0, 0, 0]}>
            {/* Blue HC-SR04 Carrier PCB */}
            <mesh castShadow receiveShadow position={[0, 1.0, 0]}>
              <boxGeometry args={[62, 1.8, 30]} />
              <meshPhysicalMaterial color="#1d4ed8" roughness={0.62} clearcoat={0.22} />
            </mesh>

            {/* Twin Upright Closed Brushed-Aluminum Ultrasonic Transducers (T & R) */}
            {[
              { x: -17, label: "T" },
              { x: 17, label: "R" },
            ].map((can) => (
              <group key={can.label} position={[can.x, 1.9, -1]}>
                {/* Base Flange */}
                <mesh castShadow receiveShadow position={[0, 0.8, 0]}>
                  <cylinderGeometry args={[10.8, 11.1, 1.6, 32]} />
                  <meshPhysicalMaterial color="#94a3b8" metalness={0.88} roughness={0.28} />
                </mesh>
                {/* Upright Solid Aluminum Body */}
                <mesh castShadow receiveShadow position={[0, 7.0, 0]}>
                  <cylinderGeometry args={[10.2, 10.3, 11.2, 32]} />
                  <meshPhysicalMaterial color="#cbd5e1" metalness={0.94} roughness={0.22} clearcoat={0.35} />
                </mesh>
                {/* Beveled Rim */}
                <mesh castShadow receiveShadow position={[0, 12.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[9.5, 0.75, 14, 32]} />
                  <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
                </mesh>
                {/* Recessed Acoustic Mesh Face */}
                <mesh position={[0, 12.55, 0]}>
                  <cylinderGeometry args={[8.9, 8.9, 0.35, 32]} />
                  <meshPhysicalMaterial color="#334155" metalness={0.78} roughness={0.5} />
                </mesh>
                {/* Center Piezo Cap */}
                <mesh position={[0, 12.75, 0]}>
                  <cylinderGeometry args={[3.2, 3.2, 0.16, 20]} />
                  <meshPhysicalMaterial color="#64748b" metalness={0.85} roughness={0.35} />
                </mesh>
                <Text position={[0, 0.12, 13.0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.6} color="#ffffff" anchorX="center" anchorY="middle">{can.label}</Text>
              </group>
            ))}

            {/* 4MHz Metal Crystal Oscillator */}
            <mesh castShadow receiveShadow position={[0, 3.1, -6]} rotation={[Math.PI / 2, 0, 0]}>
              <capsuleGeometry args={[2.1, 6.2, 8, 16]} />
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.94} roughness={0.18} />
            </mesh>

            {/* Driver IC */}
            <mesh castShadow receiveShadow position={[0, 2.3, 5.2]}>
              <boxGeometry args={[10, 1.3, 8.2]} />
              <meshPhysicalMaterial color="#111827" roughness={0.68} />
            </mesh>

            {/* Pins */}
            <group position={[0, 0, 15]}>
              <mesh castShadow position={[0, 0.4, -1.2]}>
                <boxGeometry args={[34, 1.8, 2.4]} />
                <meshPhysicalMaterial color="#0f172a" roughness={0.7} />
              </mesh>
              {[-15, -5, 5, 15].map((x, i) => (
                <mesh castShadow receiveShadow key={i} position={[x, isPCB ? -1.5 : -2.5, 0]} rotation={[0, 0, 0]}>
                  <cylinderGeometry args={[0.45, 0.45, isPCB ? 4 : 8, 10]} />
                  <meshPhysicalMaterial color="#fbbf24" metalness={0.94} roughness={0.2} />
                </mesh>
              ))}
              <Text position={[-15, 2.1, -3.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.0} color="#fca5a5" anchorX="center" anchorY="middle">VCC</Text>
              <Text position={[-5, 2.1, -3.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.0} color="#fde047" anchorX="center" anchorY="middle">Trig</Text>
              <Text position={[5, 2.1, -3.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.0} color="#93c5fd" anchorX="center" anchorY="middle">Echo</Text>
              <Text position={[15, 2.1, -3.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.0} color="#e2e8f0" anchorX="center" anchorY="middle">GND</Text>
            </group>
            <Text position={[0, 2.02, -12.6]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.8} color="#ffffff" anchorX="center" anchorY="middle">HC-SR04</Text>
          </group>
        );
case "protoboard": {
        const holes: [number, number][] = [];
        for (let i = 0; i < 60 * 10; i++) {
          holes.push([
            -290 + (i % 60) * 10,
            i < 300
              ? -20 - Math.floor(i / 60) * 10
              : 20 + Math.floor((i - 300) / 60) * 10,
          ]);
        }
        for (let i = 0; i < 60 * 4; i++) {
          holes.push([
            -290 + (i % 60) * 10,
            i < 120
              ? -90 + Math.floor(i / 60) * 10
              : 80 + Math.floor((i - 120) / 60) * 10,
          ]);
        }

        return (
          <group position={[0, 0, 0]}>
            {/* Base plastic (deepened slightly to frame power rail stripes cleanly) */}
            <mesh castShadow receiveShadow position={[0, -2, 0]}>
              <boxGeometry args={[620, 6, 224]} />
              <meshPhysicalMaterial
                color="#f8fafc"
                clearcoat={0.28}
                clearcoatRoughness={0.6}
                roughness={0.42}
              />
            </mesh>
            {/* Center groove */}
            <mesh castShadow receiveShadow position={[0, 1.2, 0]}>
              <boxGeometry args={[604, 0.4, 18]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.75} />
            </mesh>
            {/* Red (+) and Blue (-) Power Rail Lines cleanly framed outside hole rows ±90 and ±80 */}
            <mesh position={[0, 1.08, -99]}>
              <boxGeometry args={[608, 0.2, 2.2]} />
              <meshStandardMaterial color="#2563eb" roughness={0.5} />
            </mesh>
            <mesh position={[0, 1.08, -71]}>
              <boxGeometry args={[608, 0.2, 2.2]} />
              <meshStandardMaterial color="#ef4444" roughness={0.5} />
            </mesh>
            <mesh position={[0, 1.08, 71]}>
              <boxGeometry args={[608, 0.2, 2.2]} />
              <meshStandardMaterial color="#ef4444" roughness={0.5} />
            </mesh>
            <mesh position={[0, 1.08, 99]}>
              <boxGeometry args={[608, 0.2, 2.2]} />
              <meshStandardMaterial color="#2563eb" roughness={0.5} />
            </mesh>
            {/* Holes simulation */}
            <group position={[0, 1.02, 0]}>
              {holes.map((h, i) => (
                <mesh castShadow receiveShadow key={i} position={[h[0], 0, h[1]]}>
                  <boxGeometry args={[4, 0.2, 4]} />
                  <meshBasicMaterial color="#1a1c1e" />
                </mesh>
              ))}
            </group>
          </group>
        );
      }
      case "resistor":
        const resVal = value || customProps?.resistance?.toString() || "10";
        const bands = getResistorColors(resVal);
        return (
          <group position={[0, isPCB ? 5.5 : 2, 0]}>
            {/* Pins */}
            <mesh castShadow receiveShadow position={[-10, -2, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.4, 0.4, 12]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[-15, isPCB ? -4.5 : -5, 0]}>
              <cylinderGeometry args={[0.4, 0.4, isPCB ? 8 : 6]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[10, -2, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.4, 0.4, 12]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[15, isPCB ? -4.5 : -5, 0]}>
              <cylinderGeometry args={[0.4, 0.4, isPCB ? 8 : 6]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            
            {/* Body */}
            <mesh castShadow receiveShadow
              position={[0, -2, 0]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[3, 3, 20, 16]} />
              <meshPhysicalMaterial color="#eecb9b" roughness={0.8} />
            </mesh>
            
            {/* Ends */}
            <mesh castShadow receiveShadow position={[-9.5, -2, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[3.4, 3.4, 3, 16]} />
              <meshPhysicalMaterial color="#eecb9b" roughness={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[-11, -2, 0]}>
              <sphereGeometry args={[3.4, 16, 16]} />
              <meshPhysicalMaterial color="#eecb9b" roughness={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[9.5, -2, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[3.4, 3.4, 3, 16]} />
              <meshPhysicalMaterial color="#eecb9b" roughness={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[11, -2, 0]}>
              <sphereGeometry args={[3.4, 16, 16]} />
              <meshPhysicalMaterial color="#eecb9b" roughness={0.8} />
            </mesh>
            
            {/* Color Bands */}
            {bands.map((color, i) => {
              const spacing = bands.length === 4 ? 4 : 3;
              const startX = -7;
              const xPos = startX + i * spacing;
              return (
                <mesh key={i} castShadow receiveShadow position={[xPos, -2, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[3.05, 3.05, 1.5, 16]} />
                  <meshPhysicalMaterial color={color} roughness={0.9} />
                </mesh>
              );
            })}
          </group>
        );
      case "capacitor":
        return (
          <group position={[0, isPCB ? 6 : 6, 0]}>
            {/* Leads */}
            <mesh castShadow receiveShadow position={[-5, isPCB ? -3 : -6, 0]}>
              <cylinderGeometry args={[0.4, 0.4, isPCB ? 7 : 12]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[5, isPCB ? -3 : -6, 0]}>
              <cylinderGeometry args={[0.4, 0.4, isPCB ? 7 : 12]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            {/* Ceramic Body - Yellow/Orange */}
            <mesh castShadow receiveShadow position={[0, 0, 0]}>
              <sphereGeometry args={[7, 16, 16]} />
              <meshPhysicalMaterial color="#eab308" roughness={0.4} clearcoat={0.5} />
            </mesh>
            <mesh castShadow receiveShadow position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[7, 7, 3, 16]} />
              <meshPhysicalMaterial color="#eab308" roughness={0.4} clearcoat={0.5} />
            </mesh>
          </group>
        );
      case "capacitor_elec":
        return (
          <group position={[0, isPCB ? 4 : 4, 0]}>
            {/* Leads */}
            <mesh castShadow receiveShadow position={[-5, isPCB ? -2 : -4, 0]}>
              <cylinderGeometry args={[0.4, 0.4, isPCB ? 4 : 8]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[5, isPCB ? -2 : -4, 0]}>
              <cylinderGeometry args={[0.4, 0.4, isPCB ? 4 : 8]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            
            {/* Plastic Base Plate */}
            <mesh castShadow receiveShadow position={[0, 0.5, 0]}>
              <cylinderGeometry args={[11, 11, 1, 32]} />
              <meshPhysicalMaterial color="#0f172a" roughness={0.9} />
            </mesh>
            
            {/* Main Body */}
            <mesh castShadow receiveShadow position={[0, 16.5, 0]}>
              <cylinderGeometry args={[10, 10, 32, 32]} />
              <meshPhysicalMaterial color="#1e40af" roughness={0.3} clearcoat={0.6} clearcoatRoughness={0.2} metalness={0.1} />
            </mesh>
            
            {/* Metallic Top Cap */}
            <mesh castShadow receiveShadow position={[0, 32.5, 0]}>
              <cylinderGeometry args={[9.9, 9.9, 0.2, 32]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} clearcoat={1} />
            </mesh>
            
            {/* Vent/Cross Indent on Top */}
            <group position={[0, 32.6, 0]}>
              <mesh castShadow receiveShadow position={[0, 0, 0]}>
                <boxGeometry args={[10, 0.1, 1]} />
                <meshPhysicalMaterial color="#94a3b8" metalness={0.6} roughness={0.4} />
              </mesh>
              <mesh castShadow receiveShadow position={[0, 0, 0]}>
                <boxGeometry args={[1, 0.1, 10]} />
                <meshPhysicalMaterial color="#94a3b8" metalness={0.6} roughness={0.4} />
              </mesh>
            </group>
            
            {/* Negative Stripe Marker (+X side) */}
            <mesh castShadow receiveShadow position={[0, 16.5, 0]} rotation={[0, Math.PI / 2, 0]}>
              <cylinderGeometry args={[10.1, 10.1, 32, 16, 1, false, -0.4, 0.8]} />
              <meshPhysicalMaterial color="#cbd5e1" roughness={0.3} />
            </mesh>
            
            {/* Minus symbols on the stripe (+X side) */}
            <mesh castShadow receiveShadow position={[10.15, 23, 0]}>
              <boxGeometry args={[0.1, 1.2, 4]} />
              <meshBasicMaterial color="#0f172a" />
            </mesh>
            <mesh castShadow receiveShadow position={[10.15, 10, 0]}>
              <boxGeometry args={[0.1, 1.2, 4]} />
              <meshBasicMaterial color="#0f172a" />
            </mesh>
          </group>
        );
      case "inductor":
        return (
          <group position={[0, isPCB ? 1.5 : 2, 0]}>
            {/* Axials Leads */}
            <mesh castShadow receiveShadow position={[-10.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.4, 0.4, 9]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[-15, isPCB ? -0.5 : -2, 0]}>
              <cylinderGeometry args={[0.4, 0.4, isPCB ? 5 : 4]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[10.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.4, 0.4, 9]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[15, isPCB ? -0.5 : -2, 0]}>
              <cylinderGeometry args={[0.4, 0.4, isPCB ? 5 : 4]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            
            {/* Ferrite Drum Core */}
            <mesh castShadow receiveShadow position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[2.5, 2.5, 16, 32]} />
              <meshPhysicalMaterial color="#1e293b" roughness={0.8} metalness={0.2} />
            </mesh>
            
            {/* End Caps holding the wire */}
            <mesh castShadow receiveShadow position={[-7.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[3.8, 3.8, 1, 32]} />
              <meshPhysicalMaterial color="#334155" roughness={0.9} />
            </mesh>
            <mesh castShadow receiveShadow position={[7.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[3.8, 3.8, 1, 32]} />
              <meshPhysicalMaterial color="#334155" roughness={0.9} />
            </mesh>

            {/* Coiled Copper Wire (Axial Windings) */}
            {Array.from({ length: 14 }).map((_, i) => (
              <mesh key={`coil-${i}`} castShadow receiveShadow position={[-6.5 + i * 1.0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[2.6, 0.45, 8, 32]} />
                <meshPhysicalMaterial color="#b45309" roughness={0.3} metalness={0.8} clearcoat={0.5} />
              </mesh>
            ))}
          </group>
        );
      case "diode":
        return (
          <group position={[0, isPCB ? 1.5 : 2, 0]}>
            <mesh castShadow receiveShadow position={[-10.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.3, 0.3, 9]} />
              <meshPhysicalMaterial color="#94a3b8" metalness={0.9} roughness={0.1} />
            </mesh>
            <mesh castShadow receiveShadow position={[-15, isPCB ? -0.5 : -2, 0]}>
              <cylinderGeometry args={[0.4, 0.4, isPCB ? 5 : 4]} />
              <meshPhysicalMaterial color="#94a3b8" metalness={0.9} roughness={0.1} />
            </mesh>
            <mesh castShadow receiveShadow position={[10.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.3, 0.3, 9]} />
              <meshPhysicalMaterial color="#94a3b8" metalness={0.9} roughness={0.1} />
            </mesh>
            <mesh castShadow receiveShadow position={[15, isPCB ? -0.5 : -2, 0]}>
              <cylinderGeometry args={[0.4, 0.4, isPCB ? 5 : 4]} />
              <meshPhysicalMaterial color="#94a3b8" metalness={0.9} roughness={0.1} />
            </mesh>
            
            {/* Diode Black Body 1N4007 Style */}
            <mesh castShadow receiveShadow position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[2.2, 2.2, 14, 32]} />
              <meshPhysicalMaterial color="#0f172a" roughness={0.7} />
            </mesh>
            {/* Rounded Ends */}
            <mesh castShadow receiveShadow position={[-7, 0, 0]}>
              <sphereGeometry args={[2.2, 32, 16]} />
              <meshPhysicalMaterial color="#0f172a" roughness={0.7} />
            </mesh>
            <mesh castShadow receiveShadow position={[7, 0, 0]}>
              <sphereGeometry args={[2.2, 32, 16]} />
              <meshPhysicalMaterial color="#0f172a" roughness={0.7} />
            </mesh>
            
            {/* Silver Stripe at +X */}
            <mesh castShadow receiveShadow position={[5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[2.25, 2.25, 2, 32]} />
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.5} roughness={0.3} />
            </mesh>

            {/* Label */}
            <Text position={[0, 2.3, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={1.2} color="#94a3b8" anchorX="center" anchorY="middle">
              1N4007
            </Text>
          </group>
        );
      case "zener_diode":
        return (
          <group position={[0, isPCB ? 1.5 : 2, 0]}>
            <mesh castShadow receiveShadow position={[-10.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.3, 0.3, 9]} />
              <meshPhysicalMaterial color="#94a3b8" metalness={0.9} roughness={0.1} />
            </mesh>
            <mesh castShadow receiveShadow position={[-15, isPCB ? -0.5 : -2, 0]}>
              <cylinderGeometry args={[0.4, 0.4, isPCB ? 5 : 4]} />
              <meshPhysicalMaterial color="#94a3b8" metalness={0.9} roughness={0.1} />
            </mesh>
            <mesh castShadow receiveShadow position={[10.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.3, 0.3, 9]} />
              <meshPhysicalMaterial color="#94a3b8" metalness={0.9} roughness={0.1} />
            </mesh>
            <mesh castShadow receiveShadow position={[15, isPCB ? -0.5 : -2, 0]}>
              <cylinderGeometry args={[0.4, 0.4, isPCB ? 5 : 4]} />
              <meshPhysicalMaterial color="#94a3b8" metalness={0.9} roughness={0.1} />
            </mesh>

            {/* Glass Body */}
            <mesh renderOrder={2} position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[1.8, 1.8, 12, 28]} />
              <meshPhysicalMaterial color="#f97316" opacity={0.48} transparent roughness={0.1} clearcoat={1} depthWrite={false} />
            </mesh>
            {/* Rounded Glass Ends */}
            <mesh renderOrder={2} position={[-6, 0, 0]}>
              <sphereGeometry args={[1.8, 24, 14]} />
              <meshPhysicalMaterial color="#f97316" opacity={0.48} transparent roughness={0.1} clearcoat={1} depthWrite={false} />
            </mesh>
            <mesh renderOrder={2} position={[6, 0, 0]}>
              <sphereGeometry args={[1.8, 24, 14]} />
              <meshPhysicalMaterial color="#f97316" opacity={0.48} transparent roughness={0.1} clearcoat={1} depthWrite={false} />
            </mesh>

            {/* Inner Core (Visible through glass) */}
            <mesh castShadow receiveShadow position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.8, 0.8, 10]} />
              <meshPhysicalMaterial color="#ea580c" metalness={0.5} roughness={0.8} />
            </mesh>
            
            {/* Cathode Black Stripe at +X */}
            <mesh castShadow receiveShadow position={[4, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[1.85, 1.85, 1.5, 32]} />
              <meshPhysicalMaterial color="#111" roughness={0.9} />
            </mesh>

            {/* Small Label */}
            <Text position={[-1, 1.9, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={1} color="#111" anchorX="center" anchorY="middle">
              4148
            </Text>
          </group>
        );

case "transistor":
      case "transistor_pnp": return (<group position={[0, 0, 0]}>
            {/* TO-92 D-shape plastic body using extrudeGeometry */}
            <mesh castShadow receiveShadow position={[0, 16, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <extrudeGeometry args={[to92Shape, { depth: 16, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 3 }]} />
              <meshPhysicalMaterial color="#0f172a" roughness={0.7} clearcoat={0.2} />
            </mesh>
            {/* Laser-etched metallic text on the flat face */}
            <Text position={[0, 12, 3.1]} fontSize={2.5} color="#e2e8f0" rotation={[0, 0, 0]}>
              {value || (type === "transistor_pnp" ? "BC558" : "BC548")}
            </Text>
            <Text position={[0, 8.5, 3.1]} fontSize={1.6} color="#cbd5e1" rotation={[0, 0, 0]}>
              {type === "transistor_pnp" ? "PNP" : "NPN"}
            </Text>
            {/* Long realistic pins bent to 0.1" pitch (-10, 0, 10) */}
            {[-10, 0, 10].map((pinX) => (
              <group key={pinX} position={[pinX, -2, 0]}>
                {/* Thick part of pin near body */}
                <mesh castShadow receiveShadow position={[0, 6, 0]}>
                  <boxGeometry args={[1.5, 8, 1.2]} />
                  <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
                </mesh>
                {/* Thin part of pin */}
                <mesh castShadow receiveShadow position={[0, -2, 0]}>
                  <cylinderGeometry args={[0.4, 0.4, 14]} />
                  <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
                </mesh>
              </group>
            ))}
          </group>
        );
      case "mosfet":
      case "mosfet_p":
      case "to220": return (<group position={[0, 0, 0]}>
            {/* Metallic Heat Sink Tab */}
            <mesh castShadow receiveShadow position={[0, 12, 0.5]}>
              <boxGeometry args={[40, 6, 4]} />
              <meshPhysicalMaterial color="#d1d5db" metalness={0.95} roughness={0.2} />
            </mesh>
            {/* Main Plastic Body */}
            <mesh castShadow receiveShadow position={[0, 20, 2]}>
              <boxGeometry args={[40, 32, 12]} />
              <meshPhysicalMaterial color="#111827" roughness={0.8} />
            </mesh>
            {/* Heat Sink Hole */}
            <mesh castShadow receiveShadow position={[0, 32, 0.5]} rotation={[Math.PI/2, 0, 0]}>
               <cylinderGeometry args={[4, 4, 4.2]} />
               <meshPhysicalMaterial color="#d1d5db" metalness={0.95} roughness={0.2} />
            </mesh>
            <mesh castShadow receiveShadow position={[0, 30, 0.5]}>
              <boxGeometry args={[40, 12, 4]} />
              <meshPhysicalMaterial color="#d1d5db" metalness={0.95} roughness={0.2} />
            </mesh>
            {/* Laser-etched Text */}
            <Text
              position={[0, 20, 8.1]}
              fontSize={5}
              color="#a1a1aa"
              anchorX="center"
              anchorY="middle"
            >
              {value || (type === "mosfet" ? "IRFZ44N" : "IRF4905")}
            </Text>
            {/* Pins */}
            {[-10, 0, 10].map((pinX) => (
              <group key={pinX} position={[pinX, 0, isPCB ? 0 : 1]}>
                 <mesh castShadow receiveShadow position={[0, 4, 0]}>
                   <boxGeometry args={[2.5, 6, 1.5]} />
                   <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
                 </mesh>
                 <mesh castShadow receiveShadow position={[0, 1, 0]}>
                   <boxGeometry args={[1.5, 6.0, 1.0]} />
                   <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
                 </mesh>
                 <mesh castShadow receiveShadow position={[0, -4, 0]}>
                   <cylinderGeometry args={[0.4, 0.4, 8]} />
                   <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
                 </mesh>
              </group>
            ))}
          </group>
        );
      case "digital_multimeter":
        return <DigitalMultimeter3D id={id} isActive={isActive} customProps={customProps} reading={reading} />;
      case "voltmeter":
      case "ammeter":
      case "multimeter":
        return (
          <group position={[0, 8, 10]}>
            <mesh castShadow receiveShadow position={[0, 0, -2]}>
              <boxGeometry args={[36, 18, 16]} />
              <meshPhysicalMaterial
                color={
                  type === "voltmeter"
                    ? "#0284c7"
                    : type === "multimeter"
                      ? "#eab308"
                      : "#ea580c"
                }
                roughness={0.7}
                clearcoat={0.1}
              />
            </mesh>
            {/* Rubber bumpers */}
            <mesh castShadow receiveShadow position={[0, 0, -2]}>
              <boxGeometry args={[38, 20, 18]} />
              <meshPhysicalMaterial color="#1f2937" roughness={0.9} transparent opacity={0.3} />
            </mesh>
            {/* Dynamic Real-time Screen */}
            <group position={[0, 1, 5]}>
              <MeterScreen3D id={id} isActive={isActive} type={type} />
            </group>
            {/* Terminals pointing out backwards to align with z=20 */}
            <mesh castShadow receiveShadow position={[-10, -5, 8]}>
              <cylinderGeometry args={[2, 2, 4]} />
              <meshPhysicalMaterial color="#ef4444" />
            </mesh>
            <mesh castShadow receiveShadow position={[-10, -5, 10]} rotation={[Math.PI/2, 0, 0]}>
               <cylinderGeometry args={[0.4, 0.4, 4]} />
               <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} clearcoat={0.5} />
            </mesh>

            <mesh castShadow receiveShadow position={[10, -5, 8]}>
              <cylinderGeometry args={[2, 2, 4]} />
              <meshPhysicalMaterial
                color="#111"
                roughness={0.6}
              />
            </mesh>
            <mesh castShadow receiveShadow position={[10, -5, 10]} rotation={[Math.PI/2, 0, 0]}>
               <cylinderGeometry args={[0.4, 0.4, 4]} />
               <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} clearcoat={0.5} />
            </mesh>
          </group>
        );
      case "oscilloscope":
        return (
          <group position={[0, 20, 10]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[80, 40, 40]} />
              <meshPhysicalMaterial color="#cbd5e1" roughness={0.8} clearcoat={0.1} />
            </mesh>
            {/* Rubber protective bumpers */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[82, 42, 38]} />
              <meshPhysicalMaterial color="#1e293b" roughness={0.9} transparent opacity={0.3} />
            </mesh>
            {/* Screen bezel */}
            <mesh castShadow receiveShadow position={[-15, 0, -21]}>
              <boxGeometry args={[44, 30, 2]} />
              <meshPhysicalMaterial color="#0f172a" />
            </mesh>
            {/* Screen */}
            <mesh castShadow receiveShadow position={[-15, 0, -22.1]}>
              <planeGeometry args={[40, 26]} />
              <meshPhysicalMaterial color="#111827" />
            </mesh>
            {/* Waveform active */}
            {isActive && (
              <>
                <mesh castShadow receiveShadow position={[-15, 0, -22.2]}>
                  <planeGeometry args={[30, 14]} />
                  <meshPhysicalMaterial
                    color="#22c55e"
                    emissive="#22c55e"
                    emissiveIntensity={2}
                    wireframe
                    transparent
                    opacity={0.1}
                  />
                </mesh>
                <group position={[0, 0, 10]}>
                  <OscilloscopeScreen3D id={id} isActive={isActive} customProps={customProps} />
                </group>
              </>
            )}
            {/* Knobs */}
            <mesh castShadow receiveShadow position={[18, 5, -20]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[3, 3, 4]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[30, 5, -20]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[2, 2, 4]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[18, -8, -20]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[2, 2, 3]} />
              <meshPhysicalMaterial color="#cbd5e1" />
            </mesh>

            {/* Probes/Pins mapping to pinmap (Z=40 relative to origin -> Z=30 relative to this group since group is at Z=10) */}
            {/* Left Channel (CH1) */}
            <mesh castShadow receiveShadow position={[-20, -10, 25]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[3, 3, 4]} />
              <meshPhysicalMaterial color="#0f172a" />
            </mesh>
            <mesh castShadow receiveShadow position={[-20, -10, 28]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[2, 2, 4]} />
              <meshPhysicalMaterial
                color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8}
              />
            </mesh>
            {/* Right Channel (CH2) */}
            <mesh castShadow receiveShadow position={[20, -10, 25]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[3, 3, 4]} />
              <meshPhysicalMaterial color="#0f172a" />
            </mesh>
            <mesh castShadow receiveShadow position={[20, -10, 28]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[2, 2, 4]} />
              <meshPhysicalMaterial
                color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8}
              />
            </mesh>
          </group>
        );

      
      case "relay":
        return (
          <group position={[0, 9.5, 0]} scale={[1.25, 1.25, 1.25]}>
            {/* Realistic Songle Type Relay Box */}
            <mesh castShadow receiveShadow position={[0, 0, 0]}>
              <boxGeometry args={[26, 20, 19]} />
              <meshPhysicalMaterial color="#1d4ed8" roughness={0.36} clearcoat={0.35} />
            </mesh>
            {/* Base skirt lip */}
            <mesh castShadow receiveShadow position={[0, -9.2, 0]}>
              <boxGeometry args={[27, 1.6, 20]} />
              <meshStandardMaterial color="#1e3a8a" roughness={0.55} />
            </mesh>
            {/* Relay Etched Text */}
            <Text position={[0, 10.15, -3]} rotation={[-Math.PI/2, 0, -Math.PI/2]} fontSize={3.2} color="#f8fafc" anchorX="center" anchorY="middle">SONGLE</Text>
            <Text position={[0, 10.15, 2]} rotation={[-Math.PI/2, 0, -Math.PI/2]} fontSize={2.1} color="#dbeafe" anchorX="center" anchorY="middle">10A 250VAC</Text>
            <Text position={[3.5, 10.15, 5.5]} rotation={[-Math.PI/2, 0, -Math.PI/2]} fontSize={1.5} color="#bfdbfe" anchorX="center" anchorY="middle">SRD-05VDC</Text>
            {/* Coil & COM pins */}
            {[-6, 0, 6].map((z, i) => (
              <mesh castShadow receiveShadow key={i} position={[-6, -11.5, z]}>
                <cylinderGeometry args={[0.5, 0.5, 6, 10]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.22} />
              </mesh>
            ))}
            {/* NO / NC pins */}
            {[-6, 6].map((z, i) => (
              <mesh castShadow receiveShadow key={i} position={[6, -11.5, z]}>
                <cylinderGeometry args={[0.5, 0.5, 6, 10]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.22} />
              </mesh>
            ))}
          </group>
        );

      case "relay_module":
        return (
          <group position={[0, 0.8, 0]} scale={[1.22, 1.22, 1.22]}>
            {/* PCB Base */}
            <mesh castShadow receiveShadow position={[0, 0, 0]}>
              <boxGeometry args={[54, 1.8, 36]} />
              <meshPhysicalMaterial color="#0f2952" roughness={0.65} clearcoat={0.2} />
            </mesh>
            {/* Corner Mounting Holes */}
            {[[-23, -14], [23, -14], [-23, 14], [23, 14]].map(([hx, hz], idx) => (
              <mesh key={`rm_mh_${idx}`} position={[hx, 0.1, hz]}>
                <cylinderGeometry args={[1.8, 1.8, 2.0, 14]} />
                <meshStandardMaterial color="#eab308" metalness={0.8} roughness={0.3} />
              </mesh>
            ))}
            {/* Relay Cube */}
            <mesh castShadow receiveShadow position={[0, 10.2, 0]}>
              <boxGeometry args={[24, 19, 18]} />
              <meshPhysicalMaterial color="#1d4ed8" roughness={0.35} clearcoat={0.35} />
            </mesh>
            <Text position={[0, 19.9, -2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={3.1} color="#f8fafc" anchorX="center" anchorY="middle">SONGLE</Text>
            <Text position={[0, 19.9, 3]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.0} color="#dbeafe" anchorX="center" anchorY="middle">10A 250VAC</Text>
            {/* Green 3-Screw Output Terminal Block */}
            <mesh castShadow receiveShadow position={[-17.5, 5.2, 0]}>
              <boxGeometry args={[10, 9.5, 24]} />
              <meshStandardMaterial color="#16a34a" roughness={0.55} />
            </mesh>
            {[-7.5, 0, 7.5].map((z, i) => (
              <mesh key={`rm_scr_${i}`} position={[-17.5, 10.1, z]}>
                <cylinderGeometry args={[2.1, 2.1, 0.8, 14]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.25} />
              </mesh>
            ))}
            {/* Input Pin Header */}
            <mesh castShadow receiveShadow position={[18, 2.0, 0]}>
              <boxGeometry args={[2.8, 2.8, 12]} />
              <meshStandardMaterial color="#111827" roughness={0.7} />
            </mesh>
            {[-3, 0, 3].map((z, i) => (
              <mesh castShadow receiveShadow key={i} position={[18, 3.6, z]}>
                <cylinderGeometry args={[0.42, 0.42, 8.5, 10]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
              </mesh>
            ))}
            {/* Terminal Block Pins (going down) */}
            {[-7.5, 0, 7.5].map((z, i) => (
              <mesh castShadow receiveShadow key={'term_'+i} position={[-17.5, -1.8, z]}>
                <cylinderGeometry args={[0.5, 0.5, 4.5, 10]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
              </mesh>
            ))}
            {/* Input Header Pins (going down) */}
            {[-3, 0, 3].map((z, i) => (
              <mesh castShadow receiveShadow key={'in_'+i} position={[18, -1.8, z]}>
                <cylinderGeometry args={[0.45, 0.45, 4.5, 10]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.18} />
              </mesh>
            ))}
            {/* Optocoupler IC & Status LEDs */}
            <mesh castShadow receiveShadow position={[14.5, 1.5, -8.5]}>
              <boxGeometry args={[5.5, 2.0, 4.5]} />
              <meshStandardMaterial color="#09090b" roughness={0.6} />
            </mesh>
            <mesh castShadow receiveShadow position={[15, 1.8, 8.5]}>
              <boxGeometry args={[2.2, 1.6, 1.8]} />
              <meshStandardMaterial color={isActive ? "#22c55e" : "#052e16"} emissive={isActive ? "#22c55e" : "#000000"} emissiveIntensity={isActive ? 2.4 : 0} />
            </mesh>
            <mesh castShadow receiveShadow position={[18.5, 1.8, 8.5]}>
              <boxGeometry args={[2.2, 1.6, 1.8]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.6} />
            </mesh>
          </group>
        );

      
      case "led": {
        const ledColor = customProps?.color?.toLowerCase() === "green" ? "#22c55e" :
                         customProps?.color?.toLowerCase() === "blue" ? "#3b82f6" :
                         customProps?.color?.toLowerCase() === "yellow" ? "#eab308" :
                         customProps?.color?.toLowerCase() === "white" ? "#f8fafc" : "#ef4444";
        return (
          <group position={[0, 7.5, 0]}>
            {/* External metal leads below glass flange (Anode + left longer, Cathode − right flat side) */}
            <mesh castShadow receiveShadow position={[-5, -7.2, 0]}>
               <cylinderGeometry args={[0.38, 0.38, 8.2, 10]} />
               <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.22} />
            </mesh>
            <mesh castShadow receiveShadow position={[5, -6.2, 0]}>
               <cylinderGeometry args={[0.38, 0.38, 6.4, 10]} />
               <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.24} />
            </mesh>

            {/* Internal Anode (+) & Cathode (−) metal posts + curved reflector cup + die + bond wire CLEANLY INSIDE glass dome */}
            <mesh position={[-1.4, -0.2, 0]}>
               <boxGeometry args={[0.65, 5.2, 0.45]} />
               <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.2} />
            </mesh>
            <mesh position={[1.4, -0.5, 0]}>
               <boxGeometry args={[1.25, 4.8, 0.5]} />
               <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
            </mesh>
            {/* Reflector anvil cup on cathode post */}
            <mesh position={[1.1, 2.2, 0]}>
               <cylinderGeometry args={[1.3, 0.7, 1.2, 12]} />
               <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.22} />
            </mesh>
            {/* Semiconductor light-emitting die */}
            <mesh position={[1.1, 2.9, 0]}>
               <sphereGeometry args={[0.75, 12, 12]} />
               <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={isActive ? 2.6 : 0.2} />
            </mesh>
            {/* Thin gold bond wire connecting anode to die */}
            <mesh position={[-0.1, 3.0, 0]} rotation={[0, 0, -1.25]}>
               <cylinderGeometry args={[0.09, 0.09, 2.6, 6]} />
               <meshStandardMaterial color="#fbbf24" metalness={0.95} roughness={0.2} />
            </mesh>

            {/* Base glass flange with flat cathode bevel */}
            <mesh position={[0, -3.1, 0]}>
               <cylinderGeometry args={[4.4, 4.4, 1.0, 28]} />
               <meshPhysicalMaterial color={ledColor} transparent opacity={0.5} roughness={0.14} clearcoat={0.9} depthWrite={false} />
            </mesh>
            {/* Translucent glass cylinder body (depthWrite=false reveals internal pins clearly inside) */}
            <mesh renderOrder={2} position={[0, 0.8, 0]}>
               <cylinderGeometry args={[3.7, 3.85, 6.8, 28]} />
               <meshPhysicalMaterial color={ledColor} transparent opacity={isActive ? 0.48 : 0.36} emissive={ledColor} emissiveIntensity={isActive ? 1.15 : 0} roughness={0.08} clearcoat={1.0} depthWrite={false} />
            </mesh>
            {/* Rounded dome top */}
            <mesh renderOrder={2} position={[0, 4.2, 0]}>
               <sphereGeometry args={[3.7, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
               <meshPhysicalMaterial color={ledColor} transparent opacity={isActive ? 0.5 : 0.36} emissive={ledColor} emissiveIntensity={isActive ? 1.25 : 0} roughness={0.07} clearcoat={1.0} depthWrite={false} />
            </mesh>
          </group>
        );
      }
      case "lamp": {
        const lampReadingRaw = typeof window !== "undefined" && id ? (window as any)._circuitReadings?.[id] : undefined;
        const lampRatio = lampReadingRaw && !isNaN(parseFloat(lampReadingRaw))
          ? Math.min(Math.max(parseFloat(lampReadingRaw), 0), 1.65)
          : (isActive ? 1 : 0);
        const lampLit = isActive && lampRatio > 0.04 && lampReadingRaw !== "BROKEN!";
        const lampColor = lampRatio < 0.35 ? "#fb923c" : lampRatio < 0.75 ? "#fbbf24" : "#fef08a";
        const lampEmissive = lampRatio < 0.35 ? "#ea580c" : lampRatio < 0.75 ? "#f59e0b" : "#fde047";
        return (
          <group position={[0, isPCB ? 14 : 12, 0]} scale={isPCB ? [2.1, 2.1, 2.1] : [1.85, 1.85, 1.85]}>
            {/* Ceramic Mounting Collar */}
            <mesh castShadow receiveShadow position={[0, -2.5, 0]}>
              <cylinderGeometry args={[6.2, 6.6, 2.2, 24]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.55} />
            </mesh>
            {/* Ribbed Brass Screw Socket Base */}
            <mesh castShadow receiveShadow position={[0, -5.6, 0]}>
              <cylinderGeometry args={[5.4, 4.9, 4.4, 24]} />
              <meshStandardMaterial color="#ca8a04" metalness={0.85} roughness={0.32} />
            </mesh>
            <mesh castShadow receiveShadow position={[0, -4.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[5.35, 0.35, 8, 24]} />
              <meshStandardMaterial color="#eab308" metalness={0.88} roughness={0.28} />
            </mesh>
            <mesh castShadow receiveShadow position={[0, -6.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[5.05, 0.35, 8, 24]} />
              <meshStandardMaterial color="#a16207" metalness={0.88} roughness={0.32} />
            </mesh>
            {/* Dark Contact Ring */}
            <mesh castShadow receiveShadow position={[0, -8.3, 0]}>
              <cylinderGeometry args={[3.4, 2.2, 1.6, 20]} />
              <meshStandardMaterial color="#1e293b" roughness={0.6} />
            </mesh>
            {/* Glass Bulb Neck */}
            <mesh castShadow receiveShadow position={[0, 1.2, 0]}>
              <cylinderGeometry args={[7.2, 5.4, 5.4, 24]} />
              <meshPhysicalMaterial
                color={lampLit ? lampColor : "#f8fafc"}
                transparent
                opacity={lampLit ? Math.min(0.84, 0.38 + lampRatio * 0.4) : 0.38}
                roughness={0.08}
                clearcoat={1.0}
                emissive={lampEmissive}
                emissiveIntensity={lampLit ? 0.35 + lampRatio * 1.8 : 0}
              />
            </mesh>
            {/* Main Bulb Glass Dome */}
            <mesh castShadow receiveShadow position={[0, 8.2, 0]}>
              <sphereGeometry args={[9.2, 28, 24]} />
              <meshPhysicalMaterial
                color={lampLit ? lampColor : "#f1f5f9"}
                transparent
                opacity={lampLit ? Math.min(0.88, 0.4 + lampRatio * 0.44) : 0.42}
                roughness={0.06}
                clearcoat={1.0}
                emissive={lampEmissive}
                emissiveIntensity={lampLit ? 0.5 + lampRatio * 2.5 : 0}
              />
            </mesh>
            {/* Inner Tungsten Filament Core */}
            <mesh position={[0, 6.2, 0]}>
              <torusGeometry args={[2.5, 0.45, 8, 18]} />
              <meshStandardMaterial
                color={lampLit ? "#ffffff" : "#64748b"}
                emissive={lampLit ? lampEmissive : "#000000"}
                emissiveIntensity={lampLit ? 1.2 + lampRatio * 4.5 : 0}
              />
            </mesh>
            {lampLit && (
              <pointLight position={[0, 8.5, 0]} color={lampEmissive} intensity={0.4 + lampRatio * 2.6} distance={130} decay={2} />
            )}
            {/* Electrical Leads */}
            <mesh castShadow receiveShadow position={[-4.8, -10.5, 0]}>
              <cylinderGeometry args={[0.38, 0.38, 5, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
            </mesh>
            <mesh castShadow receiveShadow position={[4.8, -10.5, 0]}>
              <cylinderGeometry args={[0.38, 0.38, 5, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
            </mesh>
          </group>
        );
      }
      case "pushbutton":
      case "switch":
        return (
          <group position={[0, 3, 0]}>
            <mesh castShadow receiveShadow position={[0, 0, 0]}>
               <boxGeometry args={[24, 6, 24]} />
               <meshPhysicalMaterial color="#1a1a1a" />
            </mesh>
            <mesh castShadow receiveShadow position={[0, isClosed ? 2 : 4, 0]}>
               <cylinderGeometry args={[6, 6, 4]} />
               <meshPhysicalMaterial color="#ef4444" />
            </mesh>
            {/* Pins for typical 6x6 tactile button (often spaced ~5mm x ~6.5mm). We'll assume typical breadboard insertion points. */}
            <mesh castShadow receiveShadow position={[-10, -3, -7.5]}>
               <cylinderGeometry args={[0.4, 0.4, 6]} />
               <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[10, -3, -7.5]}>
               <cylinderGeometry args={[0.4, 0.4, 6]} />
               <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[-10, -3, 7.5]}>
               <cylinderGeometry args={[0.4, 0.4, 6]} />
               <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[10, -3, 7.5]}>
               <cylinderGeometry args={[0.4, 0.4, 6]} />
               <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
            </mesh>
          </group>
        );
      case "buzzer":
        return (
          <group position={[0, 4, 0]}>
            <mesh castShadow receiveShadow position={[0, 0, 0]}>
              <cylinderGeometry args={[9, 9, 10]} />
              <meshPhysicalMaterial color="#111" />
            </mesh>
            <mesh castShadow receiveShadow position={[0, 4.1, 0]}>
              <cylinderGeometry args={[1, 1, 0.1]} />
              <meshPhysicalMaterial color="#000" />
            </mesh>
            <mesh castShadow receiveShadow position={[-5, -6, 0]}>
              <cylinderGeometry args={[0.3, 0.3, 6]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} clearcoat={0.5} />
            </mesh>
            <mesh castShadow receiveShadow position={[5, -6, 0]}>
              <cylinderGeometry args={[0.3, 0.3, 6]} />
              <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} clearcoat={0.5} />
            </mesh>
          </group>
        );
      case "motor": return (<group position={[0, 8, 10]}>
            <mesh castShadow receiveShadow position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[8, 8, 20]} />
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.9} roughness={0.4} />
            </mesh>
            <mesh castShadow receiveShadow position={[12, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[1, 1, 6]} />
              <meshPhysicalMaterial color="#94a3b8" metalness={0.8} />
            </mesh>
            {/* Terminals descending to pads at z = -11, x = -4, 4 */}
            <mesh castShadow receiveShadow position={[-4, 0, -8]}>
              <boxGeometry args={[2, 2, 6]} />
              <meshPhysicalMaterial color="#fbbf24" metalness={0.8} />
            </mesh>
            <mesh castShadow receiveShadow position={[4, 0, -8]}>
              <boxGeometry args={[2, 2, 6]} />
              <meshPhysicalMaterial color="#fbbf24" metalness={0.8} />
            </mesh>
            {/* Pins descending to board */}
            <mesh castShadow receiveShadow position={[-4, -4, -11]}>
              <cylinderGeometry args={[0.5, 0.5, 8]} />
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.95} roughness={0.2} />
            </mesh>
            <mesh castShadow receiveShadow position={[4, -4, -11]}>
              <cylinderGeometry args={[0.5, 0.5, 8]} />
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.95} roughness={0.2} />
            </mesh>
          </group>
        );
            case "battery_9v":
            case "battery": {
             const voltageLabel = value ? (value.toUpperCase().includes("V") ? value.toUpperCase() : `${value}V`) : "9V";
             return (<group position={[0, 12, 0]}>
             {/* Main Battery Body - Metal Shell with rounded edges approximated by a cylinder inside a box, or just nice materials */}
             <mesh castShadow receiveShadow position={[0, 0, 0]}>
               <boxGeometry args={[26, 26, 16]} />
               <meshPhysicalMaterial color="#0f172a" roughness={0.7} metalness={0.2} />
             </mesh>
             {/* Yellow stripe / Label area */}
             <mesh castShadow receiveShadow position={[0, -4, 0]}>
               <boxGeometry args={[26.2, 8, 16.2]} />
               <meshPhysicalMaterial color="#eab308" roughness={0.8} />
             </mesh>
             <Text position={[0, -4, 8.2]} fontSize={5} color="#111827">{voltageLabel} HEAVY DUTY</Text>
             <Text position={[0, 5, 8.1]} fontSize={8} color="#eab308">{voltageLabel}</Text>
             {isPCB ? (
               <>
                 {/* PCB Battery Clip Terminals going directly down to pads at x = -10, 10, z = 0 */}
                 <mesh castShadow receiveShadow position={[-10, -13, 0]}>
                   <cylinderGeometry args={[0.5, 0.5, 4, 8]} />
                   <meshPhysicalMaterial color="#cbd5e1" metalness={0.95} roughness={0.2} />
                 </mesh>
                 <mesh castShadow receiveShadow position={[10, -13, 0]}>
                   <cylinderGeometry args={[0.5, 0.5, 4, 8]} />
                   <meshPhysicalMaterial color="#cbd5e1" metalness={0.95} roughness={0.2} />
                 </mesh>
                 {/* Battery Clips */}
                 <mesh castShadow receiveShadow position={[-10, -11, 0]}>
                   <boxGeometry args={[3, 2, 4]} />
                   <meshPhysicalMaterial color="#94a3b8" metalness={0.9} />
                 </mesh>
                 <mesh castShadow receiveShadow position={[10, -11, 0]}>
                   <boxGeometry args={[3, 2, 4]} />
                   <meshPhysicalMaterial color="#94a3b8" metalness={0.9} />
                 </mesh>
               </>
             ) : (
               <>
                 {/* Terminals extending to z=-40 */}
                 {/* Positive (Smaller Hex/Circular Snap) */}
                 <mesh castShadow receiveShadow position={[-6, 0, -10]} rotation={[Math.PI/2, 0, 0]}>
                    <cylinderGeometry args={[2.5, 2.5, 4, 16]} />
                    <meshPhysicalMaterial color="#cbd5e1" metalness={0.9} />
                 </mesh>
                 <mesh castShadow receiveShadow position={[-6, 0, -20]} rotation={[Math.PI/2, 0, 0]}>
                    <cylinderGeometry args={[0.5, 0.5, 40]} />
                    <meshPhysicalMaterial color="#ef4444" roughness={0.5} />
                 </mesh>
                 <Text position={[-6, 14, -8]} rotation={[0, 0, 0]} fontSize={5} color="#ef4444">+</Text>
                 {/* Negative (Larger Crown Snap) */}
                 <mesh castShadow receiveShadow position={[6, 0, -10]} rotation={[Math.PI/2, 0, 0]}>
                    <cylinderGeometry args={[3.5, 3.5, 4, 6]} />
                    <meshPhysicalMaterial color="#cbd5e1" metalness={0.9} />
                 </mesh>
                 <mesh castShadow receiveShadow position={[6, 0, -20]} rotation={[Math.PI/2, 0, 0]}>
                    <cylinderGeometry args={[0.5, 0.5, 40]} />
                    <meshPhysicalMaterial color="#111827" roughness={0.5} />
                 </mesh>
                 <Text position={[6, 14, -8]} rotation={[0, 0, 0]} fontSize={5} color="#cbd5e1">-</Text>
                 
                 {/* Terminals bridging to -10/10 layout to match pinmap */}
                 <mesh castShadow receiveShadow position={[-8, 0, -40]} rotation={[0, 0, Math.PI/2]}>
                    <cylinderGeometry args={[0.5, 0.5, 4]} />
                    <meshPhysicalMaterial color="#ef4444" roughness={0.5} />
                 </mesh>
                 <mesh castShadow receiveShadow position={[8, 0, -40]} rotation={[0, 0, Math.PI/2]}>
                    <cylinderGeometry args={[0.5, 0.5, 4]} />
                    <meshPhysicalMaterial color="#111827" roughness={0.5} />
                 </mesh>
               </>
             )}

          </group>
        );
        }
      case "powersupply": {
        if (isPCB) return <ScrewTerminalBlock3D scale={[1.8, 1.8, 1.8]} />;
        const pval = customProps?.voltage ? customProps.voltage : "5V";
        const cval = customProps?.current ? customProps.current : "1A";
        return (
          <group position={[0, 10, 15]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[40, 20, 25]} />
              <meshPhysicalMaterial color="#e2e8f0" roughness={0.8} />
            </mesh>
            {/* Front Panel */}
            <mesh castShadow receiveShadow position={[0, 0, 12.6]}>
              <boxGeometry args={[38, 18, 0.5]} />
              <meshPhysicalMaterial color="#1e293b" />
            </mesh>
            {/* Screen */}
            <group position={[0, 3, 12.7]}>
               <mesh castShadow receiveShadow>
                 <boxGeometry args={[26, 10, 0.2]} />
                 <meshPhysicalMaterial color="#020617" />
               </mesh>
               <PowerSupplyDisplay3D id={id} isActive={isActive} defaultValue={pval} defaultMaxCurrent={parseFloat(cval)} />
            </group>
            {/* Terminals extending to z=25 where the PCB pad is */}
            {/* VCC Terminal */}
            <mesh castShadow receiveShadow position={[-10, -5, 14]}>
              <cylinderGeometry args={[2, 2, 4]} />
              <meshPhysicalMaterial color="#ef4444" roughness={0.6} />
            </mesh>
            <mesh castShadow receiveShadow position={[-10, -8, 20]} rotation={[Math.PI/2, 0, 0]}>
               <cylinderGeometry args={[0.5, 0.5, 10]} />
               <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} clearcoat={0.5} />
            </mesh>

            {/* GND Terminal */}
            <mesh castShadow receiveShadow position={[10, -5, 14]}>
              <cylinderGeometry args={[2, 2, 4]} />
              <meshPhysicalMaterial color="#111" roughness={0.6} />
            </mesh>
            <mesh castShadow receiveShadow position={[10, -8, 20]} rotation={[Math.PI/2, 0, 0]}>
               <cylinderGeometry args={[0.5, 0.5, 10]} />
               <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} clearcoat={0.5} />
            </mesh>
          </group>
        );
      }
      case "ac_source": {
        if (isPCB) return <ScrewTerminalBlock3D scale={[1.8, 1.8, 1.8]} />;
        const acCurrent = reading || (parseFloat((customProps?.currentLimit ?? 2).toString())).toFixed(2) + " A";
        return (
          <group position={[0, 10, 15]}>
            {/* Main Chassis */}
            <mesh castShadow receiveShadow position={[0, 0, 0]}>
               <boxGeometry args={[26, 16, 24]} />
               <meshPhysicalMaterial color="#475569" metalness={0.6} roughness={0.4} />
            </mesh>
            {/* Front Panel */}
            <mesh castShadow receiveShadow position={[0, 0, 12.1]}>
               <planeGeometry args={[24, 14]} />
               <meshPhysicalMaterial color="#0f172a" />
            </mesh>
            
            {/* Sine Wave Graphic */}
            <Text position={[0, 4.4, 12.2]} fontSize={1.85} color="#f59e0b" anchorX="center">
               ~ AC {customProps?.frequency ?? 50}Hz {customProps?.voltageMode === "Peak" ? "Vp" : "RMS"} ~
            </Text>

            {/* Display Screen */}
            <mesh castShadow receiveShadow position={[0, 0, 12.2]}>
               <boxGeometry args={[18, 4.6, 0.2]} />
               <meshPhysicalMaterial color="#020617" />
            </mesh>
            {/* Real-time Display Value */}
            <Text position={[-4.2, 0, 12.4]} fontSize={2.2} color="#fbbf24" anchorX="center" anchorY="middle">
               {String(value || "220").replace(/V$/i, "")}V
            </Text>
            <Text position={[4.2, 0, 12.4]} fontSize={2.1} color="#34d399" anchorX="center" anchorY="middle">
               {acCurrent}
            </Text>

            {/* Terminals */}
            <mesh castShadow receiveShadow position={[-6, -5, 12.5]} rotation={[Math.PI/2, 0, 0]}>
               <cylinderGeometry args={[1.5, 1.5, 2]} />
               <meshPhysicalMaterial color="#ef4444" /> {/* Live */}
            </mesh>
            <mesh castShadow receiveShadow position={[6, -5, 12.5]} rotation={[Math.PI/2, 0, 0]}>
               <cylinderGeometry args={[1.5, 1.5, 2]} />
               <meshPhysicalMaterial color="#3b82f6" /> {/* Neutral */}
            </mesh>
          </group>
        );
      }
      case "potentiometer": return (<group position={[0, 5, 0]}>
             {/* Metal base shell */}
             <mesh castShadow receiveShadow position={[0, -2, 0]}>
               <cylinderGeometry args={[12, 12, 8, 32]} />
               <meshPhysicalMaterial color="#94a3b8" metalness={0.9} roughness={0.4} />
             </mesh>
             {/* Base bottom plastic */}
             <mesh castShadow receiveShadow position={[0, -6.5, 0]}>
               <cylinderGeometry args={[11.8, 11.8, 1, 32]} />
               <meshPhysicalMaterial color="#0f172a" />
             </mesh>
             {/* Shaft Base/Thread */}
             <mesh castShadow receiveShadow position={[0, 3.5, 0]}>
               <cylinderGeometry args={[4.5, 4.5, 3, 32]} />
               <meshPhysicalMaterial color="#cbd5e1" metalness={0.9} roughness={0.3} />
             </mesh>
             {/* Rotating Shaft with flat cut */}
             <mesh castShadow receiveShadow position={[0, 9, 0]}>
               <cylinderGeometry args={[3.5, 3.5, 8, 32, 1, false, 0, Math.PI * 1.8]} />
               <meshPhysicalMaterial color="#94a3b8" metalness={0.7} roughness={0.5} />
             </mesh>
             <mesh castShadow receiveShadow position={[0, 9, 0]}>
                <boxGeometry args={[3, 8, 7]} />
                <meshPhysicalMaterial color="#94a3b8" metalness={0.7} roughness={0.5} />
             </mesh>
             {/* Pins */}
             {[-10, 0, 10].map(x => (
               <mesh castShadow receiveShadow key={x} position={[x, -8, 12]}>
                 <boxGeometry args={[1, 4, 0.5]} />
                 <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
               </mesh>
             ))}
             {/* Lead extensions from pin to body */}
             {[-10, 0, 10].map(x => (
               <mesh castShadow receiveShadow key={'ext'+x} position={[x/2, -6, 6]}>
                 <cylinderGeometry args={[0.3, 0.3, 12]} />
                 <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
               </mesh>
             ))}
          </group>
        );
      case "ground":
        return null; // Ground is usually implicit or just a trace/symbol
      case "arduino_uno":
        return <ArduinoUno3D isPCB={isPCB} />;
      
      case "esp32_cam":
        return <ESP32_CAM3D isPCB={isPCB} />;
      case "xiao_esp32_sense":
        return (
          <group position={[0, 0, 0]}>
            {/* Compact Matte Black XIAO ESP32S3 PCB */}
            <mesh castShadow receiveShadow position={[0, 1.2, 0]}>
              <boxGeometry args={[35, 2.2, 42]} />
              <meshPhysicalMaterial color="#0f172a" roughness={0.6} />
            </mesh>
            {/* USB-C Metallic Port */}
            <mesh castShadow receiveShadow position={[0, 3.8, -17.5]}>
              <boxGeometry args={[14, 4.4, 9.5]} />
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.92} roughness={0.22} />
            </mesh>
            <mesh position={[0, 3.8, -22.3]}>
              <boxGeometry args={[10, 2.1, 0.6]} />
              <meshPhysicalMaterial color="#09090b" roughness={0.8} />
            </mesh>
            {/* Main ESP32-S3 Shield */}
            <mesh castShadow receiveShadow position={[0, 3.8, 3]}>
              <boxGeometry args={[22, 3.2, 24]} />
              <meshPhysicalMaterial color="#94a3b8" metalness={0.88} roughness={0.28} />
            </mesh>
            {/* Snap-on Sense Daughterboard (Camera + Mic) */}
            <mesh castShadow receiveShadow position={[0, 7.6, 3]}>
              <boxGeometry args={[26, 2.0, 26]} />
              <meshPhysicalMaterial color="#1e293b" roughness={0.55} />
            </mesh>
            {/* OV2640 Camera Module Barrel & Coated Glass Lens */}
            <mesh castShadow receiveShadow position={[0, 11.2, 1.5]}>
              <boxGeometry args={[15, 5.2, 15]} />
              <meshPhysicalMaterial color="#111827" roughness={0.45} />
            </mesh>
            <mesh castShadow receiveShadow position={[0, 14.8, 1.5]}>
              <cylinderGeometry args={[6.2, 6.6, 2.6, 28]} />
              <meshPhysicalMaterial color="#09090b" metalness={0.5} roughness={0.3} />
            </mesh>
            <mesh position={[0, 16.2, 1.5]}>
              <cylinderGeometry args={[4.2, 4.2, 0.4, 24]} />
              <meshPhysicalMaterial color="#1d4ed8" metalness={0.2} roughness={0.08} clearcoat={1.0} />
            </mesh>
            {/* Gold MEMS Microphone & Reset/Boot buttons */}
            <mesh castShadow receiveShadow position={[-8.5, 9.2, 11]}>
              <boxGeometry args={[5.5, 1.6, 4.5]} />
              <meshPhysicalMaterial color="#fbbf24" metalness={0.94} roughness={0.2} />
            </mesh>
            <mesh position={[7, 9.0, 11]}>
              <boxGeometry args={[2.5, 1.0, 1.8]} />
              <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={1.0} />
            </mesh>
            {/* 7 Left + 7 Right gold castellated pins matching exact pinmap (±17.5, -15+i*5) */}
            {!isPCB && Array.from({ length: 7 }).map((_, i) => {
              const z = -15 + i * 5;
              return (
                <group key={i}>
                  <mesh castShadow receiveShadow position={[-17.5, -1.5, z]}>
                    <cylinderGeometry args={[0.6, 0.6, 7, 10]} />
                    <meshPhysicalMaterial color="#fbbf24" metalness={0.9} roughness={0.22} />
                  </mesh>
                  <mesh castShadow receiveShadow position={[17.5, -1.5, z]}>
                    <cylinderGeometry args={[0.6, 0.6, 7, 10]} />
                    <meshPhysicalMaterial color="#fbbf24" metalness={0.9} roughness={0.22} />
                  </mesh>
                </group>
              );
            })}
            <Text position={[0, 8.75, -7]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2.4} color="#2dd4bf" anchorX="center" anchorY="middle">
              XIAO S3
            </Text>
          </group>
        );
      case "esp32":
        return <ESP32_3D isPCB={isPCB} />;
      case "esp32s3":
        return <ESP32_3D isPCB={isPCB} isS3={true} />;
      case "raspberry_pi":
        return <RaspberryPi3D isPCB={isPCB} />;
      case "ntc":
      case "thermistor":
        return <NTC3D isPCB={isPCB} />;
      case "ldr":
      case "ldr_smd":
      case "photoresistor":
        return <LDR3D />;
      case "cr2032":
      case "coin_cell":
        return <CR20323D />;
      case "oled":
        return <OLED3D isActive={isActive} />;
      case "seven_segment":
        return <SevenSegment3D isActive={isActive} value={value} />;

      case "a4988":
        return (
          <group position={[0, 0, 0]}>
            {/* PCB */}
            <mesh castShadow receiveShadow position={[0, 1.5, 0]}>
              <boxGeometry args={[15, 1.5, 20]} />
              <meshPhysicalMaterial color="#dc2626" roughness={0.8} />
            </mesh>
            {/* Main IC */}
            <mesh castShadow receiveShadow position={[0, 2.5, 0]}>
              <boxGeometry args={[6, 1, 6]} />
              <meshPhysicalMaterial color="#111827" />
            </mesh>
            {/* Heat sink */}
            <mesh castShadow receiveShadow position={[0, 3.5, 0]}>
              <boxGeometry args={[5, 1, 5]} />
              <meshPhysicalMaterial color="#d1d5db" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh castShadow receiveShadow position={[0, 4.0, 0]}>
              <boxGeometry args={[5, 0.5, 1]} />
              <meshPhysicalMaterial color="#94a3b8" metalness={0.9} />
            </mesh>
            {/* Trimpot */}
            <mesh castShadow receiveShadow position={[0, 2.5, -6]}>
              <cylinderGeometry args={[2, 2, 1, 16]} />
              <meshPhysicalMaterial color="#fbbf24" metalness={0.9} />
            </mesh>
            {/* Pins */}
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
              const z = -7.5 + i * 2;
              return (
                <group key={i}>
                  <mesh castShadow receiveShadow position={[-6.5, -1, z]}>
                    <cylinderGeometry args={[0.4, 0.4, 6]} />
                    <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
                  </mesh>
                  <mesh castShadow receiveShadow position={[6.5, -1, z]}>
                    <cylinderGeometry args={[0.4, 0.4, 6]} />
                    <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.15} clearcoat={0.8} />
                  </mesh>
                </group>
              );
            })}
          </group>
        );


      case "mounting_hole":
        return (
          <group position={[0, isPCB ? 0 : 2, 0]}>
            {isPCB ? (
              <group>
                {/* Plated hole ring */}
                <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[1.5, 3.5, 32]} />
                  <meshPhysicalMaterial color="#d4af37" metalness={1} roughness={0.2} side={THREE.DoubleSide} />
                </mesh>
                {/* Screw head (silver/metal) inside */}
                <mesh position={[0, 0.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[2.8, 2.8, 0.8, 32]} />
                  <meshPhysicalMaterial color="#cbd5e1" metalness={0.9} roughness={0.4} clearcoat={0.5} />
                </mesh>
                {/* Screw Phillips cross */}
                <mesh position={[0, 0.81, 0]}>
                  <boxGeometry args={[3.6, 0.1, 0.6]} />
                  <meshPhysicalMaterial color="#94a3b8" metalness={0.8} roughness={0.5} />
                </mesh>
                <mesh position={[0, 0.81, 0]} rotation={[0, Math.PI / 2, 0]}>
                  <boxGeometry args={[3.6, 0.1, 0.6]} />
                  <meshPhysicalMaterial color="#94a3b8" metalness={0.8} roughness={0.5} />
                </mesh>
              </group>
            ) : (
              <group position={[0, 0, 0]}>
                <mesh castShadow receiveShadow>
                  <cylinderGeometry args={[2.8, 2.8, 4, 32]} />
                  <meshPhysicalMaterial color="#cbd5e1" metalness={0.9} roughness={0.4} />
                </mesh>
              </group>
            )}
          </group>
        );

      default: {
        const extraMesh = renderExtraMesh3D(type, value, isActive, isBroken, id, isPCB);
        if (extraMesh) return extraMesh;
        const bw = bounds?.w || 10;
        const bd = bounds?.d || 10;
        return (
          <group position={[0, 2, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[bw - 4, 4, bd - 4]} />
              <meshPhysicalMaterial
                color={isActive ? "#3b82f6" : "#1e293b"}
                emissive={isActive ? "#3b82f6" : "#000000"}
                emissiveIntensity={isActive ? 1 : 0}
                roughness={0.8}
              />
            </mesh>
            <Text
              position={[0, 2.1, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={Math.min(bw, bd) * 0.15}
              color="#e5e5e5"
              anchorX="center"
              anchorY="middle"
            >
              {value || type}
            </Text>
            {isActive && !isBroken && (
              <pointLight color="#3b82f6" intensity={1} distance={20} />
            )}
          </group>
        );
      }

        
    }
  };

  return <group ref={groupRef}>{getMeshes()}</group>;
}
