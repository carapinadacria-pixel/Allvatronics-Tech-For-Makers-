import React, { useRef, useState } from 'react';
import {
  Award,
  Bookmark,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Languages,
  Loader2,
  LogOut,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { updatePassword } from 'firebase/auth';
import { auth } from '../firebase';
import { STORE_PRODUCTS, StoreProduct, formatKZ } from '../data/storeCatalog';
import { AppLanguage } from '../store';

export interface UserStoreProfile {
  userId: string;
  displayName: string;
  bio: string;
  photoDataUrl?: string;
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
  onSaveProfile: (next: { displayName: string; bio: string; photoDataUrl?: string }) => Promise<void>;
  onRemoveSaved: (productId: string) => void;
  onAddToCart: (product: StoreProduct, qty: number) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
  onChangeLanguage?: (lang: AppLanguage) => void;
  onSignOut?: () => void;
}) {
  const isEn = language === 'en';
  const [activeSection, setActiveSection] = useState<'profile' | 'password' | 'saved'>('profile');
  const [displayName, setDisplayName] = useState(
    profile.displayName || auth?.currentUser?.displayName || ''
  );
  const [bio, setBio] = useState(profile.bio || '');
  const [photoDataUrl, setPhotoDataUrl] = useState(profile.photoDataUrl || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [copiedAffCode, setCopiedAffCode] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPass, setUpdatingPass] = useState(false);
  const [passMsg, setPassMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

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
      });
      onNotify(isEn ? 'Profile updated!' : 'Definições do perfil guardadas!', 'success');
    } catch (err: any) {
      onNotify(err?.message || (isEn ? 'Failed to save profile.' : 'Erro ao guardar perfil.'), 'error');
    } finally {
      setSavingProfile(false);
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
      await updatePassword(user, newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPassMsg({
        type: 'ok',
        text: isEn ? 'Password updated successfully!' : 'Palavra-passe alterada com sucesso!',
      });
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/requires-recent-login') {
        setPassMsg({
          type: 'err',
          text: isEn
            ? 'For security, sign out and sign back in before changing your password.'
            : 'Por segurança, termine a sessão e volte a entrar antes de alterar a palavra-passe.',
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
                      navigator.clipboard?.writeText(affiliateCode);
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
