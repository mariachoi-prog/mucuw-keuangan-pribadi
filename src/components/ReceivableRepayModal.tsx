import { CheckCircle2, HandCoins, Wallet, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DebtRecord, WalletAccount } from '../types/tracker';
import { formatRupiah, formatShortDate, getTodayYMD } from '../utils/format';

interface ReceivableRepayModalProps {
  receivable: DebtRecord | null;
  wallets: WalletAccount[];
  onClose: () => void;
  onConfirm: (
    debtId: string,
    amount: number,
    walletId?: string,
    date?: string,
    notes?: string,
  ) => void;
}

export function ReceivableRepayModal({
  receivable,
  wallets,
  onClose,
  onConfirm,
}: ReceivableRepayModalProps) {
  const [mode, setMode] = useState<'full' | 'partial'>('full');
  const [amountStr, setAmountStr] = useState('');
  const [walletId, setWalletId] = useState('');
  const [date, setDate] = useState(getTodayYMD());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!receivable) return;
    setMode('full');
    setAmountStr(String(receivable.remainingAmount));
    setWalletId(wallets[0]?.id || '');
    setDate(getTodayYMD());
    setNotes('');
    setError(null);
  }, [receivable, wallets]);

  if (!receivable) return null;

  const handleModeChange = (next: 'full' | 'partial') => {
    setMode(next);
    setError(null);
    if (next === 'full') {
      setAmountStr(String(receivable.remainingAmount));
    } else if (Number(amountStr) >= receivable.remainingAmount) {
      setAmountStr('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const amount =
      mode === 'full'
        ? receivable.remainingAmount
        : Number(amountStr.replace(/[^0-9]/g, '')) || 0;
    if (amount <= 0) {
      setError('Masukkan nominal pembayaran lebih dari Rp 0.');
      return;
    }
    if (amount > receivable.remainingAmount) {
      setError(`Nominal melebihi sisa piutang (${formatRupiah(receivable.remainingAmount)}).`);
      return;
    }
    onConfirm(receivable.id, amount, walletId || undefined, date || getTodayYMD(), notes);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-5 py-4 bg-gradient-to-r from-indigo-50/95 via-white/95 to-emerald-50/95 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 backdrop-blur-md border-b border-indigo-100/80 dark:border-slate-800">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2 min-w-0">
            <HandCoins className="w-5 h-5 text-indigo-500 shrink-0" />
            <span className="truncate">Terima Bayaran Piutang</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal pelunasan piutang"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-indigo-50 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-indigo-50/90 to-sky-50/90 dark:from-indigo-950/40 dark:to-sky-950/40 border border-indigo-200/70 dark:border-indigo-800/70 space-y-1">
            <p className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
              Peminjam: {receivable.counterparty}
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {receivable.title}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                {receivable.dueDate
                  ? `Jatuh tempo ${formatShortDate(receivable.dueDate)}`
                  : 'Tanpa jatuh tempo'}
              </span>
              <span className="font-extrabold font-num text-indigo-700 dark:text-indigo-300">
                Sisa {formatRupiah(receivable.remainingAmount)}
              </span>
            </div>
          </div>

          {/* Mode Toggle: Lunas Penuh vs Cicil Sebagian */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-sky-50/80 dark:bg-slate-800 border border-sky-100 dark:border-slate-700">
            <button
              type="button"
              onClick={() => handleModeChange('full')}
              className={`min-h-[40px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                mode === 'full'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Lunas Penuh</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('partial')}
              className={`min-h-[40px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                mode === 'partial'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <HandCoins className="w-3.5 h-3.5" />
              <span>Cicil Sebagian</span>
            </button>
          </div>

          {/* Nominal */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Nominal Diterima (Rp)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-emerald-600">
                Rp
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={receivable.remainingAmount}
                disabled={mode === 'full'}
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0"
                className="w-full h-12 pl-10 pr-4 rounded-2xl bg-sky-50/40 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-lg font-bold font-num text-slate-900 dark:text-white disabled:opacity-75 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
            {mode === 'partial' && receivable.remainingAmount > 1 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setAmountStr(String(Math.round(receivable.remainingAmount / 2)))}
                  className="px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-slate-800 border border-indigo-100 dark:border-slate-700 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 font-num"
                >
                  50% ({formatRupiah(Math.round(receivable.remainingAmount / 2))})
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange('full')}
                  className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-slate-800 border border-emerald-100 dark:border-slate-700 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 font-num"
                >
                  Lunas ({formatRupiah(receivable.remainingAmount)})
                </button>
              </div>
            )}
          </div>

          {/* Dompet Tujuan */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-emerald-500" />
              <span>Dompet Tujuan (Uang Masuk Ke)</span>
            </label>
            <select
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="w-full h-11 px-3 rounded-2xl bg-sky-50/40 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({formatRupiah(w.balance)})
                </option>
              ))}
              <option value="">Perbarui sisa piutang saja (tanpa ubah saldo dompet)</option>
            </select>
          </div>

          {/* Tanggal & Catatan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Tanggal Diterima
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 px-3 rounded-2xl bg-sky-50/40 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="cth: transfer balik BCA"
                className="w-full h-11 px-3.5 rounded-2xl bg-sky-50/40 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-emerald-800 dark:text-emerald-200 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/70 rounded-2xl p-3">
            Saldo dompet tujuan bertambah &amp; sisa piutang otomatis berkurang,{' '}
            <strong>tidak dihitung ganda sebagai Pemasukan bulanan</strong>.
          </p>

          {error && (
            <p className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-600 hover:to-sky-600 text-white text-sm font-bold shadow-md shadow-emerald-500/20 inline-flex items-center justify-center gap-2 transition-all"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{mode === 'full' ? 'Tandai Lunas & Catat' : 'Simpan Cicilan Masuk'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
