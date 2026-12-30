import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Bookmark,
  Bot,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Languages,
  LifeBuoy,
  Loader2,
  LogOut,
  Phone,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { formatChatDateTime } from '../lib/dateFormat';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { auth } from '../firebase';
import { getAuthHeaders } from '../lib/authClient';
import {
  apiUrl,
  isApiUnavailableResponse,
  loadMySupportThreadFromFirestore,
  sendSupportMessageToFirestore,
  loadUserSecurityFromFirestore,
  saveUserSecurityToFirestore,
} from '../lib/firestoreStore';
import {
  generateTotpSecret,
  buildOtpAuthUri,
  verifyTotpCode,
  generateRecoveryCodes,
  hashRecoveryCodes,
  sha256Hex,
} from '../lib/totp';
import { SupportThread } from '../lib/communityTypes';
import { STORE_PRODUCTS, StoreProduct, formatKZ } from '../data/storeCatalog';
import { AppLanguage } from '../store';

export interface UserStoreProfile {
  userId: string;
  displayName: string;
  bio: string;
  photoDataUrl?: string;
  phoneNumber?: string;
  phoneVisible?: boolean;
  twoFactorEnabled?: boolean;
  updatedAt?: string;
}

export function StoreSettingsModal({
  isOpen,
  onClose,
  language,
  profile,
  savedIds,
  products,
  affiliateCode,
  onSaveProfile,
  onRemoveSaved,
  onAddToCart,
  onNotify,
  onChangeLanguage,
  onSignOut,
}: {
  isOpen: boolean;
  onClose: () => void;
  language: AppLanguage;
  profile: UserStoreProfile;
  savedIds: string[];
  products?: StoreProduct[];
  affiliateCode?: string;
  onSaveProfile: (next: {
    displayName: string;
    bio: string;
    photoDataUrl?: string;
    phoneNumber?: string;
    phoneVisible?: boolean;
  }) => Promise<void>;
  onRemoveSaved: (productId: string) => void;
  onAddToCart: (product: StoreProduct, qty: number) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
  onChangeLanguage?: (lang: AppLanguage) => void;
  onSignOut?: () => void;
}) {
  const isEn = language === 'en';
  const [activeSection, setActiveSection] = useState<'profile' | 'security' | 'password' | 'saved' | 'support'>('profile');
  const [displayName, setDisplayName] = useState(
    profile.displayName || auth?.currentUser?.displayName || ''
  );
  const [bio, setBio] = useState(profile.bio || '');
  const [photoDataUrl, setPhotoDataUrl] = useState(profile.photoDataUrl || '');
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber || '');
  const [phoneVisible, setPhoneVisible] = useState(Boolean(profile.phoneVisible));
  const [savingProfile, setSavingProfile] = useState(false);
  const [copiedAffCode, setCopiedAffCode] = useState(false);

  // Two-Factor Authentication (TOTP / Google Authenticator)
  const [twoFaEnabled, setTwoFaEnabled] = useState(Boolean(profile.twoFactorEnabled));
  const [twoFaRecoveryRemaining, setTwoFaRecoveryRemaining] = useState(0);
  const [twoFaLoading, setTwoFaLoading] = useState(false);
  const [twoFaSecret, setTwoFaSecret] = useState('');
  const [twoFaStoredSecret, setTwoFaStoredSecret] = useState('');
  const [twoFaRecoveryHashes, setTwoFaRecoveryHashes] = useState<string[]>([]);
  const [twoFaQrDataUrl, setTwoFaQrDataUrl] = useState('');
  const [twoFaCode, setTwoFaCode] = useState('');
  const [twoFaRecoveryCodes, setTwoFaRecoveryCodes] = useState<string[]>([]);
  const [twoFaDisableCode, setTwoFaDisableCode] = useState('');
  const [twoFaMsg, setTwoFaMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  // Support / Report Problems Chat state
  const [supportThread, setSupportThread] = useState<SupportThread | null>(null);
  const [supportAiEnabled, setSupportAiEnabled] = useState(true);
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportSending, setSupportSending] = useState(false);
  const [supportInput, setSupportInput] = useState('');
  const supportEndRef = useRef<HTMLDivElement>(null);

  const loadSupportThread = async (silent = false) => {
    if (!auth?.currentUser) return;
    if (!silent) setSupportLoading(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(apiUrl('/api/support/my-thread'), { headers });
      if (isApiUnavailableResponse(res)) {
        const fb = await loadMySupportThreadFromFirestore();
        if (fb) {
          setSupportThread(fb.thread);
          setSupportAiEnabled(fb.aiAutoReplyEnabled);
        }
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setSupportThread(data.thread || null);
        setSupportAiEnabled(data.aiAutoReplyEnabled !== false);
      }
    } catch {
      const fb = await loadMySupportThreadFromFirestore();
      if (fb) {
        setSupportThread(fb.thread);
        setSupportAiEnabled(fb.aiAutoReplyEnabled);
      }
    } finally {
      if (!silent) setSupportLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && activeSection === 'support') {
      void loadSupportThread().catch(() => {});
    }
  }, [isOpen, activeSection]);

  useEffect(() => {
    const onSupportEvent = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (typeof detail?.aiAutoReplyEnabled === 'boolean') {
        setSupportAiEnabled(detail.aiAutoReplyEnabled);
      }
      if (isOpen && activeSection === 'support') {
        void loadSupportThread(true).catch(() => {});
      }
    };
    window.addEventListener('allva:support-updated', onSupportEvent);
    return () => window.removeEventListener('allva:support-updated', onSupportEvent);
  }, [isOpen, activeSection]);

  useEffect(() => {
    if (activeSection === 'support') {
      supportEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [supportThread?.messages?.length, activeSection]);

  const handleSendSupportMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = supportInput.trim();
    if (!text || supportSending) return;
    if (!auth?.currentUser) {
      onNotify(
        isEn ? 'Please sign in to contact support.' : 'Inicie sessão para falar com o suporte.',
        'error'
      );
      return;
    }
    setSupportSending(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(apiUrl('/api/support/my-thread/messages'), {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (isApiUnavailableResponse(res)) {
        const fb = await sendSupportMessageToFirestore(text, language);
        if (!fb) {
          throw new Error(isEn ? 'Failed to send message.' : 'Falha ao enviar mensagem.');
        }
        setSupportThread(fb.thread);
        setSupportAiEnabled(fb.aiAutoReplyEnabled);
        setSupportInput('');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || (isEn ? 'Failed to send message.' : 'Falha ao enviar mensagem.'));
      }
      setSupportThread(data.thread || null);
      if (typeof data.aiAutoReplyEnabled === 'boolean') {
        setSupportAiEnabled(data.aiAutoReplyEnabled);
      }
      setSupportInput('');
      // Keep Firestore mirrored so Vercel stays in sync
      sendSupportMessageToFirestore(text, language).catch(() => {});
    } catch (err: any) {
      const fb = await sendSupportMessageToFirestore(text, language);
      if (fb) {
        setSupportThread(fb.thread);
        setSupportAiEnabled(fb.aiAutoReplyEnabled);
        setSupportInput('');
        return;
      }
      onNotify(
        err?.message || (isEn ? 'Could not send message.' : 'Não foi possível enviar a mensagem.'),
        'error'
      );
    } finally {
      setSupportSending(false);
    }
  };

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPass, setUpdatingPass] = useState(false);
  const [passMsg, setPassMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPhoneNumber(profile.phoneNumber || '');
    setPhoneVisible(Boolean(profile.phoneVisible));
    setTwoFaEnabled(Boolean(profile.twoFactorEnabled));
  }, [profile.phoneNumber, profile.phoneVisible, profile.twoFactorEnabled]);

  useEffect(() => {
    if (!isOpen || activeSection !== 'security') return;
    let cancelled = false;
    (async () => {
      const fbSec = await loadUserSecurityFromFirestore();
      if (fbSec && !cancelled) {
        setTwoFaEnabled(Boolean(fbSec.twoFactorEnabled));
        setTwoFaStoredSecret(fbSec.totpSecret || '');
        setTwoFaRecoveryHashes(fbSec.recoveryHashes || []);
        setTwoFaRecoveryRemaining((fbSec.recoveryHashes || []).length);
        return;
      }
      try {
        const headers = await getAuthHeaders();
        if (!headers.Authorization) return;
        const res = await fetch('/api/security/2fa/status', { headers });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          setTwoFaEnabled(Boolean(data.enabled));
          setTwoFaRecoveryRemaining(Number(data.recoveryCodesRemaining || 0));
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeSection]);

  if (!isOpen) return null;

  const catalogList = products && products.length > 0 ? products : STORE_PRODUCTS;
  const savedProducts = catalogList.filter((p) => savedIds.includes(p.id));

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify(isEn ? 'Select an image file (PNG/JPG/WEBP).' : 'Escolha uma imagem válida (PNG/JPG/WEBP).', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        setPhotoDataUrl(compressed);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim(),
        bio: bio.trim(),
        photoDataUrl,
        phoneNumber: phoneNumber.trim(),
        phoneVisible,
      });
      onNotify(isEn ? 'Profile updated!' : 'Definições do perfil guardadas!', 'success');
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to save profile.' : 'Erro ao guardar perfil.'), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleStart2FaSetup = async () => {
    setTwoFaMsg(null);
    setTwoFaRecoveryCodes([]);
    const user = auth?.currentUser;
    if (!user || auth?.isDummy) {
      setTwoFaMsg({
        type: 'err',
        text: isEn
          ? 'Sign in with a valid account to enable 2FA.'
          : 'Inicie sessão com uma conta válida para activar 2FA.',
      });
      return;
    }
    setTwoFaLoading(true);
    try {
      const secret = generateTotpSecret(20);
      const otpauthUri = buildOtpAuthUri({
        secret,
        accountEmail: user.email || user.displayName || user.uid,
        issuer: 'AllvaTronics',
      });
      const qrDataUrl = await QRCode.toDataURL(otpauthUri, {
        width: 192,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      setTwoFaSecret(secret);
      setTwoFaQrDataUrl(qrDataUrl);
      setTwoFaCode('');
    } catch (err: any) {
      setTwoFaMsg({
        type: 'err',
        text: err?.message || (isEn ? 'Could not start 2FA setup.' : 'Não foi possível iniciar o 2FA.'),
      });
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleVerify2Fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFaMsg(null);
    setTwoFaLoading(true);
    try {
      const ok = await verifyTotpCode(twoFaSecret, twoFaCode.trim());
      if (!ok) {
        throw new Error(isEn ? 'Invalid 6-digit verification code.' : 'Código de 6 dígitos inválido.');
      }
      const recoveryCodes = generateRecoveryCodes(8);
      const recoveryHashes = await hashRecoveryCodes(recoveryCodes);
      const saved = await saveUserSecurityToFirestore({
        twoFactorEnabled: true,
        totpSecret: twoFaSecret,
        recoveryHashes,
      });
      if (!saved) {
        throw new Error(
          isEn
            ? 'Could not save 2FA settings to database. Please try again.'
            : 'Não foi possível guardar o 2FA na base de dados. Tente novamente.'
        );
      }
      setTwoFaEnabled(true);
      setTwoFaStoredSecret(twoFaSecret);
      setTwoFaRecoveryHashes(recoveryHashes);
      setTwoFaSecret('');
      setTwoFaQrDataUrl('');
      setTwoFaCode('');
      setTwoFaRecoveryCodes(recoveryCodes);
      setTwoFaRecoveryRemaining(recoveryCodes.length);
      setTwoFaMsg({
        type: 'ok',
        text: isEn
          ? 'Two-factor authentication is now enabled! Save your recovery codes.'
          : 'Autenticação de dois fatores activada! Guarde os seus códigos de recuperação.',
      });
      onNotify(isEn ? '2FA enabled!' : 'Segurança 2FA activada!', 'success');
    } catch (err: any) {
      setTwoFaMsg({
        type: 'err',
        text: err?.message || (isEn ? 'Verification failed.' : 'Falha ao validar código.'),
      });
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleDisable2Fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFaMsg(null);
    setTwoFaLoading(true);
    try {
      const raw = twoFaDisableCode.trim();
      let valid = false;
      if (twoFaStoredSecret && /^\d{6}$/.test(raw.replace(/\s+/g, ''))) {
        valid = await verifyTotpCode(twoFaStoredSecret, raw);
      }
      if (!valid && twoFaRecoveryHashes.length > 0) {
        const h = await sha256Hex(raw);
        valid = twoFaRecoveryHashes.includes(h);
      }
      if (!valid) {
        throw new Error(isEn ? 'Invalid code or recovery code.' : 'Código ou código de recuperação inválido.');
      }
      const saved = await saveUserSecurityToFirestore({
        twoFactorEnabled: false,
        totpSecret: '',
        recoveryHashes: [],
      });
      if (!saved) {
        throw new Error(
          isEn ? 'Could not update 2FA settings.' : 'Não foi possível actualizar o 2FA.'
        );
      }
      setTwoFaEnabled(false);
      setTwoFaStoredSecret('');
      setTwoFaRecoveryHashes([]);
      setTwoFaDisableCode('');
      setTwoFaRecoveryCodes([]);
      setTwoFaRecoveryRemaining(0);
      setTwoFaMsg({
        type: 'ok',
        text: isEn ? 'Two-factor authentication disabled.' : 'Autenticação de dois fatores desactivada.',
      });
      onNotify(isEn ? '2FA disabled.' : '2FA desactivado.', 'info');
    } catch (err: any) {
      setTwoFaMsg({
        type: 'err',
        text: err?.message || (isEn ? 'Could not disable 2FA.' : 'Não foi possível desactivar 2FA.'),
      });
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    if (newPassword.length < 6) {
      setPassMsg({
        type: 'err',
        text: isEn
          ? 'Password must be at least 6 characters long.'
          : 'A palavra-passe deve ter pelo menos 6 caracteres.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassMsg({
        type: 'err',
        text: isEn ? 'Passwords do not match.' : 'As palavras-passe não coincidem.',
      });
      return;
    }

    const user = auth?.currentUser;
    if (!user || auth?.isDummy) {
      setPassMsg({
        type: 'err',
        text: isEn
          ? 'Sign in with an Email/Password account to change your password.'
          : 'Inicie sessão com conta de E-mail e Palavra-passe para alterar a senha.',
      });
      return;
    }

    setUpdatingPass(true);
    try {
      if (currentPassword && user.email) {
        const cred = EmailAuthProvider.credential(user.email, currentPassword);
        await reauthenticateWithCredential(user, cred);
      }
      await updatePassword(user, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPassMsg({
        type: 'ok',
        text: isEn ? 'Password updated successfully!' : 'Palavra-passe alterada com sucesso!',
      });
      onNotify(isEn ? 'Password updated!' : 'Palavra-passe actualizada!', 'success');
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setPassMsg({
          type: 'err',
          text: isEn ? 'Current password is incorrect.' : 'A palavra-passe actual está incorrecta.',
        });
      } else if (code === 'auth/requires-recent-login') {
        setPassMsg({
          type: 'err',
          text: isEn
            ? 'Enter your current password above (or sign out and sign back in) to update your password.'
            : 'Introduza a sua palavra-passe actual acima (ou termine e reabra sessão) para actualizar a senha.',
        });
      } else {
        setPassMsg({
          type: 'err',
          text: err?.message || (isEn ? 'Could not update password.' : 'Não foi possível alterar a palavra-passe.'),
        });
      }
    } finally {
      setUpdatingPass(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#16161a] border border-[#2d2d33] rounded-2xl max-w-2xl w-full max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#2d2d33] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">
              {isEn ? 'Account & Store Settings' : 'Definições da Conta'}
            </h2>
            <p className="text-xs text-slate-400">
              {isEn
                ? 'Photo, bio, security password & saved products'
                : 'Foto de perfil, biografia, palavra-passe e produtos gravados'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#24242c] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Settings Sub-tabs */}
        <div className="px-6 pt-3 border-b border-[#24242c] flex items-center gap-2 overflow-x-auto scrollbar-hide">
          <button
            type="button"
            onClick={() => setActiveSection('profile')}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeSection === 'profile'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>{isEn ? 'Photo & Bio' : 'Foto & Biografia'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('security')}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeSection === 'security'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isEn ? '2FA Security' : 'Segurança 2FA'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('password')}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeSection === 'password'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{isEn ? 'Change Password' : 'Alterar Palavra-passe'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('saved')}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeSection === 'saved'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>
              {isEn ? 'Saved Products' : 'Produtos Gravados'} ({savedProducts.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('support')}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeSection === 'support'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <LifeBuoy className="w-3.5 h-3.5" />
            <span>{isEn ? 'Support / Report' : 'Suporte / Reportar'}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          {activeSection === 'profile' && (
            <form onSubmit={handleProfileSubmit} className="space-y-5">
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <div className="relative w-20 h-20 rounded-2xl bg-[#0f0f13] border border-[#2d2d33] overflow-hidden flex items-center justify-center shrink-0">
                  {photoDataUrl ? (
                    <img src={photoDataUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-8 h-8 text-slate-500" />
                  )}
                </div>

                <div className="space-y-2 text-center sm:text-left">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Upload Photo' : 'Carregar Foto'}</span>
                    </button>
                    {photoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setPhotoDataUrl('')}
                        className="px-3 py-2 rounded-xl bg-[#0f0f13] border border-[#2d2d33] text-xs text-slate-300 hover:text-rose-400 cursor-pointer"
                      >
                        {isEn ? 'Remove' : 'Remover'}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {isEn
                      ? 'Automatically cropped and resized for your AllvaTronics profile.'
                      : 'Redimensionada automaticamente para o seu perfil AllvaTronics.'}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Display Name' : 'Nome de Apresentação'}
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={isEn ? 'Your maker name' : 'O seu nome ou oficina'}
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Biography / Maker Focus' : 'Biografia / Área Técnica'}
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Tell the community what you build (Arduino, IoT, robotics, PCB design)...'
                      : 'Conte os seus interesses (Arduino, ESP32, robótica, automação, projectos escolares)...'
                  }
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none resize-none"
                />
              </div>

              {/* Phone Number + Visibility Privacy Toggle */}
              <div className="p-4 rounded-xl bg-[#0f0f13] border border-[#24242c] space-y-3">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isEn ? 'Phone Number' : 'Número de Telefone'}</span>
                </label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder={isEn ? '+244 923 000 000' : '+244 923 000 000'}
                  maxLength={24}
                  className="w-full bg-[#16161a] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none font-mono"
                />
                <button
                  type="button"
                  onClick={() => setPhoneVisible((prev) => !prev)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#16161a] border border-[#2d2d33] hover:border-emerald-500/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 text-left">
                    {phoneVisible ? (
                      <Eye className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <EyeOff className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <div>
                      <div className="text-xs font-semibold text-white">
                        {phoneVisible
                          ? isEn
                            ? 'Visible to everyone'
                            : 'Visível para todos'
                          : isEn
                            ? 'Private (hidden from others)'
                            : 'Privado (oculto dos outros)'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {phoneVisible
                          ? isEn
                            ? 'Other makers can view your phone on your public profile.'
                            : 'Outros utilizadores podem ver o seu número no seu perfil público.'
                          : isEn
                            ? 'Only you and platform admins can view this number.'
                            : 'Apenas você pode ver este número no seu perfil.'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`w-9 h-5 rounded-full relative transition-colors shrink-0 ${
                      phoneVisible ? 'bg-emerald-500' : 'bg-[#2d2d33]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                        phoneVisible ? 'left-4.5' : 'left-0.5'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {affiliateCode && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-emerald-600/25 border border-emerald-500/40 flex items-center justify-center shrink-0">
                      <Award className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-emerald-300">
                        {isEn ? 'Your Official Affiliate Code' : 'O Seu Código de Afiliado'}
                      </div>
                      <div className="text-sm font-mono font-bold text-white truncate">
                        {affiliateCode}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(affiliateCode)?.catch(() => {});
                      setCopiedAffCode(true);
                      onNotify(
                        isEn ? 'Affiliate code copied!' : 'Código de afiliado copiado!',
                        'success'
                      );
                      window.setTimeout(() => setCopiedAffCode(false), 1800);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#0f0f13] border border-emerald-500/40 text-xs font-semibold text-emerald-300 hover:text-white flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copiedAffCode ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedAffCode ? (isEn ? 'Copied' : 'Copiado') : isEn ? 'Copy' : 'Copiar'}</span>
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 hover:from-emerald-400 hover:to-indigo-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{isEn ? 'Save Profile' : 'Guardar Perfil'}</span>
              </button>
            </form>
          )}

          {activeSection === 'security' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0f0f13] border border-[#24242c] flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    twoFaEnabled
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      : 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/35'
                  }`}
                >
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-white">
                    {isEn
                      ? 'Two-Factor Authentication (Google Authenticator)'
                      : 'Autenticação de Dois Fatores (Google Authenticator)'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    {twoFaEnabled
                      ? isEn
                        ? `Active — protected with TOTP. ${twoFaRecoveryRemaining} recovery code(s) remaining.`
                        : `Activa — conta protegida com código temporário de 6 dígitos (${twoFaRecoveryRemaining} códigos de recuperação restantes).`
                      : isEn
                        ? 'Add an extra protection layer using Google Authenticator, Authy or any TOTP app.'
                        : 'Proteja a sua conta com códigos temporários gerados pelo Google Authenticator, Authy ou outra app compatível.'}
                  </p>
                </div>
              </div>

              {twoFaMsg && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                    twoFaMsg.type === 'ok'
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                  }`}
                >
                  {twoFaMsg.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  <span>{twoFaMsg.text}</span>
                </div>
              )}

              {twoFaRecoveryCodes.length > 0 && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/35 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-300">
                      {isEn
                        ? 'Save these one-time recovery codes'
                        : 'Guarde estes códigos de recuperação de uso único'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(twoFaRecoveryCodes.join('\n'))?.catch(() => {});
                        setCopiedRecovery(true);
                        onNotify(isEn ? 'Recovery codes copied!' : 'Códigos copiados!', 'success');
                        window.setTimeout(() => setCopiedRecovery(false), 1800);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#0f0f13] border border-amber-500/40 text-[11px] font-semibold text-amber-200 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedRecovery ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedRecovery ? (isEn ? 'Copied' : 'Copiado') : isEn ? 'Copy' : 'Copiar'}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {twoFaRecoveryCodes.map((code) => (
                      <div
                        key={code}
                        className="px-2 py-1.5 rounded-lg bg-[#0f0f13] border border-[#2d2d33] text-center font-mono text-xs text-white"
                      >
                        {code}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!twoFaEnabled && !twoFaQrDataUrl && (
                <button
                  type="button"
                  disabled={twoFaLoading}
                  onClick={handleStart2FaSetup}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
                >
                  {twoFaLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  <span>{isEn ? 'Set Up 2FA Authenticator' : 'Activar Autenticador 2FA'}</span>
                </button>
              )}

              {!twoFaEnabled && twoFaQrDataUrl && (
                <form
                  onSubmit={handleVerify2Fa}
                  className="p-4 rounded-xl bg-[#0f0f13] border border-[#2d2d33] space-y-4"
                >
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div className="p-2 bg-white rounded-xl shrink-0">
                      <img src={twoFaQrDataUrl} alt="2FA QR Code" className="w-40 h-40" />
                    </div>
                    <div className="space-y-2.5 text-center sm:text-left min-w-0 flex-1">
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {isEn
                          ? 'Scan this QR code with Google Authenticator or enter the key manually:'
                          : 'Digitalize este código QR no Google Authenticator ou insira a chave manualmente:'}
                      </p>
                      <div className="flex items-center gap-2 bg-[#16161a] border border-[#2d2d33] rounded-lg px-3 py-2">
                        <code className="text-xs font-mono text-emerald-300 break-all flex-1">
                          {twoFaSecret}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(twoFaSecret)?.catch(() => {});
                            setCopiedSecret(true);
                            window.setTimeout(() => setCopiedSecret(false), 1800);
                          }}
                          className="p-1 text-slate-400 hover:text-white cursor-pointer shrink-0"
                          title={isEn ? 'Copy secret key' : 'Copiar chave'}
                        >
                          {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={twoFaCode}
                      onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder={isEn ? 'Enter 6-digit code' : 'Código de 6 dígitos'}
                      className="flex-1 bg-[#16161a] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm font-mono tracking-widest text-white outline-none text-center sm:text-left"
                      required
                    />
                    <button
                      type="submit"
                      disabled={twoFaLoading || twoFaCode.length !== 6}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {twoFaLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>{isEn ? 'Verify & Enable' : 'Confirmar & Activar'}</span>
                    </button>
                  </div>
                </form>
              )}

              {twoFaEnabled && (
                <form
                  onSubmit={handleDisable2Fa}
                  className="p-4 rounded-xl bg-[#0f0f13] border border-[#2d2d33] space-y-3 max-w-md"
                >
                  <label className="block text-xs font-medium text-slate-300">
                    {isEn
                      ? 'To disable 2FA, confirm with your 6-digit code or a recovery code:'
                      : 'Para desactivar o 2FA, confirme com o código de 6 dígitos ou um código de recuperação:'}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={twoFaDisableCode}
                      onChange={(e) => setTwoFaDisableCode(e.target.value.trim())}
                      placeholder="123456"
                      className="flex-1 bg-[#16161a] border border-[#2d2d33] focus:border-rose-500 rounded-xl px-3.5 py-2 text-sm font-mono text-white outline-none"
                      required
                    />
                    <button
                      type="submit"
                      disabled={twoFaLoading || !twoFaDisableCode}
                      className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {twoFaLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{isEn ? 'Disable 2FA' : 'Desactivar'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {activeSection === 'password' && (
            <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-md">
              <p className="text-xs text-slate-400 leading-relaxed">
                {isEn
                  ? 'Update the login password for your AllvaTronics account.'
                  : 'Altere a palavra-passe de acesso da sua conta AllvaTronics.'}
              </p>

              {passMsg && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                    passMsg.type === 'ok'
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                  }`}
                >
                  {passMsg.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  <span>{passMsg.text}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Current Password (recommended)' : 'Palavra-passe Actual (recomendado)'}
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'New Password' : 'Nova Palavra-passe'}
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={6}
                  placeholder="••••••••"
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isEn ? 'Confirm New Password' : 'Confirmar Nova Palavra-passe'}
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={6}
                  placeholder="••••••••"
                  className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={updatingPass}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                {updatingPass && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{isEn ? 'Update Password' : 'Actualizar Palavra-passe'}</span>
              </button>
            </form>
          )}

          {activeSection === 'saved' && (
            <div className="space-y-3">
              {savedProducts.length === 0 ? (
                <div className="text-center py-10 text-sm text-slate-400">
                  {isEn
                    ? 'You have not bookmarked any products yet. Tap the bookmark icon on any product in the Store.'
                    : 'Ainda não guardou nenhum produto. Carregue no ícone de marcador nos cartões da Loja para os guardar aqui.'}
                </div>
              ) : (
                savedProducts.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-[#0f0f13] border border-[#24242c] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-white truncate">
                        {isEn ? item.nameEn : item.namePt}
                      </div>
                      <div className="text-xs font-mono text-emerald-400 mt-0.5">
                        {formatKZ(item.priceKz)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onAddToCart(item, 1);
                          onNotify(
                            isEn ? 'Added to cart!' : 'Adicionado ao carrinho!',
                            'success'
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Add' : 'Comprar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveSaved(item.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                        title={isEn ? 'Remove saved item' : 'Remover dos gravados'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeSection === 'support' && (
            <div className="flex flex-col h-[400px] sm:h-[430px] gap-3">
              <div className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[#101318] border border-emerald-500/20">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <LifeBuoy className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{isEn ? 'Report a problem to Admin' : 'Reportar problema ao Administrador'}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    {supportAiEnabled
                      ? isEn
                        ? 'Instant AI quick-replies are active while an administrator reviews your chat.'
                        : 'As respostas rápidas da IA estão ativas enquanto um administrador analisa a sua conversa.'
                      : isEn
                        ? 'Direct chat with our administrator team.'
                        : 'Conversa direta com a equipa administradora.'}
                  </p>
                </div>
                {supportThread && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 border ${
                      supportThread.status === 'resolved'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    }`}
                  >
                    {supportThread.status === 'resolved'
                      ? isEn
                        ? 'Resolved'
                        : 'Resolvido'
                      : isEn
                        ? 'Open'
                        : 'Em aberto'}
                  </span>
                )}
              </div>

              <div className="flex-1 overflow-y-auto rounded-xl bg-[#0e0e13] border border-[#24242f] p-3 space-y-2.5 custom-scrollbar">
                {!auth?.currentUser ? (
                  <div className="h-full flex items-center justify-center text-center text-xs text-slate-400 px-6">
                    {isEn
                      ? 'Sign in with your account to open a support chat with an administrator.'
                      : 'Inicie sessão com a sua conta para iniciar um chat de suporte com um administrador.'}
                  </div>
                ) : supportLoading && !supportThread ? (
                  <div className="h-full flex items-center justify-center gap-2 text-xs text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                    <span>{isEn ? 'Loading support chat...' : 'A carregar suporte...'}</span>
                  </div>
                ) : !supportThread || supportThread.messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-6 gap-2">
                    <LifeBuoy className="w-8 h-8 text-emerald-500/60" />
                    <div className="text-xs font-semibold text-slate-200">
                      {isEn ? 'How can we help you today?' : 'Como podemos ajudar hoje?'}
                    </div>
                    <p className="text-[11px] text-slate-400 max-w-xs">
                      {isEn
                        ? 'Describe a bug, payment issue, course doubt, or anything else. Our team will reply here.'
                        : 'Descreva um erro, problema de pagamento, dúvida sobre cursos ou pedidos. Respondemos aqui mesmo.'}
                    </p>
                  </div>
                ) : (
                  supportThread.messages.map((msg) => {
                    const isUser = msg.senderRole === 'user';
                    const isAi = msg.senderRole === 'ai';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex items-center gap-1.5 mb-0.5 px-1">
                          {isAi && <Bot className="w-3 h-3 text-teal-400" />}
                          {!isUser && !isAi && <ShieldCheck className="w-3 h-3 text-emerald-400" />}
                          <span className="text-[10px] font-semibold text-slate-400">
                            {isUser
                              ? isEn
                                ? 'You'
                                : 'Você'
                              : isAi
                                ? isEn
                                  ? 'Allva AI · Quick Reply'
                                  : 'Allva AI · Resposta Rápida'
                                : `${msg.senderName} · ${isEn ? 'Admin' : 'Administrador'}`}
                          </span>
                          <span className="text-[9px] text-slate-500 font-mono tabular-nums">
                            {formatChatDateTime(msg.createdAt)}
                          </span>
                        </div>
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                            isUser
                              ? 'bg-emerald-600 text-white rounded-br-sm'
                              : isAi
                                ? 'bg-teal-950/70 border border-teal-500/30 text-teal-100 rounded-bl-sm'
                                : 'bg-[#1a1a24] border border-emerald-500/30 text-slate-100 rounded-bl-sm'
                          }`}
                        >
                          {msg.text}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={supportEndRef} />
              </div>

              <form onSubmit={handleSendSupportMessage} className="flex items-center gap-2 shrink-0">
                <input
                  type="text"
                  value={supportInput}
                  onChange={(e) => setSupportInput(e.target.value)}
                  disabled={!auth?.currentUser || supportSending}
                  placeholder={
                    isEn ? 'Describe your problem or question...' : 'Descreva o problema ou dúvida...'
                  }
                  className="flex-1 bg-[#0e0e13] border border-[#2d2d39] focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={!auth?.currentUser || supportSending || !supportInput.trim()}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {supportSending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">{isEn ? 'Send' : 'Enviar'}</span>
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Account Footer: Language Switcher (PT/EN) + Sign Out */}
        {(onChangeLanguage || onSignOut) && (
          <div className="px-6 py-3.5 border-t border-[#2d2d33] bg-[#121218] flex flex-wrap items-center justify-between gap-3 shrink-0">
            {onChangeLanguage ? (
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Languages className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isEn ? 'Language' : 'Idioma'}</span>
                </span>
                <div className="inline-flex items-center bg-[#0f0f13] border border-[#2d2d33] rounded-lg p-0.5 gap-0.5">
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('pt')}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded cursor-pointer transition-colors ${
                      language === 'pt'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    PT
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('en')}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded cursor-pointer transition-colors ${
                      language === 'en'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    EN
                  </button>
                </div>
              </div>
            ) : (
              <div />
            )}

            {onSignOut && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSignOut();
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isEn ? 'Sign Out' : 'Terminar Sessão'}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
