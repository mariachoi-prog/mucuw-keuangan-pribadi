import 'dotenv/config';
import { GoogleGenAI, Type } from '@google/genai';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

interface ScanReceiptBody {
  imageBase64?: string;
  mimeType?: string;
  walletNames?: string[];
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.post('/api/scan-receipt', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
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
    const walletNames = Array.isArray(body.walletNames) ? body.walletNames.slice(0, 20) : [];

    if (!rawBase64) {
      res.status(400).json({ error: 'Gambar struk atau bukti bayar tidak boleh kosong.' });
      return;
    }

    const base64Data = rawBase64.includes(',') ? rawBase64.split(',')[1] : rawBase64;
    const today = getTodayYMDServer();
    const currentHm = getCurrentHMServer();

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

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
        '- categoryId: pilih PALING SESUAI dari daftar ID ini: cat_food (Makan & Minum), cat_transport (Transportasi/Bensin/Parkir/Ojol), cat_shopping (Belanja/Retail/Minimarket), cat_bills (Tagihan & Utilitas/Listrik/Internet/Transfer Umum), cat_health (Kesehatan/Apotek), cat_fun (Hiburan), cat_edu (Pendidikan), cat_home (Rumah Tangga), cat_salary (Gaji), cat_freelance (Usaha/Freelance), cat_invest_return (Dividen/Imbal Hasil), cat_gift (Hadiah/Bonus).',
        '- date: format YYYY-MM-DD.',
        '- time: format HH:mm (24 jam).',
        '- itemsSummary: ringkasan singkat rincian item yang dibeli atau berita transfer untuk kolom catatan.',
        '- detectedBankOrWallet: nama bank atau e-wallet yang tertera pada gambar (misal: Mandiri, BCA, BRI, BNI, SeaBank, Blu, Jago, GoPay, OVO, DANA, ShopeePay, QRIS, Tunai) atau string kosong jika tidak ada.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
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
              type: {
                type: Type.STRING,
                description: 'expense or income',
              },
              amount: {
                type: Type.NUMBER,
                description: 'Total transaction amount in Rupiah as clean integer',
              },
              merchant: {
                type: Type.STRING,
                description: 'Merchant name or transaction title',
              },
              categoryId: {
                type: Type.STRING,
                description: 'Matched category ID from provided list',
              },
              date: {
                type: Type.STRING,
                description: 'Transaction date in YYYY-MM-DD',
              },
              time: {
                type: Type.STRING,
                description: 'Transaction time in HH:mm',
              },
              itemsSummary: {
                type: Type.STRING,
                description: 'Optional list of purchased items or transfer note',
              },
              detectedBankOrWallet: {
                type: Type.STRING,
                description: 'Detected bank or e-wallet name if visible',
              },
            },
            required: ['type', 'amount', 'merchant', 'categoryId', 'date', 'time'],
          },
        },
      });

      const text = (response.text ?? '{}').trim();
      const parsed = JSON.parse(text) as Record<string, unknown>;

      res.json({
        type: parsed.type === 'income' ? 'income' : 'expense',
        amount: Math.max(0, Math.round(Number(parsed.amount) || 0)),
        merchant: typeof parsed.merchant === 'string' && parsed.merchant.trim()
          ? parsed.merchant.trim()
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
