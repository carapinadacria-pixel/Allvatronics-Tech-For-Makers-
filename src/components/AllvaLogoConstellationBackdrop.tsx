import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";

/**
 * Cinematic blurred canvas backdrop where glowing nodes drift freely
 * and periodically converge to connect into the official AllvaTronics
 * 4-node 'A' emblem constellation.
 *
 * - mode="fixed": covers full viewport (used on Login screen)
 * - mode="absolute": stays contained inside a section/tab (used on About tab)
 */
export function AllvaLogoConstellationBackdrop({
  mode = "fixed",
  blurClassName = "blur-[2px]",
  overlayClassName = "bg-[#0b0c12]/48 backdrop-blur-[6px]",
}: {
  mode?: "fixed" | "absolute";
  blurClassName?: string;
  overlayClassName?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = mode === "fixed" ? window.innerWidth : container?.clientWidth || window.innerWidth;
    let height = mode === "fixed" ? window.innerHeight : container?.clientHeight || window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = mode === "fixed" ? window.innerWidth : Math.max(container?.clientWidth || window.innerWidth, 320);
      height = mode === "fixed" ? window.innerHeight : Math.max(container?.clientHeight || window.innerHeight, 320);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    let ro: ResizeObserver | null = null;
    if (mode === "absolute" && container && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(resize);
      ro.observe(container);
    }

    // Normalized AllvaTronics 4-node emblem coordinates (mirrors the official mark)
    // 0: Top-center apex, 1: Middle-left node, 2: Bottom-right anchor, 3: Bottom-left circle
    const logoTargets = [
      { nx: -0.02, ny: -0.32, r: 22 },
      { nx: -0.14, ny: -0.06, r: 15 },
      { nx: 0.2, ny: 0.22, r: 22 },
      { nx: -0.24, ny: 0.22, r: 22 },
    ];
    // Official emblem connecting bars: top -> bottom-right, middle-left -> bottom-right
    const logoEdges: Array<[number, number]> = [
      [0, 2],
      [1, 2],
    ];

    const brandPalette = ["#10b981", "#2dd4bf", "#0ea5e9", "#6366f1"];

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      color: string;
      anchorIdx: number | null;
      driftX: number;
      driftY: number;
      phase: number;
    }

    const particles: Particle[] = [];
    const totalParticles = mode === "fixed" ? 54 : 46;
    for (let i = 0; i < totalParticles; i++) {
      const anchorIdx = i < logoTargets.length ? i : null;
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.45,
        r: anchorIdx !== null ? logoTargets[anchorIdx].r : 2.2 + Math.random() * 3.8,
        color: brandPalette[i % brandPalette.length],
        anchorIdx,
        driftX: (Math.random() - 0.5) * width * 0.72,
        driftY: (Math.random() - 0.5) * height * 0.65,
        phase: Math.random() * Math.PI * 2,
      });
    }

    const drawFrame = (now: number) => {
      const t = now * 0.001;
      ctx.clearRect(0, 0, width, height);

      // Soft ambient gradient orbs behind the frosted surface
      const g1 = ctx.createRadialGradient(
        width * (0.24 + Math.sin(t * 0.23) * 0.06),
        height * (0.3 + Math.cos(t * 0.19) * 0.06),
        20,
        width * 0.24,
        height * 0.3,
        Math.max(width, height) * 0.42
      );
      g1.addColorStop(0, "rgba(16, 185, 129, 0.26)");
      g1.addColorStop(1, "rgba(16, 185, 129, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const g2 = ctx.createRadialGradient(
        width * (0.76 + Math.cos(t * 0.21) * 0.05),
        height * (0.68 + Math.sin(t * 0.17) * 0.06),
        20,
        width * 0.76,
        height * 0.68,
        Math.max(width, height) * 0.44
      );
      g2.addColorStop(0, "rgba(99, 102, 241, 0.24)");
      g2.addColorStop(1, "rgba(99, 102, 241, 0)");
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // Cycle: drift -> connect into AllvaTronics emblem -> hold -> disperse
      const cycle = prefersReducedMotion ? 0.5 : (t % 9) / 9;
      let assemble = 0;
      if (cycle < 0.22) assemble = 0;
      else if (cycle < 0.44) assemble = (cycle - 0.22) / 0.22;
      else if (cycle < 0.76) assemble = 1;
      else assemble = 1 - (cycle - 0.76) / 0.24;
      const e = assemble * assemble * (3 - 2 * assemble);

      const scale = Math.min(width, height) * (mode === "fixed" ? 0.68 : 0.62);
      const cx = width * 0.5;
      const cy = height * 0.5;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.anchorIdx !== null) {
          const tgt = logoTargets[p.anchorIdx];
          const tx = cx + tgt.nx * scale;
          const ty = cy + tgt.ny * scale;
          const fx = cx + p.driftX + Math.sin(t * 0.55 + p.phase) * 35;
          const fy = cy + p.driftY + Math.cos(t * 0.48 + p.phase) * 35;
          p.x = fx + (tx - fx) * e;
          p.y = fy + (ty - fy) * e;
        } else if (!prefersReducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -30) p.x = width + 30;
          if (p.x > width + 30) p.x = -30;
          if (p.y < -30) p.y = height + 30;
          if (p.y > height + 30) p.y = -30;
        }
      }

      // Draw subtle mesh connections between ambient nodes
      const maxDist = 155;
      ctx.lineWidth = 1;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.28;
            ctx.strokeStyle = `rgba(45, 212, 191, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Connect anchor nodes into the iconic AllvaTronics emblem silhouette
      if (e > 0.08) {
        const edgeAlpha = 0.22 + e * 0.62;
        const grad = ctx.createLinearGradient(
          cx - scale * 0.25,
          cy - scale * 0.35,
          cx + scale * 0.25,
          cy + scale * 0.25
        );
        grad.addColorStop(0, `rgba(16, 185, 129, ${edgeAlpha.toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(45, 212, 191, ${edgeAlpha.toFixed(3)})`);
        grad.addColorStop(1, `rgba(99, 102, 241, ${edgeAlpha.toFixed(3)})`);

        ctx.save();
        ctx.strokeStyle = grad;
        ctx.lineCap = "round";
        ctx.lineWidth = 10 + e * 14;
        for (const [iA, iB] of logoEdges) {
          const pA = particles[iA];
          const pB = particles[iB];
          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
          ctx.stroke();
        }
        ctx.restore();

        if (!prefersReducedMotion && e > 0.7) {
          const pulseT = (t * 0.75) % 1;
          for (const [iA, iB] of logoEdges) {
            const pA = particles[iA];
            const pB = particles[iB];
            const px = pA.x + (pB.x - pA.x) * pulseT;
            const py = pA.y + (pB.y - pA.y) * pulseT;
            ctx.beginPath();
            ctx.fillStyle = "rgba(255,255,255,0.72)";
            ctx.arc(px, py, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      for (const p of particles) {
        const isAnchor = p.anchorIdx !== null;
        const radius = isAnchor ? 6 + (p.r - 6) * e * (scale / 360) : p.r;
        ctx.beginPath();
        ctx.fillStyle = isAnchor
          ? `rgba(45, 212, 191, ${(0.38 + e * 0.45).toFixed(3)})`
          : p.color;
        ctx.globalAlpha = isAnchor ? 1 : 0.45;
        ctx.arc(p.x, p.y, Math.max(2, radius), 0, Math.PI * 2);
        ctx.fill();

        if (isAnchor && e > 0.35) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(255, 255, 255, ${(e * 0.25).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.arc(p.x, p.y, Math.max(2, radius) + 6, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      if (ro) ro.disconnect();
    };
  }, [prefersReducedMotion, mode]);

  const posClass = mode === "fixed" ? "fixed inset-0" : "absolute inset-0 rounded-2xl";

  return (
    <div ref={containerRef} className={`${posClass} w-full h-full overflow-hidden pointer-events-none z-0`}>
      <canvas
        ref={canvasRef}
        className={`w-full h-full block scale-105 opacity-90 ${blurClassName}`}
      />
      <div className={`${posClass} ${overlayClassName}`} />
    </div>
  );
}
