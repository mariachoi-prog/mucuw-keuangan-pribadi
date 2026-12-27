import { CategoryItem, TransactionItem, TransactionType, WalletAccount } from '../types/tracker';
import { getCurrentTimeHM, getTodayYMD } from './format';

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  januari: '01',
  january: '01',
  feb: '02',
  februari: '02',
  february: '02',
  mar: '03',
  maret: '03',
  march: '03',
  apr: '04',
  april: '04',
  mei: '05',
  may: '05',
  jun: '06',
  juni: '06',
  june: '06',
  jul: '07',
  juli: '07',
  july: '07',
  agu: '08',
  ags: '08',
  agustus: '08',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  okt: '10',
  oktober: '10',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  des: '12',
  desember: '12',
  dec: '12',
  december: '12',
};

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function isValidYMD(year: number, month: number, day: number): boolean {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(year, month - 1, day);
  return dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day;
}

/**
 * Safely normalizes Indonesian/English receipt & e-Statement dates (e.g.
 * "01 Dec 2026 23:59:00 WIB", "01 Des 2026", "01/12/2026", "2026-12-01")
 * into ISO YYYY-MM-DD and HH:mm without ever throwing DOMException/SyntaxError.
 */
export function parseStatementDate(
  rawDate?: string | null,
  rawTime?: string | null,
): { date: string; time: string } {
  const fallbackDate = getTodayYMD();
  const fallbackTime = getCurrentTimeHM();

  const source = String(rawDate || '').trim();
  const timeSource = String(rawTime || '').trim();

  let detectedTime = '';
  const timeCandidate = `${timeSource} ${source}`;
  const timeMatch = timeCandidate.match(/(\d{1,2}):(\d{2})(?::\d{2})?/);
  if (timeMatch) {
    const h = Number(timeMatch[1]);
    const m = Number(timeMatch[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      detectedTime = `${pad2(h)}:${pad2(m)}`;
    }
  }

  if (!source) {
    return { date: fallbackDate, time: detectedTime || fallbackTime };
  }

  // 1) ISO YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = source.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (isValidYMD(y, m, d)) {
      return { date: `${y}-${pad2(m)}-${pad2(d)}`, time: detectedTime || fallbackTime };
    }
  }

  // 2) DD MMM YYYY or DD MMMM YYYY (Indonesian/English)
  const wordMatch = source.toLowerCase().match(/(\d{1,2})[\s\-/.]+([a-z]+)[\s\-/.,]+(\d{2,4})/);
  if (wordMatch) {
    const d = Number(wordMatch[1]);
    const monthToken = wordMatch[2].replace(/[^a-z]/g, '');
    const mStr = MONTH_MAP[monthToken] || MONTH_MAP[monthToken.slice(0, 3)];
    let y = Number(wordMatch[3]);
    if (y < 100) y += 2000;
    if (mStr && isValidYMD(y, Number(mStr), d)) {
      return { date: `${y}-${mStr}-${pad2(d)}`, time: detectedTime || fallbackTime };
    }
  }

  // 3) DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = source.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (dmyMatch) {
    let d = Number(dmyMatch[1]);
    let m = Number(dmyMatch[2]);
    let y = Number(dmyMatch[3]);
    if (y < 100) y += 2000;
    // Handle MM/DD/YYYY only if second number > 12 and first <= 12
    if (m > 12 && d <= 12) {
      const tmp = d;
      d = m;
      m = tmp;
    }
    if (isValidYMD(y, m, d)) {
      return { date: `${y}-${pad2(m)}-${pad2(d)}`, time: detectedTime || fallbackTime };
    }
  }

  // 4) Fallback native Date check
  const parsedNative = Date.parse(source);
  if (!Number.isNaN(parsedNative)) {
    const dt = new Date(parsedNative);
    const y = dt.getFullYear();
    const m = dt.getMonth() + 1;
    const d = dt.getDate();
    if (isValidYMD(y, m, d)) {
      return { date: `${y}-${pad2(m)}-${pad2(d)}`, time: detectedTime || fallbackTime };
    }
  }

  return { date: fallbackDate, time: detectedTime || fallbackTime };
}

/**
 * Normalizes Rupiah strings in dot/comma formats:
 * - "-2.443.728,00" -> { amount: 2443728, sign: -1 }
 * - "+50.000,00"    -> { amount: 50000, sign: 1 }
 * - "Rp 125.000"    -> { amount: 125000, sign: 0 }
 * - "1,250,000.50"  -> { amount: 1250001, sign: 0 }
 */
export function parseRupiahNumber(raw: string | number | null | undefined): {
  amount: number;
  sign: -1 | 0 | 1;
} {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return {
      amount: Math.round(Math.abs(raw)),
      sign: raw < 0 ? -1 : raw > 0 ? 1 : 0,
    };
  }

  const str = String(raw || '').trim();
  if (!str) return { amount: 0, sign: 0 };

  let sign: -1 | 0 | 1 = 0;
  if (/^\s*[-−(]/.test(str) || /\bDB\b|\bDR\b/i.test(str)) {
    sign = -1;
  } else if (/^\s*\+/.test(str) || /\bCR\b/i.test(str)) {
    sign = 1;
  }

  // Keep only digits, comma, and dot
  let cleaned = str.replace(/[^0-9.,]/g, '');
  if (!cleaned) return { amount: 0, sign };

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');

  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      // Indonesian style: 2.443.728,00
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // English style: 2,443,728.00
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    const afterComma = cleaned.length - lastComma - 1;
    if (afterComma === 2) {
      cleaned = cleaned.replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (lastDot > -1) {
    const dots = cleaned.split('.').length - 1;
    const afterDot = cleaned.length - lastDot - 1;
    if (dots > 1 || afterDot === 3) {
      cleaned = cleaned.replace(/\./g, '');
    }
  }

  const num = Number.parseFloat(cleaned);
  if (!Number.isFinite(num)) return { amount: 0, sign };
  return { amount: Math.round(Math.abs(num)), sign };
}

export function stripJsonFences(raw: string): string {
  let text = String(raw || '').trim();
  if (text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) {
    return text.slice(start, end + 1);
  }
  return text;
}

export function safeJsonParse<T>(raw: string): T | null {
  try {
    return JSON.parse(stripJsonFences(raw)) as T;
  } catch {
    return null;
  }
}

export function normalizeTextForMatch(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchWalletFromBankName(bankName: string, wallets: WalletAccount[]): string {
  if (!wallets.length) return '';
  const needle = normalizeTextForMatch(bankName);
  if (!needle) return wallets[0].id;

  const aliases: Array<{ keys: string[]; patterns: string[] }> = [
    { keys: ['mandiri', 'livin'], patterns: ['mandiri', 'livin'] },
    { keys: ['blu', 'bank digital bca', 'bca digital'], patterns: ['blu', 'bca digital'] },
    { keys: ['bca', 'central asia'], patterns: ['bca'] },
    { keys: ['seabank', 'sea bank'], patterns: ['seabank', 'sea bank'] },
    { keys: ['jago'], patterns: ['jago'] },
    { keys: ['bri', 'brimo'], patterns: ['bri', 'brimo'] },
    { keys: ['bni', 'wondr'], patterns: ['bni', 'wondr'] },
    { keys: ['bsi', 'syariah'], patterns: ['bsi', 'syariah'] },
    { keys: ['cimb', 'niaga', 'octo'], patterns: ['cimb', 'niaga', 'octo'] },
    { keys: ['gopay'], patterns: ['gopay', 'go pay'] },
    { keys: ['dana'], patterns: ['dana'] },
    { keys: ['ovo'], patterns: ['ovo'] },
    { keys: ['shopeepay', 'shopee pay'], patterns: ['shopeepay', 'shopee'] },
  ];

  // Direct substring match against wallet name / institution first
  for (const w of wallets) {
    const wName = normalizeTextForMatch(`${w.name} ${w.institution}`);
    if (needle.includes(wName) || wName.includes(needle)) {
      return w.id;
    }
  }

  for (const alias of aliases) {
    if (alias.keys.some((k) => needle.includes(k))) {
      const found = wallets.find((w) => {
        const wText = normalizeTextForMatch(`${w.name} ${w.institution}`);
        if (alias.keys.includes('bca') && !alias.keys.includes('blu') && wText.includes('blu')) {
          return false;
        }
        return alias.patterns.some((p) => wText.includes(p));
      });
      if (found) return found.id;
    }
  }

  return wallets[0].id;
}

export function detectSelfTransfer(
  title: string,
  notes: string,
  userName: string,
  accountHolder: string,
  sourceWalletId: string,
  wallets: WalletAccount[],
): { isSelfTransfer: boolean; matchedToWalletId?: string } {
  const combined = normalizeTextForMatch(`${title} ${notes}`);
  const ownerCandidates = [userName, accountHolder]
    .map((n) => normalizeTextForMatch(n))
    .filter((n) => n.length >= 4);

  const hasTransferKeyword =
    /(transfer|trf|bi fast|bifast|pindah saldo|top ?up|setor|pemindahan|ke bank|dari bank|bank digital)/.test(
      combined,
    );

  const matchesOwnerName = ownerCandidates.some((owner) => {
    if (combined.includes(owner)) return true;
    const tokens = owner.split(' ').filter((t) => t.length >= 3);
    if (tokens.length >= 2) {
      return tokens.slice(0, 2).every((t) => combined.includes(t));
    }
    return false;
  });

  // Try matching a different wallet inside user's accounts
  const otherWallets = wallets.filter((w) => w.id !== sourceWalletId);
  let matchedToWalletId: string | undefined;
  for (const w of otherWallets) {
    const wNorm = normalizeTextForMatch(w.name);
    const iNorm = normalizeTextForMatch(w.institution);
    const checks = [wNorm, iNorm].filter((s) => s.length >= 3);
    if (
      checks.some((c) => combined.includes(c)) ||
      (combined.includes('bank digital bca') && `${wNorm} ${iNorm}`.includes('blu')) ||
      (combined.includes('seabank') && `${wNorm} ${iNorm}`.includes('sea'))
    ) {
      matchedToWalletId = w.id;
      break;
    }
  }

  const isSelfTransfer = Boolean(
    hasTransferKeyword && (matchesOwnerName || (matchedToWalletId && /top ?up|pindah/.test(combined))),
  );

  return { isSelfTransfer, matchedToWalletId };
}

export function guessCategoryId(
  title: string,
  notes: string,
  type: TransactionType,
  categories: CategoryItem[],
  suggestedId?: string,
): string {
  const targetType: 'income' | 'expense' = type === 'income' ? 'income' : 'expense';
  const sameType = categories.filter((c) => c.type === targetType);
  if (sameType.length === 0) return categories[0]?.id || 'cat_shopping';

  // Use server-suggested ID if it exists and matches type
  if (suggestedId && sameType.some((c) => c.id === suggestedId)) {
    return suggestedId;
  }

  const text = normalizeTextForMatch(`${title} ${notes}`);
  const findByKeywords = (catIds: string[], nameRegex: RegExp): string | undefined => {
    for (const id of catIds) {
      const found = sameType.find((c) => c.id === id);
      if (found) return found.id;
    }
    return sameType.find((c) => nameRegex.test(normalizeTextForMatch(c.name)))?.id;
  };

  if (targetType === 'income') {
    if (/(gaji|payroll|pengkreditan otomatis|salary|tunjangan|bunga tabungan|bonus)/.test(text)) {
      return findByKeywords(['cat_salary'], /gaji|tunjangan/) || sameType[0].id;
    }
    if (/(dividen|imbal hasil|kupon|reksa|saham|bunga)/.test(text)) {
      return findByKeywords(['cat_invest_return'], /dividen|imbal|invest/) || sameType[0].id;
    }
    if (/(hadiah|gift|cashback|reward|refund|pengembalian)/.test(text)) {
      return findByKeywords(['cat_gift'], /hadiah|bonus/) || sameType[0].id;
    }
    return findByKeywords(['cat_freelance', 'cat_salary'], /usaha|freelance|gaji/) || sameType[0].id;
  }

  // Expense mappings
  if (/(admin|administrasi|biaya transaksi|biaya layanan|meterai|pajak|listrik|pln|pdam|wifi|indihome|telkom|pulsa|paket data|tagihan|cicilan)/.test(text)) {
    return findByKeywords(['cat_bills'], /tagihan|utilitas|admin/) || sameType[0].id;
  }
  if (/(bpjs|kesehatan|apotek|kimia farma|klinik|rumah sakit|dokter|obat|halodoc)/.test(text)) {
    return findByKeywords(['cat_health'], /kesehatan/) || sameType[0].id;
  }
  if (/(gojek|goride|gocar|grab|maxim|kereta|mrt|krl|tj|transjakarta|tol|bensin|pertamina|spbu|parkir|tiket)/.test(text)) {
    return findByKeywords(['cat_transport'], /transport/) || sameType[0].id;
  }
  if (/(kopi|coffee|starbucks|kenangan|janji jiwa|resto|warung|rumah makan|kfc|mcd|hokben|bakmi|mie|ayam|nasi|grabfood|gofood|shopeefood|fnb|cafe|kafe|bakery)/.test(text)) {
    return findByKeywords(['cat_food'], /makan|minum/) || sameType[0].id;
  }
  if (/(spotify|netflix|bioskop|cgv|xxi|game|steam|playstation|hiburan|youtube)/.test(text)) {
    return findByKeywords(['cat_fun'], /hiburan/) || sameType[0].id;
  }
  if (/(kampus|kuliah|sekolah|kursus|buku|gramedia|pendidikan|udemy)/.test(text)) {
    return findByKeywords(['cat_edu'], /pendidikan/) || sameType[0].id;
  }
  if (/(kos|kontrakan|sewa rumah|furnitur|ace hardware|ikea|rumah tangga)/.test(text)) {
    return findByKeywords(['cat_home'], /rumah/) || sameType[0].id;
  }
  if (/(qris|pembayaran qr|merchant|indomaret|alfamart|superindo|hypermart|shopee|tokopedia|lazada|blibli|tiktok shop|belanja)/.test(text)) {
    return findByKeywords(['cat_shopping'], /belanja/) || sameType[0].id;
  }

  return sameType[0].id;
}

export function buildTxFingerprint(date: string, amount: number, title: string): string {
  const normTitle = normalizeTextForMatch(title).slice(0, 32);
  return `${date}|${Math.round(amount)}|${normTitle}`;
}

export function titlesAreSimilar(a: string, b: string): boolean {
  const na = normalizeTextForMatch(a);
  const nb = normalizeTextForMatch(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 6 && nb.length >= 6 && (na.includes(nb) || nb.includes(na))) return true;
  const tokensA = new Set(na.split(' ').filter((t) => t.length >= 3));
  const tokensB = nb.split(' ').filter((t) => t.length >= 3);
  if (tokensA.size === 0 || tokensB.length === 0) return false;
  let hits = 0;
  for (const t of tokensB) {
    if (tokensA.has(t)) hits += 1;
  }
  return hits / Math.max(tokensA.size, tokensB.length) >= 0.6;
}

export function checkIsDuplicate(
  candidate: { date: string; amount: number; title: string },
  existingTransactions: TransactionItem[],
  seenInBatch: Array<{ date: string; amount: number; title: string }>,
): { isDuplicate: boolean; reason?: string } {
  for (const ex of existingTransactions) {
    if (
      ex.date === candidate.date &&
      Math.round(ex.amount) === Math.round(candidate.amount) &&
      titlesAreSimilar(ex.title, candidate.title)
    ) {
      return {
        isDuplicate: true,
        reason: `Cocok dengan riwayat "${ex.title}" (${ex.date})`,
      };
    }
  }
  for (const seen of seenInBatch) {
    if (
      seen.date === candidate.date &&
      Math.round(seen.amount) === Math.round(candidate.amount) &&
      titlesAreSimilar(seen.title, candidate.title)
    ) {
      return {
        isDuplicate: true,
        reason: 'Terdeteksi ganda di dalam halaman yang diunggah',
      };
    }
  }
  return { isDuplicate: false };
}

export interface UploadedProofFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  base64: string;
  previewUrl?: string;
}

export function readFileAsProofPayload(file: File): Promise<UploadedProofFile> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Gagal membaca file "${file.name}".`));
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error(`Format data file "${file.name}" tidak valid.`));
        return;
      }
      const commaIdx = reader.result.indexOf(',');
      const base64 = commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : reader.result;
      const mimeType =
        file.type ||
        (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');

      resolve({
        id: `pf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        mimeType,
        size: file.size,
        base64,
        previewUrl: mimeType.startsWith('image/') ? reader.result : undefined,
      });
    };
    reader.readAsDataURL(file);
  });
}
