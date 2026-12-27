import {
  ArrowLeftRight,
  Bell,
  BellOff,
  CalendarDays,
  CheckCircle2,
  Pause,
  Play,
  Plus,
  Repeat,
  Tag,
  Trash2,
  Zap,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  CategoryItem,
  ScheduledTransferRule,
  SubscriptionItem,
  WorkspaceData,
} from '../types/tracker';
import {
  BILL_QUICK_PRESETS,
  getDaysUntilSubDue,
  isSubPaidThisCycle,
} from '../utils/billReminders';
import { formatRupiah, toMonthKey } from '../utils/format';

interface SubscriptionsTransfersSectionProps {
  workspace: WorkspaceData;
  categories: CategoryItem[];
  mode: 'subscriptions' | 'transfers' | 'both';
  onAddSubscription: (input: Omit<SubscriptionItem, 'id'>) => void;
  onToggleSubscriptionStatus: (subId: string) => void;
  onToggleSubscriptionReminder?: (subId: string) => void;
  onDeleteSubscription: (subId: string) => void;
  onRecordSubscriptionPayment: (subId: string, walletId?: string) => void;
  onAddScheduledTransfer: (input: Omit<ScheduledTransferRule, 'id' | 'lastProcessedMonth'>) => void;
  onToggleScheduledTransfer: (ruleId: string) => void;
  onDeleteScheduledTransfer: (ruleId: string) => void;
  onRunScheduledTransferNow: (ruleId: string) => void;
}

const PRESET_LABELS = ['#Hiburan', '#Kerja', '#Rumah', '#Keluarga', '#Belajar', '#Lainnya'];

function getDaysUntilRenewal(sub: SubscriptionItem, today: Date): number {
  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();

  if (sub.cycle === 'monthly') {
    const lastDayThisMonth = new Date(year, month + 1, 0).getDate();
    const billingThisMonth = Math.min(sub.billingDay, lastDayThisMonth);
    if (billingThisMonth >= day) return billingThisMonth - day;
    const nextMonthLast = new Date(year, month + 2, 0).getDate();
    const billingNext = new Date(year, month + 1, Math.min(sub.billingDay, nextMonthLast));
    return Math.ceil((billingNext.getTime() - new Date(year, month, day).getTime()) / 86_400_000);
  }

  const targetMonth = Math.max(0, Math.min(11, (sub.billingMonth || month + 1) - 1));
  const lastDayTarget = new Date(year, targetMonth + 1, 0).getDate();
  let nextDate = new Date(year, targetMonth, Math.min(sub.billingDay, lastDayTarget));
  const todayStart = new Date(year, month, day);
  if (nextDate < todayStart) {
    const nextYearLast = new Date(year + 1, targetMonth + 1, 0).getDate();
    nextDate = new Date(year + 1, targetMonth, Math.min(sub.billingDay, nextYearLast));
  }
  return Math.ceil((nextDate.getTime() - todayStart.getTime()) / 86_400_000);
}

export function SubscriptionsTransfersSection({
  workspace,
  categories,
  mode,
  onAddSubscription,
  onToggleSubscriptionStatus,
  onToggleSubscriptionReminder,
  onDeleteSubscription,
  onRecordSubscriptionPayment,
  onAddScheduledTransfer,
  onToggleScheduledTransfer,
  onDeleteScheduledTransfer,
  onRunScheduledTransferNow,
}: SubscriptionsTransfersSectionProps) {
  const expenseCats = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories],
  );
  const now = new Date();
  const currentYM = toMonthKey(now.getFullYear(), now.getMonth());

  // Subscription state
  const [groupBy, setGroupBy] = useState<'date' | 'category' | 'label'>('date');
  const [subFormOpen, setSubFormOpen] = useState(false);
  const [subName, setSubName] = useState('');
  const [subAmount, setSubAmount] = useState('');
  const [subCycle, setSubCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [subDay, setSubDay] = useState('15');
  const [subMonth, setSubMonth] = useState(String(now.getMonth() + 1));
  const [subCatId, setSubCatId] = useState(expenseCats[0]?.id || 'cat_bills');
  const [subWalletId, setSubWalletId] = useState(workspace.wallets[0]?.id || '');
  const [subLabel, setSubLabel] = useState('#Rumah');
  const [subRemindH3, setSubRemindH3] = useState(true);

  // Scheduled transfer state
  const [stfFormOpen, setStfFormOpen] = useState(false);
  const [stfTitle, setStfTitle] = useState('');
  const [stfAmount, setStfAmount] = useState('');
  const [stfDay, setStfDay] = useState('25');
  const [stfFrom, setStfFrom] = useState(workspace.wallets[0]?.id || '');
  const [stfTo, setStfTo] = useState(workspace.wallets[1]?.id || workspace.wallets[0]?.id || '');
  const [stfError, setStfError] = useState('');

  const subMetrics = useMemo(() => {
    const activeSubs = workspace.subscriptions.filter((s) => s.status === 'active');
    const monthlyTotal = activeSubs.reduce(
      (s, sub) => s + (sub.cycle === 'yearly' ? Math.round(sub.amount / 12) : sub.amount),
      0,
    );
    const yearlyTotal = activeSubs.reduce(
      (s, sub) => s + (sub.cycle === 'yearly' ? sub.amount : sub.amount * 12),
      0,
    );

    const upcoming7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const dayLabel = d.toLocaleDateString('id-ID', { weekday: 'short' });
      const items = activeSubs.filter((sub) => getDaysUntilRenewal(sub, now) === i);
      return { offset: i, date: d, dayLabel, dayNum: d.getDate(), items };
    });

    const grouped = new Map<string, SubscriptionItem[]>();
    workspace.subscriptions.forEach((sub) => {
      let key = `Tanggal ${sub.billingDay}`;
      if (groupBy === 'category') {
        key = categories.find((c) => c.id === sub.categoryId)?.name || 'Lainnya';
      } else if (groupBy === 'label') {
        key = sub.label || '#Lainnya';
      }
      const list = grouped.get(key) || [];
      list.push(sub);
      grouped.set(key, list);
    });

    const groups = Array.from(grouped.entries()).sort((a, b) => {
      if (groupBy === 'date') {
        const na = Number(a[0].replace(/\D/g, '')) || 0;
        const nb = Number(b[0].replace(/\D/g, '')) || 0;
        return na - nb;
      }
      return a[0].localeCompare(b[0]);
    });

    return { activeCount: activeSubs.length, monthlyTotal, yearlyTotal, upcoming7Days, groups };
  }, [categories, groupBy, now.getDate(), now.getMonth(), now.getFullYear(), workspace.subscriptions]);

  const handleSubmitSub = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = subName.trim();
    const amt = Number(subAmount.replace(/\D/g, ''));
    const day = Math.max(1, Math.min(31, Number(subDay) || 1));
    if (!cleanName || amt <= 0) return;
    onAddSubscription({
      name: cleanName,
      amount: amt,
      cycle: subCycle,
      billingDay: day,
      billingMonth: subCycle === 'yearly' ? Math.max(1, Math.min(12, Number(subMonth) || 1)) : undefined,
      categoryId: subCatId || 'cat_bills',
      walletId: subWalletId || undefined,
      label: subLabel || '#Lainnya',
      status: 'active',
      remindBeforeDue: subRemindH3,
    });
    setSubName('');
    setSubAmount('');
    setSubRemindH3(true);
    setSubFormOpen(false);
  };

  const handleSubmitTransfer = (e: FormEvent) => {
    e.preventDefault();
    setStfError('');
    const cleanTitle = stfTitle.trim();
    const amt = Number(stfAmount.replace(/\D/g, ''));
    const day = Math.max(1, Math.min(31, Number(stfDay) || 25));
    if (!cleanTitle || amt <= 0) {
      setStfError('Isi nama jadwal dan nominal lebih dari Rp 0.');
      return;
    }
    if (!stfFrom || !stfTo || stfFrom === stfTo) {
      setStfError('Pilih dua dompet berbeda (asal dan tujuan).');
      return;
    }
    onAddScheduledTransfer({
      title: cleanTitle,
      amount: amt,
      dayOfMonth: day,
      fromWalletId: stfFrom,
      toWalletId: stfTo,
      enabled: true,
    });
    setStfTitle('');
    setStfAmount('');
    setStfFormOpen(false);
  };

  return (
    <div className="space-y-5">
      {(mode === 'subscriptions' || mode === 'both') && (
        <section className="space-y-4">
          {/* Metrics Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="glossy-card rounded-2xl p-4">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                Biaya per Bulan
              </p>
              <p className="font-num text-xl font-extrabold text-pink-600 dark:text-pink-400 mt-1">
                {formatRupiah(subMetrics.monthlyTotal)}
              </p>
            </div>
            <div className="glossy-card rounded-2xl p-4">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                Estimasi per Tahun
              </p>
              <p className="font-num text-xl font-extrabold text-sky-600 dark:text-sky-400 mt-1">
                {formatRupiah(subMetrics.yearlyTotal)}
              </p>
            </div>
            <div className="glossy-card rounded-2xl p-4 flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Langganan Aktif
                </p>
                <p className="font-num text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                  {subMetrics.activeCount}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubFormOpen((v) => !v)}
                className="min-h-[40px] px-3 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                Tambah
              </button>
            </div>
          </div>

          {/* Add Subscription Form */}
          {subFormOpen && (
            <form
              onSubmit={handleSubmitSub}
              className="glossy-card rounded-2xl p-4 space-y-3"
            >
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  Tambah Tagihan / Langganan Rutin
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {BILL_QUICK_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setSubName(preset.name);
                        setSubLabel(preset.label);
                        setSubDay(String(preset.defaultDay));
                        setSubCycle('monthly');
                        setSubRemindH3(true);
                        const billCat = expenseCats.find((c) => c.id === 'cat_bills');
                        if (billCat) setSubCatId(billCat.id);
                      }}
                      className="px-2.5 py-1 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-[11px] font-bold text-sky-700 dark:text-sky-300 hover:border-pink-300 cursor-pointer whitespace-nowrap"
                    >
                      {preset.emoji} {preset.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="Contoh: Listrik PLN, Wi-Fi, Spotify, Netflix"
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={subAmount}
                  onChange={(e) => setSubAmount(e.target.value.replace(/\D/g, ''))}
                  placeholder="Nominal (Rp)"
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num text-slate-900 dark:text-slate-100"
                />
                <select
                  value={subCycle}
                  onChange={(e) => setSubCycle(e.target.value as 'monthly' | 'yearly')}
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="monthly">Bulanan</option>
                  <option value="yearly">Tahunan</option>
                </select>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={subDay}
                    onChange={(e) => setSubDay(e.target.value)}
                    placeholder="Tgl tagih"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num text-slate-900 dark:text-slate-100"
                  />
                  {subCycle === 'yearly' && (
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={subMonth}
                      onChange={(e) => setSubMonth(e.target.value)}
                      placeholder="Bln (1-12)"
                      className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num text-slate-900 dark:text-slate-100"
                    />
                  )}
                </div>
                <select
                  value={subCatId}
                  onChange={(e) => setSubCatId(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                >
                  {expenseCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.emoji ? `${c.emoji} ` : ''}
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={subLabel}
                  onChange={(e) => setSubLabel(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                >
                  {PRESET_LABELS.map((lb) => (
                    <option key={lb} value={lb}>
                      {lb}
                    </option>
                  ))}
                </select>
                {workspace.wallets.length > 0 && (
                  <select
                    value={subWalletId}
                    onChange={(e) => setSubWalletId(e.target.value)}
                    className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 sm:col-span-2"
                  >
                    <option value="">Dompet sumber default (opsional)</option>
                    {workspace.wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatRupiah(w.balance)})
                      </option>
                    ))}
                  </select>
                )}
                <label className="sm:col-span-2 flex items-center justify-between gap-3 p-3 rounded-xl bg-pink-50/70 dark:bg-pink-950/30 border border-pink-100 dark:border-pink-900/40 cursor-pointer">
                  <div className="flex items-center gap-2 min-w-0">
                    <Bell className="w-4 h-4 text-pink-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Pengingat Otomatis H-3
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Tampilkan banner &amp; notifikasi lonceng saat jatuh tempo ≤ 3 hari
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={subRemindH3}
                    onChange={(e) => setSubRemindH3(e.target.checked)}
                    className="w-4 h-4 accent-pink-500 shrink-0"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSubFormOpen(false)}
                  className="min-h-[40px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold cursor-pointer"
                >
                  Simpan Langganan
                </button>
              </div>
            </form>
          )}

          {/* 7-Day Upcoming Calendar */}
          <div className="glossy-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-sky-500" />
                Kalender Perpanjangan 7 Hari ke Depan
              </h4>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {subMetrics.upcoming7Days.map((slot) => {
                const hasDue = slot.items.length > 0;
                return (
                  <div
                    key={slot.offset}
                    className={`rounded-xl p-2 text-center border transition ${
                      hasDue
                        ? 'bg-pink-50 dark:bg-pink-950/40 border-pink-300 dark:border-pink-800'
                        : slot.offset === 0
                          ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800'
                          : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800'
                    }`}
                  >
                    <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {slot.offset === 0 ? 'Ini' : slot.dayLabel}
                    </p>
                    <p className="font-num text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                      {slot.dayNum}
                    </p>
                    <div className="mt-1 flex justify-center gap-0.5 min-h-[8px]">
                      {slot.items.map((it) => (
                        <span
                          key={it.id}
                          title={`${it.name} (${formatRupiah(it.amount)})`}
                          className="w-2 h-2 rounded-full bg-pink-500"
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Grouping Control + List */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                Daftar Langganan ({workspace.subscriptions.length})
              </h4>
              <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                {(
                  [
                    { id: 'date', label: 'Tanggal' },
                    { id: 'category', label: 'Kategori' },
                    { id: 'label', label: 'Label' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGroupBy(g.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      groupBy === g.id
                        ? 'bg-white dark:bg-slate-700 text-pink-600 dark:text-pink-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            {workspace.subscriptions.length === 0 ? (
              <div className="glossy-card rounded-2xl p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Belum ada langganan tercatat. Klik <strong>+ Tambah</strong> untuk memantau
                Netflix, Spotify, WiFi, atau langganan kerja kamu.
              </div>
            ) : (
              subMetrics.groups.map(([groupTitle, items]) => (
                <div key={groupTitle} className="space-y-2">
                  <p className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 px-1 flex items-center gap-1">
                    <Tag className="w-3 h-3 text-pink-500" />
                    {groupTitle}
                  </p>
                  <div className="space-y-2">
                    {items.map((sub) => {
                      const cat = categories.find((c) => c.id === sub.categoryId);
                      const daysLeft = getDaysUntilSubDue(sub, now);
                      const isPaused = sub.status === 'paused';
                      const paidThisCycle = isSubPaidThisCycle(sub, now);
                      const remindEnabled = sub.remindBeforeDue !== false;
                      const isDueSoon = !isPaused && !paidThisCycle && remindEnabled && daysLeft <= 3;
                      return (
                        <div
                          key={sub.id}
                          className={`glossy-card rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                            isPaused ? 'opacity-65' : ''
                          } ${isDueSoon ? 'border-pink-300 dark:border-pink-700' : ''}`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 break-words">
                                {sub.name}
                              </p>
                              <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 px-2 py-0.5 rounded-lg whitespace-nowrap">
                                {sub.label}
                              </span>
                              {paidThisCycle && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-lg whitespace-nowrap">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Lunas bln ini
                                </span>
                              )}
                              {isDueSoon && (
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-lg whitespace-nowrap ${
                                    daysLeft === 0
                                      ? 'bg-rose-500 text-white'
                                      : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-200'
                                  }`}
                                >
                                  {daysLeft === 0 ? 'Hari ini (H-0)' : `H-${daysLeft}`}
                                </span>
                              )}
                              {isPaused && (
                                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-lg whitespace-nowrap">
                                  Dijeda
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                              {cat?.name || 'Tagihan'} ·{' '}
                              {sub.cycle === 'yearly'
                                ? `Tahunan (tgl ${sub.billingDay} bln ${sub.billingMonth || 1})`
                                : `Bulanan (tgl ${sub.billingDay})`}
                              {!isPaused &&
                                !paidThisCycle &&
                                ` · ${daysLeft === 0 ? 'Jatuh tempo hari ini' : `${daysLeft} hari lagi`}`}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                            <span className="font-num text-sm font-extrabold text-slate-900 dark:text-white mr-1 whitespace-nowrap">
                              {formatRupiah(sub.amount)}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {!isPaused && !paidThisCycle && workspace.wallets.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => onRecordSubscriptionPayment(sub.id, sub.walletId)}
                                  title="Tandai lunas & catat ke transaksi"
                                  className="min-h-[36px] px-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-[11px] font-bold hover:brightness-105 cursor-pointer whitespace-nowrap"
                                >
                                  Tandai Lunas
                                </button>
                              )}
                              {onToggleSubscriptionReminder && (
                                <button
                                  type="button"
                                  onClick={() => onToggleSubscriptionReminder(sub.id)}
                                  title={
                                    remindEnabled
                                      ? 'Matikan pengingat otomatis H-3'
                                      : 'Aktifkan pengingat otomatis H-3'
                                  }
                                  aria-label={
                                    remindEnabled
                                      ? 'Matikan pengingat H-3'
                                      : 'Aktifkan pengingat H-3'
                                  }
                                  className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition ${
                                    remindEnabled
                                      ? 'bg-pink-50 dark:bg-pink-950/50 text-pink-600 dark:text-pink-300 border border-pink-200 dark:border-pink-800'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                                  }`}
                                >
                                  {remindEnabled ? (
                                    <Bell className="w-4 h-4" />
                                  ) : (
                                    <BellOff className="w-4 h-4" />
                                  )}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onToggleSubscriptionStatus(sub.id)}
                                aria-label={isPaused ? 'Aktifkan langganan' : 'Jeda langganan'}
                                className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-amber-100 hover:text-amber-700 cursor-pointer"
                              >
                                {isPaused ? (
                                  <Play className="w-4 h-4" />
                                ) : (
                                  <Pause className="w-4 h-4" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteSubscription(sub.id)}
                                aria-label="Hapus langganan"
                                className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center hover:bg-rose-100 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {(mode === 'transfers' || mode === 'both') && (
        <section className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Repeat className="w-4 h-4 text-sky-500" />
                Transfer Terjadwal (Rutin)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Pindah saldo otomatis antar dompet setiap bulan (misal gaji → tabungan blu BCA tgl 25)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStfFormOpen((v) => !v)}
              className="min-h-[40px] px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Jadwal Baru
            </button>
          </div>

          {stfFormOpen && (
            <form
              onSubmit={handleSubmitTransfer}
              className="glossy-card rounded-2xl p-4 space-y-3"
            >
              {workspace.wallets.length < 2 && (
                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-2.5 rounded-xl">
                  Tambahkan minimal 2 dompet terlebih dahulu untuk membuat jadwal transfer antar dompet.
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={stfTitle}
                  onChange={(e) => setStfTitle(e.target.value)}
                  placeholder="Contoh: Tabungan Rutin Gaji"
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={stfAmount}
                  onChange={(e) => setStfAmount(e.target.value.replace(/\D/g, ''))}
                  placeholder="Nominal transfer (Rp)"
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num text-slate-900 dark:text-slate-100"
                />
                <select
                  value={stfFrom}
                  onChange={(e) => setStfFrom(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="">Dompet asal...</option>
                  {workspace.wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      Dari: {w.name}
                    </option>
                  ))}
                </select>
                <select
                  value={stfTo}
                  onChange={(e) => setStfTo(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="">Dompet tujuan...</option>
                  {workspace.wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      Ke: {w.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={stfDay}
                  onChange={(e) => setStfDay(e.target.value)}
                  placeholder="Tanggal eksekusi (1-31)"
                  className="min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num text-slate-900 dark:text-slate-100 sm:col-span-2"
                />
              </div>
              {stfError && <p className="text-[11px] font-bold text-rose-600">{stfError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStfFormOpen(false)}
                  className="min-h-[40px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={workspace.wallets.length < 2}
                  className="min-h-[40px] px-4 rounded-xl bg-sky-500 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  Simpan Jadwal
                </button>
              </div>
            </form>
          )}

          {workspace.scheduledTransfers.length === 0 ? (
            <div className="glossy-card rounded-2xl p-5 text-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada transfer rutin terjadwal. Atur jadwal otomatis untuk memisahkan tabungan
              atau dana harian setiap bulan.
            </div>
          ) : (
            <div className="space-y-2">
              {workspace.scheduledTransfers.map((rule) => {
                const fromName =
                  workspace.wallets.find((w) => w.id === rule.fromWalletId)?.name || 'Dompet Asal';
                const toName =
                  workspace.wallets.find((w) => w.id === rule.toWalletId)?.name || 'Dompet Tujuan';
                const ranThisMonth = rule.lastProcessedMonth === currentYM;
                return (
                  <div
                    key={rule.id}
                    className={`glossy-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                      !rule.enabled ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                          {rule.title}
                        </p>
                        {ranThisMonth && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-lg">
                            <CheckCircle2 className="w-3 h-3" />
                            Selesai bln ini
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1 flex-wrap">
                        <ArrowLeftRight className="w-3 h-3 text-sky-500" />
                        {fromName} → {toName} · Setiap tgl {rule.dayOfMonth}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-num text-sm font-extrabold text-sky-700 dark:text-sky-300 mr-1">
                        {formatRupiah(rule.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRunScheduledTransferNow(rule.id)}
                        className="min-h-[36px] px-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[11px] font-bold inline-flex items-center gap-1 hover:bg-sky-100 cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        Jalankan Sekarang
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rule.enabled}
                        onClick={() => onToggleScheduledTransfer(rule.id)}
                        className={`relative w-11 h-6 rounded-full transition cursor-pointer ${
                          rule.enabled ? 'bg-pink-500' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                            rule.enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteScheduledTransfer(rule.id)}
                        aria-label="Hapus jadwal transfer"
                        className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
