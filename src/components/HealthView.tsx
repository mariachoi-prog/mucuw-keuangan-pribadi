import { ArcElement, Chart as ChartJS, Legend, Tooltip } from 'chart.js';
import {
  AlertCircle,
  CheckCircle2,
  HeartPulse,
  PiggyBank,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { useMemo } from 'react';
import { Doughnut } from 'react-chartjs-2';
import { MainTab, WealthChapter, WorkspaceData } from '../types/tracker';
import { formatRupiah, toMonthKey } from '../utils/format';

ChartJS.register(ArcElement, Tooltip, Legend);

interface HealthViewProps {
  workspace: WorkspaceData;
  totalWalletBalance: number;
  totalInvestmentValue: number;
  totalPhysicalAssets: number;
  totalCreditCardDebt: number;
  totalActiveDebt: number;
  grossAssets: number;
  onNavigateTab: (tab: MainTab, wealthChapter?: WealthChapter) => void;
}

export function HealthView({
  workspace,
  totalWalletBalance,
  totalInvestmentValue,
  totalPhysicalAssets,
  totalCreditCardDebt,
  totalActiveDebt,
  grossAssets,
  onNavigateTab,
}: HealthViewProps) {
  const now = new Date();
  const currentYM = toMonthKey(now.getFullYear(), now.getMonth());

  const metrics = useMemo(() => {
    const monthlyIncome = workspace.transactions
      .filter((t) => t.type === 'income' && t.date.startsWith(currentYM))
      .reduce((s, t) => s + t.amount, 0);
    const monthlyExpense = workspace.transactions
      .filter((t) => t.type === 'expense' && t.date.startsWith(currentYM))
      .reduce((s, t) => s + t.amount, 0);

    // Fallback to overall totals if current month has 0 yet
    const refIncome =
      monthlyIncome > 0
        ? monthlyIncome
        : workspace.transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const refExpense =
      monthlyExpense > 0
        ? monthlyExpense
        : workspace.transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

    const hasEnoughData =
      workspace.wallets.length > 0 || workspace.transactions.length > 0 || grossAssets > 0;

    // 1. Saving Rate (0 - 35 pts)
    const savingRate =
      refIncome > 0 ? Math.max(-100, Math.round(((refIncome - refExpense) / refIncome) * 100)) : 0;
    const savingScore =
      refIncome <= 0 ? 0 : savingRate >= 20 ? 35 : savingRate >= 10 ? 25 : savingRate > 0 ? 15 : 5;

    // 2. Emergency Fund Months (0 - 35 pts) -> Liquid wallets / monthly expense
    const emergencyMonths =
      refExpense > 0
        ? Number((totalWalletBalance / refExpense).toFixed(1))
        : totalWalletBalance > 0
          ? 6
          : 0;
    const emergencyScore =
      totalWalletBalance <= 0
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
        colorText = 'text-blue-700 dark:text-blue-300';
        badgeBg = 'bg-blue-50 dark:bg-blue-950/60';
      } else {
        label = 'Perlu Perhatian';
        colorText = 'text-amber-700 dark:text-amber-300';
        badgeBg = 'bg-amber-50 dark:bg-amber-950/60';
      }
    }

    return {
      hasEnoughData,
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
    currentYM,
    grossAssets,
    totalActiveDebt,
    totalCreditCardDebt,
    totalWalletBalance,
    workspace.transactions,
    workspace.wallets.length,
  ]);

  const doughnutData = {
    labels: ['Kas & Rekening', 'Investasi', 'Aset Fisik', 'Utang & Kartu'],
    datasets: [
      {
        data: [
          Math.max(0, totalWalletBalance),
          Math.max(0, totalInvestmentValue),
          Math.max(0, totalPhysicalAssets),
          Math.max(0, metrics.liabilities),
        ],
        backgroundColor: ['#2563EB', '#F59E0B', '#10B981', '#F43F5E'],
        borderWidth: 0,
      },
    ],
  };

  const hasChartData =
    totalWalletBalance > 0 ||
    totalInvestmentValue > 0 ||
    totalPhysicalAssets > 0 ||
    metrics.liabilities > 0;

  return (
    <div className="space-y-5 pb-4">
      {/* Kartu Skor Kesehatan Finansial */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900 flex flex-col items-center justify-center shrink-0">
              <span className="text-2xl font-extrabold font-num text-blue-600 dark:text-blue-400">
                {metrics.totalScore}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                / 100
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Skor Kesehatan Finansial
                </h1>
                <span
                  className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${metrics.badgeBg} ${metrics.colorText}`}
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
              className="min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0"
            >
              Atur Rekening Sekarang
            </button>
          )}
        </div>
      </section>

      {/* 3 Indikator Utama */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* 1. Rasio Tabungan */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <PiggyBank className="w-4 h-4 text-blue-600" />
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
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Dana Darurat</span>
            </span>
            <span
              className={`text-xs font-bold ${
                metrics.emergencyMonths >= 3
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : metrics.emergencyMonths >= 1
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'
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
            Dana likuid {formatRupiah(totalWalletBalance)} dibandingkan pengeluaran {formatRupiah(metrics.refExpense)}.
          </p>
        </div>

        {/* 3. Rasio Utang */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <Scale className="w-4 h-4 text-purple-600" />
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
            Total kewajiban {formatRupiah(metrics.liabilities)} dari total aset kotor {formatRupiah(grossAssets)}.
          </p>
        </div>
      </section>

      {/* Grafik Komposisi & Rekomendasi */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-3">
            Komposisi Aset & Kewajiban
          </h2>
          {!hasChartData ? (
            <div className="py-10 text-center space-y-2">
              <HeartPulse className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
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

        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Langkah Peningkatan Kesehatan Finansial
          </h2>
          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-start gap-2.5">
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

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-start gap-2.5">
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

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-start gap-2.5">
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
    </div>
  );
}
