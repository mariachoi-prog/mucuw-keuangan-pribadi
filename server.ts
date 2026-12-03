import 'dotenv/config';
import { GoogleGenAI, Type } from '@google/genai';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const GEMINI_MODEL = 'gemini-2.5-flash';

interface ScanReceiptBody {
  imageBase64?: string;
  mimeType?: string;
  walletNames?: string[];
}

interface ParseTextBody {
  text?: string;
  walletNames?: string[];
  source?: 'voice' | 'chat';
}

interface AiChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
}

interface AiChatBody {
  message?: string;
  history?: AiChatMessageInput[];
  financialContext?: Record<string, unknown>;
}

function getTodayYMDServer(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentHMServer(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const CATEGORY_GUIDE =
  'cat_food (Makan & Minum), cat_transport (Transportasi/Bensin/Parkir/Ojol), cat_shopping (Belanja/Retail/Minimarket), cat_bills (Tagihan & Utilitas/Listrik/Internet/Transfer Umum), cat_health (Kesehatan/Apotek), cat_fun (Hiburan), cat_edu (Pendidikan), cat_home (Rumah Tangga), cat_salary (Gaji), cat_freelance (Usaha/Freelance), cat_invest_return (Dividen/Imbal Hasil), cat_gift (Hadiah/Bonus)';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // 1. Scan Foto Struk Belanja Rinci (Itemized Receipt OCR) & Bukti Bayar / QRIS
  app.post('/api/scan-receipt', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY belum tersedia di environment server. Periksa panel Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as ScanReceiptBody;
    const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const mimeType =
      typeof body.mimeType === 'string' && body.mimeType.startsWith('image/')
        ? body.mimeType
        : 'image/jpeg';
    const walletNames = Array.isArray(body.walletNames)
      ? body.walletNames.filter((x): x is string => typeof x === 'string').slice(0, 20)
      : [];

    if (!rawBase64) {
      res.status(400).json({ error: 'Gambar struk atau bukti bayar tidak boleh kosong.' });
      return;
    }

    const base64Data = rawBase64.includes(',') ? rawBase64.split(',')[1] : rawBase64;
    const today = getTodayYMDServer();
    const currentHm = getCurrentHMServer();

    try {
      const prompt = [
        'Analisis gambar struk belanja, bukti transfer M-Banking, atau bukti pembayaran QRIS Indonesia berikut ini.',
        `Tanggal hari ini (gunakan jika tanggal di gambar tidak terbaca): ${today}, waktu sekarang: ${currentHm}.`,
        walletNames.length > 0
          ? `Daftar rekening/e-wallet pengguna saat ini: ${walletNames.join(', ')}.`
          : '',
        'Ekstrak data transaksi ke dalam JSON terstruktur sesuai skema:',
        '- type: "expense" untuk pembelian/pembayaran/transfer keluar, atau "income" jika bukti jelas menunjukkan transfer masuk / pemasukan.',
        '- amount: angka bulat Rupiah bersih tanpa titik/koma (contoh: 45000). Ambil total akhir / nominal transfer utama.',
        '- merchant: nama toko, merchant, atau judul ringkas transaksi (contoh: "Indomaret", "Transfer ke SeaBank", "QRIS Kopi Kenangan").',
        `- categoryId: pilih PALING SESUAI dari daftar ID ini: ${CATEGORY_GUIDE}.`,
        '- date: format YYYY-MM-DD.',
        '- time: format HH:mm (24 jam).',
        '- items: daftar rincian tiap barang yang tercantum di struk beserta jumlah (qty) dan harga total barisnya dalam Rupiah bulat. Jika ini bukti transfer non-itemized, kembalikan array kosong [].',
        '- itemsSummary: ringkasan singkat catatan transaksi atau rincian barang dalam satu kalimat.',
        '- detectedBankOrWallet: nama bank atau e-wallet yang tertera pada gambar (misal: Mandiri, BCA, BRI, BNI, SeaBank, Blu, Jago, GoPay, OVO, DANA, ShopeePay, QRIS, Tunai) atau string kosong jika tidak ada.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, description: 'expense or income' },
              amount: { type: Type.NUMBER, description: 'Total Rupiah integer' },
              merchant: { type: Type.STRING, description: 'Merchant name or transaction title' },
              categoryId: { type: Type.STRING, description: 'Matched category ID' },
              date: { type: Type.STRING, description: 'YYYY-MM-DD' },
              time: { type: Type.STRING, description: 'HH:mm' },
              items: {
                type: Type.ARRAY,
                description: 'Itemized receipt line items',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING, description: 'Nama barang / item' },
                    qty: { type: Type.NUMBER, description: 'Jumlah unit (default 1)' },
                    price: { type: Type.NUMBER, description: 'Subtotal harga barang dalam Rupiah bulat' },
                  },
                  required: ['name', 'price'],
                },
              },
              itemsSummary: { type: Type.STRING, description: 'Brief note or summary' },
              detectedBankOrWallet: { type: Type.STRING, description: 'Detected bank/e-wallet' },
            },
            required: ['type', 'amount', 'merchant', 'categoryId', 'date', 'time'],
          },
        },
      });

      const text = (response.text ?? '{}').trim();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
      const items = rawItems
        .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
        .map((it) => ({
          name: typeof it.name === 'string' ? it.name.trim().slice(0, 80) : 'Item',
          qty: Math.max(1, Math.round(Number(it.qty) || 1)),
          price: Math.max(0, Math.round(Number(it.price) || 0)),
        }))
        .filter((it) => it.name && it.price >= 0)
        .slice(0, 40);

      res.json({
        type: parsed.type === 'income' ? 'income' : 'expense',
        amount: Math.max(0, Math.round(Number(parsed.amount) || 0)),
        merchant:
          typeof parsed.merchant === 'string' && parsed.merchant.trim()
            ? parsed.merchant.trim().slice(0, 80)
            : 'Transaksi Scan Struk',
        categoryId: typeof parsed.categoryId === 'string' ? parsed.categoryId : 'cat_shopping',
        date:
          typeof parsed.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
            ? parsed.date
            : today,
        time:
          typeof parsed.time === 'string' && /^\d{2}:\d{2}$/.test(parsed.time)
            ? parsed.time
            : currentHm,
        items,
        itemsSummary: typeof parsed.itemsSummary === 'string' ? parsed.itemsSummary.trim() : '',
        detectedBankOrWallet:
          typeof parsed.detectedBankOrWallet === 'string'
            ? parsed.detectedBankOrWallet.trim()
            : '',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses gambar struk dengan AI.';
      console.error('Gemini scan-receipt error:', err);
      res.status(502).json({ error: msg });
    }
  });

  // 2. Parser Perintah Suara (Voice Command) & Teks Chat / Paste Notifikasi M-Banking
  app.post('/api/parse-transaction-text', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY belum tersedia di environment server. Periksa panel Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as ParseTextBody;
    const rawText = typeof body.text === 'string' ? body.text.trim().slice(0, 2000) : '';
    const walletNames = Array.isArray(body.walletNames)
      ? body.walletNames.filter((x): x is string => typeof x === 'string').slice(0, 20)
      : [];

    if (!rawText) {
      res.status(400).json({ error: 'Teks atau transkrip suara tidak boleh kosong.' });
      return;
    }

    const today = getTodayYMDServer();
    const currentHm = getCurrentHMServer();

    try {
      const prompt = [
        'Kamu adalah parser pencatatan keuangan Indonesia.',
        `Ubah input ${body.source === 'voice' ? 'perintah suara' : 'teks chat / notifikasi SMS / M-Banking'} berikut menjadi JSON transaksi terstruktur.`,
        `Input pengguna: """${rawText}"""`,
        `Tanggal referensi hari ini: ${today}, waktu: ${currentHm}.`,
        walletNames.length > 0
          ? `Rekening/dompet milik pengguna: ${walletNames.join(', ')}.`
          : '',
        'Aturan konversi angka bahasa Indonesia sehari-hari:',
        '- "35rb", "35 ribu", "35k" -> 35000; "5 juta", "5jt" -> 5000000; "1,5jt" -> 1500000.',
        '- Jika ada kata "terima gaji", "gajian", "masuk", "transfer masuk", "bonus", "kredit", maka type = "income". Jika pembelian/bayar/keluar/debit, maka type = "expense".',
        `- Pilih categoryId paling tepat dari: ${CATEGORY_GUIDE}.`,
        '- detectedBankOrWallet: nama rekening/bank/e-wallet yang disebut atau cocok dari notifikasi (misal: BCA, Mandiri, SeaBank, GoPay, DANA, Tunai).',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, description: 'expense or income' },
              amount: { type: Type.NUMBER, description: 'Nominal Rupiah bulat' },
              title: { type: Type.STRING, description: 'Judul transaksi ringkas & jelas' },
              categoryId: { type: Type.STRING, description: 'Matched category ID' },
              date: { type: Type.STRING, description: 'YYYY-MM-DD' },
              time: { type: Type.STRING, description: 'HH:mm' },
              detectedBankOrWallet: { type: Type.STRING, description: 'Bank/e-wallet name' },
              notes: { type: Type.STRING, description: 'Catatan singkat tambahan' },
            },
            required: ['type', 'amount', 'title', 'categoryId', 'date', 'time'],
          },
        },
      });

      const text = (response.text ?? '{}').trim();
      const parsed = JSON.parse(text) as Record<string, unknown>;

      res.json({
        type: parsed.type === 'income' ? 'income' : 'expense',
        amount: Math.max(0, Math.round(Number(parsed.amount) || 0)),
        title:
          typeof parsed.title === 'string' && parsed.title.trim()
            ? parsed.title.trim().slice(0, 80)
            : rawText.slice(0, 50),
        categoryId: typeof parsed.categoryId === 'string' ? parsed.categoryId : 'cat_food',
        date:
          typeof parsed.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
            ? parsed.date
            : today,
        time:
          typeof parsed.time === 'string' && /^\d{2}:\d{2}$/.test(parsed.time)
            ? parsed.time
            : currentHm,
        detectedBankOrWallet:
          typeof parsed.detectedBankOrWallet === 'string'
            ? parsed.detectedBankOrWallet.trim()
            : '',
        notes: typeof parsed.notes === 'string' ? parsed.notes.trim() : '',
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal memahami teks/suara transaksi dengan AI.';
      console.error('Gemini parse-transaction-text error:', err);
      res.status(502).json({ error: msg });
    }
  });

  // 3. AI Assistant Tanya Jawab Keuangan (Chat Analis Pribadi)
  app.post('/api/ai-chat', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY belum tersedia di environment server. Periksa panel Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as AiChatBody;
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1500) : '';
    if (!message) {
      res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
      return;
    }

    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (h): h is AiChatMessageInput =>
              Boolean(h) &&
              (h.role === 'user' || h.role === 'assistant') &&
              typeof h.text === 'string',
          )
          .slice(-8)
      : [];

    const contextJson = JSON.stringify(body.financialContext || {}).slice(0, 24000);

    try {
      const systemInstruction = [
        'Kamu adalah asisten analis keuangan pribadi berbahasa Indonesia yang ramah, ringkas, akurat, dan suportif.',
        'Jawablah pertanyaan pengguna HANYA berdasarkan data keuangan nyata pengguna yang diberikan di bawah ini (jangan mengarang angka atau transaksi fiktif).',
        'Format semua nilai uang dalam Rupiah Indonesia yang rapi (contoh: Rp 120.000).',
        'Jika data transaksi masih kosong (Rp 0), sampaikan dengan ramah bahwa datanya masih kosong dan sarankan langkah praktis untuk mulai mencatat.',
        'Gunakan poin singkat atau angka yang jelas agar mudah dibaca di layar HP.',
        `Tanggal hari ini: ${getTodayYMDServer()}.`,
        `DATA KEUANGAN PENGGUNA SAAT INI (JSON): ${contextJson}`,
      ].join('\n');

      const historyText = history
        .map((h) => `${h.role === 'user' ? 'Pengguna' : 'Asisten'}: ${h.text}`)
        .join('\n');

      const prompt = historyText
        ? `Riwayat percakapan terakhir:\n${historyText}\n\nPertanyaan pengguna terbaru:\n${message}`
        : message;

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction,
        },
      });

      const reply = (response.text ?? '').trim();
      if (!reply) {
        res.status(502).json({ error: 'AI tidak mengembalikan jawaban. Coba lagi sebentar.' });
        return;
      }

      res.json({ reply });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi AI Assistant.';
      console.error('Gemini ai-chat error:', err);
      res.status(502).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
