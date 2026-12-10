import {
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Database,
  HelpCircle,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  clearStoredFirebaseConfig,
  DEFAULT_FIREBASE_CONFIG,
  FirebaseConfigSource,
  FirebaseWebConfig,
  getEffectiveFirebaseConfig,
  getEnvFirebaseConfig,
  parseFirebaseConfigSnippet,
  saveStoredFirebaseConfig,
} from '../firebase';

const FIRESTORE_RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
      match /{subcollection=**} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
}`;

interface FirebaseConfigModalProps {
  open: boolean;
  onClose: () => void;
  onConfigUpdated: () => void;
}

export function FirebaseConfigModal({
  open,
  onClose,
  onConfigUpdated,
}: FirebaseConfigModalProps) {
  const [pasteInput, setPasteInput] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [authDomain, setAuthDomain] = useState('');
  const [databaseURL, setDatabaseURL] = useState('');
  const [projectId, setProjectId] = useState('');
  const [storageBucket, setStorageBucket] = useState('');
  const [messagingSenderId, setMessagingSenderId] = useState('');
  const [appId, setAppId] = useState('');
  const [source, setSource] = useState<FirebaseConfigSource>('default');
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);

  useEffect(() => {
    if (!open) return;
    const eff = getEffectiveFirebaseConfig();
    setSource(eff.source);
    setError(null);
    setSavedNotice(null);
    setPasteInput('');
    if (eff.config) {
      setApiKey(eff.config.apiKey);
      setAuthDomain(eff.config.authDomain);
      setDatabaseURL(eff.config.databaseURL || '');
      setProjectId(eff.config.projectId);
      setStorageBucket(eff.config.storageBucket);
      setMessagingSenderId(eff.config.messagingSenderId);
      setAppId(eff.config.appId);
    } else {
      setApiKey('');
      setAuthDomain('');
      setDatabaseURL('');
      setProjectId('');
      setStorageBucket('');
      setMessagingSenderId('');
      setAppId('');
    }
  }, [open]);

  if (!open) return null;

  const handleParseSnippet = () => {
    setError(null);
    setSavedNotice(null);
    const parsed = parseFirebaseConfigSnippet(pasteInput);
    if (!parsed) {
      setError(
        'Format firebaseConfig tidak dikenali. Pastikan berisi apiKey, projectId, dan appId.',
      );
      return;
    }
    setApiKey(parsed.apiKey);
    setAuthDomain(parsed.authDomain);
    setDatabaseURL(parsed.databaseURL || '');
    setProjectId(parsed.projectId);
    setStorageBucket(parsed.storageBucket);
    setMessagingSenderId(parsed.messagingSenderId);
    setAppId(parsed.appId);
    setSavedNotice('Config berhasil dibaca ke form di bawah. Klik "Simpan & Aktifkan Firebase" untuk mengaktifkan.');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);

    if (!apiKey.trim() || !authDomain.trim() || !projectId.trim() || !appId.trim()) {
      setError('Kolom apiKey, authDomain, projectId, dan appId wajib diisi.');
      return;
    }

    const nextConfig: FirebaseWebConfig = {
      apiKey: apiKey.trim(),
      authDomain: authDomain.trim(),
      ...(databaseURL.trim() ? { databaseURL: databaseURL.trim() } : {}),
      projectId: projectId.trim(),
      storageBucket: storageBucket.trim() || `${projectId.trim()}.firebasestorage.app`,
      messagingSenderId: messagingSenderId.trim(),
      appId: appId.trim(),
    };

    saveStoredFirebaseConfig(nextConfig);
    setSource('local');
    setSavedNotice('Konfigurasi Firebase disimpan dan aktif!');
    onConfigUpdated();
    onClose();
  };

  const handleResetToDefault = () => {
    clearStoredFirebaseConfig();
    const envCfg = getEnvFirebaseConfig();
    const fallbackCfg = envCfg || DEFAULT_FIREBASE_CONFIG;
    setSource(envCfg ? 'env' : 'default');
    setApiKey(fallbackCfg.apiKey);
    setAuthDomain(fallbackCfg.authDomain);
    setDatabaseURL(fallbackCfg.databaseURL || '');
    setProjectId(fallbackCfg.projectId);
    setStorageBucket(fallbackCfg.storageBucket);
    setMessagingSenderId(fallbackCfg.messagingSenderId);
    setAppId(fallbackCfg.appId);
    setSavedNotice(
      envCfg
        ? 'Beralih kembali ke Environment Variables (VITE_FIREBASE_*).'
        : `Beralih kembali ke proyek default (${DEFAULT_FIREBASE_CONFIG.projectId}).`,
    );
    onConfigUpdated();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Pengaturan Konfigurasi Firebase
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Gratis (Spark Plan) · Sinkronisasi Auth & Cloud Firestore
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup konfigurasi Firebase"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Status Saat Ini */}
          <div
            className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
              source === 'none'
                ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200'
                : 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span className="font-semibold truncate">
                {source === 'env' && 'Aktif dari Environment Vercel (VITE_FIREBASE_*)'}
                {source === 'default' && `Aktif dari Proyek Default (${projectId})`}
                {source === 'local' && `Aktif dari Config Manual (${projectId})`}
                {source === 'none' && 'Firebase belum dikonfigurasi. Tempel firebaseConfig di bawah.'}
              </span>
            </div>
            {source === 'local' && (
              <button
                type="button"
                onClick={handleResetToDefault}
                className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Tempel Cepat Snippet firebaseConfig */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-100">
              Tempel Cepat `firebaseConfig` (JSON atau Snippet JS dari Firebase Console)
            </label>
            <textarea
              rows={4}
              value={pasteInput}
              onChange={(e) => setPasteInput(e.target.value)}
              placeholder={`const firebaseConfig = {\n  apiKey: "AIza...",\n  authDomain: "project-id.firebaseapp.com",\n  projectId: "project-id",\n  storageBucket: "project-id.firebasestorage.app",\n  messagingSenderId: "123456789",\n  appId: "1:123456:web:abcdef"\n};`}
              className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={handleParseSnippet}
              disabled={!pasteInput.trim()}
              className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Ekstrak ke Form</span>
            </button>
          </div>

          {/* Form Field Individual */}
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  apiKey *
                </label>
                <input
                  type="text"
                  required
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="AIza..."
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  authDomain *
                </label>
                <input
                  type="text"
                  required
                  value={authDomain}
                  onChange={(e) => setAuthDomain(e.target.value)}
                  placeholder="project-id.firebaseapp.com"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  projectId *
                </label>
                <input
                  type="text"
                  required
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  placeholder="project-id"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  storageBucket
                </label>
                <input
                  type="text"
                  value={storageBucket}
                  onChange={(e) => setStorageBucket(e.target.value)}
                  placeholder="project-id.appspot.com"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  messagingSenderId
                </label>
                <input
                  type="text"
                  value={messagingSenderId}
                  onChange={(e) => setMessagingSenderId(e.target.value)}
                  placeholder="1234567890"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  appId *
                </label>
                <input
                  type="text"
                  required
                  value={appId}
                  onChange={(e) => setAppId(e.target.value)}
                  placeholder="1:123456:web:abcdef"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  databaseURL (Opsional)
                </label>
                <input
                  type="text"
                  value={databaseURL}
                  onChange={(e) => setDatabaseURL(e.target.value)}
                  placeholder="https://project-id-default-rtdb.asia-southeast1.firebasedatabase.app"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
              </div>
            </div>

            {error && (
              <p className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {error}
              </p>
            )}
            {savedNotice && (
              <p className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 w-full">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{savedNotice}</span>
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors"
            >
              Simpan & Aktifkan Firebase
            </button>
          </form>

          {/* Panduan Setup Firebase Gratis & Rules */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline"
            >
              <HelpCircle className="w-4 h-4" />
              <span>
                {showGuide
                  ? 'Sembunyikan Panduan Setup Firebase Gratis'
                  : 'Lihat Panduan Setup Firebase & Firestore Rules (Gratis)'}
              </span>
            </button>

            {showGuide && (
              <div className="mt-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3 text-xs text-slate-700 dark:text-slate-300">
                <ol className="list-decimal pl-4 space-y-1.5 leading-relaxed">
                  <li>
                    Buat proyek di <strong>console.firebase.google.com</strong> (paket gratis Spark Plan, tanpa kartu kredit).
                  </li>
                  <li>
                    Buka <strong>Authentication → Sign-in method</strong> lalu aktifkan <strong>Google</strong> dan <strong>Email/Password</strong>.
                  </li>
                  <li>
                    Di <strong>Authentication → Settings → Authorized domains</strong>, tambahkan domain Vercel Anda (misal <code>nama-app.vercel.app</code>).
                  </li>
                  <li>
                    Buat database di <strong>Firestore Database</strong> lalu pasang Rules di bawah ini pada tab <strong>Rules</strong> agar data tiap akun terisolasi di <code>users/&#123;uid&#125;/...</code>:
                  </li>
                </ol>

                <div className="relative">
                  <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto">
                    {FIRESTORE_RULES_SNIPPET}
                  </pre>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(FIRESTORE_RULES_SNIPPET);
                      setCopiedRules(true);
                      setTimeout(() => setCopiedRules(false), 2000);
                    }}
                    className="mt-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold inline-flex items-center gap-1.5"
                  >
                    {copiedRules ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Rules Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin firestore.rules</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
