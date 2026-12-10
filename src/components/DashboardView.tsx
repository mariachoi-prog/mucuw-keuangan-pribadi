import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Building2,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Landmark,
  MessageSquareText,
  Mic,
  Plus,
  ReceiptText,
  Smartphone,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import userAvatarImg from '../assets/images/user_profile_avatar_1796112633252.jpg';
import { WALLET_PRESETS } from '../data/defaults';
import {
  CategoryItem,
  GmailAccountProfile,
  MainTab,
  TransactionItem,
  WalletAccount,
  WalletGroup,
  WealthChapter,
  WorkspaceData,
} from '../types/tracker';
import {
  formatDateGroupLabel,
  formatRupiah,
  getMonthYearLabel,
  getTimeGreeting,
  getTodayYMD,
  shiftMonth,
  toMonthKey,
} from '../utils/format';
import { CategoryIcon } from './CategoryIcon';
import { KawaiiCatMascot, PawPrintIcon } from './PawAccent';
import { TxModalInitial } from './TransactionModal';

type PeriodRange = 'bulan' | 'minggu' | 'tahun' | 'semua';

interface DashboardViewProps {
  userName: string;
  activeGmail: GmailAccountProfile;
  userLevel: number;
  simpleMode: boolean;
  workspace: WorkspaceData;
  categories: CategoryItem[];
  totalWalletBalance: number;
  netWorth: number;
  onboarding: {
    step1Done: boolean;
    step2Done: boolean;
    step3Done: boolean;
    step4Done: boolean;
    doneCount: number;
  };
  onToggleSimpleMode: () => void;
  onDismissOnboarding: () => void;
  onToggleSeedTomorrow: () => void;
  onAddWallet: (input: Omit<WalletAccount, 'id' | 'updatedAt'>) => WalletAccount;
  onOpenAiScan: (file?: File | null) => void;
  onOpenQuickAi: (mode: 'voice' | 'chat') => void;
  onOpenNewTx: (initial?: TxModalInitial) => void;
  onEditTx: (tx: TransactionItem) => void;
  onNavigateTab: (tab: MainTab, wealthChapter?: WealthChapter) => void;
}

const WALLET_GROUP_LABEL: Record<WalletGroup, string> = {
  bank: 'Bank',
  digital_bank: 'Bank Digital',
  ewallet: 'E-Wallet',
  cash: 'Tunai',
};

function WalletGroupBadgeIcon({ group }: { group: WalletGroup }) {
  if (group === 'bank') return <Building2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
  if (group === 'digital_bank') return <Landmark className="w-4 h-4 text-pink-500 dark:text-pink-400" />;
  if (group === 'ewallet') return <Smartphone className="w-4 h-4 text-sky-500 dark:text-sky-300" />;
  return <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
}

export function DashboardView({
  userName,
  activeGmail,
  userLevel,
  simpleMode,
  workspace,
  categories,
  totalWalletBalance,
  netWorth,
  onboarding,
  onToggleSimpleMode,
  onDismissOnboarding,
  onToggleSeedTomorrow,
  onAddWallet,
  onOpenAiScan,
  onOpenQuickAi,
  onOpenNewTx,
  onEditTx,
  onNavigateTab,
}: DashboardViewProps) {
  const now = new Date();
  const [periodRange, setPeriodRange] = useState<PeriodRange>('bulan');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [avatarError, setAvatarError] = useState(false);

  // Quick Add Wallet inline form on Home
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [wName, setWName] = useState('');
  const [wInst, setWInst] = useState('');
  const [wGroup, setWGroup] = useState<WalletGroup>('bank');
  const [wBalance, setWBalance] = useState('');

  const activeMonthKey = toMonthKey(year, month);

  const periodTransactions = useMemo(() => {
    const todayYMD = getTodayYMD();
    const todayDate = new Date();
    const weekAgo = new Date(todayDate);
    weekAgo.setDate(todayDate.getDate() - 6);
    const weekAgoYMD = `${weekAgo.getFullYear()}-${String(weekAgo.getMonth() + 1).padStart(2, '0')}-${String(weekAgo.getDate()).padStart(2, '0')}`;

    return workspace.transactions.filter((t) => {
      if (periodRange === 'semua') return true;
      if (periodRange === 'tahun') return t.date.startsWith(`${year}-`);
      if (periodRange === 'minggu') return t.date >= weekAgoYMD && t.date <= todayYMD;
      return t.date.startsWith(activeMonthKey);
    });
  }, [activeMonthKey, periodRange, workspace.transactions, year]);

  const { totalIncome, totalExpense, cashflow, categoryBreakdown } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    const catTotals = new Map<string, number>();

    periodTransactions.forEach((t) => {
      if (t.type === 'income') inc += t.amount;
      if (t.type === 'expense') {
        exp += t.amount;
        catTotals.set(t.categoryId, (catTotals.get(t.categoryId) || 0) + t.amount);
      }
    });

    const breakdown = Array.from(catTotals.entries())
      .map(([catId, amount]) => ({
        category: categories.find((c) => c.id === catId),
        catId,
        amount,
        pct: exp > 0 ? Math.round((amount / exp) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    return {
      totalIncome: inc,
      totalExpense: exp,
      cashflow: inc - exp,
      categoryBreakdown: breakdown,
    };
  }, [categories, periodTransactions]);

  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (onboarding.doneCount / 4) * circumference;

  const avatarSrc = activeGmail.avatarUrl || userAvatarImg;

  const handleSaveQuickWallet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wName.trim()) return;
    onAddWallet({
      name: wName.trim(),
      institution: wInst.trim() || wName.trim(),
      group: wGroup,
      balance: Number(wBalance) || 0,
    });
    setWName('');
    setWInst('');
    setWBalance('');
    setQuickAddOpen(false);
  };

  return (
    <div className="space-y-5 pb-4">
      {/* Header Profil & Mode */}
      <section className="rounded-3xl glossy-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-13 h-13 rounded-2xl overflow-hidden border-2 border-pink-200 dark:border-pink-900/50 bg-gradient-to-br from-[#BAE6FD] to-[#FBCFE8] shrink-0 flex items-center justify-center">
              {!avatarError ? (
                <img
                  src={avatarSrc}
                  alt={`Foto profil ${userName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <KawaiiCatMascot variant="coin" alt={userName} className="w-full h-full" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                {getTimeGreeting()} · {activeGmail.email}
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                  {userName}
                </h1>
                <span className="text-xs font-semibold text-pink-700 dark:text-pink-300 bg-gradient-to-r from-[#E0F2FE] to-[#FCE7F3] dark:from-sky-950/60 dark:to-pink-950/60 px-2.5 py-0.5 rounded-lg tabular-nums inline-flex items-center gap-1">
                  <PawPrintIcon className="w-3 h-3 text-pink-500" />
                  Lvl. {userLevel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <span className="text-xs font-bold tracking-wide text-slate-600 dark:text-slate-300">
              SIMPLE
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={simpleMode}
              aria-label="Toggle mode SIMPLE"
              onClick={onToggleSimpleMode}
              className={`w-12 h-7 rounded-full p-1 transition-colors ${
                simpleMode
                  ? 'bg-gradient-to-r from-sky-500 to-pink-500'
                  : 'bg-sky-100 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  simpleMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Kartu Onboarding "Langkah Awal" */}
      {!workspace.onboardingDismissed && (
        <section className="rounded-3xl glossy-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
                  <circle
                    cx="24"
                    cy="24"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4.5"
                    className="text-sky-100 dark:text-slate-800"
                  />
                  <circle
                    cx="24"
                    cy="24"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="text-pink-500 dark:text-pink-400 transition-all duration-300"
                  />
                </svg>
                <span className="absolute text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                  {onboarding.doneCount}/4
                </span>
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Langkah Awal
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Checklist pengguna baru untuk memulai pencatatan rapi
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onDismissOnboarding}
              aria-label="Tutup kartu Langkah Awal"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-pink-50 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (!onboarding.step1Done) onOpenNewTx({ type: 'expense' });
              }}
              className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-sky-50/70 dark:bg-slate-800/70 hover:bg-sky-100/70 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    onboarding.step1Done
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-sky-400'
                  }`}
                />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  1. Catat transaksi pertama
                </span>
              </span>
              <span
                className={`text-[11px] font-bold shrink-0 ${
                  onboarding.step1Done
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-pink-600 dark:text-pink-400'
                }`}
              >
                {onboarding.step1Done ? 'Beres' : 'Catat'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleSeedTomorrow}
              className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-pink-50/60 dark:bg-slate-800/70 hover:bg-pink-100/60 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {onboarding.step2Done ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Clock className="w-4 h-4 shrink-0 text-amber-500" />
                )}
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  2. Siram bibit: catat lagi besok
                </span>
              </span>
              <span
                className={`text-[11px] font-bold shrink-0 ${
                  onboarding.step2Done
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {onboarding.step2Done ? 'Beres' : 'Besok'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('profil', 'rekening')}
              className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-sky-50/70 dark:bg-slate-800/70 hover:bg-sky-100/70 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    onboarding.step3Done
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-sky-400'
                  }`}
                />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  3. Atur dompet & saldo
                </span>
              </span>
              <span
                className={`text-[11px] font-bold shrink-0 ${
                  onboarding.step3Done
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-sky-600 dark:text-sky-400'
                }`}
              >
                {onboarding.step3Done ? 'Beres' : 'Atur'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenAiScan(null)}
              className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-pink-50/60 dark:bg-slate-800/70 hover:bg-pink-100/60 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    onboarding.step4Done
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-pink-400'
                  }`}
                />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  4. Coba scan struk / tanya AI
                </span>
              </span>
              <span
                className={`text-[11px] font-bold shrink-0 ${
                  onboarding.step4Done
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-pink-600 dark:text-pink-400'
                }`}
              >
                {onboarding.step4Done ? 'Beres' : 'Coba'}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Filter Periode */}
      <section className="flex flex-wrap items-center justify-between gap-2.5">
        <select
          value={periodRange}
          onChange={(e) => setPeriodRange(e.target.value as PeriodRange)}
          aria-label="Pilih rentang waktu"
          className="h-10 px-3.5 rounded-2xl bg-white/90 dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-pink-400"
        >
          <option value="bulan">Bulan Ini</option>
          <option value="minggu">7 Hari Terakhir</option>
          <option value="tahun">Tahun Ini</option>
          <option value="semua">Semua Waktu</option>
        </select>

        {periodRange === 'bulan' && (
          <div className="inline-flex items-center gap-1 rounded-2xl bg-white/90 dark:bg-slate-900 border border-sky-200/80 dark:border-slate-800 px-1.5 py-1">
            <button
              type="button"
              onClick={() => {
                const prev = shiftMonth(year, month, -1);
                setYear(prev.year);
                setMonth(prev.month);
              }}
              aria-label="Bulan sebelumnya"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap">
              {getMonthYearLabel(year, month)}
            </span>
            <button
              type="button"
              onClick={() => {
                const next = shiftMonth(year, month, 1);
                setYear(next.year);
                setMonth(next.month);
              }}
              aria-label="Bulan berikutnya"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-pink-50 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {/* Ringkasan Saldo & Arus Kas (dengan aksen jejak kaki kucing halus) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigateTab('profil', 'rekening')}
          className="relative overflow-hidden rounded-3xl glossy-card p-4 text-left hover:border-pink-300 dark:hover:border-pink-800 transition-colors"
        >
          <PawPrintIcon className="w-11 h-11 text-sky-200/70 dark:text-sky-900/40 absolute -right-1.5 -bottom-1.5 pointer-events-none" />
          <p className="text-xs font-medium text-sky-700 dark:text-sky-300 inline-flex items-center gap-1">
            <PawPrintIcon className="w-3 h-3 text-pink-500" />
            <span>Total Saldo</span>
          </p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-num text-slate-900 dark:text-white truncate">
            {formatRupiah(totalWalletBalance)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {workspace.wallets.length} rekening aktif
          </p>
        </button>

        <div className="rounded-3xl glossy-card p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
            <span>Pemasukan</span>
          </p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-num text-emerald-600 dark:text-emerald-400 truncate">
            {formatRupiah(totalIncome)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Periode terpilih</p>
        </div>

        <div className="rounded-3xl glossy-card p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5 text-rose-600" />
            <span>Pengeluaran</span>
          </p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-num text-rose-600 dark:text-rose-400 truncate">
            {formatRupiah(totalExpense)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Periode terpilih</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('profil', 'bulan-ini')}
          className="relative overflow-hidden rounded-3xl glossy-card p-4 text-left hover:border-sky-300 dark:hover:border-sky-800 transition-colors"
        >
          <PawPrintIcon className="w-11 h-11 text-pink-200/70 dark:text-pink-900/40 absolute -right-1.5 -bottom-1.5 pointer-events-none" />
          <p className="text-xs font-medium text-pink-600 dark:text-pink-300 inline-flex items-center gap-1">
            <PawPrintIcon className="w-3 h-3 text-sky-500" />
            <span>Kekayaan Bersih</span>
          </p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-num text-sky-700 dark:text-sky-300 truncate">
            {formatRupiah(netWorth)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Arus kas: {formatRupiah(cashflow, true)}
          </p>
        </button>
      </section>

      {/* Daftar Semua Dompet & Rekening Aktif (Tanpa Batas / Tanpa Slice) */}
      <section className="rounded-3xl glossy-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Wallet className="w-4 h-4 text-pink-500" />
              <span>Semua Dompet & Rekening ({workspace.wallets.length})</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Menampilkan seluruh dompetmu secara lengkap & tersinkron otomatis ke Cloud Firestore
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuickAddOpen((v) => !v)}
              className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
            >
              <PawPrintIcon className="w-3.5 h-3.5 text-pink-100" />
              <span>+ Tambah Dompet</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('profil', 'rekening')}
              className="min-h-[40px] px-3 py-2 rounded-2xl bg-sky-50 dark:bg-slate-800 text-sky-700 dark:text-sky-300 text-xs font-semibold hover:bg-sky-100 dark:hover:bg-slate-700"
            >
              Kelola
            </button>
          </div>
        </div>

        {quickAddOpen && (
          <form
            onSubmit={handleSaveQuickWallet}
            className="p-3.5 rounded-2xl bg-gradient-to-r from-[#F0F9FF] to-[#FDF2F8] dark:from-slate-800/80 dark:to-slate-800/80 border border-sky-200 dark:border-pink-900/40 space-y-3"
          >
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Pilih cepat preset populer:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {WALLET_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      setWName(p.name);
                      setWInst(p.institution);
                      setWGroup(p.group);
                    }}
                    className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-700 hover:border-pink-400 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={wName}
                onChange={(e) => setWName(e.target.value)}
                placeholder="Nama dompet (cth: blu by BCA)"
                className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-xs sm:text-sm"
              />
              <select
                value={wGroup}
                onChange={(e) => setWGroup(e.target.value as WalletGroup)}
                className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-xs sm:text-sm"
              >
                <option value="bank">Bank</option>
                <option value="digital_bank">Bank Digital</option>
                <option value="ewallet">E-Wallet</option>
                <option value="cash">Cash (Tunai)</option>
              </select>
              <input
                type="number"
                required
                value={wBalance}
                onChange={(e) => setWBalance(e.target.value)}
                placeholder="Saldo awal (Rp)"
                className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-xs sm:text-sm font-num"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-4 h-10 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Simpan Dompet</span>
              </button>
              <button
                type="button"
                onClick={() => setQuickAddOpen(false)}
                className="px-3 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        {workspace.wallets.length === 0 ? (
          <div className="p-6 rounded-2xl bg-gradient-to-r from-[#F0F9FF] to-[#FDF2F8] dark:from-slate-800/60 dark:to-slate-800/60 border border-sky-100 dark:border-slate-700 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <KawaiiCatMascot
              variant="coin"
              alt="Maskot kucing kawaii dompet kosong"
              className="w-20 h-20 rounded-3xl shrink-0"
            />
            <div className="flex-1 space-y-1.5">
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Belum ada dompet. Total aset masih Rp 0!
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Tambahkan Mandiri, blu by BCA, SeaBank, GoPay, DANA, atau Cash tanpa batas jumlah.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="min-h-[42px] px-4 py-2 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold shrink-0 inline-flex items-center gap-1.5"
            >
              <PawPrintIcon className="w-3.5 h-3.5" />
              <span>+ Tambah Dompet Pertamamu</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {workspace.wallets.map((w) => (
              <div
                key={w.id}
                className="p-3.5 rounded-2xl bg-gradient-to-br from-white via-[#F7FBFF] to-[#FDF4FA] dark:from-slate-800/80 dark:via-slate-900 dark:to-slate-800/80 border border-sky-100 dark:border-pink-950/50 flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#BAE6FD]/60 to-[#FBCFE8]/60 dark:from-sky-950/60 dark:to-pink-950/60 flex items-center justify-center shrink-0">
                    <WalletGroupBadgeIcon group={w.group} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                      {w.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {WALLET_GROUP_LABEL[w.group]} · {w.institution}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs sm:text-sm font-extrabold font-num text-slate-900 dark:text-white">
                    {formatRupiah(w.balance)}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenNewTx({ type: 'expense', walletId: w.id })}
                    className="text-[11px] font-bold text-pink-600 dark:text-pink-400 hover:underline"
                  >
                    + Catat
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Kartu AI Summary & Aksi Cepat Kilat (dengan Maskot Kucing Pastel) */}
      <section className="rounded-3xl bg-gradient-to-br from-[#E0F2FE] via-[#F5F8FF] to-[#FCE7F3] dark:from-sky-950/60 dark:via-slate-900 dark:to-pink-950/40 border border-sky-200/80 dark:border-pink-900/60 p-4 sm:p-5 space-y-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-pink-600 dark:text-pink-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Summary & Catat Kilat 100% Gratis</span>
            </div>
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Catat Kilat dengan Asisten Kucing
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
              Foto struk belanja/QRIS, ucapkan perintah suara, tempel teks mutasi, atau pilih dompet cepat di bawah.
            </p>
          </div>
          <KawaiiCatMascot
            variant="coach"
            alt="Maskot kucing kawaii AI Summary"
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl shrink-0"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => onOpenAiScan(null)}
            className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-all shadow-sm"
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span>Foto Struk / QRIS</span>
            <PawPrintIcon className="w-3.5 h-3.5 text-pink-100 shrink-0" />
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickAi('voice')}
            className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-white/95 dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-xs font-bold text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Mic className="w-4 h-4 shrink-0" />
            <span>Perintah Suara</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickAi('chat')}
            className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-white/95 dark:bg-slate-900 border border-pink-200 dark:border-slate-700 text-xs font-bold text-pink-600 dark:text-pink-300 hover:bg-pink-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-2 transition-colors"
          >
            <MessageSquareText className="w-4 h-4 shrink-0" />
            <span>Paste Teks / Chat Bot</span>
          </button>
        </div>

        {/* Quick Actions Carousel Dompet (Menampilkan Seluruh Rekening Tanpa Batas) */}
        {workspace.wallets.length > 0 && (
          <div className="pt-1 space-y-1.5">
            <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
              Quick Actions · Catat Cepat dari Semua Dompet ({workspace.wallets.length})
            </p>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {workspace.wallets.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onOpenNewTx({ type: 'expense', walletId: w.id })}
                  className="shrink-0 min-h-[40px] px-3 py-1.5 rounded-2xl bg-white/95 dark:bg-slate-900 border border-sky-200/80 dark:border-pink-900/50 hover:border-pink-400 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <PawPrintIcon className="w-3 h-3 text-pink-500 shrink-0" />
                  <span className="whitespace-nowrap">{w.name}</span>
                  <span className="text-[11px] font-num text-sky-700 dark:text-sky-300 whitespace-nowrap">
                    {formatRupiah(w.balance)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Mode Detail (tersembunyi saat SIMPLE aktif) */}
      {!simpleMode && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 rounded-3xl glossy-card p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Pengeluaran per Kategori
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('rencana')}
                className="text-xs font-semibold text-pink-600 dark:text-pink-400 hover:underline"
              >
                Atur Anggaran
              </button>
            </div>

            {categoryBreakdown.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <KawaiiCatMascot
                  variant="coin"
                  alt="Maskot kucing belum ada pengeluaran"
                  className="w-14 h-14 rounded-2xl mx-auto"
                />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada pengeluaran pada periode ini.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {categoryBreakdown.map(({ category, catId, amount, pct }) => (
                  <div key={catId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
                        <span
                          className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                            category?.bgClass || 'bg-slate-100 dark:bg-slate-800'
                          } ${category?.colorClass || 'text-slate-600'}`}
                        >
                          <CategoryIcon icon={category?.icon || 'wallet'} emoji={category?.emoji} className="w-3.5 h-3.5" />
                        </span>
                        <span>{category?.name || 'Lainnya'}</span>
                      </span>
                      <span className="font-semibold font-num text-slate-900 dark:text-white">
                        {formatRupiah(amount)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-sky-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 to-pink-400"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 rounded-3xl glossy-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Transaksi Terbaru
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('transaksi')}
                className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
              >
                Lihat Semua
              </button>
            </div>

            {periodTransactions.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <KawaiiCatMascot
                  variant="coin"
                  alt="Maskot kucing belum ada transaksi"
                  className="w-16 h-16 rounded-2xl mx-auto"
                />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada catatan transaksi di periode ini.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenNewTx({ type: 'expense' })}
                    className="px-4 py-2 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <PawPrintIcon className="w-3.5 h-3.5" />
                    <span>+ Tambah Manual</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAiScan(null)}
                    className="px-4 py-2 rounded-2xl bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-xs font-semibold"
                  >
                    Scan Struk AI
                  </button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-sky-100/80 dark:divide-slate-800">
                {periodTransactions.slice(0, 6).map((tx) => {
                  const cat = categories.find((c) => c.id === tx.categoryId);
                  const wal = workspace.wallets.find((w) => w.id === tx.walletId);
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => onEditTx(tx)}
                      className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-sky-50/50 dark:hover:bg-slate-800/50 px-2 rounded-xl transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            tx.type === 'transfer'
                              ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400'
                              : `${cat?.bgClass || 'bg-slate-100 dark:bg-slate-800'} ${cat?.colorClass || 'text-slate-600'}`
                          }`}
                        >
                          <CategoryIcon
                            icon={tx.type === 'transfer' ? 'repeat' : cat?.icon || 'wallet'}
                            emoji={tx.type === 'transfer' ? undefined : cat?.emoji}
                            className="w-4 h-4"
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {tx.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {wal?.name || 'Rekening'} · {formatDateGroupLabel(tx.date)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-bold font-num shrink-0 ${
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : tx.type === 'transfer'
                              ? 'text-sky-600 dark:text-sky-400'
                              : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                        {formatRupiah(tx.amount)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
