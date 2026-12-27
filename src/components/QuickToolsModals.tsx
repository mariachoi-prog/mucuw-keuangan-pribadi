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

interface SplitBillModalProps {
  open: boolean;
  onClose: () => void;
  wallets: WalletAccount[];
  onSaveShare: (tx: Omit<TransactionItem, 'id'>) => void;
}

export function SplitBillModal({ open, onClose, wallets, onSaveShare }: SplitBillModalProps) {
  const [title, setTitle] = useState('Makan Bareng');
  const [totalStr, setTotalStr] = useState('');
  const [peopleCount, setPeopleCount] = useState(2);
  const [extraFeeStr, setExtraFeeStr] = useState('');
  const [walletId, setWalletId] = useState(wallets[0]?.id || '');

  if (!open) return null;

  const subtotal = Number(totalStr.replace(/\D/g, '')) || 0;
  const extraFee = Number(extraFeeStr.replace(/\D/g, '')) || 0;
  const grandTotal = subtotal + extraFee;
  const perPerson = peopleCount > 0 ? Math.ceil(grandTotal / peopleCount) : 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const targetWallet = walletId || wallets[0]?.id;
    if (!targetWallet || perPerson <= 0) return;
    onSaveShare({
      type: 'expense',
      amount: perPerson,
      title: `Patungan: ${title.trim() || 'Makan Bareng'}`,
      categoryId: 'cat_food',
      walletId: targetWallet,
      date: getTodayYMD(),
      time: getCurrentTimeHM(),
      notes: `Total ${formatRupiah(grandTotal)} dibagi ${peopleCount} orang`,
    });
    setTotalStr('');
    setExtraFeeStr('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-pink-900/40 shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-pink-400 to-violet-500 text-white flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                Patungan (Split Bill)
              </h3>
              <p className="text-[11px] text-slate-500">Hitung bagianmu &amp; langsung catat</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup patungan"
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul (cth: Makan Ramen Bareng)"
            className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              inputMode="numeric"
              required
              value={totalStr}
              onChange={(e) => setTotalStr(e.target.value.replace(/\D/g, ''))}
              placeholder="Total tagihan (Rp)"
              className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num"
            />
            <input
              type="text"
              inputMode="numeric"
              value={extraFeeStr}
              onChange={(e) => setExtraFeeStr(e.target.value.replace(/\D/g, ''))}
              placeholder="Pajak / ongkir (opsional)"
              className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num"
            />
          </div>
          <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-sky-50/70 dark:bg-slate-800/60">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Jumlah orang
            </span>
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPeopleCount((c) => Math.max(2, c - 1))}
                className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 font-bold text-sm cursor-pointer"
              >
                -
              </button>
              <span className="font-num font-extrabold text-sm w-6 text-center">
                {peopleCount}
              </span>
              <button
                type="button"
                onClick={() => setPeopleCount((c) => Math.min(30, c + 1))}
                className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 font-bold text-sm cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="rounded-2xl p-3.5 bg-gradient-to-r from-sky-100/80 to-pink-100/80 dark:from-sky-950/40 dark:to-pink-950/40 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Bagian kamu (1/{peopleCount})
            </span>
            <span className="font-num text-lg font-extrabold text-pink-600 dark:text-pink-300">
              {formatRupiah(perPerson)}
            </span>
          </div>

          {wallets.length > 0 && (
            <select
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  Bayar pakai: {w.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="submit"
            disabled={wallets.length === 0 || perPerson <= 0}
            className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            Catat Bagian Saya ({formatRupiah(perPerson)})
          </button>
        </form>
      </div>
    </div>
  );
}
