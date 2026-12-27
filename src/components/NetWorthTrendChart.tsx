import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type TooltipItem,
} from 'chart.js';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { useMemo } from 'react';
import { Line } from 'react-chartjs-2';
import { WorkspaceData } from '../types/tracker';
import { formatRupiah, isPrivacyModeActive, toMonthKey } from '../utils/format';
import { KawaiiCatMascot } from './PawAccent';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
);

interface NetWorthTrendChartProps {
  workspace: WorkspaceData;
  totalWalletBalance: number;
  totalInvestmentValue: number;
  totalPhysicalAssets: number;
  totalCreditCardDebt: number;
  totalActiveDebt: number;
  compact?: boolean;
}

interface MonthSnapshot {
  key: string;
  label: string;
  assets: number;
  debts: number;
  netWorth: number;
  momPct: number | null;
}

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function NetWorthTrendChart({
  workspace,
  totalWalletBalance,
  totalInvestmentValue,
  totalPhysicalAssets,
  totalCreditCardDebt,
  totalActiveDebt,
  compact = false,
}: NetWorthTrendChartProps) {
  const snapshots = useMemo<MonthSnapshot[]>(() => {
    const now = new Date();
    const months: Array<{ year: number; month: number; key: string; label: string }> = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        key: toMonthKey(d.getFullYear(), d.getMonth()),
        label: `${MONTH_SHORT_ID[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`,
      });
    }

    const currentAssets = Math.max(0, totalWalletBalance + totalInvestmentValue + totalPhysicalAssets);
    const currentDebts = Math.max(0, totalCreditCardDebt + totalActiveDebt);

    // Aggregate net cashflow per month from real Firestore transactions
    const monthlyNetDelta = new Map<string, number>();
    let hasAnyTx = false;
    workspace.transactions.forEach((tx) => {
      if (!tx.date || tx.date.length < 7) return;
      const ym = tx.date.slice(0, 7);
      const cur = monthlyNetDelta.get(ym) || 0;
      if (tx.type === 'income') {
        monthlyNetDelta.set(ym, cur + tx.amount);
        hasAnyTx = true;
      } else if (tx.type === 'expense') {
        monthlyNetDelta.set(ym, cur - tx.amount);
        hasAnyTx = true;
      }
    });

    // If user has literally zero assets, zero debts, and zero transactions -> all 0 points
    if (currentAssets === 0 && currentDebts === 0 && !hasAnyTx) {
      return months.map((m) => ({
        key: m.key,
        label: m.label,
        assets: 0,
        debts: 0,
        netWorth: 0,
        momPct: null,
      }));
    }

    // Reconstruct backwards from current month balance using real transaction deltas
    const assetsArr = new Array<number>(12).fill(0);
    const debtsArr = new Array<number>(12).fill(currentDebts);
    assetsArr[11] = currentAssets;

    // Only keep debt history for months starting when earliest debt/tx exists
    const earliestTxDate = workspace.transactions.reduce<string | null>((min, tx) => {
      if (!tx.date) return min;
      return !min || tx.date < min ? tx.date : min;
    }, null);
    const earliestMonthKey = earliestTxDate ? earliestTxDate.slice(0, 7) : months[11].key;

    for (let i = 10; i >= 0; i--) {
      const nextKey = months[i + 1].key;
      const nextDelta = monthlyNetDelta.get(nextKey) || 0;
      const prevAsset = Math.max(0, Math.round(assetsArr[i + 1] - nextDelta));
      assetsArr[i] = prevAsset;

      // For months strictly before the user's earliest recorded activity, only keep 0 if no balance existed
      if (months[i].key < earliestMonthKey && !hasAnyTx) {
        debtsArr[i] = 0;
      } else if (months[i].key < earliestMonthKey && prevAsset === currentAssets) {
        debtsArr[i] = currentDebts;
      }
    }

    // Compute MoM % change on Net Worth
    return months.map((m, idx) => {
      const nw = assetsArr[idx] - debtsArr[idx];
      let momPct: number | null = null;
      if (idx > 0) {
        const prevNw = assetsArr[idx - 1] - debtsArr[idx - 1];
        if (prevNw !== 0) {
          momPct = Math.round(((nw - prevNw) / Math.abs(prevNw)) * 1000) / 10;
        } else if (nw !== 0) {
          momPct = nw > 0 ? 100 : -100;
        } else {
          momPct = 0;
        }
      }
      return {
        key: m.key,
        label: m.label,
        assets: assetsArr[idx],
        debts: debtsArr[idx],
        netWorth: nw,
        momPct,
      };
    });
  }, [
    totalActiveDebt,
    totalCreditCardDebt,
    totalInvestmentValue,
    totalPhysicalAssets,
    totalWalletBalance,
    workspace.transactions,
  ]);

  const latest = snapshots[snapshots.length - 1];
  const first = snapshots[0];
  const hasAnyData = snapshots.some((s) => s.assets > 0 || s.debts > 0);

  const yearChangePct = useMemo(() => {
    if (!first || !latest) return null;
    if (first.netWorth === 0) return latest.netWorth > 0 ? 100 : latest.netWorth < 0 ? -100 : 0;
    return Math.round(((latest.netWorth - first.netWorth) / Math.abs(first.netWorth)) * 1000) / 10;
  }, [first, latest]);

  const chartData = useMemo(
    () => ({
      labels: snapshots.map((s) => s.label),
      datasets: [
        {
          label: 'Total Aset',
          data: snapshots.map((s) => s.assets),
          borderColor: '#38bdf8',
          backgroundColor: 'rgba(56, 189, 248, 0.14)',
          pointBackgroundColor: '#0ea5e9',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
          pointRadius: compact ? 2.5 : 3.5,
          pointHoverRadius: 6,
          borderWidth: 2.5,
          tension: 0.35,
          fill: true,
        },
        {
          label: 'Total Utang',
          data: snapshots.map((s) => s.debts),
          borderColor: '#f472b6',
          backgroundColor: 'rgba(244, 114, 182, 0.12)',
          pointBackgroundColor: '#ec4899',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
          pointRadius: compact ? 2.5 : 3.5,
          pointHoverRadius: 6,
          borderWidth: 2.5,
          tension: 0.35,
          fill: true,
        },
        {
          label: 'Kekayaan Bersih',
          data: snapshots.map((s) => s.netWorth),
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.1)',
          pointBackgroundColor: '#059669',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
          pointRadius: compact ? 3 : 4,
          pointHoverRadius: 6.5,
          borderWidth: 3,
          tension: 0.35,
          fill: false,
        },
      ],
    }),
    [compact, snapshots],
  );

  return (
    <div className={compact ? 'space-y-3' : 'rounded-3xl glossy-card p-4 sm:p-5 space-y-4'}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
            Tren Kekayaan Bersih (12 Bulan Terakhir)
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
            Perbandingan Total Aset, Total Utang, dan Net Worth dari data riwayat Firestore
          </p>
        </div>

        {latest && hasAnyData && (
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {latest.momPct !== null && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold font-num whitespace-nowrap ${
                  latest.momPct >= 0
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300'
                }`}
              >
                {latest.momPct >= 0 ? (
                  <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                )}
                MoM {latest.momPct >= 0 ? '+' : ''}
                {latest.momPct}%
              </span>
            )}
            {yearChangePct !== null && (
              <span className="px-2.5 py-1 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-[11px] font-bold font-num whitespace-nowrap">
                12 Bln: {yearChangePct >= 0 ? '+' : ''}
                {yearChangePct}%
              </span>
            )}
          </div>
        )}
      </div>

      {/* Mini Summary Legend Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/40 p-2.5 min-w-0">
          <p className="text-[10px] font-bold text-sky-700 dark:text-sky-300 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" />
            <span className="truncate">Aset</span>
          </p>
          <p className="font-num text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
            {formatRupiah(latest?.assets || 0, true)}
          </p>
        </div>
        <div className="rounded-2xl bg-pink-50/80 dark:bg-pink-950/30 border border-pink-100 dark:border-pink-900/40 p-2.5 min-w-0">
          <p className="text-[10px] font-bold text-pink-700 dark:text-pink-300 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-pink-400 shrink-0" />
            <span className="truncate">Utang</span>
          </p>
          <p className="font-num text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
            {formatRupiah(latest?.debts || 0, true)}
          </p>
        </div>
        <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 p-2.5 min-w-0">
          <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="truncate">Net Worth</span>
          </p>
          <p className="font-num text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
            {formatRupiah(latest?.netWorth || 0, true)}
          </p>
        </div>
      </div>

      {!hasAnyData ? (
        <div className="py-6 text-center space-y-2 rounded-2xl bg-sky-50/40 dark:bg-slate-800/40 border border-dashed border-sky-200 dark:border-slate-700">
          <KawaiiCatMascot
            variant="laptop"
            alt="Kucing menunggu data kekayaan bersih"
            className="w-14 h-14 rounded-2xl mx-auto"
          />
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Grafik 12 bulan masih kosong (Rp 0).
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 px-4">
            Tambahkan saldo dompet, investasi, utang, atau transaksi agar tren tahunan terhitung otomatis tanpa data contoh.
          </p>
        </div>
      ) : (
        <div className={`${compact ? 'h-52' : 'h-64'} w-full`}>
          <Line
            data={chartData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              interaction: {
                mode: 'index',
                intersect: false,
              },
              plugins: {
                legend: {
                  position: 'bottom',
                  labels: {
                    boxWidth: 10,
                    usePointStyle: true,
                    font: { size: 11, weight: 'bold' },
                  },
                },
                tooltip: {
                  backgroundColor: 'rgba(15, 23, 42, 0.92)',
                  padding: 10,
                  cornerRadius: 12,
                  callbacks: {
                    label: (ctx: TooltipItem<'line'>) => {
                      const val = Number(ctx.parsed.y) || 0;
                      return ` ${ctx.dataset.label}: ${
                        isPrivacyModeActive() ? 'Rp ••••••' : formatRupiah(val)
                      }`;
                    },
                    afterBody: (items: TooltipItem<'line'>[]) => {
                      const idx = items[0]?.dataIndex;
                      if (idx === undefined) return '';
                      const snap = snapshots[idx];
                      if (!snap || snap.momPct === null) return '\n Perubahan: bulan dasar';
                      const sign = snap.momPct >= 0 ? '+' : '';
                      return `\n Net Worth vs bln lalu: ${sign}${snap.momPct}%`;
                    },
                  },
                },
              },
              scales: {
                x: {
                  grid: { display: false },
                  ticks: {
                    font: { size: 10 },
                    maxRotation: 0,
                    autoSkip: true,
                    maxTicksLimit: compact ? 6 : 8,
                  },
                },
                y: {
                  grid: { color: 'rgba(148, 163, 184, 0.16)' },
                  ticks: {
                    font: { size: 10 },
                    callback: (value) => {
                      if (isPrivacyModeActive()) return '•••';
                      const n = Number(value) || 0;
                      const abs = Math.abs(n);
                      const sign = n < 0 ? '-' : '';
                      if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}M`;
                      if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}jt`;
                      if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}rb`;
                      return `${sign}${n}`;
                    },
                  },
                },
              },
            }}
          />
        </div>
      )}

      <p className="text-[10px] text-slate-400 dark:text-slate-500">
        * Dihitung otomatis dari saldo dompet, investasi, aset fisik, utang aktif, kartu kredit, dan transaksi yang tersimpan di Cloud Firestore. Bulan tanpa catatan mengikuti saldo berjalan atau Rp 0.
      </p>
    </div>
  );
}
