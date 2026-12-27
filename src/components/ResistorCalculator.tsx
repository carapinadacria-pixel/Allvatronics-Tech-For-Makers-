import React, { useMemo, useState } from "react";
import { Calculator, X } from "lucide-react";
import { useEditor } from "../store";
import { tr } from "../lib/i18n";

const COLORS = [
  {
    name: "Preto",
    nameEn: "Black",
    value: 0,
    mult: 1,
    tol: null,
    color: "#000000",
    text: "white",
  },
  {
    name: "Marrom",
    nameEn: "Brown",
    value: 1,
    mult: 10,
    tol: 1,
    color: "#8B4513",
    text: "white",
  },
  {
    name: "Vermelho",
    nameEn: "Red",
    value: 2,
    mult: 100,
    tol: 2,
    color: "#FF0000",
    text: "white",
  },
  {
    name: "Laranja",
    nameEn: "Orange",
    value: 3,
    mult: 1000,
    tol: null,
    color: "#FFA500",
    text: "black",
  },
  {
    name: "Amarelo",
    nameEn: "Yellow",
    value: 4,
    mult: 10000,
    tol: null,
    color: "#FFFF00",
    text: "black",
  },
  {
    name: "Verde",
    nameEn: "Green",
    value: 5,
    mult: 100000,
    tol: 0.5,
    color: "#008000",
    text: "white",
  },
  {
    name: "Azul",
    nameEn: "Blue",
    value: 6,
    mult: 1000000,
    tol: 0.25,
    color: "#0000FF",
    text: "white",
  },
  {
    name: "Violeta",
    nameEn: "Violet",
    value: 7,
    mult: 10000000,
    tol: 0.1,
    color: "#EE82EE",
    text: "black",
  },
  {
    name: "Cinza",
    nameEn: "Gray",
    value: 8,
    mult: 100000000,
    tol: 0.05,
    color: "#808080",
    text: "white",
  },
  {
    name: "Branco",
    nameEn: "White",
    value: 9,
    mult: 1000000000,
    tol: null,
    color: "#FFFFFF",
    text: "black",
  },
  {
    name: "Ouro",
    nameEn: "Gold",
    value: null,
    mult: 0.1,
    tol: 5,
    color: "#FFD700",
    text: "black",
  },
  {
    name: "Prata",
    nameEn: "Silver",
    value: null,
    mult: 0.01,
    tol: 10,
    color: "#C0C0C0",
    text: "black",
  },
];

const CAPACITOR_VOLTAGES = [
  "6.3V",
  "10V",
  "16V",
  "25V",
  "35V",
  "50V",
  "63V",
  "100V",
  "250V",
  "400V",
  "630V",
  "1000V",
];

const CAPACITOR_PRESETS = ["101", "102", "103", "104", "473", "474", "105"];

function formatCapNum(value: number): string {
  if (!Number.isFinite(value)) return "0";
  if (value === 0) return "0";
  if (value >= 1000) return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (value >= 1) return Number(value.toFixed(4)).toString();
  if (value >= 0.001) return Number(value.toFixed(6)).toString();
  return value.toExponential(2);
}

export function ResistorCalculator({
  onClose,
  inline = false,
  onModeChange,
}: {
  onClose?: () => void;
  inline?: boolean;
  onModeChange?: (mode: "resistor" | "capacitor") => void;
}) {
  const { language } = useEditor();
  const [calcMode, setCalcMode] = useState<"resistor" | "capacitor">("resistor");
  React.useEffect(() => {
    onModeChange?.(calcMode);
  }, [calcMode, onModeChange]);

  // Resistor bands state
  const [band1, setBand1] = useState(1); // Brown
  const [band2, setBand2] = useState(0); // Black
  const [band3, setBand3] = useState(2); // Red (Multiplier)
  const [band4, setBand4] = useState(10); // Gold (Tolerance)

  // Capacitor 3-digit code + rated voltage state
  const [capCode, setCapCode] = useState("104");
  const [capVoltage, setCapVoltage] = useState("50V");

  const calcResistance = () => {
    const b1 = COLORS[band1].value ?? 0;
    const b2 = COLORS[band2].value ?? 0;
    const mult = COLORS[band3].mult;
    const val = (b1 * 10 + b2) * mult;

    if (val >= 1000000)
      return `${(val / 1000000).toFixed(1).replace(/\.0$/, "")} MΩ`;
    if (val >= 1000) return `${(val / 1000).toFixed(1).replace(/\.0$/, "")} kΩ`;
    return `${val.toFixed(1).replace(/\.0$/, "")} Ω`;
  };

  const getTol = () => {
    return COLORS[band4].tol ? `±${COLORS[band4].tol}%` : "";
  };

  const capacitorResult = useMemo(() => {
    const cleaned = capCode.replace(/\D/g, "").slice(0, 3);
    if (cleaned.length < 3) return null;
    const d1 = Number(cleaned[0]);
    const d2 = Number(cleaned[1]);
    const d3 = Number(cleaned[2]);
    const base = d1 * 10 + d2;
    let pf = 0;
    if (d3 <= 7) {
      pf = base * Math.pow(10, d3);
    } else if (d3 === 8) {
      pf = base * 0.01;
    } else {
      pf = base * 0.1;
    }
    const nf = pf / 1000;
    const uf = pf / 1_000_000;
    const displayPrimary =
      uf >= 1
        ? `${formatCapNum(uf)} µF`
        : nf >= 1
          ? `${formatCapNum(nf)} nF`
          : `${formatCapNum(pf)} pF`;
    return { cleaned, pf, nf, uf, displayPrimary };
  }, [capCode]);

  const wrapperClass = inline
    ? "w-full max-w-xl mx-auto bg-[#16161a] border border-[#2d2d33] rounded-2xl shadow-xl overflow-hidden"
    : "absolute top-16 right-4 left-4 md:left-auto md:w-88 max-h-[calc(100vh-5rem)] bg-[#16161a] border border-[#2d2d33] shadow-2xl rounded-xl z-50 flex flex-col overflow-y-auto";

  return (
    <div className={wrapperClass}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#2d2d33] bg-[#0f0f13]">
        <div className="flex items-center gap-2 min-w-0">
          <Calculator className="w-4 h-4 text-teal-400 shrink-0" />
          <h3 className="text-sm font-semibold text-white truncate">
            {tr(language, "Calculadora de Componentes", "Component Calculator")}
          </h3>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-[#2d2d33] transition cursor-pointer"
            aria-label={tr(language, "Fechar calculadora", "Close calculator")}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Mode Switch: Resistors | Capacitors */}
      <div className="p-3 pb-0">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0f0f13] border border-[#24242c]">
          <button
            type="button"
            onClick={() => setCalcMode("resistor")}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              calcMode === "resistor"
                ? "bg-teal-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {tr(language, "Resistores", "Resistors")}
          </button>
          <button
            type="button"
            onClick={() => setCalcMode("capacitor")}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              calcMode === "capacitor"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {tr(language, "Capacitores", "Capacitors")}
          </button>
        </div>
      </div>

      {calcMode === "resistor" ? (
        <div className="p-4 flex flex-col gap-4">
          {/* Visual Resistor */}
          <div className="flex items-center justify-center py-4 relative">
            <div className="absolute h-1 w-full bg-gray-500 top-1/2 -mt-0.5 -z-0" />
            <div className="relative z-10 w-44 h-12 bg-[#eee4d6] rounded-xl flex items-center justify-between px-2.5 shadow-inner border border-[#d6cfc5]">
              <div
                className="w-3 h-full rounded-sm"
                style={{ backgroundColor: COLORS[band1].color }}
              />
              <div
                className="w-3 h-full rounded-sm"
                style={{ backgroundColor: COLORS[band2].color }}
              />
              <div
                className="w-3 h-full rounded-sm"
                style={{ backgroundColor: COLORS[band3].color }}
              />
              <div className="w-1" />
              <div
                className="w-3 h-full rounded-sm"
                style={{ backgroundColor: COLORS[band4].color }}
              />
            </div>
          </div>

          <div className="text-center">
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
              {calcResistance()}
            </div>
            <div className="text-xs text-slate-400 font-mono tabular-nums mt-1">
              {tr(language, "Tolerância", "Tolerance")} {getTol()}
            </div>
          </div>

          <div className={`grid gap-3 mt-1 ${inline ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
            <SelectBand
              label={tr(language, "Faixa 1 (1º Dígito)", "Band 1 (1st Digit)")}
              value={band1}
              onChange={setBand1}
              options={COLORS.slice(0, 10)}
              language={language}
            />
            <SelectBand
              label={tr(language, "Faixa 2 (2º Dígito)", "Band 2 (2nd Digit)")}
              value={band2}
              onChange={setBand2}
              options={COLORS.slice(0, 10)}
              language={language}
            />
            <SelectBand
              label={tr(language, "Faixa 3 (Multiplicador)", "Band 3 (Multiplier)")}
              value={band3}
              onChange={setBand3}
              options={COLORS}
              language={language}
            />
            <SelectBand
              label={tr(language, "Faixa 4 (Tolerância)", "Band 4 (Tolerance)")}
              value={band4}
              onChange={setBand4}
              options={COLORS.filter((c) => c.tol !== null)}
              language={language}
            />
          </div>
        </div>
      ) : (
        <div className="p-4 flex flex-col gap-4">
          {/* Visual Ceramic Capacitor */}
          <div className="flex flex-col items-center justify-center py-3">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-amber-300 via-amber-500 to-orange-600 border-2 border-amber-700/60 shadow-lg flex flex-col items-center justify-center text-slate-950 font-mono">
              <span className="text-2xl font-extrabold tracking-widest leading-none">
                {capCode || "---"}
              </span>
              <span className="text-[11px] font-bold mt-1 opacity-85">
                {capVoltage}
              </span>
            </div>
            <div className="flex items-center gap-7 -mt-0.5">
              <div className="w-1 h-7 bg-slate-400 rounded-b" />
              <div className="w-1 h-7 bg-slate-400 rounded-b" />
            </div>
          </div>

          <div className="text-center">
            <div className="text-2xl font-bold font-mono tabular-nums text-indigo-300">
              {capacitorResult ? capacitorResult.displayPrimary : "---"}
            </div>
            <div className="text-xs text-slate-400 font-mono tabular-nums mt-1">
              {tr(language, "Tensão nominal:", "Rated voltage:")}{" "}
              <span className="text-white font-semibold">{capVoltage}</span>
            </div>
          </div>

          {/* Code & Voltage Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-slate-400">
                {tr(language, "Código de 3 dígitos (ex: 104)", "3-digit code (e.g. 104)")}
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={3}
                value={capCode}
                onChange={(e) => setCapCode(e.target.value.replace(/\D/g, "").slice(0, 3))}
                placeholder="104"
                className="bg-[#0f0f13] border border-[#2d2d33] text-sm font-mono text-white rounded-lg px-3 py-2 focus:border-indigo-500 outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs text-slate-400">
                {tr(language, "Tensão máxima", "Rated voltage")}
              </label>
              <select
                value={capVoltage}
                onChange={(e) => setCapVoltage(e.target.value)}
                className="bg-[#0f0f13] border border-[#2d2d33] text-sm font-mono text-white rounded-lg px-3 py-2 focus:border-indigo-500 outline-none"
              >
                {CAPACITOR_VOLTAGES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap gap-1.5">
            {CAPACITOR_PRESETS.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setCapCode(code)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                  capCode === code
                    ? "bg-indigo-600/25 border-indigo-500 text-indigo-200"
                    : "bg-[#0f0f13] border-[#262630] text-slate-400 hover:text-white"
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          {/* Conversion Readout: pF / nF / µF */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="p-2.5 rounded-xl bg-[#0f0f13] border border-[#24242c] text-center min-w-0">
              <div className="text-[11px] text-slate-400">pF</div>
              <div className="text-xs font-mono tabular-nums font-bold text-white mt-0.5 truncate">
                {capacitorResult ? formatCapNum(capacitorResult.pf) : "-"}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#0f0f13] border border-[#24242c] text-center min-w-0">
              <div className="text-[11px] text-slate-400">nF</div>
              <div className="text-xs font-mono tabular-nums font-bold text-white mt-0.5 truncate">
                {capacitorResult ? formatCapNum(capacitorResult.nf) : "-"}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#0f0f13] border border-[#24242c] text-center min-w-0">
              <div className="text-[11px] text-slate-400">µF</div>
              <div className="text-xs font-mono tabular-nums font-bold text-white mt-0.5 truncate">
                {capacitorResult ? formatCapNum(capacitorResult.uf) : "-"}
              </div>
            </div>
          </div>

          {!capacitorResult && (
            <p className="text-xs text-amber-300 text-center">
              {tr(
                language,
                "Introduza exatamente 3 dígitos (ex: 104 = 100 nF = 0.1 µF).",
                "Enter exactly 3 digits (e.g. 104 = 100 nF = 0.1 µF)."
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function SelectBand({ label, value, onChange, options, language }: any) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-slate-400">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="bg-[#0f0f13] border border-[#2d2d33] text-sm text-white rounded-lg px-2.5 py-2 focus:border-emerald-500 outline-none"
      >
        {options.map((opt: any) => {
          const originalIndex = COLORS.findIndex((c) => c.name === opt.name);
          return (
            <option key={opt.name} value={originalIndex}>
              {language === "en" ? opt.nameEn : opt.name}
            </option>
          );
        })}
      </select>
    </div>
  );
}
