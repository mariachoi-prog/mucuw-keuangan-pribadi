import { Plus, Trash2, Users, X, Zap } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  CategoryItem,
  QuickTemplateItem,
  TransactionItem,
  WalletAccount,
} from '../types/tracker';
import { formatRupiah, getCurrentTimeHM, getTodayYMD } from '../utils/format';

interface QuickTemplatesModalProps {
  open: boolean;
  onClose: () => void;
  templates: QuickTemplateItem[];
  wallets: WalletAccount[];
  categories: CategoryItem[];
  onAddTemplate: (input: Omit<QuickTemplateItem, 'id'>) => void;
  onDeleteTemplate: (id: string) => void;
  onRunTemplate: (tx: Omit<TransactionItem, 'id'>) => void;
}

export function QuickTemplatesModal({
  open,
  onClose,
  templates,
  wallets,
  categories,
  onAddTemplate,
  onDeleteTemplate,
  onRunTemplate,
}: QuickTemplatesModalProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [catId, setCatId] = useState(
    categories.find((c) => c.type === 'expense')?.id || 'cat_food',
  );
  const [walletId, setWalletId] = useState(wallets[0]?.id || '');

  const filteredCats = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type],
  );

  if (!open) return null;

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const amt = Number(amount.replace(/\D/g, ''));
    if (!title.trim() || amt <= 0) return;
    onAddTemplate({
      title: title.trim(),
      type,
      amount: amt,
      categoryId: catId || filteredCats[0]?.id || 'cat_food',
      walletId: walletId || undefined,
    });
    setTitle('');
    setAmount('');
    setFormOpen(false);
  };

  const handleTap = (tpl: QuickTemplateItem) => {
    const targetWallet = tpl.walletId || wallets[0]?.id || '';
    if (!targetWallet) return;
    onRunTemplate({
      type: tpl.type,
      amount: tpl.amount,
      title: tpl.title,
      categoryId: tpl.categoryId,
      walletId: targetWallet,
      date: getTodayYMD(),
      time: getCurrentTimeHM(),
      notes: 'Input cepat 1 Tap',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-md max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-pink-900/40 shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-sky-400 to-pink-400 text-white flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                Transaksi 1 Tap
              </h3>
              <p className="text-[11px] text-slate-500">
                Ketuk template favorit untuk langsung mencatat
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup 1 Tap"
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {wallets.length === 0 && (
          <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-200 p-2.5 rounded-xl">
            Tambahkan minimal 1 dompet terlebih dahulu agar transaksi 1 Tap bisa langsung disimpan.
          </p>
        )}

        <div className="space-y-2">
          {templates.length === 0 && !formOpen ? (
            <div className="p-5 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500">
              Belum ada template favorit. Buat contohnya: Kopi Susu Rp 22.000, Parkir Rp 5.000, atau
              Bensin Rp 50.000.
            </div>
          ) : (
            templates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-sky-50/70 dark:bg-slate-800/70 border border-sky-100 dark:border-slate-700"
              >
                <button
                  type="button"
                  disabled={wallets.length === 0}
                  onClick={() => handleTap(tpl)}
                  className="flex-1 text-left cursor-pointer disabled:opacity-50 min-w-0"
                >
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    {tpl.title}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {tpl.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} ·{' '}
                    {wallets.find((w) => w.id === tpl.walletId)?.name || wallets[0]?.name || '-'}
                  </p>
                </button>
                <span
                  className={`font-num text-xs font-extrabold shrink-0 ${
                    tpl.type === 'income' ? 'text-emerald-600' : 'text-pink-600'
                  }`}
                >
                  {formatRupiah(tpl.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => onDeleteTemplate(tpl.id)}
                  aria-label="Hapus template"
                  className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {formOpen ? (
          <form onSubmit={handleSave} className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setType('expense')}
                className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  type === 'expense' ? 'bg-white dark:bg-slate-700 text-pink-600 shadow-xs' : 'text-slate-500'
                }`}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => setType('income')}
                className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  type === 'income' ? 'bg-white dark:bg-slate-700 text-emerald-600 shadow-xs' : 'text-slate-500'
                }`}
              >
                Pemasukan
              </button>
            </div>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nama template (cth: Kopi Susu)"
              className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <input
              type="text"
              inputMode="numeric"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
              placeholder="Nominal (Rp)"
              className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={catId}
                onChange={(e) => setCatId(e.target.value)}
                className="min-h-[40px] px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              >
                {filteredCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="min-h-[40px] px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="min-h-[38px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[38px] px-4 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold cursor-pointer"
              >
                Simpan Template
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="w-full min-h-[42px] rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Buat Template 1 Tap
          </button>
        )}
      </div>
    </div>
  );
}

export interface SplitBillInitialData {
  title: string;
  totalAmount?: number;
  items?: Array<{ name: string; qty?: number; price: number }>;
  walletId?: string;
}

interface EditableSplitItem {
  id: string;
  name: string;
  price: number;
  assignedIds: string[];
}

interface Participant {
  id: string;
  name: string;
  isMe?: boolean;
}

interface SplitBillModalProps {
  open: boolean;
  onClose: () => void;
  wallets: WalletAccount[];
  initialData?: SplitBillInitialData | null;
  onSaveShare: (tx: Omit<TransactionItem, 'id'>) => void;
  onAddReceivable?: (input: {
    kind: 'receivable';
    counterparty: string;
    title: string;
    totalAmount: number;
    remainingAmount: number;
    monthlyInstallment: number;
    dueDate: string;
    notes?: string;
    includedInNetWorth?: boolean;
  }) => void;
  onNotify?: (message: string) => void;
}

export function SplitBillModal({
  open,
  onClose,
  wallets,
  initialData,
  onSaveShare,
  onAddReceivable,
  onNotify,
}: SplitBillModalProps) {
  const [splitMode, setSplitMode] = useState<'equal' | 'item'>('equal');
  const [title, setTitle] = useState('Makan Bareng');
  const [totalStr, setTotalStr] = useState('');
  const [taxFeeStr, setTaxFeeStr] = useState('');
  const [discountStr, setDiscountStr] = useState('');
  const [walletId, setWalletId] = useState(wallets[0]?.id || '');
  const [participants, setParticipants] = useState<Participant[]>([
    { id: 'me', name: 'Saya', isMe: true },
    { id: 'f1', name: 'Teman 1' },
  ]);
  const [newFriendName, setNewFriendName] = useState('');
  const [items, setItems] = useState<EditableSplitItem[]>([]);
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [saveFriendsAsReceivable, setSaveFriendsAsReceivable] = useState(true);
  const [copied, setCopied] = useState(false);

  // Sync incoming receipt data when modal opens
  const [lastInitRef, setLastInitRef] = useState<SplitBillInitialData | null | undefined>(undefined);
  if (open && initialData !== lastInitRef) {
    setLastInitRef(initialData);
    if (initialData) {
      setTitle(initialData.title || 'Makan Bareng');
      if (initialData.walletId) setWalletId(initialData.walletId);
      const validItems = (initialData.items || []).filter((it) => it.price > 0);
      if (validItems.length > 0) {
        setSplitMode('item');
        setItems(
          validItems.map((it, idx) => ({
            id: `si_${idx}_${Date.now()}`,
            name: it.qty && it.qty > 1 ? `${it.name} (${it.qty}x)` : it.name,
            price: Math.round(it.price * (it.qty && it.qty > 1 ? it.qty : 1)),
            assignedIds: ['me'],
          })),
        );
        const itemSum = validItems.reduce(
          (s, it) => s + Math.round(it.price * (it.qty && it.qty > 1 ? it.qty : 1)),
          0,
        );
        setTotalStr(String(initialData.totalAmount && initialData.totalAmount > 0 ? initialData.totalAmount : itemSum));
        if (initialData.totalAmount && initialData.totalAmount > itemSum) {
          setTaxFeeStr(String(Math.round(initialData.totalAmount - itemSum)));
          setDiscountStr('');
        } else if (initialData.totalAmount && initialData.totalAmount < itemSum && initialData.totalAmount > 0) {
          setDiscountStr(String(Math.round(itemSum - initialData.totalAmount)));
          setTaxFeeStr('');
        }
      } else {
        setSplitMode('equal');
        setItems([]);
        setTotalStr(initialData.totalAmount ? String(Math.round(initialData.totalAmount)) : '');
        setTaxFeeStr('');
        setDiscountStr('');
      }
    }
  }
  if (!open && lastInitRef !== undefined) {
    setLastInitRef(undefined);
  }

  const calculation = useMemo(() => {
    const taxFee = Number(taxFeeStr.replace(/\D/g, '')) || 0;
    const discount = Number(discountStr.replace(/\D/g, '')) || 0;

    if (splitMode === 'item' && items.length > 0) {
      const subtotals = new Map<string, number>();
      participants.forEach((p) => subtotals.set(p.id, 0));

      let itemsTotal = 0;
      items.forEach((it) => {
        if (it.price <= 0) return;
        const assignees = it.assignedIds.length > 0 ? it.assignedIds : ['me'];
        const each = it.price / assignees.length;
        assignees.forEach((pid) => {
          if (subtotals.has(pid)) {
            subtotals.set(pid, (subtotals.get(pid) || 0) + each);
          }
        });
        itemsTotal += it.price;
      });

      const grandTotal = Math.max(0, Math.round(itemsTotal + taxFee - discount));
      const adjustment = taxFee - discount;
      const denom = itemsTotal > 0 ? itemsTotal : 1;

      const shares = participants.map((p) => {
        const sub = subtotals.get(p.id) || 0;
        const adj = sub > 0 ? (sub / denom) * adjustment : 0;
        const final = Math.max(0, Math.round(sub + adj));
        return {
          ...p,
          subtotal: Math.round(sub),
          adjustment: Math.round(adj),
          amount: final,
        };
      });

      return { itemsTotal: Math.round(itemsTotal), taxFee, discount, grandTotal, shares };
    }

    // Equal split
    const baseTotal = Number(totalStr.replace(/\D/g, '')) || 0;
    const grandTotal = Math.max(0, baseTotal + taxFee - discount);
    const count = Math.max(1, participants.length);
    const baseShare = Math.floor(grandTotal / count);
    const remainder = grandTotal - baseShare * count;

    const shares = participants.map((p, idx) => ({
      ...p,
      subtotal: baseShare + (idx < remainder ? 1 : 0),
      adjustment: 0,
      amount: baseShare + (idx < remainder ? 1 : 0),
    }));

    return { itemsTotal: baseTotal, taxFee, discount, grandTotal, shares };
  }, [discountStr, items, participants, splitMode, taxFeeStr, totalStr]);

  if (!open) return null;

  const myShare = calculation.shares.find((s) => s.isMe)?.amount || 0;
  const friendShares = calculation.shares.filter((s) => !s.isMe && s.amount > 0);

  const handleAddFriend = () => {
    const clean = newFriendName.trim() || `Teman ${participants.length}`;
    setParticipants((prev) => [
      ...prev,
      { id: `f_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, name: clean },
    ]);
    setNewFriendName('');
  };

  const handleRemoveFriend = (id: string) => {
    setParticipants((prev) => prev.filter((p) => p.id !== id || p.isMe));
    setItems((prev) =>
      prev.map((it) => ({
        ...it,
        assignedIds: it.assignedIds.filter((aid) => aid !== id),
      })),
    );
  };

  const handleAddItem = () => {
    const price = Number(newItemPrice.replace(/\D/g, '')) || 0;
    if (!newItemName.trim() || price <= 0) return;
    setItems((prev) => [
      ...prev,
      {
        id: `si_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: newItemName.trim(),
        price,
        assignedIds: ['me'],
      },
    ]);
    setNewItemName('');
    setNewItemPrice('');
  };

  const toggleItemAssignee = (itemId: string, pid: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const exists = it.assignedIds.includes(pid);
        const next = exists
          ? it.assignedIds.filter((a) => a !== pid)
          : [...it.assignedIds, pid];
        return { ...it, assignedIds: next };
      }),
    );
  };

  const buildWhatsAppText = () => {
    const lines = [
      `🧾 *Split Bill: ${title.trim() || 'Patungan'}*`,
      `Total Tagihan: *${formatRupiah(calculation.grandTotal, false, true)}*`,
    ];
    if (calculation.taxFee > 0)
      lines.push(`Pajak/Service: ${formatRupiah(calculation.taxFee, false, true)}`);
    if (calculation.discount > 0)
      lines.push(`Diskon: -${formatRupiah(calculation.discount, false, true)}`);
    lines.push('');
    lines.push(`*Rincian per Orang (${splitMode === 'item' ? 'Per Item' : 'Bagi Rata'}):*`);
    calculation.shares.forEach((s) => {
      lines.push(`• ${s.name}: *${formatRupiah(s.amount, false, true)}*`);
    });
    lines.push('');
    lines.push('Makasih ya! Ditunggu transfernya 🙏');
    return lines.join('\n');
  };

  const handleCopyWhatsApp = async () => {
    const text = buildWhatsAppText();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
    onNotify?.('Teks tagihan WhatsApp berhasil disalin!');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const targetWallet = walletId || wallets[0]?.id;
    if (!targetWallet || calculation.grandTotal <= 0) return;

    const cleanTitle = title.trim() || 'Patungan';

    // Save user's own portion as expense
    if (myShare > 0) {
      onSaveShare({
        type: 'expense',
        amount: myShare,
        title: `Patungan: ${cleanTitle}`,
        categoryId: 'cat_food',
        walletId: targetWallet,
        date: getTodayYMD(),
        time: getCurrentTimeHM(),
        notes: `Total ${formatRupiah(calculation.grandTotal, false, true)} · ${participants.length} orang (${
          splitMode === 'item' ? 'Per Item' : 'Bagi Rata'
        })`,
      });
    }

    // Save each friend's share as Receivable (Piutang) if enabled
    if (saveFriendsAsReceivable && onAddReceivable && friendShares.length > 0) {
      const due = new Date();
      due.setDate(due.getDate() + 7);
      const dueStr = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;
      friendShares.forEach((fs) => {
        onAddReceivable({
          kind: 'receivable',
          counterparty: fs.name,
          title: `Talangan ${cleanTitle}`,
          totalAmount: fs.amount,
          remainingAmount: fs.amount,
          monthlyInstallment: 0,
          dueDate: dueStr,
          notes: `Otomatis dari Split Bill (${formatRupiah(calculation.grandTotal, false, true)})`,
          includedInNetWorth: true,
        });
      });
    }

    const piutangCount = saveFriendsAsReceivable && onAddReceivable ? friendShares.length : 0;
    onNotify?.(
      piutangCount > 0
        ? `Bagianmu (${formatRupiah(myShare)}) dicatat sebagai Pengeluaran & ${piutangCount} porsi teman sebagai Piutang!`
        : `Bagianmu (${formatRupiah(myShare)}) berhasil dicatat sebagai Pengeluaran!`,
    );

    setTotalStr('');
    setTaxFeeStr('');
    setDiscountStr('');
    setItems([]);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-pink-900/40 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-5 py-4 bg-gradient-to-r from-sky-50 via-white to-pink-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800 border-b border-sky-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-pink-400 to-violet-500 text-white flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white truncate">
                Split Bill (Patungan)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Bagi rata atau per item • Salin WhatsApp • Catat piutang
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup patungan"
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-sky-50 dark:bg-slate-800 border border-sky-100 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setSplitMode('equal')}
              className={`min-h-[38px] rounded-xl text-xs font-extrabold transition cursor-pointer ${
                splitMode === 'equal'
                  ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Bagi Rata
            </button>
            <button
              type="button"
              onClick={() => setSplitMode('item')}
              className={`min-h-[38px] rounded-xl text-xs font-extrabold transition cursor-pointer ${
                splitMode === 'item'
                  ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Bagi Per Item
            </button>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul (cth: Makan Ramen Bareng)"
            className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
          />

          {/* Participants */}
          <div className="space-y-2 p-3 rounded-2xl bg-sky-50/70 dark:bg-slate-800/60 border border-sky-100 dark:border-slate-700">
            <p className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
              Peserta Patungan ({participants.length} orang)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {participants.map((p) => (
                <span
                  key={p.id}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    p.isMe
                      ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white'
                      : 'bg-white dark:bg-slate-900 border border-pink-200 dark:border-slate-600 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {p.name}
                  {!p.isMe && (
                    <button
                      type="button"
                      onClick={() => handleRemoveFriend(p.id)}
                      aria-label={`Hapus ${p.name}`}
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newFriendName}
                onChange={(e) => setNewFriendName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddFriend();
                  }
                }}
                placeholder="Nama teman (cth: Budi)"
                className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <button
                type="button"
                onClick={handleAddFriend}
                className="h-9 px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </button>
            </div>
          </div>

          {/* Equal mode total vs Item mode line items */}
          {splitMode === 'equal' ? (
            <input
              type="text"
              inputMode="numeric"
              required
              value={totalStr}
              onChange={(e) => setTotalStr(e.target.value.replace(/\D/g, ''))}
              placeholder="Subtotal / Total tagihan (Rp)"
              className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num"
            />
          ) : (
            <div className="space-y-2.5 p-3 rounded-2xl bg-pink-50/60 dark:bg-pink-950/20 border border-pink-100 dark:border-pink-900/40">
              <p className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                Rincian Item Struk ({items.length})
              </p>

              {items.length > 0 && (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                  {items.map((it) => (
                    <div
                      key={it.id}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-pink-100 dark:border-slate-800 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {it.name}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-num text-xs font-extrabold text-pink-600 dark:text-pink-300">
                            {formatRupiah(it.price)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                            aria-label="Hapus item"
                            className="text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {participants.map((p) => {
                          const active = it.assignedIds.includes(p.id);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => toggleItemAssignee(it.id, p.id)}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer transition ${
                                active
                                  ? 'bg-sky-500 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {p.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-12 gap-1.5">
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="Nama menu / barang"
                  className="col-span-6 h-9 px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  value={newItemPrice}
                  onChange={(e) => setNewItemPrice(e.target.value.replace(/\D/g, ''))}
                  placeholder="Harga"
                  className="col-span-4 h-9 px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-num"
                />
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="col-span-2 h-9 rounded-xl bg-pink-500 text-white text-xs font-bold flex items-center justify-center cursor-pointer"
                  aria-label="Tambah item"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Tax / Service Fee & Discount */}
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              inputMode="numeric"
              value={taxFeeStr}
              onChange={(e) => setTaxFeeStr(e.target.value.replace(/\D/g, ''))}
              placeholder="Pajak / Service (Rp)"
              className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num"
            />
            <input
              type="text"
              inputMode="numeric"
              value={discountStr}
              onChange={(e) => setDiscountStr(e.target.value.replace(/\D/g, ''))}
              placeholder="Diskon / Promo (Rp)"
              className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num"
            />
          </div>

          {/* Summary Breakdown */}
          <div className="rounded-2xl p-3.5 bg-gradient-to-br from-sky-100/80 via-white to-pink-100/80 dark:from-sky-950/40 dark:via-slate-800 dark:to-pink-950/40 border border-sky-200/70 dark:border-pink-900/40 space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold text-slate-800 dark:text-white border-b border-sky-200/60 dark:border-slate-700 pb-1.5">
              <span>Ringkasan Pembayaran</span>
              <span className="font-num text-sky-700 dark:text-sky-300">
                Total {formatRupiah(calculation.grandTotal)}
              </span>
            </div>
            <div className="space-y-1">
              {calculation.shares.map((s) => (
                <div key={s.id} className="flex items-center justify-between text-xs">
                  <span className={s.isMe ? 'font-extrabold text-pink-600 dark:text-pink-300' : 'text-slate-700 dark:text-slate-200'}>
                    {s.name}
                  </span>
                  <span className="font-num font-bold text-slate-900 dark:text-white">
                    {formatRupiah(s.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Piutang toggle when user has friends */}
          {friendShares.length > 0 && onAddReceivable && (
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40 cursor-pointer">
              <div className="min-w-0">
                <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                  Saya menalangi dulu (Catat Piutang)
                </p>
                <p className="text-[10px] text-emerald-700/80 dark:text-emerald-300/80">
                  Otomatis simpan porsi {friendShares.length} teman ke daftar Piutang
                </p>
              </div>
              <input
                type="checkbox"
                checked={saveFriendsAsReceivable}
                onChange={(e) => setSaveFriendsAsReceivable(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 shrink-0"
              />
            </label>
          )}

          {wallets.length > 0 && (
            <select
              value={walletId || wallets[0]?.id || ''}
              onChange={(e) => setWalletId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  Bayar pakai: {w.name} ({formatRupiah(w.balance)})
                </option>
              ))}
            </select>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              disabled={calculation.grandTotal <= 0}
              onClick={() => void handleCopyWhatsApp()}
              className="min-h-[44px] px-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <span>{copied ? '✅ Tersalin!' : 'Salin Teks WhatsApp'}</span>
            </button>
            <button
              type="submit"
              disabled={wallets.length === 0 || calculation.grandTotal <= 0}
              className="min-h-[44px] px-3 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold disabled:opacity-50 cursor-pointer shadow-md shadow-pink-500/20"
            >
              Simpan Bagian Saya ({formatRupiah(myShare)})
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
