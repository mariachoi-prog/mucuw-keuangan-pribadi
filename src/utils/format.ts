export type PrivacyStyle = 'dots' | 'blur';

let _privacyMode = false;
let _privacyStyle: PrivacyStyle = 'dots';

export function setPrivacyFormatState(enabled: boolean, style: PrivacyStyle): void {
  _privacyMode = enabled;
  _privacyStyle = style;
}

export function isPrivacyModeActive(): boolean {
  return _privacyMode;
}

export function getPrivacyStyle(): PrivacyStyle {
  return _privacyStyle;
}

export function isPrivacyBlurActive(): boolean {
  return _privacyMode && _privacyStyle === 'blur';
}

export function isPrivacyDotsActive(): boolean {
  return _privacyMode && _privacyStyle === 'dots';
}

export function maskRupiahText(text: string): string {
  if (!_privacyMode || _privacyStyle !== 'dots') return text;
  return text.replace(/([+-]?Rp\s*)[\d.]+(?:,\d+)?(?:\s*(?:jt|rb|M))?/gi, (_m, prefix: string) => {
    const cleanPrefix = prefix.trim().startsWith('-')
      ? '-Rp '
      : prefix.trim().startsWith('+')
        ? '+Rp '
        : 'Rp ';
    return `${cleanPrefix}••••••`;
  });
}

export function formatRupiah(amount: number, showSign = false, bypassPrivacy = false): string {
  if (!bypassPrivacy && _privacyMode && _privacyStyle === 'dots') {
    if (amount < 0) return '-Rp ••••••';
    if (showSign && amount > 0) return '+Rp ••••••';
    return 'Rp ••••••';
  }
  const abs = Math.round(Math.abs(amount));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  if (amount < 0) return `-Rp ${formatted}`;
  if (showSign && amount > 0) return `+Rp ${formatted}`;
  return `Rp ${formatted}`;
}

export function formatCompactRupiah(amount: number, bypassPrivacy = false): string {
  if (!bypassPrivacy && _privacyMode && _privacyStyle === 'dots') {
    return amount < 0 ? '-Rp ••••••' : 'Rp ••••••';
  }
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
  }
  return formatRupiah(amount, false, bypassPrivacy);
}

export function getTodayYMD(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getCurrentTimeHM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return 'Selamat Pagi';
  if (hour >= 11 && hour < 15) return 'Selamat Siang';
  if (hour >= 15 && hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function getMonthYearLabel(year: number, monthIndex0: number): string {
  return `${MONTH_NAMES_ID[monthIndex0]} ${year}`;
}

export function shiftMonth(
  year: number,
  monthIndex0: number,
  delta: number,
): { year: number; month: number } {
  const d = new Date(year, monthIndex0 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function toMonthKey(year: number, monthIndex0: number): string {
  return `${year}-${String(monthIndex0 + 1).padStart(2, '0')}`;
}

export function formatDateGroupLabel(ymd: string): string {
  const today = getTodayYMD();
  if (ymd === today) return 'Hari Ini';
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const dt = new Date(y, m - 1, d);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yestYMD = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  if (ymd === yestYMD) return 'Kemarin';
  return `${DAY_NAMES_ID[dt.getDay()]}, ${d} ${MONTH_NAMES_ID[m - 1]} ${y}`;
}

export function formatShortDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  return `${d} ${MONTH_NAMES_ID[m - 1].slice(0, 3)} ${y}`;
}
