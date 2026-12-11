import { ArcElement, Chart as ChartJS, Legend, Tooltip } from 'chart.js';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  HeartPulse,
  PiggyBank,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Doughnut } from 'react-chartjs-2';
import { CategoryItem, MainTab, WealthChapter, WorkspaceData } from '../types/tracker';
import { formatRupiah, toMonthKey } from '../utils/format';
import { KawaiiCatMascot, PawPrintIcon } from './PawAccent';

ChartJS.register(ArcElement, Tooltip, Legend);

interface HealthViewProps {
  workspace: WorkspaceData;
  categories?: CategoryItem[];
  simpleMode?: boolean;
  totalWalletBalance: number;
  totalInvestmentValue: number;
  totalPhysicalAssets: number;
  totalCreditCardDebt: number;
  totalActiveDebt: number;
  grossAssets: number;
  onNavigateTab: (tab: MainTab, wealthChapter?: WealthChapter) => void;
  onOpenAiAssistant?: () => void;
}

export function HealthView({
  workspace,
  categories = [],
  simpleMode = false,
  totalWalletBalance,
  totalInvestmentValue,
  totalPhysicalAssets,
  totalCreditCardDebt,
  totalActiveDebt,
  grossAssets,
  onNavigateTab,
  onOpenAiAssistant,
}: HealthViewProps) {
  const now = new Date();
  const currentYM = toMonthKey(now.getFullYear(), now.getMonth());
  const [selectedWalletId, setSelectedWalletId] = useState<string>('all');

  const selectedWallet = useMemo(
    () =>
      selectedWalletId === 'all'
        ? null
        : workspace.wallets.find((w) => w.id === selectedWalletId) || null,
    [selectedWalletId, workspace.wallets],
  );

  const metrics = useMemo(() => {
    const scopedTxs = selectedWallet
      ? workspace.transactions.filter(
          (t) => t.walletId === selectedWallet.id || t.toWalletId === selectedWallet.id,
        )
      : workspace.transactions;

    const scopedLiquidBalance = selectedWallet ? selectedWallet.balance : totalWalletBalance;

    const monthlyIncome = scopedTxs
      .filter((t) => t.type === 'income' && t.date.startsWith(currentYM))
      .reduce((s, t) => s + t.amount, 0);
    const monthlyExpense = scopedTxs
      .filter((t) => t.type === 'expense' && t.date.startsWith(currentYM))
      .reduce((s, t) => s + t.amount, 0);
    const monthlyNet = monthlyIncome - monthlyExpense;

    // Top expense category for current month (or overall fallback)
    const monthExpTxs = scopedTxs.filter((t) => t.type === 'expense' && t.date.startsWith(currentYM));
    const catTotals = new Map<string, number>();
    monthExpTxs.forEach((t) => {
      catTotals.set(t.categoryId, (catTotals.get(t.categoryId) || 0) + t.amount);
    });
    let topCategoryName: string | null = null;
    let topCategoryAmount = 0;
    catTotals.forEach((amt, catId) => {
      if (amt > topCategoryAmount) {
        topCategoryAmount = amt;
        const found = categories.find((c) => c.id === catId);
        topCategoryName = found ? `${found.emoji ? `${found.emoji} ` : ''}${found.name}` : 'Lainnya';
      }
    });

    // Fallback to overall totals if current month has 0 yet
    const refIncome =
      monthlyIncome > 0
        ? monthlyIncome
        : scopedTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const refExpense =
      monthlyExpense > 0
        ? monthlyExpense
        : scopedTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

    const hasEnoughData =
      workspace.wallets.length > 0 || scopedTxs.length > 0 || grossAssets > 0;

    // 1. Saving Rate (0 - 35 pts)
    const savingRate =
      refIncome > 0 ? Math.max(-100, Math.round(((refIncome - refExpense) / refIncome) * 100)) : 0;
    const savingScore =
      refIncome <= 0 ? 0 : savingRate >= 20 ? 35 : savingRate >= 10 ? 25 : savingRate > 0 ? 15 : 5;

    // 2. Emergency Fund Months (0 - 35 pts) -> Liquid wallets / monthly expense
    const emergencyMonths =
      refExpense > 0
        ? Number((scopedLiquidBalance / refExpense).toFixed(1))
        : scopedLiquidBalance > 0
          ? 6
          : 0;
    const emergencyScore =
      scopedLiquidBalance <= 0
        ? 0
        : emergencyMonths >= 6
          ? 35
          : emergencyMonths >= 3
            ? 28
            : emergencyMonths >= 1
              ? 18
              : 8;

    // 3. Debt-to-Asset Ratio (0 - 30 pts)
    const liabilities = totalActiveDebt + totalCreditCardDebt;
    const debtRatio =
      grossAssets > 0
        ? Math.round((liabilities / grossAssets) * 100)
        : liabilities > 0
          ? 100
          : 0;
    const debtScore =
      liabilities === 0 && grossAssets > 0
        ? 30
        : debtRatio <= 20
          ? 28
          : debtRatio <= 35
            ? 22
            : debtRatio <= 60
              ? 12
              : 4;

    const totalScore = hasEnoughData ? Math.min(100, savingScore + emergencyScore + debtScore) : 0;

    let label = 'Belum Ada Data';
    let colorText = 'text-slate-600 dark:text-slate-300';
    let badgeBg = 'bg-slate-100 dark:bg-slate-800';
    if (hasEnoughData) {
      if (totalScore >= 80) {
        label = 'Sangat Sehat';
        colorText = 'text-emerald-700 dark:text-emerald-300';
        badgeBg = 'bg-emerald-50 dark:bg-emerald-950/60';
      } else if (totalScore >= 55) {
        label = 'Cukup Baik';
        colorText = 'text-sky-700 dark:text-sky-300';
        badgeBg = 'bg-sky-50 dark:bg-sky-950/60';
      } else {
        label = 'Perlu Perhatian';
        colorText = 'text-pink-700 dark:text-pink-300';
        badgeBg = 'bg-pink-50 dark:bg-pink-950/60';
      }
    }

    return {
      hasEnoughData,
      scopedLiquidBalance,
      monthlyIncome,
      monthlyExpense,
      monthlyNet,
      topCategoryName,
      topCategoryAmount,
      refIncome,
      refExpense,
      savingRate,
      emergencyMonths,
      debtRatio,
      liabilities,
      totalScore,
      label,
      colorText,
      badgeBg,
    };
  }, [
    categories,
    currentYM,
    grossAssets,
    selectedWallet,
    totalActiveDebt,
    totalCreditCardDebt,
    totalWalletBalance,
    workspace.transactions,
    workspace.wallets.length,
  ]);

  const doughnutData = {
    labels: [
      selectedWallet ? `Dompet: ${selectedWallet.name}` : 'Kas & Rekening',
      'Investasi',
      'Aset Fisik',
      'Utang & Kartu',
    ],
    datasets: [
      {
        data: [
          Math.max(0, metrics.scopedLiquidBalance),
          Math.max(0, totalInvestmentValue),
          Math.max(0, totalPhysicalAssets),
          Math.max(0, metrics.liabilities),
        ],
        backgroundColor: ['#38BDF8', '#F472B6', '#34D399', '#A78BFA'],
        borderWidth: 0,
      },
    ],
  };

  const hasChartData =
    metrics.scopedLiquidBalance > 0 ||
    totalInvestmentValue > 0 ||
    totalPhysicalAssets > 0 ||
    metrics.liabilities > 0;

  return (
    <div className="space-y-5 pb-4">
      {/* Header Report dengan Maskot Kucing Gemas */}
      <section className="rounded-3xl bg-gradient-to-r from-sky-100/90 via-white/95 to-pink-100/90 dark:from-sky-950/60 dark:via-slate-900 dark:to-pink-950/50 border border-pink-200/70 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <KawaiiCatMascot
            variant="laptop"
            alt="Maskot kucing gemas mengetik laporan keuangan"
            className="w-16 h-16 rounded-2xl shrink-0"
          />
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-pink-600 dark:text-pink-300">
              <PawPrintIcon className="w-3.5 h-3.5" />
              <span>{simpleMode ? 'Report Singkat' : 'Laporan & Kesehatan Finansial'}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  simpleMode
                    ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200'
                    : 'bg-gradient-to-r from-sky-500 to-pink-500 text-white'
                }`}
              >
                {simpleMode ? 'SIMPLE' : 'PRO ✨'}
              </span>
            </div>
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
              {simpleMode
                ? `Report Singkat ${selectedWallet ? `· ${selectedWallet.name}` : 'Arus Kas'}`
                : `Report Keuangan ${selectedWallet ? `· ${selectedWallet.name}` : 'Lengkap'}`}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {simpleMode
                ? 'Ringkasan arus kas bulan ini, saldo semua dompet, & AI summary singkat'
                : 'Pantau skor kesehatan finansial & distribusi saldo semua dompet secara real-time'}
            </p>
          </div>
        </div>
        {simpleMode ? (
          onOpenAiAssistant && (
            <button
              type="button"
              onClick={onOpenAiAssistant}
              className="min-h-[40px] px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md shadow-pink-500/20 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-white" />
              <span>Tanya AI Keuangan</span>
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => onNavigateTab('profil', 'rekening')}
            className="min-h-[40px] px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md shadow-pink-500/20 shrink-0"
          >
            <PawPrintIcon className="w-3.5 h-3.5 text-white" />
            <span>Kelola Rekening</span>
          </button>
        )}
      </section>

      {/* Filter Dompet Lengkap di Report (Tanpa Batas) */}
      {workspace.wallets.length > 0 && (
        <section className="rounded-3xl glossy-card p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-sky-500" />
              <span>Filter Dompet di Report ({workspace.wallets.length} dompet)</span>
            </span>
            {selectedWalletId !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedWalletId('all')}
                className="text-[11px] font-bold text-pink-600 dark:text-pink-400 hover:underline"
              >
                Reset ke Semua
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedWalletId('all')}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold border transition-all ${
                selectedWalletId === 'all'
                  ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white border-transparent shadow-xs'
                  : 'bg-white/90 dark:bg-slate-800 border-sky-100 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-pink-300'
              }`}
            >
              Semua Dompet ({formatRupiah(totalWalletBalance)})
            </button>
            {workspace.wallets.map((w) => {
              const active = selectedWalletId === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setSelectedWalletId(active ? 'all' : w.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold border transition-all ${
                    active
                      ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white border-transparent shadow-xs'
                      : 'bg-white/90 dark:bg-slate-800 border-sky-100 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-pink-300'
                  }`}
                >
                  {w.name} · {formatRupiah(w.balance)}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {simpleMode ? (
        <>
          {/* Arus Kas Bulan Ini (Mode Simple) */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-3xl glossy-card p-4">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <span>Pemasukan Bulan Ini</span>
                <ArrowDownLeft className="w-4 h-4" />
              </div>
              <p className="mt-2 text-xl font-extrabold font-num text-emerald-600 dark:text-emerald-400">
                {formatRupiah(metrics.monthlyIncome)}
              </p>
            </div>

            <div className="rounded-3xl glossy-card p-4">
              <div className="flex items-center justify-between text-xs font-bold text-pink-700 dark:text-pink-300">
                <span>Pengeluaran Bulan Ini</span>
                <ArrowUpRight className="w-4 h-4" />
              </div>
              <p className="mt-2 text-xl font-extrabold font-num text-pink-600 dark:text-pink-400">
                {formatRupiah(metrics.monthlyExpense)}
              </p>
            </div>

            <div className="rounded-3xl glossy-card p-4">
              <div className="flex items-center justify-between text-xs font-bold text-sky-700 dark:text-sky-300">
                <span>Selisih Arus Kas</span>
                <TrendingUp className="w-4 h-4" />
              </div>
              <p
                className={`mt-2 text-xl font-extrabold font-num ${
                  metrics.monthlyNet >= 0
                    ? 'text-sky-700 dark:text-sky-300'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {formatRupiah(metrics.monthlyNet, true)}
              </p>
            </div>
          </section>

          {/* AI Summary Singkat (Mode Simple) */}
          <section className="rounded-3xl bg-gradient-to-br from-sky-50/95 via-white to-pink-50/95 dark:from-slate-900 dark:via-slate-900 dark:to-pink-950/30 border border-pink-200/80 dark:border-slate-800 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <KawaiiCatMascot
                variant="coach"
                alt="Maskot kucing AI Summary Singkat"
                className="w-14 h-14 rounded-2xl shrink-0"
              />
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-pink-600 dark:text-pink-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Summary Singkat</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {metrics.monthlyIncome === 0 && metrics.monthlyExpense === 0
                    ? 'Belum ada arus kas tercatat di bulan ini. Yuk catat transaksi pertamamu atau scan struk agar AI bisa merangkum pola belanjamu!'
                    : metrics.monthlyNet >= 0
                      ? `Arus kasmu bulan ini surplus ${formatRupiah(metrics.monthlyNet)} (rasio simpan ${metrics.savingRate}%).${
                          metrics.topCategoryName
                            ? ` Pengeluaran terbesar ada di kategori ${metrics.topCategoryName} (${formatRupiah(metrics.topCategoryAmount)}).`
                            : ''
                        }`
                      : `Pengeluaran bulan ini lebih besar ${formatRupiah(Math.abs(metrics.monthlyNet))} dari pemasukan.${
                          metrics.topCategoryName
                            ? ` Pos terbesar ada di ${metrics.topCategoryName} (${formatRupiah(metrics.topCategoryAmount)}).`
                            : ''
                        } Coba rem pengeluaran non-esensial minggu ini.`}
                </p>
              </div>
            </div>
            {onOpenAiAssistant && (
              <button
                type="button"
                onClick={onOpenAiAssistant}
                className="min-h-[42px] px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 shadow-md shadow-pink-500/20"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Tanya AI Detail</span>
              </button>
            )}
          </section>
        </>
      ) : (
        <>

      {/* Kartu Skor Kesehatan Finansial */}
      <section className="rounded-3xl glossy-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-sky-100 to-pink-100 dark:from-sky-950/70 dark:to-pink-950/60 border border-pink-200/80 dark:border-pink-900 flex flex-col items-center justify-center shrink-0">
              <span className="text-2xl font-extrabold font-num bg-gradient-to-r from-sky-600 to-pink-600 dark:from-sky-300 dark:to-pink-300 bg-clip-text text-transparent">
                {metrics.totalScore}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                / 100
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Skor Kesehatan Finansial
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-lg text-xs font-bold ${metrics.badgeBg} ${metrics.colorText}`}
                >
                  {metrics.label}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg">
                {metrics.hasEnoughData
                  ? 'Dihitung otomatis dari rasio tabungan bulanan, kecukupan dana darurat likuid, dan rasio utang terhadap asetmu.'
                  : 'Catat saldo rekening serta minimal 1 pemasukan dan pengeluaran untuk menghitung skor kesehatan keuanganmu.'}
              </p>
            </div>
          </div>

          {!metrics.hasEnoughData && (
            <button
              type="button"
              onClick={() => onNavigateTab('profil', 'rekening')}
              className="min-h-[42px] px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold shrink-0 inline-flex items-center gap-1.5 shadow-md shadow-pink-500/20"
            >
              <PawPrintIcon className="w-3.5 h-3.5 text-white" />
              <span>Atur Rekening Sekarang</span>
            </button>
          )}
        </div>
      </section>

      {/* 3 Indikator Utama */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* 1. Rasio Tabungan */}
        <div className="rounded-3xl glossy-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <PiggyBank className="w-4 h-4 text-sky-500" />
              <span>Rasio Tabungan</span>
            </span>
            <span
              className={`text-xs font-bold ${
                metrics.savingRate >= 20
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : metrics.savingRate > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-500'
              }`}
            >
              {metrics.refIncome === 0
                ? 'Belum diukur'
                : metrics.savingRate >= 20
                  ? 'Ideal'
                  : metrics.savingRate > 0
                    ? 'Cukup'
                    : 'Defisit'}
            </span>
          </div>
          <p className="text-2xl font-extrabold font-num text-slate-900 dark:text-white">
            {metrics.savingRate}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Patokan sehat minimal 20% dari pemasukan tersisa setelah pengeluaran.
          </p>
        </div>

        {/* 2. Dana Darurat */}
        <div className="rounded-3xl glossy-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Dana Darurat</span>
            </span>
            <span
              className={`text-xs font-bold ${
                metrics.emergencyMonths >= 3
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : metrics.emergencyMonths >= 1
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-pink-600 dark:text-pink-400'
              }`}
            >
              {metrics.emergencyMonths >= 6
                ? 'Kuat'
                : metrics.emergencyMonths >= 3
                  ? 'Aman'
                  : metrics.emergencyMonths >= 1
                    ? 'Bertahap'
                    : 'Perlu Diisi'}
            </span>
          </div>
          <p className="text-2xl font-extrabold font-num text-slate-900 dark:text-white">
            {metrics.emergencyMonths}x{' '}
            <span className="text-xs font-normal text-slate-500">pengeluaran/bln</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Dana likuid {formatRupiah(metrics.scopedLiquidBalance)} dibandingkan pengeluaran{' '}
            {formatRupiah(metrics.refExpense)}.
          </p>
        </div>

        {/* 3. Rasio Utang */}
        <div className="rounded-3xl glossy-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <Scale className="w-4 h-4 text-pink-500" />
              <span>Rasio Utang vs Aset</span>
            </span>
            <span
              className={`text-xs font-bold ${
                metrics.debtRatio <= 35
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {metrics.debtRatio <= 20
                ? 'Sangat Aman'
                : metrics.debtRatio <= 35
                  ? 'Terkendali'
                  : 'Tinggi'}
            </span>
          </div>
          <p className="text-2xl font-extrabold font-num text-slate-900 dark:text-white">
            {metrics.debtRatio}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total kewajiban {formatRupiah(metrics.liabilities)} dari total aset kotor{' '}
            {formatRupiah(grossAssets)}.
          </p>
        </div>
      </section>

      {/* Grafik Komposisi, Analisis Mendalam AI & Rekomendasi (Mode Pro) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 rounded-3xl glossy-card p-5 flex flex-col justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-3">
            Komposisi Aset & Kewajiban
          </h2>
          {!hasChartData ? (
            <div className="py-10 text-center space-y-2">
              <HeartPulse className="w-8 h-8 text-pink-300 dark:text-pink-600 mx-auto" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Grafik akan muncul otomatis setelah kamu mencatat rekening, investasi, aset, atau utang.
              </p>
            </div>
          ) : (
            <div className="max-w-[240px] mx-auto w-full">
              <Doughnut
                data={doughnutData}
                options={{
                  cutout: '64%',
                  plugins: {
                    legend: {
                      position: 'bottom',
                      labels: { boxWidth: 10, font: { size: 11 } },
                    },
                  },
                }}
              />
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-3xl glossy-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Langkah Peningkatan Kesehatan Finansial
            </h2>
            {onOpenAiAssistant && (
              <button
                type="button"
                onClick={onOpenAiAssistant}
                className="min-h-[34px] px-3 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Analisis Mendalam AI</span>
              </button>
            )}
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-2xl bg-sky-50/70 dark:bg-slate-800/70 flex items-start gap-2.5">
              {metrics.savingRate >= 20 ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  Sisihkan minimal 20% saat gajian
                </p>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                  Gunakan tab Transfer Antar Rekening untuk memisahkan tabungan ke Bank Digital terpisah.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-pink-50/70 dark:bg-slate-800/70 flex items-start gap-2.5">
              {metrics.emergencyMonths >= 3 ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  Bangun dana darurat 3–6 bulan pengeluaran
                </p>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                  Buat target dana darurat di menu Rencana agar progresnya mudah dipantau tiap bulan.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-sky-50/70 dark:bg-slate-800/70 flex items-start gap-2.5">
              {metrics.debtRatio <= 35 ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  Jaga rasio cicilan & utang di bawah 35%
                </p>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                  Pantau simulasi Jalur Menuju Lunas pada menu Profil → Utang & Piutang.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
        </>
      )}

      {/* Distribusi Saldo Semua Dompet (Tampil Lengkap Tanpa Batas di Simple & Pro) */}
      {workspace.wallets.length > 0 && (
        <section className="rounded-3xl glossy-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <PawPrintIcon className="w-4 h-4 text-pink-500" />
              <span>Distribusi Saldo Semua Dompet ({workspace.wallets.length})</span>
            </h2>
            <span className="text-xs font-bold font-num text-sky-700 dark:text-sky-300">
              Total {formatRupiah(totalWalletBalance)}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {workspace.wallets.map((w) => {
              const sharePct =
                totalWalletBalance > 0
                  ? Math.max(0, Math.min(100, Math.round((w.balance / totalWalletBalance) * 100)))
                  : 0;
              return (
                <div
                  key={w.id}
                  className="p-3 rounded-2xl bg-gradient-to-br from-sky-50/70 via-white to-pink-50/70 dark:from-slate-800/80 dark:to-slate-900 border border-pink-100/80 dark:border-slate-700 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {w.name}
                    </span>
                    <span className="text-[11px] font-bold text-pink-600 dark:text-pink-300 tabular-nums shrink-0">
                      {sharePct}%
                    </span>
                  </div>
                  <p className="text-sm font-extrabold font-num text-slate-900 dark:text-white">
                    {formatRupiah(w.balance)}
                  </p>
                  <div className="h-1.5 rounded-full bg-sky-100 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-400 to-pink-400"
                      style={{ width: `${sharePct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
