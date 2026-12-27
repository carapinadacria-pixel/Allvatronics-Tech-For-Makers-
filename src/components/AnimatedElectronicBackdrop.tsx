import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface BackdropSlideItem {
  src: string;
  captionPt: string;
  captionEn: string;
  imgClassName?: string;
}

export type BackdropVariant = 'hero' | 'quotes' | 'directory' | 'video' | 'social';

interface FloatingComponentSpec {
  id: string;
  kind: 'resistor' | 'ic' | 'capacitor' | 'led' | 'diode' | 'inductor';
  x: string;
  y: string;
  scale: number;
  rotateStart: number;
  dx: number;
  dy: number;
  duration: number;
  delay: number;
  accent: 'emerald' | 'violet' | 'teal';
}

const FLOATING_PARTS: FloatingComponentSpec[] = [
  { id: 'r1', kind: 'resistor', x: '5%', y: '14%', scale: 1.05, rotateStart: -14, dx: 26, dy: -18, duration: 11, delay: 0, accent: 'emerald' },
  { id: 'ic1', kind: 'ic', x: '84%', y: '12%', scale: 1.15, rotateStart: 12, dx: -24, dy: 22, duration: 13, delay: 0.4, accent: 'violet' },
  { id: 'cap1', kind: 'capacitor', x: '13%', y: '74%', scale: 0.95, rotateStart: 18, dx: 22, dy: -26, duration: 12, delay: 0.8, accent: 'teal' },
  { id: 'led1', kind: 'led', x: '88%', y: '70%', scale: 1.05, rotateStart: -18, dx: -28, dy: -16, duration: 10.5, delay: 0.2, accent: 'emerald' },
  { id: 'dio1', kind: 'diode', x: '28%', y: '18%', scale: 0.88, rotateStart: 25, dx: 18, dy: 20, duration: 14, delay: 1.1, accent: 'violet' },
  { id: 'ind1', kind: 'inductor', x: '68%', y: '22%', scale: 0.92, rotateStart: -8, dx: -20, dy: 24, duration: 12.5, delay: 0.6, accent: 'teal' },
  { id: 'ic2', kind: 'ic', x: '48%', y: '8%', scale: 0.9, rotateStart: 6, dx: 16, dy: 14, duration: 15, delay: 0.9, accent: 'emerald' },
  { id: 'r2', kind: 'resistor', x: '64%', y: '80%', scale: 0.98, rotateStart: 20, dx: -22, dy: -20, duration: 11.5, delay: 0.3, accent: 'violet' },
  { id: 'led2', kind: 'led', x: '36%', y: '82%', scale: 0.85, rotateStart: -22, dx: 20, dy: -18, duration: 13.5, delay: 1.3, accent: 'teal' },
  { id: 'cap2', kind: 'capacitor', x: '91%', y: '42%', scale: 0.86, rotateStart: 10, dx: -16, dy: 18, duration: 14.5, delay: 0.5, accent: 'violet' },
  { id: 'dio2', kind: 'diode', x: '4%', y: '46%', scale: 0.9, rotateStart: -28, dx: 20, dy: 16, duration: 12.2, delay: 0.7, accent: 'emerald' },
];

const PANEL_LAYOUTS = [
  { x: '7%', y: '12%', rotate: -6, dx: 18, dy: 14, duration: 11 },
  { x: '68%', y: '14%', rotate: 5, dx: -22, dy: 16, duration: 12.5 },
  { x: '64%', y: '56%', rotate: -4, dx: -18, dy: -18, duration: 13 },
];

const ACCENT_HEX: Record<FloatingComponentSpec['accent'], string> = {
  emerald: '#10b981',
  teal: '#2dd4bf',
  violet: '#6366f1',
};

function ElectronicSvgGlyph({
  kind,
  accent,
}: {
  kind: FloatingComponentSpec['kind'];
  accent: FloatingComponentSpec['accent'];
}) {
  const stroke = ACCENT_HEX[accent];

  if (kind === 'resistor') {
    return (
      <svg viewBox="0 0 120 44" className="w-24 h-10" fill="none">
        <line x1="4" y1="22" x2="26" y2="22" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
        <line x1="94" y1="22" x2="116" y2="22" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
        <rect x="26" y="10" width="68" height="24" rx="8" fill="#171720" stroke={stroke} strokeWidth="2" />
        <rect x="38" y="11" width="6" height="22" fill="#10b981" opacity="0.85" />
        <rect x="52" y="11" width="6" height="22" fill="#6366f1" opacity="0.85" />
        <rect x="66" y="11" width="6" height="22" fill="#2dd4bf" opacity="0.85" />
        <rect x="80" y="11" width="5" height="22" fill="#f59e0b" opacity="0.8" />
      </svg>
    );
  }

  if (kind === 'ic') {
    return (
      <svg viewBox="0 0 96 96" className="w-20 h-20" fill="none">
        {[24, 38, 52, 66].map((p) => (
          <React.Fragment key={p}>
            <line x1="6" y1={p} x2="20" y2={p} stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
            <line x1="76" y1={p} x2="90" y2={p} stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
            <line x1={p} y1="6" x2={p} y2="20" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
            <line x1={p} y1="76" x2={p} y2="90" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
          </React.Fragment>
        ))}
        <rect x="20" y="20" width="56" height="56" rx="8" fill="#15151e" stroke={stroke} strokeWidth="2.2" />
        <circle cx="31" cy="31" r="3" fill={stroke} opacity="0.8" />
        <rect x="34" y="34" width="28" height="28" rx="4" stroke={stroke} strokeWidth="1.4" strokeOpacity="0.45" />
      </svg>
    );
  }

  if (kind === 'capacitor') {
    return (
      <svg viewBox="0 0 72 96" className="w-16 h-20" fill="none">
        <line x1="27" y1="62" x2="27" y2="90" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" />
        <line x1="45" y1="62" x2="45" y2="86" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" />
        <rect x="16" y="14" width="40" height="48" rx="10" fill="#15151e" stroke={stroke} strokeWidth="2.2" />
        <ellipse cx="36" cy="18" rx="16" ry="4" stroke={stroke} strokeWidth="1.4" strokeOpacity="0.55" />
        <rect x="44" y="20" width="6" height="36" rx="2" fill={stroke} opacity="0.35" />
      </svg>
    );
  }

  if (kind === 'led') {
    return (
      <svg viewBox="0 0 76 96" className="w-16 h-20" fill="none">
        <line x1="30" y1="58" x2="30" y2="90" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
        <line x1="46" y1="58" x2="46" y2="84" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
        <path
          d="M22 48 V31 C22 21 30 14 38 14 C46 14 54 21 54 31 V48 Z"
          fill="#141b1e"
          stroke={stroke}
          strokeWidth="2.2"
        />
        <rect x="19" y="48" width="38" height="9" rx="3" fill="#171720" stroke={stroke} strokeWidth="2" />
        <circle cx="38" cy="31" r="6" fill={stroke} opacity="0.35" />
      </svg>
    );
  }

  if (kind === 'diode') {
    return (
      <svg viewBox="0 0 110 46" className="w-24 h-10" fill="none">
        <line x1="6" y1="23" x2="30" y2="23" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
        <line x1="80" y1="23" x2="104" y2="23" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
        <rect x="30" y="11" width="50" height="24" rx="5" fill="#14141c" stroke={stroke} strokeWidth="2.2" />
        <rect x="65" y="12" width="7" height="22" fill={stroke} opacity="0.7" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 110 52" className="w-24 h-11" fill="none">
      <line x1="6" y1="28" x2="22" y2="28" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M22 28 C22 14, 34 14, 34 28 C34 14, 46 14, 46 28 C46 14, 58 14, 58 28 C58 14, 70 14, 70 28 C70 14, 82 14, 82 28"
        stroke={stroke}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <line x1="82" y1="28" x2="104" y2="28" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function AnimatedElectronicBackdrop({
  variant = 'hero',
  sequentialSlides = [],
  activeSlideIndex = 0,
}: {
  variant?: BackdropVariant;
  sequentialSlides?: BackdropSlideItem[];
  activeSlideIndex?: number;
}) {
  const prefersReducedMotion = useReducedMotion();

  if (variant === 'quotes') {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0"
      >
        <motion.div
          animate={
            prefersReducedMotion
              ? undefined
              : { scale: [1, 1.08, 1], opacity: [0.16, 0.28, 0.16] }
          }
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -left-24 top-1/2 -translate-y-1/2 w-[360px] h-[360px] rounded-full blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.5) 0%, transparent 70%)' }}
        />
        <motion.div
          animate={
            prefersReducedMotion
              ? undefined
              : { scale: [1.06, 0.96, 1.06], opacity: [0.16, 0.26, 0.16] }
          }
          transition={{ duration: 10.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -right-24 top-1/2 -translate-y-1/2 w-[360px] h-[360px] rounded-full blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.5) 0%, transparent 70%)' }}
        />
        <svg className="absolute inset-0 w-full h-full opacity-[0.14]" viewBox="0 0 800 240" preserveAspectRatio="none">
          <motion.path
            d="M0 150 Q 200 70 400 140 T 800 110"
            fill="none"
            stroke="#10b981"
            strokeWidth="1.5"
            animate={prefersReducedMotion ? undefined : { pathOffset: [0, 1] }}
            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
            strokeDasharray="10 10"
          />
          <motion.path
            d="M0 90 Q 220 180 440 95 T 800 160"
            fill="none"
            stroke="#6366f1"
            strokeWidth="1.3"
            animate={prefersReducedMotion ? undefined : { pathOffset: [1, 0] }}
            transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
            strokeDasharray="8 12"
          />
        </svg>
      </div>
    );
  }

  if (variant === 'directory') {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0 rounded-2xl"
      >
        <svg className="absolute inset-0 w-full h-full opacity-[0.1]">
          <defs>
            <pattern id="allva-dir-grid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#313344" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#allva-dir-grid)" />
        </svg>
        <motion.div
          animate={prefersReducedMotion ? undefined : { x: ['-15%', '85%', '-15%'] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-0 w-72 h-72 rounded-full opacity-15 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.55) 0%, transparent 70%)' }}
        />
      </div>
    );
  }

  if (variant === 'video') {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0"
      >
        <div
          className="absolute -top-24 -right-20 w-[420px] h-[420px] rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.55) 0%, transparent 70%)' }}
        />
        <div
          className="absolute -bottom-24 -left-16 w-[380px] h-[380px] rounded-full opacity-15 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(45,212,191,0.55) 0%, transparent 70%)' }}
        />
        <svg className="absolute inset-0 w-full h-full opacity-[0.13]" viewBox="0 0 1000 500" preserveAspectRatio="none">
          <g stroke="#4f46e5" strokeWidth="0.9" fill="none">
            <line x1="0" y1="420" x2="1000" y2="220" />
            <line x1="0" y1="300" x2="1000" y2="460" />
            <circle cx="840" cy="120" r="68" stroke="#10b981" strokeDasharray="6 6" />
            <circle cx="840" cy="120" r="110" stroke="#6366f1" strokeOpacity="0.45" />
          </g>
        </svg>
        <motion.div
          animate={prefersReducedMotion ? undefined : { rotate: [0, 360] }}
          transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
          className="hidden md:block absolute top-10 right-12 w-24 h-24 rounded-xl border border-emerald-400/20"
        />
      </div>
    );
  }

  if (variant === 'social') {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0"
      >
        <motion.div
          animate={prefersReducedMotion ? undefined : { opacity: [0.14, 0.26, 0.14] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-x-1/4 -bottom-16 h-48 rounded-full blur-3xl"
          style={{ background: 'linear-gradient(90deg, rgba(16,185,129,0.5), rgba(99,102,241,0.5))' }}
        />
      </div>
    );
  }

  // Default: 'hero' -> Moving electronic components + translucent moving sequential panels inside the circuit
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0"
    >
      {/* Dual-tone radial atmosphere matching emerald & blue-violet */}
      <div
        className="absolute -top-24 left-1/4 w-[460px] h-[460px] rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.55) 0%, transparent 70%)' }}
      />
      <div
        className="absolute -bottom-24 right-1/4 w-[480px] h-[480px] rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.55) 0%, transparent 70%)' }}
      />

      {/* PCB Grid Trace Pattern */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.15]" preserveAspectRatio="none">
        <defs>
          <pattern id="allva-pcb-grid" width="72" height="72" patternUnits="userSpaceOnUse">
            <path d="M 72 0 L 0 0 0 72" fill="none" stroke="#2d2d38" strokeWidth="1" />
            <circle cx="0" cy="0" r="2" fill="#10b981" fillOpacity="0.45" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#allva-pcb-grid)" />
      </svg>

      {/* Moving Translucent Image Panels Synchronized Inside the Circuit Backdrop */}
      {sequentialSlides.length > 0 &&
        PANEL_LAYOUTS.map((slot, idx) => {
          const slide = sequentialSlides[(activeSlideIndex + idx) % sequentialSlides.length];
          const isLead = idx === 0;
          return (
            <motion.div
              key={`bg-panel-${idx}`}
              initial={{ opacity: isLead ? 0.24 : 0.14, rotate: slot.rotate }}
              animate={
                prefersReducedMotion
                  ? { opacity: isLead ? 0.22 : 0.14, rotate: slot.rotate }
                  : {
                      opacity: isLead ? [0.2, 0.34, 0.2] : [0.12, 0.22, 0.12],
                      x: [0, slot.dx, -slot.dx * 0.5, 0],
                      y: [0, slot.dy, -slot.dy * 0.5, 0],
                      rotate: [slot.rotate, slot.rotate + 3, slot.rotate - 2, slot.rotate],
                    }
              }
              transition={{ duration: slot.duration, repeat: Infinity, ease: 'easeInOut' }}
              style={{ left: slot.x, top: slot.y }}
              className={`absolute rounded-2xl overflow-hidden border backdrop-blur-sm will-change-transform ${
                isLead
                  ? 'w-44 h-44 sm:w-56 sm:h-56 border-emerald-400/35 shadow-xl shadow-emerald-500/15'
                  : 'hidden sm:block w-36 h-36 sm:w-44 sm:h-44 border-indigo-400/25'
              }`}
            >
              <img
                src={slide.src}
                alt=""
                className={`w-full h-full object-cover opacity-80 transition-opacity duration-700 ${slide.imgClassName || ''}`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0d1017]/85 via-[#0d1017]/30 to-transparent" />
            </motion.div>
          );
        })}

      {/* Moving Electronic Components Synchronized on Top of Pattern */}
      {FLOATING_PARTS.map((item) => (
        <motion.div
          key={item.id}
          initial={{
            opacity: 0.3,
            x: 0,
            y: 0,
            rotate: item.rotateStart,
            scale: item.scale,
          }}
          animate={
            prefersReducedMotion
              ? { opacity: 0.3, rotate: item.rotateStart, scale: item.scale }
              : {
                  opacity: [0.25, 0.52, 0.25],
                  x: [0, item.dx, -item.dx * 0.6, 0],
                  y: [0, item.dy, -item.dy * 0.5, 0],
                  rotate: [item.rotateStart, item.rotateStart + 9, item.rotateStart - 7, item.rotateStart],
                }
          }
          transition={{
            duration: item.duration,
            delay: item.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          style={{ left: item.x, top: item.y }}
          className="absolute will-change-transform"
        >
          <ElectronicSvgGlyph kind={item.kind} accent={item.accent} />
        </motion.div>
      ))}
    </div>
  );
}
