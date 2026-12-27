import React, { useEffect, useState } from "react";
import { getProjects, deleteProject, ProjectData } from "../services/projects";
import {
  auth,
  isGoogleCloudReady,
  signInWithGoogle,
  startPhoneMfaEnrollment,
  completePhoneMfaEnrollment,
  getEnrolledMfaFactors,
  formatE164PhoneNumber,
  resetPhoneRecaptcha,
} from "../firebase";
import { onAuthStateChanged } from "firebase/auth";
import { useEditor, DEFAULT_BLOCKS, DEFAULT_CODE } from "../store";
import { COUNTRY_DIAL_OPTIONS, tr } from "../lib/i18n";
import { Trash2, Edit, Layers, Plus, CheckCircle2, Cloud, ShieldCheck, Phone, X, ArrowRight, ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import modeBeginnerImg from "../assets/images/mode_beginner_bench_1798287716556.jpg";
import modeProImg from "../assets/images/mode_pro_lab_1798287716375.jpg";

export function ProjectManager({
  onLaunchEditor,
}: {
  onLaunchEditor: () => void;
}) {
  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  // Phone MFA enrollment state
  const [showMfaModal, setShowMfaModal] = useState(false);
  const [mfaDialCode, setMfaDialCode] = useState("+244");
  const [mfaPhone, setMfaPhone] = useState("");
  const [mfaDisplayName, setMfaDisplayName] = useState("Angola (+244)");
  const [mfaVerificationId, setMfaVerificationId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [enrolledCount, setEnrolledCount] = useState(0);

  const {
    language,
    setElements,
    setPcbElements,
    setCurrentProjectId,
    setCurrentProjectName,
    setCode,
    setBlocks,
    setZoom,
    setPan,
    userMode,
    setUserMode,
    setActiveTutorialId,
    setIsAIChatOpen,
    showToast,
  } = useEditor();

  const fetchProjects = async () => {
    try {
      const uid = auth?.currentUser?.uid || "guest_user";
      const data = await getProjects(uid);
      setProjects(data);
      setErrorMsg(null);
    } catch (error: any) {
      console.warn("Could not fetch projects from cloud:", error);
      setErrorMsg(
        tr(
          language,
          "Não foi possível carregar os projetos da nuvem no momento.",
          "Could not load cloud projects at the moment."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let unsub = () => {};
    let isMounted = true;

    try {
      if (auth && !auth.isDummy) {
        unsub = onAuthStateChanged(auth, async (user) => {
          if (!isMounted) return;
          setCurrentUserEmail(user && !user.isAnonymous ? (user.email || user.phoneNumber || null) : null);
          setEnrolledCount(getEnrolledMfaFactors(user).length);
          try {
            const data = await getProjects(user ? user.uid : "guest_user");
            if (isMounted) {
              setProjects(data);
              setErrorMsg(null);
            }
          } catch (err) {
            console.warn("Could not fetch projects for user:", err);
          } finally {
            if (isMounted) setLoading(false);
          }
        });
      } else {
        fetchProjects();
      }
    } catch (e) {
      console.warn("Auth state listener error in ProjectManager", e);
      fetchProjects();
    }
    return () => {
      isMounted = false;
      unsub();
    };
  }, []);

  const handleGoogleConnect = async () => {
    setSigningIn(true);
    try {
      const user = await signInWithGoogle();
      if (user) {
        setCurrentUserEmail(user.email || user.phoneNumber || null);
        setEnrolledCount(getEnrolledMfaFactors(user).length);
        const data = await getProjects(user.uid);
        setProjects(data);
        showToast(
          tr(language, `Sessão Google iniciada (${user.email})!`, `Signed in with Google (${user.email})!`),
          "success"
        );
      }
    } catch (err: any) {
      const msg =
        err?.code === "auth/popup-closed-by-user"
          ? tr(language, "Janela Google fechada antes de concluir.", "Google sign-in window closed before completing.")
          : err?.message || tr(language, "Não foi possível entrar com o Google.", "Could not sign in with Google.");
      showToast(msg, "error");
    } finally {
      setSigningIn(false);
    }
  };

  const handleStartMfaSms = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth?.currentUser;
    if (!user || user.isAnonymous) return;
    setMfaError(null);
    setMfaLoading(true);
    try {
      const combined = mfaPhone.trim().startsWith("+")
        ? formatE164PhoneNumber(mfaPhone, mfaDialCode)
        : formatE164PhoneNumber(`${mfaDialCode}${mfaPhone.trim()}`, mfaDialCode);
      const verId = await startPhoneMfaEnrollment(user, combined, "recaptcha-container-id");
      setMfaVerificationId(verId);
      setMfaCode("");
    } catch (err: any) {
      const code = err?.code || "";
      if (code === "auth/requires-recent-login") {
        setMfaError(
          tr(
            language,
            "Por segurança, inicie sessão novamente antes de adicionar 2FA por SMS.",
            "For security, please sign in again before enrolling SMS 2FA."
          )
        );
      } else if (code === "auth/unverified-email") {
        setMfaError(
          tr(
            language,
            "Verifique primeiro o seu endereço de e-mail antes de ativar o 2FA.",
            "Please verify your email address before enrolling 2FA."
          )
        );
      } else {
        setMfaError(
          err?.message ||
            tr(language, "Erro ao enviar SMS de verificação MFA.", "Error sending MFA verification SMS.")
        );
      }
    } finally {
      setMfaLoading(false);
    }
  };

  const handleCompleteMfaEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth?.currentUser;
    if (!user || !mfaVerificationId) return;
    setMfaError(null);
    setMfaLoading(true);
    try {
      await completePhoneMfaEnrollment(
        user,
        mfaVerificationId,
        mfaCode,
        mfaDisplayName || (language === 'en' ? `Phone (${mfaDialCode})` : `Telemóvel (${mfaDialCode})`)
      );
      setEnrolledCount(getEnrolledMfaFactors(user).length);
      setShowMfaModal(false);
      setMfaVerificationId(null);
      setMfaCode("");
      setMfaPhone("");
      showToast(
        tr(language, "Autenticação 2FA por SMS ativada com sucesso!", "SMS 2FA enrolled successfully!"),
        "success"
      );
    } catch (err: any) {
      setMfaError(
        err?.message ||
          tr(language, "Código SMS inválido para confirmação MFA.", "Invalid SMS verification code.")
      );
    } finally {
      setMfaLoading(false);
    }
  };

  const handleOpenProject = (project: ProjectData) => {
    try {
      setElements(
        project.elements && project.elements !== "undefined"
          ? JSON.parse(project.elements)
          : [],
      );
      setPcbElements(
        project.pcbElements && project.pcbElements !== "undefined"
          ? JSON.parse(project.pcbElements)
          : [],
      );
      setCode(project.code || DEFAULT_CODE);
      if (project.blocks) {
        try {
          setBlocks(JSON.parse(project.blocks));
        } catch {
          setBlocks(DEFAULT_BLOCKS);
        }
      } else {
        setBlocks(DEFAULT_BLOCKS);
      }
      setCurrentProjectId(project.id!);
      setCurrentProjectName(project.name || tr(language, "Meu Projeto", "My Project"));
      setActiveTutorialId(null);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      onLaunchEditor();
    } catch (e) {
      console.error("Failed to parse project data", e);
      showToast(
        tr(language, "Erro ao carregar o projeto: dados corrompidos.", "Failed to load project: corrupted data."),
        "error"
      );
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await deleteProject(id);
      setProjects((p) => p.filter((x) => x.id !== id));
      setConfirmDeleteId(null);
      setErrorMsg(null);
      showToast(tr(language, "Projeto excluído.", "Project deleted."), "info");
    } catch (e: any) {
      console.warn("Could not delete project:", e);
      setConfirmDeleteId(null);
      setErrorMsg(
        tr(
          language,
          "Não foi possível excluir este projeto na nuvem. Verifique se a sessão Google é a proprietária do projeto.",
          "Could not delete this cloud project. Verify that you are signed in as its owner."
        )
      );
    }
  };

  const handleNewProject = () => {
    setElements([]);
    setPcbElements([]);
    setCode(DEFAULT_CODE);
    setBlocks(DEFAULT_BLOCKS);
    setCurrentProjectId(null);
    setCurrentProjectName("");
    setActiveTutorialId(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    onLaunchEditor();
  };

  const openExampleProject = (type: "blink" | "motor" | "simple") => {
    setActiveTutorialId(type);
    setIsAIChatOpen(true);
    setCurrentProjectId(null);
    if (type === "blink") {
      setCurrentProjectName(tr(language, "Exemplo: Pisca LED", "Example: LED Blink"));
      setElements([
        { id: "1", type: "component", x: 200, y: 200, rotation: 0, componentType: "arduino_uno", name: "Arduino" },
        { id: "2", type: "component", x: 500, y: 200, rotation: 0, componentType: "led", name: "LED 1" },
      ]);
      setPcbElements([
        { id: "1", type: "pcb_component", x: 300, y: 200, rotation: 0, componentType: "pinheader", name: "Arduino" },
      ]);
      setBlocks(DEFAULT_BLOCKS);
      setCode(DEFAULT_CODE);
    } else if (type === "motor") {
      setCurrentProjectName(tr(language, "Exemplo: Controle de Motor DC", "Example: DC Motor Control"));
      setElements([
        { id: "1", type: "component", x: 200, y: 200, rotation: 0, componentType: "battery", name: "B1", value: "9V" },
        { id: "2", type: "component", x: 400, y: 200, rotation: 0, componentType: "switch", name: "SW1" },
        { id: "3", type: "component", x: 600, y: 200, rotation: 0, componentType: "motor", name: "M1" },
        { id: "4", type: "component", x: 400, y: 350, rotation: 0, componentType: "transistor", name: "Q1" },
      ]);
      setPcbElements([
        { id: "1", type: "pcb_component", x: 200, y: 200, rotation: 0, componentType: "pinheader", name: "BATT" },
      ]);
    } else {
      setCurrentProjectName(tr(language, "Exemplo: Circuito Simples", "Example: Simple Circuit"));
      setElements([
        { id: "1", type: "component", x: 200, y: 200, rotation: 0, componentType: "battery", name: "B1", value: "3V" },
        { id: "2", type: "component", x: 400, y: 200, rotation: 0, componentType: "resistor", name: "R1" },
        { id: "3", type: "component", x: 550, y: 200, rotation: 0, componentType: "led", name: "LED 1" },
      ]);
      setPcbElements([
        { id: "1", type: "pcb_component", x: 200, y: 200, rotation: 0, componentType: "cr2032", name: "BATT" },
        { id: "2", type: "pcb_component", x: 300, y: 200, rotation: 0, componentType: "pad", name: "R1" },
      ]);
    }
    // Ampliação padrão de 60% exclusivamente para os projetos de exemplo (Esquemático e PCB 2D)
    setZoom(0.6);
    setPan({ x: 0, y: 0 });
    onLaunchEditor();
  };

  if (loading) {
    return <div className="text-gray-400">{tr(language, "Carregando projetos...", "Loading projects...")}</div>;
  }

  const cloudReady = isGoogleCloudReady();
  const selectedDial = COUNTRY_DIAL_OPTIONS.find((c) => c.code === mfaDialCode) || COUNTRY_DIAL_OPTIONS[0];

  return (
    <div className="max-w-4xl mx-auto">
      <div id="recaptcha-container-id" />

      {/* Cloud Sync / Google Account Banner */}
      <div className="bg-[#16161a] border border-[#2d2d33] rounded-xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
        {cloudReady && currentUserEmail ? (
          <div className="flex items-center gap-2.5 text-xs text-emerald-400">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {tr(language, "Sincronização na nuvem ativa:", "Cloud sync active:")}{" "}
              <strong className="text-white">{currentUserEmail}</strong>
            </span>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2.5 text-xs text-amber-300">
              <Cloud className="w-4 h-4 shrink-0" />
              <span>
                {tr(
                  language,
                  "Inicie sessão com o Google para guardar os seus projetos na nuvem em qualquer dispositivo.",
                  "Sign in with Google to save and sync your projects in the cloud across any device."
                )}
              </span>
            </div>
            <button
              onClick={handleGoogleConnect}
              disabled={signingIn}
              className="bg-white hover:bg-gray-100 text-gray-900 font-semibold px-3.5 py-2 rounded-lg text-xs flex items-center justify-center gap-2 shrink-0 shadow transition disabled:opacity-50"
            >
              {signingIn
                ? tr(language, "Conectando...", "Connecting...")
                : tr(language, "Entrar com Google", "Sign in with Google")}
            </button>
          </>
        )}
      </div>

      {/* Phone MFA Enrollment Modal (+244) */}
      {showMfaModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#16161a] border border-[#2d2d33] rounded-2xl w-full max-w-sm p-5 shadow-2xl relative">
            <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-[#24242b]">
              <div className="flex items-center gap-2 text-teal-400">
                <Phone className="w-4 h-4" />
                <h3 className="text-sm font-bold text-white">
                  {tr(language, "Autenticação por Telemóvel (+244)", "Phone 2-Factor Auth (+244)")}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowMfaModal(false);
                  setMfaVerificationId(null);
                  resetPhoneRecaptcha("recaptcha-container-id");
                }}
                className="text-gray-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {mfaError && (
              <div className="mb-3 p-2.5 bg-red-500/10 border border-red-500/40 rounded-lg text-xs text-red-300">
                {mfaError}
              </div>
            )}

            {!mfaVerificationId ? (
              <form onSubmit={handleStartMfaSms} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-medium text-gray-400 mb-1">
                    {tr(language, "Nome do Dispositivo", "Device Label")}
                  </label>
                  <input
                    type="text"
                    value={mfaDisplayName}
                    onChange={(e) => setMfaDisplayName(e.target.value)}
                    placeholder="Angola (+244)"
                    className="w-full bg-[#0f0f13] border border-[#2d2d33] rounded-lg px-3 py-2 text-xs text-white focus:border-teal-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-gray-400 mb-1">
                    {tr(language, "Número de Telemóvel", "Phone Number")}
                  </label>
                  <div className="flex items-stretch bg-[#0f0f13] border border-[#2d2d33] rounded-lg focus-within:border-teal-500 overflow-hidden">
                    <div className="relative flex items-center justify-center bg-[#1b1b22] hover:bg-[#22222b] border-r border-[#2d2d33] w-[74px] min-h-[44px] px-2 shrink-0 transition-colors">
                      <span className="flex items-center gap-1 text-xs font-bold text-teal-400 font-mono tabular-nums pointer-events-none select-none whitespace-nowrap">
                        {mfaDialCode}
                        <ChevronDown className="w-3 h-3 text-gray-400 shrink-0" />
                      </span>
                      <select
                        aria-label="Country dial code"
                        value={mfaDialCode}
                        onChange={(e) => setMfaDialCode(e.target.value)}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      >
                        {COUNTRY_DIAL_OPTIONS.map((opt) => (
                          <option key={opt.code} value={opt.code} className="bg-[#16161a] text-white">
                            {opt.flag} {opt.code} ({language === "en" ? opt.nameEn : opt.namePt})
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="tel"
                      value={mfaPhone}
                      onChange={(e) => setMfaPhone(e.target.value)}
                      placeholder={selectedDial.placeholder}
                      required
                      className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-xs text-white placeholder:text-gray-600 outline-none font-mono tabular-nums"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={mfaLoading}
                  className="w-full bg-teal-600 hover:bg-teal-500 text-white py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {mfaLoading
                    ? tr(language, "Enviando SMS...", "Sending SMS...")
                    : tr(language, "Enviar Código SMS", "Send SMS Verification")}
                  {!mfaLoading && <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              </form>
            ) : (
              <form onSubmit={handleCompleteMfaEnrollment} className="space-y-3">
                <p className="text-xs text-gray-300">
                  {tr(
                    language,
                    "Introduza o código de 6 dígitos recebido por SMS para concluir a proteção:",
                    "Enter the 6-digit SMS code received to finish enrolling:"
                  )}
                </p>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  required
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] rounded-lg px-3 py-2 text-sm tracking-widest text-white text-center focus:border-teal-500 outline-none"
                />
                <button
                  type="submit"
                  disabled={mfaLoading || mfaCode.length < 4}
                  className="w-full bg-teal-600 hover:bg-teal-500 text-white py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {mfaLoading
                    ? tr(language, "Validando...", "Verifying...")
                    : tr(language, "Concluir Ativação 2FA", "Complete 2FA Enrollment")}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      <div className="bg-[#16161a] border border-[#2d2d33] rounded-xl p-4 sm:p-6 mb-8 shadow-xl space-y-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white mb-1">
            {tr(language, "Como quer utilizar a AllvaTronics?", "How would you like to use AllvaTronics?")}
          </h2>
          <p className="text-xs sm:text-sm text-gray-400">
            {tr(
              language,
              "Escolha um modo para abrir o editor e ver os projetos guardados desse modo.",
              "Pick a mode to launch the editor and view saved projects for that mode."
            )}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(["beginner", "pro"] as const).map((modeKey) => {
            const isSelected = userMode === modeKey;
            const modeProjects = projects.filter((p) => (p.mode || "beginner") === modeKey);
            const isBeginner = modeKey === "beginner";
            return (
              <button
                key={modeKey}
                type="button"
                onClick={() => setUserMode(modeKey)}
                className={`group relative rounded-xl overflow-hidden border text-left h-36 sm:h-44 transition-all cursor-pointer shadow-lg ${
                  isSelected
                    ? isBeginner
                      ? "border-teal-400 ring-2 ring-teal-500/40 shadow-teal-500/15"
                      : "border-purple-400 ring-2 ring-purple-500/40 shadow-purple-500/15"
                    : isBeginner
                      ? "border-[#2d2d33] hover:border-teal-500/60"
                      : "border-[#2d2d33] hover:border-purple-500/60"
                }`}
              >
                <img
                  src={isBeginner ? modeBeginnerImg : modeProImg}
                  alt={
                    isBeginner
                      ? tr(language, "Modo Iniciante", "Beginner Mode")
                      : tr(language, "Modo Profissional", "Pro Mode")
                  }
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">
                      {isBeginner
                        ? tr(language, "Modo Iniciante", "Beginner Mode")
                        : tr(language, "Modo Profissional", "Pro Mode")}
                    </div>
                    <div
                      className={`text-[11px] ${isBeginner ? "text-teal-200" : "text-purple-200"}`}
                    >
                      {isBeginner
                        ? tr(language, "Interface simples e guiada", "Simple guided interface")
                        : tr(language, "Todas as ferramentas e DRC", "Full CAD tools & DRC")}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-0.5 shrink-0">
                    {isSelected && (
                      <span
                        className={`text-[10px] font-bold ${isBeginner ? "text-teal-300" : "text-purple-300"}`}
                      >
                        {tr(language, "Ativo", "Active")}
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-gray-200/80">
                      {modeProjects.length} {modeProjects.length === 1 ? tr(language, "projeto", "project") : tr(language, "projetos", "projects")}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Animated drawer INSIDE the mode selector with "Abrir Editor" + saved projects for this mode */}
        <AnimatePresence mode="wait">
          <motion.div
            key={userMode}
            initial={{ opacity: 0, y: 10, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            {(() => {
              const isBeginner = userMode === "beginner";
              const modeProjects = projects.filter((p) => (p.mode || "beginner") === userMode);
              return (
                <div
                  className={`mt-2 rounded-xl border p-4 sm:p-5 space-y-4 ${
                    isBeginner
                      ? "bg-[#11191d] border-teal-500/35"
                      : "bg-[#171320] border-purple-500/35"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${isBeginner ? "bg-teal-400" : "bg-purple-400"}`}
                        />
                        {isBeginner
                          ? tr(language, "Ambiente Iniciante", "Beginner Workspace")
                          : tr(language, "Ambiente Profissional", "Pro Workspace")}
                      </h3>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {isBeginner
                          ? tr(
                              language,
                              "Crie um circuito novo ou continue um projeto guardado neste modo.",
                              "Create a new circuit or continue a project saved in this mode."
                            )
                          : tr(
                              language,
                              "Abra o editor completo com PCB avançada e DRC ou retome um projeto guardado.",
                              "Launch the full CAD editor with advanced PCB & DRC or resume a saved project."
                            )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleNewProject}
                      className={`shrink-0 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold text-white flex items-center justify-center gap-2 transition shadow-lg cursor-pointer ${
                        isBeginner
                          ? "bg-teal-600 hover:bg-teal-500 shadow-teal-500/25"
                          : "bg-purple-600 hover:bg-purple-500 shadow-purple-500/25"
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                      <span>{tr(language, "Abrir Editor", "Open Editor")}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {errorMsg && (
                    <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg text-xs">
                      {errorMsg}
                    </div>
                  )}

                  {modeProjects.length > 0 && (
                    <div className="space-y-2.5 pt-2 border-t border-white/10">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                        {tr(
                          language,
                          `Projetos guardados neste modo (${modeProjects.length})`,
                          `Saved projects in this mode (${modeProjects.length})`
                        )}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {modeProjects.map((p) => (
                          <div
                            key={p.id}
                            className="bg-[#0f0f15] border border-[#2d2d33] rounded-lg p-3.5 hover:border-teal-500/50 transition flex flex-col justify-between gap-3"
                          >
                            <div>
                              <h4
                                className="text-sm font-bold text-white truncate"
                                title={p.name}
                              >
                                {p.name}
                              </h4>
                              <p className="text-[10px] text-gray-500 mt-0.5">
                                {tr(language, "Atualizado:", "Updated:")}{" "}
                                {p.updateAt?.toDate
                                  ? p.updateAt.toDate().toLocaleDateString()
                                  : "N/A"}
                              </p>
                              <div className="flex gap-2 mt-2.5">
                                <span className="bg-[#16161f] px-2 py-0.5 rounded text-[10px] text-gray-400 font-mono border border-[#262632]">
                                  SCH:{" "}
                                  {(() => {
                                    try {
                                      if (p.parts) return p.parts.length;
                                      return p.elements && p.elements !== "undefined" ? JSON.parse(p.elements).length : 0;
                                    } catch {
                                      return 0;
                                    }
                                  })()}
                                </span>
                                <span className="bg-[#16161f] px-2 py-0.5 rounded text-[10px] text-gray-400 font-mono border border-[#262632]">
                                  PCB:{" "}
                                  {(() => {
                                    try {
                                      if (p.wiringConnections) return p.wiringConnections.length;
                                      return p.pcbElements && p.pcbElements !== "undefined" ? JSON.parse(p.pcbElements).length : 0;
                                    } catch {
                                      return 0;
                                    }
                                  })()}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-2.5 border-t border-[#23232c]">
                              <button
                                type="button"
                                onClick={() => handleOpenProject(p)}
                                className={`text-xs font-semibold flex items-center gap-1 transition cursor-pointer ${
                                  isBeginner
                                    ? "text-teal-400 hover:text-teal-300"
                                    : "text-purple-400 hover:text-purple-300"
                                }`}
                              >
                                <Edit className="w-3 h-3" /> {tr(language, "Abrir no Editor", "Open in Editor")}
                              </button>
                              {confirmDeleteId === p.id ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProject(p.id!)}
                                    className="text-[10px] bg-red-600 hover:bg-red-500 text-white px-2 py-0.5 rounded font-semibold cursor-pointer"
                                  >
                                    {tr(language, "Excluir", "Delete")}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="text-[10px] text-gray-400 hover:text-white px-1 cursor-pointer"
                                  >
                                    {tr(language, "Cancelar", "Cancel")}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(p.id!)}
                                  className="text-gray-500 hover:text-red-500 transition p-1 cursor-pointer"
                                  title={tr(language, "Deletar Projeto", "Delete Project")}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </motion.div>
        </AnimatePresence>
      </div>

      {userMode === "beginner" && (
        <div className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-2xl font-bold text-white mb-1">
                {tr(language, "Projetos de Exemplo", "Example Projects")}
              </h2>
              <p className="text-sm text-gray-400">
                {tr(
                  language,
                  "Circuitos prontos com Esquemático e PCB para estudar e aprender.",
                  "Ready-to-study Schematic & PCB circuits for hands-on learning."
                )}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            <div className="bg-[#16161a] border border-[#2d2d33] rounded-lg p-4 hover:border-teal-500/50 transition duration-300 shadow-xl flex flex-col h-full group">
              <div className="flex-1">
                <h3 className="text-md font-bold text-white mb-1">
                  {tr(language, "Pisca LED (Blink)", "LED Blink")}
                </h3>
                <p className="text-[10px] text-gray-500 mb-3">
                  {tr(language, "Exemplo Básico", "Basic Example")}
                </p>
                <p className="text-xs text-gray-400 mb-4">
                  {tr(
                    language,
                    "Um projeto simples com Arduino e um LED para aprender o fluxo básico.",
                    "A simple project with Arduino and an LED to learn the core workflow."
                  )}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#2d2d33]">
                <button
                  onClick={() => openExampleProject("blink")}
                  className="text-teal-400 hover:text-teal-300 text-xs font-medium flex items-center transition"
                >
                  <Edit className="w-3 h-3 mr-1" /> {tr(language, "Estudar Exemplo", "Study Example")}
                </button>
              </div>
            </div>

            <div className="bg-[#16161a] border border-[#2d2d33] rounded-lg p-4 hover:border-blue-500/50 transition duration-300 shadow-xl flex flex-col h-full group">
              <div className="flex-1">
                <h3 className="text-md font-bold text-white mb-1">
                  {tr(language, "Controle de Motor DC", "DC Motor Control")}
                </h3>
                <p className="text-[10px] text-gray-500 mb-3">
                  {tr(language, "Exemplo Intermediário", "Intermediate Example")}
                </p>
                <p className="text-xs text-gray-400 mb-4">
                  {tr(
                    language,
                    "Usa um Transistor e um Switch para controlar um Motor de alta potência.",
                    "Uses a Transistor and Switch to safely drive a high-power DC Motor."
                  )}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#2d2d33]">
                <button
                  onClick={() => openExampleProject("motor")}
                  className="text-blue-400 hover:text-blue-300 text-xs font-medium flex items-center transition"
                >
                  <Edit className="w-3 h-3 mr-1" /> {tr(language, "Estudar Exemplo", "Study Example")}
                </button>
              </div>
            </div>

            <div className="bg-[#16161a] border border-[#2d2d33] rounded-lg p-4 hover:border-green-500/50 transition duration-300 shadow-xl flex flex-col h-full group">
              <div className="flex-1">
                <h3 className="text-md font-bold text-white mb-1">
                  {tr(language, "Circuito Simples", "Simple Circuit")}
                </h3>
                <p className="text-[10px] text-gray-500 mb-3">
                  {tr(language, "Exemplo Básico", "Basic Example")}
                </p>
                <p className="text-xs text-gray-400 mb-4">
                  {tr(
                    language,
                    "O ponto de partida da eletrónica: Bateria, Resistor e LED.",
                    "Electronics starting point: Battery, Resistor, and LED."
                  )}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#2d2d33]">
                <button
                  onClick={() => openExampleProject("simple")}
                  className="text-green-400 hover:text-green-300 text-xs font-medium flex items-center transition"
                >
                  <Edit className="w-3 h-3 mr-1" /> {tr(language, "Estudar Exemplo", "Study Example")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
