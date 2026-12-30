import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileDown,
  GraduationCap,
  ImagePlus,
  ListVideo,
  Loader2,
  Lock,
  PhoneCall,
  PlayCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
  Video,
  X,
} from 'lucide-react';
import { isPreviewIframeHost } from '../lib/videoEmbed';
import { AnimatePresence, motion } from 'motion/react';
import { AppLanguage } from '../store';
import {
  AdminRole,
  ChatGroup,
  CourseEnrollmentRecord,
  FreeCourseLevelProgress,
  InvoicePaymentMethod,
  OrderInvoiceData,
  PaidCourseRecord,
  PaymentBankSettings,
  TrainerAppointmentRecord,
} from '../lib/communityTypes';
import { FREE_COURSES_CATALOG, FreeCourseDef, FreeCourseLevel } from '../data/freeCoursesCatalog';
import { COURSE_COVER_BY_AREA } from '../data/courseCovers';
import { ANGOLA_PROVINCES, formatKZ } from '../data/storeCatalog';
import { getAuthHeaders, getCurrentUserIdentity } from '../lib/authClient';
import {
  isApiUnavailableResponse,
  loadCoursesFromFirestoreFallback,
  syncCallRoomAccessForEnrollmentInFirestore,
} from '../lib/firestoreStore';
import { generateInvoicePdf } from '../lib/invoicePdf';
import { CourseLiveCallRoom, RtcSignalEvent } from './CourseLiveCallRoom';

interface EnrolledStudentProfile {
  enrollmentId: string;
  userId: string;
  email: string;
  displayName: string;
  bio: string;
  photoDataUrl: string;
  phone: string;
  province: string;
  status: 'pending' | 'approved' | 'rejected';
  invoiceNumber: string;
  amountKz: number;
  paymentMethod: InvoicePaymentMethod;
  createdAt: string;
}

function readCompressedCourseImage(file: File, maxDim: number, squareCrop = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas indisponível'));
        if (squareCrop) {
          const side = Math.min(img.width, img.height);
          const sx = (img.width - side) / 2;
          const sy = (img.height - side) / 2;
          canvas.width = maxDim;
          canvas.height = maxDim;
          ctx.drawImage(img, sx, sy, side, side, 0, 0, maxDim, maxDim);
        } else {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          canvas.width = w;
          canvas.height = h;
          ctx.drawImage(img, 0, 0, w, h);
        }
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Imagem inválida'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Falha ao ler ficheiro'));
    reader.readAsDataURL(file);
  });
}

function extractYoutubeId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return id || null;
    }
    if (u.hostname.includes('youtube.com') || u.hostname.includes('youtube-nocookie.com')) {
      const v = u.searchParams.get('v');
      if (v) return v;
      if (u.pathname.startsWith('/embed/')) {
        return u.pathname.replace('/embed/', '').split('/')[0] || null;
      }
      if (u.pathname.startsWith('/shorts/')) {
        return u.pathname.replace('/shorts/', '').split('/')[0] || null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function toYoutubeEmbedUrl(rawUrl: string): string | null {
  const id = extractYoutubeId(rawUrl);
  return id
    ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0&modestbranding=1&playsinline=1&autoplay=1`
    : null;
}

export function CoursesTab({
  language,
  userRole,
  isGuest = false,
  onRequireAuth,
  displayName,
  chatGroups,
  sendWs,
  subscribeRtc,
  coursesTick,
  bankSettings,
  onNotify,
}: {
  language: AppLanguage;
  userRole: AdminRole;
  isGuest?: boolean;
  onRequireAuth?: () => void;
  displayName: string;
  chatGroups: ChatGroup[];
  sendWs: (payload: any) => void;
  subscribeRtc: (listener: (ev: RtcSignalEvent) => void) => () => void;
  coursesTick: number;
  bankSettings?: PaymentBankSettings;
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}) {
  const isEn = language === 'en';
  const me = getCurrentUserIdentity();
  const isSuperAdmin = userRole === 'super_admin';
  const isFormador = userRole === 'formador';
  const canCreatePaidCourses = isSuperAdmin || isFormador;

  const [subTab, setSubTab] = useState<'free' | 'paid'>('free');
  const [selectedArea, setSelectedArea] = useState<string>('all');
  const [activeFreeCourse, setActiveFreeCourse] = useState<FreeCourseDef | null>(null);
  const [activeFreeLevel, setActiveFreeLevel] = useState<FreeCourseLevel | null>(null);

  // Free stage navigation (Videos vs Exercises + Outras sugestões always synced to app language)
  const [freeStageTab, setFreeStageTab] = useState<'videos' | 'exercises'>('videos');
  const [selectedFreeVideo, setSelectedFreeVideo] = useState<{ id: string; title: string } | null>(
    null
  );
  const [isPlayingFreeVideo, setIsPlayingFreeVideo] = useState(false);
  const [playingPaidVideoId, setPlayingPaidVideoId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedFreeVideo(null);
    setIsPlayingFreeVideo(false);
  }, [language, activeFreeLevel?.id]);

  useEffect(() => {
    setIsPlayingFreeVideo(false);
  }, [selectedFreeVideo?.id]);

  // Quiz state for free courses (organized in expandable grouped blocks)
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [openBlocks, setOpenBlocks] = useState<Record<string, boolean>>({ 'block-0': true });

  // Server state
  const [paidCourses, setPaidCourses] = useState<PaidCourseRecord[]>([]);
  const [enrollments, setEnrollments] = useState<CourseEnrollmentRecord[]>([]);
  const [appointments, setAppointments] = useState<TrainerAppointmentRecord[]>([]);
  const [enrolledStudentsByCourse, setEnrolledStudentsByCourse] = useState<
    Record<string, EnrolledStudentProfile[]>
  >({});
  const [freeProgress, setFreeProgress] = useState<Record<string, FreeCourseLevelProgress>>({});
  const [loading, setLoading] = useState(true);

  // Selected paid course view
  const [activePaidCourseId, setActivePaidCourseId] = useState<string | null>(null);

  // Enroll modal
  const [enrollModalCourse, setEnrollModalCourse] = useState<PaidCourseRecord | null>(null);
  const [enrollName, setEnrollName] = useState(displayName || me.displayName || '');
  const [enrollPhone, setEnrollPhone] = useState('');
  const [enrollProvince, setEnrollProvince] = useState('Huíla');
  const [enrollMethod, setEnrollMethod] = useState<'express' | 'iban'>('express');
  const [enrollBank, setEnrollBank] = useState<'iban_atlantico' | 'iban_bai'>('iban_atlantico');
  const [enrollSubmitting, setEnrollSubmitting] = useState(false);
  const [lastCourseInvoice, setLastCourseInvoice] = useState<OrderInvoiceData | null>(null);

  // Live call modal
  const [activeCall, setActiveCall] = useState<{
    courseId: string;
    courseTitle: string;
    mode: 'voz' | 'video' | 'conferencia';
  } | null>(null);

  // Appointment form (student request OR Formador convocation)
  const [aptDate, setAptDate] = useState('');
  const [aptTime, setAptTime] = useState('10:00');
  const [aptMode, setAptMode] = useState<'voz' | 'video' | 'conferencia'>('video');
  const [aptTopic, setAptTopic] = useState('');
  const [aptFormMode, setAptFormMode] = useState<'student' | 'formador'>('student');
  const [aptTargetScope, setAptTargetScope] = useState<'all' | 'selected'>('all');
  const [aptInvitedUserIds, setAptInvitedUserIds] = useState<string[]>([]);
  const [aptSubmitting, setAptSubmitting] = useState(false);

  // Trainer / Super Admin Create Paid Course Modal
  const [createCourseOpen, setCreateCourseOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAreaId, setNewAreaId] = useState('robotica');
  const [newDesc, setNewDesc] = useState('');
  const [newLevel, setNewLevel] = useState('Iniciante ao Avançado');
  const [newDuration, setNewDuration] = useState('4 semanas');
  const [newPriceKz, setNewPriceKz] = useState('15000');
  const [newTrainerName, setNewTrainerName] = useState(displayName || me.displayName || '');
  const [newTrainerPhotoUrl, setNewTrainerPhotoUrl] = useState(me.photoDataUrl || '');
  const [newCoverImageUrl, setNewCoverImageUrl] = useState('');
  const [creatingCourse, setCreatingCourse] = useState(false);
  const trainerPhotoFileRef = useRef<HTMLInputElement>(null);
  const coverPhotoFileRef = useRef<HTMLInputElement>(null);

  // Add video / exercise forms inside active paid course
  const [vidTitle, setVidTitle] = useState('');
  const [vidUrl, setVidUrl] = useState('');
  const [vidDesc, setVidDesc] = useState('');
  const [vidDuration, setVidDuration] = useState('');
  const [uploadingVideoFile, setUploadingVideoFile] = useState(false);
  const [addingVideo, setAddingVideo] = useState(false);
  const videoUploadInputRef = useRef<HTMLInputElement>(null);

  const [exTitle, setExTitle] = useState('');
  const [exPrompt, setExPrompt] = useState('');
  const [addingExercise, setAddingExercise] = useState(false);

  const loadCoursesState = useCallback(async () => {
    try {
      const headers = await getAuthHeaders();
      const qs = new URLSearchParams({ userId: me.userId });
      const res = await fetch(`/api/courses/state?${qs.toString()}`, { headers }).catch(
        () => null
      );
      if (isApiUnavailableResponse(res) || !res?.ok) {
        const fb = await loadCoursesFromFirestoreFallback();
        if (fb) {
          setPaidCourses(fb.paidCourses);
          setEnrollments(fb.enrollments);
          setAppointments(fb.appointments);
        }
        return;
      }
      const data = await res.json();
      setPaidCourses(Array.isArray(data.paidCourses) ? data.paidCourses : []);
      setEnrollments(Array.isArray(data.enrollments) ? data.enrollments : []);
      setAppointments(Array.isArray(data.appointments) ? data.appointments : []);
      setEnrolledStudentsByCourse(
        data.enrolledStudentsByCourse && typeof data.enrolledStudentsByCourse === 'object'
          ? data.enrolledStudentsByCourse
          : {}
      );
      setFreeProgress(data.freeProgress && typeof data.freeProgress === 'object' ? data.freeProgress : {});
    } catch {
      const fb = await loadCoursesFromFirestoreFallback();
      if (fb) {
        setPaidCourses(fb.paidCourses);
        setEnrollments(fb.enrollments);
        setAppointments(fb.appointments);
      }
    } finally {
      setLoading(false);
    }
  }, [me.userId]);

  useEffect(() => {
    void loadCoursesState().catch(() => {});
  }, [loadCoursesState, coursesTick]);

  const areaOptions = useMemo(() => {
    if (chatGroups.length > 0) {
      return chatGroups.map((g) => ({
        id: g.id,
        label: isEn ? g.nameEn : g.namePt,
      }));
    }
    return [
      { id: 'geral', label: isEn ? 'General' : 'Geral' },
      { id: 'robotica', label: isEn ? 'Robotics' : 'Robótica' },
      { id: 'programacao', label: isEn ? 'Programming' : 'Programação' },
      { id: 'design-motion', label: isEn ? 'Graphic & Motion Design' : 'Design Gráfico & Motion Design' },
      { id: 'automacao', label: isEn ? 'Automation' : 'Automação' },
      { id: 'electronica', label: isEn ? 'Electronics' : 'Electrónica' },
      { id: 'redes', label: isEn ? 'Networking & Telecom' : 'Redes & Telecomunicações' },
      { id: 'iot-ia', label: isEn ? 'IoT & Artificial Intelligence' : 'IoT & Inteligência Artificial' },
    ];
  }, [chatGroups, isEn]);

  const filteredFreeCourses = useMemo(() => {
    if (selectedArea === 'all') return FREE_COURSES_CATALOG;
    return FREE_COURSES_CATALOG.filter((c) => c.areaId === selectedArea);
  }, [selectedArea]);

  useEffect(() => {
    setSelectedFreeVideo(null);
    setOpenBlocks({ 'block-0': true });
  }, [activeFreeLevel?.id, language]);

  useEffect(() => {
    if (activeFreeCourse && !filteredFreeCourses.some((c) => c.id === activeFreeCourse.id)) {
      setActiveFreeCourse(null);
      setActiveFreeLevel(null);
      setQuizAnswers({});
      setQuizSubmitted(false);
      setSelectedFreeVideo(null);
    }
  }, [filteredFreeCourses, activeFreeCourse]);

  const activePaidCourse = useMemo(
    () => paidCourses.find((c) => c.id === activePaidCourseId) || null,
    [paidCourses, activePaidCourseId]
  );

  const getEnrollmentForCourse = (courseId: string) => {
    return enrollments.find(
      (e) =>
        e.courseId === courseId &&
        (e.userId === me.userId ||
          (me.email && e.userEmail.toLowerCase() === me.email.toLowerCase()))
    );
  };

  const canManagePaidCourse = (course: PaidCourseRecord) => {
    if (isSuperAdmin) return true;
    return (
      isFormador &&
      Boolean(me.email) &&
      course.trainerEmail.toLowerCase() === me.email.toLowerCase()
    );
  };

  const hasUnlockedPaidCourse = (course: PaidCourseRecord) => {
    if (canManagePaidCourse(course)) return true;
    const enr = getEnrollmentForCourse(course.id);
    return enr?.status === 'approved';
  };

  const handleSubmitQuiz = async () => {
    if (!activeFreeCourse || !activeFreeLevel) return;
    const total = activeFreeLevel.quizzes.length;
    let score = 0;
    for (const q of activeFreeLevel.quizzes) {
      if (quizAnswers[q.id] === q.correctIndex) score += 1;
    }
    setQuizSubmitted(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/courses/free/progress', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: me.userId,
          courseId: activeFreeCourse.id,
          levelId: activeFreeLevel.id,
          score,
          totalQuestions: total,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.freeProgress) setFreeProgress(data.freeProgress);
      }
      onNotify(
        isEn
          ? `Quiz completed: ${score}/${total}`
          : `Quiz concluído: ${score}/${total} acertos!`,
        score === total ? 'success' : 'info'
      );
    } catch {
      onNotify(isEn ? `Score: ${score}/${total}` : `Resultado: ${score}/${total}`, 'info');
    }
  };

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollModalCourse || enrollSubmitting) return;
    const resolvedMethod: InvoicePaymentMethod =
      enrollMethod === 'express' ? 'express' : enrollBank;

    setEnrollSubmitting(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/courses/paid/${enrollModalCourse.id}/enroll`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: enrollName.trim(),
          phone: enrollPhone.trim(),
          province: enrollProvince,
          paymentMethod: resolvedMethod,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.invoice) {
        throw new Error(data.error || (isEn ? 'Failed to generate enrollment invoice.' : 'Erro ao emitir fatura de inscrição.'));
      }
      setLastCourseInvoice(data.invoice);
      await generateInvoicePdf(data.invoice, bankSettings);
      onNotify(
        isEn
          ? 'Invoice PDF generated! Access unlocks once approved.'
          : 'Fatura PDF gerada! O acesso será desbloqueado após aprovação do pagamento.',
        'success'
      );
      await loadCoursesState();
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Sign in to generate an invoice.' : 'Inicie sessão para emitir fatura.'), 'error');
    } finally {
      setEnrollSubmitting(false);
    }
  };

  const handleCreatePaidCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingCourse) return;
    setCreatingCourse(true);
    try {
      const headers = await getAuthHeaders();
      const areaLabel = areaOptions.find((a) => a.id === newAreaId)?.label || newAreaId;
      const res = await fetch('/api/courses/paid', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle.trim(),
          areaId: newAreaId,
          areaLabel,
          description: newDesc.trim(),
          levelLabel: newLevel.trim(),
          durationLabel: newDuration.trim(),
          priceKz: Number(newPriceKz) || 0,
          trainerName: newTrainerName.trim(),
          trainerPhotoUrl: newTrainerPhotoUrl.trim(),
          coverImageUrl: newCoverImageUrl.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.course) throw new Error(data.error || (isEn ? 'Failed to create course.' : 'Erro ao criar curso.'));
      setNewTitle('');
      setNewDesc('');
      setNewCoverImageUrl('');
      setCreateCourseOpen(false);
      onNotify(isEn ? 'Paid course published successfully!' : 'Curso pago publicado com sucesso!', 'success');
      await loadCoursesState();
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to create course.' : 'Falha ao criar curso.'), 'error');
    } finally {
      setCreatingCourse(false);
    }
  };

  const handleUploadCourseVideoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 45 * 1024 * 1024) {
      onNotify(isEn ? 'Video exceeds the 45 MB limit.' : 'O vídeo excede o limite de 45 MB.', 'error');
      return;
    }
    setUploadingVideoFile(true);
    try {
      const headers = await getAuthHeaders();
      const mime = file.type || 'video/mp4';
      const uploadHeaders: Record<string, string> = {
        ...headers,
        'Content-Type': mime,
        'x-video-mime': mime,
      };
      const res = await fetch('/api/media/upload-video', {
        method: 'POST',
        headers: uploadHeaders,
        body: file,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.videoUrl) {
        throw new Error(data.error || (isEn ? 'Failed to upload video from device.' : 'Erro ao enviar vídeo do dispositivo.'));
      }
      setVidUrl(data.videoUrl);
      if (!vidTitle.trim()) {
        setVidTitle(file.name.replace(/\.[^/.]+$/, '').slice(0, 80));
      }
      onNotify(isEn ? 'Video uploaded successfully!' : 'Vídeo carregado do seu dispositivo com sucesso!', 'success');
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to upload video.' : 'Falha ao carregar vídeo.'), 'error');
    } finally {
      setUploadingVideoFile(false);
    }
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePaidCourse || addingVideo) return;
    setAddingVideo(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/courses/paid/${activePaidCourse.id}/videos`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: vidTitle.trim(),
          videoUrl: vidUrl.trim(),
          description: vidDesc.trim(),
          durationLabel: vidDuration.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || (isEn ? 'Failed to add video.' : 'Erro ao adicionar vídeo.'));
      setVidTitle('');
      setVidUrl('');
      setVidDesc('');
      setVidDuration('');
      onNotify(isEn ? 'Video added to the course!' : 'Vídeo adicionado ao curso!', 'success');
      await loadCoursesState();
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to add video.' : 'Falha ao adicionar vídeo.'), 'error');
    } finally {
      setAddingVideo(false);
    }
  };

  const handleAddExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePaidCourse || addingExercise) return;
    setAddingExercise(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/courses/paid/${activePaidCourse.id}/exercises`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: exTitle.trim(),
          prompt: exPrompt.trim(),
          kind: 'practical',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || (isEn ? 'Failed to add exercise.' : 'Erro ao adicionar exercício.'));
      setExTitle('');
      setExPrompt('');
      onNotify(isEn ? 'Exercise published in the course!' : 'Exercício publicado no curso!', 'success');
      await loadCoursesState();
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to add exercise.' : 'Falha ao adicionar exercício.'), 'error');
    } finally {
      setAddingExercise(false);
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!isSuperAdmin) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/courses/paid/${courseId}`, { method: 'DELETE', headers });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || (isEn ? 'Failed to delete course.' : 'Erro ao apagar curso.'));
      }
      setActivePaidCourseId(null);
      onNotify(isEn ? 'Course deleted by Super Admin.' : 'Curso eliminado pelo Super Admin.', 'success');
      await loadCoursesState();
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to delete.' : 'Erro ao eliminar.'), 'error');
    }
  };

  const handleDeleteVideo = async (courseId: string, videoId: string) => {
    if (!isSuperAdmin) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/courses/paid/${courseId}/videos/${videoId}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) throw new Error(isEn ? 'Failed to delete video.' : 'Erro ao apagar vídeo.');
      onNotify(isEn ? 'Video deleted by Super Admin.' : 'Vídeo eliminado pelo Super Admin.', 'success');
      await loadCoursesState();
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to delete video.' : 'Erro ao eliminar vídeo.'), 'error');
    }
  };

  const handleDeleteExercise = async (courseId: string, exId: string) => {
    if (!isSuperAdmin) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/courses/paid/${courseId}/exercises/${exId}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) throw new Error(isEn ? 'Failed to delete exercise.' : 'Erro ao apagar exercício.');
      onNotify(isEn ? 'Exercise deleted by Super Admin.' : 'Exercício eliminado pelo Super Admin.', 'success');
      await loadCoursesState();
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to delete exercise.' : 'Erro ao eliminar exercício.'), 'error');
    }
  };

  const handleReviewEnrollment = async (enrollmentId: string, status: 'approved' | 'rejected') => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/courses/enrollments/${enrollmentId}/review`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || (isEn ? 'Failed to update enrollment.' : 'Erro ao atualizar inscrição.'));
      }
      const matched = enrollments.find((e) => e.id === enrollmentId);
      if (matched?.courseId && matched?.userId) {
        await syncCallRoomAccessForEnrollmentInFirestore({
          courseId: matched.courseId,
          studentUserId: matched.userId,
          status,
          enrollmentId,
        });
      }
      onNotify(
        status === 'approved'
          ? isEn ? 'Enrollment approved!' : 'Inscrição aprovada!'
          : isEn ? 'Enrollment declined.' : 'Inscrição recusada.',
        'success'
      );
      await loadCoursesState();
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Error.' : 'Erro.'), 'error');
    }
  };

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePaidCourse || aptSubmitting) return;
    const isManager = canManagePaidCourse(activePaidCourse);
    const asFormador = isManager && aptFormMode === 'formador';
    if (asFormador && aptTargetScope === 'selected' && aptInvitedUserIds.length === 0) {
      onNotify(isEn ? 'Select at least one approved student to invite.' : 'Selecione pelo menos um aluno aprovado para convocar.', 'error');
      return;
    }
    setAptSubmitting(true);
    try {
      const headers = await getAuthHeaders();
      const payload: Record<string, any> = {
        preferredDate: aptDate,
        preferredTime: aptTime,
        mode: aptMode,
        topic: aptTopic.trim(),
      };
      if (asFormador) {
        payload.initiatedByRole = 'formador';
        payload.targetScope = aptTargetScope;
        if (aptTargetScope === 'selected') {
          payload.invitedUserIds = aptInvitedUserIds;
        }
      }
      const res = await fetch(`/api/courses/paid/${activePaidCourse.id}/appointments`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || (isEn ? 'Failed to schedule session.' : 'Erro ao marcar audiência.'));
      setAptDate('');
      setAptTopic('');
      setAptInvitedUserIds([]);
      onNotify(
        asFormador
          ? isEn
            ? 'Session scheduled and confirmed for the selected students!'
            : 'Audiência convocada e confirmada para os alunos selecionados!'
          : isEn
          ? 'Session requested with the instructor!'
          : 'Audiência solicitada ao formador!',
        'success'
      );
      await loadCoursesState();
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to request session.' : 'Erro ao solicitar audiência.'), 'error');
    } finally {
      setAptSubmitting(false);
    }
  };

  const handleReviewAppointment = async (aptId: string, status: 'confirmed' | 'declined') => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/courses/appointments/${aptId}/review`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error(isEn ? 'Failed to update session.' : 'Falha ao atualizar audiência.');
      onNotify(
        status === 'confirmed'
          ? isEn ? 'Session confirmed!' : 'Audiência confirmada!'
          : isEn ? 'Session declined.' : 'Audiência recusada.',
        'success'
      );
      await loadCoursesState();
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Error.' : 'Erro.'), 'error');
    }
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header & Free/Paid Toggle */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#2d2d33] pb-6">
        <div>
          <h1
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-2xl sm:text-3xl font-bold text-white"
          >
            {isEn ? 'AllvaTronics Courses' : 'Cursos AllvaTronics'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex bg-[#16161a] border border-[#2d2d33] rounded-xl p-1 gap-1">
            <button
              type="button"
              onClick={() => setSubTab('free')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                subTab === 'free'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{isEn ? 'Free Courses' : 'Cursos Grátis'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('paid')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                subTab === 'paid'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>{isEn ? 'Paid Courses' : 'Cursos Pagos'}</span>
            </button>
          </div>

          {subTab === 'paid' && canCreatePaidCourses && (
            <button
              type="button"
              onClick={() => setCreateCourseOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Create Paid Course' : 'Criar Curso Pago'}</span>
            </button>
          )}
        </div>
      </div>

      {/* FREE COURSES */}
      {subTab === 'free' && (
        <div className="space-y-6">
          {!activeFreeCourse || !activeFreeLevel ? (
            <>
              {/* Technical Areas Filter synced with Chat groups */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedArea('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    selectedArea === 'all'
                      ? 'bg-white text-slate-900'
                      : 'bg-[#16161a] text-slate-300 border border-[#2d2d33] hover:text-white'
                  }`}
                >
                  {isEn ? 'All areas' : 'Todas as áreas'}
                </button>
                {areaOptions.map((area) => (
                  <button
                    key={area.id}
                    type="button"
                    onClick={() => setSelectedArea(area.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                      selectedArea === area.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#16161a] text-slate-300 border border-[#2d2d33] hover:text-white'
                    }`}
                  >
                    {area.label}
                  </button>
                ))}
              </div>

              {/* Clean Course Gallery Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredFreeCourses.map((course) => {
                  const coverSrc = COURSE_COVER_BY_AREA[course.areaId] || COURSE_COVER_BY_AREA.geral;
                  const areaLabel =
                    areaOptions.find((a) => a.id === course.areaId)?.label || course.areaId;
                  return (
                    <div
                      key={course.id}
                      className="rounded-2xl border border-[#2d2d33] bg-[#16161a] hover:border-emerald-500/55 overflow-hidden flex flex-col justify-between transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveFreeCourse(course);
                          setActiveFreeLevel(course.levels[0]);
                          setFreeStageTab('videos');
                          setQuizAnswers({});
                          setQuizSubmitted(false);
                          setSelectedFreeVideo(null);
                          setOpenBlocks({ 'block-0': true });
                        }}
                        className="w-full text-left cursor-pointer group"
                      >
                        <div className="aspect-video w-full bg-[#0e0f14] overflow-hidden relative">
                          <img
                            src={coverSrc}
                            alt={isEn ? course.titleEn : course.titlePt}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#16161a] via-[#16161a]/25 to-transparent" />
                          <div className="absolute bottom-2.5 left-4 right-4 text-[11px] font-semibold text-emerald-300">
                            {areaLabel}
                          </div>
                        </div>
                        <div className="px-5 pt-3 pb-3">
                          <h3 className="text-base font-bold text-white leading-snug group-hover:text-emerald-300 transition-colors">
                            {isEn ? course.titleEn : course.titlePt}
                          </h3>
                          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed line-clamp-2">
                            {isEn ? course.descriptionEn : course.descriptionPt}
                          </p>
                        </div>
                      </button>

                      <div className="px-5 pb-4 pt-2 border-t border-[#262630] space-y-1.5">
                        {course.levels.map((lvl) => {
                          const prog = freeProgress[`${course.id}::${lvl.id}`];
                          return (
                            <button
                              key={lvl.id}
                              type="button"
                              onClick={() => {
                                setActiveFreeCourse(course);
                                setActiveFreeLevel(lvl);
                                setFreeStageTab('videos');
                                setQuizAnswers({});
                                setQuizSubmitted(false);
                                setSelectedFreeVideo(null);
                                setOpenBlocks({ 'block-0': true });
                              }}
                              className="w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors bg-[#0f1016] text-slate-300 hover:bg-[#1e202b] hover:text-white"
                            >
                              <span className="truncate font-medium">
                                {isEn ? lvl.titleEn : lvl.titlePt}
                              </span>
                              {prog ? (
                                <span className="font-mono tabular-nums text-[11px] text-emerald-400 shrink-0">
                                  {prog.score}/{prog.totalQuestions}
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-500 shrink-0 tabular-nums">
                                  {lvl.quizzes.length}q
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredFreeCourses.length === 0 && (
                <div className="p-8 rounded-2xl bg-[#16161a] border border-[#2d2d33] text-sm text-slate-400 text-center">
                  {isEn
                    ? 'There are no free modules for this area yet. Select another area above.'
                    : 'Ainda não existem módulos grátis para esta área. Selecione outra área acima.'}
                </div>
              )}
            </>
          ) : (
            /* FOCUSED SINGLE COURSE VIEW (Other courses hidden, Back button at top) */
            <div className="space-y-5 max-w-5xl mx-auto">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveFreeCourse(null);
                    setActiveFreeLevel(null);
                    setSelectedFreeVideo(null);
                    setQuizAnswers({});
                    setQuizSubmitted(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#16161a] hover:bg-[#22222c] border border-[#2d2d33] text-slate-100 text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4 text-emerald-400" />
                  <span>{isEn ? 'Back to Courses' : 'Voltar aos Cursos'}</span>
                </button>

                {activeFreeCourse.levels.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeFreeCourse.levels.map((lvl, idx) => {
                      const isLvlActive = activeFreeLevel.id === lvl.id;
                      const prog = freeProgress[`${activeFreeCourse.id}::${lvl.id}`];
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => {
                            setActiveFreeLevel(lvl);
                            setQuizAnswers({});
                            setQuizSubmitted(false);
                            setSelectedFreeVideo(null);
                            setOpenBlocks({ 'block-0': true });
                          }}
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
                            isLvlActive
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#16161a] border border-[#2d2d33] text-slate-300 hover:text-white'
                          }`}
                        >
                          <span>{isEn ? `Level ${idx + 1}` : `Nível ${idx + 1}`}</span>
                          {prog && (
                            <span className="font-mono tabular-nums text-[10px] opacity-90">
                              {prog.score}/{prog.totalQuestions}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Course Banner + Sub-Tabs (Vídeos / Exercícios) */}
              <div className="rounded-2xl bg-[#16161a] border border-[#2d2d33] overflow-hidden">
                <div className="relative h-40 sm:h-52 w-full bg-[#0e0f14] overflow-hidden">
                  <img
                    src={COURSE_COVER_BY_AREA[activeFreeCourse.areaId] || COURSE_COVER_BY_AREA.geral}
                    alt={isEn ? activeFreeCourse.titleEn : activeFreeCourse.titlePt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#16161a] via-[#16161a]/50 to-transparent" />
                  <div className="absolute bottom-4 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div>
                      <div className="text-xs text-emerald-300 font-semibold">
                        <span>{isEn ? activeFreeCourse.titleEn : activeFreeCourse.titlePt}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{activeFreeLevel.durationLabel}</span>
                      </div>
                      <h2 className="text-lg sm:text-2xl font-bold text-white mt-0.5">
                        {isEn ? activeFreeLevel.titleEn : activeFreeLevel.titlePt}
                      </h2>
                    </div>
                  </div>
                </div>

                <div className="p-4 sm:px-5 sm:py-3.5 border-t border-[#262630] flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex bg-[#0f1016] border border-[#262630] rounded-xl p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => setFreeStageTab('videos')}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                        freeStageTab === 'videos'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Videos' : 'Vídeos'}</span>
                    </button>
                    {!isGuest && (
                      <button
                        type="button"
                        onClick={() => setFreeStageTab('exercises')}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                          freeStageTab === 'exercises'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>
                          {isEn
                            ? `Exercises (${activeFreeLevel.quizzes.length})`
                            : `Exercícios (${activeFreeLevel.quizzes.length})`}
                        </span>
                      </button>
                    )}
                  </div>

                  {isGuest && (
                    <button
                      type="button"
                      onClick={() => onRequireAuth?.()}
                      className="px-3.5 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-semibold cursor-pointer transition-colors"
                    >
                      {isEn ? 'Sign in for exercises & progress' : 'Inicie sessão para exercícios e progresso'}
                    </button>
                  )}
                </div>
              </div>

              {/* TAB 1: VIDEOS + SUGGESTIONS (AUTOMATICALLY MATCHING APP LANGUAGE) */}
              {(freeStageTab === 'videos' || isGuest) && (() => {
                const defaultId = isEn
                  ? activeFreeLevel.youtubeIdEn || activeFreeLevel.youtubeId
                  : activeFreeLevel.youtubeIdPt || activeFreeLevel.youtubeId;
                const defaultTitle = isEn
                  ? activeFreeLevel.youtubeTitleEn || activeFreeLevel.youtubeTitle
                  : activeFreeLevel.youtubeTitlePt || activeFreeLevel.youtubeTitle;
                const activeVideo = selectedFreeVideo || { id: defaultId, title: defaultTitle };
                const activeSuggestions = isEn
                  ? activeFreeLevel.suggestedVideosEn || []
                  : activeFreeLevel.suggestedVideosPt || [];
                const activeWatchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(activeVideo.id)}`;
                const embedSrc = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(activeVideo.id)}?rel=0&modestbranding=1&playsinline=1&autoplay=1`;
                const thumbUrl = `https://img.youtube.com/vi/${encodeURIComponent(activeVideo.id)}/hqdefault.jpg`;
                const useExternalInPreview = isPreviewIframeHost();

                return (
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-[#16161a] border border-[#2d2d33] overflow-hidden">
                      <div className="aspect-video w-full bg-black relative overflow-hidden">
                        {!useExternalInPreview && isPlayingFreeVideo ? (
                          <iframe
                            key={`${activeFreeLevel.id}-${activeVideo.id}-${language}-play`}
                            src={embedSrc}
                            title={activeVideo.title}
                            referrerPolicy="strict-origin-when-cross-origin"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="w-full h-full border-0"
                          />
                        ) : useExternalInPreview ? (
                          <a
                            href={activeWatchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={isEn ? `Watch on YouTube: ${activeVideo.title}` : `Assistir no YouTube: ${activeVideo.title}`}
                            className="group relative w-full h-full block cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-400"
                          >
                            <img
                              src={thumbUrl}
                              alt={activeVideo.title}
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (!img.dataset.fallback) {
                                  img.dataset.fallback = '1';
                                  img.src = `https://img.youtube.com/vi/${encodeURIComponent(activeVideo.id)}/mqdefault.jpg`;
                                } else {
                                  img.style.display = 'none';
                                }
                              }}
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/25 flex flex-col items-center justify-center p-4 gap-3">
                              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-emerald-500/95 group-hover:bg-emerald-400 text-slate-950 flex items-center justify-center shadow-2xl shadow-emerald-950/60 transition-transform duration-200 group-hover:scale-110">
                                <PlayCircle className="w-9 h-9 sm:w-11 sm:h-11 fill-slate-950/15" />
                              </div>
                              <div className="text-center max-w-md space-y-1.5">
                                <div className="text-xs sm:text-sm font-bold text-white drop-shadow line-clamp-2">
                                  {activeVideo.title}
                                </div>
                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/65 border border-emerald-400/40 text-[11px] font-semibold text-emerald-300">
                                  <span>{isEn ? 'Watch on YouTube' : 'Assistir no YouTube'}</span>
                                  <ExternalLink className="w-3 h-3" />
                                </div>
                                <div className="text-[10px] text-slate-300/85">
                                  {isEn
                                    ? 'Preview opens YouTube directly; published site plays inline.'
                                    : 'No preview abre direto no YouTube; no site real reproduz aqui.'}
                                </div>
                              </div>
                            </div>
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setIsPlayingFreeVideo(true)}
                            aria-label={isEn ? `Play video: ${activeVideo.title}` : `Reproduzir vídeo: ${activeVideo.title}`}
                            className="group relative w-full h-full block cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-400"
                          >
                            <img
                              src={thumbUrl}
                              alt={activeVideo.title}
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (!img.dataset.fallback) {
                                  img.dataset.fallback = '1';
                                  img.src = `https://img.youtube.com/vi/${encodeURIComponent(activeVideo.id)}/mqdefault.jpg`;
                                } else {
                                  img.style.display = 'none';
                                }
                              }}
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/25 flex flex-col items-center justify-center p-4 gap-3">
                              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-emerald-500/95 group-hover:bg-emerald-400 text-slate-950 flex items-center justify-center shadow-2xl shadow-emerald-950/60 transition-transform duration-200 group-hover:scale-110">
                                <PlayCircle className="w-9 h-9 sm:w-11 sm:h-11 fill-slate-950/15" />
                              </div>
                              <div className="text-center max-w-md">
                                <div className="text-xs sm:text-sm font-bold text-white drop-shadow line-clamp-2">
                                  {activeVideo.title}
                                </div>
                                <div className="text-[11px] font-medium text-emerald-300 mt-1">
                                  {isEn ? 'Tap to play lesson here' : 'Toque para reproduzir a aula aqui'}
                                </div>
                              </div>
                            </div>
                          </button>
                        )}
                      </div>
                      <div className="p-5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-emerald-400">
                            {activeVideo.title}
                          </span>
                          <div className="flex items-center gap-3">
                            {!useExternalInPreview && isPlayingFreeVideo && (
                              <button
                                type="button"
                                onClick={() => setIsPlayingFreeVideo(false)}
                                className="text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                              >
                                {isEn ? 'Show cover' : 'Mostrar capa'}
                              </button>
                            )}
                            {selectedFreeVideo && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedFreeVideo(null);
                                  setIsPlayingFreeVideo(false);
                                }}
                                className="text-xs font-semibold text-indigo-300 hover:text-indigo-200 cursor-pointer"
                              >
                                {isEn ? 'Back to main lesson' : 'Voltar à aula principal'}
                              </button>
                            )}
                            <a
                              href={activeWatchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-medium text-slate-400 hover:text-slate-200 underline underline-offset-2"
                            >
                              {isEn ? 'Open on YouTube' : 'Abrir no YouTube'}
                            </a>
                          </div>
                        </div>
                        <p className="text-sm text-slate-300 leading-relaxed">
                          {isEn ? activeFreeLevel.summaryEn : activeFreeLevel.summaryPt}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#16161a] border border-indigo-500/35 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <ListVideo className="w-4 h-4 text-indigo-400" />
                          <span>
                            {isEn
                              ? 'More video suggestions'
                              : 'Outras sugestões de vídeo'}
                          </span>
                        </h3>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedFreeVideo(null)}
                          className={`px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold transition-colors cursor-pointer ${
                            !selectedFreeVideo
                              ? 'bg-emerald-600/15 border-emerald-500/50 text-white'
                              : 'bg-[#0f1016] border-[#262630] text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <span className="line-clamp-2">{defaultTitle}</span>
                        </button>

                        {activeSuggestions.map((sv) => {
                          const isActiveVid = selectedFreeVideo?.id === sv.id;
                          return (
                            <button
                              key={`${language}-${sv.id}`}
                              type="button"
                              onClick={() =>
                                setSelectedFreeVideo({ id: sv.id, title: sv.title })
                              }
                              className={`px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold transition-colors cursor-pointer ${
                                isActiveVid
                                  ? 'bg-indigo-600/20 border-indigo-500 text-white'
                                  : 'bg-[#0f1016] border-[#262630] text-slate-300 hover:border-indigo-400/50'
                              }`}
                            >
                              <span className="line-clamp-2">{sv.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* TAB 2: EXERCISES ONLY — Organized into expandable grouped blocks (1-3, 4-5, 6-7) */}
              {!isGuest && freeStageTab === 'exercises' && (() => {
                const quizzes = activeFreeLevel.quizzes;
                const blocks: Array<{ key: string; title: string; items: Array<{ q: typeof quizzes[0]; globalIdx: number }> }> = [];
                if (quizzes.length <= 7) {
                  const ranges = [
                    [0, 3],
                    [3, 5],
                    [5, quizzes.length],
                  ];
                  ranges.forEach(([start, end], bIdx) => {
                    if (start >= quizzes.length) return;
                    const slice = quizzes.slice(start, Math.min(end, quizzes.length));
                    if (slice.length === 0) return;
                    blocks.push({
                      key: `block-${bIdx}`,
                      title: isEn
                        ? `Block ${bIdx + 1} · Questions ${start + 1}–${start + slice.length}`
                        : `Bloco ${bIdx + 1} · Exercícios ${start + 1}–${start + slice.length}`,
                      items: slice.map((q, i) => ({ q, globalIdx: start + i })),
                    });
                  });
                } else {
                  let start = 0;
                  let bIdx = 0;
                  while (start < quizzes.length) {
                    const size = bIdx === 0 ? 3 : 2;
                    const slice = quizzes.slice(start, start + size);
                    blocks.push({
                      key: `block-${bIdx}`,
                      title: isEn
                        ? `Block ${bIdx + 1} · Questions ${start + 1}–${start + slice.length}`
                        : `Bloco ${bIdx + 1} · Exercícios ${start + 1}–${start + slice.length}`,
                      items: slice.map((q, i) => ({ q, globalIdx: start + i })),
                    });
                    start += size;
                    bIdx += 1;
                  }
                }

                const totalAnswered = Object.keys(quizAnswers).length;
                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                      <div>
                        <h3 className="text-base font-bold text-white">
                          {isEn ? 'Level Quiz & Exercises' : 'Exercícios & Quiz do Nível'}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                          {isEn
                            ? `${totalAnswered} of ${quizzes.length} answered · Grouped in ${blocks.length} blocks`
                            : `${totalAnswered} de ${quizzes.length} respondidas · Organizado em ${blocks.length} blocos`}
                        </p>
                      </div>
                      {quizSubmitted && (
                        <button
                          type="button"
                          onClick={() => {
                            setQuizAnswers({});
                            setQuizSubmitted(false);
                            setOpenBlocks({ 'block-0': true });
                          }}
                          className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                        >
                          {isEn ? 'Retry quiz' : 'Refazer quiz'}
                        </button>
                      )}
                    </div>

                    <div className="space-y-3">
                      {blocks.map((block) => {
                        const isOpen = Boolean(openBlocks[block.key]);
                        const blockAnswered = block.items.filter(
                          (item) => quizAnswers[item.q.id] !== undefined
                        ).length;
                        const blockCorrect = quizSubmitted
                          ? block.items.filter(
                              (item) => quizAnswers[item.q.id] === item.q.correctIndex
                            ).length
                          : 0;

                        return (
                          <div
                            key={block.key}
                            className="rounded-2xl bg-[#16161a] border border-[#2d2d33] overflow-hidden"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setOpenBlocks((prev) => ({
                                  ...prev,
                                  [block.key]: !prev[block.key],
                                }))
                              }
                              aria-expanded={isOpen}
                              className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#1c1c24] transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-white">{block.title}</div>
                                <div className="text-xs text-slate-400 tabular-nums mt-0.5">
                                  {quizSubmitted
                                    ? `${blockCorrect}/${block.items.length} ${isEn ? 'correct' : 'corretas'}`
                                    : `${blockAnswered}/${block.items.length} ${isEn ? 'answered' : 'respondidas'}`}
                                </div>
                              </div>
                              {isOpen ? (
                                <ChevronUp className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                              )}
                            </button>

                            {isOpen && (
                              <div className="px-5 pb-5 pt-3 border-t border-[#262630] space-y-5">
                                {block.items.map(({ q, globalIdx }) => {
                                  const selected = quizAnswers[q.id];
                                  return (
                                    <div key={q.id} className="space-y-2.5">
                                      <p className="text-sm font-semibold text-slate-100">
                                        {globalIdx + 1}. {q.question}
                                      </p>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {q.options.map((opt, optIdx) => {
                                          const isChosen = selected === optIdx;
                                          const isCorrect = optIdx === q.correctIndex;
                                          let style =
                                            'bg-[#0f1016] border-[#262630] text-slate-200 hover:border-slate-500';
                                          if (quizSubmitted) {
                                            if (isCorrect) {
                                              style =
                                                'bg-emerald-500/15 border-emerald-500 text-emerald-200';
                                            } else if (isChosen && !isCorrect) {
                                              style = 'bg-rose-500/15 border-rose-500 text-rose-200';
                                            }
                                          } else if (isChosen) {
                                            style = 'bg-indigo-600/25 border-indigo-400 text-white';
                                          }

                                          return (
                                            <button
                                              key={optIdx}
                                              type="button"
                                              disabled={quizSubmitted}
                                              onClick={() =>
                                                setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                                              }
                                              className={`text-left px-3.5 py-2.5 rounded-xl border text-xs transition-colors cursor-pointer disabled:cursor-default ${style}`}
                                            >
                                              {opt}
                                            </button>
                                          );
                                        })}
                                      </div>
                                      {quizSubmitted && q.explanation && (
                                        <p className="text-xs text-slate-400 pl-1">
                                          Explicação: {q.explanation}
                                        </p>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {!quizSubmitted && (
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={handleSubmitQuiz}
                          disabled={totalAnswered < quizzes.length}
                          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-semibold cursor-pointer transition-colors"
                        >
                          {isEn ? 'Check Answers & Save Progress' : 'Verificar Respostas e Guardar'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* PAID COURSES */}
      {subTab === 'paid' && (
        <div className="space-y-6">
          {!activePaidCourse ? (
            <>
              {loading ? (
                <div className="p-10 text-center text-slate-400 text-sm">A carregar cursos…</div>
              ) : paidCourses.length === 0 ? (
                <div className="p-10 rounded-2xl bg-[#16161a] border border-[#2d2d33] text-center space-y-2">
                  <GraduationCap className="w-8 h-8 text-indigo-400 mx-auto" />
                  <p className="text-sm font-semibold text-white">
                    Nenhum curso pago publicado ainda
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {paidCourses.map((course) => {
                    const enrollment = getEnrollmentForCourse(course.id);
                    const unlocked = hasUnlockedPaidCourse(course);
                    const coverSrc =
                      course.coverImageUrl ||
                      COURSE_COVER_BY_AREA[course.areaId] ||
                      COURSE_COVER_BY_AREA.geral;
                    return (
                      <div
                        key={course.id}
                        className="rounded-2xl bg-[#16161a] border border-[#2d2d33] overflow-hidden flex flex-col justify-between hover:border-indigo-500/50 transition-colors"
                      >
                        <div>
                          <div className="aspect-video w-full bg-[#0f1016] overflow-hidden relative">
                            <img
                              src={coverSrc}
                              alt={course.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#16161a] via-transparent to-transparent" />
                          </div>

                          <div className="p-5 pt-3 space-y-2.5">
                            <div className="text-xs text-indigo-300 font-medium">
                              {course.areaLabel} · {course.levelLabel} · {course.durationLabel}
                            </div>
                            <h3 className="text-base font-bold text-white leading-snug">
                              {course.title}
                            </h3>
                            <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
                              {course.description}
                            </p>
                            <div className="pt-1 flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-[#0f1016] border border-[#2d2d33] overflow-hidden flex items-center justify-center shrink-0">
                                {course.trainerPhotoUrl ? (
                                  <img
                                    src={course.trainerPhotoUrl}
                                    alt={course.trainerName}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <User className="w-3.5 h-3.5 text-slate-400" />
                                )}
                              </div>
                              <div className="text-xs text-slate-300 truncate">
                                Formador:{' '}
                                <span className="font-semibold text-white">
                                  {course.trainerName}
                                </span>
                              </div>
                            </div>
                            <div className="text-xs text-slate-500">
                              {course.videos.length} vídeo(s) · {course.exercises.length} exercício(s)
                            </div>
                          </div>
                        </div>

                        <div className="px-5 pb-5 pt-3 border-t border-[#262630] space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-base font-mono tabular-nums font-bold text-emerald-400">
                              {formatKZ(course.priceKz)}
                            </span>
                            {unlocked ? (
                              <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {canManagePaidCourse(course) ? 'Gestor' : 'Desbloqueado'}
                              </span>
                            ) : enrollment?.status === 'pending' ? (
                              <span className="text-xs font-semibold text-amber-300 flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                Aguardando aprovação
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400 flex items-center gap-1">
                                <Lock className="w-3.5 h-3.5" />
                                Requer fatura
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {unlocked ? (
                              <button
                                type="button"
                                onClick={() => setActivePaidCourseId(course.id)}
                                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                              >
                                Entrar no Curso
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEnrollModalCourse(course);
                                  setEnrollName(displayName || me.displayName || '');
                                  setLastCourseInvoice(null);
                                }}
                                className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                              >
                                {enrollment?.status === 'pending'
                                  ? 'Emitir Nova Fatura'
                                  : 'Inscrever-se (Emitir Fatura)'}
                              </button>
                            )}

                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCourse(course.id)}
                                title="Apagar curso (Super Admin)"
                                className="p-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            /* INSIDE UNLOCKED PAID COURSE */
            <div className="space-y-6">
              <div className="rounded-2xl bg-[#16161a] border border-[#2d2d33] overflow-hidden">
                {activePaidCourse.coverImageUrl && (
                  <div className="h-40 sm:h-52 w-full bg-[#0f1016] overflow-hidden relative">
                    <img
                      src={activePaidCourse.coverImageUrl}
                      alt={activePaidCourse.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#16161a] via-[#16161a]/30 to-transparent" />
                  </div>
                )}
                <div className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-full bg-[#0f1016] border border-[#2d2d33] overflow-hidden flex items-center justify-center shrink-0">
                      {activePaidCourse.trainerPhotoUrl ? (
                        <img
                          src={activePaidCourse.trainerPhotoUrl}
                          alt={activePaidCourse.trainerName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-5 h-5 text-emerald-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setActivePaidCourseId(null)}
                        className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 mb-1 cursor-pointer"
                      >
                        ← Voltar aos cursos pagos
                      </button>
                      <h2 className="text-xl sm:text-2xl font-bold text-white truncate">
                        {activePaidCourse.title}
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Formador: {activePaidCourse.trainerName} · {activePaidCourse.areaLabel} · {activePaidCourse.durationLabel}
                      </p>
                    </div>
                  </div>

                {/* Live Call & Video Conference Launch Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCall({
                        courseId: activePaidCourse.id,
                        courseTitle: activePaidCourse.title,
                        mode: 'voz',
                      })
                    }
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>Chamada de Voz</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCall({
                        courseId: activePaidCourse.id,
                        courseTitle: activePaidCourse.title,
                        mode: 'video',
                      })
                    }
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Chamada de Vídeo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCall({
                        courseId: activePaidCourse.id,
                        courseTitle: activePaidCourse.title,
                        mode: 'conferencia',
                      })
                    }
                    className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Videoconferência</span>
                  </button>
                </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left: Trainer Videos & Exercises */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="rounded-2xl bg-[#16161a] border border-[#2d2d33] p-5 space-y-4">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <PlayCircle className="w-4 h-4 text-emerald-400" />
                      <span>
                        {isEn
                          ? `Trainer Videos (${activePaidCourse.videos.length})`
                          : `Vídeos do Formador (${activePaidCourse.videos.length})`}
                      </span>
                    </h3>
                    {activePaidCourse.videos.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        {isEn
                          ? 'The trainer has not published any videos for this course yet.'
                          : 'O formador ainda não publicou vídeos neste curso.'}
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {activePaidCourse.videos.map((v) => {
                          const ytId = extractYoutubeId(v.videoUrl);
                          const ytEmbed = toYoutubeEmbedUrl(v.videoUrl);
                          const ytWatchUrl = ytId ? `https://www.youtube.com/watch?v=${encodeURIComponent(ytId)}` : v.videoUrl;
                          const isPaidPlaying = playingPaidVideoId === v.id;
                          const useExternalInPreview = isPreviewIframeHost();
                          return (
                            <div
                              key={v.id}
                              className="rounded-xl bg-[#0f1016] border border-[#262630] overflow-hidden"
                            >
                              {ytEmbed && ytId ? (
                                <div className="aspect-video w-full bg-black relative overflow-hidden">
                                  {!useExternalInPreview && isPaidPlaying ? (
                                    <iframe
                                      src={ytEmbed}
                                      title={v.title}
                                      referrerPolicy="strict-origin-when-cross-origin"
                                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                      allowFullScreen
                                      className="w-full h-full border-0"
                                    />
                                  ) : useExternalInPreview ? (
                                    <a
                                      href={ytWatchUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="group relative w-full h-full block cursor-pointer"
                                    >
                                      <img
                                        src={`https://img.youtube.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg`}
                                        alt={v.title}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                      />
                                      <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-2 p-3">
                                        <div className="w-14 h-14 rounded-full bg-emerald-500/95 group-hover:bg-emerald-400 text-slate-950 flex items-center justify-center shadow-xl">
                                          <PlayCircle className="w-8 h-8" />
                                        </div>
                                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/65 border border-emerald-400/40 text-[11px] font-semibold text-emerald-300">
                                          <span>{isEn ? 'Watch on YouTube' : 'Assistir no YouTube'}</span>
                                          <ExternalLink className="w-3 h-3" />
                                        </div>
                                      </div>
                                    </a>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setPlayingPaidVideoId(v.id)}
                                      className="group relative w-full h-full block cursor-pointer"
                                    >
                                      <img
                                        src={`https://img.youtube.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg`}
                                        alt={v.title}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                      />
                                      <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                                        <div className="w-14 h-14 rounded-full bg-emerald-500/95 group-hover:bg-emerald-400 text-slate-950 flex items-center justify-center shadow-xl">
                                          <PlayCircle className="w-8 h-8" />
                                        </div>
                                      </div>
                                    </button>
                                  )}
                                </div>
                              ) : v.videoUrl ? (
                                <video
                                  src={v.videoUrl}
                                  controls
                                  playsInline
                                  className="w-full max-h-[360px] bg-black"
                                />
                              ) : null}
                              <div className="p-3.5 flex items-start justify-between gap-3">
                                <div>
                                  <div className="text-sm font-semibold text-white">{v.title}</div>
                                  {v.description && (
                                    <p className="text-xs text-slate-400 mt-0.5">{v.description}</p>
                                  )}
                                  <div className="text-[11px] text-slate-500 mt-1">
                                    {isEn ? 'By' : 'Por'} {v.addedByName} {v.durationLabel ? `· ${v.durationLabel}` : ''}
                                  </div>
                                </div>
                                {isSuperAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteVideo(activePaidCourse.id, v.id)}
                                    title={isEn ? 'Delete video (Super Admin)' : 'Apagar vídeo (Super Admin)'}
                                    className="p-2 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer shrink-0"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {canManagePaidCourse(activePaidCourse) && (
                      <form
                        onSubmit={handleAddVideo}
                        className="pt-4 border-t border-[#262630] space-y-2.5"
                      >
                        <div className="text-xs font-semibold text-emerald-400">
                          {isEn
                            ? 'Add Video to Course (URL or Device Storage)'
                            : 'Adicionar Vídeo ao Curso (URL ou Armazenamento do Telemóvel/PC)'}
                        </div>
                        <input
                          type="text"
                          value={vidTitle}
                          onChange={(e) => setVidTitle(e.target.value)}
                          placeholder={isEn ? 'Video lesson title *' : 'Título da aula em vídeo *'}
                          required
                          className="w-full bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={vidUrl}
                            onChange={(e) => setVidUrl(e.target.value)}
                            placeholder={
                              isEn
                                ? 'YouTube URL, MP4, or upload from device *'
                                : 'URL YouTube, MP4 ou carregue vídeo do dispositivo *'
                            }
                            required
                            className="flex-1 min-w-[200px] bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                          />
                          <input
                            ref={videoUploadInputRef}
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime,video/*"
                            onChange={handleUploadCourseVideoFile}
                            className="hidden"
                          />
                          <button
                            type="button"
                            disabled={uploadingVideoFile}
                            onClick={() => videoUploadInputRef.current?.click()}
                            className="px-3.5 py-2 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-500/45 text-indigo-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                          >
                            {uploadingVideoFile ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {uploadingVideoFile
                                ? isEn
                                  ? 'Uploading…'
                                  : 'A enviar…'
                                : isEn
                                  ? 'Upload from Device'
                                  : 'Carregar do Telemóvel'}
                            </span>
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={vidDesc}
                            onChange={(e) => setVidDesc(e.target.value)}
                            placeholder={isEn ? 'Optional summary' : 'Resumo opcional'}
                            className="bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                          />
                          <input
                            type="text"
                            value={vidDuration}
                            onChange={(e) => setVidDuration(e.target.value)}
                            placeholder={isEn ? 'Duration (e.g. 22 min)' : 'Duração (ex: 22 min)'}
                            className="bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={addingVideo || uploadingVideoFile}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                        >
                          {addingVideo
                            ? isEn
                              ? 'Saving…'
                              : 'A guardar…'
                            : isEn
                              ? 'Publish Video'
                              : 'Publicar Vídeo'}
                        </button>
                      </form>
                    )}
                  </div>

                  <div className="rounded-2xl bg-[#16161a] border border-[#2d2d33] p-5 space-y-4">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-indigo-400" />
                      <span>
                        {isEn
                          ? `Trainer Exercises (${activePaidCourse.exercises.length})`
                          : `Exercícios do Formador (${activePaidCourse.exercises.length})`}
                      </span>
                    </h3>
                    {activePaidCourse.exercises.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        {isEn
                          ? 'No exercises have been published for this course yet.'
                          : 'Ainda não há exercícios publicados neste curso.'}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {activePaidCourse.exercises.map((ex) => (
                          <div
                            key={ex.id}
                            className="p-4 rounded-xl bg-[#0f1016] border border-[#262630] flex items-start justify-between gap-3"
                          >
                            <div>
                              <div className="text-sm font-semibold text-white">{ex.title}</div>
                              <p className="text-xs text-slate-300 mt-1 whitespace-pre-line leading-relaxed">
                                {ex.prompt}
                              </p>
                              <div className="text-[11px] text-slate-500 mt-1.5">
                                {isEn ? 'Posted by' : 'Deixado por'} {ex.addedByName}
                              </div>
                            </div>
                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => handleDeleteExercise(activePaidCourse.id, ex.id)}
                                title="Apagar exercício (Super Admin)"
                                className="p-2 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {canManagePaidCourse(activePaidCourse) && (
                      <form
                        onSubmit={handleAddExercise}
                        className="pt-4 border-t border-[#262630] space-y-2.5"
                      >
                        <div className="text-xs font-semibold text-indigo-300">
                          Adicionar Exercício Prático
                        </div>
                        <input
                          type="text"
                          value={exTitle}
                          onChange={(e) => setExTitle(e.target.value)}
                          placeholder="Título do exercício *"
                          required
                          className="w-full bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                        />
                        <textarea
                          rows={3}
                          value={exPrompt}
                          onChange={(e) => setExPrompt(e.target.value)}
                          placeholder="Enunciado, circuito ou desafio prático *"
                          required
                          className="w-full bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                        />
                        <button
                          type="submit"
                          disabled={addingExercise}
                          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          {addingExercise ? 'A guardar…' : 'Publicar Exercício'}
                        </button>
                      </form>
                    )}
                  </div>
                </div>

                {/* Right: Book Audience / Formador Convocation + Student Profiles & Payments (Trainer/Super Admin ONLY) */}
                <div className="lg:col-span-5 space-y-6">
                  {(() => {
                    const isCourseManager = canManagePaidCourse(activePaidCourse);
                    const courseStudents = enrolledStudentsByCourse[activePaidCourse.id] || [];
                    const approvedStudents = courseStudents.filter((s) => s.status === 'approved');

                    return (
                      <>
                        <div className="rounded-2xl bg-[#16161a] border border-[#2d2d33] p-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-white flex items-center gap-2">
                              <Calendar className="w-4 h-4 text-emerald-400" />
                              <span>
                                {isCourseManager
                                  ? 'Audiências & Convocatórias'
                                  : 'Marcar Audiência com o Formador'}
                              </span>
                            </h3>
                            {isCourseManager && (
                              <div className="inline-flex bg-[#0f1016] border border-[#262630] rounded-lg p-0.5 text-[11px]">
                                <button
                                  type="button"
                                  onClick={() => setAptFormMode('formador')}
                                  className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                                    aptFormMode === 'formador'
                                      ? 'bg-indigo-600 text-white'
                                      : 'text-slate-400 hover:text-white'
                                  }`}
                                >
                                  Convocar Alunos
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAptFormMode('student')}
                                  className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                                    aptFormMode === 'student'
                                      ? 'bg-emerald-600 text-white'
                                      : 'text-slate-400 hover:text-white'
                                  }`}
                                >
                                  Individual
                                </button>
                              </div>
                            )}
                          </div>

                          <form onSubmit={handleBookAppointment} className="space-y-3">
                            {isCourseManager && aptFormMode === 'formador' && (
                              <div className="p-3 rounded-xl bg-[#0f1016] border border-indigo-500/30 space-y-2.5">
                                <div className="text-[11px] font-semibold text-indigo-300">
                                  Participantes da Audiência (Formador)
                                </div>
                                <div className="flex items-center gap-2 text-xs">
                                  <button
                                    type="button"
                                    onClick={() => setAptTargetScope('all')}
                                    className={`flex-1 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                                      aptTargetScope === 'all'
                                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                                        : 'bg-[#16161c] border-[#262630] text-slate-400'
                                    }`}
                                  >
                                    Todos os Alunos ({approvedStudents.length})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setAptTargetScope('selected')}
                                    className={`flex-1 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                                      aptTargetScope === 'selected'
                                        ? 'bg-indigo-600/25 border-indigo-500 text-indigo-200'
                                        : 'bg-[#16161c] border-[#262630] text-slate-400'
                                    }`}
                                  >
                                    Selecionar Alunos
                                  </button>
                                </div>

                                {aptTargetScope === 'selected' && (
                                  <div className="max-h-36 overflow-y-auto space-y-1.5 pt-1 custom-scrollbar">
                                    {approvedStudents.length === 0 ? (
                                      <p className="text-[11px] text-slate-500">
                                        Ainda não existem alunos aprovados para selecionar.
                                      </p>
                                    ) : (
                                      approvedStudents.map((st) => {
                                        const checked = aptInvitedUserIds.includes(st.userId);
                                        return (
                                          <label
                                            key={st.userId}
                                            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-[#191923] text-xs text-slate-200 cursor-pointer"
                                          >
                                            <input
                                              type="checkbox"
                                              checked={checked}
                                              onChange={(e) => {
                                                setAptInvitedUserIds((prev) =>
                                                  e.target.checked
                                                    ? [...prev, st.userId]
                                                    : prev.filter((id) => id !== st.userId)
                                                );
                                              }}
                                            />
                                            <span className="truncate font-medium">
                                              {st.displayName}
                                            </span>
                                            <span className="text-[10px] text-slate-500 truncate ml-auto">
                                              {st.email}
                                            </span>
                                          </label>
                                        );
                                      })
                                    )}
                                  </div>
                                )}
                              </div>
                            )}

                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="date"
                                value={aptDate}
                                onChange={(e) => setAptDate(e.target.value)}
                                required
                                className="bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                              />
                              <input
                                type="time"
                                value={aptTime}
                                onChange={(e) => setAptTime(e.target.value)}
                                required
                                className="bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                              />
                            </div>
                            <select
                              value={aptMode}
                              onChange={(e) => setAptMode(e.target.value as any)}
                              className="w-full bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                            >
                              <option value="video">Chamada de Vídeo</option>
                              <option value="voz">Chamada de Voz</option>
                              <option value="conferencia">Videoconferência em Grupo</option>
                            </select>
                            <textarea
                              rows={2}
                              value={aptTopic}
                              onChange={(e) => setAptTopic(e.target.value)}
                              placeholder="Assunto / pauta da audiência *"
                              required
                              className="w-full bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                            />
                            <button
                              type="submit"
                              disabled={aptSubmitting}
                              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                            >
                              {aptSubmitting
                                ? 'A enviar…'
                                : isCourseManager && aptFormMode === 'formador'
                                  ? 'Convocar Audiência'
                                  : 'Solicitar Audiência'}
                            </button>
                          </form>

                          <div className="pt-3 border-t border-[#262630] space-y-2">
                            {appointments
                              .filter((a) => a.courseId === activePaidCourse.id)
                              .map((apt) => (
                                <div
                                  key={apt.id}
                                  className="p-3 rounded-xl bg-[#0f1016] border border-[#262630] space-y-1.5 text-xs"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-white">
                                      {apt.preferredDate} · {apt.preferredTime}
                                    </span>
                                    <span
                                      className={
                                        apt.status === 'confirmed'
                                          ? 'text-emerald-400 font-semibold'
                                          : apt.status === 'declined'
                                            ? 'text-rose-400 font-semibold'
                                            : 'text-amber-300 font-semibold'
                                      }
                                    >
                                      {apt.status === 'confirmed'
                                        ? 'Confirmada'
                                        : apt.status === 'declined'
                                          ? 'Recusada'
                                          : 'Pendente'}
                                    </span>
                                  </div>
                                  <div className="text-slate-400">
                                    {apt.studentName} · {apt.mode}
                                  </div>
                                  {apt.initiatedByRole === 'formador' && (
                                    <div className="text-[11px] text-indigo-300">
                                      {apt.targetScope === 'all'
                                        ? 'Convocatória do Formador · Todos os alunos inscritos'
                                        : `Convocatória do Formador · ${
                                            (apt.invitedNames || []).join(', ') || 'Alunos selecionados'
                                          }`}
                                    </div>
                                  )}
                                  <div className="text-slate-300">{apt.topic}</div>
                                  {apt.status === 'confirmed' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setActiveCall({
                                          courseId: activePaidCourse.id,
                                          courseTitle: activePaidCourse.title,
                                          mode: apt.mode,
                                        })
                                      }
                                      className="mt-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <Video className="w-3.5 h-3.5" />
                                      <span>Entrar na Sala</span>
                                    </button>
                                  )}
                                  {isCourseManager && apt.status === 'requested' && (
                                    <div className="flex gap-2 pt-1">
                                      <button
                                        type="button"
                                        onClick={() => handleReviewAppointment(apt.id, 'confirmed')}
                                        className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer"
                                      >
                                        Confirmar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleReviewAppointment(apt.id, 'declined')}
                                        className="px-2.5 py-1 rounded bg-rose-600/80 text-white font-semibold cursor-pointer"
                                      >
                                        Recusar
                                      </button>
                                    </div>
                                  )}
                                </div>
                              ))}
                          </div>
                        </div>

                        {isCourseManager && (
                          <>
                            {/* Enrolled Students & Profiles (ONLY course's Formador & Super Admin) */}
                            <div className="rounded-2xl bg-[#16161a] border border-indigo-500/30 p-5 space-y-3">
                              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                <Users className="w-4 h-4 text-indigo-400" />
                                <span>
                                  Lista de Alunos & Perfis ({courseStudents.length})
                                </span>
                              </h3>
                              {courseStudents.length === 0 ? (
                                <p className="text-xs text-slate-400">
                                  Nenhum aluno inscrito neste curso ainda.
                                </p>
                              ) : (
                                <div className="space-y-2.5 max-h-72 overflow-y-auto custom-scrollbar">
                                  {courseStudents.map((st) => (
                                    <div
                                      key={st.enrollmentId}
                                      className="p-3 rounded-xl bg-[#0f1016] border border-[#262630] flex items-start gap-3 text-xs"
                                    >
                                      <div className="w-10 h-10 rounded-full bg-[#16161e] border border-[#2d2d39] overflow-hidden flex items-center justify-center shrink-0">
                                        {st.photoDataUrl ? (
                                          <img
                                            src={st.photoDataUrl}
                                            alt={st.displayName}
                                            referrerPolicy="no-referrer"
                                            className="w-full h-full object-cover"
                                          />
                                        ) : (
                                          <User className="w-4 h-4 text-slate-400" />
                                        )}
                                      </div>
                                      <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="font-semibold text-white truncate">
                                            {st.displayName}
                                          </span>
                                          <span
                                            className={`text-[10px] font-bold uppercase ${
                                              st.status === 'approved'
                                                ? 'text-emerald-400'
                                                : st.status === 'rejected'
                                                  ? 'text-rose-400'
                                                  : 'text-amber-300'
                                            }`}
                                          >
                                            {st.status === 'approved'
                                              ? isEn
                                                ? 'Active'
                                                : 'Ativo'
                                              : st.status === 'rejected'
                                                ? isEn
                                                  ? 'Rejected'
                                                  : 'Recusado'
                                                : isEn
                                                  ? 'Pending'
                                                  : 'Pendente'}
                                          </span>
                                        </div>
                                        <div className="text-[11px] text-slate-400 truncate">
                                          {st.email} · {st.phone} · {st.province}
                                        </div>
                                        {st.bio && (
                                          <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                                            {st.bio}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Payments List (ONLY course's Formador & Super Admin) */}
                            <div className="rounded-2xl bg-[#16161a] border border-emerald-500/30 p-5 space-y-3">
                              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                                <span>Lista de Pagamentos & Inscrições</span>
                              </h3>
                              {enrollments.filter((e) => e.courseId === activePaidCourse.id).length ===
                              0 ? (
                                <p className="text-xs text-slate-400">
                                  Nenhum pagamento ou fatura emitida ainda.
                                </p>
                              ) : (
                                <div className="space-y-2.5">
                                  {enrollments
                                    .filter((e) => e.courseId === activePaidCourse.id)
                                    .map((enr) => (
                                      <div
                                        key={enr.id}
                                        className="p-3 rounded-xl bg-[#0f1016] border border-[#262630] space-y-1.5 text-xs"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="font-semibold text-white truncate">
                                            {enr.userName}
                                          </span>
                                          <span className="font-mono text-emerald-400 shrink-0">
                                            {enr.invoiceNumber}
                                          </span>
                                        </div>
                                        <div className="text-slate-400">
                                          {enr.userEmail} · {enr.userPhone} · {enr.province}
                                        </div>
                                        <div className="text-[11px] font-mono text-slate-300">
                                          {formatKZ(enr.amountKz)} ·{' '}
                                          {enr.paymentMethod === 'express'
                                            ? 'Multicaixa Express'
                                            : enr.paymentMethod === 'iban_atlantico'
                                              ? 'IBAN Atlântico'
                                              : 'IBAN BAI'}
                                        </div>
                                        <div className="flex items-center justify-between pt-1">
                                          <span
                                            className={
                                              enr.status === 'approved'
                                                ? 'text-emerald-400 font-semibold'
                                                : enr.status === 'rejected'
                                                  ? 'text-rose-400 font-semibold'
                                                  : 'text-amber-300 font-semibold'
                                            }
                                          >
                                            {enr.status === 'approved'
                                              ? 'Pago & Aprovado'
                                              : enr.status === 'rejected'
                                                ? 'Recusado'
                                                : 'Aguardando pagamento'}
                                          </span>
                                          {enr.status === 'pending' && (
                                            <div className="flex gap-1.5">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  handleReviewEnrollment(enr.id, 'approved')
                                                }
                                                className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer"
                                              >
                                                Aprovar
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  handleReviewEnrollment(enr.id, 'rejected')
                                                }
                                                className="px-2.5 py-1 rounded bg-rose-600/80 text-white font-semibold cursor-pointer"
                                              >
                                                Recusar
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                </div>
                              )}
                            </div>
                          </>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Enroll & Generate Course Invoice PDF Modal */}
      <AnimatePresence>
        {enrollModalCourse && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setEnrollModalCourse(null)}
          >
            <motion.div
              initial={{ scale: 0.96, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-[#16161c] border border-[#2d2d38] p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">Inscrição em Curso Pago</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {enrollModalCourse.title} · Formador: {enrollModalCourse.trainerName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEnrollModalCourse(null)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {lastCourseInvoice ? (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/40 space-y-3">
                  <div className="text-sm font-bold text-emerald-300">
                    Fatura {lastCourseInvoice.invoiceNumber} Emitida
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    A fatura PDF foi descarregada com a coordenada bancária selecionada. Assim que o Super Admin ou Formador confirmar o pagamento, o acesso será desbloqueado automaticamente.
                  </p>
                  <button
                    type="button"
                    onClick={() => generateInvoicePdf(lastCourseInvoice, bankSettings)}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>Descarregar Fatura PDF Novamente</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleEnrollSubmit} className="space-y-3">
                  <div className="p-3 rounded-xl bg-[#0f1016] border border-[#262630] flex items-center justify-between text-xs">
                    <span className="text-slate-400">Valor do curso</span>
                    <span className="font-mono tabular-nums font-bold text-emerald-400 text-sm">
                      {formatKZ(enrollModalCourse.priceKz)}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={enrollName}
                    onChange={(e) => setEnrollName(e.target.value)}
                    placeholder="Nome completo *"
                    required
                    className="w-full bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="tel"
                      value={enrollPhone}
                      onChange={(e) => setEnrollPhone(e.target.value)}
                      placeholder="+244 9xx xxx xxx *"
                      required
                      className="bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white font-mono outline-none"
                    />
                    <select
                      value={enrollProvince}
                      onChange={(e) => setEnrollProvince(e.target.value)}
                      className="bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                    >
                      {ANGOLA_PROVINCES.map((p) => (
                        <option key={p.province} value={p.province}>
                          {p.province}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-slate-300">
                      Método de Pagamento na Fatura PDF
                    </label>
                    <select
                      value={enrollMethod}
                      onChange={(e) => setEnrollMethod(e.target.value as 'express' | 'iban')}
                      className="w-full bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                    >
                      <option value="express">Multicaixa Express</option>
                      <option value="iban">Transferência Bancária (IBAN)</option>
                    </select>
                  </div>
                  {enrollMethod === 'iban' && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-slate-300">
                        Escolha o Banco para a Fatura
                      </label>
                      <select
                        value={enrollBank}
                        onChange={(e) =>
                          setEnrollBank(e.target.value as 'iban_atlantico' | 'iban_bai')
                        }
                        className="w-full bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                      >
                        <option value="iban_atlantico">Banco Atlântico</option>
                        <option value="iban_bai">Banco Angolano de Investimentos (BAI)</option>
                      </select>
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={enrollSubmitting}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>{enrollSubmitting ? 'A emitir…' : 'Emitir Fatura PDF'}</span>
                  </button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Paid Course Modal (Formador / Super Admin) */}
      <AnimatePresence>
        {createCourseOpen && canCreatePaidCourses && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setCreateCourseOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.96, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl bg-[#16161c] border border-[#2d2d38] p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Novo Curso Pago</h3>
                <button
                  type="button"
                  onClick={() => setCreateCourseOpen(false)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreatePaidCourse} className="space-y-3">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Título do curso *"
                  required
                  className="w-full bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newAreaId}
                    onChange={(e) => setNewAreaId(e.target.value)}
                    className="bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                  >
                    {areaOptions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={newPriceKz}
                    onChange={(e) => setNewPriceKz(e.target.value)}
                    placeholder="Preço (AOA) *"
                    required
                    className="bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white font-mono outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newLevel}
                    onChange={(e) => setNewLevel(e.target.value)}
                    placeholder="Nível (ex: Iniciante)"
                    className="bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={newDuration}
                    onChange={(e) => setNewDuration(e.target.value)}
                    placeholder="Duração (ex: 4 semanas)"
                    className="bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={newTrainerName}
                  onChange={(e) => setNewTrainerName(e.target.value)}
                  placeholder="Nome do Formador *"
                  required
                  className="w-full bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />

                {/* Foto do Formador */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] text-slate-400">
                    Fotografia do Formador (para os alunos verem)
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-full bg-[#0f1016] border border-[#2d2d33] overflow-hidden flex items-center justify-center shrink-0">
                      {newTrainerPhotoUrl ? (
                        <img
                          src={newTrainerPhotoUrl}
                          alt="Formador"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                    <input
                      type="text"
                      value={newTrainerPhotoUrl}
                      onChange={(e) => setNewTrainerPhotoUrl(e.target.value)}
                      placeholder="URL da foto do formador ou carregue"
                      className="flex-1 bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                    <input
                      ref={trainerPhotoFileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          setNewTrainerPhotoUrl(await readCompressedCourseImage(f, 256, true));
                        } catch {}
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => trainerPhotoFileRef.current?.click()}
                      className="px-3 py-2 rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-200 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Foto</span>
                    </button>
                  </div>
                </div>

                {/* Fotografia da Descrição / Capa do Curso */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] text-slate-400">
                    Fotografia da Descrição / Capa do Curso
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newCoverImageUrl}
                      onChange={(e) => setNewCoverImageUrl(e.target.value)}
                      placeholder="URL da imagem de capa ou carregue"
                      className="flex-1 bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                    <input
                      ref={coverPhotoFileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          setNewCoverImageUrl(await readCompressedCourseImage(f, 800, false));
                        } catch {}
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => coverPhotoFileRef.current?.click()}
                      className="px-3 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Capa</span>
                    </button>
                  </div>
                  {newCoverImageUrl && (
                    <div className="h-24 w-full rounded-xl overflow-hidden border border-[#2d2d33]">
                      <img
                        src={newCoverImageUrl}
                        alt="Pré-visualização da capa"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>

                <textarea
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Descrição, objetivos e conteúdo programático *"
                  required
                  className="w-full bg-[#0f1016] border border-[#2d2d33] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <button
                  type="submit"
                  disabled={creatingCourse}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                >
                  {creatingCourse ? 'A publicar…' : 'Publicar Curso Pago'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Native In-App Voice / Video / Video Conference Room */}
      {activeCall && (() => {
        const targetCourse = paidCourses.find((c) => c.id === activeCall.courseId);
        const isMgr = Boolean(
          isSuperAdmin ||
            (isFormador &&
              targetCourse &&
              me.email &&
              targetCourse.trainerEmail.toLowerCase() === me.email.toLowerCase())
        );
        const enr = getEnrollmentForCourse(activeCall.courseId);
        return (
          <CourseLiveCallRoom
            courseId={activeCall.courseId}
            courseTitle={activeCall.courseTitle}
            mode={activeCall.mode}
            myUserId={me.userId}
            myDisplayName={displayName || me.displayName}
            myRole={isSuperAdmin ? 'admin' : isMgr ? 'trainer' : 'student'}
            isTrainerOrAdmin={isMgr}
            enrollmentId={enr?.status === 'approved' ? enr.id : undefined}
            sendWs={sendWs}
            subscribeRtc={subscribeRtc}
            onClose={() => setActiveCall(null)}
            onNotify={onNotify}
          />
        );
      })()}
    </div>
  );
}
