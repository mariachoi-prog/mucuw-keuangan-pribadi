import {
  ArrowRight,
  PiggyBank,
  Plus,
  Quote,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { FINANCE_QUOTES } from '../data/defaults';
import { CategoryItem, SavingsGoal, WorkspaceData } from '../types/tracker';
import { formatRupiah, formatShortDate, getTodayYMD, toMonthKey } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';

interface PlanViewProps {
  workspace: WorkspaceData;
  categories: CategoryItem[];
  onUpsertBudget: (categoryId: string, limitAmount: number) => void;
  onDeleteBudget: (budgetId: string) => void;
  onAddGoal: (input: Omit<SavingsGoal, 'id'>) => void;
  onTopUpGoal: (goalId: string, amount: number, sourceWalletId?: string) => void;
  onDeleteGoal: (goalId: string) => void;
}

export function PlanView({
  workspace,
  categories,
  onUpsertBudget,
  onDeleteBudget,
  onAddGoal,
  onTopUpGoal,
  onDeleteGoal,
}: PlanViewProps) {
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [topUpTarget, setTopUpTarget] = useState<SavingsGoal | null>(null);

  // Budget form state
  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories],
  );
  const [budgetCatId, setBudgetCatId] = useState(expenseCategories[0]?.id || 'cat_food');
  const [budgetLimitStr, setBudgetLimitStr] = useState('');

  // Goal form state
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTargetStr, setGoalTargetStr] = useState('');
  const [goalSavedStr, setGoalSavedStr] = useState('');
  const [goalDate, setGoalDate] = useState(getTodayYMD());
  const [goalAccent, setGoalAccent] = useState<SavingsGoal['accent']>('purple');

  // Top-up form state
  const [topUpAmountStr, setTopUpAmountStr] = useState('');
  const [topUpWalletId, setTopUpWalletId] = useState(workspace.wallets[0]?.id || '');

  const now = new Date();
  const currentMonthKey = toMonthKey(now.getFullYear(), now.getMonth());

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    workspace.transactions.forEach((t) => {
      if (t.type === 'expense' && t.date.startsWith(currentMonthKey)) {
        map.set(t.categoryId, (map.get(t.categoryId) || 0) + t.amount);
      }
    });
    return map;
  }, [currentMonthKey, workspace.transactions]);

  const activeQuote = FINANCE_QUOTES[quoteIdx % FINANCE_QUOTES.length];

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const limit = Number(budgetLimitStr) || 0;
    if (limit <= 0) return;
    onUpsertBudget(budgetCatId, limit);
    setBudgetLimitStr('');
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(goalTargetStr) || 0;
    const current = Number(goalSavedStr) || 0;
    if (!goalTitle.trim() || target <= 0) return;
    onAddGoal({
      title: goalTitle.trim(),
      targetAmount: target,
      currentAmount: current,
      targetDate: goalDate,
      accent: goalAccent,
    });
    setGoalTitle('');
    setGoalTargetStr('');
    setGoalSavedStr('');
    setGoalModalOpen(false);
  };

  const handleConfirmTopUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topUpTarget) return;
    const amt = Number(topUpAmountStr) || 0;
    if (amt <= 0) return;
    onTopUpGoal(topUpTarget.id, amt, topUpWalletId || undefined);
    setTopUpTarget(null);
    setTopUpAmountStr('');
  };

  return (
    <div className="space-y-5 pb-4">
      {/* Kartu Inspirasi */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Quote className="w-4 h-4" />
            </span>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                Inspirasi Keuangan Harian
              </p>
              <blockquote className="text-sm sm:text-base font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                “{activeQuote.quote}”
              </blockquote>
              <p className="text-xs text-slate-500 dark:text-slate-400">— {activeQuote.author}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setQuoteIdx((i) => i + 1)}
            aria-label="Ganti kutipan motivasi"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Kartu Anggaran (Budgeting) */}
        <section className="rounded-2xl bg-gradient-to-br from-blue-50 via-sky-50 to-indigo-50/70 dark:from-blue-950/60 dark:via-slate-900 dark:to-indigo-950/40 border border-blue-200/70 dark:border-blue-900/60 p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Anggaran Bulanan
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Kendalikan batas pengeluaran tiap kategori agar arus kas tetap positif
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-white/80 dark:bg-slate-800 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
          </div>

          <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 bg-white/70 dark:bg-slate-900/60 rounded-xl p-3.5 border border-blue-100 dark:border-slate-800">
            <li>• Terapkan aturan 50/30/20 (50% kebutuhan, 30% keinginan, 20% tabungan).</li>
            <li>• Pantau batas pengeluaran mingguan sebelum kategori mendekati 80%.</li>
          </ul>

          {workspace.budgets.length === 0 ? (
            <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-blue-100 dark:border-slate-800 text-center space-y-1.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Belum ada batas anggaran aktif
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Atur batas pengeluaran pertamamu per kategori.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {workspace.budgets.map((b) => {
                const cat = categories.find((c) => c.id === b.categoryId);
                const spent = spentByCategory.get(b.categoryId) || 0;
                const pct = b.limitAmount > 0 ? Math.min(100, Math.round((spent / b.limitAmount) * 100)) : 0;
                const over = spent > b.limitAmount;

                return (
                  <div
                    key={b.id}
                    className="p-3.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-blue-100 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                        <span
                          className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                            cat?.bgClass || 'bg-slate-100'
                          } ${cat?.colorClass || 'text-slate-600'}`}
                        >
                          <CategoryIcon icon={cat?.icon || 'wallet'} className="w-3.5 h-3.5" />
                        </span>
                        <span>{cat?.name || 'Kategori'}</span>
                      </span>
                      <span
                        className={`text-xs font-bold font-num ${
                          over
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {formatRupiah(spent)} / {formatRupiah(b.limitAmount)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          over
                            ? 'bg-rose-500'
                            : pct >= 80
                              ? 'bg-amber-500'
                              : 'bg-blue-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => setBudgetModalOpen(true)}
            className="w-full min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <span>Kelola Anggaran</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>

        {/* Kartu Target Tabungan (Savings Goals) */}
        <section className="rounded-2xl bg-gradient-to-br from-purple-50 via-fuchsia-50/70 to-pink-50 dark:from-purple-950/50 dark:via-slate-900 dark:to-pink-950/40 border border-purple-200/70 dark:border-purple-900/60 p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Target Tabungan
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Wujudkan dana darurat, liburan, atau impian spesifik secara bertahap
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-white/80 dark:bg-slate-800 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
              <PiggyBank className="w-5 h-5" />
            </span>
          </div>

          {workspace.goals.length === 0 ? (
            <div className="p-4 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-purple-100 dark:border-slate-800 text-center space-y-1.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Belum ada target tabungan
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Buat target pertamamu agar semangat menabung makin terukur.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {workspace.goals.map((goal) => {
                const pct =
                  goal.targetAmount > 0
                    ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                    : 0;
                return (
                  <div
                    key={goal.id}
                    className="p-3.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-purple-100 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {goal.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Target {formatShortDate(goal.targetDate)} · {pct}% tercapai
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(goal.id)}
                        aria-label={`Hapus ${goal.title}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-purple-600 dark:bg-purple-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold font-num text-slate-700 dark:text-slate-200">
                        {formatRupiah(goal.currentAmount)} / {formatRupiah(goal.targetAmount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setTopUpTarget(goal);
                          setTopUpWalletId(workspace.wallets[0]?.id || '');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200 text-xs font-bold hover:bg-purple-200 dark:hover:bg-purple-900/70"
                      >
                        + Nabung
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => setGoalModalOpen(true)}
            className="w-full min-h-[44px] px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <span>Kelola Target</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </div>

      {/* Modal Kelola Anggaran */}
      {budgetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Kelola Anggaran Bulanan
              </h3>
              <button
                type="button"
                onClick={() => setBudgetModalOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBudget} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Kategori Pengeluaran
                </label>
                <select
                  value={budgetCatId}
                  onChange={(e) => setBudgetCatId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Batas Anggaran per Bulan (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  required
                  value={budgetLimitStr}
                  onChange={(e) => setBudgetLimitStr(e.target.value)}
                  placeholder="cth: 1500000"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Simpan Batas Anggaran</span>
              </button>
            </form>

            {workspace.budgets.length > 0 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Daftar Anggaran Aktif
                </p>
                {workspace.budgets.map((b) => {
                  const cat = categories.find((c) => c.id === b.categoryId);
                  return (
                    <div
                      key={b.id}
                      className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-between"
                    >
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {cat?.name || 'Kategori'} · {formatRupiah(b.limitAmount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteBudget(b.id)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Buat Target Tabungan */}
      {goalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Buat Target Tabungan
              </h3>
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGoal} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nama Target
                </label>
                <input
                  type="text"
                  required
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder="cth: Dana Darurat, Laptop Kerja"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Target Dana (Rp)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    required
                    value={goalTargetStr}
                    onChange={(e) => setGoalTargetStr(e.target.value)}
                    placeholder="10000000"
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Terkumpul Awal
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={goalSavedStr}
                    onChange={(e) => setGoalSavedStr(e.target.value)}
                    placeholder="0"
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Tanggal Target
                  </label>
                  <input
                    type="date"
                    value={goalDate}
                    onChange={(e) => setGoalDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Aksen Warna
                  </label>
                  <select
                    value={goalAccent}
                    onChange={(e) => setGoalAccent(e.target.value as SavingsGoal['accent'])}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    <option value="purple">Ungu Pastel</option>
                    <option value="pink">Pink Lembut</option>
                    <option value="blue">Biru Cerah</option>
                    <option value="emerald">Hijau Mint</option>
                    <option value="amber">Kuning Lembut</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold"
              >
                Simpan Target Tabungan
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Setor Tabungan */}
      {topUpTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Tambah Tabungan: {topUpTarget.title}
              </h3>
              <button
                type="button"
                onClick={() => setTopUpTarget(null)}
                className="p-2 rounded-xl text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmTopUp} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nominal Setoran (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  required
                  value={topUpAmountStr}
                  onChange={(e) => setTopUpAmountStr(e.target.value)}
                  placeholder="cth: 250000"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Potong dari Rekening (Opsional)
                </label>
                <select
                  value={topUpWalletId}
                  onChange={(e) => setTopUpWalletId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  <option value="">Catat progres saja (tanpa potong saldo)</option>
                  {workspace.wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatRupiah(w.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold"
              >
                Simpan Setoran
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
