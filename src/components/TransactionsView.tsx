import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Filter,
  HandCoins,
  Search,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CategoryItem,
  DebtRecord,
  TransactionItem,
  TransactionType,
  WorkspaceData,
} from '../types/tracker';
import {
  formatDateGroupLabel,
  formatRupiah,
  getMonthYearLabel,
  getTodayYMD,
  shiftMonth,
  toMonthKey,
} from '../utils/format';
import { CategoryIcon } from './CategoryIcon';
import { KawaiiCatMascot, PawPrintIcon } from './PawAccent';
import { TxModalInitial } from './TransactionModal';

type TimeFilterTab = 'hari' | 'minggu' | 'bulan' | 'tahun' | 'semua';

interface TransactionsViewProps {
  workspace: WorkspaceData;
  categories: CategoryItem[];
  simpleMode?: boolean;
  onOpenNewTx: (initial?: TxModalInitial) => void;
  onOpenAiScan: () => void;
  onEditTx: (tx: TransactionItem) => void;
  onExportCsv: () => void;
  onOpenRepayReceivable?: (debt: DebtRecord) => void;
}

export function TransactionsView({
  workspace,
  categories,
  simpleMode = false,
  onOpenNewTx,
  onOpenAiScan,
  onEditTx,
  onExportCsv,
  onOpenRepayReceivable,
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
      {/* Header Transaksi dengan Maskot Kucing Gemas */}
      <section className="rounded-3xl bg-gradient-to-r from-sky-100/90 via-white/95 to-pink-100/90 dark:from-sky-950/60 dark:via-slate-900 dark:to-pink-950/50 border border-pink-200/70 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <KawaiiCatMascot
            variant="laptop"
            alt="Maskot kucing gemas mencatat transaksi"
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-pink-600 dark:text-pink-300">
              <PawPrintIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{simpleMode ? 'Catatan Harian Ringkas' : 'Buku Kas & Mutasi'}</span>
            </div>
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-tight">
              Catatan Transaksi
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              {filteredTransactions.length} transaksi ditampilkan · {workspace.wallets.length} dompet
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenNewTx({ type: 'expense' })}
          className="w-full sm:w-auto min-h-[42px] px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-md shadow-pink-500/20 shrink-0 whitespace-nowrap"
        >
          <PawPrintIcon className="w-3.5 h-3.5 text-white shrink-0" />
          <span>Catat Baru</span>
        </button>
      </section>

      {/* Tab Filter Waktu & Pemilih Bulan */}
      <section className="rounded-3xl glossy-card p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-2xl bg-sky-50/90 dark:bg-slate-800">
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
                className={`flex-1 min-w-[68px] min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 rounded-2xl bg-sky-50/80 dark:bg-slate-800 px-1.5 py-1 border border-sky-100 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                const prev = shiftMonth(year, month, -1);
                setYear(prev.year);
                setMonth(prev.month);
                setSelectedDayYMD(null);
              }}
              aria-label="Bulan sebelumnya"
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700"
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
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {selectedDayYMD && (
            <button
              type="button"
              onClick={() => setSelectedDayYMD(null)}
              className="px-3 py-1.5 rounded-xl bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300 text-xs font-semibold border border-pink-200 dark:border-pink-800"
            >
              Filter tanggal: {selectedDayYMD} (Hapus)
            </button>
          )}
        </div>
      </section>

      {/* Filter Dompet Lengkap Tanpa Batas */}
      {workspace.wallets.length > 0 && (
        <section className="rounded-3xl glossy-card p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-sky-500" />
              <span>Filter Dompet ({workspace.wallets.length})</span>
            </span>
            {walletFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setWalletFilter('all')}
                className="text-[11px] font-bold text-pink-600 dark:text-pink-400 hover:underline"
              >
                Tampilkan Semua
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setWalletFilter('all')}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold transition-all border ${
                walletFilter === 'all'
                  ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white border-transparent shadow-xs'
                  : 'bg-white/90 dark:bg-slate-800 border-sky-100 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-pink-300'
              }`}
            >
              Semua Dompet
            </button>
            {workspace.wallets.map((w) => {
              const active = walletFilter === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setWalletFilter(active ? 'all' : w.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold transition-all border ${
                    active
                      ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white border-transparent shadow-xs'
                      : 'bg-white/90 dark:bg-slate-800 border-sky-100 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-pink-300'
                  }`}
                >
                  {w.name}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Spending Heatmap Accordion (Mode Pro) */}
      {!simpleMode && (
      <section className="rounded-3xl glossy-card overflow-hidden">
        <button
          type="button"
          onClick={() => setHeatmapOpen((v) => !v)}
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-sky-50/50 dark:hover:bg-slate-800/50 transition-colors"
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
          <div className="px-4 pb-4 pt-1 space-y-3 border-t border-pink-100/70 dark:border-slate-800">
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
                  'bg-sky-50/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400';
                if (spent > 0) {
                  if (ratio >= 0.75) cellStyle = 'bg-pink-500 text-white dark:bg-pink-600';
                  else if (ratio >= 0.45)
                    cellStyle = 'bg-pink-300 text-pink-950 dark:bg-pink-500 dark:text-white';
                  else if (ratio >= 0.2)
                    cellStyle =
                      'bg-sky-200 text-sky-950 dark:bg-sky-800/80 dark:text-sky-100';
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
                    className={`h-9 rounded-xl text-xs font-semibold tabular-nums transition-all ${cellStyle} ${
                      isSelected
                        ? 'ring-2 ring-pink-500 ring-offset-1 dark:ring-offset-slate-900'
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
                <span className="w-3 h-3 rounded bg-sky-50 dark:bg-slate-800 inline-block" />
                <span className="w-3 h-3 rounded bg-emerald-100 dark:bg-emerald-950/70 inline-block" />
                <span className="w-3 h-3 rounded bg-sky-200 dark:bg-sky-800 inline-block" />
                <span className="w-3 h-3 rounded bg-pink-300 dark:bg-pink-500 inline-block" />
                <span className="w-3 h-3 rounded bg-pink-500 inline-block" />
              </div>
              <span>Pengeluaran tinggi</span>
            </div>
          </div>
        )}
      </section>
      )}

      {/* Pencarian, Filter, Scan AI & Unduh Laporan */}
      <section className="rounded-3xl glossy-card p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari deskripsi atau catatan..."
              className="w-full h-10 pl-9 pr-3 rounded-2xl bg-sky-50/50 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-pink-400"
            />
          </div>

          <button
            type="button"
            onClick={() => setFilterOpen((v) => !v)}
            aria-label="Filter kategori, tipe, dan rekening"
            className={`min-h-[40px] px-3 rounded-2xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              typeFilter !== 'all' || categoryFilter !== 'all' || walletFilter !== 'all'
                ? 'border-pink-400 bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300'
                : 'border-sky-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800'
            }`}
          >
            <Filter className="w-4 h-4" />
            <span>Filter</span>
          </button>

          <button
            type="button"
            onClick={onOpenAiScan}
            aria-label="Scan struk dengan kamera AI"
            className="min-h-[40px] px-3 rounded-2xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-xs font-bold text-sky-700 dark:text-sky-300 hover:bg-sky-100 inline-flex items-center gap-1.5"
          >
            <Camera className="w-4 h-4" />
            <span>Scan AI</span>
          </button>

          {!simpleMode && (
            <button
              type="button"
              onClick={onExportCsv}
              aria-label="Ekspor laporan ke CSV / Google Sheets"
              className="min-h-[40px] px-3 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950 inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Ekspor CSV / Sheets</span>
              <span className="sm:hidden">CSV</span>
            </button>
          )}
        </div>

        {filterOpen && (
          <div className="pt-2 border-t border-pink-100/70 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
              className="h-10 px-3 rounded-xl bg-sky-50/50 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-xs font-semibold"
            >
              <option value="all">Semua Tipe Transaksi</option>
              <option value="expense">Hanya Pengeluaran</option>
              <option value="income">Hanya Pemasukan</option>
              <option value="transfer">Hanya Transfer</option>
              <option value="receivable">Hanya Piutang (Dipinjamkan)</option>
              <option value="receivable_payment">Hanya Pelunasan Piutang</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 px-3 rounded-xl bg-sky-50/50 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-xs font-semibold"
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
              className="h-10 px-3 rounded-xl bg-sky-50/50 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-xs font-semibold"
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
        <section className="rounded-3xl glossy-card px-6 py-10 text-center space-y-4">
          <div className="flex justify-center">
            <KawaiiCatMascot
              variant="coin"
              alt="Maskot kucing gemas memegang koin"
              className="w-24 h-24 rounded-3xl"
            />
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
              className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs sm:text-sm font-bold shadow-md shadow-pink-500/20 inline-flex items-center gap-1.5 transition-all"
            >
              <PawPrintIcon className="w-4 h-4 text-white" />
              <span>+ Tambah Manual</span>
            </button>
            <button
              type="button"
              onClick={onOpenAiScan}
              className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:bg-sky-100"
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
              className="rounded-3xl glossy-card overflow-hidden"
            >
              <div className="px-4 py-2.5 bg-gradient-to-r from-sky-50/90 to-pink-50/90 dark:from-slate-800/80 dark:to-slate-800/60 border-b border-pink-100/70 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {formatDateGroupLabel(group.date)}
                </span>
                <span className="text-xs font-semibold font-num text-slate-600 dark:text-slate-300">
                  {formatRupiah(group.net, true)}
                </span>
              </div>

              <div className="divide-y divide-pink-100/60 dark:divide-slate-800">
                {group.items.map((tx) => {
                  const cat = categories.find((c) => c.id === tx.categoryId);
                  const wal = workspace.wallets.find((w) => w.id === tx.walletId);
                  const toWal = tx.toWalletId
                    ? workspace.wallets.find((w) => w.id === tx.toWalletId)
                    : null;
                  const linkedDebt =
                    tx.type === 'receivable' && tx.debtId
                      ? workspace.debts.find((d) => d.id === tx.debtId && d.kind === 'receivable')
                      : null;
                  const isPaidReceivable = Boolean(linkedDebt && linkedDebt.remainingAmount <= 0);
                  const canRepayInline = Boolean(
                    linkedDebt && linkedDebt.remainingAmount > 0 && onOpenRepayReceivable,
                  );

                  return (
                    <div
                      key={tx.id}
                      className="px-4 py-3 hover:bg-sky-50/40 dark:hover:bg-slate-800/50 transition-colors space-y-2"
                    >
                      <button
                        type="button"
                        onClick={() => onEditTx(tx)}
                        className="w-full text-left space-y-2"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <span
                              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                                tx.type === 'transfer'
                                  ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400'
                                  : tx.type === 'receivable'
                                    ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400'
                                    : tx.type === 'receivable_payment'
                                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                                      : `${cat?.bgClass || 'bg-pink-50 dark:bg-slate-800'} ${cat?.colorClass || 'text-pink-600'}`
                              }`}
                            >
                              {tx.type === 'receivable' ? (
                                <HandCoins className="w-4 h-4" />
                              ) : tx.type === 'receivable_payment' ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : (
                                <CategoryIcon
                                  icon={tx.type === 'transfer' ? 'repeat' : cat?.icon || 'wallet'}
                                  emoji={tx.type === 'transfer' ? undefined : cat?.emoji}
                                  className="w-4 h-4"
                                />
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                  {tx.title}
                                </p>
                                {tx.type === 'receivable' && linkedDebt && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                                      isPaidReceivable
                                        ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300'
                                    }`}
                                  >
                                    {isPaidReceivable ? 'Lunas' : 'Aktif'}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {tx.type === 'transfer'
                                  ? `${wal?.name || 'Rekening'} → ${toWal?.name || 'Tujuan'}`
                                  : tx.type === 'receivable'
                                    ? `Piutang${tx.counterparty ? ` · ${tx.counterparty}` : ''} · ${wal?.name || 'Rekening'}`
                                    : tx.type === 'receivable_payment'
                                      ? `Bayar Piutang${tx.counterparty ? ` · ${tx.counterparty}` : ''} · ${wal?.name || 'Rekening'}`
                                      : `${cat?.name || 'Kategori'} · ${wal?.name || 'Rekening'}`}
                                {tx.recordedBy ? ` · Oleh ${tx.recordedBy}` : ''}
                                {tx.updatedBy && tx.updatedBy !== tx.recordedBy
                                  ? ` (diubah ${tx.updatedBy})`
                                  : ''}
                                {tx.notes ? ` · ${tx.notes}` : ''}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span
                              className={`text-sm font-bold font-num whitespace-nowrap ${
                                tx.type === 'income' || tx.type === 'receivable_payment'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : tx.type === 'transfer'
                                    ? 'text-sky-600 dark:text-sky-400'
                                    : tx.type === 'receivable'
                                      ? 'text-indigo-600 dark:text-indigo-400'
                                      : 'text-pink-600 dark:text-pink-400'
                              }`}
                            >
                              {tx.type === 'income' || tx.type === 'receivable_payment'
                                ? '+'
                                : tx.type === 'expense' || tx.type === 'receivable'
                                  ? '-'
                                  : ''}
                              {formatRupiah(tx.amount)}
                            </span>
                            {tx.type === 'receivable' && (
                              <p className="text-[10px] font-semibold text-indigo-500 dark:text-indigo-300">
                                Piutang
                              </p>
                            )}
                            {tx.type === 'receivable_payment' && (
                              <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                Pelunasan
                              </p>
                            )}
                          </div>
                        </div>

                        {tx.items && tx.items.length > 0 && (
                          <div className="ml-13 pl-3 border-l border-pink-200 dark:border-slate-700 space-y-0.5">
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
                              <p className="text-[11px] text-pink-600 dark:text-pink-400 font-medium">
                                +{tx.items.length - 5} barang lainnya
                              </p>
                            )}
                          </div>
                        )}
                      </button>

                      {canRepayInline && linkedDebt && onOpenRepayReceivable && (
                        <div className="pl-13 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-num">
                            Sisa tagihan: <strong className="text-indigo-600 dark:text-indigo-300">{formatRupiah(linkedDebt.remainingAmount)}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenRepayReceivable(linkedDebt)}
                            className="min-h-[32px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1 hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Tandai Lunas / Terima Bayaran</span>
                          </button>
                        </div>
                      )}
                    </div>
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
