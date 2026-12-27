import {
  ArrowDownToLine,
  Bell,
  CalendarClock,
  CreditCard,
  History,
  Layers,
  Plus,
  ReceiptText,
  RotateCcw,
  Scale,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { CreditCardAccount, CreditCardActionKind, WalletAccount } from '../types/tracker';
import { formatRupiah } from '../utils/format';

interface CreditCardCarouselSectionProps {
  creditCards: CreditCardAccount[];
  wallets: WalletAccount[];
  onAddCard: () => void;
  onDeleteCard: (id: string) => void;
  onToggleReminder: (cardId: string) => void;
  onToggleInNetWorth: (cardId: string) => void;
  onRecordAction: (
    cardId: string,
    action: CreditCardActionKind,
    amount: number,
    title: string,
    walletId?: string,
    months?: number,
  ) => void;
}

const CARD_THEMES = [
  'from-sky-500 via-indigo-500 to-pink-500',
  'from-purple-500 via-fuchsia-500 to-rose-400',
  'from-cyan-500 via-sky-500 to-blue-600',
  'from-pink-500 via-rose-500 to-amber-400',
];

const ACTION_META: {
  id: CreditCardActionKind | 'history';
  label: string;
  icon: typeof CreditCard;
  needsWallet?: boolean;
  needsTenor?: boolean;
  defaultTitle: string;
}[] = [
  {
    id: 'payment',
    label: 'Bayar',
    icon: ReceiptText,
    needsWallet: true,
    defaultTitle: 'Bayar Tagihan',
  },
  {
    id: 'cashout',
    label: 'Pencairan',
    icon: ArrowDownToLine,
    needsWallet: true,
    defaultTitle: 'Pencairan Limit',
  },
  {
    id: 'admin_fee',
    label: 'Admin',
    icon: Plus,
    defaultTitle: 'Biaya Admin',
  },
  {
    id: 'refund',
    label: 'Refund',
    icon: RotateCcw,
    needsWallet: true,
    defaultTitle: 'Pengembalian Dana',
  },
  {
    id: 'expense',
    label: 'Transaksi',
    icon: ShoppingBag,
    defaultTitle: 'Belanja Kartu Kredit',
  },
  {
    id: 'installment',
    label: 'Cicilan',
    icon: Layers,
    needsTenor: true,
    defaultTitle: 'Konversi Cicilan',
  },
  {
    id: 'history',
    label: 'Riwayat',
    icon: History,
    defaultTitle: 'Riwayat Kartu',
  },
];

export function CreditCardCarouselSection({
  creditCards,
  wallets,
  onAddCard,
  onDeleteCard,
  onToggleReminder,
  onToggleInNetWorth,
  onRecordAction,
}: CreditCardCarouselSectionProps) {
  const [activeCardId, setActiveCardId] = useState<string>(creditCards[0]?.id || '');
  const [modalAction, setModalAction] = useState<{
    card: CreditCardAccount;
    kind: CreditCardActionKind;
  } | null>(null);
  const [historyCard, setHistoryCard] = useState<CreditCardAccount | null>(null);

  const [amtStr, setAmtStr] = useState('');
  const [titleStr, setTitleStr] = useState('');
  const [walletId, setWalletId] = useState(wallets[0]?.id || '');
  const [tenorStr, setTenorStr] = useState('6');

  const currentCard =
    creditCards.find((c) => c.id === activeCardId) || creditCards[0] || null;

  const openActionModal = (card: CreditCardAccount, kind: CreditCardActionKind) => {
    const meta = ACTION_META.find((a) => a.id === kind);
    setModalAction({ card, kind });
    setTitleStr(meta?.defaultTitle || '');
    setAmtStr(
      kind === 'payment' || kind === 'installment' ? String(card.currentUsage || '') : '',
    );
    setWalletId(wallets[0]?.id || '');
    setTenorStr('6');
  };

  const handleSubmitAction = (e: FormEvent) => {
    e.preventDefault();
    if (!modalAction) return;
    const amt = Number(amtStr.replace(/\D/g, ''));
    if (amt <= 0) return;
    onRecordAction(
      modalAction.card.id,
      modalAction.kind,
      amt,
      titleStr,
      ACTION_META.find((a) => a.id === modalAction.kind)?.needsWallet ? walletId || undefined : undefined,
      modalAction.kind === 'installment' ? Math.max(2, Number(tenorStr) || 6) : undefined,
    );
    setModalAction(null);
  };

  if (creditCards.length === 0) {
    return (
      <div className="rounded-3xl glossy-card p-8 text-center space-y-3">
        <CreditCard className="w-10 h-10 text-purple-500 mx-auto" />
        <p className="text-sm font-extrabold text-slate-900 dark:text-white">
          Belum ada kartu kredit terdaftar
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
          Tambahkan kartu kredit untuk memantau tagihan, sisa limit, jatuh tempo, dan cicilan lewat
          carousel interaktif.
        </p>
        <button
          type="button"
          onClick={onAddCard}
          className="min-h-[42px] px-5 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah Kartu Kredit
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Swipeable Carousel */}
      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar -mx-1 px-1">
        {creditCards.map((cc, idx) => {
          const theme = CARD_THEMES[idx % CARD_THEMES.length];
          const remainingLimit = Math.max(0, cc.creditLimit - cc.currentUsage);
          const utilPct =
            cc.creditLimit > 0
              ? Math.min(100, Math.round((cc.currentUsage / cc.creditLimit) * 100))
              : 0;
          const isSelected = currentCard?.id === cc.id;
          return (
            <div
              key={cc.id}
              onClick={() => setActiveCardId(cc.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveCardId(cc.id);
                }
              }}
              className={`snap-center shrink-0 w-[86%] sm:w-[360px] rounded-3xl p-5 bg-gradient-to-br ${theme} text-white shadow-lg transition-all cursor-pointer border-2 ${
                isSelected ? 'border-white ring-2 ring-pink-400/70' : 'border-transparent opacity-90'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block px-2 py-0.5 rounded-lg bg-white/20 text-[10px] font-bold">
                    {cc.bank}
                  </span>
                  <h3 className="font-display text-lg font-extrabold mt-1.5">{cc.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteCard(cc.id);
                  }}
                  aria-label={`Hapus ${cc.name}`}
                  className="w-8 h-8 rounded-xl bg-white/20 hover:bg-rose-500/80 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="mt-4">
                <p className="text-[10px] text-white/80 font-semibold">Tagihan belum dibayar</p>
                <p className="font-num text-2xl font-extrabold tracking-tight">
                  {formatRupiah(cc.currentUsage)}
                </p>
              </div>

              <div className="mt-4 space-y-1.5">
                <div className="h-2 rounded-full bg-white/25 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${utilPct >= 75 ? 'bg-amber-300' : 'bg-white'}`}
                    style={{ width: `${utilPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-num">
                  <span>Sisa limit: {formatRupiah(remainingLimit)}</span>
                  <span className="font-extrabold">{utilPct}% terpakai</span>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-white/20 flex items-center justify-between text-[10px] text-white/90">
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="w-3 h-3" />
                  Jatuh tempo tgl {cc.dueDay}
                </span>
                <span>{cc.includeInNetWorth !== false ? 'Masuk Net Worth' : 'Dikecualikan'}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Card Controls: 7 Quick Actions + 2 Toggles */}
      {currentCard && (
        <div className="glossy-card rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Aksi Cepat · {currentCard.name}
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Geser kartu di atas untuk memilih kartu lain
              </p>
            </div>
            <span className="text-[11px] font-num font-bold text-purple-600 dark:text-purple-300">
              Limit {formatRupiah(currentCard.creditLimit)}
            </span>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
            {ACTION_META.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => {
                    if (act.id === 'history') {
                      setHistoryCard(currentCard);
                    } else {
                      openActionModal(currentCard, act.id);
                    }
                  }}
                  className="min-h-[60px] p-2 rounded-2xl bg-sky-50/70 dark:bg-slate-800/80 hover:bg-pink-50 dark:hover:bg-pink-950/40 border border-sky-100 dark:border-slate-700 flex flex-col items-center justify-center gap-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 transition cursor-pointer"
                >
                  <Icon className="w-4 h-4 text-pink-500" />
                  <span className="truncate max-w-full">{act.label}</span>
                </button>
              );
            })}
          </div>

          {/* 2 Settings Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Bell className="w-4 h-4 text-sky-500 shrink-0" />
                Ingatkan 3 hari sebelum jatuh tempo
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={currentCard.remindBeforeDue !== false}
                onClick={() => onToggleReminder(currentCard.id)}
                className={`relative w-11 h-6 rounded-full shrink-0 transition cursor-pointer ${
                  currentCard.remindBeforeDue !== false
                    ? 'bg-sky-500'
                    : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                    currentCard.remindBeforeDue !== false ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Scale className="w-4 h-4 text-pink-500 shrink-0" />
                Hitung utang kartu di Net Worth
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={currentCard.includeInNetWorth !== false}
                onClick={() => onToggleInNetWorth(currentCard.id)}
                className={`relative w-11 h-6 rounded-full shrink-0 transition cursor-pointer ${
                  currentCard.includeInNetWorth !== false
                    ? 'bg-pink-500'
                    : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                    currentCard.includeInNetWorth !== false ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Action Modal */}
      {modalAction && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-pink-900/40 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                {ACTION_META.find((a) => a.id === modalAction.kind)?.defaultTitle} ·{' '}
                {modalAction.card.name}
              </h3>
              <button
                type="button"
                onClick={() => setModalAction(null)}
                className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitAction} className="space-y-3">
              <input
                type="text"
                required
                value={titleStr}
                onChange={(e) => setTitleStr(e.target.value)}
                placeholder="Keterangan"
                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                type="text"
                inputMode="numeric"
                required
                value={amtStr}
                onChange={(e) => setAmtStr(e.target.value.replace(/\D/g, ''))}
                placeholder="Nominal (Rp)"
                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num"
              />
              {modalAction.kind === 'installment' && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Tenor Cicilan (bulan)
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={60}
                    value={tenorStr}
                    onChange={(e) => setTenorStr(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num"
                  />
                </div>
              )}
              {ACTION_META.find((a) => a.id === modalAction.kind)?.needsWallet &&
                wallets.length > 0 && (
                  <select
                    value={walletId}
                    onChange={(e) => setWalletId(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value="">Tanpa mengubah saldo dompet</option>
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatRupiah(w.balance)})
                      </option>
                    ))}
                  </select>
                )}
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 text-white text-xs font-bold cursor-pointer"
              >
                Simpan Aksi
              </button>
            </form>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyCard && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md max-h-[80vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-pink-900/40 shadow-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                Riwayat · {historyCard.name}
              </h3>
              <button
                type="button"
                onClick={() => setHistoryCard(null)}
                className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {(historyCard.history || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Belum ada riwayat aksi tercatat untuk kartu ini.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {(historyCard.history || []).map((h) => (
                  <div key={h.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {h.title}
                      </p>
                      <p className="text-[10px] text-slate-500">{h.date}</p>
                    </div>
                    <span className="font-num text-xs font-extrabold text-purple-600 dark:text-purple-300 shrink-0">
                      {formatRupiah(h.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
