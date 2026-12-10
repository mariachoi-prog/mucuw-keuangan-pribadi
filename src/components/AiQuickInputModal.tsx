import {
  Camera,
  CheckCircle2,
  MessageSquareText,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CategoryItem, TransactionItem, WalletAccount } from '../types/tracker';
import { formatRupiah, getCurrentTimeHM, getTodayYMD } from '../utils/format';
import { PawPrintIcon } from './PawAccent';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface AiQuickInputModalProps {
  open: boolean;
  initialMode: 'voice' | 'chat';
  onClose: () => void;
  wallets: WalletAccount[];
  categories: CategoryItem[];
  onSaveTransaction: (tx: Omit<TransactionItem, 'id'>) => void;
  onQuickAddWallet: (input: Omit<WalletAccount, 'id' | 'updatedAt'>) => WalletAccount;
  onSwitchToReceiptScan: (file?: File | null) => void;
  onMarkAiUsed: () => void;
}

const CHAT_EXAMPLES = [
  'kopi susu 25rb BCA',
  'BCA Debit Rp35.000 Indomaret',
  'Makan siang 35 ribu pakai GoPay',
  'Terima gaji 5 juta masuk Mandiri',
];

function parseIndonesianTransactionText(
  rawText: string,
  wallets: WalletAccount[],
  categories: CategoryItem[],
) {
  const lower = rawText.toLowerCase();

  // Detect income vs expense
  const incomeKeywords = [
    'terima gaji',
    'gajian',
    'gaji',
    'pemasukan',
    'transfer masuk',
    'dana masuk',
    'bonus',
    'dividen',
    'refund',
    'kredit',
    'dapat uang',
  ];
  const isIncome = incomeKeywords.some((kw) => lower.includes(kw));
  const type: 'income' | 'expense' = isIncome ? 'income' : 'expense';

  // Extract Indonesian currency amount (5jt, 1,5jt, 35rb, 35 ribu, 35k, Rp35.000)
  let amount = 0;
  const millionMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:jt|juta)\b/);
  const thousandMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:rb|ribu|k)\b/);
  const rpMatch = rawText.match(/(?:rp\.?\s*)([\d.,]+)/i);
  const plainNumberMatch = rawText.match(/\b(\d{4,9})\b/);

  if (millionMatch) {
    const val = parseFloat(millionMatch[1].replace(',', '.'));
    amount = Math.round(val * 1_000_000);
  } else if (thousandMatch) {
    const val = parseFloat(thousandMatch[1].replace(',', '.'));
    amount = Math.round(val * 1_000);
  } else if (rpMatch) {
    const cleaned = rpMatch[1].replace(/[^\d]/g, '');
    amount = Number(cleaned) || 0;
  } else if (plainNumberMatch) {
    amount = Number(plainNumberMatch[1]) || 0;
  }

  // Detect bank or wallet
  const knownBanks = [
    'mandiri',
    'livin',
    'bca',
    'blu',
    'seabank',
    'jago',
    'bri',
    'bni',
    'gopay',
    'ovo',
    'dana',
    'shopeepay',
    'qris',
    'tunai',
    'cash',
  ];
  let detectedBank = '';
  for (const w of wallets) {
    if (
      lower.includes(w.name.toLowerCase()) ||
      lower.includes(w.institution.toLowerCase())
    ) {
      detectedBank = w.name;
      break;
    }
  }
  if (!detectedBank) {
    const hit = knownBanks.find((b) => lower.includes(b));
    if (hit) detectedBank = hit.toUpperCase();
  }

  // Detect category
  let categoryId = type === 'income' ? 'cat_salary' : 'cat_food';
  if (type === 'income') {
    if (lower.includes('bonus') || lower.includes('hadiah')) categoryId = 'cat_gift';
    else if (lower.includes('dividen') || lower.includes('saham')) categoryId = 'cat_invest_return';
    else if (lower.includes('freelance') || lower.includes('usaha') || lower.includes('jual'))
      categoryId = 'cat_freelance';
  } else {
    if (
      lower.includes('bensin') ||
      lower.includes('gojek') ||
      lower.includes('grab') ||
      lower.includes('ojol') ||
      lower.includes('parkir') ||
      lower.includes('tol')
    ) {
      categoryId = 'cat_transport';
    } else if (
      lower.includes('indomaret') ||
      lower.includes('alfamart') ||
      lower.includes('belanja') ||
      lower.includes('shopee') ||
      lower.includes('tokopedia')
    ) {
      categoryId = 'cat_shopping';
    } else if (
      lower.includes('listrik') ||
      lower.includes('pln') ||
      lower.includes('wifi') ||
      lower.includes('internet') ||
      lower.includes('pulsa') ||
      lower.includes('tagihan')
    ) {
      categoryId = 'cat_bills';
    } else if (lower.includes('apotek') || lower.includes('dokter') || lower.includes('obat')) {
      categoryId = 'cat_health';
    } else if (lower.includes('nonton') || lower.includes('bioskop') || lower.includes('game')) {
      categoryId = 'cat_fun';
    }
  }

  if (!categories.some((c) => c.id === categoryId && c.type === type)) {
    categoryId = categories.find((c) => c.type === type)?.id || categoryId;
  }

  // Clean title
  const cleanedTitle = rawText
    .replace(/(?:rp\.?\s*[\d.,]+|\d+(?:[.,]\d+)?\s*(?:jt|juta|rb|ribu|k))/gi, '')
    .replace(/\b(pakai|via|dari|ke|masuk|debit|kredit)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    type,
    amount,
    title: (cleanedTitle || rawText).slice(0, 65),
    categoryId,
    detectedBankOrWallet: detectedBank,
  };
}

export function AiQuickInputModal({
  open,
  initialMode,
  onClose,
  wallets,
  categories,
  onSaveTransaction,
  onQuickAddWallet,
  onSwitchToReceiptScan,
  onMarkAiUsed,
}: AiQuickInputModalProps) {
  const [mode, setMode] = useState<'voice' | 'chat'>(initialMode);
  const [textInput, setTextInput] = useState('');
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draftReady, setDraftReady] = useState(false);

  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('cat_food');
  const [walletId, setWalletId] = useState(wallets[0]?.id || '');
  const [date, setDate] = useState(getTodayYMD());
  const [time, setTime] = useState(getCurrentTimeHM());
  const [notes, setNotes] = useState('');
  const [detectedBank, setDetectedBank] = useState('');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (!open) {
      recognitionRef.current?.stop();
      setListening(false);
      setError(null);
      setDraftReady(false);
      setTextInput('');
      return;
    }
    setWalletId(wallets[0]?.id || '');
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open && !walletId && wallets.length > 0) {
      setWalletId(wallets[0].id);
    }
  }, [open, walletId, wallets]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === txType),
    [categories, txType],
  );

  if (!open) return null;

  const matchWalletByBankName = (bankName: string): string => {
    if (!bankName || wallets.length === 0) return wallets[0]?.id || '';
    const needle = bankName.toLowerCase();
    const matched = wallets.find(
      (w) =>
        w.name.toLowerCase().includes(needle) ||
        needle.includes(w.name.toLowerCase()) ||
        w.institution.toLowerCase().includes(needle) ||
        needle.includes(w.institution.toLowerCase()),
    );
    return matched ? matched.id : wallets[0]?.id || '';
  };

  const parseLocally = (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) {
      setError('Masukkan teks atau perintah suara terlebih dahulu.');
      return;
    }
    setError(null);
    const parsed = parseIndonesianTransactionText(clean, wallets, categories);
    setTxType(parsed.type);
    setAmountStr(parsed.amount > 0 ? String(parsed.amount) : '');
    setTitle(parsed.title || clean);
    setCategoryId(parsed.categoryId);
    setDate(getTodayYMD());
    setTime(getCurrentTimeHM());
    setNotes(clean);
    setDetectedBank(parsed.detectedBankOrWallet);
    setWalletId(matchWalletByBankName(parsed.detectedBankOrWallet));
    setDraftReady(true);
    onMarkAiUsed();
  };

  const toggleVoiceRecording = () => {
    setError(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setSpeechSupported(false);
      setError(
        'Browser ini belum mendukung rekaman suara langsung. Kamu tetap bisa mengetik kalimat di kolom di bawah.',
      );
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'id-ID';
      rec.continuous = false;
      rec.interimResults = true;

      let latestTranscript = '';
      rec.onresult = (event) => {
        let full = '';
        for (let i = 0; i < event.results.length; i += 1) {
          full += event.results[i][0].transcript;
        }
        latestTranscript = full.trim();
        setTextInput(latestTranscript);
      };
      rec.onerror = (ev) => {
        setListening(false);
        if (ev.error === 'not-allowed') {
          setError('Izin mikrofon ditolak browser. Ketik perintah langsung di kolom bawah ya.');
        } else {
          setError('Tidak ada suara terdeteksi. Coba bicara lagi atau ketik manual.');
        }
      };
      rec.onend = () => {
        setListening(false);
        if (latestTranscript) {
          parseLocally(latestTranscript);
        }
      };

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      setError('Gagal menyalakan mikrofon. Gunakan kolom teks di bawah.');
    }
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(amountStr.replace(/[^0-9]/g, '')) || 0;
    if (amount <= 0) {
      setError('Nominal harus lebih dari Rp 0.');
      return;
    }
    let chosenWalletId = walletId;
    if (!chosenWalletId) {
      const created = onQuickAddWallet({
        name: detectedBank || 'Dompet Utama',
        institution: detectedBank || 'Tunai',
        group: 'cash',
        balance: 0,
      });
      chosenWalletId = created.id;
    }

    onSaveTransaction({
      type: txType,
      amount,
      title: title.trim() || 'Transaksi Catat Kilat',
      categoryId,
      walletId: chosenWalletId,
      date: date || getTodayYMD(),
      time: time || getCurrentTimeHM(),
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-600" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Catat Kilat Suara & Teks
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
          {/* Switcher Tab Suara vs Chat */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('voice');
                setError(null);
              }}
              className={`min-h-[40px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                mode === 'voice'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Mic className="w-4 h-4" />
              <span>Perintah Suara</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('chat');
                setError(null);
              }}
              className={`min-h-[40px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                mode === 'chat'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <MessageSquareText className="w-4 h-4" />
              <span>Chat / Paste Notif</span>
            </button>
          </div>

          {mode === 'voice' && (
            <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-slate-900 border border-blue-200/80 dark:border-blue-900/60 text-center space-y-3">
              <button
                type="button"
                onClick={toggleVoiceRecording}
                aria-label={listening ? 'Hentikan rekaman suara' : 'Mulai bicara'}
                className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center text-white shadow-lg transition-transform active:scale-95 ${
                  listening
                    ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/30'
                    : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/30'
                }`}
              >
                {listening ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
              </button>

              <div className="h-7 flex items-center justify-center gap-1.5" aria-hidden="true">
                {[0.5, 0.9, 0.6, 1, 0.75, 0.95, 0.55, 0.85, 0.5].map((scale, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 rounded-full transition-transform duration-150 ${
                      listening
                        ? 'bg-blue-600 dark:bg-blue-400 animate-pulse'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                    style={{
                      height: '24px',
                      transform: listening ? `scaleY(${scale})` : 'scaleY(0.25)',
                    }}
                  />
                ))}
              </div>

              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {listening
                  ? 'Mendengarkan... Ucapkan seperti: "Makan siang 35 ribu pakai GoPay"'
                  : speechSupported
                    ? 'Ketuk mikrofon lalu ucapkan transaksimu secara santai'
                    : 'Ketik kalimat perintah transaksimu di kolom bawah'}
              </p>
            </div>
          )}

          {mode === 'chat' && (
            <div className="space-y-2.5">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Ketik singkat atau tempel (paste) teks notifikasi SMS / M-Banking:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CHAT_EXAMPLES.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setTextInput(ex)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-blue-400"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>

              <label className="cursor-pointer w-full min-h-[42px] px-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs font-bold text-blue-700 dark:text-blue-300 flex items-center justify-center gap-2 hover:bg-blue-100">
                <Camera className="w-4 h-4" />
                <span>Atau Unggah Foto Struk / Bukti Transfer</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) {
                      onClose();
                      onSwitchToReceiptScan(file);
                    }
                  }}
                />
              </label>
            </div>
          )}

          {/* Input Text + Parse Button */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              parseLocally(textInput);
            }}
            className="space-y-2"
          >
            <textarea
              rows={2}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={
                mode === 'voice'
                  ? 'Transkrip suara muncul di sini (bisa diedit) -> cth: Makan siang 35 ribu pakai GoPay'
                  : 'cth: kopi susu 25rb BCA atau tempel teks mutasi BCA Debit Rp35.000...'
              }
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={!textInput.trim()}
              className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-md shadow-pink-500/20"
            >
              <Send className="w-4 h-4" />
              <span>Ubah Jadi Draf Transaksi</span>
            </button>
          </form>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {draftReady && (
            <form
              onSubmit={handleSaveDraft}
              className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Draf Transaksi Siap Simpan</span>
                </span>
                {detectedBank && (
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Deteksi: {detectedBank}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('expense');
                    if (!categories.some((c) => c.id === categoryId && c.type === 'expense')) {
                      setCategoryId('cat_food');
                    }
                  }}
                  className={`h-8 rounded-lg text-xs font-bold ${
                    txType === 'expense'
                      ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600'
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
                      setCategoryId('cat_salary');
                    }
                  }}
                  className={`h-8 rounded-lg text-xs font-bold ${
                    txType === 'income'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Pemasukan
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold font-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Judul
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Kategori
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    {filteredCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.emoji ? `${c.emoji} ` : ''}
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Rekening / Dompet ({wallets.length} tersedia)
                  </label>
                  {wallets.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Otomatis membuat dompet default saat disimpan.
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
                            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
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
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 shadow-md shadow-pink-500/20"
              >
                <PawPrintIcon className="w-4 h-4 text-white" />
                <Plus className="w-4 h-4" />
                <span>Simpan Transaksi ke Firestore</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
