import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Mail, Lock, User, AlertCircle, Languages } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  auth,
  isRemixed,
  signInWithGoogle,
  ensureUserProfile,
} from "../firebase";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
} from "firebase/auth";
import { useEditor, AppLanguage } from "../store";

const BRAND_FONTS: Array<{ family: string; tracking: string; italic?: boolean }> = [
  { family: '"Outfit", sans-serif', tracking: "-0.02em" },
  { family: '"Playfair Display", Georgia, serif', tracking: "0.01em", italic: true },
  { family: '"Syne", sans-serif', tracking: "-0.01em" },
  { family: '"JetBrains Mono", monospace', tracking: "-0.03em" },
  { family: '"Space Grotesk", sans-serif', tracking: "0.02em" },
];

const WELCOME_TRANSLATIONS: Record<
  AppLanguage,
  {
    languageLabel: string;
    tagline: string;
    googleButton: string;
    orDivider: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    loading: string;
    signIn: string;
    createAccount: string;
    guestButton: string;
    noAccount: string;
    hasAccount: string;
    signUpLink: string;
    signInLink: string;
    defaultUser: string;
    languageAria: string;
    errors: {
      emailDisabled: string;
      invalidCredential: string;
      emailInUse: string;
      weakPassword: string;
      genericAuth: string;
      popupClosed: string;
      popupBlocked: string;
      unauthorizedDomain: string;
      networkFailed: string;
      genericGoogle: string;
      genericGuest: string;
    };
  }
> = {
  pt: {
    languageLabel: "Idioma",
    tagline: "Tech For Makers",
    googleButton: "Continuar com o Google",
    orDivider: "ou entrar com e-mail",
    fullNameLabel: "Nome Completo",
    fullNamePlaceholder: "Seu nome",
    emailLabel: "Endereço de E-mail",
    emailPlaceholder: "nome@exemplo.com",
    passwordLabel: "Senha",
    passwordPlaceholder: "••••••••",
    loading: "Aguarde...",
    signIn: "Entrar",
    createAccount: "Criar Conta",
    guestButton: "Continuar como Convidado (Sem Login)",
    noAccount: "Não possui uma conta? ",
    hasAccount: "Já possui uma conta? ",
    signUpLink: "Cadastrar-se",
    signInLink: "Fazer Login",
    defaultUser: "Utilizador",
    languageAria: "Selecionar idioma",
    errors: {
      emailDisabled:
        "O login com Email/Senha não está ativado neste projeto. Utilize Google ou Convidado.",
      invalidCredential: "Email ou senha inválidos.",
      emailInUse: "Este email já está em uso.",
      weakPassword: "A senha deve ter pelo menos 6 caracteres.",
      genericAuth: "Ocorreu um erro ao autenticar.",
      popupClosed: "A janela de login Google foi fechada antes de concluir.",
      popupBlocked:
        "O navegador bloqueou o popup do Google. Permita popups para iniciar sessão.",
      unauthorizedDomain:
        "Domínio atual ainda não autorizado no Firebase Authentication.",
      networkFailed: "Sem ligação à internet para autenticar.",
      genericGoogle:
        "Não foi possível iniciar sessão com Google. Tente novamente.",
      genericGuest: "Erro ao entrar como convidado.",
    },
  },
  en: {
    languageLabel: "Language",
    tagline: "Tech For Makers",
    googleButton: "Continue with Google",
    orDivider: "or sign in with email",
    fullNameLabel: "Full Name",
    fullNamePlaceholder: "Your full name",
    emailLabel: "Email Address",
    emailPlaceholder: "name@example.com",
    passwordLabel: "Password",
    passwordPlaceholder: "••••••••",
    loading: "Please wait...",
    signIn: "Sign In",
    createAccount: "Create Account",
    guestButton: "Continue as Guest (No Login)",
    noAccount: "Don't have an account? ",
    hasAccount: "Already have an account? ",
    signUpLink: "Sign Up",
    signInLink: "Sign In",
    defaultUser: "User",
    languageAria: "Select language",
    errors: {
      emailDisabled:
        "Email/Password sign-in is not enabled on this project. Please use Google or Guest.",
      invalidCredential: "Invalid email or password.",
      emailInUse: "This email address is already registered.",
      weakPassword: "Password must be at least 6 characters long.",
      genericAuth: "An authentication error occurred.",
      popupClosed: "The Google sign-in window was closed before completing.",
      popupBlocked:
        "Your browser blocked the Google popup. Please allow popups to sign in.",
      unauthorizedDomain:
        "Current domain is not yet authorized in Firebase Authentication.",
      networkFailed: "No internet connection available to authenticate.",
      genericGoogle: "Unable to sign in with Google. Please try again.",
      genericGuest: "Failed to continue as guest.",
    },
  },
};

/**
 * Cinematic blurred canvas backdrop where glowing nodes drift freely
 * and periodically converge to connect into the official AllvaTronics
 * 4-node 'A' emblem constellation.
 */
function AllvaLogoConstellationBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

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
    const totalParticles = 54;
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

    // Secondary logo silhouette clusters around the screen so nodes visibly form the emblem beside the card too
    const drawFrame = (now: number) => {
      const t = now * 0.001;
      ctx.clearRect(0, 0, width, height);

      // Soft ambient gradient orbs behind the frosted login glass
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
      // Smoothstep easing
      const e = assemble * assemble * (3 - 2 * assemble);

      const scale = Math.min(width, height) * 0.68;
      const cx = width * 0.5;
      const cy = height * 0.5;

      // Update free-floating ambient network nodes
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
        } else {
          if (!prefersReducedMotion) {
            p.x += p.vx;
            p.y += p.vy;
            if (p.x < -30) p.x = width + 30;
            if (p.x > width + 30) p.x = -30;
            if (p.y < -30) p.y = height + 30;
            if (p.y > height + 30) p.y = -30;
          }
        }
      }

      // Draw subtle mesh connections between ambient nodes
      const maxDist = 155;
      ctx.lineWidth = 1;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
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

      // When assembled, connect secondary nodes into the iconic AllvaTronics emblem silhouette
      if (e > 0.08) {
        const edgeAlpha = 0.22 + e * 0.62;
        const grad = ctx.createLinearGradient(cx - scale * 0.25, cy - scale * 0.35, cx + scale * 0.25, cy + scale * 0.25);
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

        // Subtle pulse traveling along connecting bars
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

      // Draw all nodes (anchor logo nodes larger & glowing softly)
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
    };
  }, [prefersReducedMotion]);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <canvas
        ref={canvasRef}
        className="w-full h-full blur-[2px] scale-105 opacity-90"
      />
      <div className="absolute inset-0 bg-[#0b0c12]/48 backdrop-blur-[6px]" />
    </div>
  );
}

export function WelcomeScreen({ onComplete }: { onComplete: () => void }) {
  const { language, setLanguage } = useEditor();
  const t = WELCOME_TRANSLATIONS[language];
  const prefersReducedMotion = useReducedMotion();

  const [isLogin, setIsLogin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fontIdx, setFontIdx] = useState(0);

  // Cycle font-family sequentially for the AllvaTronics login heading
  useEffect(() => {
    if (prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setFontIdx((prev) => (prev + 1) % BRAND_FONTS.length);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);

  const activeFont = BRAND_FONTS[fontIdx];

  const handleLanguageChange = (nextLang: AppLanguage) => {
    setLanguage(nextLang);
    setError(null);
  };

  const mapAuthError = (err: any): string => {
    const code = err?.code || "";
    if (code === "auth/operation-not-allowed") return t.errors.emailDisabled;
    if (code === "auth/unauthorized-domain") return t.errors.unauthorizedDomain;
    if (code === "auth/network-request-failed") return t.errors.networkFailed;
    if (code === "auth/invalid-credential" || code === "auth/wrong-password") {
      return t.errors.invalidCredential;
    }
    if (code === "auth/email-already-in-use") return t.errors.emailInUse;
    if (code === "auth/weak-password") return t.errors.weakPassword;
    return err?.message || t.errors.genericAuth;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRemixed || auth.isDummy) {
      onComplete();
      return;
    }
    setError(null);
    setLoading(true);

    try {
      if (isLogin) {
        const userCred = await signInWithEmailAndPassword(auth, email, password);
        await ensureUserProfile(userCred.user, userCred.user.displayName || t.defaultUser);
        onComplete();
      } else {
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        await ensureUserProfile(userCred.user, name);
        onComplete();
      }
    } catch (err: any) {
      console.warn("Login failed", err);
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (isRemixed || auth.isDummy) {
      onComplete();
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      onComplete();
    } catch (err: any) {
      console.warn("Google login failed", err);
      if (err.code === "auth/popup-closed-by-user") {
        setError(t.errors.popupClosed);
      } else if (err.code === "auth/popup-blocked") {
        setError(t.errors.popupBlocked);
      } else if (err.code === "auth/unauthorized-domain") {
        setError(t.errors.unauthorizedDomain);
      } else if (err.code === "auth/network-request-failed") {
        setError(t.errors.networkFailed);
      } else {
        setError(err.message || t.errors.genericGoogle);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b0c12] flex flex-col items-center p-4 overflow-y-auto">
      {/* Cinematic Blurred Node-to-Logo Constellation Backdrop */}
      <AllvaLogoConstellationBackdrop />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="bg-[#14141c]/82 backdrop-blur-xl border border-white/10 rounded-2xl w-full max-w-[380px] p-6 relative z-10 shadow-2xl my-auto"
      >
        <div className="flex flex-col items-center mb-5">
          {/* Official Green Logo without glowing green border */}
          <motion.div
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 22, delay: 0.12 }}
            className="w-16 h-16 rounded-2xl overflow-hidden mb-3 bg-[#0a2f35]"
          >
            <img
              src="/assets/aistudio/IMG_8017_c360fe63.jpeg"
              alt="AllvaTronics"
              className="w-full h-full object-cover"
            />
          </motion.div>

          {/* Animated White Letter-by-Letter & Font-Family Cycling Brand Title */}
          <div className="min-h-[44px] flex items-center justify-center mb-1">
            <AnimatePresence mode="wait">
              <motion.h1
                key={`font-${fontIdx}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.28 }}
                style={{
                  fontFamily: activeFont.family,
                  letterSpacing: activeFont.tracking,
                  fontStyle: activeFont.italic ? "italic" : "normal",
                }}
                className="text-3xl font-extrabold text-white select-none leading-none flex items-center"
                aria-label="AllvaTronics"
              >
                {"AllvaTronics".split("").map((char, idx) => (
                  <motion.span
                    key={`${fontIdx}-${idx}`}
                    initial={{ opacity: 0, y: 12, filter: "blur(3px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{
                      delay: idx * 0.045,
                      duration: 0.36,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="inline-block text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.28)]"
                  >
                    {char}
                  </motion.span>
                ))}
              </motion.h1>
            </AnimatePresence>
          </div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-slate-300 text-xs font-medium tracking-wide text-center"
          >
            {t.tagline}
          </motion.p>

          {/* Language Switcher Bar positioned right below title & subtitle */}
          <div className="w-full flex items-center justify-between gap-2 pt-3.5 mt-3.5 border-t border-white/10">
            <div className="flex items-center gap-1.5 text-xs font-medium text-gray-300">
              <Languages className="w-4 h-4 text-teal-400 shrink-0" />
              <span>{t.languageLabel}</span>
            </div>
            <div
              role="group"
              aria-label={t.languageAria}
              className="inline-flex items-center bg-[#0c0d12]/80 border border-[#2d2d36] rounded-lg p-0.5 gap-1"
            >
              <button
                type="button"
                onClick={() => handleLanguageChange("pt")}
                aria-pressed={language === "pt"}
                className={`px-2.5 py-1.5 min-h-[34px] text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  language === "pt"
                    ? "bg-teal-600 text-white shadow-sm"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                PT Português
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange("en")}
                aria-pressed={language === "en"}
                className={`px-2.5 py-1.5 min-h-[34px] text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  language === "en"
                    ? "bg-teal-600 text-white shadow-sm"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                EN English
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/50 rounded-lg flex items-start text-red-400 text-xs">
            <AlertCircle className="w-4 h-4 mr-2 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          <button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full bg-white text-gray-900 hover:bg-gray-100 font-medium py-2.5 rounded-lg transition-all flex items-center justify-center mb-3.5 shadow-sm disabled:opacity-50 text-sm hover:scale-[1.01] cursor-pointer"
          >
            <svg className="w-4 h-4 mr-2 shrink-0" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            {t.googleButton}
          </button>

          <div className="flex items-center mb-3.5">
            <div className="flex-1 border-t border-white/10"></div>
            <span className="px-2.5 text-xs text-slate-400">{t.orDivider}</span>
            <div className="flex-1 border-t border-white/10"></div>
          </div>
        </motion.div>

        <motion.form
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          onSubmit={handleSubmit}
          className="space-y-3"
        >
          {!isLogin && (
            <div>
              <label className="block text-[11px] font-medium text-gray-300 mb-1">
                {t.fullNameLabel}
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.fullNamePlaceholder}
                  className="w-full bg-[#0b0c12]/85 border border-[#2d2d36] rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder:text-gray-600 focus:border-teal-500 outline-none transition"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-gray-300 mb-1">
              {t.emailLabel}
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.emailPlaceholder}
                required
                className="w-full bg-[#0b0c12]/85 border border-[#2d2d36] rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder:text-gray-600 focus:border-teal-500 outline-none transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-300 mb-1">
              {t.passwordLabel}
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.passwordPlaceholder}
                required
                className="w-full bg-[#0b0c12]/85 border border-[#2d2d36] rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder:text-gray-600 focus:border-teal-500 outline-none transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold py-2.5 rounded-lg transition-all flex items-center justify-center mt-4 shadow-lg shadow-teal-500/20 disabled:opacity-50 text-sm cursor-pointer"
          >
            {loading ? t.loading : isLogin ? t.signIn : t.createAccount}{" "}
            {!loading && <ArrowRight className="w-4 h-4 ml-2" />}
          </button>
        </motion.form>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.45 }}
          className="mt-4 text-center"
        >
          <button
            type="button"
            onClick={async () => {
              try {
                if (isRemixed || auth.isDummy) {
                  onComplete();
                  return;
                }
                setLoading(true);
                await signInAnonymously(auth);
                onComplete();
              } catch (err: any) {
                console.warn("Guest login fallback: ", err);
                if (
                  err.code === "auth/operation-not-allowed" ||
                  err.code === "auth/admin-restricted-operation"
                ) {
                  onComplete();
                } else {
                  setError(err.message || t.errors.genericGuest);
                }
                setLoading(false);
              }
            }}
            disabled={loading}
            className="text-slate-300 hover:text-white transition font-medium text-xs mb-3 cursor-pointer"
          >
            {t.guestButton}
          </button>
        </motion.div>

        <div className="text-center pt-3.5 border-t border-white/10">
          <p className="text-xs text-slate-400">
            {isLogin ? t.noAccount : t.hasAccount}
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setError(null);
              }}
              className="text-teal-400 hover:text-teal-300 transition font-semibold cursor-pointer"
            >
              {isLogin ? t.signUpLink : t.signInLink}
            </button>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
