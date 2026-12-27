import { ArrowRight, Layers, PieChart, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { BUCKET_GROUP_META } from '../data/defaults';
import { BucketGroup, FinanceBucket } from '../types/tracker';
import { formatRupiah } from '../utils/format';
import { KawaiiCatMascot, PawPrintIcon } from './PawAccent';

const GROUP_ORDER: BucketGroup[] = ['rutin', 'masa_depan', 'gaya_hidup', 'khusus'];

interface BucketsSummaryWidgetProps {
  buckets: FinanceBucket[];
  totalWalletBalance: number;
  simpleMode: boolean;
  onOpenBucketsTab: () => void;
}

export function BucketsSummaryWidget({
  buckets,
  totalWalletBalance,
  simpleMode,
  onOpenBucketsTab,
}: BucketsSummaryWidgetProps) {
  const summary = useMemo(() => {
    const totalBucketBalance = buckets.reduce((s, b) => s + b.balance, 0);
    const totalPct = Math.round(buckets.reduce((s, b) => s + (b.allocationPct || 0), 0) * 10) / 10;
    const unallocated = totalWalletBalance - totalBucketBalance;

    // Sort top buckets by balance descending, then allocation % descending
    const sorted = [...buckets].sort(
      (a, b) => b.balance - a.balance || (b.allocationPct || 0) - (a.allocationPct || 0),
    );
    const displayBuckets = simpleMode ? sorted.slice(0, 5) : sorted;

    const groupStats = GROUP_ORDER.map((g) => {
      const items = buckets.filter((b) => b.group === g);
      return {
        group: g,
        count: items.length,
        balance: items.reduce((s, b) => s + b.balance, 0),
        pct: Math.round(items.reduce((s, b) => s + (b.allocationPct || 0), 0) * 10) / 10,
      };
    });

    return { totalBucketBalance, totalPct, unallocated, displayBuckets, groupStats };
  }, [buckets, simpleMode, totalWalletBalance]);

  return (
    <section className="rounded-3xl glossy-card p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-100 to-pink-100 dark:from-sky-950/60 dark:to-pink-950/60 text-pink-600 dark:text-pink-300 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
              Kantong Pos Keuangan
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {buckets.length === 0 ? (
                'Bagi saldo dengan template siap pakai'
              ) : (
                <>
                  {buckets.length} pos aktif • Total{' '}
                  <span className="privacy-blur">{formatRupiah(summary.totalBucketBalance)}</span>
                </>
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenBucketsTab}
          className="text-xs font-bold text-pink-600 dark:text-pink-400 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
        >
          <span>{buckets.length === 0 ? 'Atur' : 'Kelola'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {buckets.length === 0 ? (
        <button
          type="button"
          onClick={onOpenBucketsTab}
          className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-sky-50/90 to-pink-50/90 dark:from-sky-950/40 dark:to-pink-950/40 border border-sky-200/70 dark:border-pink-900/40 flex items-center gap-3 text-left hover:shadow-xs transition cursor-pointer"
        >
          <KawaiiCatMascot
            variant="coin"
            alt="Kucing kantong kosong"
            className="w-11 h-11 rounded-xl shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-pink-500" />
              <span>Pakai Template Pos Keuangan</span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Bulanan, Dana Darurat, Tabungan, Pensiun, Have Fun &amp; lainnya.
            </p>
          </div>
        </button>
      ) : (
        <>
          {/* Pro Mode Reconciliation + Stacked Distribution Bar */}
          {!simpleMode && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-pink-50/70 dark:bg-pink-950/30 border border-pink-100 dark:border-pink-900/40 p-2.5">
                  <p className="text-[10px] font-semibold text-pink-700 dark:text-pink-300">
                    Di Kantong
                  </p>
                  <p className="text-xs sm:text-sm font-extrabold font-num text-pink-700 dark:text-pink-300 truncate">
                    {formatRupiah(summary.totalBucketBalance)}
                  </p>
                </div>
                <div className="rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/40 p-2.5">
                  <p className="text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                    {summary.unallocated >= 0 ? 'Belum Dibagi' : 'Over Alokasi'}
                  </p>
                  <p
                    className={`text-xs sm:text-sm font-extrabold font-num truncate ${
                      summary.unallocated >= 0
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {formatRupiah(Math.abs(summary.unallocated))}
                  </p>
                </div>
                <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 p-2.5">
                  <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                    <PieChart className="w-3 h-3" />
                    <span>Alokasi</span>
                  </p>
                  <p className="text-xs sm:text-sm font-extrabold font-num text-emerald-700 dark:text-emerald-300">
                    {summary.totalPct}%
                  </p>
                </div>
              </div>

              {/* Group distribution bar */}
              <div className="space-y-1.5">
                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                  {summary.groupStats.map((g) => {
                    const weight =
                      summary.totalBucketBalance > 0
                        ? (g.balance / summary.totalBucketBalance) * 100
                        : summary.totalPct > 0
                          ? (g.pct / summary.totalPct) * 100
                          : 0;
                    if (weight <= 0) return null;
                    return (
                      <div
                        key={g.group}
                        title={`${BUCKET_GROUP_META[g.group].shortLabel}: ${formatRupiah(g.balance)}`}
                        style={{
                          width: `${weight}%`,
                          backgroundColor: BUCKET_GROUP_META[g.group].colorHex,
                        }}
                      />
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {summary.groupStats
                    .filter((g) => g.count > 0)
                    .map((g) => (
                      <span
                        key={g.group}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: BUCKET_GROUP_META[g.group].colorHex }}
                        />
                        {BUCKET_GROUP_META[g.group].shortLabel} ({g.count})
                      </span>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* Bucket Pills / Cards */}
          <div className={`grid gap-2 ${simpleMode ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
            {summary.displayBuckets.map((b) => {
              const meta = BUCKET_GROUP_META[b.group];
              const targetPct =
                b.targetAmount && b.targetAmount > 0
                  ? Math.min(100, Math.round((b.balance / b.targetAmount) * 100))
                  : null;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={onOpenBucketsTab}
                  className="text-left p-3 rounded-2xl bg-sky-50/45 dark:bg-slate-800/70 border border-sky-100/90 dark:border-slate-700/80 hover:border-pink-300 transition space-y-1.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {b.emoji} {b.name}
                    </span>
                    {!simpleMode && b.allocationPct ? (
                      <span className="text-[10px] font-extrabold font-num text-pink-600 dark:text-pink-300 shrink-0">
                        {b.allocationPct}%
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                        {meta.shortLabel}
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-extrabold font-num text-slate-900 dark:text-white truncate">
                      {formatRupiah(b.balance)}
                    </span>
                    {targetPct !== null && (
                      <span className="text-[10px] font-bold font-num text-emerald-600 dark:text-emerald-400 shrink-0">
                        {targetPct}%
                      </span>
                    )}
                  </div>
                  {targetPct !== null && (
                    <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${targetPct}%`, backgroundColor: meta.colorHex }}
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {simpleMode && buckets.length > 5 && (
            <button
              type="button"
              onClick={onOpenBucketsTab}
              className="w-full py-2 rounded-xl bg-sky-50 dark:bg-slate-800 text-xs font-bold text-sky-700 dark:text-sky-300 inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <PawPrintIcon className="w-3.5 h-3.5 text-pink-500" />
              <span>Lihat semua {buckets.length} kantong</span>
            </button>
          )}
        </>
      )}
    </section>
  );
}
