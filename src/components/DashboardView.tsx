import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Landmark,
  MessageSquareText,
  Mic,
  Plus,
  RefreshCw,
  Scale,
  Smartphone,
  Sparkles,
  Store,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Line } from 'react-chartjs-2';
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
  isPrivacyModeActive,
  getTimeGreeting,
  getTodayYMD,
  shiftMonth,
  toMonthKey,
} from '../utils/format';
import { CategoryIcon } from './CategoryIcon';
import { DailyAllowanceCard } from './DailyAllowanceCard';
import { BucketsSummaryWidget } from './BucketsSummaryWidget';
import { DueBillsBanner } from './DueBillsBanner';
import { KawaiiCatMascot, PawPrintIcon } from './PawAccent';
import { TxModalInitial } from './TransactionModal';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Filler,
  Tooltip,
  Legend,
);

type PeriodRange = 'bulan' | 'minggu' | 'tahun' | 'semua';

interface DashboardViewProps {
  userName: string;
  activeGmail: GmailAccountProfile;
  userLevel: number;
  simpleMode: boolean;
  businessMode: boolean;
  workspace: WorkspaceData;
  categories: CategoryItem[];
  totalWalletBalance: number;
  totalInvestmentValue: number;
  netWorth: number;
  onboarding: {
    step1Done: boolean;
    step2Done: boolean;
    step3Done: boolean;
    step4Done: boolean;
    doneCount: number;
  };
  syncStatus?: 'idle' | 'syncing' | 'synced' | 'error';
  syncError?: string | null;
  onForceSync?: () => void;
  onSetSimpleMode: (simple: boolean) => void;
  onDismissOnboarding: () => void;
  onToggleSeedTomorrow: () => void;
  onAddWallet: (input: Omit<WalletAccount, 'id' | 'updatedAt'>) => WalletAccount;
  onOpenAiScan: (file?: File | null) => void;
  onOpenQuickAi: (mode: 'voice' | 'chat') => void;
  onOpenNewTx: (initial?: TxModalInitial) => void;
  onEditTx: (tx: TransactionItem) => void;
  onNavigateTab: (tab: MainTab, wealthChapter?: WealthChapter) => void;
  onOpenNetBalance: () => void;
  onSelectWalletDetail: (wallet: WalletAccount) => void;
  onOpenBucketsTab: () => void;
  onPayBill?: (subId: string, walletId?: string) => void;
  onOpenBillsTab?: () => void;
}

const WALLET_GROUP_LABEL: Record<WalletGroup, string> = {
  bank: 'Bank',
  digital_bank: 'Bank Digital',
  ewallet: 'E-Wallet',
  emoney: 'E-Money',
  cash: 'Tunai',
};

function WalletGroupBadgeIcon({ group }: { group: WalletGroup }) {
  if (group === 'bank') return <Building2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
  if (group === 'digital_bank') return <Landmark className="w-4 h-4 text-pink-500 dark:text-pink-400" />;
  if (group === 'ewallet') return <Smartphone className="w-4 h-4 text-sky-500 dark:text-sky-300" />;
  if (group === 'emoney') return <Sparkles className="w-4 h-4 text-violet-500 dark:text-violet-300" />;
  return <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
}

export function DashboardView({
  userName,
  activeGmail,
  userLevel,
  simpleMode,
  businessMode,
  workspace,
  categories,
  totalWalletBalance,
  totalInvestmentValue,
  netWorth,
  onboarding,
  syncStatus = 'idle',
  syncError,
  onForceSync,
  onSetSimpleMode,
  onDismissOnboarding,
  onToggleSeedTomorrow,
  onAddWallet,
  onOpenAiScan,
  onOpenQuickAi,
  onOpenNewTx,
  onEditTx,
  onNavigateTab,
  onOpenNetBalance,
  onSelectWalletDetail,
  onOpenBucketsTab,
  onPayBill,
  onOpenBillsTab,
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

  const currentMonthKey = toMonthKey(now.getFullYear(), now.getMonth());
  const activeMonthKey = toMonthKey(year, month);

  // Current month totals (used in Simple mode summary)
  const currentMonthSummary = useMemo(() => {
    let inc = 0;
    let exp = 0;
    workspace.transactions.forEach((t) => {
      if (!t.date.startsWith(currentMonthKey)) return;
      if (t.type === 'income') inc += t.amount;
      if (t.type === 'expense') exp += t.amount;
    });
    return { income: inc, expense: exp };
  }, [currentMonthKey, workspace.transactions]);

  const latestFiveTransactions = useMemo(() => {
    return [...workspace.transactions]
      .sort((a, b) =>
        a.date === b.date ? b.time.localeCompare(a.time) : b.date.localeCompare(a.date),
      )
      .slice(0, 5);
  }, [workspace.transactions]);

  const periodTransactions = useMemo(() => {
    const todayYMD = getTodayYMD();
    const todayDate = new Date();
    const weekAgo = new Date(todayDate);
    weekAgo.setDate(todayDate.getDate() - 6);
    const weekAgoYMD = `${weekAgo.getFullYear()}-${String(weekAgo.getMonth() + 1).padStart(2, '0')}-${String(weekAgo.getDate()).padStart(2, '0')}`;

    return workspace.transactions
      .filter((t) => {
        if (periodRange === 'semua') return true;
        if (periodRange === 'tahun') return t.date.startsWith(`${year}-`);
        if (periodRange === 'minggu') return t.date >= weekAgoYMD && t.date <= todayYMD;
        return t.date.startsWith(activeMonthKey);
      })
      .sort((a, b) =>
        a.date === b.date ? b.time.localeCompare(a.time) : b.date.localeCompare(a.date),
      );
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

  // Cashflow Trend Chart Data for Mode PRO
  const cashflowChartData = useMemo(() => {
    const bucketMap = new Map<string, { income: number; expense: number }>();

    if (periodRange === 'tahun' || periodRange === 'semua') {
      // Group by YYYY-MM
      periodTransactions.forEach((t) => {
        const key = t.date.slice(0, 7);
        const cur = bucketMap.get(key) || { income: 0, expense: 0 };
        if (t.type === 'income') cur.income += t.amount;
        if (t.type === 'expense') cur.expense += t.amount;
        bucketMap.set(key, cur);
      });
    } else {
      // Group by day YYYY-MM-DD
      periodTransactions.forEach((t) => {
        const key = t.date;
        const cur = bucketMap.get(key) || { income: 0, expense: 0 };
        if (t.type === 'income') cur.income += t.amount;
        if (t.type === 'expense') cur.expense += t.amount;
        bucketMap.set(key, cur);
      });
    }

    const sortedKeys = Array.from(bucketMap.keys()).sort();
    const labels = sortedKeys.map((k) =>
      k.length === 7 ? `${k.slice(5)}/${k.slice(2, 4)}` : `${k.slice(8, 10)}/${k.slice(5, 7)}`,
    );

    return {
      hasPoints: sortedKeys.length > 0,
      data: {
        labels,
        datasets: [
          {
            label: 'Pemasukan',
            data: sortedKeys.map((k) => bucketMap.get(k)?.income || 0),
            borderColor: '#38BDF8',
            backgroundColor: 'rgba(56, 189, 248, 0.16)',
            fill: true,
            tension: 0.35,
            pointRadius: 3.5,
          },
          {
            label: 'Pengeluaran',
            data: sortedKeys.map((k) => bucketMap.get(k)?.expense || 0),
            borderColor: '#F472B6',
            backgroundColor: 'rgba(244, 114, 182, 0.16)',
            fill: true,
            tension: 0.35,
            pointRadius: 3.5,
          },
        ],
      },
    };
  }, [periodRange, periodTransactions]);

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
    <div className="space-y-4 sm:space-y-5 pb-4">
      {/* Header Profil + Pengalih Mode SIMPLE <-> PRO */}
      <section className="rounded-3xl glossy-card p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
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
                {!simpleMode ? (
                  <span className="text-[11px] font-extrabold text-white bg-gradient-to-r from-sky-500 to-pink-500 px-2.5 py-0.5 rounded-lg shadow-xs inline-flex items-center gap-1">
                    PRO ✨
                  </span>
                ) : (
                  <span className="text-[11px] font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 px-2 py-0.5 rounded-lg">
                    SIMPLE
                  </span>
                )}
                {!simpleMode && (
                  <span className="text-xs font-semibold text-pink-700 dark:text-pink-300 bg-gradient-to-r from-[#E0F2FE] to-[#FCE7F3] dark:from-sky-950/60 dark:to-pink-950/60 px-2.5 py-0.5 rounded-lg tabular-nums inline-flex items-center gap-1">
                    <PawPrintIcon className="w-3 h-3 text-pink-500" />
                    Lvl. {userLevel}
                  </span>
                )}
              </div>
              {/* Indikator Status Sync Cloud Firestore */}
              <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                {syncStatus === 'synced' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800">
                    <span>☁️ Tersinkron ke Cloud</span>
                  </span>
                )}
                {syncStatus === 'syncing' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    <span>Menyinkronkan ke Cloud...</span>
                  </span>
                )}
                {syncStatus === 'error' && (
                  <button
                    type="button"
                    onClick={onForceSync}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100"
                  >
                    <AlertTriangle className="w-3 h-3" />
                    <span>Gagal Sync Cloud · Ketuk Coba Lagi</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Toggle Segmented Switch: SIMPLE <-> PRO */}
          <div
            role="group"
            aria-label="Pengalih Mode Simple dan Pro"
            className="self-start sm:self-auto sm:ml-auto inline-flex items-center p-1 rounded-2xl bg-sky-50/90 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 shadow-xs shrink-0"
          >
            <button
              type="button"
              onClick={() => onSetSimpleMode(true)}
              aria-pressed={simpleMode}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                simpleMode
                  ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-xs ring-1 ring-sky-200/80 dark:ring-sky-800'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              SIMPLE
            </button>
            <button
              type="button"
              onClick={() => onSetSimpleMode(false)}
              aria-pressed={!simpleMode}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                !simpleMode
                  ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-sm shadow-pink-500/20'
                  : 'text-slate-500 dark:text-slate-400 hover:text-pink-600 dark:hover:text-pink-300'
              }`}
            >
              PRO ✨
            </button>
          </div>
        </div>
        {syncStatus === 'error' && syncError && (
          <div className="mt-3 p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[11px] text-rose-700 dark:text-rose-300">
            <span className="inline-flex items-start sm:items-center gap-1.5 min-w-0 flex-1">
              <Cloud className="w-3.5 h-3.5 shrink-0 mt-0.5 sm:mt-0" />
              <span className="break-words">{syncError}</span>
            </span>
            {onForceSync && (
              <button
                type="button"
                onClick={onForceSync}
                className="self-start sm:self-auto px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold shrink-0 whitespace-nowrap"
              >
                Sync Ulang
              </button>
            )}
          </div>
        )}
      </section>

      {/* Pengingat Tagihan Otomatis H-3 (Tampil di Mode SIMPLE & Mode PRO jika ada tagihan ≤ 3 hari) */}
      {onPayBill && (
        <DueBillsBanner
          subscriptions={workspace.subscriptions}
          wallets={workspace.wallets}
          onPayBill={onPayBill}
          onOpenBillsTab={onOpenBillsTab || (() => onNavigateTab('rencana'))}
        />
      )}

      {/* Banner Mode Bisnis & Mini POS (Khusus Mode PRO saat businessMode aktif) */}
      {!simpleMode && businessMode && (
        <section className="rounded-3xl bg-gradient-to-r from-pink-100/90 via-white/95 to-sky-100/90 dark:from-pink-950/50 dark:via-slate-900 dark:to-sky-950/50 border border-pink-200/80 dark:border-pink-900/50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-pink-500 to-sky-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Store className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-pink-700 dark:text-pink-300">
                Mode Bisnis & Mini POS Aktif
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                Catat pemasukan kasir, rincian item barang, dan stok nota usaha secara real-time.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={() => onOpenAiScan(null)}
              className="w-full sm:w-auto min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-pink-500 to-sky-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span>Kasir / Nota POS</span>
            </button>
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* TAMPILAN MODE SIMPLE (Ringkas, Bersih, Bebas Keramaian)         */}
      {/* ================================================================ */}
      {simpleMode ? (
        <>
          {/* 3 Kartu Ringkasan Simple: Total Saldo + Pemasukan & Pengeluaran Bulan Ini */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative overflow-hidden rounded-3xl glossy-card p-4">
              <PawPrintIcon className="w-12 h-12 text-sky-200/70 dark:text-sky-900/40 absolute -right-1.5 -bottom-1.5 pointer-events-none" />
              <p className="text-xs font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1">
                <PawPrintIcon className="w-3 h-3 text-pink-500" />
                <span>Total Saldo</span>
              </p>
              <p className="mt-1.5 text-xl sm:text-2xl font-extrabold font-num text-slate-900 dark:text-white truncate">
                {formatRupiah(totalWalletBalance)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {workspace.wallets.length} dompet aktif
              </p>
            </div>

            <div className="rounded-3xl glossy-card p-4">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                <span>Pemasukan Bulan Ini</span>
              </p>
              <p className="mt-1.5 text-xl sm:text-2xl font-extrabold font-num text-emerald-600 dark:text-emerald-400 truncate">
                {formatRupiah(currentMonthSummary.income)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {getMonthYearLabel(now.getFullYear(), now.getMonth())}
              </p>
            </div>

            <div className="rounded-3xl glossy-card p-4">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <ArrowUpRight className="w-3.5 h-3.5 text-pink-600" />
                <span>Pengeluaran Bulan Ini</span>
              </p>
              <p className="mt-1.5 text-xl sm:text-2xl font-extrabold font-num text-pink-600 dark:text-pink-400 truncate">
                {formatRupiah(currentMonthSummary.expense)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {getMonthYearLabel(now.getFullYear(), now.getMonth())}
              </p>
            </div>
          </section>
        </>
      ) : (
        /* ================================================================ */
        /* TAMPILAN MODE PRO (Lengkap & Analitik Mendalam)                  */
        /* ================================================================ */
        <>
          {/* Kartu Onboarding "Langkah Awal" (khusus PRO) */}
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

          {/* Filter Periode (Mode PRO) */}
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

          {/* 4 Kartu Ringkasan Lengkap Mode PRO */}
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
                Net cashflow: <span className="privacy-blur">{formatRupiah(cashflow, true)}</span>
              </p>
            </button>
          </section>
        </>
      )}

      {/* Kartu Jatah Hari Ini (Simple & Pro) + Aset/Kekayaan Bersih & AI Insight (khusus Pro) */}
      {simpleMode ? (
        <DailyAllowanceCard
          workspace={workspace}
          compact
        />
      ) : (
        <>
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            <DailyAllowanceCard
              workspace={workspace}
              onManageBudget={() => onNavigateTab('rencana')}
            />

            {(() => {
              const bankSum = workspace.wallets
                .filter((w) => w.group === 'bank' || w.group === 'digital_bank')
                .reduce((s, w) => s + Math.max(0, w.balance), 0);
              const ewalletSum = workspace.wallets
                .filter((w) => w.group === 'ewallet')
                .reduce((s, w) => s + Math.max(0, w.balance), 0);
              const emoneySum = workspace.wallets
                .filter((w) => w.group === 'emoney')
                .reduce((s, w) => s + Math.max(0, w.balance), 0);
              const cashSum = workspace.wallets
                .filter((w) => w.group === 'cash')
                .reduce((s, w) => s + Math.max(0, w.balance), 0);
              const totalAssetAll = bankSum + ewalletSum + emoneySum + totalInvestmentValue + cashSum;
              const denom = Math.max(1, totalAssetAll);
              const segs = [
                { label: 'Bank', value: bankSum, color: 'bg-sky-500' },
                { label: 'E-Wallet', value: ewalletSum, color: 'bg-pink-500' },
                { label: 'E-Money', value: emoneySum, color: 'bg-violet-500' },
                { label: 'Investasi', value: totalInvestmentValue, color: 'bg-emerald-500' },
                { label: 'Tunai', value: cashSum, color: 'bg-amber-400' },
              ];
              return (
                <div className="glossy-card rounded-2xl p-4 sm:p-5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold text-pink-600 dark:text-pink-400 inline-flex items-center gap-1">
                          <Scale className="w-3.5 h-3.5 shrink-0" />
                          Aset &amp; Kekayaan Bersih
                        </p>
                        <p className="font-num text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5 break-words">
                          {formatRupiah(totalAssetAll)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Net Balance:{' '}
                          <strong className="font-num text-sky-700 dark:text-sky-300">
                            {formatRupiah(netWorth)}
                          </strong>
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 w-full sm:w-auto shrink-0">
                        <button
                          type="button"
                          onClick={onOpenNetBalance}
                          className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer shadow-xs whitespace-nowrap"
                        >
                          <Scale className="w-3.5 h-3.5 shrink-0" />
                          Timbangan
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('profil', 'rekening')}
                          className="min-h-[38px] px-3.5 rounded-xl bg-sky-50 dark:bg-slate-800 text-sky-700 dark:text-sky-300 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          Kelola Aset
                        </button>
                      </div>
                    </div>

                    <div className="h-3 rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                      {segs.map((s) => {
                        const pct = (s.value / denom) * 100;
                        if (pct <= 0) return null;
                        return (
                          <div
                            key={s.label}
                            className={`${s.color} h-full`}
                            style={{ width: `${pct}%` }}
                            title={`${s.label}: ${formatRupiah(s.value)} (${Math.round(pct)}%)`}
                          />
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-600 dark:text-slate-300">
                      {segs.map((s) => (
                        <span key={s.label} className="inline-flex items-center gap-1">
                          <span className={`w-2 h-2 rounded-full ${s.color}`} />
                          {s.label}{' '}
                          <strong className="font-num">
                            {totalAssetAll > 0 ? `${Math.round((s.value / denom) * 100)}%` : '0%'}
                          </strong>
                        </span>
                      ))}
                    </div>
                  </div>

                  {workspace.wallets.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {workspace.wallets.map((w) => {
                        const pct =
                          totalAssetAll > 0
                            ? Math.round((Math.max(0, w.balance) / denom) * 100)
                            : 0;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => onSelectWalletDetail(w)}
                            className="px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-sky-50 dark:hover:bg-slate-700 border border-slate-200/70 dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            {w.name}{' '}
                            <span className="font-num text-pink-600 dark:text-pink-400">{pct}%</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}
          </section>

          {/* AI Insight Card: Temuan Kucing Hari Ini + Pintasan Duel Dompet & Komunitas */}
          {(() => {
            const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
            const monthExp = workspace.transactions.filter(
              (t) => t.type === 'expense' && t.date.startsWith(currentMonthKey),
            );
            const byDay = [0, 0, 0, 0, 0, 0, 0];
            monthExp.forEach((t) => {
              const dt = new Date(t.date);
              if (!Number.isNaN(dt.getTime())) byDay[dt.getDay()] += t.amount;
            });
            const maxDayVal = Math.max(...byDay);
            const maxDayName = DAY_NAMES[byDay.indexOf(maxDayVal)];

            let hotBudgetMsg = '';
            workspace.budgets.forEach((b) => {
              if (hotBudgetMsg || b.limitAmount <= 0) return;
              const spent = monthExp
                .filter((t) => t.categoryId === b.categoryId)
                .reduce((s, t) => s + t.amount, 0);
              const pct = Math.round((spent / b.limitAmount) * 100);
              if (pct >= 65) {
                const cName = categories.find((c) => c.id === b.categoryId)?.name || 'Kategori';
                hotBudgetMsg = `Pos ${cName} sudah terpakai ${pct}% bulan ini.`;
              }
            });

            const insightText =
              monthExp.length === 0
                ? 'Catat beberapa transaksi minggu ini agar Meong bisa menemukan hari belanja paling hemat & borosmu!'
                : hotBudgetMsg ||
                  `${maxDayName} paling ramai bulan ini (${formatRupiah(maxDayVal)}). Yuk pantau agar akhir bulan tetap lega!`;

            const showDayInsight = monthExp.length > 0 && !hotBudgetMsg;

            return (
              <section className="rounded-3xl bg-gradient-to-r from-sky-100/90 via-white to-pink-100/90 dark:from-sky-950/50 dark:via-slate-900 dark:to-pink-950/45 border border-pink-200/80 dark:border-pink-900/40 p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-3.5 md:gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <KawaiiCatMascot
                    variant="coach"
                    alt="Temuan Kucing Hari Ini"
                    className="w-13 h-13 rounded-2xl shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="inline-flex items-center gap-1 text-[11px] font-extrabold text-pink-600 dark:text-pink-300">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      Temuan Kucing Hari Ini
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 leading-snug">
                      {showDayInsight ? (
                        <>
                          {maxDayName} paling ramai bulan ini (
                          <span className="privacy-blur">{formatRupiah(maxDayVal)}</span>). Yuk
                          pantau agar akhir bulan tetap lega!
                        </>
                      ) : (
                        insightText
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('komunitas')}
                    className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    Duel Dompet / Tantangan
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('komunitas')}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sky-700 dark:text-sky-300 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Komunitas
                  </button>
                </div>
              </section>
            );
          })()}
        </>
      )}

      {/* Daftar Semua Dompet & Rekening Aktif (Tampil di Mode SIMPLE & Mode PRO, Tanpa Batas) */}
      <section className="rounded-3xl glossy-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Wallet className="w-4 h-4 text-pink-500 shrink-0" />
              <span>Semua Dompet & Rekening ({workspace.wallets.length})</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
              Menampilkan seluruh dompetmu secara lengkap & tersinkron otomatis ke Cloud Firestore
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={() => setQuickAddOpen((v) => !v)}
              className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm whitespace-nowrap"
            >
              <PawPrintIcon className="w-3.5 h-3.5 text-pink-100 shrink-0" />
              <span>+ Tambah Dompet</span>
            </button>
            {!simpleMode && (
              <button
                type="button"
                onClick={() => onNavigateTab('profil', 'rekening')}
                className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-sky-50 dark:bg-slate-800 text-sky-700 dark:text-sky-300 text-xs font-semibold hover:bg-sky-100 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                Kelola
              </button>
            )}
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
                <option value="emoney">E-Money</option>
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
                className="p-3.5 rounded-2xl bg-gradient-to-br from-white via-[#F7FBFF] to-[#FDF4FA] dark:from-slate-800/80 dark:via-slate-900 dark:to-slate-800/80 border border-sky-100 dark:border-pink-950/50 space-y-2.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectWalletDetail(w)}
                  className="w-full flex items-center justify-between gap-2.5 text-left hover:opacity-85 transition cursor-pointer"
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
                  <p className="text-xs sm:text-sm font-extrabold font-num text-slate-900 dark:text-white shrink-0">
                    {formatRupiah(w.balance)}
                  </p>
                </button>

                {/* Tombol Cepat + Catat & Pindah Saldo */}
                <div className="flex items-center gap-1.5 pt-1 border-t border-sky-100/70 dark:border-slate-700/70">
                  <button
                    type="button"
                    onClick={() => onOpenNewTx({ type: 'expense', walletId: w.id })}
                    className="flex-1 min-h-[34px] px-2.5 rounded-xl bg-pink-50 dark:bg-pink-950/40 hover:bg-pink-100 text-[11px] font-bold text-pink-600 dark:text-pink-300 inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3 shrink-0" />
                    <span>Catat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenNewTx({ type: 'transfer', walletId: w.id })}
                    className="flex-1 min-h-[34px] px-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 text-[11px] font-bold text-sky-700 dark:text-sky-300 inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <ArrowLeftRight className="w-3 h-3 shrink-0" />
                    <span>Pindah Saldo</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* MODE SIMPLE: Hanya 5 Transaksi Terakhir */}
      {simpleMode && (
        <BucketsSummaryWidget
          buckets={workspace.buckets || []}
          totalWalletBalance={totalWalletBalance}
          simpleMode
          onOpenBucketsTab={onOpenBucketsTab}
        />
      )}

      {simpleMode && (
        <section className="rounded-3xl glossy-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <PawPrintIcon className="w-4 h-4 text-pink-500" />
              <span>5 Transaksi Terakhir</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('transaksi')}
              className="text-xs font-bold text-pink-600 dark:text-pink-400 hover:underline"
            >
              Lihat Semua
            </button>
          </div>

          {latestFiveTransactions.length === 0 ? (
            <div className="py-6 text-center space-y-3">
              <KawaiiCatMascot
                variant="coin"
                alt="Maskot kucing belum ada transaksi"
                className="w-16 h-16 rounded-2xl mx-auto"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belum ada catatan transaksi. Ketuk tombol + di bawah untuk mulai mencatat!
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenNewTx({ type: 'expense' })}
                  className="px-4 py-2 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <PawPrintIcon className="w-3.5 h-3.5" />
                  <span>+ Catat Transaksi</span>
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
              {latestFiveTransactions.map((tx) => {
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
        </section>
      )}

      {/* ================================================================ */}
      {/* KONTEN KHUSUS MODE PRO: Investasi, Grafik Tren Arus Kas, AI & Detail */}
      {/* ================================================================ */}
      {!simpleMode && (
        <>
          <BucketsSummaryWidget
            buckets={workspace.buckets || []}
            totalWalletBalance={totalWalletBalance}
            simpleMode={false}
            onOpenBucketsTab={onOpenBucketsTab}
          />

          {/* Ringkasan Aset Investasi & Grafik Tren Arus Kas */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Grafik Tren Arus Kas */}
            <div className="lg:col-span-8 rounded-3xl glossy-card p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-sky-500 shrink-0" />
                    <span>Grafik Tren Arus Kas</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Perbandingan tren Pemasukan (biru) dan Pengeluaran (pink) pada periode terpilih
                  </p>
                </div>
                <span className="self-start sm:self-auto text-xs font-bold font-num px-2.5 py-1 rounded-xl bg-sky-50 dark:bg-slate-800 text-sky-700 dark:text-sky-300 whitespace-nowrap shrink-0">
                  {formatRupiah(cashflow, true)}
                </span>
              </div>

              {!cashflowChartData.hasPoints ? (
                <div className="py-8 text-center space-y-2">
                  <KawaiiCatMascot
                    variant="laptop"
                    alt="Maskot kucing menunggu data grafik arus kas"
                    className="w-16 h-16 rounded-2xl mx-auto"
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Grafik tren arus kas akan muncul otomatis setelah ada transaksi di periode ini.
                  </p>
                </div>
              ) : (
                <div className="h-52 w-full">
                  <Line
                    data={cashflowChartData.data}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: {
                          position: 'bottom',
                          labels: { boxWidth: 10, font: { size: 11 } },
                        },
                        tooltip: {
                          callbacks: {
                            label: (ctx) => {
                              const num = Number(ctx.parsed.y) || 0;
                              return ` ${ctx.dataset.label}: ${
                                isPrivacyModeActive() ? 'Rp ••••••' : formatRupiah(num)
                              }`;
                            },
                          },
                        },
                      },
                      scales: {
                        y: {
                          beginAtZero: true,
                          grid: { color: 'rgba(148, 163, 184, 0.15)' },
                          ticks: {
                            font: { size: 10 },
                            callback: (val) => {
                              if (isPrivacyModeActive()) return '•••';
                              const num = Number(val) || 0;
                              if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}jt`;
                              if (num >= 1_000) return `${Math.round(num / 1_000)}rb`;
                              return String(num);
                            },
                          },
                        },
                        x: {
                          grid: { display: false },
                          ticks: { font: { size: 10 } },
                        },
                      },
                    }}
                  />
                </div>
              )}
            </div>

            {/* Ringkasan Aset Investasi */}
            <div className="lg:col-span-4 rounded-3xl glossy-card p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-pink-600 dark:text-pink-300 inline-flex items-center gap-1.5">
                    <PawPrintIcon className="w-3.5 h-3.5" />
                    <span>Aset Investasi</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('profil', 'investasi')}
                    className="text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    Kelola
                  </button>
                </div>
                <p className="text-xl font-extrabold font-num text-slate-900 dark:text-white">
                  {formatRupiah(totalInvestmentValue)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {workspace.investments.length} instrumen tercatat
                </p>
              </div>

              {workspace.investments.length === 0 ? (
                <div className="p-3 rounded-2xl bg-gradient-to-br from-sky-50 to-pink-50 dark:from-slate-800 dark:to-slate-800 border border-pink-100 dark:border-slate-700 space-y-2">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Catat saham, emas, reksa dana, atau kripto untuk pantau pertumbuhan kekayaanmu.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('profil', 'investasi')}
                    className="w-full min-h-[36px] rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold"
                  >
                    + Tambah Investasi
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                  {workspace.investments.map((inv) => (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => onNavigateTab('profil', 'investasi')}
                      className="w-full px-3 py-2 rounded-xl bg-sky-50/70 dark:bg-slate-800/80 hover:bg-pink-50/70 flex items-center justify-between gap-2 text-left transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {inv.name}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase truncate">
                          {inv.kind} · {inv.platform}
                        </p>
                      </div>
                      <span className="text-xs font-bold font-num text-sky-700 dark:text-sky-300 shrink-0">
                        {formatRupiah(inv.currentValue)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Kartu AI Summary & Aksi Cepat Kilat (dengan Maskot Kucing Pastel) */}
          <section className="rounded-3xl bg-gradient-to-br from-[#E0F2FE] via-[#F5F8FF] to-[#FCE7F3] dark:from-sky-950/60 dark:via-slate-900 dark:to-pink-950/40 border border-sky-200/80 dark:border-pink-900/60 p-4 sm:p-5 space-y-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-pink-600 dark:text-pink-300">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>AI Summary & Catat Kilat 100% Gratis</span>
                </div>
                <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Catat Kilat dengan Asisten Kucing
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl leading-snug">
                  Foto struk belanja/QRIS, ucapkan perintah suara, tempel teks mutasi, atau pilih dompet cepat di bawah.
                </p>
              </div>
              <KawaiiCatMascot
                variant="coach"
                alt="Maskot kucing kawaii AI Summary"
                className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl shrink-0"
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

          {/* Breakdown Kategori & Transaksi Terbaru */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-5 rounded-3xl glossy-card p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white min-w-0">
                  Pengeluaran per Kategori
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab('rencana')}
                  className="text-xs font-semibold text-pink-600 dark:text-pink-400 hover:underline whitespace-nowrap shrink-0"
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
        </>
      )}
    </div>
  );
}
