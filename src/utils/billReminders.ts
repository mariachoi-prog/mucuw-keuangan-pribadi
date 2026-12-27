import { SubscriptionItem } from '../types/tracker';
import { formatRupiah, toMonthKey } from './format';

export interface DueBillItem {
  sub: SubscriptionItem;
  daysLeft: number; // 0..3
  dueDateLabel: string;
}

export const BILL_QUICK_PRESETS: Array<{
  name: string;
  label: string;
  defaultDay: number;
  emoji: string;
}> = [
  { name: 'Listrik PLN', label: '#Rumah', defaultDay: 20, emoji: '⚡' },
  { name: 'Internet / Wi-Fi', label: '#Rumah', defaultDay: 15, emoji: '📶' },
  { name: 'BPJS Kesehatan', label: '#Keluarga', defaultDay: 10, emoji: '🏥' },
  { name: 'Air PDAM', label: '#Rumah', defaultDay: 20, emoji: '💧' },
];

export function isSubPaidThisCycle(sub: SubscriptionItem, today: Date = new Date()): boolean {
  if (!sub.lastPaidMonth) return false;
  const currentYM = toMonthKey(today.getFullYear(), today.getMonth());
  if (sub.cycle === 'yearly') {
    return sub.lastPaidMonth.startsWith(`${today.getFullYear()}-`);
  }
  return sub.lastPaidMonth === currentYM;
}

export function getDaysUntilSubDue(sub: SubscriptionItem, today: Date = new Date()): number {
  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();

  if (sub.cycle === 'monthly') {
    const lastDayThisMonth = new Date(year, month + 1, 0).getDate();
    const billingThisMonth = Math.min(Math.max(1, sub.billingDay), lastDayThisMonth);
    if (billingThisMonth >= day) return billingThisMonth - day;
    const nextMonthLast = new Date(year, month + 2, 0).getDate();
    const billingNext = new Date(year, month + 1, Math.min(Math.max(1, sub.billingDay), nextMonthLast));
    return Math.ceil((billingNext.getTime() - new Date(year, month, day).getTime()) / 86_400_000);
  }

  const targetMonth = Math.max(0, Math.min(11, (sub.billingMonth || month + 1) - 1));
  const lastDayTarget = new Date(year, targetMonth + 1, 0).getDate();
  let nextDate = new Date(year, targetMonth, Math.min(Math.max(1, sub.billingDay), lastDayTarget));
  const todayStart = new Date(year, month, day);
  if (nextDate < todayStart) {
    const nextYearLast = new Date(year + 1, targetMonth + 1, 0).getDate();
    nextDate = new Date(year + 1, targetMonth, Math.min(Math.max(1, sub.billingDay), nextYearLast));
  }
  return Math.ceil((nextDate.getTime() - todayStart.getTime()) / 86_400_000);
}

export function getDueSoonBills(
  subscriptions: SubscriptionItem[],
  today: Date = new Date(),
  maxDays = 3,
): DueBillItem[] {
  const results: DueBillItem[] = [];
  for (const sub of subscriptions) {
    if (sub.status !== 'active') continue;
    if (sub.remindBeforeDue === false) continue;
    if (isSubPaidThisCycle(sub, today)) continue;
    const daysLeft = getDaysUntilSubDue(sub, today);
    if (daysLeft >= 0 && daysLeft <= maxDays) {
      const dueDateLabel =
        daysLeft === 0
          ? 'Hari ini (H-0)'
          : `H-${daysLeft} (${daysLeft} hari lagi)`;
      results.push({ sub, daysLeft, dueDateLabel });
    }
  }
  return results.sort((a, b) => a.daysLeft - b.daysLeft || b.sub.amount - a.sub.amount);
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestBillNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function maybeSendDueBillsBrowserNotification(dueBills: DueBillItem[]): void {
  if (dueBills.length === 0) return;
  if (!isBrowserNotificationSupported() || Notification.permission !== 'granted') return;

  const today = new Date();
  const stamp = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
  const key = `mucuw_bill_notif_${stamp}_${dueBills.map((d) => d.sub.id).join(',')}`;
  try {
    if (window.sessionStorage.getItem(key)) return;
    const first = dueBills[0];
    const body =
      dueBills.length === 1
        ? `${first.sub.name} (${formatRupiah(first.sub.amount, false, true)}) jatuh tempo ${first.dueDateLabel}.`
        : `${dueBills.length} tagihan jatuh tempo ≤ 3 hari: ${dueBills
            .slice(0, 3)
            .map((d) => d.sub.name)
            .join(', ')}.`;
    new Notification('Pengingat Tagihan Mucuw', {
      body,
      tag: 'mucuw-due-bills',
    });
    window.sessionStorage.setItem(key, '1');
  } catch {
    // Ignore restricted iframe notification errors safely
  }
}
