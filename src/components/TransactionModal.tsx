import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Camera, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  CategoryItem,
  HouseholdMember,
  TransactionItem,
  TransactionType,
  WalletAccount,
} from '../types/tracker';
import { formatRupiah, getCurrentTimeHM, getTodayYMD } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';

export interface TxModalInitial {
  type?: TransactionType;
  walletId?: string;
  title?: string;
  amount?: number;
  categoryId?: string;
  date?: string;
}

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  wallets: WalletAccount[];
  categories: CategoryItem[];
  householdMembers?: HouseholdMember[];
  activeMemberName?: string;
  editingTx: TransactionItem | null;
  initial?: TxModalInitial | null;
  onSaveNew: (tx: Omit<TransactionItem, 'id'>) => void;
  onSaveEdit: (tx: TransactionItem) => void;
  onDelete: (txId: string) => void;
  onQuickAddWallet: (input: Omit<WalletAccount, 'id' | 'updatedAt'>) => WalletAccount;
  onSwitchToAiScan?: () => void;
}

const PRESET_AMOUNTS = [20000, 50000, 100000, 250000];

export function TransactionModal({
  open,
  onClose,
  wallets,
  categories,
  householdMembers = [],
  activeMemberName = 'Kamu',
  editingTx,
  initial,
  onSaveNew,
  onSaveEdit,
  onDelete,
  onQuickAddWallet,
  onSwitchToAiScan,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('cat_food');
  const [walletId, setWalletId] = useState('');
  const [toWalletId, setToWalletId] = useState('');
  const [date, setDate] = useState(getTodayYMD());
  const [notes, setNotes] = useState('');
  const [recordedBy, setRecordedBy] = useState(activeMemberName);
  const [error, setError] = useState<string | null>(null);

  // Quick wallet inline creation if user has 0 wallets
  const [showQuickWallet, setShowQuickWallet] = useState(false);
  const [quickWalletName, setQuickWalletName] = useState('');
  const [quickWalletBal, setQuickWalletBal] = useState('');

  useEffect(() => {
    if (!open) return;
    setError(null);
    setShowQuickWallet(false);
    if (editingTx) {
      setType(editingTx.type);
      setAmountStr(String(editingTx.amount));
      setTitle(editingTx.title);
      setCategoryId(editingTx.categoryId);
      setWalletId(editingTx.walletId);
      setToWalletId(editingTx.toWalletId || '');
      setDate(editingTx.date);
      setNotes(editingTx.notes || '');
      setRecordedBy(editingTx.recordedBy || activeMemberName);
      return;
    }
    const initType = initial?.type || 'expense';
    setType(initType);
    setAmountStr(initial?.amount ? String(initial.amount) : '');
    setTitle(initial?.title || '');
    setCategoryId(
      initial?.categoryId || (initType === 'income' ? 'cat_salary' : 'cat_food'),
    );
    setWalletId(initial?.walletId || wallets[0]?.id || '');
    setToWalletId(wallets[1]?.id || '');
    setDate(initial?.date || getTodayYMD());
    setNotes('');
    setRecordedBy(activeMemberName);
  }, [activeMemberName, editingTx, initial, open, wallets]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === (type === 'income' ? 'income' : 'expense')),
    [categories, type],
  );

  if (!open) return null;

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    setError(null);
    if (nextType === 'income') {
      const hasCat = categories.some((c) => c.id === categoryId && c.type === 'income');
      if (!hasCat) setCategoryId('cat_salary');
    } else if (nextType === 'expense') {
      const hasCat = categories.some((c) => c.id === categoryId && c.type === 'expense');
      if (!hasCat) setCategoryId('cat_food');
    }
  };

  const handleCreateQuickWallet = () => {
    const cleanName = quickWalletName.trim() || 'Dompet Utama';
    const created = onQuickAddWallet({
      name: cleanName,
      institution: cleanName,
      group: 'cash',
      balance: Number(quickWalletBal) || 0,
    });
    setWalletId(created.id);
    setShowQuickWallet(false);
    setQuickWalletName('');
    setQuickWalletBal('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const amount = Number(amountStr.replace(/[^0-9]/g, '')) || 0;
    if (amount <= 0) {
      setError('Masukkan nominal transaksi lebih dari Rp 0.');
      return;
    }
    if (!walletId) {
      setError('Pilih atau buat rekening sumber terlebih dahulu.');
      return;
    }
    if (type === 'transfer') {
      if (!toWalletId) {
        setError('Pilih rekening tujuan transfer.');
        return;
      }
      if (toWalletId === walletId) {
        setError('Rekening sumber dan rekening tujuan tidak boleh sama.');
        return;
      }
    }

    const catName = categories.find((c) => c.id === categoryId)?.name || 'Transaksi';
    const finalTitle =
      title.trim() || (type === 'transfer' ? 'Transfer Antar Rekening' : catName);

    const payload: Omit<TransactionItem, 'id'> = {
      type,
      amount,
      title: finalTitle,
      categoryId: type === 'transfer' ? 'transfer' : categoryId,
      walletId,
      toWalletId: type === 'transfer' ? toWalletId : undefined,
      date: date || getTodayYMD(),
      time: editingTx?.time || getCurrentTimeHM(),
      notes: notes.trim() || undefined,
      items: editingTx?.items,
      recordedBy: recordedBy || activeMemberName,
    };

    if (editingTx) {
      onSaveEdit({ ...payload, id: editingTx.id });
    } else {
      onSaveNew(payload);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-5 py-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {editingTx ? 'Edit Transaksi' : 'Catat Transaksi'}
          </h2>
          <div className="flex items-center gap-1.5">
            {!editingTx && onSwitchToAiScan && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToAiScan();
                }}
                className="min-h-[36px] px-3 rounded-xl bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-950 text-blue-600 dark:text-blue-400 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Scan Struk AI</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* 3 Tabs: Pengeluaran, Pemasukan, Transfer */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all ${
                type === 'expense'
                  ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Pengeluaran</span>
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all ${
                type === 'income'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>Pemasukan</span>
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('transfer')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all ${
                type === 'transfer'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Transfer</span>
            </button>
          </div>

          {/* Nominal */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Nominal (Rp)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                Rp
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0"
                className="w-full h-12 pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-lg font-bold font-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESET_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountStr(String(val))}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-[11px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums"
                >
                  {formatRupiah(val)}
                </button>
              ))}
            </div>
          </div>

          {/* Judul / Keterangan */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Deskripsi / Judul
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === 'transfer'
                  ? 'cth: Pindah dana belanja mingguan'
                  : type === 'income'
                    ? 'cth: Gaji bulanan, proyek desain'
                    : 'cth: Makan siang, isi bensin'
              }
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Kategori (untuk Pengeluaran / Pemasukan) */}
          {type !== 'transfer' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Kategori
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {filteredCategories.map((cat) => {
                  const selected = categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryId(cat.id)}
                      className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 transition-all ${
                        selected
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${cat.bgClass} ${cat.colorClass}`}
                      >
                        <CategoryIcon icon={cat.icon} emoji={cat.emoji} className="w-3.5 h-3.5" />
                      </span>
                      <span className="truncate">{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Rekening Sumber & Tujuan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {type === 'transfer' ? 'Dari Rekening' : type === 'income' ? 'Masuk ke Rekening' : 'Sumber Rekening'}
                </label>
                <button
                  type="button"
                  onClick={() => setShowQuickWallet((v) => !v)}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-0.5"
                >
                  <Plus className="w-3 h-3" />
                  <span>Tambah Cepat</span>
                </button>
              </div>
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {wallets.length === 0 ? (
                  <option value="">Belum ada rekening</option>
                ) : (
                  wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatRupiah(w.balance)})
                    </option>
                  ))
                )}
              </select>
            </div>

            {type === 'transfer' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Ke Rekening Tujuan
                </label>
                <select
                  value={toWalletId}
                  onChange={(e) => setToWalletId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Pilih tujuan...</option>
                  {wallets
                    .filter((w) => w.id !== walletId)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatRupiah(w.balance)})
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}
          </div>

          {type === 'transfer' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Tanggal Transfer
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          {/* Quick Wallet Box */}
          {showQuickWallet && (
            <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 space-y-2">
              <p className="text-xs font-semibold text-blue-900 dark:text-blue-200">
                Buat Rekening / Dompet Cepat
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={quickWalletName}
                  onChange={(e) => setQuickWalletName(e.target.value)}
                  placeholder="cth: Mandiri, GoPay, Tunai"
                  className="h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <input
                  type="number"
                  value={quickWalletBal}
                  onChange={(e) => setQuickWalletBal(e.target.value)}
                  placeholder="Saldo awal (Rp)"
                  className="h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={handleCreateQuickWallet}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
              >
                Simpan Rekening
              </button>
            </div>
          )}

          {/* Catatan */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Tambahkan detail singkat..."
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {householdMembers.length > 1 && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Dicatat Oleh (Anggota Keluarga)
              </label>
              <select
                value={recordedBy}
                onChange={(e) => setRecordedBy(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {householdMembers.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          {error && (
            <p className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2 pt-2">
            {editingTx && (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingTx.id);
                  onClose();
                }}
                className="min-h-[46px] px-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-100 dark:hover:bg-rose-950"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus</span>
              </button>
            )}
            <button
              type="submit"
              className="flex-1 min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm transition-colors"
            >
              {editingTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
