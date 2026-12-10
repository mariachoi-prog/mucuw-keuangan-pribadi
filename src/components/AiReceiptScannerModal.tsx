import {
  Camera,
  CheckCircle2,
  ListPlus,
  Plus,
  ReceiptText,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  CategoryItem,
  ReceiptLineItem,
  TransactionItem,
  WalletAccount,
} from '../types/tracker';
import { formatRupiah, getCurrentTimeHM, getTodayYMD } from '../utils/format';
import { PawPrintIcon } from './PawAccent';

interface AiReceiptScannerModalProps {
  open: boolean;
  initialFile?: File | null;
  onClose: () => void;
  wallets: WalletAccount[];
  categories: CategoryItem[];
  onSaveTransaction: (tx: Omit<TransactionItem, 'id'>) => void;
  onQuickAddWallet: (input: Omit<WalletAccount, 'id' | 'updatedAt'>) => WalletAccount;
  onScanSuccessMarkOnboarding: () => void;
}

export function AiReceiptScannerModal({
  open,
  initialFile,
  onClose,
  wallets,
  categories,
  onSaveTransaction,
  onQuickAddWallet,
  onScanSuccessMarkOnboarding,
}: AiReceiptScannerModalProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Editable form fields
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [merchant, setMerchant] = useState('');
  const [categoryId, setCategoryId] = useState('cat_shopping');
  const [walletId, setWalletId] = useState(wallets[0]?.id || '');
  const [date, setDate] = useState(getTodayYMD());
  const [time, setTime] = useState(getCurrentTimeHM());
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<ReceiptLineItem[]>([]);

  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletBalance, setNewWalletBalance] = useState('');
  const [showNewWallet, setShowNewWallet] = useState(false);

  const loadPreviewFile = (file: File) => {
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setError('Gagal membaca file gambar.');
        return;
      }
      setPreviewUrl(reader.result);
      const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      if (!merchant && cleanName && !/^img|pxl|dsc|wa/i.test(cleanName)) {
        setMerchant(cleanName.slice(0, 50));
      }
      onScanSuccessMarkOnboarding();
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (!open) {
      setPreviewUrl(null);
      setError(null);
      setItems([]);
      setShowNewWallet(false);
      setAmountStr('');
      setMerchant('');
      setNotes('');
      return;
    }
    setWalletId(wallets[0]?.id || '');
    setDate(getTodayYMD());
    setTime(getCurrentTimeHM());
    if (initialFile) {
      loadPreviewFile(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFile]);

  useEffect(() => {
    if (open && !walletId && wallets.length > 0) {
      setWalletId(wallets[0].id);
    }
  }, [open, walletId, wallets]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === txType),
    [categories, txType],
  );

  const itemsTotal = useMemo(
    () => items.reduce((s, it) => s + (Number(it.price) || 0), 0),
    [items],
  );

  if (!open) return null;

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) loadPreviewFile(file);
  };

  const handleItemChange = (index: number, patch: Partial<ReceiptLineItem>) => {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountStr.replace(/[^0-9]/g, '')) || itemsTotal;
    if (numericAmount <= 0) {
      setError('Nominal harus lebih dari Rp 0.');
      return;
    }
    let chosenWalletId = walletId;
    if (!chosenWalletId) {
      const created = onQuickAddWallet({
        name: 'Dompet Utama',
        institution: 'Tunai',
        group: 'cash',
        balance: 0,
      });
      chosenWalletId = created.id;
    }

    const cleanItems = items
      .filter((it) => it.name.trim())
      .map((it) => ({
        name: it.name.trim(),
        qty: Math.max(1, Number(it.qty) || 1),
        price: Math.max(0, Math.round(Number(it.price) || 0)),
      }));

    onSaveTransaction({
      type: txType,
      amount: numericAmount,
      title: merchant.trim() || 'Transaksi Struk',
      categoryId,
      walletId: chosenWalletId,
      date: date || getTodayYMD(),
      time: time || getCurrentTimeHM(),
      notes: notes.trim() || undefined,
      items: cleanItems.length > 0 ? cleanItems : undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <ReceiptText className="w-5 h-5 text-blue-600" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Catat Struk Rinci & Bukti Bayar
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Upload / Camera Picker */}
          <div className="grid grid-cols-2 gap-2.5">
            <label className="cursor-pointer min-h-[46px] px-3 py-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center justify-center gap-2 hover:bg-sky-100 dark:hover:bg-sky-900/60">
              <Upload className="w-4 h-4" />
              <span>Upload Galeri</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileInputChange}
                className="hidden"
              />
            </label>
            <label className="cursor-pointer min-h-[46px] px-3 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-pink-500/20">
              <Camera className="w-4 h-4" />
              <span>Ambil Foto Kamera</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileInputChange}
                className="hidden"
              />
            </label>
          </div>

          {previewUrl && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <img
                src={previewUrl}
                alt="Foto struk atau bukti bayar"
                className="w-20 h-20 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Foto struk terpasang sebagai referensi</span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Catat merchant, nominal, dan rincian item di bawah lalu simpan ke Firestore.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setTxType('expense');
                  if (!categories.some((c) => c.id === categoryId && c.type === 'expense')) {
                    setCategoryId('cat_shopping');
                  }
                }}
                className={`h-9 rounded-lg text-xs font-bold ${
                  txType === 'expense'
                    ? 'bg-white dark:bg-slate-900 text-rose-600 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => {
                  setTxType('income');
                  if (!categories.some((c) => c.id === categoryId && c.type === 'income')) {
                    setCategoryId('cat_freelance');
                  }
                }}
                className={`h-9 rounded-lg text-xs font-bold ${
                  txType === 'income'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Pemasukan
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Total Nominal (Rp)
                  </label>
                  {itemsTotal > 0 && (
                    <button
                      type="button"
                      onClick={() => setAmountStr(String(itemsTotal))}
                      className="text-[10px] font-bold text-blue-600 hover:underline"
                    >
                      Pakai total item ({formatRupiah(itemsTotal)})
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  required
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  placeholder="cth: 45000"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold font-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Merchant / Judul
                </label>
                <input
                  type="text"
                  required
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  placeholder="cth: Indomaret / Kopi Kenangan"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Kategori
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  {filteredCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.emoji ? `${c.emoji} ` : ''}
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Pilih Rekening / Dompet ({wallets.length} tersedia)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewWallet((v) => !v)}
                    className="text-[11px] font-bold text-pink-600 dark:text-pink-400 inline-flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Baru</span>
                  </button>
                </div>
                {wallets.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 p-2.5 rounded-xl bg-sky-50/70 dark:bg-slate-800 border border-sky-100 dark:border-slate-700">
                    Otomatis membuat Dompet Utama saat disimpan, atau klik &quot;+ Baru&quot;.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {wallets.map((w) => {
                      const active = walletId === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setWalletId(w.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                            active
                              ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white border-transparent shadow-xs'
                              : 'bg-sky-50/60 dark:bg-slate-800 border-sky-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-pink-300'
                          }`}
                        >
                          {w.name} ({formatRupiah(w.balance)})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {showNewWallet && (
              <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newWalletName}
                    onChange={(e) => setNewWalletName(e.target.value)}
                    placeholder="Nama rekening"
                    className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <input
                    type="number"
                    value={newWalletBalance}
                    onChange={(e) => setNewWalletBalance(e.target.value)}
                    placeholder="Saldo awal"
                    className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-num"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const created = onQuickAddWallet({
                      name: newWalletName.trim() || 'Dompet Baru',
                      institution: newWalletName.trim() || 'Rekening',
                      group: 'bank',
                      balance: Number(newWalletBalance) || 0,
                    });
                    setWalletId(created.id);
                    setShowNewWallet(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                >
                  Simpan Rekening
                </button>
              </div>
            )}

            {/* Rincian Itemized Receipt Items */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                  <ListPlus className="w-3.5 h-3.5 text-blue-600" />
                  <span>Rincian Barang ({items.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => setItems((prev) => [...prev, { name: '', qty: 1, price: 0 }])}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-0.5"
                >
                  <Plus className="w-3 h-3" />
                  <span>Tambah Item</span>
                </button>
              </div>

              {items.length === 0 ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Opsional: klik &quot;Tambah Item&quot; untuk mencatat daftar barang pada struk atau kasir POS.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {items.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => handleItemChange(idx, { name: e.target.value })}
                        placeholder="Nama barang"
                        className="col-span-6 h-8 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                      <input
                        type="number"
                        min={1}
                        value={item.qty || 1}
                        onChange={(e) =>
                          handleItemChange(idx, { qty: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="col-span-2 h-8 px-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-num text-center"
                      />
                      <input
                        type="number"
                        min={0}
                        value={item.price}
                        onChange={(e) =>
                          handleItemChange(idx, { price: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="col-span-3 h-8 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-num"
                      />
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Hapus item"
                        className="col-span-1 h-8 flex items-center justify-center text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Waktu
                </label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Catatan Tambahan
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan struk atau berita transfer..."
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs resize-none"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-sm font-bold shadow-md shadow-pink-500/20 inline-flex items-center justify-center gap-2 transition-all"
            >
              <PawPrintIcon className="w-4 h-4 text-white" />
              <span>Simpan Transaksi ke Firestore</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
