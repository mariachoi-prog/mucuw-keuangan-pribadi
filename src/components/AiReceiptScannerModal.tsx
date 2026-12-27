import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Camera,
  CheckCircle2,
  FileText,
  Layers,
  ListPlus,
  Loader2,
  Plus,
  ReceiptText,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  CategoryItem,
  ReceiptLineItem,
  TransactionItem,
  TransactionType,
  WalletAccount,
} from '../types/tracker';
import { formatRupiah, getCurrentTimeHM, getTodayYMD } from '../utils/format';
import {
  checkIsDuplicate,
  detectSelfTransfer,
  guessCategoryId,
  matchWalletFromBankName,
  parseRupiahNumber,
  parseStatementDate,
  readFileAsProofPayload,
  safeJsonParse,
  UploadedProofFile,
} from '../utils/statementParser';
import { PawPrintIcon } from './PawAccent';

interface ApiExtractedItem {
  name?: string;
  qty?: number;
  price?: number;
}

interface ApiExtractedTx {
  dateRaw?: string;
  timeRaw?: string;
  title?: string;
  amountRaw?: string | number;
  type?: string;
  suggestedCategoryId?: string;
  isSelfTransfer?: boolean;
  notes?: string;
  items?: ApiExtractedItem[];
}

interface ApiScanResponse {
  documentType?: 'receipt' | 'statement';
  bankName?: string;
  accountHolder?: string;
  period?: string;
  summaryNote?: string;
  transactions?: ApiExtractedTx[];
  error?: string;
}

interface ReviewRow {
  uid: string;
  selected: boolean;
  type: TransactionType;
  amount: number;
  title: string;
  date: string;
  time: string;
  categoryId: string;
  toWalletId: string;
  notes: string;
  isDuplicate: boolean;
  duplicateReason?: string;
  isSelfTransfer: boolean;
  items: ReceiptLineItem[];
}

type ModalStage = 'upload' | 'review' | 'manual';
type ReviewFilter = 'all' | 'expense' | 'income' | 'transfer' | 'duplicate';

interface AiReceiptScannerModalProps {
  open: boolean;
  initialFile?: File | null;
  onClose: () => void;
  wallets: WalletAccount[];
  categories: CategoryItem[];
  existingTransactions?: TransactionItem[];
  userName?: string;
  onSaveTransaction: (tx: Omit<TransactionItem, 'id'>) => void;
  onSaveTransactionsBatch?: (txs: Omit<TransactionItem, 'id'>[]) => TransactionItem[] | void;
  onQuickAddWallet: (input: Omit<WalletAccount, 'id' | 'updatedAt'>) => WalletAccount;
  onScanSuccessMarkOnboarding: () => void;
}

const MAX_FILES = 15;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AiReceiptScannerModal({
  open,
  initialFile,
  onClose,
  wallets,
  categories,
  existingTransactions = [],
  userName = '',
  onSaveTransaction,
  onSaveTransactionsBatch,
  onQuickAddWallet,
  onScanSuccessMarkOnboarding,
}: AiReceiptScannerModalProps) {
  const [stage, setStage] = useState<ModalStage>('upload');
  const [files, setFiles] = useState<UploadedProofFile[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // AI scan metadata
  const [docType, setDocType] = useState<'receipt' | 'statement'>('receipt');
  const [bankName, setBankName] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [period, setPeriod] = useState('');
  const [summaryNote, setSummaryNote] = useState('');

  // Shared source wallet for review/manual
  const [walletId, setWalletId] = useState(wallets[0]?.id || '');
  const [showNewWallet, setShowNewWallet] = useState(false);
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletBalance, setNewWalletBalance] = useState('');

  // Review state
  const [reviewRows, setReviewRows] = useState<ReviewRow[]>([]);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');

  // Manual single-receipt fallback state
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [merchant, setMerchant] = useState('');
  const [categoryId, setCategoryId] = useState('cat_shopping');
  const [date, setDate] = useState(getTodayYMD());
  const [time, setTime] = useState(getCurrentTimeHM());
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<ReceiptLineItem[]>([]);

  const appendFiles = async (incoming: FileList | File[]) => {
    setError(null);
    const list = Array.from(incoming);
    if (list.length === 0) return;

    const allowed = list.filter((f) => {
      const m = (f.type || '').toLowerCase();
      return m.startsWith('image/') || m === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
    });
    if (allowed.length === 0) {
      setError('Hanya mendukung foto (JPG, PNG, WEBP, HEIC) atau dokumen PDF.');
      return;
    }

    const remainingSlots = MAX_FILES - files.length;
    if (remainingSlots <= 0) {
      setError(`Maksimal ${MAX_FILES} file per analisis. Hapus beberapa file jika ingin mengganti.`);
      return;
    }

    try {
      const loaded = await Promise.all(
        allowed.slice(0, remainingSlots).map((file) => readFileAsProofPayload(file)),
      );
      setFiles((prev) => [...prev, ...loaded]);
      if (allowed.length > remainingSlots) {
        setError(`Sebagian file dilewati karena batas maksimal ${MAX_FILES} file.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file yang dipilih.');
    }
  };

  useEffect(() => {
    if (!open) {
      setStage('upload');
      setFiles([]);
      setAnalyzing(false);
      setError(null);
      setSuccessMsg(null);
      setReviewRows([]);
      setReviewFilter('all');
      setDocType('receipt');
      setBankName('');
      setAccountHolder('');
      setPeriod('');
      setSummaryNote('');
      setShowNewWallet(false);
      setAmountStr('');
      setMerchant('');
      setNotes('');
      setItems([]);
      return;
    }
    setWalletId(wallets[0]?.id || '');
    setDate(getTodayYMD());
    setTime(getCurrentTimeHM());
    if (initialFile) {
      void appendFiles([initialFile]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFile]);

  useEffect(() => {
    if (open && !walletId && wallets.length > 0) {
      setWalletId(wallets[0].id);
    }
  }, [open, walletId, wallets]);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories],
  );
  const incomeCategories = useMemo(
    () => categories.filter((c) => c.type === 'income'),
    [categories],
  );

  const itemsTotal = useMemo(
    () => items.reduce((s, it) => s + (Number(it.price) || 0), 0),
    [items],
  );

  const selectedRows = useMemo(
    () => reviewRows.filter((r) => r.selected && r.amount > 0),
    [reviewRows],
  );

  const stats = useMemo(() => {
    let income = 0;
    let expense = 0;
    let transfer = 0;
    let duplicates = 0;
    let selfTransfers = 0;
    for (const r of reviewRows) {
      if (r.isDuplicate) duplicates += 1;
      if (r.isSelfTransfer || r.type === 'transfer') selfTransfers += 1;
      if (!r.selected) continue;
      if (r.type === 'income') income += r.amount;
      else if (r.type === 'expense') expense += r.amount;
      else transfer += r.amount;
    }
    return { income, expense, transfer, duplicates, selfTransfers };
  }, [reviewRows]);

  const filteredReviewRows = useMemo(() => {
    return reviewRows.filter((r) => {
      if (reviewFilter === 'all') return true;
      if (reviewFilter === 'duplicate') return r.isDuplicate;
      return r.type === reviewFilter;
    });
  }, [reviewRows, reviewFilter]);

  if (!open) return null;

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void appendFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleAnalyzeWithGemini = async () => {
    if (files.length === 0) {
      setError('Unggah minimal 1 foto struk, screenshot mutasi, atau file PDF terlebih dahulu.');
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const response = await fetch('/api/scan-proof', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: files.map((f) => ({
            name: f.name,
            mimeType: f.mimeType,
            base64: f.base64,
          })),
          userName,
          categories: categories.map((c) => ({
            id: c.id,
            name: c.name,
            type: c.type,
          })),
          wallets: wallets.map((w) => ({
            id: w.id,
            name: w.name,
            institution: w.institution,
          })),
        }),
      });

      const rawText = await response.text();
      const parsed = safeJsonParse<ApiScanResponse>(rawText);

      if (!response.ok) {
        const errText =
          parsed?.error ||
          (response.status === 404
            ? 'Layanan Scan AI (/api/scan-proof) belum aktif pada server ini. Anda tetap dapat mencatat manual.'
            : `Gagal menghubungi server AI (kode ${response.status}).`);
        setError(errText);
        return;
      }

      if (!parsed || !Array.isArray(parsed.transactions)) {
        setError('Respons AI tidak valid atau kosong. Coba tekan Analisis Ulang.');
        return;
      }

      if (parsed.transactions.length === 0) {
        setError(
          'Tidak ditemukan baris transaksi yang terbaca dari file tersebut. Pastikan foto/PDF tidak buram dan angka terlihat jelas.',
        );
        return;
      }

      const detectedDocType: 'receipt' | 'statement' =
        parsed.documentType === 'statement' || parsed.transactions.length > 1
          ? 'statement'
          : 'receipt';
      const detectedBank = (parsed.bankName || '').trim();
      const detectedHolder = (parsed.accountHolder || '').trim();
      const detectedPeriod = (parsed.period || '').trim();
      const detectedNote = (parsed.summaryNote || '').trim();

      const matchedWalletId = matchWalletFromBankName(detectedBank, wallets);
      if (matchedWalletId) {
        setWalletId(matchedWalletId);
      }

      const seenInBatch: Array<{ date: string; amount: number; title: string }> = [];
      const fallbackToWallet = wallets.find((w) => w.id !== matchedWalletId)?.id || '';

      const mapped: ReviewRow[] = parsed.transactions
        .map((tx, idx) => {
          const { date: normDate, time: normTime } = parseStatementDate(tx.dateRaw, tx.timeRaw);
          const { amount, sign } = parseRupiahNumber(tx.amountRaw);
          const cleanTitle = String(tx.title || '').trim() || `Transaksi ${idx + 1}`;
          const cleanNotes = String(tx.notes || '').trim();

          let resolvedType: TransactionType = 'expense';
          if (tx.type === 'income' || tx.type === 'expense' || tx.type === 'transfer') {
            resolvedType = tx.type;
          } else if (sign > 0) {
            resolvedType = 'income';
          }

          const selfCheck = detectSelfTransfer(
            cleanTitle,
            cleanNotes,
            userName,
            detectedHolder,
            matchedWalletId,
            wallets,
          );
          const isSelfTransfer = Boolean(tx.isSelfTransfer || selfCheck.isSelfTransfer);
          if (isSelfTransfer) {
            resolvedType = 'transfer';
          }

          const resolvedCategory = guessCategoryId(
            cleanTitle,
            cleanNotes,
            resolvedType,
            categories,
            tx.suggestedCategoryId,
          );

          const dup = checkIsDuplicate(
            { date: normDate, amount, title: cleanTitle },
            existingTransactions,
            seenInBatch,
          );
          seenInBatch.push({ date: normDate, amount, title: cleanTitle });

          const cleanItems: ReceiptLineItem[] = Array.isArray(tx.items)
            ? tx.items
                .filter((it) => it && String(it.name || '').trim())
                .map((it) => {
                  const p = parseRupiahNumber(it.price).amount;
                  return {
                    name: String(it.name || '').trim(),
                    qty: Math.max(1, Number(it.qty) || 1),
                    price: p,
                  };
                })
            : [];

          return {
            uid: `row_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            selected: amount > 0 && !dup.isDuplicate,
            type: resolvedType,
            amount,
            title: cleanTitle,
            date: normDate,
            time: normTime,
            categoryId: resolvedCategory,
            toWalletId: selfCheck.matchedToWalletId || fallbackToWallet,
            notes: cleanNotes,
            isDuplicate: dup.isDuplicate,
            duplicateReason: dup.reason,
            isSelfTransfer,
            items: cleanItems,
          };
        })
        .filter((r) => r.amount > 0 || r.title.trim().length > 0);

      setDocType(detectedDocType);
      setBankName(detectedBank);
      setAccountHolder(detectedHolder);
      setPeriod(detectedPeriod);
      setSummaryNote(detectedNote);
      setReviewRows(mapped);
      setReviewFilter('all');
      setStage('review');
      onScanSuccessMarkOnboarding();
    } catch (err) {
      setError(
        err instanceof Error
          ? `Gagal menganalisis dokumen: ${err.message}`
          : 'Terjadi kesalahan jaringan saat menghubungi server AI.',
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const updateRow = (uid: string, patch: Partial<ReviewRow>) => {
    setReviewRows((prev) =>
      prev.map((row) => {
        if (row.uid !== uid) return row;
        const next = { ...row, ...patch };
        if (patch.type && patch.type !== row.type) {
          if (patch.type === 'transfer') {
            if (!next.toWalletId || next.toWalletId === walletId) {
              next.toWalletId = wallets.find((w) => w.id !== walletId)?.id || '';
            }
          } else {
            next.categoryId = guessCategoryId(next.title, next.notes, patch.type, categories);
          }
        }
        return next;
      }),
    );
  };

  const handleToggleAllVisible = (checked: boolean) => {
    const visibleIds = new Set(filteredReviewRows.map((r) => r.uid));
    setReviewRows((prev) =>
      prev.map((r) => (visibleIds.has(r.uid) ? { ...r, selected: checked } : r)),
    );
  };

  const handleSelectNonDuplicates = () => {
    setReviewRows((prev) => prev.map((r) => ({ ...r, selected: !r.isDuplicate && r.amount > 0 })));
  };

  const handleSaveBatch = () => {
    setError(null);
    if (selectedRows.length === 0) {
      setError('Centang minimal 1 transaksi dengan nominal lebih dari Rp 0 untuk disimpan.');
      return;
    }

    let sourceWalletId = walletId;
    if (!sourceWalletId) {
      const created = onQuickAddWallet({
        name: bankName || 'Dompet Utama',
        institution: bankName || 'Rekening',
        group: bankName ? 'bank' : 'cash',
        balance: 0,
      });
      sourceWalletId = created.id;
      setWalletId(created.id);
    }

    const payloads: Omit<TransactionItem, 'id'>[] = selectedRows.map((r) => {
      const isTransfer = r.type === 'transfer' && r.toWalletId && r.toWalletId !== sourceWalletId;
      const resolvedType: TransactionType = isTransfer ? 'transfer' : r.type === 'transfer' ? 'expense' : r.type;
      const cleanItems = r.items
        .filter((it) => it.name.trim())
        .map((it) => ({
          name: it.name.trim(),
          qty: Math.max(1, Number(it.qty) || 1),
          price: Math.max(0, Math.round(Number(it.price) || 0)),
        }));

      const txNote = [
        r.notes.trim(),
        r.type === 'transfer' && !isTransfer
          ? 'Ditandai pindah saldo (dompet tujuan belum dipilih berbeda)'
          : '',
      ]
        .filter(Boolean)
        .join(' • ');

      return {
        type: resolvedType,
        amount: Math.round(r.amount),
        title: r.title.trim() || 'Transaksi Hasil Scan',
        categoryId: isTransfer
          ? 'cat_bills'
          : r.categoryId || guessCategoryId(r.title, r.notes, resolvedType, categories),
        walletId: sourceWalletId,
        toWalletId: isTransfer ? r.toWalletId : undefined,
        date: r.date || getTodayYMD(),
        time: r.time || getCurrentTimeHM(),
        notes: txNote || undefined,
        items: cleanItems.length > 0 ? cleanItems : undefined,
      };
    });

    if (onSaveTransactionsBatch) {
      onSaveTransactionsBatch(payloads);
    } else {
      for (const p of payloads) onSaveTransaction(p);
    }

    onScanSuccessMarkOnboarding();
    setSuccessMsg(`${payloads.length} transaksi berhasil disimpan ke Cloud Firestore!`);
    setTimeout(() => {
      onClose();
    }, 850);
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseRupiahNumber(amountStr).amount || itemsTotal;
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

  const handleQuickCreateWallet = () => {
    const name = newWalletName.trim() || bankName || 'Dompet Baru';
    const created = onQuickAddWallet({
      name,
      institution: bankName || name,
      group: 'bank',
      balance: parseRupiahNumber(newWalletBalance).amount,
    });
    setWalletId(created.id);
    setNewWalletName('');
    setNewWalletBalance('');
    setShowNewWallet(false);
  };

  const filteredManualCategories = txType === 'income' ? incomeCategories : expenseCategories;
  const allVisibleSelected =
    filteredReviewRows.length > 0 && filteredReviewRows.every((r) => r.selected);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
      <div
        className={`w-full ${
          stage === 'review' ? 'sm:max-w-4xl' : 'sm:max-w-lg'
        } max-h-[93vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-sky-100 dark:border-slate-800 shadow-2xl overflow-hidden transition-all`}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-sky-50 via-white to-pink-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800 border-b border-sky-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-pink-400 flex items-center justify-center shadow-sm shrink-0">
              <Sparkles className="w-4.5 h-4.5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                {stage === 'review'
                  ? docType === 'statement'
                    ? 'Pratinjau e-Statement / Mutasi'
                    : 'Pratinjau Hasil Scan Struk'
                  : 'Scan Struk & e-Statement AI'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Mendukung struk satuan, banyak foto, &amp; PDF mutasi bank (Gratis)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-sky-100/70 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {successMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2.5 text-sm font-bold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-start gap-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="flex-1 leading-relaxed">{error}</span>
            </div>
          )}

          {/* Mode Tabs (Upload AI vs Input Manual) */}
          {stage !== 'review' && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-sky-50/90 dark:bg-slate-800 border border-sky-100 dark:border-slate-700">
              <button
                type="button"
                onClick={() => {
                  setStage('upload');
                  setError(null);
                }}
                className={`min-h-[40px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                  stage === 'upload'
                    ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Scan AI / e-Statement</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStage('manual');
                  setError(null);
                }}
                className={`min-h-[40px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                  stage === 'manual'
                    ? 'bg-white dark:bg-slate-900 text-pink-600 dark:text-pink-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <ReceiptText className="w-3.5 h-3.5" />
                <span>Catat Manual</span>
              </button>
            </div>
          )}

          {/* STAGE: UPLOAD */}
          {stage === 'upload' && (
            <div className="space-y-4">
              {/* Drop/Upload Buttons */}
              <div className="rounded-2xl border-2 border-dashed border-sky-200 dark:border-sky-800/80 bg-gradient-to-br from-sky-50/70 via-white to-pink-50/70 dark:from-slate-800/60 dark:via-slate-900 dark:to-slate-800/60 p-4 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-white dark:bg-slate-800 border border-sky-100 dark:border-slate-700 shadow-xs flex items-center justify-center">
                  <Layers className="w-6 h-6 text-sky-500" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-800 dark:text-white">
                    Pilih 1 atau banyak halaman bukti transaksi
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Bisa foto struk belanja, bukti QRIS, screenshot mutasi (hal. 1, 2, 3), atau file PDF e-Statement Mandiri, blu BCA, SeaBank, GoPay.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <label className="cursor-pointer min-h-[46px] px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-700 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center justify-center gap-2 hover:bg-sky-50 dark:hover:bg-slate-700 shadow-xs">
                    <Upload className="w-4 h-4" />
                    <span>Pilih Foto / PDF (Multi)</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*,application/pdf"
                      onChange={handleFileInputChange}
                      className="hidden"
                    />
                  </label>
                  <label className="cursor-pointer min-h-[46px] px-3 py-2.5 rounded-2xl bg-gradient-to-r from-sky-400 to-pink-400 hover:from-sky-500 hover:to-pink-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-pink-500/20">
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
              </div>

              {/* Uploaded Files Preview List */}
              {files.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      File Terpilih ({files.length}/{MAX_FILES})
                    </span>
                    <button
                      type="button"
                      onClick={() => setFiles([])}
                      className="text-[11px] font-semibold text-rose-500 hover:underline"
                    >
                      Hapus Semua
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-0.5">
                    {files.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700"
                      >
                        {f.previewUrl ? (
                          <img
                            src={f.previewUrl}
                            alt={f.name}
                            className="w-11 h-11 rounded-lg object-cover border border-slate-200 dark:border-slate-600 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-lg bg-pink-100 dark:bg-pink-950/60 border border-pink-200 dark:border-pink-800 flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5 text-pink-600 dark:text-pink-300" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {f.name}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {f.mimeType === 'application/pdf' ? 'PDF e-Statement' : 'Gambar'} •{' '}
                            {formatFileSize(f.size)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setFiles((prev) => prev.filter((item) => item.id !== f.id))}
                          aria-label={`Hapus ${f.name}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Analyze Button */}
              <button
                type="button"
                disabled={analyzing || files.length === 0}
                onClick={handleAnalyzeWithGemini}
                className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold shadow-md shadow-pink-500/20 inline-flex items-center justify-center gap-2 transition-all"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4.5 h-4.5 animate-spin" />
                    <span>Membaca {files.length} file dengan AI...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4.5 h-4.5" />
                    <span>Analisis {files.length > 0 ? `${files.length} File ` : ''}dengan AI</span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-relaxed">
                AI otomatis mendeteksi struk satuan vs mutasi bank, pindah saldo ke nama sendiri, kategori, dan duplikat. Data <span className="font-bold">tidak langsung disimpan</span> sebelum kamu periksa.
              </p>
            </div>
          )}

          {/* STAGE: REVIEW */}
          {stage === 'review' && (
            <div className="space-y-4">
              {/* Detected Document Metadata Card */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 via-white to-pink-50 dark:from-slate-800 dark:via-slate-800/80 dark:to-slate-800 border border-sky-200/80 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500 text-white">
                      {docType === 'statement' ? 'e-Statement / Mutasi Bank' : 'Struk Satuan'}
                    </span>
                    {bankName && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-pink-100 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300">
                        {bankName}
                      </span>
                    )}
                    {period && (
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {period}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Ditemukan <strong className="font-num">{reviewRows.length}</strong> transaksi
                    {stats.duplicates > 0 && (
                      <>
                        {' '}• <span className="text-amber-600 dark:text-amber-400 font-bold">{stats.duplicates} kemungkinan duplikat</span>
                      </>
                    )}
                    {stats.selfTransfers > 0 && (
                      <>
                        {' '}• <span className="text-sky-600 dark:text-sky-400 font-bold">{stats.selfTransfers} pindah saldo</span>
                      </>
                    )}
                    {accountHolder ? ` • Pemilik: ${accountHolder}` : ''}
                  </p>
                  {summaryNote && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{summaryNote}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setStage('upload')}
                    className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Ganti File</span>
                  </button>
                </div>
              </div>

              {/* Source Wallet Selector */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Dompet Tujuan / Sumber Mutasi ({wallets.length} tersedia)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewWallet((v) => !v)}
                    className="text-xs font-bold text-pink-600 dark:text-pink-400 inline-flex items-center gap-0.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Rekening Baru</span>
                  </button>
                </div>

                {wallets.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Otomatis membuat rekening <strong>{bankName || 'Dompet Utama'}</strong> saat disimpan, atau tambah manual di atas.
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
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                            active
                              ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white border-transparent shadow-xs'
                              : 'bg-white dark:bg-slate-900 border-sky-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-pink-300'
                          }`}
                        >
                          {w.name} ({formatRupiah(w.balance)})
                        </button>
                      );
                    })}
                  </div>
                )}

                {showNewWallet && (
                  <div className="pt-2 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newWalletName}
                      onChange={(e) => setNewWalletName(e.target.value)}
                      placeholder="Nama rekening (cth: Mandiri)"
                      className="flex-1 h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={newWalletBalance}
                      onChange={(e) => setNewWalletBalance(e.target.value)}
                      placeholder="Saldo awal (opsional)"
                      className="sm:w-40 h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-num"
                    />
                    <button
                      type="button"
                      onClick={handleQuickCreateWallet}
                      className="h-10 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold"
                    >
                      Tambah
                    </button>
                  </div>
                )}
              </div>

              {/* Bulk Actions & Filter Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <label className="inline-flex items-center gap-2 min-h-[38px] px-3 rounded-xl bg-sky-50 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={(e) => handleToggleAllVisible(e.target.checked)}
                      className="w-4 h-4 rounded accent-pink-500"
                    />
                    <span>Pilih Semua</span>
                  </label>
                  {stats.duplicates > 0 && (
                    <button
                      type="button"
                      onClick={handleSelectNonDuplicates}
                      className="min-h-[38px] px-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-700 dark:text-amber-300"
                    >
                      Hanya Non-Duplikat
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ['all', `Semua (${reviewRows.length})`],
                      ['expense', 'Keluar'],
                      ['income', 'Masuk'],
                      ['transfer', 'Pindah'],
                      ...(stats.duplicates > 0 ? [['duplicate', `Duplikat (${stats.duplicates})`]] : []),
                    ] as Array<[ReviewFilter, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setReviewFilter(key)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                        reviewFilter === key
                          ? 'bg-slate-900 dark:bg-sky-500 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Selected Summary Strip */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900">
                  <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Pemasukan Dipilih
                  </p>
                  <p className="text-xs sm:text-sm font-bold font-num text-emerald-700 dark:text-emerald-300 truncate">
                    {formatRupiah(stats.income)}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900">
                  <p className="text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                    Pengeluaran Dipilih
                  </p>
                  <p className="text-xs sm:text-sm font-bold font-num text-rose-700 dark:text-rose-300 truncate">
                    {formatRupiah(stats.expense)}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-900">
                  <p className="text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                    Pindah Saldo
                  </p>
                  <p className="text-xs sm:text-sm font-bold font-num text-sky-700 dark:text-sky-300 truncate">
                    {formatRupiah(stats.transfer)}
                  </p>
                </div>
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block rounded-2xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/90 text-[11px] font-bold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                      <th className="py-2.5 px-3 w-10">Pilih</th>
                      <th className="py-2.5 px-2 w-32">Tanggal</th>
                      <th className="py-2.5 px-2">Judul / Keterangan</th>
                      <th className="py-2.5 px-2 w-28">Tipe</th>
                      <th className="py-2.5 px-2 w-40">Kategori / Tujuan</th>
                      <th className="py-2.5 px-2 w-32 text-right">Nominal (Rp)</th>
                      <th className="py-2.5 px-2 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredReviewRows.map((row) => {
                      const rowCats =
                        row.type === 'income' ? incomeCategories : expenseCategories;
                      return (
                        <tr
                          key={row.uid}
                          className={`${
                            row.selected
                              ? 'bg-white dark:bg-slate-900'
                              : 'bg-slate-50/70 dark:bg-slate-900/40 opacity-75'
                          }`}
                        >
                          <td className="py-2 px-3 align-top">
                            <input
                              type="checkbox"
                              checked={row.selected}
                              onChange={(e) => updateRow(row.uid, { selected: e.target.checked })}
                              className="w-4 h-4 mt-2 rounded accent-pink-500 cursor-pointer"
                            />
                          </td>
                          <td className="py-2 px-2 align-top">
                            <input
                              type="date"
                              value={row.date}
                              onChange={(e) => updateRow(row.uid, { date: e.target.value })}
                              className="w-full h-9 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-num"
                            />
                          </td>
                          <td className="py-2 px-2 align-top space-y-1">
                            <input
                              type="text"
                              value={row.title}
                              onChange={(e) => updateRow(row.uid, { title: e.target.value })}
                              className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                            />
                            <div className="flex flex-wrap items-center gap-1">
                              {row.isDuplicate && (
                                <span
                                  title={row.duplicateReason}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300"
                                >
                                  <AlertTriangle className="w-3 h-3" />
                                  Kemungkinan Duplikat
                                </span>
                              )}
                              {row.isSelfTransfer && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300">
                                  <ArrowLeftRight className="w-3 h-3" />
                                  Pindah Saldo Sendiri
                                </span>
                              )}
                              {row.time && (
                                <span className="text-[10px] text-slate-400 font-num">
                                  {row.time}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2 px-2 align-top">
                            <select
                              value={row.type}
                              onChange={(e) =>
                                updateRow(row.uid, { type: e.target.value as TransactionType })
                              }
                              className="w-full h-9 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold"
                            >
                              <option value="expense">Keluar</option>
                              <option value="income">Masuk</option>
                              <option value="transfer">Pindah Saldo</option>
                            </select>
                          </td>
                          <td className="py-2 px-2 align-top">
                            {row.type === 'transfer' ? (
                              <select
                                value={row.toWalletId}
                                onChange={(e) =>
                                  updateRow(row.uid, { toWalletId: e.target.value })
                                }
                                className="w-full h-9 px-2 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-[11px] font-semibold"
                              >
                                <option value="">Pilih tujuan...</option>
                                {wallets
                                  .filter((w) => w.id !== walletId)
                                  .map((w) => (
                                    <option key={w.id} value={w.id}>
                                      Ke: {w.name}
                                    </option>
                                  ))}
                              </select>
                            ) : (
                              <select
                                value={row.categoryId}
                                onChange={(e) =>
                                  updateRow(row.uid, { categoryId: e.target.value })
                                }
                                className="w-full h-9 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]"
                              >
                                {rowCats.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.emoji ? `${c.emoji} ` : ''}
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                          <td className="py-2 px-2 align-top">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={row.amount ? String(row.amount) : ''}
                              onChange={(e) =>
                                updateRow(row.uid, {
                                  amount: parseRupiahNumber(e.target.value).amount,
                                })
                              }
                              className="w-full h-9 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold font-num text-right"
                            />
                          </td>
                          <td className="py-2 px-2 align-top">
                            <button
                              type="button"
                              onClick={() =>
                                setReviewRows((prev) => prev.filter((r) => r.uid !== row.uid))
                              }
                              aria-label="Hapus baris"
                              className="h-9 w-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <div className="md:hidden space-y-2.5">
                {filteredReviewRows.map((row) => {
                  const rowCats = row.type === 'income' ? incomeCategories : expenseCategories;
                  return (
                    <div
                      key={row.uid}
                      className={`p-3 rounded-2xl border space-y-2.5 ${
                        row.selected
                          ? 'bg-white dark:bg-slate-900 border-sky-200 dark:border-slate-700 shadow-xs'
                          : 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={(e) => updateRow(row.uid, { selected: e.target.checked })}
                            className="w-4.5 h-4.5 rounded accent-pink-500 shrink-0"
                          />
                          <div className="flex flex-wrap items-center gap-1 min-w-0">
                            {row.isDuplicate && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300">
                                <AlertTriangle className="w-3 h-3" />
                                Kemungkinan Duplikat
                              </span>
                            )}
                            {row.isSelfTransfer && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300">
                                <ArrowLeftRight className="w-3 h-3" />
                                Pindah Saldo
                              </span>
                            )}
                          </div>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setReviewRows((prev) => prev.filter((r) => r.uid !== row.uid))
                          }
                          aria-label="Hapus baris"
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <input
                        type="text"
                        value={row.title}
                        onChange={(e) => updateRow(row.uid, { title: e.target.value })}
                        placeholder="Judul transaksi"
                        className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={row.amount ? String(row.amount) : ''}
                          onChange={(e) =>
                            updateRow(row.uid, {
                              amount: parseRupiahNumber(e.target.value).amount,
                            })
                          }
                          placeholder="Nominal"
                          className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold font-num"
                        />
                        <input
                          type="date"
                          value={row.date}
                          onChange={(e) => updateRow(row.uid, { date: e.target.value })}
                          className="h-10 px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={row.type}
                          onChange={(e) =>
                            updateRow(row.uid, { type: e.target.value as TransactionType })
                          }
                          className="h-10 px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                        >
                          <option value="expense">Pengeluaran</option>
                          <option value="income">Pemasukan</option>
                          <option value="transfer">Pindah Saldo</option>
                        </select>
                        {row.type === 'transfer' ? (
                          <select
                            value={row.toWalletId}
                            onChange={(e) =>
                              updateRow(row.uid, { toWalletId: e.target.value })
                            }
                            className="h-10 px-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs font-semibold"
                          >
                            <option value="">Ke dompet...</option>
                            {wallets
                              .filter((w) => w.id !== walletId)
                              .map((w) => (
                                <option key={w.id} value={w.id}>
                                  {w.name}
                                </option>
                              ))}
                          </select>
                        ) : (
                          <select
                            value={row.categoryId}
                            onChange={(e) =>
                              updateRow(row.uid, { categoryId: e.target.value })
                            }
                            className="h-10 px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                          >
                            {rowCats.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.emoji ? `${c.emoji} ` : ''}
                                {c.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Optional Itemized Receipt Editor when single receipt */}
              {docType === 'receipt' && reviewRows.length === 1 && reviewRows[0].items.length > 0 && (
                <div className="p-3 rounded-2xl bg-sky-50/70 dark:bg-slate-800/70 border border-sky-200/80 dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                      <ListPlus className="w-3.5 h-3.5 text-sky-600" />
                      <span>Rincian Item Struk ({reviewRows[0].items.length})</span>
                    </span>
                  </div>
                  <div className="space-y-1 max-h-36 overflow-y-auto">
                    {reviewRows[0].items.map((it, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700"
                      >
                        <span className="truncate flex-1 pr-2">
                          {it.name} <span className="text-slate-400">×{it.qty || 1}</span>
                        </span>
                        <span className="font-bold font-num text-slate-800 dark:text-slate-100">
                          {formatRupiah(it.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STAGE: MANUAL FALLBACK */}
          {stage === 'manual' && (
            <form onSubmit={handleSaveManual} className="space-y-3">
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
                        className="text-[10px] font-bold text-sky-600 hover:underline"
                      >
                        Pakai total ({formatRupiah(itemsTotal)})
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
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

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Kategori
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  {filteredManualCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.emoji ? `${c.emoji} ` : ''}
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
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
                    Otomatis membuat Dompet Utama saat disimpan.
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
                              : 'bg-sky-50/60 dark:bg-slate-800 border-sky-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {w.name} ({formatRupiah(w.balance)})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {showNewWallet && (
                <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newWalletName}
                      onChange={(e) => setNewWalletName(e.target.value)}
                      placeholder="Nama rekening"
                      className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={newWalletBalance}
                      onChange={(e) => setNewWalletBalance(e.target.value)}
                      placeholder="Saldo awal"
                      className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-num"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleQuickCreateWallet}
                    className="px-3 py-1.5 rounded-lg bg-sky-500 text-white text-xs font-semibold"
                  >
                    Simpan Rekening
                  </button>
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                    <ListPlus className="w-3.5 h-3.5 text-sky-600" />
                    <span>Rincian Barang ({items.length})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setItems((prev) => [...prev, { name: '', qty: 1, price: 0 }])}
                    className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 inline-flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Tambah Item</span>
                  </button>
                </div>
                {items.length > 0 && (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {items.map((item, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it)),
                            )
                          }
                          placeholder="Nama barang"
                          className="col-span-6 h-8 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                        />
                        <input
                          type="text"
                          inputMode="numeric"
                          value={String(item.qty || 1)}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((it, i) =>
                                i === idx
                                  ? { ...it, qty: Math.max(1, parseRupiahNumber(e.target.value).amount || 1) }
                                  : it,
                              ),
                            )
                          }
                          className="col-span-2 h-8 px-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-num text-center"
                        />
                        <input
                          type="text"
                          inputMode="numeric"
                          value={item.price ? String(item.price) : ''}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, price: parseRupiahNumber(e.target.value).amount } : it,
                              ),
                            )
                          }
                          placeholder="Harga"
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
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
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
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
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
          )}
        </div>

        {/* Sticky Review Footer */}
        {stage === 'review' && (
          <div className="shrink-0 p-4 border-t border-sky-100 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              <strong className="font-num text-slate-900 dark:text-white">
                {selectedRows.length}
              </strong>{' '}
              dari <span className="font-num">{reviewRows.length}</span> transaksi dipilih untuk disimpan
            </p>
            <button
              type="button"
              disabled={selectedRows.length === 0 || Boolean(successMsg)}
              onClick={handleSaveBatch}
              className="w-full sm:w-auto min-h-[46px] px-5 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold shadow-md shadow-pink-500/20 inline-flex items-center justify-center gap-2 transition-all"
            >
              <PawPrintIcon className="w-4 h-4 text-white" />
              <span>Simpan {selectedRows.length} Transaksi Terpilih</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
