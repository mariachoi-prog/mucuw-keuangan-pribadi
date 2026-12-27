import { ArcElement, Chart as ChartJS, Legend, Tooltip } from 'chart.js';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Edit3,
  Layers,
  Minus,
  PieChart,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Doughnut } from 'react-chartjs-2';
import {
  BUCKET_GROUP_META,
  BUCKET_TEMPLATES,
  BucketTemplatePreset,
  RECOMMENDED_BUCKET_KEYS,
} from '../data/defaults';
import {
  BucketAccent,
  BucketGroup,
  CategoryItem,
  FinanceBucket,
  WalletAccount,
} from '../types/tracker';
import { formatRupiah, isPrivacyModeActive, toMonthKey } from '../utils/format';
import { parseRupiahNumber } from '../utils/statementParser';
import { KawaiiCatMascot, PawPrintIcon } from './PawAccent';

ChartJS.register(ArcElement, Tooltip, Legend);

const ACCENT_STYLES: Record<
  BucketAccent,
  { bar: string; iconBg: string; border: string; ring: string }
> = {
  sky: {
    bar: 'from-sky-400 to-blue-500',
    iconBg: 'bg-sky-100 dark:bg-sky-950/70 text-sky-600 dark:text-sky-300',
    border: 'border-sky-200/80 dark:border-sky-900/70',
    ring: 'ring-sky-400',
  },
  pink: {
    bar: 'from-pink-400 to-rose-500',
    iconBg: 'bg-pink-100 dark:bg-pink-950/70 text-pink-600 dark:text-pink-300',
    border: 'border-pink-200/80 dark:border-pink-900/70',
    ring: 'ring-pink-400',
  },
  purple: {
    bar: 'from-purple-400 to-fuchsia-500',
    iconBg: 'bg-purple-100 dark:bg-purple-950/70 text-purple-600 dark:text-purple-300',
    border: 'border-purple-200/80 dark:border-purple-900/70',
    ring: 'ring-purple-400',
  },
  emerald: {
    bar: 'from-emerald-400 to-teal-500',
    iconBg: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-300',
    border: 'border-emerald-200/80 dark:border-emerald-900/70',
    ring: 'ring-emerald-400',
  },
  amber: {
    bar: 'from-amber-400 to-orange-500',
    iconBg: 'bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-300',
    border: 'border-amber-200/80 dark:border-amber-900/70',
    ring: 'ring-amber-400',
  },
  indigo: {
    bar: 'from-indigo-400 to-sky-500',
    iconBg: 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-300',
    border: 'border-indigo-200/80 dark:border-indigo-900/70',
    ring: 'ring-indigo-400',
  },
};

const QUICK_EMOJIS = [
  '🛒',
  '💡',
  '🩺',
  '🛡️',
  '📈',
  '🌿',
  '📚',
  '🎉',
  '✈️',
  '🧴',
  '🤲',
  '🛠️',
  '🏪',
  '✨',
  '🏠',
  '🐱',
  '💍',
  '🚗',
];

const GROUP_ORDER: BucketGroup[] = ['rutin', 'masa_depan', 'gaya_hidup', 'khusus'];

interface BucketsSectionProps {
  buckets: FinanceBucket[];
  wallets: WalletAccount[];
  categories: CategoryItem[];
  totalWalletBalance: number;
  monthlyIncome: number;
  simpleMode: boolean;
  onAddBucket: (input: Omit<FinanceBucket, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onAddBucketsFromTemplates: (presets: BucketTemplatePreset[]) => number;
  onUpdateBucket: (bucketId: string, patch: Partial<Omit<FinanceBucket, 'id' | 'createdAt'>>) => void;
  onDeleteBucket: (bucketId: string) => void;
  onDepositToBucket: (
    bucketId: string,
    amount: number,
    options?: { recordAsIncome?: boolean; walletId?: string; note?: string },
  ) => void;
  onWithdrawFromBucket: (
    bucketId: string,
    amount: number,
    options?: { recordAsExpense?: boolean; walletId?: string; categoryId?: string; note?: string },
  ) => void;
  onAllocateIncomeToBuckets: (
    totalAmount: number,
    options?: { recordAsIncome?: boolean; walletId?: string; title?: string },
  ) => number;
  onNotify?: (message: string) => void;
}

export function BucketsSection({
  buckets,
  wallets,
  categories,
  totalWalletBalance,
  monthlyIncome,
  simpleMode,
  onAddBucket,
  onAddBucketsFromTemplates,
  onUpdateBucket,
  onDeleteBucket,
  onDepositToBucket,
  onWithdrawFromBucket,
  onAllocateIncomeToBuckets,
  onNotify,
}: BucketsSectionProps) {
  const [groupFilter, setGroupFilter] = useState<'all' | BucketGroup>('all');

  // Modals
  const [templateOpen, setTemplateOpen] = useState(false);
  const [selectedPresetKeys, setSelectedPresetKeys] = useState<string[]>(RECOMMENDED_BUCKET_KEYS);

  const [formOpen, setFormOpen] = useState(false);
  const [editingBucket, setEditingBucket] = useState<FinanceBucket | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmoji, setFormEmoji] = useState('🛡️');
  const [formGroup, setFormGroup] = useState<BucketGroup>('masa_depan');
  const [formBalanceStr, setFormBalanceStr] = useState('');
  const [formTargetStr, setFormTargetStr] = useState('');
  const [formPctStr, setFormPctStr] = useState('');
  const [formAccent, setFormAccent] = useState<BucketAccent>('sky');
  const [formNotes, setFormNotes] = useState('');

  // Deposit / Withdraw Modal
  const [moveTarget, setMoveTarget] = useState<{ bucket: FinanceBucket; mode: 'deposit' | 'withdraw' } | null>(null);
  const [moveAmountStr, setMoveAmountStr] = useState('');
  const [moveRecordTx, setMoveRecordTx] = useState(false);
  const [moveWalletId, setMoveWalletId] = useState(wallets[0]?.id || '');
  const [moveCategoryId, setMoveCategoryId] = useState('cat_shopping');
  const [moveNote, setMoveNote] = useState('');

  // Auto-allocate income modal
  const [allocOpen, setAllocOpen] = useState(false);
  const [allocAmountStr, setAllocAmountStr] = useState('');
  const [allocRecordIncome, setAllocRecordIncome] = useState(false);
  const [allocWalletId, setAllocWalletId] = useState(wallets[0]?.id || '');
  const [allocTitle, setAllocTitle] = useState('Gaji Bulanan');

  const now = new Date();
  const monthLabel = toMonthKey(now.getFullYear(), now.getMonth());

  const totals = useMemo(() => {
    const totalBucketBalance = buckets.reduce((s, b) => s + b.balance, 0);
    const totalPct = Math.round(buckets.reduce((s, b) => s + (b.allocationPct || 0), 0) * 10) / 10;
    const unallocated = totalWalletBalance - totalBucketBalance;
    const withPctCount = buckets.filter((b) => (b.allocationPct || 0) > 0).length;
    return { totalBucketBalance, totalPct, unallocated, withPctCount };
  }, [buckets, totalWalletBalance]);

  const groupTotals = useMemo(() => {
    return GROUP_ORDER.map((g) => {
      const list = buckets.filter((b) => b.group === g);
      return {
        group: g,
        count: list.length,
        balance: list.reduce((s, b) => s + b.balance, 0),
        pct: Math.round(list.reduce((s, b) => s + (b.allocationPct || 0), 0) * 10) / 10,
      };
    });
  }, [buckets]);

  const visibleBuckets = useMemo(() => {
    if (groupFilter === 'all') return buckets;
    return buckets.filter((b) => b.group === groupFilter);
  }, [buckets, groupFilter]);

  const groupedVisible = useMemo(() => {
    const map: Array<{ group: BucketGroup; items: FinanceBucket[] }> = [];
    GROUP_ORDER.forEach((g) => {
      const items = visibleBuckets.filter((b) => b.group === g);
      if (items.length > 0) map.push({ group: g, items });
    });
    return map;
  }, [visibleBuckets]);

  const allocationPreview = useMemo(() => {
    const rawAmount = parseRupiahNumber(allocAmountStr).amount;
    const active = buckets.filter((b) => (b.allocationPct || 0) > 0);
    const sumPct = active.reduce((s, b) => s + (b.allocationPct || 0), 0);
    const scale = sumPct > 100 ? 100 / sumPct : 1;
    const rows = active.map((b) => ({
      bucket: b,
      effectivePct: Math.round((b.allocationPct || 0) * scale * 10) / 10,
      amount: Math.round((rawAmount * ((b.allocationPct || 0) * scale)) / 100),
    }));
    const totalDistributed = rows.reduce((s, r) => s + r.amount, 0);
    return {
      rawAmount,
      sumPct: Math.round(sumPct * 10) / 10,
      rows,
      totalDistributed,
      remainder: Math.max(0, rawAmount - totalDistributed),
      scaledDown: sumPct > 100,
    };
  }, [allocAmountStr, buckets]);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories],
  );

  const openCreateForm = () => {
    setEditingBucket(null);
    setFormName('');
    setFormEmoji('✨');
    setFormGroup('masa_depan');
    setFormBalanceStr('');
    setFormTargetStr('');
    setFormPctStr('');
    setFormAccent('sky');
    setFormNotes('');
    setFormOpen(true);
  };

  const openEditForm = (b: FinanceBucket) => {
    setEditingBucket(b);
    setFormName(b.name);
    setFormEmoji(b.emoji);
    setFormGroup(b.group);
    setFormBalanceStr(b.balance ? String(b.balance) : '');
    setFormTargetStr(b.targetAmount ? String(b.targetAmount) : '');
    setFormPctStr(b.allocationPct ? String(b.allocationPct) : '');
    setFormAccent(b.accent);
    setFormNotes(b.notes || '');
    setFormOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim();
    if (!cleanName) return;
    const balance = parseRupiahNumber(formBalanceStr).amount;
    const targetAmount = parseRupiahNumber(formTargetStr).amount || undefined;
    const parsedPct = Number(formPctStr.replace(',', '.'));
    const allocationPct = Number.isFinite(parsedPct) && parsedPct > 0 ? Math.min(100, parsedPct) : undefined;

    if (editingBucket) {
      onUpdateBucket(editingBucket.id, {
        name: cleanName,
        emoji: formEmoji,
        group: formGroup,
        balance,
        targetAmount,
        allocationPct,
        accent: formAccent,
        notes: formNotes.trim() || undefined,
      });
      onNotify?.(`✅ Kantong "${cleanName}" diperbarui.`);
    } else {
      onAddBucket({
        name: cleanName,
        emoji: formEmoji,
        group: formGroup,
        balance,
        targetAmount,
        allocationPct,
        accent: formAccent,
        notes: formNotes.trim() || undefined,
      });
      onNotify?.(`✅ Kantong "${cleanName}" ditambahkan.`);
    }
    setFormOpen(false);
  };

  const handleApplyTemplates = (keys: string[]) => {
    const picked = BUCKET_TEMPLATES.filter((t) => keys.includes(t.key));
    const added = onAddBucketsFromTemplates(picked);
    setTemplateOpen(false);
    if (added > 0) {
      onNotify?.(`✅ ${added} kantong pos keuangan berhasil ditambahkan ke Firestore!`);
    } else {
      onNotify?.('ℹ️ Semua kantong yang dipilih sudah ada.');
    }
  };

  const handleOpenMove = (bucket: FinanceBucket, mode: 'deposit' | 'withdraw') => {
    setMoveTarget({ bucket, mode });
    setMoveAmountStr('');
    setMoveRecordTx(false);
    setMoveWalletId(wallets[0]?.id || '');
    setMoveCategoryId(expenseCategories[0]?.id || 'cat_shopping');
    setMoveNote('');
  };

  const handleSubmitMove = (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTarget) return;
    const amount = parseRupiahNumber(moveAmountStr).amount;
    if (amount <= 0) return;
    if (moveTarget.mode === 'deposit') {
      onDepositToBucket(moveTarget.bucket.id, amount, {
        recordAsIncome: moveRecordTx,
        walletId: moveRecordTx ? moveWalletId || wallets[0]?.id : undefined,
        note: moveNote,
      });
      onNotify?.(`✅ +${formatRupiah(amount)} masuk ke kantong "${moveTarget.bucket.name}".`);
    } else {
      onWithdrawFromBucket(moveTarget.bucket.id, amount, {
        recordAsExpense: moveRecordTx,
        walletId: moveRecordTx ? moveWalletId || wallets[0]?.id : undefined,
        categoryId: moveCategoryId,
        note: moveNote,
      });
      onNotify?.(`✅ ${formatRupiah(Math.min(amount, moveTarget.bucket.balance))} ditarik dari "${moveTarget.bucket.name}".`);
    }
    setMoveTarget(null);
  };

  const handleSubmitAllocate = (e: React.FormEvent) => {
    e.preventDefault();
    if (allocationPreview.rawAmount <= 0 || allocationPreview.rows.length === 0) return;
    const count = onAllocateIncomeToBuckets(allocationPreview.rawAmount, {
      recordAsIncome: allocRecordIncome,
      walletId: allocRecordIncome ? allocWalletId || wallets[0]?.id : undefined,
      title: allocTitle,
    });
    setAllocOpen(false);
    setAllocAmountStr('');
    onNotify?.(
      `✅ ${formatRupiah(allocationPreview.totalDistributed)} berhasil dibagi otomatis ke ${count} kantong!`,
    );
  };

  const chartData = useMemo(() => {
    const nonZeroGroups = groupTotals.filter((g) => g.balance > 0);
    if (nonZeroGroups.length > 0) {
      return {
        labels: nonZeroGroups.map((g) => BUCKET_GROUP_META[g.group].shortLabel),
        datasets: [
          {
            data: nonZeroGroups.map((g) => g.balance),
            backgroundColor: nonZeroGroups.map((g) => BUCKET_GROUP_META[g.group].colorHex),
            borderWidth: 2,
            borderColor: '#FFFFFF',
          },
        ],
      };
    }
    const pctGroups = groupTotals.filter((g) => g.pct > 0);
    return {
      labels: pctGroups.map((g) => `${BUCKET_GROUP_META[g.group].shortLabel} (%)`),
      datasets: [
        {
          data: pctGroups.map((g) => g.pct),
          backgroundColor: pctGroups.map((g) => BUCKET_GROUP_META[g.group].colorHex),
          borderWidth: 2,
          borderColor: '#FFFFFF',
        },
      ],
    };
  }, [groupTotals]);

  const hasChartData = chartData.labels.length > 0;

  return (
    <div className="space-y-4">
      {/* Hero Reconciliation Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#BAE6FD]/85 via-white to-[#FBCFE8]/85 dark:from-sky-950/70 dark:via-slate-900 dark:to-pink-950/60 border border-white/80 dark:border-pink-900/40 p-5 shadow-sm space-y-4">
        <PawPrintIcon className="w-20 h-20 text-pink-300/35 dark:text-pink-900/30 absolute -right-4 -bottom-4 pointer-events-none" />
        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <KawaiiCatMascot
              variant="coin"
              alt="Maskot kucing kantong keuangan"
              className="w-14 h-14 rounded-2xl shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  Kantong &amp; Pos Keuangan
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/80 dark:bg-slate-800 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800">
                  Sinkron Cloud
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Alokasi virtual dari saldo dompetmu — tidak dihitung ganda di Kekayaan Bersih.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSelectedPresetKeys(RECOMMENDED_BUCKET_KEYS);
                setTemplateOpen(true);
              }}
              className="min-h-[42px] px-3.5 rounded-2xl bg-white/90 dark:bg-slate-800 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-sky-50 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-pink-500" />
              <span>Pakai Template</span>
            </button>
            <button
              type="button"
              onClick={openCreateForm}
              className="min-h-[42px] px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold shadow-md shadow-pink-500/20 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Kantong Baru</span>
            </button>
          </div>
        </div>

        {/* Reconciliation Strip (Zero Double-Counting) */}
        <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-white dark:border-slate-800 p-3">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Total di {buckets.length} Kantong
            </p>
            <p className="text-base sm:text-lg font-extrabold font-num text-pink-600 dark:text-pink-400 truncate mt-0.5">
              {formatRupiah(totals.totalBucketBalance)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-white dark:border-slate-800 p-3">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {totals.unallocated >= 0 ? 'Belum Dialokasikan' : 'Melebihi Saldo Dompet'}
            </p>
            <p
              className={`text-base sm:text-lg font-extrabold font-num truncate mt-0.5 ${
                totals.unallocated >= 0
                  ? 'text-sky-700 dark:text-sky-300'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {formatRupiah(Math.abs(totals.unallocated))}
            </p>
            <p className="text-[10px] text-slate-400 truncate">
              Saldo dompet: <span className="privacy-blur">{formatRupiah(totalWalletBalance)}</span>
            </p>
          </div>
          <div className="rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-white dark:border-slate-800 p-3 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Alokasi Gaji
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold font-num ${
                  totals.totalPct === 100
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : totals.totalPct > 100
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                }`}
              >
                {totals.totalPct}%
              </span>
            </div>
            <button
              type="button"
              disabled={totals.withPctCount === 0}
              onClick={() => {
                setAllocAmountStr(
                  monthlyIncome > 0
                    ? String(monthlyIncome)
                    : totals.unallocated > 0
                      ? String(totals.unallocated)
                      : '',
                );
                setAllocWalletId(wallets[0]?.id || '');
                setAllocRecordIncome(false);
                setAllocOpen(true);
              }}
              className="min-h-[36px] px-3 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 disabled:opacity-45 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <PieChart className="w-3.5 h-3.5" />
              <span>Bagi Otomatis dari Pemasukan</span>
            </button>
          </div>
        </div>
      </section>

      {/* Empty State */}
      {buckets.length === 0 ? (
        <section className="rounded-3xl glossy-card p-8 text-center space-y-4">
          <KawaiiCatMascot
            variant="coach"
            alt="Kucing belum ada kantong keuangan"
            className="w-20 h-20 rounded-3xl mx-auto"
          />
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
              Belum Ada Kantong Pos Keuangan
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Pisahkan uangmu jadi lebih rapi untuk Bulanan, Dana Darurat, Tabungan, Liburan, hingga Self-Reward. Klik <strong>Pakai Template</strong> untuk mulai dalam 1 detik!
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSelectedPresetKeys(RECOMMENDED_BUCKET_KEYS);
                setTemplateOpen(true);
              }}
              className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold shadow-md shadow-pink-500/20 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Pakai Template (40/15/15/10/10/10)</span>
            </button>
            <button
              type="button"
              onClick={openCreateForm}
              className="min-h-[44px] px-4 rounded-2xl bg-sky-50 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sky-700 dark:text-sky-300 text-xs font-bold cursor-pointer"
            >
              + Buat Sendiri
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Pro Mode Distribution Chart + Group Breakdown */}
          {!simpleMode && hasChartData && (
            <section className="rounded-3xl glossy-card p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              <div className="md:col-span-5 max-w-[210px] mx-auto w-full">
                <Doughnut
                  data={chartData}
                  options={{
                    cutout: '64%',
                    plugins: {
                      legend: { display: false },
                      tooltip: {
                        callbacks: {
                          label: (ctx) => {
                            const val = Number(ctx.raw) || 0;
                            const isPct = String(ctx.label || '').includes('(%)');
                            return isPct
                              ? ` ${ctx.label}: ${val}%`
                              : ` ${ctx.label}: ${
                                  isPrivacyModeActive() ? 'Rp ••••••' : formatRupiah(val)
                                }`;
                          },
                        },
                      },
                    },
                  }}
                />
              </div>
              <div className="md:col-span-7 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <PieChart className="w-4 h-4 text-pink-500" />
                    <span>Distribusi Kelompok Kantong</span>
                  </h3>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {totals.totalBucketBalance > 0 ? 'Berdasarkan Saldo' : 'Berdasarkan % Alokasi'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {groupTotals.map((g) => {
                    const meta = BUCKET_GROUP_META[g.group];
                    const share =
                      totals.totalBucketBalance > 0
                        ? Math.round((g.balance / totals.totalBucketBalance) * 100)
                        : totals.totalPct > 0
                          ? Math.round((g.pct / totals.totalPct) * 100)
                          : 0;
                    return (
                      <div
                        key={g.group}
                        className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {meta.emoji} {meta.shortLabel}
                          </span>
                          <span className="text-[10px] font-extrabold font-num text-slate-500 dark:text-slate-400">
                            {g.pct > 0 ? `${g.pct}% gaji` : `${g.count} pos`}
                          </span>
                        </div>
                        <p className="text-sm font-extrabold font-num text-slate-900 dark:text-white truncate">
                          {formatRupiah(g.balance)}
                        </p>
                        <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${Math.min(100, share)}%`, backgroundColor: meta.colorHex }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* Group Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                ['all', `Semua (${buckets.length})`],
                ...GROUP_ORDER.map((g) => [
                  g,
                  `${BUCKET_GROUP_META[g].emoji} ${BUCKET_GROUP_META[g].shortLabel} (${
                    buckets.filter((b) => b.group === g).length
                  })`,
                ]),
              ] as Array<['all' | BucketGroup, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setGroupFilter(key)}
                className={`min-h-[38px] px-3.5 rounded-2xl text-xs font-bold shrink-0 transition cursor-pointer ${
                  groupFilter === key
                    ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-xs'
                    : 'glossy-card text-slate-600 dark:text-slate-300 hover:text-pink-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Grouped Bucket Cards */}
          <div className="space-y-4">
            {groupedVisible.map(({ group, items }) => {
              const meta = BUCKET_GROUP_META[group];
              return (
                <div key={group} className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {meta.emoji} {meta.label}
                    </h3>
                    <span className="text-[11px] font-bold font-num text-slate-500 dark:text-slate-400">
                      {formatRupiah(items.reduce((s, b) => s + b.balance, 0))}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {items.map((b) => {
                      const style = ACCENT_STYLES[b.accent] || ACCENT_STYLES.sky;
                      const pctTarget =
                        b.targetAmount && b.targetAmount > 0
                          ? Math.min(100, Math.round((b.balance / b.targetAmount) * 100))
                          : null;

                      return (
                        <article
                          key={b.id}
                          className={`rounded-3xl bg-white/95 dark:bg-slate-900/90 border ${style.border} p-4 shadow-xs space-y-3 flex flex-col justify-between`}
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className={`w-11 h-11 rounded-2xl text-xl flex items-center justify-center shrink-0 ${style.iconBg}`}
                                >
                                  {b.emoji}
                                </span>
                                <div className="min-w-0">
                                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                                    {b.name}
                                  </h4>
                                  <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeClass}`}
                                    >
                                      {meta.shortLabel}
                                    </span>
                                    {b.allocationPct && b.allocationPct > 0 && (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-50 dark:bg-pink-950/50 text-pink-600 dark:text-pink-300 font-num">
                                        Alokasi {b.allocationPct}%
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => openEditForm(b)}
                                aria-label={`Edit ${b.name}`}
                                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-sky-50 dark:hover:bg-slate-800 hover:text-sky-600 cursor-pointer shrink-0"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-lg font-extrabold font-num text-slate-900 dark:text-white truncate">
                                  {formatRupiah(b.balance)}
                                </span>
                                {b.targetAmount && b.targetAmount > 0 && (
                                  <span className="text-[11px] font-semibold font-num text-slate-500 dark:text-slate-400 shrink-0">
                                    / {formatRupiah(b.targetAmount)} ({pctTarget}%)
                                  </span>
                                )}
                              </div>

                              {pctTarget !== null ? (
                                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full bg-gradient-to-r ${style.bar} transition-all duration-300`}
                                    style={{ width: `${pctTarget}%` }}
                                  />
                                </div>
                              ) : (
                                b.notes && (
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                                    {b.notes}
                                  </p>
                                )
                              )}
                            </div>
                          </div>

                          {/* Quick Action Buttons */}
                          <div className="grid grid-cols-3 gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => handleOpenMove(b, 'deposit')}
                              className="min-h-[40px] rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                              <span>+ Isi</span>
                            </button>
                            <button
                              type="button"
                              disabled={b.balance <= 0}
                              onClick={() => handleOpenMove(b, 'withdraw')}
                              className="min-h-[40px] rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/50 disabled:opacity-45 text-rose-700 dark:text-rose-300 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <Minus className="w-3.5 h-3.5" />
                              <span>Tarik</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditForm(b)}
                              className="min-h-[40px] rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-sky-700 dark:text-sky-300 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* ================================================================ */}
      {/* MODAL: Template Picker                                           */}
      {/* ================================================================ */}
      {templateOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-sky-100 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-sky-100 dark:border-slate-800 bg-gradient-to-r from-sky-50 via-white to-pink-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
              <div>
                <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <Sparkles className="w-4.5 h-4.5 text-pink-500" />
                  <span>Pilih Template Pos Keuangan</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pilih satu paket rekomendasi atau centang kantong yang kamu butuhkan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTemplateOpen(false)}
                aria-label="Tutup"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* 1-Tap Recommended Bundle */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 to-pink-50 dark:from-sky-950/40 dark:to-pink-950/40 border border-sky-200/80 dark:border-pink-900/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Paket Rekomendasi 100% Gaji
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Bulanan 40% • Darurat 15% • Tabungan 15% • Pensiun 10% • Have Fun 10% • Sosial 10%
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyTemplates(RECOMMENDED_BUCKET_KEYS)}
                  className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  Pakai Paket Ini
                </button>
              </div>

              {/* All 4 Groups */}
              {GROUP_ORDER.map((g) => {
                const meta = BUCKET_GROUP_META[g];
                const presets = BUCKET_TEMPLATES.filter((t) => t.group === g);
                return (
                  <div key={g} className="space-y-2">
                    <h4 className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                      {meta.emoji} {meta.label}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {presets.map((p) => {
                        const alreadyExists = buckets.some(
                          (b) => b.name.trim().toLowerCase() === p.name.trim().toLowerCase(),
                        );
                        const checked = selectedPresetKeys.includes(p.key);
                        return (
                          <button
                            key={p.key}
                            type="button"
                            disabled={alreadyExists}
                            onClick={() =>
                              setSelectedPresetKeys((prev) =>
                                prev.includes(p.key)
                                  ? prev.filter((k) => k !== p.key)
                                  : [...prev, p.key],
                              )
                            }
                            className={`text-left p-3 rounded-2xl border flex items-start gap-2.5 transition cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                              checked && !alreadyExists
                                ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-400 dark:border-sky-700'
                                : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <span className="text-lg shrink-0 mt-0.5">{p.emoji}</span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {p.name}
                                </span>
                                {alreadyExists ? (
                                  <span className="text-[10px] font-bold text-emerald-600">
                                    Sudah ada
                                  </span>
                                ) : checked ? (
                                  <Check className="w-4 h-4 text-sky-600 shrink-0" />
                                ) : null}
                              </div>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                {p.description}
                              </p>
                              {p.defaultPct > 0 && (
                                <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-pink-100 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300 text-[9px] font-bold">
                                  Preset {p.defaultPct}%
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="shrink-0 p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-white dark:bg-slate-900">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {selectedPresetKeys.length} kantong dipilih
              </span>
              <button
                type="button"
                disabled={selectedPresetKeys.length === 0}
                onClick={() => handleApplyTemplates(selectedPresetKeys)}
                className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                Tambahkan Kantong Terpilih
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODAL: Create / Edit Bucket                                      */}
      {/* ================================================================ */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleSaveForm}
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-sky-100 dark:border-slate-800 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-2">
                <Layers className="w-4.5 h-4.5 text-pink-500" />
                <span>{editingBucket ? 'Edit Kantong Keuangan' : 'Buat Kantong Baru'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Ikon / Emoji
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setFormEmoji(em)}
                    className={`w-9 h-9 rounded-xl text-base flex items-center justify-center border cursor-pointer ${
                      formEmoji === em
                        ? 'bg-sky-100 dark:bg-sky-900/60 border-sky-400 scale-105'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Nama Kantong
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="cth: Dana Darurat"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Kelompok
                </label>
                <select
                  value={formGroup}
                  onChange={(e) => setFormGroup(e.target.value as BucketGroup)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  {GROUP_ORDER.map((g) => (
                    <option key={g} value={g}>
                      {BUCKET_GROUP_META[g].emoji} {BUCKET_GROUP_META[g].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Saldo Saat Ini
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formBalanceStr}
                  onChange={(e) => setFormBalanceStr(e.target.value)}
                  placeholder="0"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Target (Opsional)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formTargetStr}
                  onChange={(e) => setFormTargetStr(e.target.value)}
                  placeholder="cth: 10000000"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Alokasi Gaji (%)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={formPctStr}
                  onChange={(e) => setFormPctStr(e.target.value)}
                  placeholder="cth: 15"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                Warna Aksen
              </label>
              <div className="flex flex-wrap gap-2">
                {(['sky', 'pink', 'emerald', 'purple', 'amber', 'indigo'] as BucketAccent[]).map(
                  (acc) => (
                    <button
                      key={acc}
                      type="button"
                      onClick={() => setFormAccent(acc)}
                      aria-label={`Warna ${acc}`}
                      className={`w-8 h-8 rounded-full bg-gradient-to-br ${ACCENT_STYLES[acc].bar} cursor-pointer ${
                        formAccent === acc ? 'ring-2 ring-offset-2 ring-slate-700 dark:ring-white' : ''
                      }`}
                    />
                  ),
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Misal: Disimpan di SeaBank / Reksa dana pasar uang"
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              {editingBucket && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteBucket(editingBucket.id);
                    onNotify?.(`🗑️ Kantong "${editingBucket.name}" dihapus.`);
                    setFormOpen(false);
                  }}
                  className="min-h-[46px] px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Hapus</span>
                </button>
              )}
              <button
                type="submit"
                className="flex-1 min-h-[46px] rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-sm font-bold shadow-md shadow-pink-500/20 cursor-pointer"
              >
                {editingBucket ? 'Simpan Perubahan' : 'Tambahkan Kantong'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODAL: Deposit (+ Isi) / Withdraw (- Tarik)                      */}
      {/* ================================================================ */}
      {moveTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleSubmitMove}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-sky-100 dark:border-slate-800 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{moveTarget.bucket.emoji}</span>
                <div>
                  <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                    {moveTarget.mode === 'deposit' ? '+ Isi Kantong' : '- Tarik dari Kantong'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {moveTarget.bucket.name} • Saldo: {formatRupiah(moveTarget.bucket.balance)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoveTarget(null)}
                aria-label="Tutup"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                Nominal (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                autoFocus
                value={moveAmountStr}
                onChange={(e) => setMoveAmountStr(e.target.value)}
                placeholder="cth: 500000"
                className="w-full h-12 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base font-extrabold font-num"
              />
              {moveTarget.mode === 'deposit' && totals.unallocated > 0 && (
                <button
                  type="button"
                  onClick={() => setMoveAmountStr(String(totals.unallocated))}
                  className="mt-1.5 text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Pakai sisa belum dialokasikan ({formatRupiah(totals.unallocated)})
                </button>
              )}
              {moveTarget.mode === 'withdraw' && (
                <button
                  type="button"
                  onClick={() => setMoveAmountStr(String(moveTarget.bucket.balance))}
                  className="mt-1.5 text-[11px] font-bold text-pink-600 dark:text-pink-400 hover:underline cursor-pointer"
                >
                  Tarik semua ({formatRupiah(moveTarget.bucket.balance)})
                </button>
              )}
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-sky-50/70 dark:bg-slate-800/70 border border-sky-100 dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={moveRecordTx}
                onChange={(e) => setMoveRecordTx(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded accent-pink-500"
              />
              <span className="text-xs text-slate-700 dark:text-slate-200 leading-snug">
                {moveTarget.mode === 'deposit' ? (
                  <>
                    Sekaligus catat sebagai <strong>Pemasukan baru</strong> di dompet (jika tidak dicentang, hanya membagi saldo yang sudah ada tanpa menghitung ganda).
                  </>
                ) : (
                  <>
                    Sekaligus catat sebagai <strong>Pengeluaran nyata</strong> di dompet (jika tidak dicentang, dana kembali ke saldo bebas).
                  </>
                )}
              </span>
            </label>

            {moveRecordTx && (
              <div className="space-y-2.5">
                {wallets.length > 0 && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Dompet Terkait
                    </label>
                    <select
                      value={moveWalletId}
                      onChange={(e) => setMoveWalletId(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({formatRupiah(w.balance)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {moveTarget.mode === 'withdraw' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Kategori Pengeluaran
                    </label>
                    <select
                      value={moveCategoryId}
                      onChange={(e) => setMoveCategoryId(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    >
                      {expenseCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.emoji ? `${c.emoji} ` : ''}
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            <input
              type="text"
              value={moveNote}
              onChange={(e) => setMoveNote(e.target.value)}
              placeholder="Catatan (opsional)"
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />

            <button
              type="submit"
              className={`w-full min-h-[46px] rounded-2xl text-white text-sm font-bold shadow-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                moveTarget.mode === 'deposit'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                  : 'bg-gradient-to-r from-rose-500 to-pink-500'
              }`}
            >
              {moveTarget.mode === 'deposit' ? (
                <>
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>Simpan Setoran ke Kantong</span>
                </>
              ) : (
                <>
                  <ArrowUpRight className="w-4 h-4" />
                  <span>Konfirmasi Penarikan</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODAL: Bagi Otomatis dari Pemasukan                              */}
      {/* ================================================================ */}
      {allocOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleSubmitAllocate}
            className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-sky-100 dark:border-slate-800 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <PieChart className="w-4.5 h-4.5 text-pink-500" />
                  <span>Bagi Otomatis dari Pemasukan</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Otomatis menyebar dana ke tiap kantong sesuai persentase alokasi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAllocOpen(false)}
                aria-label="Tutup"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Nominal Pemasukan yang Dibagi (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={allocAmountStr}
                onChange={(e) => setAllocAmountStr(e.target.value)}
                placeholder="cth: 5000000"
                className="w-full h-12 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base font-extrabold font-num"
              />
              <div className="flex flex-wrap gap-1.5">
                {monthlyIncome > 0 && (
                  <button
                    type="button"
                    onClick={() => setAllocAmountStr(String(monthlyIncome))}
                    className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[11px] font-bold cursor-pointer"
                  >
                    Pemasukan {monthLabel}: {formatRupiah(monthlyIncome)}
                  </button>
                )}
                {totals.unallocated > 0 && (
                  <button
                    type="button"
                    onClick={() => setAllocAmountStr(String(totals.unallocated))}
                    className="px-2.5 py-1 rounded-lg bg-pink-50 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300 text-[11px] font-bold cursor-pointer"
                  >
                    Saldo Belum Dialokasikan: {formatRupiah(totals.unallocated)}
                  </button>
                )}
              </div>
            </div>

            {allocationPreview.scaledDown && (
              <p className="text-[11px] p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 font-semibold">
                Total persentase kamu {allocationPreview.sumPct}% (&gt;100%). Sistem otomatis menormalkan proporsinya ke 100%.
              </p>
            )}

            {/* Preview Table */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 divide-y divide-slate-200/70 dark:divide-slate-700 max-h-52 overflow-y-auto">
              {allocationPreview.rows.map(({ bucket, effectivePct, amount }) => (
                <div
                  key={bucket.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 dark:text-white truncate">
                      {bucket.emoji} {bucket.name}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 font-num">
                      {effectivePct}%
                    </p>
                  </div>
                  <span className="font-extrabold font-num text-emerald-600 dark:text-emerald-400 shrink-0">
                    +{formatRupiah(amount)}
                  </span>
                </div>
              ))}
              {allocationPreview.remainder > 0 && (
                <div className="px-3.5 py-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Sisa tidak terbagi (di saldo bebas)</span>
                  <span className="font-bold font-num">
                    {formatRupiah(allocationPreview.remainder)}
                  </span>
                </div>
              )}
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-sky-50/70 dark:bg-slate-800/70 border border-sky-100 dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allocRecordIncome}
                onChange={(e) => setAllocRecordIncome(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded accent-pink-500"
              />
              <span className="text-xs text-slate-700 dark:text-slate-200 leading-snug">
                Sekaligus catat sebagai <strong>Pemasukan baru</strong> di dompet (biarkan mati jika gaji sudah kamu catat sebelumnya).
              </span>
            </label>

            {allocRecordIncome && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={allocTitle}
                  onChange={(e) => setAllocTitle(e.target.value)}
                  placeholder="Nama pemasukan (cth: Gaji)"
                  className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <select
                  value={allocWalletId}
                  onChange={(e) => setAllocWalletId(e.target.value)}
                  className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={allocationPreview.rawAmount <= 0 || allocationPreview.rows.length === 0}
              className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 disabled:opacity-50 text-white text-sm font-bold shadow-md shadow-pink-500/20 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <PawPrintIcon className="w-4 h-4 text-white" />
              <span>Bagi {formatRupiah(allocationPreview.totalDistributed)} ke {allocationPreview.rows.length} Kantong</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
