import { Bell, BellRing, CheckCircle2, ChevronRight, Zap } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { SubscriptionItem, WalletAccount } from '../types/tracker';
import {
  getBrowserNotificationPermission,
  getDueSoonBills,
  maybeSendDueBillsBrowserNotification,
  requestBillNotificationPermission,
} from '../utils/billReminders';
import { formatRupiah } from '../utils/format';
import { KawaiiCatMascot } from './PawAccent';

interface DueBillsBannerProps {
  subscriptions: SubscriptionItem[];
  wallets: WalletAccount[];
  onPayBill: (subId: string, walletId?: string) => void;
  onOpenBillsTab: () => void;
}

export function DueBillsBanner({
  subscriptions,
  wallets,
  onPayBill,
  onOpenBillsTab,
}: DueBillsBannerProps) {
  const [selectedWalletId, setSelectedWalletId] = useState<string>(wallets[0]?.id || '');
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission(),
  );

  const dueBills = useMemo(() => getDueSoonBills(subscriptions), [subscriptions]);

  useEffect(() => {
    if (!selectedWalletId && wallets[0]?.id) {
      setSelectedWalletId(wallets[0].id);
    }
  }, [selectedWalletId, wallets]);

  useEffect(() => {
    if (dueBills.length > 0 && notifPerm === 'granted') {
      maybeSendDueBillsBrowserNotification(dueBills);
    }
  }, [dueBills, notifPerm]);

  if (dueBills.length === 0) return null;

  const urgentCount = dueBills.filter((d) => d.daysLeft === 0).length;

  const handleRequestNotif = async () => {
    const result = await requestBillNotificationPermission();
    setNotifPerm(result);
    if (result === 'granted') {
      maybeSendDueBillsBrowserNotification(dueBills);
    }
  };

  return (
    <section
      aria-label="Pengingat tagihan jatuh tempo"
      className={`rounded-3xl border p-4 sm:p-5 shadow-sm space-y-3.5 ${
        urgentCount > 0
          ? 'bg-gradient-to-r from-rose-50 via-pink-50/90 to-sky-50/90 dark:from-rose-950/50 dark:via-pink-950/40 dark:to-slate-900 border-pink-300 dark:border-pink-800'
          : 'bg-gradient-to-r from-amber-50/90 via-white to-sky-50/90 dark:from-amber-950/40 dark:via-slate-900 dark:to-sky-950/40 border-amber-200 dark:border-amber-800/70'
      }`}
    >
      {/* Top Row: Mascot + Heading + Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <KawaiiCatMascot
            variant="coach"
            alt="Meong pengingat tagihan"
            className="w-12 h-12 rounded-2xl shrink-0"
          />
          <div className="flex-1 min-w-0 space-y-0.5">
            <div className="inline-flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold text-pink-600 dark:text-pink-300">
              <BellRing className="w-3.5 h-3.5 shrink-0" />
              <span>Pengingat Tagihan Otomatis (H-3)</span>
              <span className="px-2 py-0.5 rounded-full bg-pink-500 text-white text-[10px] font-num">
                {dueBills.length} tagihan
              </span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug">
              {urgentCount > 0
                ? `Ada ${urgentCount} tagihan jatuh tempo hari ini! Yuk segera bayar agar bebas denda.`
                : `${dueBills.length} tagihan rutin jatuh tempo dalam ≤ 3 hari ke depan.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {notifPerm === 'default' && (
            <button
              type="button"
              onClick={() => void handleRequestNotif()}
              className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sky-700 dark:text-sky-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span>Aktifkan Notif</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenBillsTab}
            className="min-h-[36px] px-3 rounded-xl bg-white/90 dark:bg-slate-800 border border-pink-200 dark:border-slate-700 text-pink-600 dark:text-pink-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>Lihat Semua</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>

      {/* Wallet Selector (only when user has > 1 wallet) */}
      {wallets.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="font-semibold text-slate-600 dark:text-slate-300">Potong saldo dari:</span>
          <select
            value={selectedWalletId || wallets[0]?.id || ''}
            onChange={(e) => setSelectedWalletId(e.target.value)}
            aria-label="Pilih dompet pembayaran tagihan"
            className="h-8 px-2.5 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-100"
          >
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({formatRupiah(w.balance)})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* List of Due Bills */}
      <div className="space-y-2">
        {dueBills.slice(0, 4).map(({ sub, daysLeft, dueDateLabel }) => (
          <div
            key={sub.id}
            className="rounded-2xl bg-white/95 dark:bg-slate-900/90 border border-pink-100 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  daysLeft === 0
                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300'
                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                }`}
              >
                <Zap className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {sub.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <span
                    className={`font-bold ${
                      daysLeft === 0 ? 'text-rose-600 dark:text-rose-400' : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {dueDateLabel}
                  </span>{' '}
                  · <span className="font-num font-bold text-slate-700 dark:text-slate-200">{formatRupiah(sub.amount)}</span>
                </p>
              </div>
            </div>

            {wallets.length > 0 ? (
              <button
                type="button"
                onClick={() => onPayBill(sub.id, sub.walletId || selectedWalletId || wallets[0]?.id)}
                className="w-full sm:w-auto min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Tandai Lunas &amp; Catat</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenBillsTab}
                className="w-full sm:w-auto min-h-[38px] px-3 rounded-xl bg-sky-50 dark:bg-slate-800 text-sky-700 dark:text-sky-300 text-xs font-bold whitespace-nowrap shrink-0"
              >
                Tambah Dompet Dulu
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
