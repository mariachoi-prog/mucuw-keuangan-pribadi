import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CreditCard,
  Landmark,
  Scale,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useMemo } from 'react';
import { DebtRecord, WorkspaceData } from '../types/tracker';
import { formatRupiah } from '../utils/format';
import { NetWorthTrendChart } from './NetWorthTrendChart';
import { KawaiiCatMascot } from './PawAccent';

interface NetBalanceModalProps {
  open: boolean;
  onClose: () => void;
  workspace: WorkspaceData;
  totalWalletBalance: number;
  totalInvestmentValue: number;
  totalPhysicalAssets: number;
  totalCreditCardDebt: number;
  onToggleDebtInNetWorth: (debtId: string) => void;
  onOpenManageAssets: () => void;
  showTrendChart?: boolean;
}

export function NetBalanceModal({
  open,
  onClose,
  workspace,
  totalWalletBalance,
  totalInvestmentValue,
  totalPhysicalAssets,
  totalCreditCardDebt,
  onToggleDebtInNetWorth,
  onOpenManageAssets,
  showTrendChart = true,
}: NetBalanceModalProps) {
  const stats = useMemo(() => {
    const bankBalance = workspace.wallets
      .filter((w) => w.group === 'bank' || w.group === 'digital_bank')
      .reduce((s, w) => s + Math.max(0, w.balance), 0);
    const ewalletBalance = workspace.wallets
      .filter((w) => w.group === 'ewallet')
      .reduce((s, w) => s + Math.max(0, w.balance), 0);
    const emoneyBalance = workspace.wallets
      .filter((w) => w.group === 'emoney')
      .reduce((s, w) => s + Math.max(0, w.balance), 0);
    const cashBalance = workspace.wallets
      .filter((w) => w.group === 'cash')
      .reduce((s, w) => s + Math.max(0, w.balance), 0);

    const goalsSaved = workspace.goals.reduce((s, g) => s + Math.max(0, g.currentAmount), 0);

    const includedReceivables: DebtRecord[] = [];
    const includedDebts: DebtRecord[] = [];
    const onFloorItems: DebtRecord[] = [];

    workspace.debts.forEach((d) => {
      if (d.remainingAmount <= 0) return;
      if (d.includedInNetWorth === false) {
        onFloorItems.push(d);
      } else if (d.kind === 'receivable') {
        includedReceivables.push(d);
      } else {
        includedDebts.push(d);
      }
    });

    const includedReceivableSum = includedReceivables.reduce((s, d) => s + d.remainingAmount, 0);
    const includedDebtSum = includedDebts.reduce((s, d) => s + d.remainingAmount, 0);

    const punyaTotal =
      totalWalletBalance +
      totalInvestmentValue +
      totalPhysicalAssets +
      includedReceivableSum;

    const utangTotal = totalCreditCardDebt + includedDebtSum;
    const netBalance = punyaTotal - utangTotal;

    const scaleSum = Math.max(1, punyaTotal + utangTotal);
    const assetPct = Math.round((Math.max(0, punyaTotal) / scaleSum) * 100);
    const debtRatioPct =
      punyaTotal > 0 ? Math.min(999, Math.round((utangTotal / punyaTotal) * 100)) : utangTotal > 0 ? 100 : 0;

    // Tilt angle: positive Punya tips left down (or right up); keep clamped -14..14 deg
    const rawTilt = ((utangTotal - punyaTotal) / scaleSum) * 18;
    const tiltDeg = Math.max(-14, Math.min(14, rawTilt));

    const assetBreakdown = [
      { key: 'bank', label: 'Bank', amount: bankBalance, color: 'bg-sky-500' },
      { key: 'ewallet', label: 'E-Wallet', amount: ewalletBalance, color: 'bg-pink-500' },
      { key: 'emoney', label: 'E-Money', amount: emoneyBalance, color: 'bg-violet-500' },
      { key: 'investasi', label: 'Investasi', amount: totalInvestmentValue, color: 'bg-emerald-500' },
      { key: 'tunai', label: 'Tunai', amount: cashBalance, color: 'bg-amber-400' },
    ];
    const breakdownTotal = Math.max(
      1,
      assetBreakdown.reduce((s, b) => s + b.amount, 0),
    );

    const isSolvent = netBalance >= 0;
    const healthLabel =
      utangTotal === 0 && punyaTotal > 0
        ? 'Bebas Utang · Solven'
        : debtRatioPct <= 35 && isSolvent
          ? 'Sehat · Solven'
          : isSolvent
            ? 'Waspada · Solven'
            : 'Defisit · Perlu Evaluasi';

    return {
      bankBalance,
      ewalletBalance,
      emoneyBalance,
      cashBalance,
      goalsSaved,
      includedReceivables,
      includedDebts,
      onFloorItems,
      includedReceivableSum,
      includedDebtSum,
      punyaTotal,
      utangTotal,
      netBalance,
      assetPct,
      debtRatioPct,
      tiltDeg,
      assetBreakdown,
      breakdownTotal,
      isSolvent,
      healthLabel,
    };
  }, [
    totalCreditCardDebt,
    totalInvestmentValue,
    totalPhysicalAssets,
    totalWalletBalance,
    workspace.debts,
    workspace.goals,
    workspace.wallets,
  ]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="net-balance-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-pink-900/40 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-sky-50 via-white to-pink-50 dark:from-slate-900 dark:via-slate-900 dark:to-pink-950/30 border-b border-sky-100 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-400 to-pink-400 text-white flex items-center justify-center shadow-sm shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="net-balance-title"
                className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 truncate"
              >
                Timbangan Kekayaan Bersih
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Bandingkan aset yang kamu punya vs kewajiban utang
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal Net Balance"
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-pink-100 dark:hover:bg-pink-950/50 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Hero Net Worth + Health Badge */}
          <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-sky-100/80 via-white to-pink-100/80 dark:from-sky-950/50 dark:via-slate-900 dark:to-pink-950/40 border border-sky-200/80 dark:border-pink-900/40 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                {stats.healthLabel}
              </span>
              <p
                className={`font-num text-2xl sm:text-3xl font-extrabold tracking-tight ${
                  stats.isSolvent
                    ? 'text-slate-900 dark:text-white'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {stats.netBalance < 0 ? '-' : ''}
                {formatRupiah(Math.abs(stats.netBalance))}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300 pt-1">
                <span>
                  Aset: <strong className="font-num text-sky-700 dark:text-sky-300">{stats.assetPct}%</strong>
                </span>
                <span>
                  Rasio Utang: <strong className="font-num text-pink-700 dark:text-pink-300">{stats.debtRatioPct}%</strong>
                </span>
                <span>
                  Saldo Likuid: <strong className="font-num text-emerald-700 dark:text-emerald-300">{formatRupiah(totalWalletBalance)}</strong>
                </span>
              </div>
            </div>
            <KawaiiCatMascot
              variant="coin"
              alt="Kucing Mucuw menimbang kekayaan"
              className="w-16 h-16 shrink-0"
            />
          </div>

          {/* Interactive Balance Scale (Timbangan) */}
          <div className="rounded-2xl p-4 sm:p-5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70">
            <div className="flex items-center justify-between text-[11px] font-bold mb-3">
              <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                <ArrowUpRight className="w-3.5 h-3.5" />
                Sisi Punya (Aktiva)
              </span>
              <span className="inline-flex items-center gap-1 text-pink-700 dark:text-pink-300">
                Sisi Utang (Kewajiban)
                <ArrowDownRight className="w-3.5 h-3.5" />
              </span>
            </div>

            {/* Tilting Beam Visual */}
            <div className="relative h-24 flex flex-col items-center justify-end overflow-hidden">
              <div
                className="w-full max-w-md transition-transform duration-500 ease-out"
                style={{ transform: `rotate(${stats.tiltDeg}deg)` }}
              >
                <div className="relative h-2 rounded-full bg-gradient-to-r from-sky-400 via-slate-300 to-pink-400 dark:via-slate-600 shadow-xs">
                  {/* Left Pan - Punya */}
                  <div className="absolute left-3 -top-11 sm:-top-12 -translate-x-0 flex flex-col items-center">
                    <div className="px-2.5 py-1 rounded-xl bg-sky-500 text-white text-[10px] font-num font-bold shadow-sm whitespace-nowrap">
                      {formatRupiah(stats.punyaTotal)}
                    </div>
                    <div className="w-0.5 h-3 bg-sky-400" />
                  </div>
                  {/* Right Pan - Utang */}
                  <div className="absolute right-3 -top-11 sm:-top-12 flex flex-col items-center">
                    <div className="px-2.5 py-1 rounded-xl bg-pink-500 text-white text-[10px] font-num font-bold shadow-sm whitespace-nowrap">
                      {formatRupiah(stats.utangTotal)}
                    </div>
                    <div className="w-0.5 h-3 bg-pink-400" />
                  </div>
                </div>
              </div>
              {/* Fulcrum Stand */}
              <div className="w-0 h-0 border-l-[14px] border-r-[14px] border-b-[20px] border-l-transparent border-r-transparent border-b-slate-700 dark:border-b-slate-300 -mt-1" />
              <div className="w-20 h-2 rounded-full bg-slate-300 dark:bg-slate-600 mt-0.5" />
            </div>

            {/* Two-Column Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
              {/* Punya */}
              <div className="rounded-2xl p-3.5 bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-sky-900/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-sky-700 dark:text-sky-300">
                    Punya
                  </span>
                  <span className="font-num text-xs font-extrabold text-sky-700 dark:text-sky-300">
                    {formatRupiah(stats.punyaTotal)}
                  </span>
                </div>
                <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5 text-sky-500" />
                      Dompet &amp; Rekening
                    </span>
                    <span className="font-num font-semibold">{formatRupiah(totalWalletBalance)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                      Investasi
                    </span>
                    <span className="font-num font-semibold">{formatRupiah(totalInvestmentValue)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-violet-500" />
                      Aset Fisik
                    </span>
                    <span className="font-num font-semibold">{formatRupiah(totalPhysicalAssets)}</span>
                  </div>
                  {stats.goalsSaved > 0 && (
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Landmark className="w-3.5 h-3.5 text-amber-500" />
                        Info Target Tabungan
                      </span>
                      <span className="font-num font-medium">{formatRupiah(stats.goalsSaved)}</span>
                    </div>
                  )}
                  {stats.includedReceivables.map((rec) => (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800"
                    >
                      <span className="truncate">Piutang: {rec.title}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-num font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatRupiah(rec.remainingAmount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleDebtInNetWorth(rec.id)}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-amber-100 hover:text-amber-800 transition-colors cursor-pointer"
                        >
                          Turunkan
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Utang */}
              <div className="rounded-2xl p-3.5 bg-white dark:bg-slate-900 border border-pink-200/80 dark:border-pink-900/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-pink-700 dark:text-pink-300">
                    Utang
                  </span>
                  <span className="font-num text-xs font-extrabold text-pink-700 dark:text-pink-300">
                    {formatRupiah(stats.utangTotal)}
                  </span>
                </div>
                <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-pink-500" />
                      Kartu Kredit Aktif
                    </span>
                    <span className="font-num font-semibold">{formatRupiah(totalCreditCardDebt)}</span>
                  </div>
                  {stats.includedDebts.length === 0 && (
                    <p className="text-[11px] text-slate-400 pt-1">
                      Belum ada cicilan/utang yang ditimbang.
                    </p>
                  )}
                  {stats.includedDebts.map((debt) => (
                    <div
                      key={debt.id}
                      className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800"
                    >
                      <span className="truncate">{debt.title}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-num font-semibold text-rose-600 dark:text-rose-400">
                          {formatRupiah(debt.remainingAmount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleDebtInNetWorth(debt.id)}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-amber-100 hover:text-amber-800 transition-colors cursor-pointer"
                        >
                          Turunkan
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Di lantai, tidak ikut ditimbang */}
          <div className="rounded-2xl p-4 bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/50 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold text-amber-900 dark:text-amber-200">
                  Di lantai, tidak ikut ditimbang
                </h3>
                <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                  Piutang atau utang yang sedang dikecualikan dari kalkulasi Kekayaan Bersih
                </p>
              </div>
              <span className="font-num text-xs font-bold text-amber-900 dark:text-amber-200 shrink-0">
                {stats.onFloorItems.length} item
              </span>
            </div>

            {stats.onFloorItems.length === 0 ? (
              <div className="text-[11px] text-amber-800/75 dark:text-amber-300/75 py-2">
                Semua piutang &amp; utang aktif sedang ikut ditimbang. Klik tombol{' '}
                <strong>Turunkan</strong> pada daftar di atas jika ingin mengecualikan sementara.
              </div>
            ) : (
              <div className="space-y-2">
                {stats.onFloorItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/60 dark:border-amber-900/40"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.kind === 'receivable' ? 'Piutang' : 'Utang'} · {item.counterparty}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-num text-xs font-bold ${
                          item.kind === 'receivable'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatRupiah(item.remainingAmount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleDebtInNetWorth(item.id)}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-[11px] font-bold shadow-xs hover:brightness-105 transition cursor-pointer"
                      >
                        + Timbang
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Asset Distribution Bar (Bank, E-Wallet, E-Money, Investasi, Tunai) */}
          <div className="rounded-2xl p-4 bg-white dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/70 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-sky-500" />
                Distribusi Aset Likuid &amp; Investasi
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenManageAssets();
                }}
                className="text-[11px] font-bold text-pink-600 dark:text-pink-400 hover:underline cursor-pointer"
              >
                Kelola Aset →
              </button>
            </div>
            <div className="h-3.5 rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
              {stats.assetBreakdown.map((seg) => {
                const pct = (seg.amount / stats.breakdownTotal) * 100;
                if (pct <= 0) return null;
                return (
                  <div
                    key={seg.key}
                    className={`${seg.color} h-full transition-all duration-300`}
                    style={{ width: `${pct}%` }}
                    title={`${seg.label}: ${formatRupiah(seg.amount)} (${Math.round(pct)}%)`}
                  />
                );
              })}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {stats.assetBreakdown.map((seg) => {
                const pct = Math.round((seg.amount / stats.breakdownTotal) * 100);
                return (
                  <div
                    key={seg.key}
                    className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      <span className={`w-2 h-2 rounded-full ${seg.color}`} />
                      {seg.label}
                    </div>
                    <p className="font-num text-xs font-extrabold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                      {seg.amount > 0 ? `${pct}%` : '0%'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {showTrendChart && (
            <div className="rounded-2xl p-4 bg-white dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/70">
              <NetWorthTrendChart
                workspace={workspace}
                totalWalletBalance={totalWalletBalance}
                totalInvestmentValue={totalInvestmentValue}
                totalPhysicalAssets={totalPhysicalAssets}
                totalCreditCardDebt={totalCreditCardDebt}
                totalActiveDebt={stats.includedDebtSum}
                compact
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
