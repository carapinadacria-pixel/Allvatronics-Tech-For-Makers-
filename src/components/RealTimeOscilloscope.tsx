import React, { useEffect, useState, useRef, useMemo } from "react";
import { useEditor } from "../store";
import { Activity, Pause, Play, RotateCcw, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const COLORS = ["#22c55e", "#3b82f6", "#eab308", "#ec4899"];
const VOLTAGE_SCALES = [1, 5, 10, 20, 50];
const TIME_WINDOWS_MS = [1000, 3000, 5000];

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
  const containerRef = useRef<HTMLDivElement>(null);
  const [closed, setClosed] = useState(false);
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

  useEffect(() => {
    if (closed || !isSimulating || oscComponents.length === 0) {
      if (!isSimulating || oscComponents.length === 0) {
        setChannelsData((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      }
      return;
    }
    if (paused) return;

    const intervalId = setInterval(() => {
      const readings = (window as any)._circuitReadings || {};
      const rawVoltages = (window as any)._circuitVoltagesRaw || {};

      setChannelsData((prev) => {
        const now = Date.now();
        const nextData: Record<string, { time: number; value: number }[]> = {};

        oscComponents.forEach((osc) => {
          const val =
            typeof rawVoltages[osc.id] === "number" && Number.isFinite(rawVoltages[osc.id])
              ? rawVoltages[osc.id]
              : parseVoltageReading(readings[osc.id] || "0V");
          const existing = prev[osc.id] || [];
          const filtered = existing.filter((p) => now - p.time < windowMs);
          nextData[osc.id] = [...filtered, { time: now, value: val }];
        });

        return nextData;
      });
    }, 33);

    return () => clearInterval(intervalId);
  }, [isSimulating, oscComponents, closed, paused, windowMs]);

  useEffect(() => {
    if (oscComponents.length > 0 && closed && isSimulating) setClosed(false);
  }, [oscComponents.length, isSimulating]);

  const computeStats = (pts: { time: number; value: number }[]) => {
    if (pts.length === 0) {
      return { latest: 0, min: 0, max: 0, vpp: 0, vrms: 0, freqHz: 0, dutyPct: 0, isAC: false };
    }
    const vals = pts.map((p) => p.value);
    const latest = vals[vals.length - 1];
    const max = Math.max(...vals);
    const min = Math.min(...vals);
    const vpp = max - min;
    const vrms = Math.sqrt(vals.reduce((s, v) => s + v * v, 0) / vals.length);
    const mid = (max + min) / 2;
    const isAC = vpp > 0.2;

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

    return { latest, min, max, vpp, vrms, freqHz, dutyPct, isAC };
  };

  return (
    <AnimatePresence>
      {!closed && oscComponents.length > 0 && (
        <motion.div
          drag
          dragMomentum={false}
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          className="absolute bottom-6 right-6 z-50 bg-[#0d1117] border border-[#2d333f] rounded-xl shadow-2xl overflow-hidden w-[92vw] max-w-[560px] flex flex-col pointer-events-auto cursor-move"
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
                {paused ? "HOLD" : "RUN"}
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
                onClick={() => setClosed(true)}
                className="p-1.5 rounded-lg bg-[#1a202c] hover:bg-rose-500/25 text-slate-400 hover:text-rose-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Channel Telemetry Bar */}
          <div className="px-3 py-2 border-b border-[#1f242f] bg-[#0f131b] flex flex-wrap gap-2">
            {oscComponents.map((osc, idx) => {
              const stats = computeStats(channelsData[osc.id] || []);
              const color = COLORS[idx % COLORS.length];
              return (
                <div
                  key={osc.id}
                  className="flex items-center gap-2.5 px-2.5 py-1 rounded-lg bg-black/45 border border-white/10 text-[10px] font-mono"
                >
                  <span className="font-bold" style={{ color }}>
                    CH{idx + 1}
                  </span>
                  <span className="text-slate-200">
                    Vpp: <b>{stats.vpp.toFixed(2)}V</b>
                  </span>
                  <span className="text-slate-300">
                    Vrms: <b>{stats.vrms.toFixed(2)}V</b>
                  </span>
                  <span className="text-slate-300">
                    {stats.isAC
                      ? `${stats.freqHz.toFixed(1)}Hz · ${stats.dutyPct}%`
                      : `DC ${stats.latest.toFixed(2)}V`}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Waveform Screen */}
          <div className="h-[220px] relative p-2 bg-[#070a0f]" ref={containerRef}>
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
                const h = containerRef.current?.offsetHeight || 204;
                const yTrig = Math.max(0, Math.min(h, h / 2 - (triggerV / scaleV) * (h / 2)));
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
                +{scaleV}V
              </text>
              <text x="6" y="47%" fill="#6b7280" fontSize="9" fontFamily="monospace">
                +{(scaleV / 2).toFixed(1)}V
              </text>
              <text x="6" y="55%" fill="#9ca3af" fontSize="9" fontFamily="monospace">
                0V
              </text>
              <text x="6" y="96%" fill="#6b7280" fontSize="10" fontFamily="monospace">
                -{scaleV}V
              </text>

              {/* Traces */}
              {oscComponents.map((osc, idx) => {
                const dataPoints = channelsData[osc.id] || [];
                if (dataPoints.length < 2) return null;
                const now = paused ? dataPoints[dataPoints.length - 1].time : Date.now();
                const w = containerRef.current?.offsetWidth || 480;
                const h = containerRef.current?.offsetHeight || 204;
                const mapY = (v: number) => h / 2 - (v / scaleV) * (h / 2);
                const mapX = (t: number) => w - ((now - t) / windowMs) * w;

                const d = dataPoints
                  .map((p, i) => `${i === 0 ? "M" : "L"} ${mapX(p.time).toFixed(1)} ${mapY(p.value).toFixed(1)}`)
                  .join(" ");
                const color = COLORS[idx % COLORS.length];
                return (
                  <path
                    key={osc.id}
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    style={{ filter: `drop-shadow(0px 0px 4px ${color}90)` }}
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
            <div className="flex items-center gap-1">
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
                min={-scaleV}
                max={scaleV}
                step={0.5}
                value={triggerV}
                onChange={(e) => setTriggerV(Number(e.target.value))}
                className="w-16 accent-amber-400"
              />
              <span className="font-mono text-amber-300 w-9 text-right">{triggerV.toFixed(1)}V</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
