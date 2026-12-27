import { GoogleGenAI } from '@google/genai';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface IncomingFilePayload {
  name?: string;
  mimeType?: string;
  base64?: string;
}

interface IncomingCategory {
  id: string;
  name: string;
  type: 'expense' | 'income';
}

interface IncomingWallet {
  id: string;
  name: string;
  institution?: string;
}

const SCAN_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    documentType: {
      type: 'string',
      enum: ['receipt', 'statement'],
      description:
        'receipt jika 1 struk belanja/bukti transfer/QRIS tunggal; statement jika e-Statement/mutasi bank berisi daftar banyak transaksi.',
    },
    bankName: {
      type: 'string',
      description:
        'Nama bank atau e-wallet penerbit e-Statement (misal: Mandiri Tabungan NOW IDR, blu by BCA, SeaBank, GoPay). Kosongkan string jika struk biasa.',
    },
    accountHolder: {
      type: 'string',
      description: 'Nama pemilik rekening pada header dokumen jika tertera, kosongkan jika tidak ada.',
    },
    period: {
      type: 'string',
      description: 'Periode mutasi jika e-Statement (misal: 01 Des 2026 - 31 Des 2026), kosongkan jika tidak ada.',
    },
    summaryNote: {
      type: 'string',
      description: 'Catatan singkat Bahasa Indonesia tentang hasil pembacaan dokumen.',
    },
    transactions: {
      type: 'array',
      description: 'Daftar semua transaksi yang ditemukan pada seluruh halaman/file yang diunggah.',
      items: {
        type: 'object',
        properties: {
          dateRaw: {
            type: 'string',
            description:
              'Tanggal transaksi apa adanya dari dokumen (usahakan format YYYY-MM-DD jika terbaca, contoh: 2026-12-01).',
          },
          timeRaw: {
            type: 'string',
            description: 'Jam transaksi format HH:mm jika tertera (contoh: 14:35), kosongkan jika tidak ada.',
          },
          title: {
            type: 'string',
            description:
              'Nama toko/merchant/penerima/keterangan ringkas transaksi yang jelas dan rapi dalam Bahasa Indonesia.',
          },
          amountRaw: {
            type: 'string',
            description:
              'Nominal transaksi asli beserta tanda +/- bila ada (contoh: -2.443.728,00 atau +50.000,00 atau 45000).',
          },
          type: {
            type: 'string',
            enum: ['expense', 'income', 'transfer'],
            description:
              'expense untuk uang keluar/debit, income untuk uang masuk/kredit, transfer jika pindah saldo ke rekening milik pemilik akun yang sama.',
          },
          suggestedCategoryId: {
            type: 'string',
            description: 'ID kategori paling cocok dari daftar kategori yang diberikan.',
          },
          isSelfTransfer: {
            type: 'boolean',
            description:
              'true jika transaksi terlihat seperti transfer antar rekening milik nama pemilik akun yang sama.',
          },
          notes: {
            type: 'string',
            description: 'Keterangan tambahan lengkap dari kolom mutasi (misal nomor referensi atau nama pengirim).',
          },
          items: {
            type: 'array',
            description: 'Khusus struk belanja satuan: daftar rincian barang jika terbaca.',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                qty: { type: 'number' },
                price: { type: 'number' },
              },
              required: ['name', 'price'],
            },
          },
        },
        required: ['dateRaw', 'title', 'amountRaw', 'type'],
      },
    },
  },
  required: ['documentType', 'transactions'],
};

function stripMarkdownFences(raw: string): string {
  let text = (raw || '').trim();
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return text.slice(firstBrace, lastBrace + 1);
  }
  return text;
}

function cleanBase64(input: string): string {
  const trimmed = input.trim();
  const commaIdx = trimmed.indexOf(',');
  const raw = commaIdx >= 0 ? trimmed.slice(commaIdx + 1) : trimmed;
  return raw.replace(/\s+/g, '');
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '40mb' }));

  app.post('/api/scan-proof', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error:
            'Fitur Scan AI server belum dikonfigurasi (GEMINI_API_KEY tidak tersedia). Anda tetap bisa mencatat transaksi secara manual di bawah.',
        });
      }

      const body = req.body as {
        files?: IncomingFilePayload[];
        userName?: string;
        categories?: IncomingCategory[];
        wallets?: IncomingWallet[];
      };

      const rawFiles = Array.isArray(body?.files) ? body.files : [];
      if (rawFiles.length === 0) {
        return res.status(400).json({
          error: 'Silakan pilih minimal 1 foto struk, screenshot mutasi, atau file PDF terlebih dahulu.',
        });
      }
      if (rawFiles.length > 15) {
        return res.status(400).json({
          error: 'Maksimal 15 file gambar/PDF dalam satu kali analisis agar proses tetap cepat dan akurat.',
        });
      }

      const validContentBlocks: Array<
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'document'; mime_type: string; data: string }
        | { type: 'text'; text: string }
      > = [];

      for (const file of rawFiles) {
        const mime = (file.mimeType || '').toLowerCase().trim();
        const data = cleanBase64(file.base64 || '');
        if (!data) continue;

        if (mime === 'application/pdf') {
          validContentBlocks.push({
            type: 'document',
            mime_type: 'application/pdf',
            data,
          });
        } else if (mime.startsWith('image/')) {
          const safeMime =
            mime === 'image/jpg' ? 'image/jpeg' : mime;
          validContentBlocks.push({
            type: 'image',
            mime_type: safeMime,
            data,
          });
        }
      }

      if (validContentBlocks.length === 0) {
        return res.status(400).json({
          error: 'Format file tidak didukung. Gunakan foto JPG/PNG/WEBP/HEIC atau dokumen PDF.',
        });
      }

      const categories = Array.isArray(body.categories) ? body.categories : [];
      const wallets = Array.isArray(body.wallets) ? body.wallets : [];
      const userName = (body.userName || '').trim();

      const catListText =
        categories.length > 0
          ? categories.map((c) => `- ${c.id}: ${c.name} (${c.type})`).join('\n')
          : '- cat_food: Makan & Minum (expense)\n- cat_shopping: Belanja (expense)\n- cat_bills: Tagihan & Utilitas (expense)\n- cat_health: Kesehatan (expense)\n- cat_salary: Gaji & Tunjangan (income)';

      const walletListText =
        wallets.length > 0
          ? wallets.map((w) => `- ${w.name}${w.institution ? ` (${w.institution})` : ''}`).join('\n')
          : '(belum ada dompet terdaftar)';

      const prompt = [
        'Anda adalah analis akuntansi pribadi Indonesia yang sangat teliti.',
        'Tugas Anda: baca SELURUH gambar/halaman PDF yang dilampirkan, lalu ekstrak transaksi dalam format JSON sesuai skema.',
        '',
        'Aturan Deteksi Jenis Dokumen:',
        '1. Jika dokumen adalah 1 struk belanja, bukti QRIS, atau bukti transfer tunggal -> documentType: "receipt". Ekstrak tanggal, jam, nama toko/penerima, total akhir (bukan subtotal sebelum pajak), rincian item jika terlihat, dan kategori.',
        '2. Jika dokumen adalah tabel mutasi rekening / e-Statement bank atau e-wallet (misal Mandiri, blu by BCA, BCA, BRI, BNI, SeaBank, GoPay, DANA, OVO) -> documentType: "statement".',
        '   - Ekstrak SEMUA baris transaksi dari halaman pertama sampai terakhir (JANGAN dipotong atau diringkas).',
        '   - Abaikan baris header tabel, saldo awal/akhir ringkasan, dan footer halaman.',
        '   - Tentukan bankName dari header (misal "Mandiri Tabungan NOW IDR", "blu by BCA", "SeaBank").',
        '   - Tentukan accountHolder (nama pemilik rekening) dan period jika tertulis.',
        '',
        'Aturan Klasifikasi Tipe & Anti Salah Hitung:',
        '- Uang keluar / debit / tanda minus (-) -> type: "expense".',
        '- Uang masuk / kredit / tanda plus (+) / pengkreditan otomatis / gaji -> type: "income".',
        userName
          ? `- Nama pemilik akun aplikasi: "${userName}". Jika keterangan menunjukkan transfer ke/dari nama "${userName}" atau nama pemilik rekening yang sama di header (misal ke BANK DIGITAL BCA / SeaBank / Mandiri atas nama sama), set type: "transfer" dan isSelfTransfer: true.`
          : '- Jika keterangan menunjukkan transfer antar rekening atas nama pemilik yang sama dengan header e-Statement, set type: "transfer" dan isSelfTransfer: true.',
        '- Pemetaan kategori (gunakan ID persis dari daftar berikut):',
        catListText,
        '  * Biaya administrasi / biaya transaksi bank / meterai / admin -> kategori tagihan/utilitas (misal cat_bills atau kategori biaya admin yang tersedia).',
        '  * BPJS Kesehatan / rumah sakit / apotek / klinik -> kategori kesehatan (cat_health).',
        '  * Pembayaran QR / QRIS / restoran / kafe / makanan -> cat_food atau cat_shopping sesuai nama merchant.',
        '  * Pengkreditan otomatis / gaji / payroll / bunga tabungan -> cat_salary atau kategori income yang sesuai.',
        '',
        'Dompet pengguna yang terdaftar:',
        walletListText,
        '',
        'Format Tanggal & Nominal:',
        '- dateRaw: prioritaskan YYYY-MM-DD (jika tertulis "01 Dec 2026 23:59:00 WIB" tulis "2026-12-01" dan timeRaw "23:59").',
        '- amountRaw: salin nominal persis dengan tanda +/- bila ada (misal "-2.443.728,00" atau "+50.000,00").',
        '- Kembalikan HANYA JSON murni sesuai skema tanpa markdown fence atau penjelasan tambahan.',
      ].join('\n');

      validContentBlocks.push({ type: 'text', text: prompt });

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-2.5-flash',
        store: false,
        input: validContentBlocks,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: SCAN_RESPONSE_SCHEMA,
        },
      });

      const rawOutput = interaction.output_text || '';
      if (!rawOutput.trim()) {
        return res.status(502).json({
          error: 'AI tidak mengembalikan hasil pembacaan. Coba unggah foto yang lebih jelas atau resolusi lebih tinggi.',
        });
      }

      const cleaned = stripMarkdownFences(rawOutput);
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(cleaned) as Record<string, unknown>;
      } catch {
        console.error('[scan-proof] JSON parse failed. Sample:', rawOutput.slice(0, 400));
        return res.status(502).json({
          error:
            'Format jawaban AI belum terbaca dengan benar. Silakan tekan "Analisis Ulang" atau unggah per 1–3 halaman.',
        });
      }

      const txs = Array.isArray(parsed.transactions) ? parsed.transactions : [];
      return res.json({
        documentType: parsed.documentType === 'statement' ? 'statement' : 'receipt',
        bankName: typeof parsed.bankName === 'string' ? parsed.bankName.trim() : '',
        accountHolder: typeof parsed.accountHolder === 'string' ? parsed.accountHolder.trim() : '',
        period: typeof parsed.period === 'string' ? parsed.period.trim() : '',
        summaryNote: typeof parsed.summaryNote === 'string' ? parsed.summaryNote.trim() : '',
        transactions: txs,
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
      const msg = errorObj?.message || 'Terjadi kesalahan saat menganalisis dokumen.';
      console.error('[scan-proof] Error:', status, msg);

      if (status === 401 || status === 403 || /api[_ ]?key/i.test(msg)) {
        return res.status(403).json({
          error: 'Akses Gemini API ditolak. Periksa konfigurasi GEMINI_API_KEY di server.',
        });
      }
      if (status === 429 || /quota|rate/i.test(msg)) {
        return res.status(429).json({
          error: 'Batas pemakaian AI sementara tercapai. Tunggu beberapa saat lalu coba lagi.',
        });
      }
      if (status === 400) {
        return res.status(400).json({
          error: 'Ukuran atau format file tidak dapat diproses AI. Coba kompres gambar atau unggah per beberapa halaman PDF.',
        });
      }
      return res.status(500).json({
        error: `Gagal menganalisis dokumen: ${msg.slice(0, 180)}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req, res, next) => {
        if (req.method === 'GET' && !req.path.startsWith('/api/')) {
          return res.sendFile(path.join(distDir, 'index.html'));
        }
        return next();
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[mucuw] Server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('[mucuw] Failed to start server:', err);
  process.exit(1);
});
