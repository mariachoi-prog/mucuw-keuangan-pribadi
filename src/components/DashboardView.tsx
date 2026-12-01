import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ReceiptText,
  Sparkles,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import userAvatarImg from '../assets/images/user_profile_avatar_1796112633252.jpg';
import {
  CategoryItem,
  MainTab,
  TransactionItem,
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
import { TxModalInitial } from './TransactionModal';

type PeriodRange = 'bulan' | 'minggu' | 'tahun' | 'semua';

interface DashboardViewProps {
  userName: string;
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
  onOpenHelpGuide: () => void;
  onOpenNewTx: (initial?: TxModalInitial) => void;
  onEditTx: (tx: TransactionItem) => void;
  onNavigateTab: (tab: MainTab, wealthChapter?: WealthChapter) => void;
}

export function DashboardView({
  userName,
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
  onOpenHelpGuide,
  onOpenNewTx,
  onEditTx,
  onNavigateTab,
}: DashboardViewProps) {
  const now = new Date();
  const [periodRange, setPeriodRange] = useState<PeriodRange>('bulan');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);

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

  // SVG circular progress math
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (onboarding.doneCount / 4) * circumference;

  const handleReceiptPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiptPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-5 pb-4">
      {/* Header Profil & Mode */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-13 h-13 rounded-2xl overflow-hidden border border-blue-100 dark:border-slate-700 bg-blue-50 dark:bg-slate-800 shrink-0 flex items-center justify-center">
              {!avatarError ? (
                <img
                  src={userAvatarImg}
                  alt={`Avatar ${userName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Wallet className="w-6 h-6 text-blue-600" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {getTimeGreeting()}
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                  {userName}
                </h1>
                <span className="text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-md tabular-nums">
                  Lvl. {userLevel}
                </span>
              </div>
            </div>
          </div>

          {/* Toggle Switch Mode SIMPLE */}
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
                simpleMode ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'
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
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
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
                    className="text-slate-100 dark:text-slate-800"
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
                    className="text-blue-600 dark:text-blue-400 transition-all duration-300"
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
                  Selesaikan daftar ini untuk memulai kebiasaan finansial sehat
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onDismissOnboarding}
              aria-label="Tutup kartu Langkah Awal"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Step 1 */}
            <button
              type="button"
              onClick={() => {
                if (!onboarding.step1Done) onOpenNewTx({ type: 'expense' });
              }}
              className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    onboarding.step1Done
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400'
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
                    : 'text-blue-600 dark:text-blue-400'
                }`}
              >
                {onboarding.step1Done ? 'Beres' : 'Catat'}
              </span>
            </button>

            {/* Step 2 */}
            <button
              type="button"
              onClick={onToggleSeedTomorrow}
              className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-left transition-colors"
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

            {/* Step 3 */}
            <button
              type="button"
              onClick={() => onNavigateTab('profil', 'rekening')}
              className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    onboarding.step3Done
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400'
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
                    : 'text-blue-600 dark:text-blue-400'
                }`}
              >
                {onboarding.step3Done ? 'Beres' : 'Atur'}
              </span>
            </button>

            {/* Step 4 */}
            <button
              type="button"
              onClick={onOpenHelpGuide}
              className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    onboarding.step4Done
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400'
                  }`}
                />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  4. Panduan singkat
                </span>
              </span>
              <span
                className={`text-[11px] font-bold shrink-0 ${
                  onboarding.step4Done
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-blue-600 dark:text-blue-400'
                }`}
              >
                {onboarding.step4Done ? 'Beres' : 'Baca'}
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
          className="h-10 px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="bulan">Bulan Ini</option>
          <option value="minggu">7 Hari Terakhir</option>
          <option value="tahun">Tahun Ini</option>
          <option value="semua">Semua Waktu</option>
        </select>

        {periodRange === 'bulan' && (
          <div className="inline-flex items-center gap-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-1.5 py-1">
            <button
              type="button"
              onClick={() => {
                const prev = shiftMonth(year, month, -1);
                setYear(prev.year);
                setMonth(prev.month);
              }}
              aria-label="Bulan sebelumnya"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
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
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {/* Ringkasan Saldo & Arus Kas */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigateTab('profil', 'rekening')}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 text-left hover:border-blue-300 dark:hover:border-blue-800 transition-colors shadow-xs"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Saldo</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-num text-slate-900 dark:text-white truncate">
            {formatRupiah(totalWalletBalance)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {workspace.wallets.length} rekening aktif
          </p>
        </button>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
            <span>Pemasukan</span>
          </p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-num text-emerald-600 dark:text-emerald-400 truncate">
            {formatRupiah(totalIncome)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Periode terpilih
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5 text-rose-600" />
            <span>Pengeluaran</span>
          </p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-num text-rose-600 dark:text-rose-400 truncate">
            {formatRupiah(totalExpense)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Periode terpilih
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('profil', 'bulan-ini')}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 text-left hover:border-blue-300 dark:hover:border-blue-800 transition-colors shadow-xs"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Kekayaan Bersih</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-num text-blue-600 dark:text-blue-400 truncate">
            {formatRupiah(netWorth)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Arus kas: {formatRupiah(cashflow, true)}
          </p>
        </button>
      </section>

      {/* Kartu Fitur Cepat / Tips Pencatatan */}
      <section className="rounded-2xl bg-gradient-to-br from-blue-50 via-sky-50 to-indigo-50 dark:from-blue-950/50 dark:via-slate-900 dark:to-indigo-950/40 border border-blue-100 dark:border-blue-900/60 p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Catat Cepat & Bukti Transfer</span>
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Unggah struk belanja atau pakai tombol pintas harian
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-xl">
              Pratinjau foto struk langsung di layar untuk memudahkan input nominal, atau catat pos rutin dalam satu ketukan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="cursor-pointer min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-slate-700 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors">
              <Upload className="w-4 h-4" />
              <span>Foto Struk</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleReceiptPick}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => onOpenNewTx({ type: 'expense' })}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors"
            >
              + Catat Sekarang
            </button>
          </div>
        </div>

        {/* Quick Preset Chips */}
        <div className="mt-3 pt-3 border-t border-blue-200/60 dark:border-slate-800 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              onOpenNewTx({ type: 'expense', title: 'Makan Siang', amount: 35000, categoryId: 'cat_food' })
            }
            className="min-h-[34px] px-3 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-blue-100 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white"
          >
            Makan Siang · Rp 35 rb
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenNewTx({ type: 'expense', title: 'Transportasi', amount: 25000, categoryId: 'cat_transport' })
            }
            className="min-h-[34px] px-3 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-blue-100 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white"
          >
            Transport · Rp 25 rb
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenNewTx({ type: 'income', title: 'Pemasukan Bulanan', categoryId: 'cat_salary' })
            }
            className="min-h-[34px] px-3 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-blue-100 dark:border-slate-700 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-white"
          >
            + Pemasukan Gaji
          </button>
        </div>

        {receiptPreviewUrl && (
          <div className="mt-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-slate-700 flex flex-col sm:flex-row items-center gap-3">
            <img
              src={receiptPreviewUrl}
              alt="Pratinjau foto struk"
              referrerPolicy="no-referrer"
              className="w-24 h-24 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="flex-1 space-y-2 text-center sm:text-left">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Struk siap disalin ke form catatan
              </p>
              <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenNewTx({ type: 'expense', title: 'Belanja Struk' });
                    setReceiptPreviewUrl(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                >
                  Isi Form Transaksi
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptPreviewUrl(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Hapus Foto
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Mode Detail (tersembunyi saat SIMPLE aktif) */}
      {!simpleMode && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Pengeluaran per Kategori */}
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Pengeluaran per Kategori
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('rencana')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Atur Anggaran
              </button>
            </div>

            {categoryBreakdown.length === 0 ? (
              <div className="py-6 text-center space-y-2">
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
                          <CategoryIcon icon={category?.icon || 'wallet'} className="w-3.5 h-3.5" />
                        </span>
                        <span>{category?.name || 'Lainnya'}</span>
                      </span>
                      <span className="font-semibold font-num text-slate-900 dark:text-white">
                        {formatRupiah(amount)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Transaksi Terbaru */}
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Transaksi Terbaru
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('transaksi')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Lihat Semua
              </button>
            </div>

            {periodTransactions.length === 0 ? (
              <div className="py-6 text-center space-y-2.5">
                <ReceiptText className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada catatan transaksi di periode ini.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenNewTx({ type: 'expense' })}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                >
                  + Tambah Transaksi Pertama
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {periodTransactions.slice(0, 6).map((tx) => {
                  const cat = categories.find((c) => c.id === tx.categoryId);
                  const wal = workspace.wallets.find((w) => w.id === tx.walletId);
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => onEditTx(tx)}
                      className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/50 px-2 rounded-xl transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            tx.type === 'transfer'
                              ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                              : `${cat?.bgClass || 'bg-slate-100 dark:bg-slate-800'} ${cat?.colorClass || 'text-slate-600'}`
                          }`}
                        >
                          <CategoryIcon
                            icon={tx.type === 'transfer' ? 'repeat' : cat?.icon || 'wallet'}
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
                              ? 'text-blue-600 dark:text-blue-400'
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
