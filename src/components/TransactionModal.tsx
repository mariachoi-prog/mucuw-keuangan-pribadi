import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Camera,
  CheckCircle2,
  HandCoins,
  Landmark,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { WALLET_PRESETS } from '../data/defaults';
import {
  CategoryItem,
  DebtRecord,
  HouseholdMember,
  TransactionItem,
  TransactionType,
  WalletAccount,
  WalletGroup,
} from '../types/tracker';
import { formatRupiah, getCurrentTimeHM, getTodayYMD } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';
import { PawPrintIcon } from './PawAccent';

type TransferSubMode = 'bank' | 'withdraw_cash' | 'deposit_cash';

export interface TxModalInitial {
  type?: TransactionType;
  transferMode?: TransferSubMode;
  walletId?: string;
  title?: string;
  amount?: number;
  categoryId?: string;
  date?: string;
  counterparty?: string;
  dueDate?: string;
}

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  wallets: WalletAccount[];
  categories: CategoryItem[];
  householdMembers?: HouseholdMember[];
  activeMemberName?: string;
  existingReceivables?: DebtRecord[];
  editingTx: TransactionItem | null;
  initial?: TxModalInitial | null;
  onSaveNew: (tx: Omit<TransactionItem, 'id'>) => void;
  onSaveBatch?: (txs: Omit<TransactionItem, 'id'>[]) => void;
  onSaveEdit: (tx: TransactionItem) => void;
  onDelete: (txId: string) => void;
  onQuickAddWallet: (input: Omit<WalletAccount, 'id' | 'updatedAt'>) => WalletAccount;
  onSwitchToAiScan?: () => void;
  onQuickRepayReceivable?: (debt: DebtRecord) => void;
  onNotify?: (message: string) => void;
}

const PRESET_AMOUNTS = [20000, 50000, 100000, 250000];
const ADMIN_FEE_PRESETS = [2500, 4000, 6500, 10000];

function isCashWallet(wallet: WalletAccount): boolean {
  return wallet.group === 'cash' || /\b(cash|tunai)\b/i.test(wallet.name);
}

export function TransactionModal({
  open,
  onClose,
  wallets,
  categories,
  householdMembers = [],
  activeMemberName = 'Kamu',
  existingReceivables = [],
  editingTx,
  initial,
  onSaveNew,
  onSaveBatch,
  onSaveEdit,
  onDelete,
  onQuickAddWallet,
  onSwitchToAiScan,
  onQuickRepayReceivable,
  onNotify,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [transferMode, setTransferMode] = useState<TransferSubMode>('bank');
  const [adminFeeStr, setAdminFeeStr] = useState('');
  const [autoCreatedCashNotice, setAutoCreatedCashNotice] = useState(false);
  const [amountStr, setAmountStr] = useState('');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('cat_food');
  const [walletId, setWalletId] = useState('');
  const [toWalletId, setToWalletId] = useState('');
  const [date, setDate] = useState(getTodayYMD());
  const [notes, setNotes] = useState('');
  const [counterparty, setCounterparty] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [recordedBy, setRecordedBy] = useState(activeMemberName);
  const [error, setError] = useState<string | null>(null);

  // Quick wallet inline creation
  const [showQuickWallet, setShowQuickWallet] = useState(false);
  const [quickWalletName, setQuickWalletName] = useState('');
  const [quickWalletInst, setQuickWalletInst] = useState('');
  const [quickWalletGroup, setQuickWalletGroup] = useState<WalletGroup>('bank');
  const [quickWalletBal, setQuickWalletBal] = useState('');

  const wasOpenRef = useRef(false);
  const createdCashRef = useRef<WalletAccount | null>(null);

  // Initialize form ONLY when modal opens (or editingTx changes), so adding a quick wallet won't clear typed inputs
  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    const justOpened = !wasOpenRef.current;
    wasOpenRef.current = true;
    if (!justOpened && !editingTx) return;

    setError(null);
    setShowQuickWallet(false);
    setAdminFeeStr('');
    setAutoCreatedCashNotice(false);
    if (editingTx) {
      setType(editingTx.type);
      if (editingTx.type === 'transfer') {
        const src = wallets.find((w) => w.id === editingTx.walletId);
        const dst = wallets.find((w) => w.id === editingTx.toWalletId);
        if (dst && isCashWallet(dst)) setTransferMode('withdraw_cash');
        else if (src && isCashWallet(src)) setTransferMode('deposit_cash');
        else setTransferMode('bank');
      } else {
        setTransferMode('bank');
      }
      setAmountStr(String(editingTx.amount));
      setTitle(editingTx.title);
      setCategoryId(editingTx.categoryId);
      setWalletId(editingTx.walletId);
      setToWalletId(editingTx.toWalletId || '');
      setDate(editingTx.date);
      setNotes(editingTx.notes || '');
      const linked = editingTx.debtId
        ? existingReceivables.find((d) => d.id === editingTx.debtId)
        : undefined;
      setCounterparty(editingTx.counterparty || linked?.counterparty || '');
      setDueDate(editingTx.dueDate || linked?.dueDate || '');
      setRecordedBy(editingTx.recordedBy || activeMemberName);
      return;
    }
    const initType = initial?.type || 'expense';
    setType(initType);
    setTransferMode(initial?.transferMode || 'bank');
    setAmountStr(initial?.amount ? String(initial.amount) : '');
    setTitle(initial?.title || '');
    setCategoryId(
      initial?.categoryId || (initType === 'income' ? 'cat_salary' : 'cat_food'),
    );
    setWalletId(initial?.walletId || wallets[0]?.id || '');
    setToWalletId(wallets[1]?.id || '');
    setDate(initial?.date || getTodayYMD());
    setNotes('');
    setCounterparty(initial?.counterparty || '');
    setDueDate(initial?.dueDate || '');
    setRecordedBy(activeMemberName);
  }, [activeMemberName, editingTx, existingReceivables, initial, open, wallets]);

  // Clear local newly-created cash ref once it arrives via wallets prop (or modal closes)
  useEffect(() => {
    if (!open) {
      createdCashRef.current = null;
      return;
    }
    if (createdCashRef.current && wallets.some((w) => w.id === createdCashRef.current?.id)) {
      createdCashRef.current = null;
    }
  }, [open, wallets]);

  // Ensure walletId auto-fills if wallets arrive asynchronously while empty
  useEffect(() => {
    if (!open) return;
    if (!walletId && wallets.length > 0) {
      setWalletId(wallets[0].id);
    }
    if (type === 'transfer' && !toWalletId && wallets.length > 1) {
      const alt = wallets.find((w) => w.id !== (walletId || wallets[0]?.id));
      if (alt) setToWalletId(alt.id);
    }
  }, [open, type, walletId, toWalletId, wallets]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === (type === 'income' ? 'income' : 'expense')),
    [categories, type],
  );

  const borrowerSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    existingReceivables.forEach((d) => {
      const name = (d.counterparty || '').trim();
      const key = name.toLowerCase();
      if (name && !seen.has(key)) {
        seen.add(key);
        list.push(name);
      }
    });
    return list.slice(0, 8);
  }, [existingReceivables]);

  const linkedReceivable = useMemo(() => {
    if (!editingTx?.debtId) return null;
    return existingReceivables.find((d) => d.id === editingTx.debtId) || null;
  }, [editingTx, existingReceivables]);

  if (!open) return null;

  // Combine props wallets + just-created Cash / Tunai wallet so selection renders without flicker
  const effectiveWallets =
    createdCashRef.current && !wallets.some((w) => w.id === createdCashRef.current?.id)
      ? [...wallets, createdCashRef.current]
      : wallets;

  const ensureCashWallet = (): WalletAccount => {
    const existing = effectiveWallets.find((w) => isCashWallet(w));
    if (existing) {
      setAutoCreatedCashNotice(false);
      return existing;
    }
    const created = onQuickAddWallet({
      name: 'Cash / Tunai',
      institution: 'Uang Tunai',
      group: 'cash',
      balance: 0,
    });
    createdCashRef.current = created;
    setAutoCreatedCashNotice(true);
    return created;
  };

  const handleTransferModeSwitch = (nextMode: TransferSubMode) => {
    setTransferMode(nextMode);
    setError(null);
    if (nextMode === 'bank') {
      setAutoCreatedCashNotice(false);
      return;
    }
    const cashWallet = ensureCashWallet();
    const firstNonCash = effectiveWallets.find((w) => w.id !== cashWallet.id);
    if (nextMode === 'withdraw_cash') {
      setToWalletId(cashWallet.id);
      if (!walletId || walletId === cashWallet.id) {
        if (firstNonCash) setWalletId(firstNonCash.id);
      }
    } else if (nextMode === 'deposit_cash') {
      setWalletId(cashWallet.id);
      if (!toWalletId || toWalletId === cashWallet.id) {
        if (firstNonCash) setToWalletId(firstNonCash.id);
      }
    }
  };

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
      institution: quickWalletInst.trim() || cleanName,
      group: quickWalletGroup,
      balance: Number(quickWalletBal) || 0,
    });
    setWalletId(created.id);
    setShowQuickWallet(false);
    setQuickWalletName('');
    setQuickWalletInst('');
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

    if (type === 'receivable' && !counterparty.trim()) {
      setError('Masukkan nama peminjam terlebih dahulu (contoh: Arifah).');
      return;
    }

    const adminFee =
      type === 'transfer' && !editingTx
        ? Number(adminFeeStr.replace(/[^0-9]/g, '')) || 0
        : 0;
    const catName = categories.find((c) => c.id === categoryId)?.name || 'Transaksi';
    const cleanBorrower = counterparty.trim();
    const toWalletName =
      effectiveWallets.find((w) => w.id === toWalletId)?.name || 'Rekening Tujuan';
    const defaultTransferTitle =
      transferMode === 'withdraw_cash'
        ? 'Tarik / Tukar Cash'
        : transferMode === 'deposit_cash'
          ? `Setor Cash ke ${toWalletName}`
          : 'Transfer Antar Rekening';
    const finalTitle =
      type === 'receivable'
        ? title.trim() || notes.trim() || `Piutang ke ${cleanBorrower}`
        : type === 'receivable_payment'
          ? title.trim() || `Pelunasan Piutang: ${cleanBorrower || 'Teman'}`
          : title.trim() || (type === 'transfer' ? defaultTransferTitle : catName);

    const payload: Omit<TransactionItem, 'id'> = {
      type,
      amount,
      title: finalTitle,
      categoryId:
        type === 'transfer'
          ? 'transfer'
          : type === 'receivable'
            ? 'receivable'
            : type === 'receivable_payment'
              ? 'receivable_payment'
              : categoryId,
      walletId,
      toWalletId: type === 'transfer' ? toWalletId : undefined,
      date: date || getTodayYMD(),
      time: editingTx?.time || getCurrentTimeHM(),
      notes: notes.trim() || undefined,
      items: editingTx?.items,
      recordedBy: recordedBy || activeMemberName,
      debtId: editingTx?.debtId,
      counterparty:
        type === 'receivable' || type === 'receivable_payment'
          ? cleanBorrower || undefined
          : undefined,
      dueDate: type === 'receivable' ? dueDate || undefined : undefined,
    };

    if (editingTx) {
      onSaveEdit({ ...payload, id: editingTx.id });
    } else if (type === 'transfer' && adminFee > 0) {
      const feeTx: Omit<TransactionItem, 'id'> = {
        type: 'expense',
        amount: adminFee,
        title: `Biaya Admin · ${finalTitle}`,
        categoryId: 'cat_admin_fee',
        walletId,
        date: payload.date,
        time: payload.time,
        notes: notes.trim()
          ? `Biaya admin ${defaultTransferTitle.toLowerCase()} (${notes.trim()})`
          : `Biaya admin ${defaultTransferTitle.toLowerCase()}`,
        recordedBy: payload.recordedBy,
      };
      if (onSaveBatch) {
        onSaveBatch([payload, feeTx]);
      } else {
        onSaveNew(payload);
        onSaveNew(feeTx);
      }
      onNotify?.(
        `${finalTitle} (${formatRupiah(amount)}) + Biaya Admin (${formatRupiah(adminFee)}) berhasil dicatat!`,
      );
    } else {
      onSaveNew(payload);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-pink-100 dark:border-slate-800 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-5 py-4 bg-gradient-to-r from-sky-50/95 via-white/95 to-pink-50/95 dark:from-slate-900/95 dark:via-slate-900/95 dark:to-slate-900/95 backdrop-blur-md border-b border-pink-100/80 dark:border-slate-800">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <PawPrintIcon className="w-5 h-5 text-pink-500" />
            <span>{editingTx ? 'Edit Transaksi' : 'Catat Transaksi'}</span>
          </h2>
          <div className="flex items-center gap-1.5">
            {!editingTx && onSwitchToAiScan && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToAiScan();
                }}
                className="min-h-[36px] px-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-950 text-sky-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors border border-sky-200/80 dark:border-sky-800"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Scan Struk AI</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-pink-50 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* 4 Tabs: Pengeluaran, Pemasukan, Transfer, Piutang */}
          {editingTx?.type === 'receivable_payment' ? (
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Pelunasan Piutang Masuk (tidak dihitung sebagai Pemasukan gaji/bulanan)</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl bg-sky-50/80 dark:bg-slate-800 border border-sky-100 dark:border-slate-700">
              <button
                type="button"
                onClick={() => handleTypeSwitch('expense')}
                className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all ${
                  type === 'expense'
                    ? 'bg-white dark:bg-slate-900 text-pink-600 dark:text-pink-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                <span>Pengeluaran</span>
              </button>
              <button
                type="button"
                onClick={() => handleTypeSwitch('income')}
                className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all ${
                  type === 'income'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
                <span>Pemasukan</span>
              </button>
              <button
                type="button"
                onClick={() => handleTypeSwitch('transfer')}
                className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all ${
                  type === 'transfer'
                    ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                <span>Transfer</span>
              </button>
              <button
                type="button"
                onClick={() => handleTypeSwitch('receivable')}
                className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all ${
                  type === 'receivable'
                    ? 'bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-950/70 dark:to-purple-950/70 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-300/80 dark:ring-indigo-700 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <HandCoins className="w-3.5 h-3.5 shrink-0" />
                <span>Piutang</span>
              </button>
            </div>
          )}

          {/* 3 Pill Pintasan di Tab Transfer: Antar Bank / E-Wallet, Tarik / Tukar Cash, Setor Cash */}
          {type === 'transfer' && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleTransferModeSwitch('bank')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-full border text-[11px] font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    transferMode === 'bank'
                      ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white border-transparent shadow-sm'
                      : 'bg-white dark:bg-slate-800 border-sky-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-400'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                  <span>Antar Bank / E-Wallet</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTransferModeSwitch('withdraw_cash')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-full border text-[11px] font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    transferMode === 'withdraw_cash'
                      ? 'bg-gradient-to-r from-pink-500 to-sky-500 text-white border-transparent shadow-sm'
                      : 'bg-white dark:bg-slate-800 border-pink-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-pink-400'
                  }`}
                >
                  <Banknote className="w-3.5 h-3.5 shrink-0" />
                  <span>Tarik / Tukar Cash</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTransferModeSwitch('deposit_cash')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-full border text-[11px] font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    transferMode === 'deposit_cash'
                      ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white border-transparent shadow-sm'
                      : 'bg-white dark:bg-slate-800 border-emerald-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
                  }`}
                >
                  <Landmark className="w-3.5 h-3.5 shrink-0" />
                  <span>Setor Cash</span>
                </button>
              </div>
              {autoCreatedCashNotice && (
                <div className="px-3 py-2 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Dompet <strong>Cash / Tunai</strong> otomatis dibuat dengan saldo awal Rp 0 dan langsung dipilih.
                </div>
              )}
            </div>
          )}

          {/* Nominal */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Nominal (Rp)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-pink-500">
                Rp
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0"
                className="w-full h-12 pl-10 pr-4 rounded-2xl bg-sky-50/40 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-lg font-bold font-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESET_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountStr(String(val))}
                  className="px-2.5 py-1 rounded-xl bg-sky-50 dark:bg-slate-800 hover:bg-pink-50 dark:hover:bg-pink-950/40 border border-sky-100 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums"
                >
                  {formatRupiah(val)}
                </button>
              ))}
            </div>
          </div>

          {/* Khusus Piutang: Nama Peminjam + Info Kekayaan Bersih */}
          {type === 'receivable' && (
            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-gradient-to-r from-indigo-50/90 via-purple-50/80 to-sky-50/90 dark:from-indigo-950/45 dark:via-purple-950/35 dark:to-sky-950/45 border border-indigo-200/80 dark:border-indigo-800/70 text-[11px] leading-relaxed text-indigo-800 dark:text-indigo-200">
                <strong>Catatan Piutang Cerdas:</strong> Saldo dompet sumber berkurang,{' '}
                <strong>tidak dihitung sebagai Pengeluaran</strong>, dan otomatis masuk ke{' '}
                <strong>Aset Piutang</strong> agar Kekayaan Bersih tetap utuh.
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Nama Peminjam <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  list="mucuw-borrower-list"
                  value={counterparty}
                  onChange={(e) => setCounterparty(e.target.value)}
                  placeholder="Contoh: Arifah"
                  required
                  className="w-full h-11 px-3.5 rounded-2xl bg-indigo-50/40 dark:bg-slate-800 border border-indigo-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
                {borrowerSuggestions.length > 0 && (
                  <>
                    <datalist id="mucuw-borrower-list">
                      {borrowerSuggestions.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {borrowerSuggestions.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setCounterparty(name)}
                          className={`px-2.5 py-1 rounded-xl border text-[11px] font-semibold transition-colors ${
                            counterparty.trim().toLowerCase() === name.toLowerCase()
                              ? 'bg-indigo-100 dark:bg-indigo-950 border-indigo-400 text-indigo-700 dark:text-indigo-300'
                              : 'bg-white dark:bg-slate-800 border-indigo-100 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-300'
                          }`}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {editingTx && linkedReceivable && linkedReceivable.remainingAmount > 0 && onQuickRepayReceivable && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onQuickRepayReceivable(linkedReceivable);
                  }}
                  className="w-full min-h-[42px] px-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-emerald-100 transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Tandai Lunas / Terima Bayaran (Sisa {formatRupiah(linkedReceivable.remainingAmount)})
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Judul / Keterangan */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              {type === 'receivable' ? 'Deskripsi / Catatan (Opsional)' : 'Deskripsi / Judul'}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === 'receivable'
                  ? 'cth: pinjem uang buat makan'
                  : type === 'receivable_payment'
                    ? 'cth: pelunasan pinjaman'
                    : type === 'transfer'
                      ? transferMode === 'withdraw_cash'
                        ? 'cth: Tarik tunai ATM / tukar cash di konter'
                        : transferMode === 'deposit_cash'
                          ? 'cth: Setor tunai ke rekening bank'
                          : 'cth: Pindah dana belanja mingguan'
                      : type === 'income'
                        ? 'cth: Gaji bulanan, proyek desain'
                        : 'cth: Makan siang, isi bensin'
              }
              className="w-full h-11 px-3.5 rounded-2xl bg-sky-50/40 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-pink-400"
            />
          </div>

          {/* Kategori (untuk Pengeluaran / Pemasukan) */}
          {(type === 'expense' || type === 'income') && (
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
                      className={`min-h-[42px] px-2.5 py-2 rounded-2xl border text-left text-xs font-semibold flex items-center gap-2 transition-all ${
                        selected
                          ? 'border-pink-400 bg-gradient-to-r from-sky-50 to-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:bg-sky-50/50 dark:hover:bg-slate-800'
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
                {type === 'expense' && (
                  <button
                    type="button"
                    onClick={() => handleTypeSwitch('receivable')}
                    className="min-h-[42px] px-2.5 py-2 rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-gradient-to-r from-indigo-50/80 to-purple-50/80 dark:from-indigo-950/40 dark:to-purple-950/40 text-left text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-2 hover:border-indigo-400 transition-all"
                  >
                    <span className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 bg-indigo-100 dark:bg-indigo-900/70 text-sm">
                      🤝
                    </span>
                    <span className="truncate">Piutang / Pinjaman</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Pilih Aset / Semua Dompet & Rekening (Tampil Lengkap Tanpa Batas) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-sky-500" />
                <span>
                  {type === 'transfer' || type === 'receivable'
                    ? transferMode === 'deposit_cash' && type === 'transfer'
                      ? `Rekening Sumber (Cash / Tunai)`
                      : `Pilih Aset / Rekening Sumber (${effectiveWallets.length} dompet)`
                    : type === 'income' || type === 'receivable_payment'
                      ? `Pilih Aset / Rekening Masuk (${effectiveWallets.length} dompet)`
                      : `Pilih Aset / Rekening (${effectiveWallets.length} dompet)`}
                </span>
              </label>
              <button
                type="button"
                onClick={() => setShowQuickWallet((v) => !v)}
                className="text-xs font-bold text-pink-600 dark:text-pink-400 inline-flex items-center gap-0.5 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Dompet</span>
              </button>
            </div>

            {effectiveWallets.length === 0 ? (
              <div className="p-3.5 rounded-2xl bg-sky-50/70 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                <span>Belum ada dompet. Buat dompet pertamamu sekarang.</span>
                <button
                  type="button"
                  onClick={() => setShowQuickWallet(true)}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 text-white font-bold shrink-0"
                >
                  + Buat
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {effectiveWallets.map((w) => {
                  const selected = walletId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setWalletId(w.id)}
                      className={`min-h-[52px] px-3 py-2 rounded-2xl border text-left transition-all flex flex-col justify-center ${
                        selected
                          ? 'border-pink-400 bg-gradient-to-br from-sky-50 via-white to-pink-50 dark:from-sky-950/60 dark:to-pink-950/50 ring-2 ring-pink-300/60 dark:ring-pink-700 shadow-xs'
                          : 'border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800/70 hover:border-sky-300'
                      }`}
                    >
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate w-full">
                        {w.name}
                      </span>
                      <span className="text-[11px] font-semibold font-num text-sky-700 dark:text-sky-300 truncate w-full">
                        {formatRupiah(w.balance)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Rekening Tujuan Transfer (Tampil Lengkap Tanpa Batas) */}
          {type === 'transfer' && effectiveWallets.length > 0 && (
            <div className="space-y-3">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {transferMode === 'withdraw_cash'
                    ? 'Ke Rekening Tujuan (Cash / Tunai)'
                    : 'Ke Rekening Tujuan'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {effectiveWallets
                    .filter((w) => w.id !== walletId)
                    .map((w) => {
                      const selected = toWalletId === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setToWalletId(w.id)}
                          className={`min-h-[52px] px-3 py-2 rounded-2xl border text-left transition-all flex flex-col justify-center ${
                            selected
                              ? 'border-sky-400 bg-gradient-to-br from-pink-50 via-white to-sky-50 dark:from-pink-950/50 dark:to-sky-950/60 ring-2 ring-sky-300/60 dark:ring-sky-700 shadow-xs'
                              : 'border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800/70 hover:border-pink-300'
                          }`}
                        >
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate w-full">
                            {w.name}
                          </span>
                          <span className="text-[11px] font-semibold font-num text-pink-600 dark:text-pink-300 truncate w-full">
                            {formatRupiah(w.balance)}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Biaya Admin (Opsional) */}
              {!editingTx && (
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-50/70 via-white to-pink-50/60 dark:from-amber-950/25 dark:via-slate-900 dark:to-pink-950/20 border border-amber-200/70 dark:border-amber-800/60 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Biaya Admin (Opsional)
                    </label>
                    <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                      Otomatis dicatat sebagai Pengeluaran
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-600">
                      Rp
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={adminFeeStr}
                      onChange={(e) => setAdminFeeStr(e.target.value)}
                      placeholder="0 (cth: fee ATM / tukar cash)"
                      className="w-full h-10 pl-9 pr-3 rounded-xl bg-white dark:bg-slate-800 border border-amber-200/80 dark:border-slate-700 text-sm font-semibold font-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ADMIN_FEE_PRESETS.map((fee) => (
                      <button
                        key={fee}
                        type="button"
                        onClick={() => setAdminFeeStr(String(fee))}
                        className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-amber-200/70 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 font-num"
                      >
                        {formatRupiah(fee)}
                      </button>
                    ))}
                    {adminFeeStr && (
                      <button
                        type="button"
                        onClick={() => setAdminFeeStr('')}
                        className="px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800 text-[11px] font-semibold text-rose-600 dark:text-rose-300"
                      >
                        Gratis
                      </button>
                    )}
                  </div>
                  {(() => {
                    const amt = Number(amountStr.replace(/[^0-9]/g, '')) || 0;
                    const fee = Number(adminFeeStr.replace(/[^0-9]/g, '')) || 0;
                    if (fee <= 0 || amt <= 0) return null;
                    const srcName = effectiveWallets.find((w) => w.id === walletId)?.name || 'Sumber';
                    const dstName = effectiveWallets.find((w) => w.id === toWalletId)?.name || 'Tujuan';
                    return (
                      <div className="pt-2 border-t border-amber-200/60 dark:border-slate-700 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                        <div className="flex justify-between gap-2">
                          <span className="truncate">Keluar dari <strong>{srcName}</strong></span>
                          <span className="font-bold font-num text-rose-600 dark:text-rose-400 shrink-0">
                            -{formatRupiah(amt + fee)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="truncate">Masuk ke <strong>{dstName}</strong> (Transfer)</span>
                          <span className="font-bold font-num text-sky-600 dark:text-sky-400 shrink-0">
                            +{formatRupiah(amt)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>Pengeluaran <strong>Biaya Admin</strong></span>
                          <span className="font-bold font-num text-amber-700 dark:text-amber-300 shrink-0">
                            {formatRupiah(fee)}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          {/* Quick Wallet Box */}
          {showQuickWallet && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-sky-50 to-pink-50 dark:from-sky-950/50 dark:to-pink-950/30 border border-pink-200 dark:border-pink-900/60 space-y-2.5">
              <p className="text-xs font-bold text-slate-800 dark:text-white">
                Buat Rekening / Dompet Cepat
              </p>
              <div className="flex flex-wrap gap-1.5">
                {WALLET_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      setQuickWalletName(p.name);
                      setQuickWalletInst(p.institution);
                      setQuickWalletGroup(p.group);
                    }}
                    className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-pink-400"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={quickWalletName}
                  onChange={(e) => setQuickWalletName(e.target.value)}
                  placeholder="cth: Mandiri, blu, SeaBank, GoPay"
                  className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-xs"
                />
                <input
                  type="number"
                  value={quickWalletBal}
                  onChange={(e) => setQuickWalletBal(e.target.value)}
                  placeholder="Saldo awal (Rp)"
                  className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-xs font-num"
                />
              </div>
              <button
                type="button"
                onClick={handleCreateQuickWallet}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold hover:opacity-95 shadow-xs"
              >
                Simpan Dompet ke Cloud
              </button>
            </div>
          )}

          {/* Tanggal & Jatuh Tempo / Catatan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {type === 'transfer'
                  ? 'Tanggal Transfer'
                  : type === 'receivable'
                    ? 'Tanggal Pinjam'
                    : 'Tanggal'}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 px-3 rounded-2xl bg-sky-50/40 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            {type === 'receivable' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Jatuh Tempo (Opsional · H-3)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-2xl bg-indigo-50/40 dark:bg-slate-800 border border-indigo-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tambahkan detail singkat..."
                  className="w-full h-11 px-3.5 rounded-2xl bg-sky-50/40 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-pink-400"
                />
              </div>
            )}
          </div>

          {householdMembers.length > 1 && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Dicatat Oleh (Anggota Keluarga)
              </label>
              <select
                value={recordedBy}
                onChange={(e) => setRecordedBy(e.target.value)}
                className="w-full h-11 px-3 rounded-2xl bg-sky-50/40 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-pink-400"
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
            <p className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300">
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
                className="min-h-[46px] px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-100 dark:hover:bg-rose-950"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus</span>
              </button>
            )}
            <button
              type="submit"
              className={`flex-1 min-h-[46px] rounded-2xl text-white text-sm font-bold shadow-md inline-flex items-center justify-center gap-2 transition-all ${
                type === 'receivable'
                  ? 'bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 shadow-indigo-500/20'
                  : 'bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 shadow-pink-500/20'
              }`}
            >
              {type === 'receivable' ? (
                <HandCoins className="w-4 h-4 text-white" />
              ) : (
                <PawPrintIcon className="w-4 h-4 text-white" />
              )}
              <span>
                {editingTx
                  ? 'Simpan Perubahan'
                  : type === 'receivable'
                    ? 'Simpan Piutang'
                    : type === 'transfer' && transferMode === 'withdraw_cash'
                      ? 'Simpan Tarik Cash'
                      : type === 'transfer' && transferMode === 'deposit_cash'
                        ? 'Simpan Setor Cash'
                        : 'Simpan Transaksi'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
