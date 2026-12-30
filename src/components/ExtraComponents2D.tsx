import React from "react";
import { Group, Rect, Line, Circle, Text, Arc } from "react-konva";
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
    <Rect x={-20} y={-22} width={40} height={44} fill="#18181b" stroke={selStroke(props.selected, "#94a3b8")} strokeWidth={1.6} cornerRadius={3} />
    <Arc x={0} y={-22} innerRadius={0} outerRadius={4} angle={180} rotation={0} fill="#09090b" stroke="#64748b" strokeWidth={0.8} />
    <Line points={[-25, -15, -20, -15]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[-25, -5, -20, -5]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[-25, 5, -20, 5]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[-25, 15, -20, 15]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[20, -15, 25, -15]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[20, -5, 25, -5]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[20, 5, 25, 5]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[20, 15, 25, 15]} stroke="#cbd5e1" strokeWidth={2} />
    <Text text={props.value || "LM386"} x={-18} y={-5} width={36} align="center" fontSize={7} fontStyle="bold" fill="#38bdf8" />
    <Text text="AUDIO AMP" x={-18} y={5} width={36} align="center" fontSize={4.8} fill="#94a3b8" />
    {[[-25,-15],[-25,-5],[-25,5],[-25,15],[25,15],[25,5],[25,-5],[25,-15]].map(([px,py], i) => (
      <PinDot key={i} x={px} y={py} selected={props.selected} />
    ))}
  </SymWrap>
);

export const MicrophoneSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Circle x={0} y={-2} radius={16} fill="#1f2937" stroke={selStroke(props.selected, "#d1d5db")} strokeWidth={1.8} />
    <Circle x={0} y={-2} radius={11} fill="#0b0f19" stroke="#6b7280" strokeWidth={1} />
    <Line points={[-6, -6, 6, -6]} stroke="#9ca3af" strokeWidth={1} />
    <Line points={[-7, -2, 7, -2]} stroke="#9ca3af" strokeWidth={1} />
    <Line points={[-6, 2, 6, 2]} stroke="#9ca3af" strokeWidth={1} />
    <Line points={[-10, 12, -10, 20]} stroke="#ef4444" strokeWidth={2} />
    <Line points={[10, 12, 10, 20]} stroke="#94a3b8" strokeWidth={2} />
    <Text text="+" x={-13} y={22} fontSize={7} fill="#ef4444" fontStyle="bold" />
    <Text text="−" x={8} y={22} fontSize={7} fill="#94a3b8" fontStyle="bold" />
    <Text text={props.value || "MIC"} x={-20} y={-28} width={40} align="center" fontSize={6.5} fill="#e2e8f0" fontStyle="bold" />
    <PinDot x={-10} y={20} selected={props.selected} />
    <PinDot x={10} y={20} selected={props.selected} />
  </SymWrap>
);

export const PhotodiodeSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Line points={[-30, 0, -9, 0]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[9, 0, 30, 0]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[-9, -11, -9, 11, 9, 0, -9, -11]} closed fill="#0f172a" stroke={selStroke(props.selected, "#38bdf8")} strokeWidth={1.8} />
    <Line points={[9, -11, 9, 11]} stroke={selStroke(props.selected, "#38bdf8")} strokeWidth={2} />
    <Line points={[-14, -22, -4, -12]} stroke="#facc15" strokeWidth={1.5} />
    <Line points={[-7, -12, -4, -12, -4, -15]} stroke="#facc15" strokeWidth={1.3} />
    <Line points={[-4, -24, 6, -14]} stroke="#facc15" strokeWidth={1.5} />
    <Line points={[3, -14, 6, -14, 6, -17]} stroke="#facc15" strokeWidth={1.3} />
    <Text text={props.value || "BPW34"} x={-22} y={14} width={44} align="center" fontSize={6} fill="#cbd5e1" />
    <PinDot x={-30} y={0} selected={props.selected} />
    <PinDot x={30} y={0} selected={props.selected} />
  </SymWrap>
);

export const PhototransistorSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Circle x={0} y={0} radius={16} fill="#0f172a" stroke={selStroke(props.selected, "#a78bfa")} strokeWidth={1.5} />
    <Line points={[-5, -10, -5, 10]} stroke="#e2e8f0" strokeWidth={2.4} />
    <Line points={[-5, -5, 10, -15, 10, -20]} stroke="#e2e8f0" strokeWidth={1.8} />
    <Line points={[-5, 5, 10, 15, 10, 20]} stroke="#e2e8f0" strokeWidth={1.8} />
    <Line points={[4, 15, 10, 15, 7, 9]} stroke="#e2e8f0" strokeWidth={1.4} />
    <Line points={[-24, -12, -13, -4]} stroke="#facc15" strokeWidth={1.4} />
    <Line points={[-16, -4, -13, -4, -14, -7]} stroke="#facc15" strokeWidth={1.2} />
    <Line points={[-24, -2, -13, 6]} stroke="#facc15" strokeWidth={1.4} />
    <Line points={[-16, 6, -13, 6, -14, 3]} stroke="#facc15" strokeWidth={1.2} />
    <Text text={props.value || "BPX38"} x={-22} y={20} width={44} align="center" fontSize={5.8} fill="#cbd5e1" />
    <PinDot x={10} y={-20} selected={props.selected} />
    <PinDot x={10} y={20} selected={props.selected} />
  </SymWrap>
);

export const AudioJackSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Rect x={-22} y={-14} width={44} height={28} fill="#18181b" stroke={selStroke(props.selected, "#94a3b8")} strokeWidth={1.6} cornerRadius={3} />
    <Circle x={-12} y={0} radius={6.5} fill="#09090b" stroke="#cbd5e1" strokeWidth={1.8} />
    <Circle x={-12} y={0} radius={3.2} fill="#020617" />
    <Text text="3.5mm" x={-4} y={-8} width={24} align="center" fontSize={6} fontStyle="bold" fill="#38bdf8" />
    <Text text="TRS" x={-4} y={1} width={24} align="center" fontSize={5.5} fill="#94a3b8" />
    <Line points={[-15, 14, -15, 20]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[0, 14, 0, 20]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[15, 14, 15, 20]} stroke="#cbd5e1" strokeWidth={2} />
    <Text text="T  R  S" x={-22} y={22} width={44} align="center" fontSize={5.2} fill="#94a3b8" />
    <PinDot x={-15} y={20} selected={props.selected} />
    <PinDot x={0} y={20} selected={props.selected} />
    <PinDot x={15} y={20} selected={props.selected} />
  </SymWrap>
);

export const DcJackSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Rect x={-22} y={-14} width={44} height={28} fill="#0f172a" stroke={selStroke(props.selected, "#f59e0b")} strokeWidth={1.6} cornerRadius={3} />
    <Circle x={-10} y={0} radius={7} fill="#020617" stroke="#f59e0b" strokeWidth={1.5} />
    <Circle x={-10} y={0} radius={2.5} fill="#e2e8f0" />
    <Text text="DC IN" x={-2} y={-8} width={22} align="center" fontSize={6} fontStyle="bold" fill="#f59e0b" />
    <Text text="5.5mm" x={-2} y={1} width={22} align="center" fontSize={5} fill="#94a3b8" />
    <Line points={[-15, 14, -15, 20]} stroke="#ef4444" strokeWidth={2} />
    <Line points={[0, 14, 0, 20]} stroke="#94a3b8" strokeWidth={2} />
    <Line points={[15, 14, 15, 20]} stroke="#cbd5e1" strokeWidth={2} />
    <Text text="+   -   S" x={-22} y={22} width={44} align="center" fontSize={5.5} fill="#94a3b8" />
    <PinDot x={-15} y={20} selected={props.selected} />
    <PinDot x={0} y={20} selected={props.selected} />
    <PinDot x={15} y={20} selected={props.selected} />
  </SymWrap>
);

export const TerminalBlockSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Rect x={-18} y={-14} width={36} height={28} fill="#15803d" stroke={selStroke(props.selected, "#86efac")} strokeWidth={1.6} cornerRadius={2} />
    <Circle x={-8} y={0} radius={5.5} fill="#e2e8f0" stroke="#475569" strokeWidth={1.2} />
    <Line points={[-12, -2, -4, 2]} stroke="#334155" strokeWidth={1.6} />
    <Circle x={8} y={0} radius={5.5} fill="#e2e8f0" stroke="#475569" strokeWidth={1.2} />
    <Line points={[4, -2, 12, 2]} stroke="#334155" strokeWidth={1.6} />
    <Line points={[-10, 14, -10, 20]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[10, 14, 10, 20]} stroke="#cbd5e1" strokeWidth={2} />
    <Text text={props.value || "5.08mm"} x={-22} y={-24} width={44} align="center" fontSize={5.5} fill="#86efac" fontStyle="bold" />
    <PinDot x={-10} y={20} selected={props.selected} />
    <PinDot x={10} y={20} selected={props.selected} />
  </SymWrap>
);

export const TransformerSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Rect x={-22} y={-24} width={44} height={48} fill="#0f172a" stroke={selStroke(props.selected, "#f59e0b")} strokeWidth={1.6} cornerRadius={3} />
    <Line points={[-2, -18, -2, 18]} stroke="#94a3b8" strokeWidth={2} />
    <Line points={[2, -18, 2, 18]} stroke="#94a3b8" strokeWidth={2} />
    {[-12, -4, 4, 12].map((cy, i) => (
      <Arc key={`p-${i}`} x={-11} y={cy} innerRadius={0} outerRadius={4.2} angle={180} rotation={-90} stroke="#f59e0b" strokeWidth={1.8} />
    ))}
    {[-12, -4, 4, 12].map((cy, i) => (
      <Arc key={`s-${i}`} x={11} y={cy} innerRadius={0} outerRadius={4.2} angle={180} rotation={90} stroke="#38bdf8" strokeWidth={1.8} />
    ))}
    <Line points={[-30, -15, -15, -15]} stroke="#f59e0b" strokeWidth={2} />
    <Line points={[-30, 15, -15, 15]} stroke="#f59e0b" strokeWidth={2} />
    <Line points={[15, -15, 30, -15]} stroke="#38bdf8" strokeWidth={2} />
    <Line points={[15, 0, 30, 0]} stroke="#38bdf8" strokeWidth={2} />
    <Line points={[15, 15, 30, 15]} stroke="#38bdf8" strokeWidth={2} />
    <Text text={props.value || "12V-0-12V"} x={-26} y={-34} width={52} align="center" fontSize={5.5} fill="#fbbf24" fontStyle="bold" />
    {[[-30,-15],[-30,15],[30,-15],[30,0],[30,15]].map(([px,py],i) => <PinDot key={i} x={px} y={py} selected={props.selected} />)}
  </SymWrap>
);

export const FuseSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Line points={[-30, 0, -18, 0]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[18, 0, 30, 0]} stroke="#cbd5e1" strokeWidth={2} />
    <Rect x={-18} y={-7} width={36} height={14} fill="#1e293b" stroke={selStroke(props.selected, "#e2e8f0")} strokeWidth={1.4} cornerRadius={3} />
    <Rect x={-18} y={-7} width={7} height={14} fill="#cbd5e1" cornerRadius={2} />
    <Rect x={11} y={-7} width={7} height={14} fill="#cbd5e1" cornerRadius={2} />
    <Line points={[-11, 0, -5, -3, 5, 3, 11, 0]} stroke={props.isBroken ? "#ef4444" : "#facc15"} strokeWidth={1.6} />
    <Text text={props.value || "2A 5x20"} x={-22} y={-17} width={44} align="center" fontSize={5.8} fill="#fde047" fontStyle="bold" />
    <PinDot x={-30} y={0} selected={props.selected} />
    <PinDot x={30} y={0} selected={props.selected} />
  </SymWrap>
);

export const LedRgbSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Circle x={0} y={-2} radius={16} fill={props.isActive ? "#1e1b4b" : "#111827"} stroke={selStroke(props.selected, "#e2e8f0")} strokeWidth={1.8} shadowColor="#a855f7" shadowBlur={props.isActive ? 14 : 0} />
    <Circle x={-6} y={-4} radius={4} fill="#ef4444" opacity={props.isActive ? 1 : 0.65} />
    <Circle x={0} y={-9} radius={4} fill="#22c55e" opacity={props.isActive ? 1 : 0.65} />
    <Circle x={6} y={-4} radius={4} fill="#3b82f6" opacity={props.isActive ? 1 : 0.65} />
    <Line points={[-15, 13, -15, 25]} stroke="#ef4444" strokeWidth={2} />
    <Line points={[-5, 13, -5, 25]} stroke="#cbd5e1" strokeWidth={2.2} />
    <Line points={[5, 13, 5, 25]} stroke="#22c55e" strokeWidth={2} />
    <Line points={[15, 13, 15, 25]} stroke="#3b82f6" strokeWidth={2} />
    <Text text="R  C  G  B" x={-22} y={28} width={44} align="center" fontSize={5.8} fill="#e2e8f0" fontStyle="bold" />
    <PinDot x={-15} y={25} selected={props.selected} />
    <PinDot x={-5} y={25} selected={props.selected} />
    <PinDot x={5} y={25} selected={props.selected} />
    <PinDot x={15} y={25} selected={props.selected} />
  </SymWrap>
);

export const CapacitorVarSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Line points={[-30, 0, -5, 0]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[5, 0, 30, 0]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[-5, -14, -5, 14]} stroke={selStroke(props.selected, "#38bdf8")} strokeWidth={2.5} />
    <Line points={[5, -14, 5, 14]} stroke={selStroke(props.selected, "#38bdf8")} strokeWidth={2.5} />
    <Line points={[-13, 13, 13, -13]} stroke="#facc15" strokeWidth={1.8} />
    <Line points={[7, -13, 13, -13, 13, -7]} stroke="#facc15" strokeWidth={1.8} />
    <Text text={props.value || "5-60pF"} x={-22} y={17} width={44} align="center" fontSize={5.8} fill="#bae6fd" />
    <PinDot x={-30} y={0} selected={props.selected} />
    <PinDot x={30} y={0} selected={props.selected} />
  </SymWrap>
);

export const TempSensorSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Rect x={-16} y={-14} width={32} height={28} fill="#18181b" stroke={selStroke(props.selected, "#f97316")} strokeWidth={1.6} cornerRadius={6} />
    <Circle x={0} y={2} radius={4} fill="#f97316" />
    <Line points={[0, -9, 0, 2]} stroke="#f97316" strokeWidth={2.5} />
    <Line points={[-10, 14, -10, 20]} stroke="#ef4444" strokeWidth={2} />
    <Line points={[0, 14, 0, 20]} stroke="#38bdf8" strokeWidth={2} />
    <Line points={[10, 14, 10, 20]} stroke="#94a3b8" strokeWidth={2} />
    <Text text={props.value || "DS18B20"} x={-24} y={-24} width={48} align="center" fontSize={5.8} fill="#fdba74" fontStyle="bold" />
    <PinDot x={-10} y={20} selected={props.selected} />
    <PinDot x={0} y={20} selected={props.selected} />
    <PinDot x={10} y={20} selected={props.selected} />
  </SymWrap>
);

export const CurrentSensorSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Rect x={-20} y={-16} width={40} height={32} fill="#1e3a8a" stroke={selStroke(props.selected, "#60a5fa")} strokeWidth={1.6} cornerRadius={3} />
    <Line points={[-25, -10, -20, -10]} stroke="#f59e0b" strokeWidth={2.5} />
    <Line points={[-25, 10, -20, 10]} stroke="#f59e0b" strokeWidth={2.5} />
    <Line points={[20, -10, 25, -10]} stroke="#ef4444" strokeWidth={2} />
    <Line points={[20, 0, 25, 0]} stroke="#38bdf8" strokeWidth={2} />
    <Line points={[20, 10, 25, 10]} stroke="#94a3b8" strokeWidth={2} />
    <Text text={props.value || "ACS712"} x={-19} y={-6} width={38} align="center" fontSize={6.5} fill="#ffffff" fontStyle="bold" />
    <Text text="HALL I-SNS" x={-19} y={4} width={38} align="center" fontSize={4.8} fill="#bfdbfe" />
    {[[-25,-10],[-25,10],[25,-10],[25,0],[25,10]].map(([px,py],i)=><PinDot key={i} x={px} y={py} selected={props.selected} />)}
  </SymWrap>
);

export const VoltageRegSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Rect x={-18} y={-18} width={36} height={8} fill="#94a3b8" cornerRadius={1} />
    <Circle x={0} y={-14} radius={2.5} fill="#0f172a" />
    <Rect x={-18} y={-10} width={36} height={24} fill="#18181b" stroke={selStroke(props.selected, "#38bdf8")} strokeWidth={1.6} cornerRadius={2} />
    <Text text={props.value || "LM7805"} x={-17} y={-2} width={34} align="center" fontSize={6.2} fill="#e2e8f0" fontStyle="bold" />
    <Line points={[-15, 14, -15, 20]} stroke="#ef4444" strokeWidth={2} />
    <Line points={[0, 14, 0, 20]} stroke="#94a3b8" strokeWidth={2} />
    <Line points={[15, 14, 15, 20]} stroke="#22c55e" strokeWidth={2} />
    <Text text="IN GND OUT" x={-22} y={23} width={44} align="center" fontSize={5} fill="#cbd5e1" />
    <PinDot x={-15} y={20} selected={props.selected} />
    <PinDot x={0} y={20} selected={props.selected} />
    <PinDot x={15} y={20} selected={props.selected} />
  </SymWrap>
);

export const BridgeRectifierSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Rect x={-16} y={-20} width={32} height={40} fill="#111827" stroke={selStroke(props.selected, "#cbd5e1")} strokeWidth={1.6} cornerRadius={3} />
    <Line points={[0, -13, 10, 0, 0, 13, -10, 0, 0, -13]} closed stroke="#38bdf8" strokeWidth={1.4} fill="none" />
    <Text text="~" x={-16} y={-18} width={10} align="center" fontSize={8} fill="#facc15" fontStyle="bold" />
    <Text text="~" x={-16} y={9} width={10} align="center" fontSize={8} fill="#facc15" fontStyle="bold" />
    <Text text="+" x={6} y={-18} width={10} align="center" fontSize={8} fill="#ef4444" fontStyle="bold" />
    <Text text="−" x={6} y={9} width={10} align="center" fontSize={8} fill="#94a3b8" fontStyle="bold" />
    <Line points={[-20, -15, -16, -15]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[-20, 15, -16, 15]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[16, -15, 20, -15]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[16, 15, 20, 15]} stroke="#cbd5e1" strokeWidth={2} />
    <Text text={props.value || "DB107"} x={-22} y={-30} width={44} align="center" fontSize={5.8} fill="#e2e8f0" fontStyle="bold" />
    {[[-20,-15],[-20,15],[20,-15],[20,15]].map(([px,py],i)=><PinDot key={i} x={px} y={py} selected={props.selected} />)}
  </SymWrap>
);

export const OptocouplerSymbol: React.FC<ExtraSymProps> = (props) => (
  <SymWrap {...props}>
    <Rect x={-20} y={-16} width={40} height={32} fill="#18181b" stroke={selStroke(props.selected, "#94a3b8")} strokeWidth={1.6} cornerRadius={3} />
    <Line points={[-12, -5, -12, 5, -5, 0, -12, -5]} closed fill="#f59e0b" />
    <Line points={[0, -13, 0, 13]} stroke="#475569" strokeWidth={1} dash={[2, 2]} />
    <Line points={[8, -6, 8, 6]} stroke="#38bdf8" strokeWidth={2} />
    <Line points={[8, -3, 15, -9]} stroke="#38bdf8" strokeWidth={1.5} />
    <Line points={[8, 3, 15, 9]} stroke="#38bdf8" strokeWidth={1.5} />
    <Line points={[-25, -10, -20, -10]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[-25, 10, -20, 10]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[20, -10, 25, -10]} stroke="#cbd5e1" strokeWidth={2} />
    <Line points={[20, 10, 25, 10]} stroke="#cbd5e1" strokeWidth={2} />
    <Text text={props.value || "PC817"} x={-22} y={-26} width={44} align="center" fontSize={5.8} fill="#cbd5e1" fontStyle="bold" />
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
