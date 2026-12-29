import React, { useEffect, useState } from "react";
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
  sendPasswordResetEmail,
  updateProfile,
  signInAnonymously,
  signOut,
  type User as FirebaseUser,
} from "firebase/auth";
import { ArrowRight, Mail, Lock, User, AlertCircle, CheckCircle2, Languages, ShieldCheck } from "lucide-react";
import { useEditor, AppLanguage } from "../store";
import { AllvaLogoConstellationBackdrop } from "./AllvaLogoConstellationBackdrop";
import {
  saveStoreProfileToFirestore,
  heartbeatPresenceInFirestore,
  loadUserSecurityFromFirestore,
  saveUserSecurityToFirestore,
  type UserSecurity2FA,
} from "../lib/firestoreStore";
import { verifyTotpCode, sha256Hex } from "../lib/totp";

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
    forgotPassword: string;
    resetSent: string;
    resetEmailRequired: string;
    errors: {
      emailDisabled: string;
      invalidCredential: string;
      invalidEmail: string;
      emailInUse: string;
      weakPassword: string;
      tooManyRequests: string;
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
    forgotPassword: "Esqueci a palavra-passe",
    resetSent:
      "Enviámos um link de recuperação para o seu e-mail. Verifique a caixa de entrada e o spam.",
    resetEmailRequired: "Introduza o seu endereço de e-mail primeiro para recuperar a senha.",
    errors: {
      emailDisabled:
        "O login com Email/Senha ainda não está ativado no Firebase (allvatronics-tech). Ative-o em Authentication → Sign-in method.",
      invalidCredential: "Email ou senha inválidos.",
      invalidEmail: "Formato de endereço de e-mail inválido.",
      emailInUse: "Este email já está em uso.",
      weakPassword: "A senha deve ter pelo menos 6 caracteres.",
      tooManyRequests: "Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.",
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
    forgotPassword: "Forgot password?",
    resetSent:
      "We sent a password reset link to your email. Check your inbox and spam folder.",
    resetEmailRequired: "Enter your email address first to reset your password.",
    errors: {
      emailDisabled:
        "Email/Password sign-in is not yet enabled on Firebase (allvatronics-tech). Enable it under Authentication → Sign-in method.",
      invalidCredential: "Invalid email or password.",
      invalidEmail: "Invalid email address format.",
      emailInUse: "This email address is already registered.",
      weakPassword: "Password must be at least 6 characters long.",
      tooManyRequests: "Too many attempts. Please wait a few minutes and try again.",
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


export function WelcomeScreen({ onComplete }: { onComplete: () => void }) {
  const { language, setLanguage } = useEditor();
  const t = WELCOME_TRANSLATIONS[language];
  const prefersReducedMotion = useReducedMotion();

  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fontIdx, setFontIdx] = useState(0);
  const [pending2FaUser, setPending2FaUser] = useState<{
    user: FirebaseUser;
    security: UserSecurity2FA;
  } | null>(null);
  const [twoFaInput, setTwoFaInput] = useState("");
  const [verifying2Fa, setVerifying2Fa] = useState(false);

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
    setResetMessage(null);
  };

  const mapAuthError = (err: any): string => {
    const code = err?.code || "";
    if (code === "auth/operation-not-allowed") return t.errors.emailDisabled;
    if (code === "auth/unauthorized-domain") return t.errors.unauthorizedDomain;
    if (code === "auth/network-request-failed") return t.errors.networkFailed;
    if (code === "auth/invalid-email") return t.errors.invalidEmail;
    if (code === "auth/too-many-requests") return t.errors.tooManyRequests;
    if (
      code === "auth/invalid-credential" ||
      code === "auth/wrong-password" ||
      code === "auth/user-not-found"
    ) {
      return t.errors.invalidCredential;
    }
    if (code === "auth/email-already-in-use") return t.errors.emailInUse;
    if (code === "auth/weak-password") return t.errors.weakPassword;
    return err?.message || t.errors.genericAuth;
  };

  const handlePasswordReset = async () => {
    setError(null);
    setResetMessage(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError(t.resetEmailRequired);
      return;
    }
    if (isRemixed || auth.isDummy) {
      setResetMessage(t.resetSent);
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setResetMessage(t.resetSent);
    } catch (err: any) {
      console.warn("Password reset failed", err);
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const syncProfileAndCheck2Fa = async (user: FirebaseUser, preferredName?: string) => {
    const cleanName =
      preferredName ||
      user.displayName ||
      (user.email ? user.email.split("@")[0] : "") ||
      t.defaultUser;
    await Promise.allSettled([
      ensureUserProfile(user, cleanName),
      saveStoreProfileToFirestore(user.uid, {
        displayName: cleanName,
        bio: "",
        email: user.email || "",
        photoDataUrl: user.photoURL || "",
      }),
      heartbeatPresenceInFirestore(user.uid, {
        email: user.email || "",
        displayName: cleanName,
        photoDataUrl: user.photoURL || "",
        isLogin: true,
      }),
    ]);

    const security = await loadUserSecurityFromFirestore(user.uid);
    if (security?.twoFactorEnabled && security.totpSecret) {
      setPending2FaUser({ user, security });
      setTwoFaInput("");
      setError(null);
      return;
    }
    onComplete();
  };

  const handleVerify2FaLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending2FaUser || verifying2Fa) return;
    const raw = twoFaInput.trim();
    if (!raw) return;
    setVerifying2Fa(true);
    setError(null);
    try {
      const digitsOnly = raw.replace(/\s+/g, "");
      let ok = false;
      if (/^\d{6}$/.test(digitsOnly)) {
        ok = await verifyTotpCode(pending2FaUser.security.totpSecret, digitsOnly);
      }
      if (!ok && pending2FaUser.security.recoveryHashes.length > 0) {
        const hash = await sha256Hex(raw);
        const idx = pending2FaUser.security.recoveryHashes.indexOf(hash);
        if (idx !== -1) {
          ok = true;
          const remaining = pending2FaUser.security.recoveryHashes.filter((_, i) => i !== idx);
          await saveUserSecurityToFirestore({
            ...pending2FaUser.security,
            recoveryHashes: remaining,
          });
        }
      }
      if (!ok) {
        setError(
          language === "en"
            ? "Invalid 2FA or recovery code. Please try again."
            : "Código 2FA ou de recuperação inválido. Tente novamente."
        );
        return;
      }
      setPending2FaUser(null);
      setTwoFaInput("");
      onComplete();
    } catch {
      setError(
        language === "en"
          ? "Could not verify the 2FA code."
          : "Não foi possível validar o código 2FA."
      );
    } finally {
      setVerifying2Fa(false);
    }
  };

  const handleCancel2FaLogin = async () => {
    setPending2FaUser(null);
    setTwoFaInput("");
    setError(null);
    try {
      await signOut(auth);
    } catch {}
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRemixed || auth.isDummy) {
      onComplete();
      return;
    }
    setError(null);
    setResetMessage(null);
    setLoading(true);

    try {
      const trimmedEmail = email.trim();
      if (isLogin) {
        const userCred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        await syncProfileAndCheck2Fa(userCred.user, userCred.user.displayName || undefined);
      } else {
        const userCred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        const trimmedName = name.trim();
        if (trimmedName) {
          try {
            await updateProfile(userCred.user, { displayName: trimmedName });
          } catch {}
        }
        await syncProfileAndCheck2Fa(userCred.user, trimmedName || undefined);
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
      const user = await signInWithGoogle();
      const targetUser = (user as any)?.user || user || auth.currentUser;
      if (targetUser && targetUser.uid) {
        await syncProfileAndCheck2Fa(targetUser, targetUser.displayName || undefined);
      } else {
        onComplete();
      }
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

        {resetMessage && (
          <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/45 rounded-lg flex items-start text-emerald-300 text-xs">
            <CheckCircle2 className="w-4 h-4 mr-2 shrink-0 mt-0.5" />
            <span>{resetMessage}</span>
          </div>
        )}

        {pending2FaUser ? (
          <form onSubmit={handleVerify2FaLogin} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-white">
                  {language === "en"
                    ? "Two-Factor Verification"
                    : "Verificação de Dois Fatores (2FA)"}
                </p>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {language === "en"
                    ? "Enter the 6-digit code from your Authenticator app or one recovery code."
                    : "Introduza o código de 6 dígitos da sua app autenticadora ou um código de recuperação."}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-gray-300 mb-1">
                {language === "en" ? "Verification Code" : "Código de Verificação"}
              </label>
              <input
                type="text"
                value={twoFaInput}
                onChange={(e) => setTwoFaInput(e.target.value)}
                placeholder="123456 / XXXX-XXXX"
                autoFocus
                required
                className="w-full bg-[#0b0c12]/85 border border-[#2d2d36] rounded-lg px-3 py-2.5 text-sm font-mono tracking-widest text-center text-white placeholder:text-gray-600 focus:border-teal-500 outline-none transition"
              />
            </div>

            <button
              type="submit"
              disabled={verifying2Fa || !twoFaInput.trim()}
              className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold py-2.5 rounded-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50 text-sm cursor-pointer"
            >
              {verifying2Fa
                ? t.loading
                : language === "en"
                  ? "Verify & Continue"
                  : "Confirmar e Entrar"}
              {!verifying2Fa && <ArrowRight className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleCancel2FaLogin}
              className="w-full py-2 text-xs font-medium text-slate-400 hover:text-white transition cursor-pointer"
            >
              {language === "en" ? "Cancel and sign out" : "Cancelar e terminar sessão"}
            </button>
          </form>
        ) : (
        <>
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
            {isLogin && (
              <div className="mt-1.5 flex justify-end">
                <button
                  type="button"
                  onClick={handlePasswordReset}
                  disabled={loading}
                  className="text-[11px] font-medium text-teal-400 hover:text-teal-300 transition cursor-pointer disabled:opacity-50"
                >
                  {t.forgotPassword}
                </button>
              </div>
            )}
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
                setResetMessage(null);
              }}
              className="text-teal-400 hover:text-teal-300 transition font-semibold cursor-pointer"
            >
              {isLogin ? t.signUpLink : t.signInLink}
            </button>
          </p>
        </div>
        </>
        )}
      </motion.div>
    </div>
  );
}
