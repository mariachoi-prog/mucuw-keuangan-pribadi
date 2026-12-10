import {
  AlertCircle,
  CheckCircle2,
  Database,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useState } from 'react';
import {
  FirebaseConfigSource,
  mapFirebaseAuthError,
  registerWithEmail,
  signInWithEmail,
  signInWithGooglePopup,
} from '../firebase';
import { KawaiiCatMascot, PawPrintIcon } from './PawAccent';

interface GmailAuthScreenProps {
  firebaseConfigured: boolean;
  firebaseSource: FirebaseConfigSource;
  authLoading: boolean;
  onOpenFirebaseConfig: () => void;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function GmailAuthScreen({
  firebaseConfigured,
  firebaseSource,
  authLoading,
  onOpenFirebaseConfig,
}: GmailAuthScreenProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setError(null);
    if (!firebaseConfigured) {
      onOpenFirebaseConfig();
      return;
    }
    setBusy(true);
    try {
      await signInWithGooglePopup();
    } catch (err: unknown) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!firebaseConfigured) {
      onOpenFirebaseConfig();
      return;
    }
    if (passwordInput.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }
    setBusy(true);
    try {
      if (authMode === 'register') {
        await registerWithEmail(nameInput, emailInput, passwordInput);
      } else {
        await signInWithEmail(emailInput, passwordInput);
      }
    } catch (err: unknown) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F0F9FF] via-[#F8FBFF] to-[#FDF2F8] dark:from-[#090D18] dark:via-[#0F172A] dark:to-[#1E1124] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Panel Sambutan Pastel Biru-Pink + Maskot Kucing */}
        <section className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-sky-500 via-blue-500 to-pink-500 text-white p-6 sm:p-8 flex flex-col justify-between shadow-xl shadow-sky-300/30 dark:shadow-sky-950/40 relative overflow-hidden">
          <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/15 blur-xl pointer-events-none" />
          <div className="space-y-4 relative">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-50">
              <PawPrintIcon className="w-4 h-4 text-pink-200" />
              <span>Mucuw · Sinkronisasi Real-Time Firebase</span>
            </div>

            <div className="flex items-center gap-3.5">
              <KawaiiCatMascot
                variant="coin"
                alt="Maskot kucing kawaii Mucuw memegang koin"
                className="w-20 h-20 rounded-3xl shrink-0"
              />
              <h1 className="font-display text-xl sm:text-2xl font-extrabold leading-tight">
                Catatan Keuangan & Mini POS Pastel
              </h1>
            </div>

            <p className="text-sm text-sky-50 leading-relaxed">
              Masuk dengan Google atau Email untuk menyimpan semua dompet, transaksi harian, kategori, dan pengaturan widget ke Cloud Firestore secara real-time.
            </p>
          </div>

          <div className="mt-8 space-y-2.5 text-xs text-white/95 bg-white/15 backdrop-blur-sm rounded-2xl p-4 border border-white/25">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-pink-100" />
              <span>Akun baru dimulai bersih dari Rp 0 tanpa data dummy</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-pink-100" />
              <span>Data terisolasi aman per akun di users/&#123;uid&#125;/...</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-pink-100" />
              <span>Semua dompet tampil lengkap & sinkron di HP maupun laptop</span>
            </div>
          </div>
        </section>

        {/* Panel Auth Firebase */}
        <section className="lg:col-span-7 rounded-3xl glossy-card p-6 sm:p-8 flex flex-col justify-center space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                {authMode === 'login' ? 'Masuk ke Akunmu' : 'Daftar Akun Baru'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Gunakan Login Google atau Email & Kata Sandi Firebase
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenFirebaseConfig}
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 shrink-0"
            >
              <Database className="w-3.5 h-3.5 text-amber-500" />
              <span>Config Firebase</span>
            </button>
          </div>

          {!firebaseConfigured ? (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1">
                  <p className="font-bold">Konfigurasi Firebase belum terpasang</p>
                  <p>
                    Isi environment variable <code>VITE_FIREBASE_*</code> di Vercel atau tempel langsung objek <code>firebaseConfig</code> proyek Firebase Anda.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenFirebaseConfig}
                className="w-full min-h-[42px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
              >
                Tempel firebaseConfig Sekarang
              </button>
            </div>
          ) : (
            <div className="px-3 py-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Terhubung ke Firebase (
                  {firebaseSource === 'env'
                    ? 'Environment Vercel'
                    : firebaseSource === 'default'
                      ? 'mucuw-keuangan-pribadi'
                      : 'Config Manual'}
                  )
                </span>
              </span>
              <button
                type="button"
                onClick={onOpenFirebaseConfig}
                className="underline hover:opacity-80"
              >
                Ubah
              </button>
            </div>
          )}

          {/* Sign in with Google (signInWithPopup) */}
          <button
            type="button"
            disabled={busy || authLoading}
            onClick={() => void handleGoogleLogin()}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-60 text-slate-900 dark:text-white text-sm font-bold inline-flex items-center justify-center gap-3 shadow-xs transition-colors"
          >
            {busy || authLoading ? (
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
            ) : (
              <GoogleIcon />
            )}
            <span>Masuk dengan Google</span>
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            <span className="px-3 text-[11px] font-semibold text-slate-400">
              atau dengan Email & Kata Sandi
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          </div>

          {/* Tab Login / Daftar Email */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-gradient-to-r from-sky-100/80 to-pink-100/80 dark:from-slate-800 dark:to-slate-800">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setError(null);
              }}
              className={`h-9 rounded-xl text-xs font-bold transition-all ${
                authMode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-pink-600 dark:text-pink-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setError(null);
              }}
              className={`h-9 rounded-xl text-xs font-bold transition-all ${
                authMode === 'register'
                  ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Daftar Akun Baru
            </button>
          </div>

          <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3">
            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nama Panggilan
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="cth: Septi Maryama"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Alamat Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="nama@gmail.com"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {error && (
              <p className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || authLoading}
              className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-sky-500 via-blue-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 disabled:opacity-60 text-white text-sm font-bold shadow-md shadow-pink-300/30 dark:shadow-none transition-all inline-flex items-center justify-center gap-2"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <PawPrintIcon className="w-4 h-4 text-pink-100" />}
              <span>
                {authMode === 'login' ? 'Masuk dengan Email' : 'Daftar & Mulai dari Rp 0'}
              </span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
