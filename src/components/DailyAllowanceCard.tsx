import { CalendarCheck2, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { WorkspaceData } from '../types/tracker';
import { formatRupiah, toMonthKey } from '../utils/format';

interface DailyAllowanceCardProps {
  workspace: WorkspaceData;
  onManageBudget?: () => void;
  compact?: boolean;
}

export function DailyAllowanceCard({
  workspace,
  onManageBudget,
  compact = false,
}: DailyAllowanceCardProps) {
  const pacing = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const todayDay = now.getDate();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const currentYM = toMonthKey(year, month);

    const totalBudget = workspace.budgets.reduce((s, b) => s + Math.max(0, b.limitAmount), 0);

    const monthExpenses = workspace.transactions.filter(
      (t) => t.type === 'expense' && t.date.startsWith(currentYM),
    );
    const totalSpent = monthExpenses.reduce((s, t) => s + t.amount, 0);

    const spentByDay: Record<number, number> = {};
    monthExpenses.forEach((t) => {
      const d = Number(t.date.slice(8, 10));
      if (Number.isFinite(d)) spentByDay[d] = (spentByDay[d] || 0) + t.amount;
    });

    const baseDailyTarget = daysInMonth > 0 ? totalBudget / daysInMonth : 0;
    const remainingBudget = totalBudget - totalSpent;
    const remainingDays = Math.max(1, daysInMonth - todayDay + 1);
    const todayAllowance =
      totalBudget > 0 ? Math.max(0, Math.round(remainingBudget / remainingDays)) : 0;
    const todaySpent = spentByDay[todayDay] || 0;
    const todayLeft = todayAllowance - todaySpent;

    // Accumulated unused allowance up to yesterday
    let accumulatedUnused = 0;
    for (let d = 1; d < todayDay; d += 1) {
      accumulatedUnused += baseDailyTarget - (spentByDay[d] || 0);
    }

    const dots = Array.from({ length: daysInMonth }, (_, idx) => {
      const d = idx + 1;
      const spent = spentByDay[d] || 0;
      let status: 'future' | 'today' | 'under' | 'over' | 'zero' = 'future';
      if (d === todayDay) status = 'today';
      else if (d < todayDay) {
        if (spent === 0) status = 'zero';
        else if (totalBudget > 0 && spent > baseDailyTarget) status = 'over';
        else status = 'under';
      }
      return { day: d, spent, status };
    });

    return {
      totalBudget,
      totalSpent,
      baseDailyTarget,
      remainingBudget,
      remainingDays,
      todayAllowance,
      todaySpent,
      todayLeft,
      accumulatedUnused: Math.round(accumulatedUnused),
      todayDay,
      daysInMonth,
      dots,
    };
  }, [workspace.budgets, workspace.transactions]);

  if (pacing.totalBudget <= 0) {
    return (
      <div className="glossy-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
            <CalendarCheck2 className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
              Jatah Hari Ini
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
              Atur anggaran bulanan agar jatah belanja harian dihitung otomatis dari sisa hari bulan ini.
            </p>
          </div>
        </div>
        {onManageBudget && (
          <button
            type="button"
            onClick={onManageBudget}
            className="w-full sm:w-auto min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap"
          >
            Atur Anggaran
          </button>
        )}
      </div>
    );
  }

  const isOver = pacing.remainingBudget < 0;

  return (
    <div className="glossy-card rounded-2xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-700 dark:text-sky-300">
            <CalendarCheck2 className="w-4 h-4" />
            Jatah Hari Ini · Sisa {pacing.remainingDays} hari
          </div>
          <p
            className={`font-num text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5 ${
              isOver
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {isOver ? 'Rp 0' : formatRupiah(pacing.todayAllowance)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Terpakai hari ini:{' '}
            <strong className="font-num text-slate-700 dark:text-slate-200">
              {formatRupiah(pacing.todaySpent)}
            </strong>{' '}
            ·{' '}
            {isOver ? (
              <span className="font-bold text-rose-600 dark:text-rose-400">
                Melebihi anggaran {formatRupiah(Math.abs(pacing.remainingBudget))}
              </span>
            ) : (
              <span>
                Sisa anggaran bln ini:{' '}
                <strong className="font-num text-emerald-700 dark:text-emerald-300">
                  {formatRupiah(pacing.remainingBudget)}
                </strong>
              </span>
            )}
          </p>
        </div>

        {/* Accumulated Unused Allowance */}
        <div
          className={`rounded-2xl px-3.5 py-2.5 border text-right shrink-0 ${
            pacing.accumulatedUnused >= 0
              ? 'bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-200/80 dark:border-emerald-900/50'
              : 'bg-amber-50/80 dark:bg-amber-950/35 border-amber-200/80 dark:border-amber-900/50'
          }`}
        >
          <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-pink-500" />
            {pacing.accumulatedUnused >= 0 ? 'Tabungan Harian' : 'Pemakaian Lebih'}
          </p>
          <p
            className={`font-num text-sm font-extrabold ${
              pacing.accumulatedUnused >= 0
                ? 'text-emerald-700 dark:text-emerald-300'
                : 'text-amber-700 dark:text-amber-300'
            }`}
          >
            {pacing.accumulatedUnused >= 0 ? '+' : '-'}
            {formatRupiah(Math.abs(pacing.accumulatedUnused))}
          </p>
        </div>
      </div>

      {/* Dots Timeline */}
      {!compact && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Linimasa harian bulan ini">
            {pacing.dots.map((d) => {
              const colorClass =
                d.status === 'today'
                  ? 'bg-pink-500 ring-2 ring-sky-400 scale-125'
                  : d.status === 'over'
                    ? 'bg-rose-400'
                    : d.status === 'under'
                      ? 'bg-emerald-400'
                      : d.status === 'zero'
                        ? 'bg-sky-300 dark:bg-sky-700'
                        : 'bg-slate-200 dark:bg-slate-700';
              return (
                <span
                  key={d.day}
                  title={`Tgl ${d.day}: ${formatRupiah(d.spent)}`}
                  className={`w-2.5 h-2.5 rounded-full transition-transform ${colorClass}`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Hemat
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-300 dark:bg-sky-700" />
              Nol jajan
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-400" />
              Lewat jatah
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-pink-500 ring-1 ring-sky-400" />
              Hari ini (tgl {pacing.todayDay})
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
