import {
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
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCw,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Line } from 'react-chartjs-2';
import { CategoryItem, TransactionItem, WalletAccount, WalletGroup } from '../types/tracker';
import {
  formatRupiah,
  getMonthYearLabel,
  isPrivacyModeActive,
  toMonthKey,
} from '../utils/format';
import { TxModalInitial } from './TransactionModal';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler, Legend);

const GROUP_GRADIENT: Record<WalletGroup, string> = {
  bank: 'from-sky-500 via-blue-500 to-indigo-500',
  digital_bank: 'from-cyan-400 via-sky-500 to-pink-500',
  ewallet: 'from-pink-400 via-rose-400 to-fuchsia-500',
  emoney: 'from-violet-400 via-purple-500 to-sky-500',
  cash: 'from-emerald-400 via-teal-500 to-sky-500',
};

const GROUP_LABEL: Record<WalletGroup, string> = {
  bank: 'Bank',
  digital_bank: 'Bank Digital',
  ewallet: 'E-Wallet',
  emoney: 'E-Money',
  cash: 'Tunai',
};

interface WalletDetailFlipModalProps {
  wallet: WalletAccount | null;
  transactions: TransactionItem[];
  allWallets: WalletAccount[];
  categories: CategoryItem[];
  onClose: () => void;
  onOpenNewTx: (initial?: TxModalInitial) => void;
  onEditTx: (tx: TransactionItem) => void;
}

export function WalletDetailFlipModal({
  wallet,
  transactions,
  allWallets,
  categories,
  onClose,
  onOpenNewTx,
  onEditTx,
}: WalletDetailFlipModalProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | 'in' | 'out'>('all');
  const now = new Date();
  const [monthOffset, setMonthOffset] = useState(0);

  useEffect(() => {
    setIsFlipped(false);
    setTypeFilter('all');
    setMonthOffset(0);
  }, [wallet?.id]);

  const targetDate = useMemo(
    () => new Date(now.getFullYear(), now.getMonth() + monthOffset, 1),
    [monthOffset, now.getFullYear(), now.getMonth()],
  );
  const targetYM = toMonthKey(targetDate.getFullYear(), targetDate.getMonth());
  const daysInMonth = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0).getDate();

  const stats = useMemo(() => {
    if (!wallet) {
      return {
        monthTxs: [] as (TransactionItem & { dir: 'in' | 'out' })[],
        filteredTxs: [] as (TransactionItem & { dir: 'in' | 'out' })[],
        totalIn: 0,
        totalOut: 0,
        netDiff: 0,
        labels: [] as string[],
        cumulativePoints: [] as number[],
      };
    }

    const mapped = transactions
      .filter((t) => t.date.startsWith(targetYM))
      .flatMap((t): (TransactionItem & { dir: 'in' | 'out' })[] => {
        if (t.type === 'income' && t.walletId === wallet.id) return [{ ...t, dir: 'in' }];
        if (t.type === 'expense' && t.walletId === wallet.id) return [{ ...t, dir: 'out' }];
        if (t.type === 'receivable' && t.walletId === wallet.id) return [{ ...t, dir: 'out' }];
        if (t.type === 'receivable_payment' && t.walletId === wallet.id) return [{ ...t, dir: 'in' }];
        if (t.type === 'transfer') {
          if (t.toWalletId === wallet.id) return [{ ...t, dir: 'in' }];
          if (t.walletId === wallet.id) return [{ ...t, dir: 'out' }];
        }
        return [];
      })
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

    const totalIn = mapped.filter((t) => t.dir === 'in').reduce((s, t) => s + t.amount, 0);
    const totalOut = mapped.filter((t) => t.dir === 'out').reduce((s, t) => s + t.amount, 0);
    const netDiff = totalIn - totalOut;

    const filteredTxs =
      typeFilter === 'all' ? mapped : mapped.filter((t) => t.dir === typeFilter);

    // Build daily cumulative net cashflow chart series
    const dailyDelta: Record<number, number> = {};
    mapped.forEach((t) => {
      const dayNum = Number(t.date.slice(8, 10));
      if (!Number.isFinite(dayNum)) return;
      dailyDelta[dayNum] = (dailyDelta[dayNum] || 0) + (t.dir === 'in' ? t.amount : -t.amount);
    });

    const labels: string[] = [];
    const cumulativePoints: number[] = [];
    let running = 0;
    const step = daysInMonth > 20 ? 3 : 2;
    for (let d = 1; d <= daysInMonth; d += 1) {
      running += dailyDelta[d] || 0;
      if (d === 1 || d % step === 0 || d === daysInMonth) {
        labels.push(`${d}`);
        cumulativePoints.push(running);
      }
    }

    return { monthTxs: mapped, filteredTxs, totalIn, totalOut, netDiff, labels, cumulativePoints };
  }, [daysInMonth, targetYM, transactions, typeFilter, wallet]);

  if (!wallet) return null;

  const gradient = GROUP_GRADIENT[wallet.group] || GROUP_GRADIENT.bank;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-flip-title"
    >
      <div className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-pink-900/40 shadow-2xl">
        {/* Top bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <h2
              id="wallet-flip-title"
              className="font-display text-base font-extrabold text-slate-900 dark:text-slate-100 truncate"
            >
              Detail Dompet · {wallet.name}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Ketuk kartu untuk membalik dan melihat grafik mutasi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail dompet"
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-pink-100 dark:hover:bg-pink-950/50 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* 3D Flip Card */}
          <div className="flip-scene">
            <div
              onClick={() => setIsFlipped((v) => !v)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setIsFlipped((v) => !v);
                }
              }}
              aria-label="Ketuk untuk membalik kartu dompet"
              className={`flip-card-inner min-h-[210px] cursor-pointer ${isFlipped ? 'is-flipped' : ''}`}
            >
              {/* Front Face */}
              <div
                className={`flip-card-face rounded-3xl p-5 bg-gradient-to-br ${gradient} text-white shadow-lg flex flex-col justify-between min-h-[210px]`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-lg bg-white/20 text-[10px] font-bold">
                      {GROUP_LABEL[wallet.group] || 'Dompet'}
                    </span>
                    <h3 className="font-display text-xl font-extrabold mt-2">{wallet.name}</h3>
                    <p className="text-xs text-white/85">{wallet.institution}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/20 text-[10px] font-bold">
                    <RotateCw className="w-3.5 h-3.5" />
                    Balik
                  </span>
                </div>

                <div className="pt-6 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] text-white/80 font-medium">Saldo Saat Ini</p>
                    <p className="font-num text-2xl sm:text-3xl font-extrabold tracking-tight">
                      {formatRupiah(wallet.balance)}
                    </p>
                  </div>
                  <div className="text-right text-[10px] text-white/85">
                    <p>{stats.monthTxs.length} mutasi</p>
                    <p>{getMonthYearLabel(targetDate.getFullYear(), targetDate.getMonth())}</p>
                  </div>
                </div>
              </div>

              {/* Back Face: Masuk, Keluar, Selisih + Line Chart */}
              <div className="flip-card-face flip-card-back rounded-3xl p-4 bg-white dark:bg-slate-800 border border-sky-200 dark:border-pink-900/50 shadow-lg flex flex-col justify-between min-h-[210px]">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="grid grid-cols-3 gap-2 flex-1 min-w-0">
                    <div className="rounded-xl p-2 bg-emerald-50 dark:bg-emerald-950/40">
                      <p className="text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                        Masuk
                      </p>
                      <p className="font-num text-[11px] font-extrabold text-emerald-800 dark:text-emerald-200 truncate">
                        {formatRupiah(stats.totalIn)}
                      </p>
                    </div>
                    <div className="rounded-xl p-2 bg-rose-50 dark:bg-rose-950/40">
                      <p className="text-[9px] font-bold text-rose-700 dark:text-rose-300">
                        Keluar
                      </p>
                      <p className="font-num text-[11px] font-extrabold text-rose-800 dark:text-rose-200 truncate">
                        {formatRupiah(stats.totalOut)}
                      </p>
                    </div>
                    <div className="rounded-xl p-2 bg-sky-50 dark:bg-sky-950/40">
                      <p className="text-[9px] font-bold text-sky-700 dark:text-sky-300">
                        Selisih
                      </p>
                      <p
                        className={`font-num text-[11px] font-extrabold truncate ${
                          stats.netDiff >= 0
                            ? 'text-sky-800 dark:text-sky-200'
                            : 'text-rose-600 dark:text-rose-300'
                        }`}
                      >
                        {stats.netDiff >= 0 ? '+' : '-'}
                        {formatRupiah(Math.abs(stats.netDiff))}
                      </p>
                    </div>
                  </div>
                  <span className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 shrink-0">
                    <RotateCw className="w-3.5 h-3.5" />
                  </span>
                </div>

                <div className="h-[115px] w-full">
                  <Line
                    data={{
                      labels: stats.labels,
                      datasets: [
                        {
                          label: 'Arus Kas Kumulatif',
                          data: stats.cumulativePoints,
                          borderColor: '#ec4899',
                          backgroundColor: 'rgba(56, 189, 248, 0.2)',
                          fill: true,
                          tension: 0.35,
                          pointRadius: 2.5,
                          pointBackgroundColor: '#0ea5e9',
                          borderWidth: 2,
                        },
                      ],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { display: false },
                        tooltip: {
                          callbacks: {
                            label: (ctx) =>
                              isPrivacyModeActive()
                                ? 'Rp ••••••'
                                : formatRupiah(Number(ctx.parsed.y || 0)),
                          },
                        },
                      },
                      scales: {
                        x: {
                          grid: { display: false },
                          ticks: { font: { size: 9 }, color: '#64748b' },
                        },
                        y: {
                          grid: { color: 'rgba(148,163,184,0.18)' },
                          ticks: {
                            font: { size: 9 },
                            color: '#64748b',
                            maxTicksLimit: 4,
                            callback: (val) => {
                              if (isPrivacyModeActive()) return '•••';
                              const n = Number(val);
                              if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}jt`;
                              if (Math.abs(n) >= 1_000) return `${Math.round(n / 1_000)}rb`;
                              return String(n);
                            },
                          },
                        },
                      },
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenNewTx({ type: 'expense', walletId: wallet.id });
              }}
              className="min-h-[44px] rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm hover:brightness-105 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Catat Transaksi
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenNewTx({ type: 'transfer', walletId: wallet.id });
              }}
              className="min-h-[44px] rounded-2xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:bg-sky-100 cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              Transfer Saldo
            </button>
          </div>

          {/* Month Switcher & Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setMonthOffset((m) => m - 1)}
                aria-label="Bulan sebelumnya"
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                {getMonthYearLabel(targetDate.getFullYear(), targetDate.getMonth())}
              </span>
              <button
                type="button"
                onClick={() => setMonthOffset((m) => m + 1)}
                aria-label="Bulan berikutnya"
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'in', label: 'Masuk' },
                  { id: 'out', label: 'Keluar' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTypeFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    typeFilter === f.id
                      ? 'bg-white dark:bg-slate-700 text-pink-600 dark:text-pink-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Summary Row */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40">
              <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">Masuk</p>
              <p className="font-num text-xs font-extrabold text-emerald-700 dark:text-emerald-200 mt-0.5 truncate">
                {formatRupiah(stats.totalIn)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/40">
              <p className="text-[10px] font-bold text-rose-700 dark:text-rose-300">Keluar</p>
              <p className="font-num text-xs font-extrabold text-rose-700 dark:text-rose-200 mt-0.5 truncate">
                {formatRupiah(stats.totalOut)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/40">
              <p className="text-[10px] font-bold text-sky-700 dark:text-sky-300">Selisih</p>
              <p
                className={`font-num text-xs font-extrabold mt-0.5 truncate ${
                  stats.netDiff >= 0
                    ? 'text-sky-700 dark:text-sky-200'
                    : 'text-rose-600 dark:text-rose-300'
                }`}
              >
                {stats.netDiff >= 0 ? '+' : '-'}
                {formatRupiah(Math.abs(stats.netDiff))}
              </p>
            </div>
          </div>

          {/* Scoped Mutation List */}
          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
              Riwayat Mutasi ({stats.filteredTxs.length})
            </h4>
            {stats.filteredTxs.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
                Belum ada mutasi pada bulan {getMonthYearLabel(targetDate.getFullYear(), targetDate.getMonth())} untuk filter ini.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900">
                {stats.filteredTxs.map((tx) => {
                  const cat = categories.find((c) => c.id === tx.categoryId);
                  const counterWalletId =
                    tx.type === 'transfer'
                      ? tx.dir === 'in'
                        ? tx.walletId
                        : tx.toWalletId
                      : undefined;
                  const counterWalletName = counterWalletId
                    ? allWallets.find((w) => w.id === counterWalletId)?.name
                    : undefined;
                  return (
                    <button
                      key={`${tx.id}_${tx.dir}`}
                      type="button"
                      onClick={() => {
                        onClose();
                        onEditTx(tx);
                      }}
                      className="w-full p-3 flex items-center justify-between gap-3 text-left hover:bg-sky-50/60 dark:hover:bg-slate-800/70 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            tx.dir === 'in'
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600'
                              : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600'
                          }`}
                        >
                          {tx.dir === 'in' ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : (
                            <ArrowUpRight className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {tx.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {tx.date} ·{' '}
                            {tx.type === 'transfer'
                              ? counterWalletName
                                ? tx.dir === 'in'
                                  ? `Dari ${counterWalletName}`
                                  : `Ke ${counterWalletName}`
                                : 'Transfer'
                              : tx.type === 'receivable'
                                ? `Piutang${tx.counterparty ? ` · ${tx.counterparty}` : ''}`
                                : tx.type === 'receivable_payment'
                                  ? `Bayar Piutang${tx.counterparty ? ` · ${tx.counterparty}` : ''}`
                                  : cat?.name || 'Lainnya'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-num text-xs font-extrabold shrink-0 ${
                          tx.dir === 'in'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {tx.dir === 'in' ? '+' : '-'}
                        {formatRupiah(tx.amount)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
