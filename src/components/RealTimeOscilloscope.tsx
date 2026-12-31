import React, { useEffect, useState, useRef, useMemo } from "react";
import { useEditor } from "../store";
import { Activity, Pause, Play, RotateCcw, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const COLORS = ["#22c55e", "#38bdf8", "#eab308", "#ec4899"];
const VOLTAGE_SCALES = [1, 5, 10, 20, 50, 100, 350];
const TIME_WINDOWS_MS = [1000, 3000, 5000];

interface WaveformMeta {
  type: "ac" | "dc";
  amplitude: number;
  vrms: number;
  freqHz: number;
  phaseDeg: number;
  offsetV: number;
}

function parseVoltageReading(rawStr: string): number {
  const num = parseFloat(String(rawStr || "0").replace(/[^\d.-]/g, ""));
  if (!Number.isFinite(num)) return 0;
  if (rawStr.includes("mV")) return num / 1000;
  if (rawStr.includes("uV") || rawStr.includes("µV")) return num / 1e6;
  if (rawStr.includes("kV")) return num * 1000;
  return num;
}

export function RealTimeOscilloscope() {
  const { isSimulating, elements, language } = useEditor();
  const isEn = language === "en";
  const [channelsData, setChannelsData] = useState<
    Record<string, { time: number; value: number }[]>
  >({});
  const [waveforms, setWaveforms] = useState<Record<string, WaveformMeta>>({});
  const [phaseTick, setPhaseTick] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const [closed, setClosed] = useState(false);
  const [forceOpen, setForceOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [scaleV, setScaleV] = useState<number>(10);
  const [windowMs, setWindowMs] = useState<number>(3000);
  const [triggerV, setTriggerV] = useState<number>(0);

  const oscComponents = useMemo(() => {
    return elements.filter(
      (el) =>
        el.type === "component" && (el as any).componentType === "oscilloscope"
    );
  }, [elements]);

  const sourceComponents = useMemo(() => {
    return elements.filter(
      (el) =>
        el.type === "component" &&
        ["ac_source", "powersupply", "battery", "battery_9v"].includes((el as any).componentType)
    );
  }, [elements]);

  // Allow reopening from top toolbar button ("Abrir Osciloscópio" / "Open Oscilloscope")
  useEffect(() => {
    const handleOpen = () => {
      setClosed(false);
      setForceOpen(true);
    };
    window.addEventListener("allva:open-oscilloscope", handleOpen);
    return () => window.removeEventListener("allva:open-oscilloscope", handleOpen);
  }, []);

  useEffect(() => {
    if (closed || !isSimulating) {
      if (!isSimulating) {
        setChannelsData((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      }
      return;
    }
    if (paused) return;

    const tracked = oscComponents.length > 0 ? oscComponents : sourceComponents;
    if (tracked.length === 0) return;

    const intervalId = setInterval(() => {
      const readings = (window as any)._circuitReadings || {};
      const rawVoltages = (window as any)._circuitVoltagesRaw || {};
      const wfMap: Record<string, WaveformMeta> = (window as any)._circuitWaveforms || {};
      const now = Date.now();

      setPhaseTick((p) => p + 0.08);
      setWaveforms({ ...wfMap });

      setChannelsData((prev) => {
        const nextData: Record<string, { time: number; value: number }[]> = {};
        tracked.forEach((comp) => {
          const val =
            typeof rawVoltages[comp.id] === "number" && Number.isFinite(rawVoltages[comp.id])
              ? rawVoltages[comp.id]
              : wfMap[comp.id]
                ? wfMap[comp.id].offsetV
                : parseVoltageReading(readings[comp.id] || "0V");
          const existing = prev[comp.id] || [];
          const filtered = existing.filter((p) => now - p.time < windowMs);
          nextData[comp.id] = [...filtered, { time: now, value: val }];
        });
        return nextData;
      });
    }, 33);

    return () => clearInterval(intervalId);
  }, [isSimulating, oscComponents, sourceComponents, closed, paused, windowMs]);

  useEffect(() => {
    if (oscComponents.length > 0 && closed && isSimulating) setClosed(false);
  }, [oscComponents.length, isSimulating]);

  const displayedChannels = oscComponents.length > 0 ? oscComponents : (forceOpen ? sourceComponents : []);

  const computeStats = (id: string, pts: { time: number; value: number }[]) => {
    const wf = waveforms[id];
    if (wf && wf.type === "ac" && wf.amplitude > 0.05) {
      const vpp = wf.amplitude * 2;
      const vrms = Math.sqrt(wf.vrms * wf.vrms + wf.offsetV * wf.offsetV);
      return {
        latest: wf.offsetV + wf.amplitude * Math.sin(phaseTick),
        min: wf.offsetV - wf.amplitude,
        max: wf.offsetV + wf.amplitude,
        vpp,
        vrms,
        freqHz: wf.freqHz,
        dutyPct: 50,
        offsetV: wf.offsetV,
        isAC: true,
      };
    }

    if (pts.length === 0) {
      return { latest: 0, min: 0, max: 0, vpp: 0, vrms: 0, freqHz: 0, dutyPct: 0, offsetV: 0, isAC: false };
    }
    const vals = pts.map((p) => p.value);
    const latest = vals[vals.length - 1];
    const max = Math.max(...vals);
    const min = Math.min(...vals);
    const vpp = max - min;
    const vrms = Math.sqrt(vals.reduce((s, v) => s + v * v, 0) / vals.length);
    const mid = (max + min) / 2;
    const isAC = vpp > 0.25;

    let crossings = 0;
    let firstCrossT = 0;
    let lastCrossT = 0;
    let highCount = 0;
    for (let i = 0; i < pts.length; i++) {
      if (pts[i].value >= mid) highCount++;
      if (i > 0 && isAC) {
        const prev = pts[i - 1].value;
        const curr = pts[i].value;
        if (prev < mid && curr >= mid) {
          if (crossings === 0) firstCrossT = pts[i].time;
          lastCrossT = pts[i].time;
          crossings++;
        }
      }
    }
    const freqHz =
      crossings >= 2 && lastCrossT > firstCrossT
        ? ((crossings - 1) * 1000) / (lastCrossT - firstCrossT)
        : 0;
    const dutyPct = isAC ? Math.round((highCount / pts.length) * 100) : latest > 0 ? 100 : 0;

    return { latest, min, max, vpp, vrms, freqHz, dutyPct, offsetV: latest, isAC };
  };

  // Auto-suggest voltage scale for high-voltage AC (e.g. 220Vrms)
  const effectiveScaleV = useMemo(() => {
    let peak = scaleV;
    displayedChannels.forEach((ch) => {
      const wf = waveforms[ch.id];
      if (wf) {
        const mag = Math.abs(wf.offsetV || 0) + Math.abs(wf.amplitude || 0);
        if (mag > peak) peak = Math.ceil(mag * 1.2);
      }
    });
    return peak;
  }, [scaleV, displayedChannels, waveforms]);

  const isVisible = !closed && (oscComponents.length > 0 || forceOpen);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          drag
          dragMomentum={false}
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          className="absolute bottom-6 right-6 z-50 bg-[#0d1117] border border-[#2d333f] rounded-xl shadow-2xl overflow-hidden w-[92vw] max-w-[580px] flex flex-col pointer-events-auto cursor-move"
        >
          {/* Header */}
          <div className="py-2.5 px-3 border-b border-[#252b36] flex items-center justify-between gap-2 bg-[#11151d]">
            <div className="flex items-center gap-2 min-w-0">
              <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-bold text-slate-200 truncate">
                {isEn ? "Digital Oscilloscope" : "Osciloscópio Digital"}
              </span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                  paused
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                    : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                }`}
              >
                {paused ? "HOLD" : isSimulating ? "RUN" : "READY"}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0" onPointerDownCapture={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="p-1.5 rounded-lg bg-[#1a202c] hover:bg-[#242c3b] text-slate-300 hover:text-white cursor-pointer"
                title={paused ? (isEn ? "Resume" : "Continuar") : isEn ? "Hold / Pause" : "Congelar"}
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setChannelsData({})}
                className="p-1.5 rounded-lg bg-[#1a202c] hover:bg-[#242c3b] text-slate-300 hover:text-white cursor-pointer"
                title={isEn ? "Clear trace" : "Limpar traço"}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setClosed(true);
                  setForceOpen(false);
                }}
                className="p-1.5 rounded-lg bg-[#1a202c] hover:bg-rose-500/25 text-slate-400 hover:text-rose-300 cursor-pointer"
                title={isEn ? "Close" : "Fechar"}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Channel Telemetry Bar */}
          <div className="px-3 py-2 border-b border-[#1f242f] bg-[#0f131b] flex flex-wrap gap-2">
            {displayedChannels.length === 0 ? (
              <span className="text-[11px] text-slate-400">
                {isEn
                  ? "Add an Oscilloscope or AC/DC source to inspect live waveforms."
                  : "Adicione um Osciloscópio ou fonte AC/DC para analisar ondas em tempo real."}
              </span>
            ) : (
              displayedChannels.map((ch, idx) => {
                const stats = computeStats(ch.id, channelsData[ch.id] || []);
                const color = COLORS[idx % COLORS.length];
                return (
                  <div
                    key={ch.id}
                    className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-black/45 border border-white/10 text-[10px] font-mono"
                  >
                    <span className="font-bold" style={{ color }}>
                      CH{idx + 1}
                    </span>
                    <span className="text-slate-200">
                      Vpp: <b>{stats.vpp.toFixed(1)}V</b>
                    </span>
                    <span className="text-slate-300">
                      Vrms: <b>{stats.vrms.toFixed(1)}V</b>
                    </span>
                    <span className={stats.isAC ? "text-amber-300" : "text-emerald-300"}>
                      {stats.isAC
                        ? `AC ~ ${stats.freqHz.toFixed(1)}Hz`
                        : `DC ${stats.latest.toFixed(2)}V`}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {/* Waveform Screen */}
          <div className="h-[225px] relative p-2 bg-[#070a0f]" ref={containerRef}>
            <svg width="100%" height="100%" className="overflow-hidden">
              <defs>
                <pattern id="osc-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                  <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#1c2330" strokeWidth="0.7" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#osc-grid)" />

              {/* Center 0V Line */}
              <line x1="0" y1="50%" x2="100%" y2="50%" stroke="#4b5563" strokeWidth="1" strokeDasharray="4 4" />

              {/* Trigger Level Line */}
              {(() => {
                const h = containerRef.current?.offsetHeight || 208;
                const yTrig = Math.max(0, Math.min(h, h / 2 - (triggerV / effectiveScaleV) * (h / 2)));
                return (
                  <line
                    x1="0"
                    y1={yTrig}
                    x2="100%"
                    y2={yTrig}
                    stroke="#f59e0b"
                    strokeWidth="0.9"
                    strokeDasharray="3 3"
                    opacity="0.75"
                  />
                );
              })()}

              {/* Y Scale Labels */}
              <text x="6" y="12" fill="#6b7280" fontSize="10" fontFamily="monospace">
                +{effectiveScaleV}V
              </text>
              <text x="6" y="47%" fill="#6b7280" fontSize="9" fontFamily="monospace">
                +{(effectiveScaleV / 2).toFixed(1)}V
              </text>
              <text x="6" y="55%" fill="#9ca3af" fontSize="9" fontFamily="monospace">
                0V
              </text>
              <text x="6" y="96%" fill="#6b7280" fontSize="10" fontFamily="monospace">
                -{effectiveScaleV}V
              </text>

              {/* Smooth Mathematical AC Sine Waves + Crisp DC Traces */}
              {displayedChannels.map((ch, idx) => {
                const color = COLORS[idx % COLORS.length];
                const w = containerRef.current?.offsetWidth || 540;
                const h = containerRef.current?.offsetHeight || 208;
                const mapY = (v: number) => h / 2 - (v / effectiveScaleV) * (h / 2);
                const wf = waveforms[ch.id];

                let d = "";
                if (wf && wf.type === "ac" && wf.amplitude > 0.05 && isSimulating) {
                  const cycles = windowMs === 1000 ? 2 : windowMs === 3000 ? 4 : 6;
                  const phaseRad = ((wf.phaseDeg || 0) * Math.PI) / 180 + phaseTick;
                  const samples = 180;
                  const pts: string[] = [];
                  for (let i = 0; i <= samples; i++) {
                    const xPx = (i / samples) * w;
                    const theta = (i / samples) * cycles * Math.PI * 2 + phaseRad;
                    const yVal = (wf.offsetV || 0) + wf.amplitude * Math.sin(theta);
                    pts.push(`${i === 0 ? "M" : "L"} ${xPx.toFixed(1)} ${mapY(yVal).toFixed(1)}`);
                  }
                  d = pts.join(" ");
                } else {
                  const dataPoints = channelsData[ch.id] || [];
                  if (dataPoints.length < 2) return null;
                  const now = paused ? dataPoints[dataPoints.length - 1].time : Date.now();
                  const mapX = (t: number) => w - ((now - t) / windowMs) * w;
                  d = dataPoints
                    .map((p, i) => `${i === 0 ? "M" : "L"} ${mapX(p.time).toFixed(1)} ${mapY(p.value).toFixed(1)}`)
                    .join(" ");
                }

                return (
                  <path
                    key={ch.id}
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    style={{ filter: `drop-shadow(0px 0px 5px ${color}95)` }}
                  />
                );
              })}
            </svg>
          </div>

          {/* Interactive Controls Bar */}
          <div
            className="px-3 py-2 border-t border-[#252b36] bg-[#11151d] flex flex-wrap items-center justify-between gap-2 text-[10px]"
            onPointerDownCapture={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-slate-400 mr-1">{isEn ? "Range:" : "Escala:"}</span>
              {VOLTAGE_SCALES.map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setScaleV(sc)}
                  className={`px-1.5 py-0.5 rounded font-mono cursor-pointer ${
                    scaleV === sc
                      ? "bg-emerald-600/30 border border-emerald-500 text-emerald-300"
                      : "bg-[#191f2a] text-slate-400 hover:text-white"
                  }`}
                >
                  ±{sc}V
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <span className="text-slate-400 mr-1">{isEn ? "Time:" : "Base:"}</span>
              {TIME_WINDOWS_MS.map((tw) => (
                <button
                  key={tw}
                  type="button"
                  onClick={() => setWindowMs(tw)}
                  className={`px-1.5 py-0.5 rounded font-mono cursor-pointer ${
                    windowMs === tw
                      ? "bg-sky-600/30 border border-sky-500 text-sky-300"
                      : "bg-[#191f2a] text-slate-400 hover:text-white"
                  }`}
                >
                  {tw / 1000}s
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-amber-300/90">Trig</span>
              <input
                type="range"
                min={-effectiveScaleV}
                max={effectiveScaleV}
                step={Math.max(0.5, effectiveScaleV / 20)}
                value={triggerV}
                onChange={(e) => setTriggerV(Number(e.target.value))}
                className="w-16 accent-amber-400"
              />
              <span className="font-mono text-amber-300 w-10 text-right">{triggerV.toFixed(0)}V</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
