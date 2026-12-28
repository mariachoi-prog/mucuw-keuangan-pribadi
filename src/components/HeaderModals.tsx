import {
  AlertTriangle,
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  HeartPulse,
  HelpCircle,
  ImagePlus,
  Info,
  LayoutGrid,
  Loader2,
  LogOut,
  MessageCircle,
  Plus,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Store,
  Target,
  Trash2,
  Upload,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { NotificationAlert } from '../hooks/useTrackerStore';
import {
  CategoryItem,
  GmailAccountProfile,
  HouseholdMember,
  MainTab,
  TrackerRootState,
  WidgetSettings,
  WorkspaceData,
} from '../types/tracker';
import { formatRupiah, maskRupiahText, PrivacyStyle } from '../utils/format';

interface HeaderModalsProps {
  activeModal: 'menu' | 'help' | 'collab' | 'notifications' | 'settings' | null;
  onClose: () => void;
  root: TrackerRootState;
  workspace: WorkspaceData;
  activeGmail: GmailAccountProfile;
  totalWalletBalance: number;
  alerts: NotificationAlert[];
  categories: CategoryItem[];
  onNavigateTab: (tab: MainTab) => void;
  onUpdateUserName: (name: string) => void;
  onToggleDarkMode: () => void;
  onToggleSimpleMode: () => void;
  onSetSimpleMode?: (simple: boolean) => void;
  onSetLanguage: (lang: 'id' | 'en') => void;
  onToggleBusinessMode: () => void;
  privacyMode: boolean;
  privacyStyle: PrivacyStyle;
  onTogglePrivacyMode: () => void;
  onSetPrivacyStyle: (style: PrivacyStyle) => void;
  onCreateWorkspace: (name: string) => void;
  onSelectWorkspace: (id: string) => void;
  onAddCustomCategory: (input: { name: string; type: 'expense' | 'income'; emoji: string }) => void;
  onDeleteCustomCategory: (id: string) => void;
  onUpdateWidgetSettings: (patch: Partial<WidgetSettings>) => void;
  onAddHouseholdMember: (name: string, role: HouseholdMember['role'], email?: string) => void;
  onRemoveHouseholdMember: (id: string) => void;
  onSetActiveMemberName: (name: string) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => { ok: boolean; message: string };
  onExportCsv: () => void;
  onResetWorkspace: () => void;
  onReopenOnboarding: () => void;
  onOpenFirebaseConfig: () => void;
  onLogoutGmail: () => void;
  syncStatus?: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt?: string | null;
  syncError?: string | null;
  onForceSyncToCloud?: () => Promise<{ ok: boolean; message: string }>;
}

const EMOJI_CHOICES = ['☕', '🍕', '🛵', '🛍️', '💊', '💼', '🎮', '🏠', '📱', '📦', '🎁', '✨'];

async function compressImageToDataUrl(file: File, maxSize = 260): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca gambar'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function HeaderModals({
  activeModal,
  onClose,
  root,
  workspace,
  activeGmail,
  totalWalletBalance,
  alerts,
  categories,
  onNavigateTab,
  onUpdateUserName,
  onToggleDarkMode,
  onToggleSimpleMode,
  onSetSimpleMode,
  onSetLanguage,
  onToggleBusinessMode,
  privacyMode,
  privacyStyle,
  onTogglePrivacyMode,
  onSetPrivacyStyle,
  onCreateWorkspace,
  onSelectWorkspace,
  onAddCustomCategory,
  onDeleteCustomCategory,
  onUpdateWidgetSettings,
  onAddHouseholdMember,
  onRemoveHouseholdMember,
  onSetActiveMemberName,
  onExportJson,
  onImportJson,
  onExportCsv,
  onResetWorkspace,
  onReopenOnboarding,
  onOpenFirebaseConfig,
  onLogoutGmail,
  syncStatus = 'idle',
  lastSyncedAt,
  syncError,
  onForceSyncToCloud,
}: HeaderModalsProps) {
  const [nameInput, setNameInput] = useState(root.userName);
  const [newWsInput, setNewWsInput] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<HouseholdMember['role']>('Pasangan');
  const [memberEmail, setMemberEmail] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [forceSyncLoading, setForceSyncLoading] = useState(false);
  const [forceSyncMsg, setForceSyncMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Custom Category form
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<'expense' | 'income'>('expense');
  const [catEmoji, setCatEmoji] = useState('☕');

  if (!activeModal) return null;

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const res = onImportJson(reader.result);
      setImportMsg({ ok: res.ok, text: res.message });
    };
    reader.readAsText(file);
  };

  const handleWidgetImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      onUpdateWidgetSettings({ imageDataUrl: compressed });
    } catch {
      // Ignore invalid image quietly
    }
  };

  if (activeModal === 'menu') {
    const allNavItems: { id: MainTab; label: string; desc: string; icon: typeof LayoutGrid; proOnly?: boolean }[] = [
      { id: 'beranda', label: 'Beranda', desc: 'Ringkasan & kartu dompet pastel', icon: LayoutGrid },
      { id: 'transaksi', label: 'Transaksi', desc: root.simpleMode ? 'Riwayat harian & filter dompet' : 'Riwayat & heatmap harian', icon: ReceiptText },
      { id: 'rencana', label: 'Target', desc: 'Kantong, anggaran & tagihan', icon: Target },
      { id: 'lainnya', label: 'Lainnya', desc: 'Semua fitur & alat bantu', icon: LayoutGrid },
      { id: 'komunitas', label: 'Komunitas', desc: 'Tantangan & diskusi', icon: MessageCircle, proOnly: true },
      { id: 'profil', label: 'Profil & Kekayaan', desc: 'Rekening, aset, & utang', icon: User, proOnly: true },
      { id: 'kesehatan', label: root.simpleMode ? 'Report Singkat' : 'Kesehatan Finansial', desc: root.simpleMode ? 'Arus kas & AI summary singkat' : 'Skor & rasio keuangan', icon: HeartPulse },
    ];
    const navItems = root.simpleMode ? allNavItems.filter((item) => !item.proOnly) : allNavItems;

    return (
      <div className="fixed inset-0 z-50 flex bg-slate-950/50 backdrop-blur-sm">
        <div className="w-80 max-w-[85vw] h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between overflow-y-auto">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Menu Navigasi
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{workspace.name}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup menu"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-gradient-to-r from-sky-50 to-pink-50 dark:from-slate-800/80 dark:to-slate-800/80 border border-pink-200/70 dark:border-slate-700/80 flex items-center gap-3">
              {activeGmail.avatarUrl ? (
                <img
                  src={activeGmail.avatarUrl}
                  alt={activeGmail.name}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover shrink-0 border border-pink-200 dark:border-slate-700"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-500 to-pink-500 flex items-center justify-center text-white font-bold text-sm shrink-0">
                  {(activeGmail.name?.[0] || activeGmail.email?.[0] || 'U').toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {activeGmail.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {activeGmail.email}
                </p>
              </div>
            </div>

            <div className="p-2 rounded-2xl bg-sky-50/80 dark:bg-slate-800/80 border border-sky-100 dark:border-slate-700 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 pl-1">
                Mode Tampilan
              </span>
              <div className="inline-flex items-center p-0.5 rounded-xl bg-white dark:bg-slate-900 border border-pink-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => (onSetSimpleMode ? onSetSimpleMode(true) : !root.simpleMode && onToggleSimpleMode())}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    root.simpleMode
                      ? 'bg-sky-500 text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  SIMPLE
                </button>
                <button
                  type="button"
                  onClick={() => (onSetSimpleMode ? onSetSimpleMode(false) : root.simpleMode && onToggleSimpleMode())}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    !root.simpleMode
                      ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  PRO ✨
                </button>
              </div>
            </div>

            <div className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigateTab(item.id);
                      onClose();
                    }}
                    className="w-full px-3 py-2.5 rounded-xl flex items-center gap-3 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <span className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.label}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Ruang Kerja</p>
              {root.workspaces.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    onSelectWorkspace(ws.id);
                    onClose();
                  }}
                  className={`w-full px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between ${
                    ws.id === workspace.id
                      ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">{ws.name}</span>
                  {ws.id === workspace.id && <Check className="w-4 h-4" />}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <button
              type="button"
              onClick={onExportJson}
              className="w-full min-h-[42px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Cadangkan Data (JSON)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogoutGmail();
              }}
              className="w-full min-h-[42px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar (Logout)</span>
            </button>
          </div>
        </div>
        <div className="flex-1" onClick={onClose} />
      </div>
    );
  }

  const customCats = categories.filter((c) => c.isCustom);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-pink-100 dark:border-slate-800 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-gradient-to-r from-sky-50/95 via-white/95 to-pink-50/95 dark:from-slate-900/95 dark:via-slate-900/95 dark:to-slate-900/95 backdrop-blur-md border-b border-pink-100/80 dark:border-slate-800">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {activeModal === 'help' && 'Panduan Singkat'}
            {activeModal === 'collab' && 'Keluarga & Kolaborasi'}
            {activeModal === 'notifications' && 'Notifikasi Keuangan'}
            {activeModal === 'settings' && 'Pengaturan & Sinkronisasi'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {activeModal === 'help' && (
            <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
              <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 flex gap-3">
                <HelpCircle className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed">
                  Seluruh dompet, transaksi, kategori, widget, dan profil tersinkron otomatis secara real-time di <strong>Cloud Firestore</strong> pada path terisolasi <code>users/&#123;uid&#125;/...</code> sehingga data selalu sama saat dibuka dari HP maupun laptop.
                </p>
              </div>
              <ol className="space-y-2.5 text-xs leading-relaxed list-decimal pl-4">
                <li>
                  <strong>Atur Rekening:</strong> Masuk ke tab <em>Profil → Rekening</em> untuk menambah Bank (Livin&apos; Mandiri, Blu BCA, SeaBank), E-Wallet (GoPay, DANA), atau Cash beserta saldo awalnya.
                </li>
                <li>
                  <strong>Catat Harian:</strong> Tekan tombol biru <strong>+</strong> di kanan bawah kapan saja untuk mencatat pengeluaran, pemasukan, transfer, input suara, atau rincian struk belanja.
                </li>
                <li>
                  <strong>Anggaran & Target:</strong> Buka tab <em>Rencana</em> untuk menentukan batas belanja bulanan, target tabungan, dan Auto-Deposit.
                </li>
                <li>
                  <strong>Skor Kesehatan:</strong> Tab <em>Kesehatan</em> menghitung rasio tabungan, dana darurat, dan utang terhadap aset secara otomatis.
                </li>
              </ol>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-sm font-bold hover:from-sky-600 hover:to-pink-600 shadow-md shadow-pink-500/20"
              >
                Mengerti, Mulai Catat
              </button>
            </div>
          )}

          {activeModal === 'collab' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Tambahkan anggota keluarga atau pasangan tanpa batas di ruang kerja{' '}
                <strong>{workspace.name}</strong>. Pilih siapa yang sedang aktif mencatat agar setiap transaksi tercatat jelas pembuatnya.
              </p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                {workspace.householdMembers.map((m) => {
                  const isActiveRecorder = workspace.activeMemberName === m.name;
                  return (
                    <div key={m.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {m.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {m.role}
                          {m.email ? ` · ${m.email}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSetActiveMemberName(m.name)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                            isActiveRecorder
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                          }`}
                        >
                          {isActiveRecorder ? 'Pencatat Aktif' : 'Pilih Pencatat'}
                        </button>
                        {m.role !== 'Pemilik' && (
                          <button
                            type="button"
                            onClick={() => onRemoveHouseholdMember(m.id)}
                            aria-label={`Hapus ${m.name}`}
                            className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-2.5">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-blue-600" />
                  <span>Tambah Anggota Keluarga</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="Nama anggota"
                    className="h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <select
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value as HouseholdMember['role'])}
                    className="h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value="Pasangan">Pasangan</option>
                    <option value="Anggota">Anggota</option>
                  </select>
                </div>
                <input
                  type="email"
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  placeholder="Email catatan (opsional)"
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!memberName.trim()) return;
                      onAddHouseholdMember(memberName, memberRole, memberEmail);
                      setMemberName('');
                      setMemberEmail('');
                    }}
                    className="flex-1 min-h-[40px] rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                  >
                    Tambah Anggota
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        `Yuk gabung catat keuangan di ruang "${workspace.name}"!`,
                      );
                      setCopiedInvite(true);
                      setTimeout(() => setCopiedInvite(false), 2000);
                    }}
                    className="px-3 min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                  >
                    {copiedInvite ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedInvite ? 'Tersalin' : 'Salin Ajakan'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeModal === 'notifications' && (
            <div className="space-y-3">
              {alerts.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <Info className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Semua terkendali
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Belum ada peringatan anggaran atau tagihan jatuh tempo saat ini.
                  </p>
                </div>
              ) : (
                alerts.map((al) => (
                  <div
                    key={al.id}
                    className={`p-3.5 rounded-xl border flex gap-3 ${
                      al.severity === 'danger'
                        ? 'bg-rose-50/70 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900'
                        : al.severity === 'warning'
                          ? 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900'
                          : 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900'
                    }`}
                  >
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        al.severity === 'danger'
                          ? 'text-rose-600 dark:text-rose-400'
                          : al.severity === 'warning'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-blue-600 dark:text-blue-400'
                      }`}
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{al.title}</p>
                      <p
                        className={`text-xs text-slate-600 dark:text-slate-300 mt-0.5 ${
                          al.description.includes('Rp ') ? 'privacy-blur' : ''
                        }`}
                      >
                        {maskRupiahText(al.description)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeModal === 'settings' && (
            <div className="space-y-4">
              {/* Akun Firebase Terhubung */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {activeGmail.avatarUrl ? (
                    <img
                      src={activeGmail.avatarUrl}
                      alt={activeGmail.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                      {(activeGmail.name?.[0] || activeGmail.email?.[0] || 'U').toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {activeGmail.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {activeGmail.email}
                    </p>
                    {syncStatus === 'error' ? (
                      <p className="text-[10px] text-rose-600 dark:text-rose-400 font-bold inline-flex items-center gap-1 mt-0.5">
                        <AlertTriangle className="w-3 h-3" />
                        <span>Gagal sinkron ke Cloud Firestore</span>
                      </p>
                    ) : syncStatus === 'syncing' ? (
                      <p className="text-[10px] text-sky-600 dark:text-sky-400 font-semibold inline-flex items-center gap-1 mt-0.5">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Menyinkronkan ke Cloud Firestore...</span>
                      </p>
                    ) : (
                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold inline-flex items-center gap-1 mt-0.5">
                        <Cloud className="w-3 h-3" />
                        <span>
                          ☁️ Tersinkron ke Cloud (users/{activeGmail.uid?.slice(0, 6)}…)
                          {lastSyncedAt
                            ? ` · ${new Date(lastSyncedAt).toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}`
                            : ''}
                        </span>
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLogoutGmail();
                  }}
                  className="min-h-[36px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </button>
              </div>

              {syncError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{syncError}</span>
                </div>
              )}

              {/* Tombol Sync Ulang / Upload Data Lokal ke Cloud */}
              {onForceSyncToCloud && (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={forceSyncLoading}
                    onClick={() => {
                      setForceSyncLoading(true);
                      setForceSyncMsg(null);
                      void onForceSyncToCloud().then((res) => {
                        setForceSyncLoading(false);
                        setForceSyncMsg({ ok: res.ok, text: res.message });
                      });
                    }}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm shadow-pink-500/20"
                  >
                    {forceSyncLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    <span>
                      {forceSyncLoading
                        ? 'Sedang Mengunggah ke Cloud Firestore...'
                        : 'Sync Ulang / Upload Data Lokal ke Cloud'}
                    </span>
                  </button>
                  {forceSyncMsg && (
                    <p
                      className={`p-2.5 rounded-xl text-xs font-semibold ${
                        forceSyncMsg.ok
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
                      }`}
                    >
                      {forceSyncMsg.text}
                    </p>
                  )}
                </div>
              )}

              {/* Konfigurasi Firebase */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFirebaseConfig();
                }}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200 text-xs font-bold inline-flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <Database className="w-4 h-4 text-amber-600" />
                  <span>Pengaturan Konfigurasi Firebase</span>
                </span>
                <span className="text-[11px] underline">Kelola</span>
              </button>

              {/* Nama Pengguna (profileSettings) */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Nama Tampilan
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => onUpdateUserName(nameInput)}
                    className="px-4 h-10 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                  >
                    Simpan
                  </button>
                </div>
              </div>

              {/* Tampilan, Bahasa & Mode Bisnis (profileSettings) */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                <div className="px-3.5 py-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">Mode Gelap</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Nyaman di mata saat malam hari
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleDarkMode}
                    className={`w-12 h-7 rounded-full p-1 transition-colors ${
                      root.darkMode ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        root.darkMode ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
                <div className="px-3.5 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Mode Tampilan
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                          !root.simpleMode
                            ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white'
                            : 'bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200'
                        }`}
                      >
                        {!root.simpleMode ? 'PRO ✨' : 'SIMPLE'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Bebas ganti Simple ↔ Pro tanpa mengubah data Cloud Firestore
                    </p>
                  </div>
                  <div className="inline-flex items-center p-1 rounded-2xl bg-sky-50 dark:bg-slate-800 border border-pink-100 dark:border-slate-700 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onSetSimpleMode
                          ? onSetSimpleMode(true)
                          : !root.simpleMode && onToggleSimpleMode()
                      }
                      className={`min-h-[34px] px-3 rounded-xl text-xs font-bold transition-all ${
                        root.simpleMode
                          ? 'bg-sky-500 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      SIMPLE
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSetSimpleMode
                          ? onSetSimpleMode(false)
                          : root.simpleMode && onToggleSimpleMode()
                      }
                      className={`min-h-[34px] px-3 rounded-xl text-xs font-bold transition-all ${
                        !root.simpleMode
                          ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      PRO ✨
                    </button>
                  </div>
                </div>
                <div className="px-3.5 py-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                        {privacyMode ? (
                          <EyeOff className="w-4 h-4 text-pink-500 shrink-0" />
                        ) : (
                          <Eye className="w-4 h-4 text-sky-500 shrink-0" />
                        )}
                        <span>Mode Privasi / Sensor Saldo</span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Sembunyikan angka keuangan di layar tanpa mengubah data asli
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onTogglePrivacyMode}
                      aria-label={privacyMode ? 'Nonaktifkan sensor saldo' : 'Aktifkan sensor saldo'}
                      aria-pressed={privacyMode}
                      className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
                        privacyMode
                          ? 'bg-gradient-to-r from-sky-500 to-pink-500'
                          : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                          privacyMode ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Gaya sensor:
                    </span>
                    <div className="inline-flex items-center p-1 rounded-2xl bg-sky-50 dark:bg-slate-800 border border-pink-100 dark:border-slate-700 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSetPrivacyStyle('dots')}
                        className={`min-h-[32px] px-3 rounded-xl text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                          privacyStyle === 'dots'
                            ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Rp ••••••
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetPrivacyStyle('blur')}
                        className={`min-h-[32px] px-3 rounded-xl text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                          privacyStyle === 'blur'
                            ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Blur Kaca
                      </button>
                    </div>
                  </div>
                </div>
                <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                      <Store className="w-4 h-4 text-purple-600" />
                      <span>Mode Bisnis / Mini POS</span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tampilkan catatan item & kasir usaha
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleBusinessMode}
                    className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                      root.businessMode ? 'bg-purple-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        root.businessMode ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
                <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">Bahasa</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Preferensi bahasa tersimpan di profil
                    </p>
                  </div>
                  <select
                    value={root.language}
                    onChange={(e) => onSetLanguage(e.target.value === 'en' ? 'en' : 'id')}
                    className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    <option value="id">Indonesia</option>
                    <option value="en">English</option>
                  </select>
                </div>
              </div>

              {/* Kategori Kustom & Emoji */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Kategori Kustom & Emoji
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {EMOJI_CHOICES.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setCatEmoji(em)}
                      className={`w-8 h-8 rounded-lg text-sm flex items-center justify-center border ${
                        catEmoji === em
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="Nama kategori baru"
                    className="flex-1 h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <select
                    value={catType}
                    onChange={(e) => setCatType(e.target.value as 'expense' | 'income')}
                    className="h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value="expense">Keluar</option>
                    <option value="income">Masuk</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (!catName.trim()) return;
                      onAddCustomCategory({ name: catName, type: catType, emoji: catEmoji });
                      setCatName('');
                    }}
                    className="px-3 h-9 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah</span>
                  </button>
                </div>
                {customCats.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {customCats.map((c) => (
                      <span
                        key={c.id}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <span>{c.emoji}</span>
                        <span>{c.name}</span>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomCategory(c.id)}
                          aria-label={`Hapus kategori ${c.name}`}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Pengaturan & Gambar Widget iOS */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-blue-600" />
                    <span>Pengaturan Widget iOS</span>
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateWidgetSettings({ enabled: !root.widgetSettings.enabled })
                    }
                    className={`w-10 h-6 rounded-full p-0.5 transition-colors ${
                      root.widgetSettings.enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        root.widgetSettings.enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Live Preview Widget iOS */}
                <div
                  className={`rounded-2xl p-3.5 text-white relative overflow-hidden shadow-sm ${
                    root.widgetSettings.accentColor === 'purple'
                      ? 'bg-gradient-to-br from-purple-500 to-pink-500'
                      : root.widgetSettings.accentColor === 'emerald'
                        ? 'bg-gradient-to-br from-emerald-500 to-teal-600'
                        : root.widgetSettings.accentColor === 'pink'
                          ? 'bg-gradient-to-br from-pink-500 to-rose-500'
                          : 'bg-gradient-to-br from-blue-600 to-indigo-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] text-white/80 font-semibold truncate">
                        {root.widgetSettings.subtitle}
                      </p>
                      <p className="text-sm font-bold truncate">{root.widgetSettings.title}</p>
                      {root.widgetSettings.showBalance && (
                        <p className="mt-1.5 text-lg font-extrabold font-num">
                          {formatRupiah(totalWalletBalance)}
                        </p>
                      )}
                    </div>
                    {root.widgetSettings.imageDataUrl && (
                      <img
                        src={root.widgetSettings.imageDataUrl}
                        alt="Gambar Widget iOS"
                        className="w-14 h-14 rounded-2xl object-cover border-2 border-white/50 shrink-0"
                      />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={root.widgetSettings.title}
                    onChange={(e) => onUpdateWidgetSettings({ title: e.target.value })}
                    placeholder="Judul Widget"
                    className="h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <select
                    value={root.widgetSettings.accentColor}
                    onChange={(e) =>
                      onUpdateWidgetSettings({
                        accentColor: e.target.value as WidgetSettings['accentColor'],
                      })
                    }
                    className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value="blue">Warna Biru</option>
                    <option value="purple">Warna Lavender</option>
                    <option value="pink">Warna Pink Pastel</option>
                    <option value="emerald">Warna Mint</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <label className="cursor-pointer flex-1 min-h-[36px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5">
                    <ImagePlus className="w-3.5 h-3.5 text-blue-600" />
                    <span>Pilih Gambar Widget iOS</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleWidgetImageChange(e)}
                      className="hidden"
                    />
                  </label>
                  {root.widgetSettings.imageDataUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateWidgetSettings({ imageDataUrl: '' })}
                      className="px-3 min-h-[36px] rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-semibold"
                    >
                      Hapus Foto
                    </button>
                  )}
                </div>
              </div>

              {/* Buat Ruang Kerja Baru */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Tambah Ruang Kerja / Dompet Utama
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newWsInput}
                    onChange={(e) => setNewWsInput(e.target.value)}
                    placeholder="cth: Keuangan Keluarga"
                    className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newWsInput.trim()) return;
                      onCreateWorkspace(newWsInput);
                      setNewWsInput('');
                    }}
                    className="px-4 h-10 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold"
                  >
                    Buat
                  </button>
                </div>
              </div>

              {/* Export & Import */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Cadangkan & Pulihkan Data
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={onExportJson}
                    className="min-h-[42px] px-3 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export JSON</span>
                  </button>
                  <label className="cursor-pointer min-h-[42px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import JSON</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportFile}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={onExportCsv}
                    className="min-h-[42px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Unduh CSV</span>
                  </button>
                </div>
                {importMsg && (
                  <p
                    className={`p-2.5 rounded-xl text-xs font-semibold ${
                      importMsg.ok
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                    }`}
                  >
                    {importMsg.text}
                  </p>
                )}
              </div>

              {/* Onboarding & Reset */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                {workspace.onboardingDismissed && (
                  <button
                    type="button"
                    onClick={() => {
                      onReopenOnboarding();
                      onClose();
                    }}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Tampilkan Checklist Awal
                  </button>
                )}

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="ml-auto text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Ruang Ini</span>
                  </button>
                ) : (
                  <div className="w-full p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                      Kosongkan semua data di {workspace.name}?
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onResetWorkspace();
                          setConfirmReset(false);
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                      >
                        Ya, Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 text-xs font-semibold"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
