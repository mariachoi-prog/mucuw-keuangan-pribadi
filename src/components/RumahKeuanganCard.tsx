import { Flame, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { WorkspaceData } from '../types/tracker';
import { formatRupiah, toMonthKey } from '../utils/format';
import { KawaiiCatMascot } from './PawAccent';

interface RumahKeuanganCardProps {
  workspace: WorkspaceData;
  liquidBalance: number;
  grossAssets: number;
  liabilities: number;
  refIncome: number;
  refExpense: number;
}

function computeFivePillars(params: {
  income: number;
  expense: number;
  liquid: number;
  assets: number;
  liabilities: number;
  txCount: number;
  budgetCount: number;
}) {
  const { income, expense, liquid, assets, liabilities, txCount, budgetCount } = params;
  const effectiveAssets = Math.max(assets, liquid);
  const debtRatio =
    effectiveAssets > 0
      ? (liabilities / effectiveAssets) * 100
      : liabilities > 0
        ? 100
        : 0;
  // 1. Pondasi (/30): Debt-to-Asset safety
  const pondasi =
    liabilities === 0 && effectiveAssets > 0
      ? 30
      : debtRatio <= 15
        ? 28
        : debtRatio <= 30
          ? 23
          : debtRatio <= 50
            ? 15
            : debtRatio <= 75
              ? 8
              : 3;

  // 2. Dinding (/25): Saving Rate
  const savingRate = income > 0 ? ((income - expense) / income) * 100 : 0;
  const dinding =
    income <= 0
      ? 0
      : savingRate >= 25
        ? 25
        : savingRate >= 15
          ? 20
          : savingRate >= 5
            ? 13
            : savingRate > 0
              ? 8
              : 3;

  // 3. Atap (/20): Emergency Fund Months
  const emMonths = expense > 0 ? liquid / expense : liquid > 0 ? 6 : 0;
  const atap =
    liquid <= 0
      ? 0
      : emMonths >= 6
        ? 20
        : emMonths >= 3
          ? 16
          : emMonths >= 1
            ? 10
            : 5;

  // 4. Tong air (/15): Liquidity / Cashflow Surplus
  const surplus = income - expense;
  const tongAir =
    income <= 0 && liquid <= 0
      ? 0
      : surplus > 0 && liquid >= expense
        ? 15
        : surplus >= 0
          ? 10
          : liquid > 0
            ? 6
            : 2;

  // 5. Jendela (/10): Habit (transactions + budgets set)
  const jendela = Math.min(
    10,
    (txCount >= 10 ? 6 : txCount >= 3 ? 4 : txCount > 0 ? 2 : 0) +
      (budgetCount >= 2 ? 4 : budgetCount >= 1 ? 2 : 0),
  );

  const total = Math.min(100, pondasi + dinding + atap + tongAir + jendela);
  return { pondasi, dinding, atap, tongAir, jendela, total, savingRate, emMonths, debtRatio };
}

export function RumahKeuanganCard({
  workspace,
  liquidBalance,
  grossAssets,
  liabilities,
  refIncome,
  refExpense,
}: RumahKeuanganCardProps) {
  const [cutSpend, setCutSpend] = useState(0); // Rp / bulan
  const [addSave, setAddSave] = useState(0); // Rp tambahan tabungan/likuid
  const [cutDebt, setCutDebt] = useState(0); // Rp kurangi cicilan/utang

  const maxSpendCut = Math.max(500_000, Math.round(refExpense * 0.6));
  const maxAddSave = Math.max(2_000_000, Math.round(Math.max(liquidBalance, 2_000_000) * 0.8));
  const maxCutDebt = Math.max(500_000, Math.round(Math.max(liabilities, 1_000_000)));

  const basePillars = useMemo(
    () =>
      computeFivePillars({
        income: refIncome,
        expense: refExpense,
        liquid: liquidBalance,
        assets: grossAssets,
        liabilities,
        txCount: workspace.transactions.length,
        budgetCount: workspace.budgets.length,
      }),
    [grossAssets, liabilities, liquidBalance, refExpense, refIncome, workspace.budgets.length, workspace.transactions.length],
  );

  const simPillars = useMemo(
    () =>
      computeFivePillars({
        income: refIncome,
        expense: Math.max(0, refExpense - cutSpend),
        liquid: liquidBalance + addSave,
        assets: grossAssets + addSave,
        liabilities: Math.max(0, liabilities - cutDebt),
        txCount: workspace.transactions.length,
        budgetCount: workspace.budgets.length,
      }),
    [addSave, cutDebt, cutSpend, grossAssets, liabilities, liquidBalance, refExpense, refIncome, workspace.budgets.length, workspace.transactions.length],
  );

  const isSimulating = cutSpend > 0 || addSave > 0 || cutDebt > 0;
  const active = isSimulating ? simPillars : basePillars;
  const scoreDiff = simPillars.total - basePillars.total;

  // Monthly history "Jalan Rumahmu" (last 6 months from real transactions)
  const historyMonths = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      const ym = toMonthKey(d.getFullYear(), d.getMonth());
      const label = d.toLocaleDateString('id-ID', { month: 'short' });
      const inc = workspace.transactions
        .filter((t) => t.type === 'income' && t.date.startsWith(ym))
        .reduce((s, t) => s + t.amount, 0);
      const exp = workspace.transactions
        .filter((t) => t.type === 'expense' && t.date.startsWith(ym))
        .reduce((s, t) => s + t.amount, 0);
      const txs = workspace.transactions.filter((t) => t.date.startsWith(ym)).length;
      const p = computeFivePillars({
        income: inc,
        expense: exp,
        liquid: liquidBalance,
        assets: grossAssets,
        liabilities,
        txCount: txs,
        budgetCount: workspace.budgets.length,
      });
      return { ym, label, score: inc === 0 && exp === 0 && txs === 0 ? 0 : p.total };
    });
  }, [grossAssets, liabilities, liquidBalance, workspace.budgets.length, workspace.transactions]);

  // Auto-generated Cat Missions
  const missions = useMemo(() => {
    const totalBudget = workspace.budgets.reduce((s, b) => s + b.limitAmount, 0);
    const now = new Date();
    const ym = toMonthKey(now.getFullYear(), now.getMonth());
    const spentThisMonth = workspace.transactions
      .filter((t) => t.type === 'expense' && t.date.startsWith(ym))
      .reduce((s, t) => s + t.amount, 0);
    const leftBudget = Math.max(0, totalBudget - spentThisMonth);
    const saveGap = Math.max(100_000, Math.round(Math.max(refExpense, 500_000) * 0.25));

    return [
      {
        title:
          totalBudget > 0
            ? `Belanja maks ${formatRupiah(leftBudget)} lagi`
            : 'Pasang 1 anggaran kategori',
        desc:
          totalBudget > 0
            ? 'Jaga Jendela tetap terang sampai akhir bulan!'
            : 'Atur batas anggaran di tab Rencana untuk +poin Jendela.',
        pts: '+4 poin',
      },
      {
        title: `Tambah tabungan ${formatRupiah(saveGap)}`,
        desc: 'Perkuat Atap dana darurat & Dinding rasio tabunganmu.',
        pts: '+5 poin',
      },
    ];
  }, [refExpense, workspace.budgets, workspace.transactions]);

  const pillarRows = [
    { name: 'Pondasi', score: active.pondasi, max: 30, desc: 'Rasio Utang vs Aset', color: 'bg-sky-500' },
    { name: 'Dinding', score: active.dinding, max: 25, desc: 'Rasio Tabungan', color: 'bg-pink-500' },
    { name: 'Atap', score: active.atap, max: 20, desc: 'Dana Darurat', color: 'bg-violet-500' },
    { name: 'Tong air', score: active.tongAir, max: 15, desc: 'Arus Kas & Likuiditas', color: 'bg-cyan-500' },
    { name: 'Jendela', score: active.jendela, max: 10, desc: 'Disiplin Catat & Anggaran', color: 'bg-amber-400' },
  ];

  const roofFill = active.atap >= 14 ? '#f472b6' : active.atap >= 8 ? '#c084fc' : '#94a3b8';
  const wallFill = active.dinding >= 16 ? '#e0f2fe' : active.dinding >= 9 ? '#fce7f3' : '#f1f5f9';
  const foundationFill = active.pondasi >= 20 ? '#0284c7' : active.pondasi >= 12 ? '#64748b' : '#94a3b8';
  const windowFill = active.jendela >= 6 ? '#fde047' : '#cbd5e1';
  const waterPct = Math.round((active.tongAir / 15) * 100);

  return (
    <section className="space-y-4">
      <div className="glossy-card rounded-3xl p-5 space-y-5">
        {/* Header + Pastel House Visual */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="relative w-full max-w-[270px] rounded-3xl bg-gradient-to-b from-sky-100/90 via-white to-pink-100/70 dark:from-sky-950/50 dark:via-slate-900 dark:to-pink-950/35 p-4 border border-sky-200/70 dark:border-pink-900/40">
              {/* Pastel SVG House */}
              <svg viewBox="0 0 240 190" className="w-full h-auto" aria-label="Ilustrasi Rumah Keuanganmu">
                {/* Sun */}
                <circle cx="200" cy="30" r="16" fill="#fde68a" opacity="0.9" />
                {/* Ground */}
                <ellipse cx="120" cy="166" rx="108" ry="14" fill="#bae6fd" opacity="0.6" />
                {/* Roof (Atap) */}
                <polygon
                  points="32,88 120,24 208,88"
                  fill={roofFill}
                  stroke="#fff"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  className="transition-colors duration-300"
                />
                {/* Walls (Dinding) */}
                <rect
                  x="50"
                  y="84"
                  width="140"
                  height="70"
                  rx="8"
                  fill={wallFill}
                  stroke="#fff"
                  strokeWidth="3"
                  className="transition-colors duration-300"
                />
                {/* Foundation (Pondasi) */}
                <rect
                  x="42"
                  y="148"
                  width="156"
                  height="16"
                  rx="6"
                  fill={foundationFill}
                  className="transition-colors duration-300"
                />
                {/* Door */}
                <rect x="106" y="114" width="28" height="34" rx="14" fill="#f472b6" />
                <circle cx="126" cy="132" r="2.5" fill="#fff" />
                {/* Windows (Jendela) */}
                <rect
                  x="64"
                  y="102"
                  width="28"
                  height="26"
                  rx="6"
                  fill={windowFill}
                  stroke="#fff"
                  strokeWidth="2.5"
                />
                <rect
                  x="148"
                  y="102"
                  width="28"
                  height="26"
                  rx="6"
                  fill={windowFill}
                  stroke="#fff"
                  strokeWidth="2.5"
                />
                {/* Water Barrel (Tong air) */}
                <rect
                  x="194"
                  y="112"
                  width="26"
                  height="40"
                  rx="6"
                  fill="#e2e8f0"
                  stroke="#fff"
                  strokeWidth="2"
                />
                <rect
                  x="196"
                  y={114 + ((100 - waterPct) / 100) * 36}
                  width="22"
                  height={(waterPct / 100) * 36}
                  rx="4"
                  fill="#38bdf8"
                />
              </svg>

              {/* Floating Score Badge */}
              <div className="absolute top-3 left-3 px-3 py-1.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 shadow-sm border border-pink-200 dark:border-pink-800">
                <p className="text-[9px] font-bold text-slate-500 uppercase">
                  {isSimulating ? 'Skor Simulasi' : 'Skor Rumah'}
                </p>
                <p className="font-num privacy-exempt text-xl font-extrabold text-pink-600 dark:text-pink-300 leading-none">
                  {active.total}
                  <span className="text-[11px] text-slate-400">/100</span>
                  {isSimulating && scoreDiff !== 0 && (
                    <span
                      className={`ml-1 text-xs ${scoreDiff > 0 ? 'text-emerald-600' : 'text-rose-500'}`}
                    >
                      {scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff}
                    </span>
                  )}
                </p>
              </div>

              <div className="flex justify-center -mt-4">
                <KawaiiCatMascot
                  variant="coin"
                  alt="Kucing Mucuw penjaga Rumah Keuanganmu"
                  className="w-12 h-12 rounded-2xl shadow-sm bg-white/90 p-1"
                />
              </div>
            </div>
          </div>

          {/* 5 Pillars Breakdown */}
          <div className="lg:col-span-7 space-y-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                Rumah Keuanganmu (5 Pilar)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bangun rumah finansial yang kokoh bersama Meong!
              </p>
            </div>
            <div className="space-y-2.5">
              {pillarRows.map((p) => {
                const pct = Math.round((p.score / p.max) * 100);
                return (
                  <div key={p.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-slate-800 dark:text-slate-100">
                        {p.name}{' '}
                        <span className="font-normal text-[11px] text-slate-500">· {p.desc}</span>
                      </span>
                      <span className="font-num privacy-exempt font-extrabold text-slate-900 dark:text-white">
                        {p.score}/{p.max}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${p.color} transition-all duration-300`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Misi dari Kucing (Meong) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          {missions.map((m) => (
            <div
              key={m.title}
              className="rounded-2xl p-3.5 bg-gradient-to-r from-sky-50/90 to-pink-50/90 dark:from-sky-950/35 dark:to-pink-950/30 border border-pink-100 dark:border-pink-900/40 flex items-start gap-3"
            >
              <span className="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 text-pink-500 flex items-center justify-center shrink-0 shadow-xs">
                <Flame className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <p
                    className={`text-xs font-extrabold text-slate-900 dark:text-white leading-snug min-w-0 ${
                      m.title.includes('Rp ') ? 'privacy-blur' : ''
                    }`}
                  >
                    Misi Meong: {m.title}
                  </p>
                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-lg shrink-0 whitespace-nowrap">
                    {m.pts}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{m.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Simulator "Coba Renovasi" (What-If Sliders) */}
      <div className="glossy-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-sky-500" />
              Simulator &ldquo;Coba Renovasi&rdquo;
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Geser slider untuk melihat dampak ke skor rumah tanpa mengubah data asli
            </p>
          </div>
          {isSimulating && (
            <button
              type="button"
              onClick={() => {
                setCutSpend(0);
                setAddSave(0);
                setCutDebt(0);
              }}
              className="min-h-[34px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Simulasi
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-slate-700 dark:text-slate-200">Kurangi belanja/bln</span>
              <span className="font-num text-pink-600 dark:text-pink-300">
                -{formatRupiah(cutSpend)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={maxSpendCut}
              step={50_000}
              value={cutSpend}
              onChange={(e) => setCutSpend(Number(e.target.value))}
              className="w-full accent-pink-500 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-slate-700 dark:text-slate-200">Tambah tabungan</span>
              <span className="font-num text-sky-600 dark:text-sky-300">
                +{formatRupiah(addSave)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={maxAddSave}
              step={100_000}
              value={addSave}
              onChange={(e) => setAddSave(Number(e.target.value))}
              className="w-full accent-sky-500 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-slate-700 dark:text-slate-200">Kecilkan cicilan/utang</span>
              <span className="font-num text-emerald-600 dark:text-emerald-300">
                -{formatRupiah(cutDebt)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={maxCutDebt}
              step={100_000}
              value={cutDebt}
              onChange={(e) => setCutDebt(Number(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Riwayat "Jalan Rumahmu" */}
      <div className="glossy-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-pink-500" />
            Jalan Rumahmu (6 Bulan Terakhir)
          </h3>
          <span className="text-[11px] font-bold text-slate-500">Riwayat skor bulanan</span>
        </div>
        <div className="grid grid-cols-6 gap-2 items-end h-28 pt-2">
          {historyMonths.map((hm) => {
            const hPct = Math.max(8, hm.score);
            return (
              <div key={hm.ym} className="flex flex-col items-center gap-1 h-full justify-end">
                <span className="font-num text-[10px] font-extrabold text-slate-700 dark:text-slate-200">
                  {hm.score}
                </span>
                <div className="w-full max-w-[38px] rounded-t-xl bg-gradient-to-t from-sky-400 to-pink-400 transition-all duration-300" style={{ height: `${hPct * 0.72}%` }} />
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  {hm.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
