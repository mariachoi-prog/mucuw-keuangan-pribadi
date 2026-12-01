import { CheckCircle2, Mail, Plus, ShieldCheck, Trash2, User } from 'lucide-react';
import { useState } from 'react';
import userAvatarImg from '../assets/images/user_profile_avatar_1796112633252.jpg';
import { GmailAccountProfile } from '../types/tracker';

interface GmailAuthScreenProps {
  savedGmails: GmailAccountProfile[];
  onLoginGmail: (
    email: string,
    name?: string,
    avatarUrl?: string,
  ) => { ok: boolean; error?: string };
  onRemoveSavedGmail: (email: string) => void;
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
  savedGmails,
  onLoginGmail,
  onRemoveSavedGmail,
}: GmailAuthScreenProps) {
  const [showPicker, setShowPicker] = useState(savedGmails.length === 0);
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [useIllustrationAvatar, setUseIllustrationAvatar] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = onLoginGmail(
      emailInput,
      nameInput,
      useIllustrationAvatar ? userAvatarImg : undefined,
    );
    if (!res.ok && res.error) {
      setError(res.error);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Panel Sambutan */}
        <section className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-blue-600 via-blue-600 to-indigo-600 text-white p-6 sm:p-8 flex flex-col justify-between shadow-lg">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-100">
              <ShieldCheck className="w-4 h-4" />
              <span>Catatan Keuangan Pribadi</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight">
              Atur Keuanganmu dari Rp 0 dengan Scan Struk AI
            </h1>
            <p className="text-sm text-blue-100 leading-relaxed">
              Masuk dengan akun Gmail untuk memisahkan data rekening, transaksi harian, anggaran, dan skor kesehatan keuanganmu secara otomatis.
            </p>
          </div>

          <div className="mt-8 space-y-2.5 text-xs text-blue-50 bg-white/10 rounded-2xl p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Akun baru dimulai bersih dari Rp 0 tanpa data palsu</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Scan struk belanja, bukti M-Banking, dan QRIS otomatis</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Data tiap akun Gmail tersimpan aman di browser ini</span>
            </div>
          </div>
        </section>

        {/* Panel Masuk dengan Google (Gmail) */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-sm flex flex-col justify-center space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Selamat Datang
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Pilih akun Gmail yang tersimpan atau masuk dengan alamat Gmail baru
            </p>
          </div>

          {/* Tombol Utama Masuk dengan Google (Gmail) */}
          <button
            type="button"
            onClick={() => {
              if (savedGmails.length > 0 && !showPicker) {
                const top = savedGmails[0];
                onLoginGmail(top.email, top.name, top.avatarUrl);
              } else {
                setShowPicker(true);
              }
            }}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-sm font-bold inline-flex items-center justify-center gap-3 shadow-xs transition-colors"
          >
            <GoogleIcon />
            <span>
              {savedGmails.length > 0 && !showPicker
                ? `Lanjutkan sebagai ${savedGmails[0].name} (${savedGmails[0].email})`
                : 'Masuk dengan Google (Gmail)'}
            </span>
          </button>

          {/* Daftar Akun Gmail Tersimpan */}
          {savedGmails.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Akun Gmail di perangkat ini
                </p>
                {!showPicker && (
                  <button
                    type="button"
                    onClick={() => setShowPicker(true)}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Gunakan Akun Lain</span>
                  </button>
                )}
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {savedGmails.map((acct) => (
                  <div
                    key={acct.email}
                    className="flex items-center justify-between gap-2 p-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <button
                      type="button"
                      onClick={() => onLoginGmail(acct.email, acct.name, acct.avatarUrl)}
                      className="flex-1 flex items-center gap-3 text-left min-w-0"
                    >
                      {acct.avatarUrl ? (
                        <img
                          src={acct.avatarUrl}
                          alt={acct.name}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <span className="w-9 h-9 rounded-full bg-blue-600 text-white text-sm font-bold flex items-center justify-center shrink-0">
                          {acct.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {acct.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {acct.email}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSavedGmail(acct.email)}
                      aria-label={`Hapus ${acct.email} dari daftar cepat`}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Form Input / Simulasi Akun Gmail */}
          {showPicker && (
            <form
              onSubmit={handleSubmit}
              className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nama Pengguna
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

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Alamat Email Gmail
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

              <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useIllustrationAvatar}
                  onChange={(e) => setUseIllustrationAvatar(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Gunakan avatar profil ilustrasi</span>
              </label>

              {error && (
                <p className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-xs transition-colors"
              >
                Masuk & Mulai dari Rp 0
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
