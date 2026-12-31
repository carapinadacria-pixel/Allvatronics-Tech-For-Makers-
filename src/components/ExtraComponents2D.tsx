import React from "react";
import { Group, Rect, Line, Circle, Text, Arc, Path } from "react-konva";
import { ProtoboardPinContext } from "../lib/protoboardPinContext";

interface ExtraSymProps {
  id: string;
  x: number;
  y: number;
  rotation?: number;
  selected?: boolean;
  name?: string;
  value?: string;
  isActive?: boolean;
  isBroken?: boolean;
  isOn?: boolean;
  broken?: boolean;
  onSelect?: (e: any) => void;
  onDragEnd?: (e: any) => void;
  onDragMove?: (e: any) => void;
  onMouseDown?: (e: any) => void;
  onContextMenu?: (e: any) => void;
  draggable?: boolean;
  customProps?: Record<string, any>;
}

const selStroke = (selected?: boolean, fallback = "#e2e8f0") =>
  selected ? "#38bdf8" : fallback;

const PinDot = ({ x, y, selected }: { x: number; y: number; selected?: boolean }) => {
  const { hidePinDots } = React.useContext(ProtoboardPinContext);
  if (hidePinDots) return null;
  return (
    <Circle
      x={x}
      y={y}
      radius={3}
      fill={selected ? "#38bdf8" : "#cbd5e1"}
      stroke="#0f172a"
      strokeWidth={0.8}
    />
  );
};

const SymWrap: React.FC<ExtraSymProps & { children: React.ReactNode }> = ({
  id, x, y, rotation = 0, onSelect, onDragEnd, onDragMove, onMouseDown, onContextMenu, draggable = false, children,
}) => (
  <Group
    id={id}
    x={x}
    y={y}
    rotation={rotation}
    draggable={draggable}
    onClick={onSelect}
    onTap={onSelect}
    onDragEnd={onDragEnd}
    onDragMove={onDragMove}
    onMouseDown={onMouseDown}
    onContextMenu={onContextMenu}
  >
    {children}
  </Group>
);

export const AudioAmpSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    {/* Metallic DIP-8 legs */}
    {[-15, -5, 5, 15].map((py) => (
      <React.Fragment key={py}>
        <Rect x={-25} y={py - 1.8} width={6} height={3.6} fill="#cbd5e1" stroke="#475569" strokeWidth={0.5} cornerRadius={0.6} />
        <Rect x={19} y={py - 1.8} width={6} height={3.6} fill="#cbd5e1" stroke="#475569" strokeWidth={0.5} cornerRadius={0.6} />
      </React.Fragment>
    ))}
    {/* Molded epoxy DIP package with bevel shadow */}
    <Rect x={-20} y={-22} width={40} height={44} fill="#14161b" stroke={selStroke(props.selected, "#64748b")} strokeWidth={1.6} cornerRadius={3} shadowColor="#000" shadowBlur={6} shadowOpacity={0.45} />
    <Rect x={-17} y={-19} width={34} height={38} fill="#1f242d" cornerRadius={2} />
    {/* Pin-1 orientation notch & dot */}
    <Arc x={0} y={-22} innerRadius={0} outerRadius={4.2} angle={180} rotation={0} fill="#090b10" stroke="#475569" strokeWidth={0.8} />
    <Circle x={-12} y={-14} radius={1.6} fill="#94a3b8" />
    {/* Subtle internal amp triangle emblem */}
    <Line points={[-6, -12, 6, -7, -6, -2]} closed stroke="#38bdf8" strokeWidth={0.9} opacity={0.45} />
    <Text text={props.value || "LM386"} x={-17} y={0} width={34} align="center" fontSize={6.8} fontStyle="bold" fill="#38bdf8" />
    <Text text="AUDIO AMP" x={-17} y={9} width={34} align="center" fontSize={4.4} fill="#94a3b8" />
    {[[-25,-15],[-25,-5],[-25,5],[-25,15],[25,15],[25,5],[25,-5],[25,-15]].map(([px,py], i) => (
      <PinDot key={i} x={px} y={py} selected={props.selected} />
    ))}
  </SymWrap>
);

export const MicrophoneSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    {/* Pins */}
    <Line points={[-10, 12, -10, 20]} stroke="#eab308" strokeWidth={2.4} lineCap="round" />
    <Line points={[10, 12, 10, 20]} stroke="#cbd5e1" strokeWidth={2.4} lineCap="round" />
    {/* Brushed aluminum electret capsule */}
    <Circle x={0} y={-2} radius={17} fill="#94a3b8" stroke={selStroke(props.selected, "#e2e8f0")} strokeWidth={1.6} shadowColor="#000" shadowBlur={6} shadowOpacity={0.4} />
    <Circle x={0} y={-2} radius={14.2} fill="#334155" stroke="#cbd5e1" strokeWidth={0.9} />
    {/* Acoustic felt diaphragm */}
    <Circle x={0} y={-2} radius={11.5} fill="#090c12" />
    {/* Woven metallic grille */}
    {[-6, -2, 2, 6].map((offset) => (
      <React.Fragment key={offset}>
        <Line points={[-8.5, -2 + offset, 8.5, -2 + offset]} stroke="#475569" strokeWidth={0.9} opacity={0.85} />
        <Line points={[offset, -10.5, offset, 6.5]} stroke="#475569" strokeWidth={0.9} opacity={0.85} />
      </React.Fragment>
    ))}
    {/* Specular rim highlight */}
    <Arc x={0} y={-2} innerRadius={14.8} outerRadius={16.4} angle={75} rotation={-145} fill="#ffffff" opacity={0.45} />
    <Text text="+" x={-14} y={22} fontSize={7} fill="#ef4444" fontStyle="bold" />
    <Text text="−" x={8} y={22} fontSize={7} fill="#94a3b8" fontStyle="bold" />
    <PinDot x={-10} y={20} selected={props.selected} />
    <PinDot x={10} y={20} selected={props.selected} />
  </SymWrap>
);

export const PhotodiodeSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    {/* Metallic axial leads with beveled crimp collars */}
    <Line points={[-30, 0, -17, 0]} stroke="#cbd5e1" strokeWidth={2.6} lineCap="round" />
    <Line points={[17, 0, 30, 0]} stroke="#93c5fd" strokeWidth={2.6} lineCap="round" />
    <Rect x={-19} y={-2.8} width={3.2} height={5.6} fill="#94a3b8" stroke="#475569" strokeWidth={0.5} cornerRadius={0.8} />
    <Rect x={15.8} y={-2.8} width={3.2} height={5.6} fill="#93c5fd" stroke="#3b82f6" strokeWidth={0.5} cornerRadius={0.8} />

    {/* Realistic dark molded optical epoxy housing with chamfered frame */}
    <Rect x={-17} y={-14} width={34} height={28} fill="#0c1220" stroke={selStroke(props.selected, "#60a5fa")} strokeWidth={1.7} cornerRadius={4.5} shadowColor="#000" shadowBlur={7} shadowOpacity={0.5} />
    <Rect x={-15.2} y={-12.2} width={30.4} height={24.4} fill="#111b30" stroke="#1e293b" strokeWidth={0.8} cornerRadius={3.5} />

    {/* Glossy sapphire/silicon optical window */}
    <Rect x={-12.5} y={-9.5} width={25} height={19} fill="#102a5c" stroke="#3b82f6" strokeWidth={1.0} cornerRadius={2.5} />
    {/* Subtle photovoltaic micro-grid inside silicon window */}
    <Line points={[-11.5, -5, 11.5, -5]} stroke="#1d4ed8" strokeWidth={0.5} opacity={0.5} />
    <Line points={[-11.5, 5, 11.5, 5]} stroke="#1d4ed8" strokeWidth={0.5} opacity={0.5} />
    <Line points={[-6, -8.5, -6, 8.5]} stroke="#1d4ed8" strokeWidth={0.5} opacity={0.45} />
    <Line points={[6, -8.5, 6, 8.5]} stroke="#1d4ed8" strokeWidth={0.5} opacity={0.45} />

    {/* Crisp internal schematic diode symbol */}
    <Line points={[-12, 0, -6.5, 0]} stroke="#e0f2fe" strokeWidth={1.4} lineCap="round" />
    <Line points={[-6.5, -6, -6.5, 6, 5.2, 0, -6.5, -6]} closed fill="#38bdf8" stroke="#e0f2fe" strokeWidth={0.9} lineJoin="round" opacity={0.96} />
    <Line points={[5.6, -6.2, 5.6, 6.2]} stroke="#f8fafc" strokeWidth={2.2} lineCap="round" />
    <Line points={[5.6, 0, 12, 0]} stroke="#e0f2fe" strokeWidth={1.4} lineCap="round" />

    {/* Cathode metallic orientation band on outer package */}
    <Rect x={12.8} y={-13} width={2.8} height={26} fill="#93c5fd" opacity={0.82} cornerRadius={1} />
    {/* Curved specular glass highlight */}
    <Line points={[-10.5, -7.8, 0, -7.8]} stroke="#ffffff" strokeWidth={1.4} opacity={0.48} lineCap="round" />
    <Line points={[-10.5, -7.8, -10.5, -3.5]} stroke="#ffffff" strokeWidth={1.0} opacity={0.28} lineCap="round" />

    {/* Incoming ambient photon arrows */}
    <Line points={[-14.5, -26, -5.5, -16.5]} stroke="#facc15" strokeWidth={1.8} lineCap="round" />
    <Line points={[-9.2, -16.5, -5.5, -16.5, -5.5, -20.2]} stroke="#facc15" strokeWidth={1.6} lineJoin="round" />
    <Line points={[-2.5, -26, 6.5, -16.5]} stroke="#facc15" strokeWidth={1.8} lineCap="round" />
    <Line points={[2.8, -16.5, 6.5, -16.5, 6.5, -20.2]} stroke="#facc15" strokeWidth={1.6} lineJoin="round" />

    {/* Clear non-overlapping polarity badges */}
    <Text text="A +" x={-26} y={16.5} fontSize={5.8} fill="#e2e8f0" fontStyle="bold" />
    <Text text="K −" x={11} y={16.5} fontSize={5.8} fill="#93c5fd" fontStyle="bold" />
    <Text text="PD" x={-16} y={-12} width={32} align="left" fontSize={3.6} fill="#64748b" fontStyle="bold" />

    <PinDot x={-30} y={0} selected={props.selected} />
    <PinDot x={30} y={0} selected={props.selected} />
  </SymWrap>
);

export const PhototransistorSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    {/* Collector & Emitter metallic leads with flat tab indication */}
    <Line points={[10, -14.5, 10, -20]} stroke="#93c5fd" strokeWidth={2.5} lineCap="round" />
    <Line points={[10, 14.5, 10, 20]} stroke="#cbd5e1" strokeWidth={2.5} lineCap="round" />

    {/* Realistic TO-18 / 5mm clear optical dome physical housing with brushed metal rim */}
    <Circle x={0} y={0} radius={18.2} fill="#334155" stroke={selStroke(props.selected, "#94a3b8")} strokeWidth={1.4} shadowColor={props.isActive ? "#38bdf8" : "#000"} shadowBlur={props.isActive ? 14 : 6} shadowOpacity={props.isActive ? 0.65 : 0.45} />
    {/* Flat metal emitter orientation tab on lower-right rim */}
    <Rect x={14.5} y={8} width={4.8} height={3.6} rotation={32} fill="#94a3b8" stroke="#475569" strokeWidth={0.5} cornerRadius={0.6} />
    {/* Translucent sapphire optical lens dome */}
    <Circle x={0} y={0} radius={15.6} fill="#0c1d38" stroke="#38bdf8" strokeWidth={1.0} />
    <Circle x={0} y={0} radius={12.8} fill="#10274c" stroke="#1e3a8a" strokeWidth={0.6} />
    {/* Internal silicon die wafer pad subtly visible under symbol */}
    <Rect x={-7} y={-7} width={14} height={14} fill="#0a162a" stroke="#1d4ed8" strokeWidth={0.7} cornerRadius={1.5} opacity={0.85} />

    {/* Curved glass lens specular reflection */}
    <Arc x={0} y={0} innerRadius={12.6} outerRadius={14.9} angle={72} rotation={-150} fill="#ffffff" opacity={0.38} />
    <Arc x={0} y={0} innerRadius={10.2} outerRadius={11.1} angle={38} rotation={-142} fill="#bae6fd" opacity={0.3} />

    {/* Crisp internal NPN phototransistor schematic symbol (floating light-sensitive base) */}
    <Line points={[-4.5, -8.5, -4.5, 8.5]} stroke="#e0f2fe" strokeWidth={2.7} lineCap="round" />
    <Line points={[-4.5, -4.2, 10, -14.2]} stroke="#bae6fd" strokeWidth={2.0} lineCap="round" />
    <Line points={[-4.5, 4.2, 10, 14.2]} stroke="#e0f2fe" strokeWidth={2.0} lineCap="round" />
    {/* Crisp emitter arrowhead */}
    <Line points={[3.8, 13.6, 9.8, 14.0, 7.6, 8.4]} closed fill="#e0f2fe" />
    {/* Gold bond dot on silicon die */}
    <Circle x={-4.5} y={0} radius={1.2} fill="#facc15" opacity={0.7} />

    {/* Incoming ambient light photon arrows */}
    <Line points={[-28, -10.5, -16, -2.5]} stroke="#facc15" strokeWidth={1.8} lineCap="round" />
    <Line points={[-19.5, -2.1, -16, -2.5, -17.1, -5.8]} stroke="#facc15" strokeWidth={1.6} lineJoin="round" />
    <Line points={[-28, 0.5, -16, 8.5]} stroke="#facc15" strokeWidth={1.8} lineCap="round" />
    <Line points={[-19.5, 8.9, -16, 8.5, -17.1, 5.2]} stroke="#facc15" strokeWidth={1.6} lineJoin="round" />

    {/* Clean non-overlapping C / E terminal labels */}
    <Text text="C" x={15.5} y={-23} fontSize={6.2} fill="#93c5fd" fontStyle="bold" />
    <Text text="E" x={15.5} y={15} fontSize={6.2} fill="#e2e8f0" fontStyle="bold" />

    <PinDot x={10} y={-20} selected={props.selected} />
    <PinDot x={10} y={20} selected={props.selected} />
  </SymWrap>
);

export const AudioJackSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Line points={[-15, 14, -15, 20]} stroke="#cbd5e1" strokeWidth={2.2} />
    <Line points={[0, 14, 0, 20]} stroke="#cbd5e1" strokeWidth={2.2} />
    <Line points={[15, 14, 15, 20]} stroke="#cbd5e1" strokeWidth={2.2} />
    <Rect x={-22} y={-14} width={44} height={28} fill="#18181b" stroke={selStroke(props.selected, "#94a3b8")} strokeWidth={1.6} cornerRadius={3} shadowColor="#000" shadowBlur={5} shadowOpacity={0.4} />
    {/* Metallic 3.5mm bushing */}
    <Circle x={-11} y={0} radius={7.4} fill="#cbd5e1" stroke="#475569" strokeWidth={1} />
    <Circle x={-11} y={0} radius={4.5} fill="#09090b" />
    <Circle x={-11} y={0} radius={2.5} fill="#020617" />
    <Text text="3.5mm" x={-2} y={-8} width={22} align="center" fontSize={5.8} fontStyle="bold" fill="#38bdf8" />
    <Text text="TRS" x={-2} y={1} width={22} align="center" fontSize={5.2} fill="#94a3b8" />
    <Text text="T  R  S" x={-22} y={23} width={44} align="center" fontSize={5.2} fill="#cbd5e1" fontStyle="bold" />
    <PinDot x={-15} y={20} selected={props.selected} />
    <PinDot x={0} y={20} selected={props.selected} />
    <PinDot x={15} y={20} selected={props.selected} />
  </SymWrap>
);

export const DcJackSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Line points={[-15, 14, -15, 20]} stroke="#ef4444" strokeWidth={2.2} />
    <Line points={[0, 14, 0, 20]} stroke="#94a3b8" strokeWidth={2.2} />
    <Line points={[15, 14, 15, 20]} stroke="#cbd5e1" strokeWidth={2.2} />
    <Rect x={-22} y={-14} width={44} height={28} fill="#0f172a" stroke={selStroke(props.selected, "#f59e0b")} strokeWidth={1.6} cornerRadius={3} shadowColor="#000" shadowBlur={5} shadowOpacity={0.45} />
    {/* Outer barrel collar */}
    <Circle x={-10} y={0} radius={8} fill="#1e293b" stroke="#f59e0b" strokeWidth={1.4} />
    <Circle x={-10} y={0} radius={5.5} fill="#020617" />
    {/* Center brass pin */}
    <Circle x={-10} y={0} radius={2.2} fill="#f8fafc" stroke="#94a3b8" strokeWidth={0.6} />
    <Text text="DC IN" x={-1} y={-8} width={22} align="center" fontSize={5.8} fontStyle="bold" fill="#fbbf24" />
    <Text text="5.5mm" x={-1} y={1} width={22} align="center" fontSize={4.8} fill="#94a3b8" />
    <Text text="+   -   S" x={-22} y={23} width={44} align="center" fontSize={5.4} fill="#cbd5e1" fontStyle="bold" />
    <PinDot x={-15} y={20} selected={props.selected} />
    <PinDot x={0} y={20} selected={props.selected} />
    <PinDot x={15} y={20} selected={props.selected} />
  </SymWrap>
);

export const TerminalBlockSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Line points={[-10, 14, -10, 20]} stroke="#cbd5e1" strokeWidth={2.4} />
    <Line points={[10, 14, 10, 20]} stroke="#cbd5e1" strokeWidth={2.4} />
    {/* Green Phoenix-style screw terminal housing */}
    <Rect x={-19} y={-14} width={38} height={28} fill="#15803d" stroke={selStroke(props.selected, "#86efac")} strokeWidth={1.6} cornerRadius={2.5} shadowColor="#000" shadowBlur={5} shadowOpacity={0.4} />
    <Line points={[0, -14, 0, 14]} stroke="#166534" strokeWidth={1.4} />
    {/* Slotted brass/nickel screws */}
    {[-9.5, 9.5].map((sx, idx) => (
      <Group key={idx} x={sx} y={-1}>
        <Circle radius={6.2} fill="#e2e8f0" stroke="#475569" strokeWidth={1.1} />
        <Line points={[-4.5, -2.2, 4.5, 2.2]} stroke="#334155" strokeWidth={2} lineCap="round" />
        <Line points={[2.2, -4.5, -2.2, 4.5]} stroke="#334155" strokeWidth={1.1} lineCap="round" opacity={0.4} />
      </Group>
    ))}
    <Rect x={-14} y={8} width={9} height={4} fill="#052e16" cornerRadius={1} />
    <Rect x={5} y={8} width={9} height={4} fill="#052e16" cornerRadius={1} />
    <PinDot x={-10} y={20} selected={props.selected} />
    <PinDot x={10} y={20} selected={props.selected} />
  </SymWrap>
);

export const TransformerSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    {/* Primary & Secondary copper leads */}
    <Line points={[-30, -15, -15, -15]} stroke="#f59e0b" strokeWidth={2.2} />
    <Line points={[-30, 15, -15, 15]} stroke="#f59e0b" strokeWidth={2.2} />
    <Line points={[15, -15, 30, -15]} stroke="#38bdf8" strokeWidth={2.2} />
    <Line points={[15, 0, 30, 0]} stroke="#38bdf8" strokeWidth={2.2} />
    <Line points={[15, 15, 30, 15]} stroke="#38bdf8" strokeWidth={2.2} />
    {/* Laminated iron frame */}
    <Rect x={-22} y={-24} width={44} height={48} fill="#1e293b" stroke={selStroke(props.selected, "#94a3b8")} strokeWidth={1.6} cornerRadius={3} shadowColor="#000" shadowBlur={6} shadowOpacity={0.45} />
    {/* E-I Iron Core laminations */}
    <Rect x={-3.5} y={-20} width={7} height={40} fill="#475569" />
    <Line points={[-1.5, -19, -1.5, 19]} stroke="#cbd5e1" strokeWidth={1.1} />
    <Line points={[1.5, -19, 1.5, 19]} stroke="#cbd5e1" strokeWidth={1.1} />
    {/* Copper coil windings */}
    {[-12, -4, 4, 12].map((cy, i) => (
      <Arc key={`p-${i}`} x={-11} y={cy} innerRadius={0} outerRadius={4.3} angle={180} rotation={-90} stroke="#f59e0b" strokeWidth={2} />
    ))}
    {[-12, -4, 4, 12].map((cy, i) => (
      <Arc key={`s-${i}`} x={11} y={cy} innerRadius={0} outerRadius={4.3} angle={180} rotation={90} stroke="#38bdf8" strokeWidth={2} />
    ))}
    {/* Dot phase markers */}
    <Circle x={-17} y={-19} radius={1.6} fill="#f59e0b" />
    <Circle x={17} y={-19} radius={1.6} fill="#38bdf8" />
    {[[-30,-15],[-30,15],[30,-15],[30,0],[30,15]].map(([px,py],i) => <PinDot key={i} x={px} y={py} selected={props.selected} />)}
  </SymWrap>
);

export const FuseSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Line points={[-30, 0, -19, 0]} stroke="#cbd5e1" strokeWidth={2.4} />
    <Line points={[19, 0, 30, 0]} stroke="#cbd5e1" strokeWidth={2.4} />
    {/* Clear glass cartridge */}
    <Rect x={-19} y={-7.5} width={38} height={15} fill="rgba(226,232,240,0.14)" stroke={selStroke(props.selected, "#e2e8f0")} strokeWidth={1.4} cornerRadius={3} />
    {/* Specular glass reflection line */}
    <Line points={[-10, -4.5, 10, -4.5]} stroke="#ffffff" strokeWidth={1.2} opacity={0.45} lineCap="round" />
    {/* Nickel end caps */}
    <Rect x={-19} y={-7.8} width={8} height={15.6} fill="#cbd5e1" stroke="#64748b" strokeWidth={0.7} cornerRadius={2} />
    <Rect x={11} y={-7.8} width={8} height={15.6} fill="#cbd5e1" stroke="#64748b" strokeWidth={0.7} cornerRadius={2} />
    {/* Internal wire filament (splits visibly when blown!) */}
    {props.isBroken ? (
      <>
        <Line points={[-11, 0, -3, -2]} stroke="#ef4444" strokeWidth={1.6} />
        <Line points={[3, 2, 11, 0]} stroke="#ef4444" strokeWidth={1.6} />
        <Circle x={0} y={0} radius={2.6} fill="#1f2937" opacity={0.85} />
      </>
    ) : (
      <Line points={[-11, 0, -5, -3, 5, 3, 11, 0]} stroke="#facc15" strokeWidth={1.8} lineJoin="round" />
    )}
    <PinDot x={-30} y={0} selected={props.selected} />
    <PinDot x={30} y={0} selected={props.selected} />
  </SymWrap>
);

export const LedRgbSymbol: React.FC<ExtraSymProps> = (props) => {
  const rgbMap = typeof window !== "undefined" ? (window as any)._rgbLedColors : undefined;
  const rgb = props.id && rgbMap ? rgbMap[props.id] : undefined;
  const broken = Boolean(props.isBroken);
  const r = broken ? 0 : rgb ? rgb.r : props.isActive ? 0.7 : 0;
  const g = broken ? 0 : rgb ? rgb.g : props.isActive ? 0.25 : 0;
  const b = broken ? 0 : rgb ? rgb.b : props.isActive ? 0.95 : 0;
  const active = r > 0.01 || g > 0.01 || b > 0.01;
  const toHex = (c: number) => Math.round(Math.min(255, Math.max(0, c * 255))).toString(16).padStart(2, "0");
  const mixedHex = rgb?.hex && active ? rgb.hex : active ? `#${toHex(r)}${toHex(g)}${toHex(b)}` : "#cbd5e1";

  return (
    <SymWrap {...props}>
      {/* Live mixed RGB ambient halo based on energized R/G/B pins relative to Cathode */}
      {active && (
        <Group x={0} y={-8}>
          <Circle radius={36} fill={mixedHex} opacity={0.14} />
          <Circle radius={25} fill={mixedHex} opacity={0.22} />
          <Circle radius={16} fill={mixedHex} opacity={0.28} />
        </Group>
      )}

      {/* 4 Metallic Legs (pin 2 = Common Cathode K/− LONGEST) */}
      <Line points={[-15, 10, -15, 25]} stroke={r > 0.01 ? "#ef4444" : "#f87171"} strokeWidth={2.3} lineCap="round" />
      <Line points={[-5, 10, -5, 25]} stroke="#f8fafc" strokeWidth={3.1} lineCap="round" />
      <Line points={[5, 10, 5, 25]} stroke={g > 0.01 ? "#22c55e" : "#4ade80"} strokeWidth={2.3} lineCap="round" />
      <Line points={[15, 10, 15, 25]} stroke={b > 0.01 ? "#3b82f6" : "#60a5fa"} strokeWidth={2.3} lineCap="round" />

      {/* Realistic translucent 5mm RGB glass dome body tinted with exact mixed color */}
      <Path
        data="M -18 9 L -18 -9 A 18 18 0 0 1 18 -9 L 18 9 Z"
        fill={active ? mixedHex : "rgba(226,232,240,0.16)"}
        opacity={active ? 0.55 : 1}
        stroke={selStroke(props.selected, active ? mixedHex : "#cbd5e1")}
        strokeWidth={1.7}
        shadowColor={active ? mixedHex : "#000"}
        shadowBlur={active ? 18 : 5}
        shadowOpacity={active ? 0.8 : 0.35}
      />
      {/* Flat flange base rim with cathode notch */}
      <Rect x={-21} y={6} width={42} height={6} fill={active ? mixedHex : "rgba(148,163,184,0.38)"} opacity={active ? 0.55 : 1} stroke={selStroke(props.selected, "#cbd5e1")} strokeWidth={1.1} cornerRadius={2} />
      {/* Cathode flat rim mark */}
      <Rect x={-9} y={6} width={8} height={6} fill="#f8fafc" opacity={0.7} cornerRadius={1} />

      {/* Internal silver reflector cup & anode/cathode posts cleanly INSIDE dome */}
      <Line points={[-11, 8, -9, -3]} stroke="#94a3b8" strokeWidth={1.6} />
      <Line points={[-5, 8, -5, -1]} stroke="#f8fafc" strokeWidth={2.2} />
      <Path data="M -10 -1 L 10 -1 L 7 4 L -7 4 Z" fill="#64748b" stroke="#cbd5e1" strokeWidth={0.6} />
      <Line points={[5, 8, 5, -3]} stroke="#94a3b8" strokeWidth={1.6} />
      <Line points={[11, 8, 9, -3]} stroke="#94a3b8" strokeWidth={1.6} />

      {/* Three semiconductor dies illuminated strictly by their individual pin voltage */}
      <Circle x={-7.5} y={-5.5} radius={3.6} fill={r > 0.01 ? "#ef4444" : "#450a0a"} opacity={r > 0.01 ? 1 : 0.85} shadowColor="#ef4444" shadowBlur={r > 0.01 ? 12 : 0} />
      <Circle x={0} y={-10.5} radius={3.6} fill={g > 0.01 ? "#22c55e" : "#052e16"} opacity={g > 0.01 ? 1 : 0.85} shadowColor="#22c55e" shadowBlur={g > 0.01 ? 12 : 0} />
      <Circle x={7.5} y={-5.5} radius={3.6} fill={b > 0.01 ? "#3b82f6" : "#172554"} opacity={b > 0.01 ? 1 : 0.85} shadowColor="#3b82f6" shadowBlur={b > 0.01 ? 12 : 0} />
      {/* Gold wire bonds */}
      <Path data="M -7.5 -5.5 Q -6 -13 -3 -3" stroke="#fbbf24" strokeWidth={0.55} fill="transparent" />
      <Path data="M 7.5 -5.5 Q 6 -13 3 -3" stroke="#fbbf24" strokeWidth={0.55} fill="transparent" />

      {/* Specular curved glass highlights */}
      <Arc x={0} y={-9} innerRadius={12.5} outerRadius={14.8} angle={65} rotation={-155} fill="#ffffff" opacity={0.48} />
      <Line points={[-14, -7, -14, 3]} stroke="#ffffff" strokeWidth={1.5} opacity={0.28} lineCap="round" />

      {/* Clear pin labels with Cathode (K/−) highlighted */}
      <Text text="R" x={-19} y={30} width={8} align="center" fontSize={6.2} fill="#fca5a5" fontStyle="bold" />
      <Text text="K−" x={-10} y={30} width={10} align="center" fontSize={6.2} fill="#ffffff" fontStyle="bold" />
      <Text text="G" x={1} y={30} width={8} align="center" fontSize={6.2} fill="#86efac" fontStyle="bold" />
      <Text text="B" x={11} y={30} width={8} align="center" fontSize={6.2} fill="#93c5fd" fontStyle="bold" />

      <PinDot x={-15} y={25} selected={props.selected} />
      <PinDot x={-5} y={25} selected={props.selected} />
      <PinDot x={5} y={25} selected={props.selected} />
      <PinDot x={15} y={25} selected={props.selected} />
    </SymWrap>
  );
};

export const CapacitorVarSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Line points={[-30, 0, -5, 0]} stroke="#cbd5e1" strokeWidth={2.4} />
    <Line points={[5, 0, 30, 0]} stroke="#cbd5e1" strokeWidth={2.4} />
    {/* Trimmer ceramic body outline */}
    <Circle x={0} y={0} radius={15} fill="rgba(2,132,199,0.22)" stroke={selStroke(props.selected, "#38bdf8")} strokeWidth={1.4} />
    {/* Plates */}
    <Line points={[-5, -11, -5, 11]} stroke={selStroke(props.selected, "#bae6fd")} strokeWidth={2.8} lineCap="round" />
    <Line points={[5, -11, 5, 11]} stroke={selStroke(props.selected, "#bae6fd")} strokeWidth={2.8} lineCap="round" />
    {/* Variable adjustment arrow */}
    <Line points={[-12, 12, 12, -12]} stroke="#facc15" strokeWidth={2} lineCap="round" />
    <Line points={[6, -12, 12, -12, 12, -6]} stroke="#facc15" strokeWidth={1.9} lineJoin="round" />
    <PinDot x={-30} y={0} selected={props.selected} />
    <PinDot x={30} y={0} selected={props.selected} />
  </SymWrap>
);

export const TempSensorSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Line points={[-10, 13, -10, 20]} stroke="#ef4444" strokeWidth={2.2} />
    <Line points={[0, 13, 0, 20]} stroke="#38bdf8" strokeWidth={2.2} />
    <Line points={[10, 13, 10, 20]} stroke="#94a3b8" strokeWidth={2.2} />
    {/* TO-92 flat molded case */}
    <Path data="M -16 12 L -16 -6 Q -16 -14 0 -14 Q 16 -14 16 -6 L 16 12 Z" fill="#18181b" stroke={selStroke(props.selected, "#f97316")} strokeWidth={1.6} shadowColor="#000" shadowBlur={5} shadowOpacity={0.45} />
    {/* Thermometer icon */}
    <Rect x={-2.5} y={-9} width={5} height={11} fill="#334155" cornerRadius={2.5} />
    <Rect x={-1.2} y={-5} width={2.4} height={7} fill="#f97316" cornerRadius={1.2} />
    <Circle x={0} y={4} radius={4.2} fill="#f97316" stroke="#fdba74" strokeWidth={0.7} />
    <Text text="V D G" x={-16} y={23} width={32} align="center" fontSize={4.8} fill="#cbd5e1" fontStyle="bold" />
    <PinDot x={-10} y={20} selected={props.selected} />
    <PinDot x={0} y={20} selected={props.selected} />
    <PinDot x={10} y={20} selected={props.selected} />
  </SymWrap>
);

export const CurrentSensorSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Line points={[-25, -10, -20, -10]} stroke="#f59e0b" strokeWidth={2.6} />
    <Line points={[-25, 10, -20, 10]} stroke="#f59e0b" strokeWidth={2.6} />
    <Line points={[20, -10, 25, -10]} stroke="#ef4444" strokeWidth={2.2} />
    <Line points={[20, 0, 25, 0]} stroke="#38bdf8" strokeWidth={2.2} />
    <Line points={[20, 10, 25, 10]} stroke="#94a3b8" strokeWidth={2.2} />
    {/* Blue breakout PCB */}
    <Rect x={-20} y={-16} width={40} height={32} fill="#1e3a8a" stroke={selStroke(props.selected, "#60a5fa")} strokeWidth={1.6} cornerRadius={3} shadowColor="#000" shadowBlur={5} shadowOpacity={0.4} />
    <Rect x={-11} y={-10} width={22} height={20} fill="#0f172a" cornerRadius={2} />
    <Text text={props.value || "ACS712"} x={-19} y={-6} width={38} align="center" fontSize={6.2} fill="#e0f2fe" fontStyle="bold" />
    <Text text="HALL I-SNS" x={-19} y={3} width={38} align="center" fontSize={4.4} fill="#93c5fd" />
    {[[-25,-10],[-25,10],[25,-10],[25,0],[25,10]].map(([px,py],i)=><PinDot key={i} x={px} y={py} selected={props.selected} />)}
  </SymWrap>
);

export const VoltageRegSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    {/* TO-220 leads */}
    <Line points={[-15, 12, -15, 20]} stroke="#ef4444" strokeWidth={2.5} />
    <Line points={[0, 12, 0, 20]} stroke="#94a3b8" strokeWidth={2.5} />
    <Line points={[15, 12, 15, 20]} stroke="#22c55e" strokeWidth={2.5} />
    {/* Brushed aluminum heatsink tab */}
    <Rect x={-18} y={-19} width={36} height={10} fill="#cbd5e1" stroke="#64748b" strokeWidth={0.8} cornerRadius={1.5} />
    <Circle x={0} y={-14} radius={2.8} fill="#0f172a" stroke="#475569" strokeWidth={0.8} />
    {/* Epoxy body */}
    <Rect x={-18} y={-9} width={36} height={22} fill="#18181b" stroke={selStroke(props.selected, "#38bdf8")} strokeWidth={1.6} cornerRadius={2} shadowColor="#000" shadowBlur={5} shadowOpacity={0.45} />
    <Text text={props.value || "LM7805"} x={-17} y={-2} width={34} align="center" fontSize={6.2} fill="#f8fafc" fontStyle="bold" />
    <Text text="IN GND OUT" x={-22} y={23} width={44} align="center" fontSize={4.8} fill="#cbd5e1" fontStyle="bold" />
    <PinDot x={-15} y={20} selected={props.selected} />
    <PinDot x={0} y={20} selected={props.selected} />
    <PinDot x={15} y={20} selected={props.selected} />
  </SymWrap>
);

export const BridgeRectifierSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Line points={[-20, -15, -16, -15]} stroke="#facc15" strokeWidth={2.2} />
    <Line points={[-20, 15, -16, 15]} stroke="#facc15" strokeWidth={2.2} />
    <Line points={[16, -15, 20, -15]} stroke="#ef4444" strokeWidth={2.2} />
    <Line points={[16, 15, 20, 15]} stroke="#94a3b8" strokeWidth={2.2} />
    <Rect x={-16} y={-20} width={32} height={40} fill="#111827" stroke={selStroke(props.selected, "#cbd5e1")} strokeWidth={1.6} cornerRadius={3} shadowColor="#000" shadowBlur={5} shadowOpacity={0.45} />
    <Line points={[0, -13, 10, 0, 0, 13, -10, 0, 0, -13]} closed stroke="#38bdf8" strokeWidth={1.4} fill="rgba(56,189,248,0.08)" />
    <Text text="~" x={-16} y={-18} width={10} align="center" fontSize={8} fill="#facc15" fontStyle="bold" />
    <Text text="~" x={-16} y={9} width={10} align="center" fontSize={8} fill="#facc15" fontStyle="bold" />
    <Text text="+" x={6} y={-18} width={10} align="center" fontSize={8} fill="#ef4444" fontStyle="bold" />
    <Text text="−" x={6} y={9} width={10} align="center" fontSize={8} fill="#94a3b8" fontStyle="bold" />
    {[[-20,-15],[-20,15],[20,-15],[20,15]].map(([px,py],i)=><PinDot key={i} x={px} y={py} selected={props.selected} />)}
  </SymWrap>
);

export const OptocouplerSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Line points={[-25, -10, -20, -10]} stroke="#cbd5e1" strokeWidth={2.2} />
    <Line points={[-25, 10, -20, 10]} stroke="#cbd5e1" strokeWidth={2.2} />
    <Line points={[20, -10, 25, -10]} stroke="#cbd5e1" strokeWidth={2.2} />
    <Line points={[20, 10, 25, 10]} stroke="#cbd5e1" strokeWidth={2.2} />
    <Rect x={-20} y={-16} width={40} height={32} fill="#14161b" stroke={selStroke(props.selected, "#94a3b8")} strokeWidth={1.6} cornerRadius={3} shadowColor="#000" shadowBlur={5} shadowOpacity={0.45} />
    <Circle x={-14} y={-11} radius={1.5} fill="#94a3b8" />
    {/* Infrared emitter diode */}
    <Line points={[-12, -5, -12, 5, -5, 0, -12, -5]} closed fill="#f59e0b" />
    <Line points={[-5, -5, -5, 5]} stroke="#fbbf24" strokeWidth={1.3} />
    {/* Light coupling arrows */}
    <Line points={[-2, -4, 4, -2]} stroke="#facc15" strokeWidth={1.1} />
    <Line points={[-2, 2, 4, 4]} stroke="#facc15" strokeWidth={1.1} />
    {/* Isolation barrier */}
    <Line points={[0, -13, 0, 13]} stroke="#475569" strokeWidth={1} dash={[2, 2]} />
    {/* Phototransistor receiver */}
    <Line points={[8, -6, 8, 6]} stroke="#38bdf8" strokeWidth={2} />
    <Line points={[8, -3, 15, -9]} stroke="#38bdf8" strokeWidth={1.6} />
    <Line points={[8, 3, 15, 9]} stroke="#38bdf8" strokeWidth={1.6} />
    {[[-25,-10],[-25,10],[25,-10],[25,10]].map(([px,py],i)=><PinDot key={i} x={px} y={py} selected={props.selected} />)}
  </SymWrap>
);

export const EXTRA_SYMBOLS_MAP: Record<string, React.FC<ExtraSymProps>> = {
  audio_amp: AudioAmpSymbol,
  microphone: MicrophoneSymbol,
  photodiode: PhotodiodeSymbol,
  phototransistor: PhototransistorSymbol,
  audio_jack: AudioJackSymbol,
  dc_jack: DcJackSymbol,
  terminal_block: TerminalBlockSymbol,
  transformer: TransformerSymbol,
  fuse: FuseSymbol,
  led_rgb: LedRgbSymbol,
  capacitor_var: CapacitorVarSymbol,
  temp_sensor: TempSensorSymbol,
  current_sensor: CurrentSensorSymbol,
  voltage_reg: VoltageRegSymbol,
  bridge_rectifier: BridgeRectifierSymbol,
  optocoupler: OptocouplerSymbol,
};
