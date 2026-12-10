import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Filter,
  Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { CategoryItem, TransactionItem, TransactionType, WorkspaceData } from '../types/tracker';
import {
  formatDateGroupLabel,
  formatRupiah,
  getMonthYearLabel,
  getTodayYMD,
  shiftMonth,
  toMonthKey,
} from '../utils/format';
import { CategoryIcon } from './CategoryIcon';
import { TxModalInitial } from './TransactionModal';

type TimeFilterTab = 'hari' | 'minggu' | 'bulan' | 'tahun' | 'semua';

interface TransactionsViewProps {
  workspace: WorkspaceData;
  categories: CategoryItem[];
  onOpenNewTx: (initial?: TxModalInitial) => void;
  onOpenAiScan: () => void;
  onEditTx: (tx: TransactionItem) => void;
  onExportCsv: () => void;
}

export function TransactionsView({
  workspace,
  categories,
  onOpenNewTx,
  onOpenAiScan,
  onEditTx,
  onExportCsv,
}: TransactionsViewProps) {
  const now = new Date();
  const [timeTab, setTimeTab] = useState<TimeFilterTab>('bulan');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [heatmapOpen, setHeatmapOpen] = useState(true);
  const [selectedDayYMD, setSelectedDayYMD] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [walletFilter, setWalletFilter] = useState<string>('all');

  const monthKey = toMonthKey(year, month);

  const { dailyExpenseMap, maxDailyExpense, daysInMonth, firstWeekdayOffset } = useMemo(() => {
    const map = new Map<string, number>();
    let maxVal = 0;

    workspace.transactions.forEach((t) => {
      if (t.type === 'expense' && t.date.startsWith(monthKey)) {
        const next = (map.get(t.date) || 0) + t.amount;
        map.set(t.date, next);
        if (next > maxVal) maxVal = next;
      }
    });

    const totalDays = new Date(year, month + 1, 0).getDate();
    const rawDay = new Date(year, month, 1).getDay();
    const offset = rawDay === 0 ? 6 : rawDay - 1;

    return {
      dailyExpenseMap: map,
      maxDailyExpense: maxVal,
      daysInMonth: totalDays,
      firstWeekdayOffset: offset,
    };
  }, [month, monthKey, workspace.transactions, year]);

  const filteredTransactions = useMemo(() => {
    const todayYMD = getTodayYMD();
    const todayDate = new Date();
    const weekAgo = new Date(todayDate);
    weekAgo.setDate(todayDate.getDate() - 6);
    const weekAgoYMD = `${weekAgo.getFullYear()}-${String(weekAgo.getMonth() + 1).padStart(2, '0')}-${String(weekAgo.getDate()).padStart(2, '0')}`;

    const q = searchQuery.trim().toLowerCase();

    return workspace.transactions
      .filter((t) => {
        if (selectedDayYMD) return t.date === selectedDayYMD;
        if (timeTab === 'hari') return t.date === todayYMD;
        if (timeTab === 'minggu') return t.date >= weekAgoYMD && t.date <= todayYMD;
        if (timeTab === 'bulan') return t.date.startsWith(monthKey);
        if (timeTab === 'tahun') return t.date.startsWith(`${year}-`);
        return true;
      })
      .filter((t) => (typeFilter === 'all' ? true : t.type === typeFilter))
      .filter((t) => (categoryFilter === 'all' ? true : t.categoryId === categoryFilter))
      .filter((t) =>
        walletFilter === 'all'
          ? true
          : t.walletId === walletFilter || t.toWalletId === walletFilter,
      )
      .filter((t) => {
        if (!q) return true;
        const itemMatch = (t.items || []).some((it) => it.name.toLowerCase().includes(q));
        return (
          t.title.toLowerCase().includes(q) ||
          (t.notes || '').toLowerCase().includes(q) ||
          itemMatch
        );
      })
      .sort((a, b) =>
        a.date === b.date ? b.time.localeCompare(a.time) : b.date.localeCompare(a.date),
      );
  }, [
    categoryFilter,
    monthKey,
    searchQuery,
    selectedDayYMD,
    timeTab,
    typeFilter,
    walletFilter,
    workspace.transactions,
    year,
  ]);

  const groupedTransactions = useMemo(() => {
    const groups: { date: string; items: TransactionItem[]; net: number }[] = [];
    const byDate = new Map<string, TransactionItem[]>();

    filteredTransactions.forEach((t) => {
      const arr = byDate.get(t.date) || [];
      arr.push(t);
      byDate.set(t.date, arr);
    });

    byDate.forEach((items, date) => {
      const net = items.reduce((s, t) => {
        if (t.type === 'income') return s + t.amount;
        if (t.type === 'expense') return s - t.amount;
        return s;
      }, 0);
      groups.push({ date, items, net });
    });

    return groups;
  }, [filteredTransactions]);

  return (
    <div className="space-y-4 pb-4">
      {/* Tab Filter Waktu & Pemilih Bulan */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          {(
            [
              { id: 'hari', label: 'Hari Ini' },
              { id: 'minggu', label: 'Minggu' },
              { id: 'bulan', label: 'Bulan' },
              { id: 'tahun', label: 'Tahun' },
              { id: 'semua', label: 'Semua' },
            ] as { id: TimeFilterTab; label: string }[]
          ).map((tab) => {
            const active = timeTab === tab.id && !selectedDayYMD;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setTimeTab(tab.id);
                  setSelectedDayYMD(null);
                }}
                className={`flex-1 min-w-[68px] min-h-[38px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-50 dark:bg-slate-800 px-1.5 py-1 border border-slate-200/70 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                const prev = shiftMonth(year, month, -1);
                setYear(prev.year);
                setMonth(prev.month);
                setSelectedDayYMD(null);
              }}
              aria-label="Bulan sebelumnya"
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700"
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
                setSelectedDayYMD(null);
              }}
              aria-label="Bulan berikutnya"
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {selectedDayYMD && (
            <button
              type="button"
              onClick={() => setSelectedDayYMD(null)}
              className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-semibold"
            >
              Filter tanggal: {selectedDayYMD} (Hapus)
            </button>
          )}
        </div>
      </section>

      {/* Spending Heatmap Accordion */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setHeatmapOpen((v) => !v)}
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
        >
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Spending Heatmap · {getMonthYearLabel(year, month)}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Intensitas pengeluaran harian (ketuk tanggal untuk menyaring)
            </p>
          </div>
          {heatmapOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
          )}
        </button>

        {heatmapOpen && (
          <div className="px-4 pb-4 pt-1 space-y-3 border-t border-slate-100 dark:border-slate-800">
            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-400">
              <span>Sen</span>
              <span>Sel</span>
              <span>Rab</span>
              <span>Kam</span>
              <span>Jum</span>
              <span>Sab</span>
              <span>Min</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: firstWeekdayOffset }).map((_, idx) => (
                <div key={`empty-${idx}`} className="h-9" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const ymd = `${monthKey}-${String(day).padStart(2, '0')}`;
                const spent = dailyExpenseMap.get(ymd) || 0;
                const ratio = maxDailyExpense > 0 ? spent / maxDailyExpense : 0;
                const isSelected = selectedDayYMD === ymd;

                let cellStyle =
                  'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400';
                if (spent > 0) {
                  if (ratio >= 0.75) cellStyle = 'bg-rose-500 text-white dark:bg-rose-600';
                  else if (ratio >= 0.45)
                    cellStyle = 'bg-amber-400 text-slate-900 dark:bg-amber-500 dark:text-slate-950';
                  else if (ratio >= 0.2)
                    cellStyle =
                      'bg-amber-200 text-amber-900 dark:bg-amber-900/70 dark:text-amber-200';
                  else
                    cellStyle =
                      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300';
                }

                return (
                  <button
                    key={ymd}
                    type="button"
                    title={spent > 0 ? `${ymd}: ${formatRupiah(spent)}` : `${ymd}: Rp 0`}
                    onClick={() => setSelectedDayYMD(isSelected ? null : ymd)}
                    className={`h-9 rounded-lg text-xs font-semibold tabular-nums transition-all ${cellStyle} ${
                      isSelected
                        ? 'ring-2 ring-blue-600 ring-offset-1 dark:ring-offset-slate-900'
                        : ''
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
              <span>Lebih hemat</span>
              <div className="flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-slate-100 dark:bg-slate-800 inline-block" />
                <span className="w-3 h-3 rounded bg-emerald-100 dark:bg-emerald-950/70 inline-block" />
                <span className="w-3 h-3 rounded bg-amber-200 dark:bg-amber-900/70 inline-block" />
                <span className="w-3 h-3 rounded bg-amber-400 dark:bg-amber-500 inline-block" />
                <span className="w-3 h-3 rounded bg-rose-500 inline-block" />
              </div>
              <span>Pengeluaran tinggi</span>
            </div>
          </div>
        )}
      </section>

      {/* Pencarian, Filter, Scan AI & Unduh Laporan */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari deskripsi atau catatan..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setFilterOpen((v) => !v)}
            aria-label="Filter kategori, tipe, dan rekening"
            className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              typeFilter !== 'all' || categoryFilter !== 'all' || walletFilter !== 'all'
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Filter className="w-4 h-4" />
            <span>Filter</span>
          </button>

          <button
            type="button"
            onClick={onOpenAiScan}
            aria-label="Scan struk dengan kamera AI"
            className="min-h-[40px] px-3 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 inline-flex items-center gap-1.5"
          >
            <Camera className="w-4 h-4" />
            <span>Scan AI</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            aria-label="Ekspor laporan ke CSV / Google Sheets"
            className="min-h-[40px] px-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950 inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Ekspor CSV / Sheets</span>
            <span className="sm:hidden">CSV</span>
          </button>
        </div>

        {filterOpen && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              <option value="all">Semua Tipe Transaksi</option>
              <option value="expense">Hanya Pengeluaran</option>
              <option value="income">Hanya Pemasukan</option>
              <option value="transfer">Hanya Transfer</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              <option value="all">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={walletFilter}
              onChange={(e) => setWalletFilter(e.target.value)}
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              <option value="all">Semua Rekening</option>
              {workspace.wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {/* Daftar Transaksi / Empty State */}
      {groupedTransactions.length === 0 ? (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-6 py-12 text-center shadow-xs space-y-4">
          <div className="mx-auto w-24 h-24 rounded-2xl bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center">
            <svg viewBox="0 0 80 80" className="w-16 h-16" fill="none">
              <path
                d="M20 14C20 11.7909 21.7909 10 24 10H56C58.2091 10 60 11.7909 60 14V68L54 63L48 68L42 63L36 68L30 63L24 68L20 64V14Z"
                className="fill-white dark:fill-slate-800 stroke-blue-500"
                strokeWidth="2.5"
              />
              <line
                x1="28"
                y1="24"
                x2="52"
                y2="24"
                className="stroke-blue-300 dark:stroke-blue-700"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <line
                x1="28"
                y1="34"
                x2="48"
                y2="34"
                className="stroke-slate-300 dark:stroke-slate-600"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <line
                x1="28"
                y1="44"
                x2="42"
                y2="44"
                className="stroke-slate-300 dark:stroke-slate-600"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx="52" cy="52" r="7" className="fill-blue-600" />
              <path d="M52 49V55M49 52H55" stroke="white" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Belum ada transaksi
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
              Mulai catat secara manual atau scan foto struk belanja dan bukti transfer pakai AI.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenNewTx({ type: 'expense' })}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
            >
              + Tambah Manual
            </button>
            <button
              type="button"
              onClick={onOpenAiScan}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:bg-blue-100"
            >
              <Camera className="w-4 h-4" />
              <span>Scan Struk AI</span>
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-3">
          {groupedTransactions.map((group) => (
            <section
              key={group.date}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden"
            >
              <div className="px-4 py-2.5 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {formatDateGroupLabel(group.date)}
                </span>
                <span className="text-xs font-semibold font-num text-slate-600 dark:text-slate-300">
                  {formatRupiah(group.net, true)}
                </span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {group.items.map((tx) => {
                  const cat = categories.find((c) => c.id === tx.categoryId);
                  const wal = workspace.wallets.find((w) => w.id === tx.walletId);
                  const toWal = tx.toWalletId
                    ? workspace.wallets.find((w) => w.id === tx.toWalletId)
                    : null;

                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => onEditTx(tx)}
                      className="w-full px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors space-y-2"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              tx.type === 'transfer'
                                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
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
                              {tx.type === 'transfer'
                                ? `${wal?.name || 'Rekening'} → ${toWal?.name || 'Tujuan'}`
                                : `${cat?.name || 'Kategori'} · ${wal?.name || 'Rekening'}`}
                              {tx.recordedBy ? ` · Oleh ${tx.recordedBy}` : ''}
                              {tx.updatedBy && tx.updatedBy !== tx.recordedBy
                                ? ` (diubah ${tx.updatedBy})`
                                : ''}
                              {tx.notes ? ` · ${tx.notes}` : ''}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-sm font-bold font-num shrink-0 ${
                            tx.type === 'income'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : tx.type === 'transfer'
                                ? 'text-blue-600 dark:text-blue-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                          {formatRupiah(tx.amount)}
                        </span>
                      </div>

                      {tx.items && tx.items.length > 0 && (
                        <div className="ml-13 pl-3 border-l border-slate-200 dark:border-slate-700 space-y-0.5">
                          {tx.items.slice(0, 5).map((item, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400"
                            >
                              <span className="truncate pr-2">
                                {item.name} {item.qty && item.qty > 1 ? `(${item.qty}x)` : ''}
                              </span>
                              <span className="font-num shrink-0">{formatRupiah(item.price)}</span>
                            </div>
                          ))}
                          {tx.items.length > 5 && (
                            <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                              +{tx.items.length - 5} barang lainnya
                            </p>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
