import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileText,
  Layers,
  Loader2,
  RefreshCw,
  ScanText,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CategoryItem,
  TransactionItem,
  TransactionType,
  WalletAccount,
} from '../types/tracker';
import { formatRupiah } from '../utils/format';
import { LocalScanProgress, scanFilesLocally } from '../utils/localDocumentScanner';
import {
  checkIsDuplicate,
  detectSelfTransfer,
  guessCategoryId,
  matchWalletFromBankName,
} from '../utils/statementParser';

export interface AutoScanToastPayload {
  kind: 'success' | 'info';
  message: string;
}

type ModalStatus = 'idle' | 'scanning' | 'saving' | 'done' | 'error';

interface ScannedReceiptSummary {
  title: string;
  amount: number;
  walletId: string;
  items: Array<{ name: string; qty?: number; price: number }>;
  usedOcr: boolean;
}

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
  onAutoSaveComplete?: (toast: AutoScanToastPayload) => void;
  onOpenManualForm?: () => void;
  onOpenSplitBillFromScan?: (data: {
    title: string;
    totalAmount: number;
    items?: Array<{ name: string; qty?: number; price: number }>;
    walletId?: string;
  }) => void;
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
  onAutoSaveComplete,
  onOpenManualForm,
  onOpenSplitBillFromScan,
}: AiReceiptScannerModalProps) {
  const [status, setStatus] = useState<ModalStatus>('idle');
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [rawTextSnippet, setRawTextSnippet] = useState<string>('');
  const [scannedSummary, setScannedSummary] = useState<ScannedReceiptSummary | null>(null);
  const [progress, setProgress] = useState<LocalScanProgress>({
    phase: 'pdf',
    percent: 0,
    label: 'Menyiapkan pembaca dokumen...',
  });

  const lastInitialFileRef = useRef<File | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const runLocalScanAndSave = useCallback(
    async (selectedFiles: File[]) => {
      if (selectedFiles.length === 0) {
        setStatus('error');
        setError('Tidak ada file valid yang dipilih untuk dipindai.');
        return;
      }

      setStatus('scanning');
      setError(null);
      setRawTextSnippet('');
      setProgress({
        phase: 'pdf',
        percent: 5,
        label: 'Membuka dokumen langsung di browser...',
      });

      try {
        const result = await scanFilesLocally(selectedFiles, (p) => {
          if (isMountedRef.current) setProgress(p);
        });

        if (!isMountedRef.current) return;

        if (!result.rawText.trim()) {
          setStatus('error');
          setError(
            'Tidak ada teks yang terbaca dari file tersebut. Pastikan foto tidak buram/terpotong atau file PDF tidak terproteksi password.',
          );
          return;
        }

        if (result.transactions.length === 0) {
          setRawTextSnippet(result.rawText.slice(0, 600));
          setStatus('error');
          setError(
            'Teks berhasil dibaca, tetapi pola nominal/tanggal transaksi belum terdeteksi otomatis. Pastikan angka total/mutasi terlihat jelas atau gunakan Catat Manual.',
          );
          return;
        }

        setStatus('saving');
        setProgress({
          phase: 'parse',
          percent: 100,
          label: 'Menyimpan transaksi ke Cloud Firestore...',
        });

        // Match target wallet by bank name; auto-create "Dompet Utama" if user has no wallets yet
        let targetWalletId = matchWalletFromBankName(result.bankName, wallets);
        if (!targetWalletId) {
          const createdWallet = onQuickAddWallet({
            name: 'Dompet Utama',
            institution: result.bankName || 'Tunai',
            group: result.bankName ? 'bank' : 'cash',
            balance: 0,
          });
          targetWalletId = createdWallet.id;
        }

        const seenInBatch: Array<{ date: string; amount: number; title: string }> = [];
        const fallbackToWallet = wallets.find((w) => w.id !== targetWalletId)?.id || '';
        const toSave: Omit<TransactionItem, 'id'>[] = [];
        let skippedDuplicates = 0;

        for (const tx of result.transactions) {
          if (!tx.amount || tx.amount <= 0) continue;

          const selfCheck = detectSelfTransfer(
            tx.title,
            tx.notes,
            userName,
            result.accountHolder,
            targetWalletId,
            wallets,
          );
          const toWalletId = selfCheck.matchedToWalletId || fallbackToWallet;
          const canTransfer =
            (selfCheck.isSelfTransfer || tx.type === 'transfer') &&
            Boolean(toWalletId) &&
            toWalletId !== targetWalletId;

          const finalType: TransactionType = canTransfer
            ? 'transfer'
            : tx.type === 'transfer'
              ? 'expense'
              : tx.type;

          const dup = checkIsDuplicate(
            { date: tx.date, amount: tx.amount, title: tx.title },
            existingTransactions,
            seenInBatch,
          );
          seenInBatch.push({ date: tx.date, amount: tx.amount, title: tx.title });

          if (dup.isDuplicate) {
            skippedDuplicates += 1;
            continue;
          }

          const categoryId = canTransfer
            ? 'cat_bills'
            : guessCategoryId(tx.title, tx.notes, finalType, categories);

          const noteParts = [
            tx.notes,
            selfCheck.isSelfTransfer && !canTransfer ? 'Terdeteksi transfer antar rekening sendiri' : '',
            result.bankName && result.documentType === 'statement'
              ? `Sumber: ${result.bankName}`
              : '',
          ].filter(Boolean);

          toSave.push({
            type: finalType,
            amount: Math.round(tx.amount),
            title: tx.title,
            categoryId,
            walletId: targetWalletId,
            toWalletId: canTransfer ? toWalletId : undefined,
            date: tx.date,
            time: tx.time,
            notes: noteParts.length > 0 ? noteParts.join(' • ') : undefined,
            items: tx.items && tx.items.length > 0 ? tx.items : undefined,
          });
        }

        if (toSave.length === 0) {
          if (skippedDuplicates > 0) {
            onScanSuccessMarkOnboarding();
            onAutoSaveComplete?.({
              kind: 'info',
              message: `ℹ️ Semua ${skippedDuplicates} transaksi pada dokumen sudah ada di riwayat (duplikat dilewati).`,
            });
            onClose();
            return;
          }
          setRawTextSnippet(result.rawText.slice(0, 600));
          setStatus('error');
          setError('Tidak ditemukan transaksi dengan nominal valid (> Rp 0).');
          return;
        }

        if (onSaveTransactionsBatch) {
          onSaveTransactionsBatch(toSave);
        } else {
          for (const tx of toSave) onSaveTransaction(tx);
        }

        onScanSuccessMarkOnboarding();

        const sourceLabel = result.bankName
          ? `e-Statement ${result.bankName}`
          : 'e-Statement';
        const skipSuffix =
          skippedDuplicates > 0 ? ` (${skippedDuplicates} duplikat dilewati)` : '';
        const methodSuffix = result.usedOcr ? ' • OCR Browser' : ' • PDF Teks';

        const message =
          result.documentType === 'statement' || toSave.length > 1
            ? `✅ ${toSave.length} transaksi dari ${sourceLabel} berhasil dicatat otomatis!${skipSuffix}${methodSuffix}`
            : `✅ Transaksi "${toSave[0].title}" (${formatRupiah(toSave[0].amount)}) berhasil dicatat otomatis!${methodSuffix}`;

        onAutoSaveComplete?.({
          kind: 'success',
          message,
        });

        // For single receipt scan, offer direct "Split Bill / Bagi Tagihan" before closing
        if (result.documentType !== 'statement' && toSave.length === 1 && onOpenSplitBillFromScan) {
          setScannedSummary({
            title: toSave[0].title,
            amount: toSave[0].amount,
            walletId: toSave[0].walletId,
            items: toSave[0].items || [],
            usedOcr: result.usedOcr,
          });
          setStatus('done');
          return;
        }
        onClose();
      } catch (err) {
        if (!isMountedRef.current) return;
        setStatus('error');
        setError(
          err instanceof Error
            ? `Gagal membaca dokumen di browser: ${err.message}`
            : 'Terjadi kesalahan saat membaca file PDF/gambar.',
        );
      }
    },
    [
      categories,
      existingTransactions,
      onAutoSaveComplete,
      onClose,
      onOpenSplitBillFromScan,
      onQuickAddWallet,
      onSaveTransaction,
      onSaveTransactionsBatch,
      onScanSuccessMarkOnboarding,
      userName,
      wallets,
    ],
  );

  const handleSelectedFiles = useCallback(
    (incoming: FileList | File[]) => {
      const list = Array.from(incoming);
      if (list.length === 0) return;

      const allowed = list.filter((f) => {
        const m = (f.type || '').toLowerCase();
        return (
          m.startsWith('image/') ||
          m === 'application/pdf' ||
          f.name.toLowerCase().endsWith('.pdf')
        );
      });

      if (allowed.length === 0) {
        setStatus('error');
        setError('Format file tidak didukung. Pilih foto (JPG, PNG, WEBP, HEIC) atau file PDF.');
        return;
      }

      const trimmed = allowed.slice(0, MAX_FILES);
      setFiles(trimmed);
      void runLocalScanAndSave(trimmed);
    },
    [runLocalScanAndSave],
  );

  useEffect(() => {
    if (!open) {
      setStatus('idle');
      setFiles([]);
      setError(null);
      setRawTextSnippet('');
      setScannedSummary(null);
      setProgress({ phase: 'pdf', percent: 0, label: 'Menyiapkan pembaca dokumen...' });
      lastInitialFileRef.current = null;
      return;
    }

    if (initialFile && lastInitialFileRef.current !== initialFile) {
      lastInitialFileRef.current = initialFile;
      handleSelectedFiles([initialFile]);
    }
  }, [open, initialFile, handleSelectedFiles]);

  if (!open) return null;

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleSelectedFiles(e.target.files);
    }
    e.target.value = '';
  };

  const isBusy = status === 'scanning' || status === 'saving';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-sky-100 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-5 py-4 bg-gradient-to-r from-sky-50 via-white to-pink-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800 border-b border-sky-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-pink-400 flex items-center justify-center shadow-sm shrink-0">
              <ScanText className="w-4.5 h-4.5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                Catat Struk Rinci &amp; Bukti Bayar
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Scan PDF &amp; OCR langsung di browser • 100% gratis tanpa API key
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
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Scanning / Saving State */}
          {isBusy && (
            <div className="py-7 px-4 rounded-2xl bg-gradient-to-br from-sky-50 via-white to-pink-50 dark:from-slate-800/80 dark:via-slate-900 dark:to-slate-800/80 border border-sky-200/80 dark:border-slate-700 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-sky-400 to-pink-400 flex items-center justify-center shadow-lg shadow-pink-500/20">
                <Loader2 className="w-8 h-8 text-white animate-spin" />
              </div>
              <div className="space-y-1.5">
                <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {status === 'saving'
                    ? 'Menyimpan ke Cloud Firestore...'
                    : 'Sedang membaca dokumen & mencatat otomatis...'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {progress.label}
                </p>
              </div>

              {/* Live progress bar */}
              <div className="max-w-xs mx-auto space-y-1.5">
                <div className="h-2.5 w-full rounded-full bg-sky-100 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-pink-500 transition-all duration-300"
                    style={{ width: `${Math.max(5, Math.min(100, progress.percent))}%` }}
                  />
                </div>
                <p className="text-[11px] font-bold font-num text-sky-700 dark:text-sky-300">
                  {Math.max(5, Math.min(100, progress.percent))}%
                </p>
              </div>

              {files.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                  {files.map((f, idx) => (
                    <span
                      key={`${f.name}-${idx}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 max-w-[210px] truncate"
                    >
                      <FileText className="w-3 h-3 text-sky-500 shrink-0" />
                      <span className="truncate">{f.name}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Done State (Single Receipt with Split Bill CTA) */}
          {status === 'done' && scannedSummary && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-sky-50 dark:from-emerald-950/40 dark:via-slate-900 dark:to-sky-950/30 border border-emerald-200 dark:border-emerald-800 text-center space-y-2.5">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-md">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Berhasil Dicatat Otomatis!
                </p>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {scannedSummary.title}
                </p>
                <p className="font-num text-2xl font-extrabold text-pink-600 dark:text-pink-300">
                  {formatRupiah(scannedSummary.amount)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {scannedSummary.items.length > 0
                    ? `${scannedSummary.items.length} baris item terdeteksi • ${scannedSummary.usedOcr ? 'OCR Browser' : 'PDF Teks'}`
                    : `Tersimpan ke Cloud Firestore • ${scannedSummary.usedOcr ? 'OCR Browser' : 'PDF Teks'}`}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const payload = {
                      title: scannedSummary.title,
                      totalAmount: scannedSummary.amount,
                      items: scannedSummary.items,
                      walletId: scannedSummary.walletId,
                    };
                    onClose();
                    onOpenSplitBillFromScan?.(payload);
                  }}
                  className="min-h-[46px] px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-md shadow-pink-500/20 cursor-pointer"
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Split Bill / Bagi Tagihan</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[46px] px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </div>
          )}

          {/* Error State */}
          {status === 'error' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 space-y-2">
                <div className="flex items-start gap-2.5 text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-bold">Dokumen Belum Berhasil Dicatat</p>
                    <p className="text-xs leading-relaxed break-words">
                      {error || 'Terjadi kendala saat membaca dokumen.'}
                    </p>
                  </div>
                </div>
              </div>

              {rawTextSnippet && (
                <details className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3 text-xs">
                  <summary className="cursor-pointer font-semibold text-slate-600 dark:text-slate-300">
                    Lihat teks mentah hasil pembacaan
                  </summary>
                  <pre className="mt-2 whitespace-pre-wrap break-words text-[10px] text-slate-500 dark:text-slate-400 max-h-36 overflow-y-auto font-mono">
                    {rawTextSnippet}
                  </pre>
                </details>
              )}

              {files.length > 0 && (
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {files.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      <div className="w-9 h-9 rounded-lg bg-pink-100 dark:bg-pink-950/60 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-pink-600 dark:text-pink-300" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {f.name}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          {f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
                            ? 'PDF e-Statement'
                            : 'Gambar'}{' '}
                          • {formatFileSize(f.size)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {files.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void runLocalScanAndSave(files)}
                    className="min-h-[46px] px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold shadow-md shadow-pink-500/20 inline-flex items-center justify-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Coba Scan Ulang</span>
                  </button>
                )}
                <label className="cursor-pointer min-h-[46px] px-4 rounded-2xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sky-700 dark:text-sky-300 text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-sky-50 dark:hover:bg-slate-700">
                  <Upload className="w-4 h-4" />
                  <span>Pilih File Lain</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,application/pdf"
                    onChange={handleFileInputChange}
                    className="hidden"
                  />
                </label>
              </div>

              {onOpenManualForm && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenManualForm();
                  }}
                  className="w-full min-h-[40px] rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Atau catat transaksi manual di formulir biasa
                </button>
              )}
            </div>
          )}

          {/* Idle State */}
          {status === 'idle' && (
            <div className="space-y-4">
              <div className="rounded-2xl border-2 border-dashed border-sky-200 dark:border-sky-800/80 bg-gradient-to-br from-sky-50/70 via-white to-pink-50/70 dark:from-slate-800/60 dark:via-slate-900 dark:to-slate-800/60 p-5 text-center space-y-3.5">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-white dark:bg-slate-800 border border-sky-100 dark:border-slate-700 shadow-xs flex items-center justify-center">
                  <Layers className="w-7 h-7 text-sky-500" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-800 dark:text-white">
                    Pilih struk, bukti transfer, atau e-Statement PDF
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Langsung dibaca di perangkatmu dengan <strong>PDF.js</strong> &amp; <strong>Tesseract OCR</strong> tanpa API key, lalu otomatis tersimpan ke Cloud Firestore.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <label className="cursor-pointer min-h-[48px] px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-700 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center justify-center gap-2 hover:bg-sky-50 dark:hover:bg-slate-700 shadow-xs">
                    <Upload className="w-4 h-4" />
                    <span>Upload Galeri / PDF</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*,application/pdf"
                      onChange={handleFileInputChange}
                      className="hidden"
                    />
                  </label>
                  <label className="cursor-pointer min-h-[48px] px-3 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-pink-500/20">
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

              <div className="rounded-2xl bg-sky-50/70 dark:bg-slate-800/60 border border-sky-100 dark:border-slate-700 p-3.5 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                <p className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Gratis penuh di browser (tanpa API key, maks. {MAX_FILES} file):</span>
                </p>
                <p>• PDF e-Statement Mandiri, blu BCA, SeaBank, BRI, BNI → diekstrak instan dengan PDF.js (fallback OCR otomatis jika PDF berupa scan).</p>
                <p>• Foto struk &amp; screenshot mutasi → dibaca dengan Tesseract OCR Bahasa Indonesia &amp; Inggris.</p>
                <p>• Otomatis deteksi Pemasukan/Pengeluaran, kategori, pindah saldo sendiri, lewati duplikat, &amp; simpan ke Cloud Firestore.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
