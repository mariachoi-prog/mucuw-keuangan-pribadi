import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { createWorker } from 'tesseract.js';
import { ReceiptLineItem, TransactionType } from '../types/tracker';
import { parseRupiahNumber, parseStatementDate } from './statementParser';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface LocalScanProgress {
  phase: 'pdf' | 'ocr' | 'parse';
  percent: number;
  label: string;
}

export interface ParsedDocumentTx {
  date: string;
  time: string;
  title: string;
  amount: number;
  type: TransactionType;
  notes: string;
  items: ReceiptLineItem[];
}

export interface ParsedDocumentResult {
  documentType: 'receipt' | 'statement';
  bankName: string;
  accountHolder: string;
  period: string;
  rawText: string;
  usedOcr: boolean;
  pageCount: number;
  transactions: ParsedDocumentTx[];
}

interface PositionedTextChunk {
  str: string;
  x: number;
  y: number;
}

function reconstructLinesFromPdfItems(items: unknown[]): string[] {
  const chunks: PositionedTextChunk[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as { str?: unknown; transform?: unknown };
    if (typeof item.str !== 'string') continue;
    const text = item.str.trim();
    if (!text) continue;
    const transform = Array.isArray(item.transform) ? item.transform : [];
    const x = typeof transform[4] === 'number' ? transform[4] : 0;
    const y = typeof transform[5] === 'number' ? transform[5] : 0;
    chunks.push({ str: text, x, y });
  }

  if (chunks.length === 0) return [];

  // Sort top-to-bottom (higher PDF y = higher on page), then left-to-right
  chunks.sort((a, b) => {
    const dy = b.y - a.y;
    if (Math.abs(dy) > 4.5) return dy;
    return a.x - b.x;
  });

  const rows: PositionedTextChunk[][] = [];
  for (const chunk of chunks) {
    const lastRow = rows[rows.length - 1];
    if (!lastRow || Math.abs(lastRow[0].y - chunk.y) > 4.5) {
      rows.push([chunk]);
    } else {
      lastRow.push(chunk);
    }
  }

  return rows
    .map((row) => {
      row.sort((a, b) => a.x - b.x);
      return row
        .map((c) => c.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    })
    .filter(Boolean);
}

async function runTesseractOnSource(
  source: File | Blob | HTMLCanvasElement,
  onProgress?: (p: LocalScanProgress) => void,
  labelPrefix = 'Membaca teks gambar (OCR)',
): Promise<string> {
  const progressHandler = (m: { status?: string; progress?: number }) => {
    if (!onProgress) return;
    const pct = typeof m.progress === 'number' ? Math.round(m.progress * 100) : 0;
    if (m.status === 'recognizing text') {
      onProgress({
        phase: 'ocr',
        percent: Math.max(5, Math.min(99, pct)),
        label: `${labelPrefix}... ${pct}%`,
      });
    } else if (m.status === 'loading tesseract core' || m.status === 'loading language traineddata') {
      onProgress({
        phase: 'ocr',
        percent: Math.max(5, Math.min(35, pct || 15)),
        label: 'Menyiapkan mesin OCR di browser...',
      });
    }
  };

  let worker;
  try {
    worker = await createWorker(['ind', 'eng'], 1, { logger: progressHandler });
  } catch {
    // Fallback to English-only model if Indonesian language pack cannot be fetched
    worker = await createWorker('eng', 1, { logger: progressHandler });
  }

  try {
    const result = await worker.recognize(source);
    return (result?.data?.text || '').trim();
  } finally {
    await worker.terminate();
  }
}

async function resizeImageIfHuge(file: File): Promise<File | HTMLCanvasElement> {
  if (typeof document === 'undefined' || !file.type.startsWith('image/')) return file;
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 2200;
      if (img.width <= maxDim && img.height <= maxDim) {
        resolve(file);
        return;
      }
      const scale = Math.min(maxDim / img.width, maxDim / img.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

async function extractPdfTextWithFallback(
  file: File,
  onProgress?: (p: LocalScanProgress) => void,
): Promise<{ text: string; pageCount: number; usedOcr: boolean }> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages || 0;
  const allLines: string[] = [];
  let usedOcr = false;

  for (let p = 1; p <= pageCount; p += 1) {
    onProgress?.({
      phase: 'pdf',
      percent: Math.round(((p - 1) / Math.max(1, pageCount)) * 85) + 5,
      label: `Membaca PDF halaman ${p}/${pageCount}...`,
    });

    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const lines = reconstructLinesFromPdfItems(content.items as unknown[]);
    const joined = lines.join('\n').trim();

    if (joined.length >= 30) {
      allLines.push(...lines);
    } else {
      // Scanned/image-only PDF page -> render to canvas & OCR locally via tesseract.js
      usedOcr = true;
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        const ocrText = await runTesseractOnSource(
          canvas,
          onProgress,
          `OCR halaman PDF ${p}/${pageCount}`,
        );
        if (ocrText) {
          allLines.push(
            ...ocrText
              .split(/\r?\n/)
              .map((l) => l.trim())
              .filter(Boolean),
          );
        }
      }
    }
  }

  return {
    text: allLines.join('\n'),
    pageCount,
    usedOcr,
  };
}

// =========================================================================
// Indonesian Bank Statement & Receipt Text Parser
// =========================================================================

const BANK_MATCHERS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(blu\s*by\s*bca|bca\s*digital|bank\s*digital\s*bca)\b/i, label: 'blu by BCA' },
  { pattern: /\b(mandiri\s*tabungan\s*now|livin|bank\s*mandiri|mandiri)\b/i, label: 'Mandiri' },
  { pattern: /\b(seabank|sea\s*bank)\b/i, label: 'SeaBank' },
  { pattern: /\b(bank\s*jago|jago)\b/i, label: 'Bank Jago' },
  { pattern: /\b(bank\s*central\s*asia|\bbca\b)\b/i, label: 'BCA' },
  { pattern: /\b(brimo|bank\s*bri|\bbri\b)\b/i, label: 'BRI' },
  { pattern: /\b(wondr|bank\s*bni|\bbni\b)\b/i, label: 'BNI' },
  { pattern: /\b(bank\s*syariah\s*indonesia|\bbsi\b)\b/i, label: 'BSI' },
  { pattern: /\b(cimb\s*niaga|octo\s*mobile|\bcimb\b)\b/i, label: 'CIMB Niaga' },
  { pattern: /\b(gopay|go-pay)\b/i, label: 'GoPay' },
  { pattern: /\b(shopeepay|shopee\s*pay)\b/i, label: 'ShopeePay' },
  { pattern: /\b\bdana\b/i, label: 'DANA' },
  { pattern: /\b\bovo\b/i, label: 'OVO' },
];

function detectBankName(text: string, fallbackFileName = ''): string {
  const sample = `${text.slice(0, 1500)} ${fallbackFileName}`;
  for (const m of BANK_MATCHERS) {
    if (m.pattern.test(sample)) return m.label;
  }
  return '';
}

function detectAccountHolder(lines: string[]): string {
  for (const line of lines.slice(0, 25)) {
    const m = line.match(
      /(?:nama(?:\s+pemilik|\s+nasabah)?|account\s*(?:holder|name)|pemilik\s*rekening|name)\s*[:|-]\s*([A-Za-z][A-Za-z .'-]{2,45})/i,
    );
    if (m) {
      const cleaned = m[1]
        .replace(/\b(no\.?\s*rek.*|nomor.*|periode.*|mata\s*uang.*)\b/i, '')
        .trim();
      if (cleaned.length >= 3) return cleaned;
    }
  }
  return '';
}

function detectPeriod(lines: string[]): { period: string; defaultYear: string } {
  const currentYear = String(new Date().getFullYear());
  for (const line of lines.slice(0, 25)) {
    const m = line.match(/(?:periode|period)\s*[:|-]\s*(.+)/i);
    if (m) {
      const yearMatch = m[1].match(/(20\d{2})/);
      return {
        period: m[1].trim().slice(0, 50),
        defaultYear: yearMatch ? yearMatch[1] : currentYear,
      };
    }
  }
  const anyYear = lines.slice(0, 20).join(' ').match(/\b(20\d{2})\b/);
  return { period: '', defaultYear: anyYear ? anyYear[1] : currentYear };
}

const MONTH_NAME_RX =
  '(?:jan(?:uari|uary)?|feb(?:ruari|ruary)?|mar(?:et|ch)?|apr(?:il)?|mei|may|jun(?:i|e)?|jul(?:i|y)?|agu(?:stus)?|ags|aug(?:ust)?|sep(?:t(?:ember)?)?|okt(?:ober)?|oct(?:ober)?|nov(?:ember)?|des(?:ember)?|dec(?:ember)?)';

const ROW_DATE_START_RX = new RegExp(
  `^(?:\\d{1,4}\\s+)?(\\d{1,2}[\\s\\-/.]+${MONTH_NAME_RX}[\\s\\-/.,]+\\d{2,4}|\\d{4}[-/]\\d{1,2}[-/]\\d{1,2}|\\d{1,2}[-/]\\d{1,2}[-/]\\d{2,4}|\\d{1,2}/\\d{1,2})(?:\\s+(\\d{1,2}:\\d{2}(?::\\d{2})?(?:\\s*(?:WIB|WITA|WIT))?))?\\b\\s*(.*)$`,
  'i',
);

const CURRENCY_TOKEN_RX =
  /(?:[+-−]\s*)?(?:Rp\.?\s*|IDR\s*)?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?(?:\s*(?:DB|DR|CR))?|(?:[+-−]\s*)(?:Rp\.?\s*|IDR\s*)?\d+(?:[.,]\d{2})?(?:\s*(?:DB|DR|CR))?|(?:Rp\.?\s*|IDR\s*)\d+(?:[.,]\d{2})?(?:\s*(?:DB|DR|CR))?/gi;

const STATEMENT_SKIP_RX =
  /^(?:no\.?\s+tanggal|tanggal\s+(?:posting|transaksi|valuta)|tgl\s+keterangan|saldo\s+awal|saldo\s+akhir|opening\s+balance|closing\s+balance|total\s+(?:mutasi|debet|debit|kredit|credit|transaksi|pengeluaran|pemasukan)|halaman\s+\d|page\s+\d|dicetak\s+(?:pada|oleh)|e-statement\s+ini|dokumen\s+ini|apabila\s+terdapat|kurs\s+valuta|catatan\s*:|nomor\s+rekening|no\.?\s*rekening|mata\s+uang|currency|periode|period|saldo\s+mengendap|batas\s+bawah|limit)/i;

function extractCurrencyMatches(line: string): Array<{
  raw: string;
  index: number;
  amount: number;
  sign: -1 | 0 | 1;
}> {
  const matches: Array<{ raw: string; index: number; amount: number; sign: -1 | 0 | 1 }> = [];
  const rx = new RegExp(CURRENCY_TOKEN_RX.source, 'gi');
  let m: RegExpExecArray | null;
  while ((m = rx.exec(line)) !== null) {
    const raw = m[0].trim();
    // Skip pure years or account-like huge strings without separators
    if (/^20\d{2}$/.test(raw.replace(/[^0-9]/g, ''))) continue;
    if (raw.replace(/[^0-9]/g, '').length > 14) continue;
    // Skip timestamps that slipped through
    if (/\d:\d/.test(raw)) continue;

    const { amount, sign } = parseRupiahNumber(raw);
    if (amount >= 100 && amount <= 9_999_999_999) {
      matches.push({ raw, index: m.index, amount, sign });
    }
  }
  return matches;
}

function normalizeDateToken(token: string, defaultYear: string): string {
  const clean = token.trim();
  if (/^\d{1,2}\/\d{1,2}$/.test(clean)) {
    return `${clean}/${defaultYear}`;
  }
  return clean;
}

function inferDirectionFromText(
  description: string,
  amountSign: -1 | 0 | 1,
): TransactionType {
  if (amountSign < 0) return 'expense';
  if (amountSign > 0) return 'income';

  const lower = description.toLowerCase();
  if (/\b(db|dr|debet|debit)\b/.test(lower)) return 'expense';
  if (/\b(cr|kredit|credit)\b/.test(lower)) return 'income';

  if (
    /(gaji|payroll|pengkreditan otomatis|uang masuk|dana masuk|bunga tabungan|cashback|bonus|refund|pengembalian|dividen|imbal hasil|transfer masuk|cr transfer|trf masuk)/.test(
      lower,
    )
  ) {
    return 'income';
  }
  if (
    /(biaya admin|administrasi|biaya transaksi|pembayaran|qris|pembelian|bpjs|tarik tunai|top ?up|tagihan|bayar|debet|debit|keluar)/.test(
      lower,
    )
  ) {
    return 'expense';
  }
  return 'expense';
}

function cleanTxTitle(rawDesc: string): string {
  let title = rawDesc
    .replace(/\b(?:DB|DR|CR|WIB|WITA|WIT)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-:/.,|]+|[\s\-:/.,|]+$/g, '')
    .trim();

  // Shorten very long bank description while preserving clarity
  if (title.length > 72) {
    title = `${title.slice(0, 72).trim()}...`;
  }
  return title || 'Transaksi Mutasi';
}

function parseStatementRows(lines: string[], defaultYear: string): ParsedDocumentTx[] {
  const groups: Array<{ dateRaw: string; timeRaw: string; textParts: string[] }> = [];
  let current: { dateRaw: string; timeRaw: string; textParts: string[] } | null = null;

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (!line || STATEMENT_SKIP_RX.test(line)) {
      continue;
    }

    const dateMatch = line.match(ROW_DATE_START_RX);
    if (dateMatch) {
      if (current) groups.push(current);
      current = {
        dateRaw: normalizeDateToken(dateMatch[1], defaultYear),
        timeRaw: (dateMatch[2] || '').trim(),
        textParts: dateMatch[3] ? [dateMatch[3].trim()] : [],
      };
      continue;
    }

    if (current) {
      // Stop absorbing footer disclaimers
      if (/^(?:s&k|syarat dan ketentuan|pt\s+bank\s+|call\s+center|hubungi|mandiri\s+call|halo\s+bca)/i.test(line)) {
        groups.push(current);
        current = null;
        continue;
      }
      // Keep multi-line description up to reasonable count
      if (current.textParts.length < 5) {
        current.textParts.push(line);
      }
    }
  }
  if (current) groups.push(current);

  const results: ParsedDocumentTx[] = [];

  for (const g of groups) {
    const fullRowText = g.textParts.join(' ').replace(/\s+/g, ' ').trim();
    if (!fullRowText) continue;
    if (/saldo\s+(?:awal|akhir)|opening\s+balance|closing\s+balance/i.test(fullRowText)) {
      continue;
    }

    const amounts = extractCurrencyMatches(fullRowText);
    if (amounts.length === 0) continue;

    // Choose transaction amount vs running balance:
    // 1. Prefer explicitly signed token (+/-) or DB/DR/CR token
    const explicit = amounts.find((a) => a.sign !== 0);
    let chosen = explicit;
    if (!chosen) {
      // 2. If 2+ amounts exist at the end of a bank row, the second-to-last is typically mutasi and last is saldo
      chosen = amounts.length >= 2 ? amounts[amounts.length - 2] : amounts[0];
    }

    // Remove trailing amount tokens from description to keep title clean
    let descWithoutAmounts = fullRowText;
    for (const a of [...amounts].reverse()) {
      const idx = descWithoutAmounts.lastIndexOf(a.raw);
      if (idx >= 0 && idx >= descWithoutAmounts.length - a.raw.length - 30) {
        descWithoutAmounts =
          descWithoutAmounts.slice(0, idx) + ' ' + descWithoutAmounts.slice(idx + a.raw.length);
      }
    }
    descWithoutAmounts = descWithoutAmounts.replace(/\s+/g, ' ').trim();

    const { date, time } = parseStatementDate(g.dateRaw, g.timeRaw);
    const type = inferDirectionFromText(descWithoutAmounts || fullRowText, chosen.sign);
    const title = cleanTxTitle(descWithoutAmounts || fullRowText);

    results.push({
      date,
      time,
      title,
      amount: chosen.amount,
      type,
      notes: fullRowText.length > title.length ? fullRowText.slice(0, 180) : '',
      items: [],
    });
  }

  return results;
}

const RECEIPT_GENERIC_HEADER_RX =
  /^(?:bukti\s+(?:transaksi|transfer|pembayaran|bayar)|transaksi\s+berhasil|pembayaran\s+berhasil|transfer\s+berhasil|struk|nota|receipt|invoice|e-receipt|selamat|terima\s+kasih|thank\s+you|npwp|jl\.|jalan|telp|phone|fax|kasir|cashier|tanggal|date|waktu|time|no\.?\s*(?:ref|struk|transaksi|order|inv)|ref\s*id|id\s+transaksi|metode|status|berhasil|selesai|rincian)/i;

function parseReceiptItems(lines: string[]): ReceiptLineItem[] {
  const items: ReceiptLineItem[] = [];
  for (const line of lines) {
    if (/(total|subtotal|sub\s*total|ppn|pajak|tax|diskon|discount|tunai|cash|kembalian|change|qris|bayar|saldo)/i.test(line)) {
      continue;
    }
    // Pattern: "Kopi Susu 2 x 15.000" or "Indomie Goreng 35.000"
    const mQty = line.match(/^([A-Za-z][A-Za-z0-9\s.&'-]{1,36}?)\s+(\d{1,3})\s*[xX@]\s*(?:Rp\.?\s*)?([\d.,]+)(?:\s+(?:Rp\.?\s*)?([\d.,]+))?$/);
    if (mQty) {
      const qty = Math.max(1, Number(mQty[2]) || 1);
      const priceVal = parseRupiahNumber(mQty[4] || mQty[3]).amount;
      if (priceVal >= 500) {
        items.push({ name: mQty[1].trim(), qty, price: mQty[4] ? priceVal : priceVal * qty });
        continue;
      }
    }
    const mSimple = line.match(/^([A-Za-z][A-Za-z0-9\s.&'-]{2,34}?)\s+(?:Rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+)$/);
    if (mSimple) {
      const priceVal = parseRupiahNumber(mSimple[2]).amount;
      if (priceVal >= 500) {
        items.push({ name: mSimple[1].trim(), qty: 1, price: priceVal });
      }
    }
  }
  return items.slice(0, 20);
}

function parseSingleReceipt(lines: string[], fallbackName: string): ParsedDocumentTx | null {
  const fullText = lines.join('\n');

  // 1) Date & time
  let foundDate = '';
  let foundTime = '';
  for (const line of lines) {
    const dm = line.match(
      new RegExp(
        `(\\d{1,2}[\\s\\-/.]+${MONTH_NAME_RX}[\\s\\-/.,]+\\d{2,4}|\\d{4}[-/]\\d{1,2}[-/]\\d{1,2}|\\d{1,2}[-/]\\d{1,2}[-/]\\d{2,4})`,
        'i',
      ),
    );
    if (dm && !foundDate) foundDate = dm[1];
    const tm = line.match(/\b(\d{1,2}:\d{2})(?::\d{2})?\b/);
    if (tm && !foundTime) foundTime = tm[1];
  }
  const { date, time } = parseStatementDate(foundDate, foundTime);

  // 2) Total amount (prioritize explicit total/nominal lines, avoid kembalian/change/tunai tendered)
  let bestAmount = 0;
  let bestScore = -1;
  let bestSign: -1 | 0 | 1 = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const lower = line.toLowerCase();
    if (/(kembalian|change|poin|point|hemat|diskon|discount|nomor|no\.?\s*rek|ref\s*id|id\s*transaksi|telepon|telp|npwp)/i.test(lower)) {
      continue;
    }

    const amounts = extractCurrencyMatches(line);
    // Sometimes "Total Bayar" label is on line i and "Rp 45.000" is alone on line i+1
    if (
      amounts.length === 0 &&
      /(grand\s*total|total\s*bayar|total\s*tagihan|jumlah\s*bayar|total\s*pembayaran|nominal)/i.test(lower) &&
      i + 1 < lines.length
    ) {
      const nextAmounts = extractCurrencyMatches(lines[i + 1]);
      if (nextAmounts.length > 0) {
        amounts.push(...nextAmounts);
      }
    }
    if (amounts.length === 0) continue;

    let lineScore = 1;
    if (/(grand\s*total|total\s*bayar|total\s*tagihan|total\s*pembayaran|total\s*transaksi)/i.test(lower)) {
      lineScore = 10;
    } else if (/\bnominal\b|\bjumlah\s*transfer\b|\bamount\b|\bjumlah\s*bayar\b/i.test(lower)) {
      lineScore = 9;
    } else if (/\btotal\b/i.test(lower) && !/sub\s*-?\s*total/i.test(lower)) {
      lineScore = 8;
    } else if (/\brp\b|\bidr\b/i.test(lower)) {
      lineScore = 4;
    }
    if (/sub\s*-?\s*total/i.test(lower)) lineScore = Math.min(lineScore, 3);
    if (/\btunai\b|\bcash\b/i.test(lower)) lineScore = Math.min(lineScore, 2);

    const candidate = amounts[amounts.length - 1];
    if (
      lineScore > bestScore ||
      (lineScore === bestScore && candidate.amount > bestAmount)
    ) {
      bestScore = lineScore;
      bestAmount = candidate.amount;
      bestSign = candidate.sign;
    }
  }

  if (bestAmount <= 0) return null;

  // 3) Merchant / recipient title
  let merchant = '';
  for (const line of lines) {
    const recipientMatch = line.match(
      /(?:nama\s*penerima|merchant|toko|tujuan|kepada|dibayar\s+ke)\s*[:|-]\s*(.+)/i,
    );
    if (recipientMatch) {
      const cleaned = recipientMatch[1].trim();
      if (cleaned.length >= 2) {
        merchant = cleaned.slice(0, 60);
        break;
      }
    }
  }

  if (!merchant) {
    for (const line of lines.slice(0, 8)) {
      const cleaned = line.replace(/\s+/g, ' ').trim();
      if (cleaned.length < 3 || cleaned.length > 52) continue;
      if (RECEIPT_GENERIC_HEADER_RX.test(cleaned)) continue;
      if (/^[\d\s\-/:.,+*#=]+$/.test(cleaned)) continue;
      if (extractCurrencyMatches(cleaned).length > 0 && cleaned.length < 22) continue;
      merchant = cleaned;
      break;
    }
  }

  if (!merchant) {
    const cleanFile = fallbackName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    merchant = cleanFile && !/^(img|pxl|dsc|wa|screenshot)/i.test(cleanFile)
      ? cleanFile.slice(0, 50)
      : 'Transaksi Struk';
  }

  // 4) Income vs Expense
  const type: TransactionType =
    bestSign > 0 ||
    /(uang\s*masuk|dana\s*diterima|berhasil\s*diterima|transfer\s*masuk|pengkreditan|saldo\s*masuk|terima\s*dana|gaji|payroll)/i.test(
      fullText,
    )
      ? 'income'
      : 'expense';

  const items = parseReceiptItems(lines);

  return {
    date,
    time,
    title: merchant,
    amount: bestAmount,
    type,
    notes: 'Diekstrak otomatis dari struk/bukti bayar',
    items,
  };
}

export async function scanFilesLocally(
  files: File[],
  onProgress?: (p: LocalScanProgress) => void,
): Promise<ParsedDocumentResult> {
  const combinedTexts: string[] = [];
  let usedOcr = false;
  let totalPages = 0;

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const fileLabel = files.length > 1 ? `(${i + 1}/${files.length}) ` : '';

    if (isPdf) {
      const pdfRes = await extractPdfTextWithFallback(file, (p) =>
        onProgress?.({
          ...p,
          label: `${fileLabel}${p.label}`,
        }),
      );
      totalPages += pdfRes.pageCount;
      if (pdfRes.usedOcr) usedOcr = true;
      if (pdfRes.text.trim()) combinedTexts.push(pdfRes.text);
    } else {
      usedOcr = true;
      totalPages += 1;
      onProgress?.({
        phase: 'ocr',
        percent: 10,
        label: `${fileLabel}Mempersiapkan gambar untuk OCR...`,
      });
      const prepared = await resizeImageIfHuge(file);
      const ocrText = await runTesseractOnSource(
        prepared,
        onProgress,
        `${fileLabel}OCR membaca gambar`,
      );
      if (ocrText.trim()) combinedTexts.push(ocrText);
    }
  }

  onProgress?.({
    phase: 'parse',
    percent: 96,
    label: 'Menganalisis tanggal, nominal, kategori & duplikat...',
  });

  const rawText = combinedTexts.join('\n').trim();
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return {
      documentType: 'receipt',
      bankName: '',
      accountHolder: '',
      period: '',
      rawText: '',
      usedOcr,
      pageCount: totalPages,
      transactions: [],
    };
  }

  const bankName = detectBankName(rawText, files[0]?.name || '');
  const accountHolder = detectAccountHolder(lines);
  const { period, defaultYear } = detectPeriod(lines);

  const hasStatementKeywords =
    /(e-statement|rekening\s*koran|mutasi\s*rekening|saldo\s*awal|saldo\s*akhir|tanggal\s*posting|posting\s*date|tabungan\s*now|riwayat\s*transaksi|laporan\s*transaksi)/i.test(
      rawText,
    );

  const statementRows = parseStatementRows(lines, defaultYear);
  const treatAsStatement =
    statementRows.length >= 2 || (hasStatementKeywords && statementRows.length >= 1);

  if (treatAsStatement) {
    return {
      documentType: 'statement',
      bankName,
      accountHolder,
      period,
      rawText,
      usedOcr,
      pageCount: totalPages,
      transactions: statementRows,
    };
  }

  const receipt = parseSingleReceipt(lines, files[0]?.name || 'Transaksi');
  return {
    documentType: 'receipt',
    bankName,
    accountHolder,
    period,
    rawText,
    usedOcr,
    pageCount: totalPages,
    transactions: receipt ? [receipt] : [],
  };
}
