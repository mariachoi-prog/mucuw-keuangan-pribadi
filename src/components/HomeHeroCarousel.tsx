import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  BarChart3,
  Bell,
  Building2,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Landmark,
  Plus,
  Receipt,
  Smartphone,
  Sparkles,
  Store,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import userAvatarImg from '../assets/images/user_profile_avatar_1796112633252.jpg';
import {
  GmailAccountProfile,
  MainTab,
  TransactionItem,
  WalletAccount,
  WalletGroup,
  WealthChapter,
} from '../types/tracker';
import { formatRupiah } from '../utils/format';
import { catPeekingImg, KawaiiCatMascot } from './PawAccent';
import { TxModalInitial } from './TransactionModal';

export type HomePeriodRange = 'bulan' | 'minggu' | 'tahun' | 'semua';

interface HomeHeroCarouselProps {
  userName: string;
  activeGmail: GmailAccountProfile;
  workspaceName: string;
  businessMode: boolean;
  privacyMode: boolean;
  alertCount: number;
  wallets: WalletAccount[];
  transactions: TransactionItem[];
  totalWalletBalance: number;
  currentMonthKey: string;
  periodRange: HomePeriodRange;
  onChangePeriodRange: (range: HomePeriodRange) => void;
  onSwitchPersonalBusiness: (toBusiness: boolean) => void;
  onTogglePrivacyMode: () => void;
  onOpenNotifications: () => void;
  onOpenAddWallet: () => void;
  onSelectWalletDetail: (wallet: WalletAccount) => void;
  onOpenNetBalance: () => void;
  onOpenNewTx: (initial?: TxModalInitial) => void;
  onOpenBillsTab: () => void;
  onOpenAiScan: () => void;
  onOpenSplitBill: () => void;
  onNavigateTab: (tab: MainTab, chapter?: WealthChapter) => void;
}

const PERIOD_LABEL: Record<HomePeriodRange, string> = {
  bulan: 'Bulan Ini',
  minggu: '7 Hari',
  tahun: 'Tahun Ini',
  semua: 'Semua',
};

const GROUP_LABEL: Record<WalletGroup, string> = {
  bank: 'Bank',
  digital_bank: 'Bank Digital',
  ewallet: 'E-Wallet',
  emoney: 'E-Money',
  cash: 'Tunai',
};

const GINGHAM_THEMES = ['gingham-pink', 'gingham-sky', 'gingham-lilac', 'gingham-mint'] as const;

function CardGroupIcon({ group }: { group: WalletGroup | 'all' }) {
  if (group === 'all') return <Wallet className="w-4 h-4 text-pink-600 dark:text-pink-300" />;
  if (group === 'bank') return <Building2 className="w-4 h-4 text-sky-600 dark:text-sky-300" />;
  if (group === 'digital_bank') return <Landmark className="w-4 h-4 text-pink-600 dark:text-pink-300" />;
  if (group === 'ewallet') return <Smartphone className="w-4 h-4 text-violet-600 dark:text-violet-300" />;
  if (group === 'emoney') return <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-300" />;
  return <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />;
}

interface SlideCardModel {
  id: string;
  isSummary: boolean;
  wallet?: WalletAccount;
  title: string;
  subtitle: string;
  group: WalletGroup | 'all';
  balance: number;
  monthIncome: number;
  monthExpense: number;
  themeClass: string;
}

export function HomeHeroCarousel({
  userName,
  activeGmail,
  workspaceName,
  businessMode,
  privacyMode,
  alertCount,
  wallets,
  transactions,
  totalWalletBalance,
  currentMonthKey,
  periodRange,
  onChangePeriodRange,
  onSwitchPersonalBusiness,
  onTogglePrivacyMode,
  onOpenNotifications,
  onOpenAddWallet,
  onSelectWalletDetail,
  onOpenNetBalance,
  onOpenNewTx,
  onOpenBillsTab,
  onOpenAiScan,
  onOpenSplitBill,
  onNavigateTab,
}: HomeHeroCarouselProps) {
  const [avatarError, setAvatarError] = useState(false);
  const [catError, setCatError] = useState(false);
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const firstName = useMemo(() => {
    const clean = (userName || activeGmail.name || 'Teman').trim();
    return clean.split(/\s+/)[0] || clean;
  }, [activeGmail.name, userName]);

  const monthTotalsByWallet = useMemo(() => {
    const map = new Map<string, { income: number; expense: number }>();
    let allInc = 0;
    let allExp = 0;
    transactions.forEach((t) => {
      if (!t.date.startsWith(currentMonthKey)) return;
      const cur = map.get(t.walletId) || { income: 0, expense: 0 };
      if (t.type === 'income') {
        cur.income += t.amount;
        allInc += t.amount;
      } else if (t.type === 'expense') {
        cur.expense += t.amount;
        allExp += t.amount;
      }
      map.set(t.walletId, cur);
    });
    return { map, allInc, allExp };
  }, [currentMonthKey, transactions]);

  const slides = useMemo<SlideCardModel[]>(() => {
    if (wallets.length === 0) {
      return [
        {
          id: 'empty',
          isSummary: true,
          title: 'Dompet Utamamu',
          subtitle: 'Tambahkan rekening pertamamu',
          group: 'all',
          balance: 0,
          monthIncome: monthTotalsByWallet.allInc,
          monthExpense: monthTotalsByWallet.allExp,
          themeClass: 'gingham-pink',
        },
      ];
    }

    const list: SlideCardModel[] = [];
    if (wallets.length > 1) {
      list.push({
        id: 'summary_all',
        isSummary: true,
        title: `Semua Dompet (${wallets.length})`,
        subtitle: workspaceName,
        group: 'all',
        balance: totalWalletBalance,
        monthIncome: monthTotalsByWallet.allInc,
        monthExpense: monthTotalsByWallet.allExp,
        themeClass: 'gingham-pink',
      });
    }

    wallets.forEach((w, idx) => {
      const m = monthTotalsByWallet.map.get(w.id) || { income: 0, expense: 0 };
      list.push({
        id: w.id,
        isSummary: false,
        wallet: w,
        title: w.name,
        subtitle: `${GROUP_LABEL[w.group]} · ${w.institution}`,
        group: w.group,
        balance: w.balance,
        monthIncome: m.income,
        monthExpense: m.expense,
        themeClass: GINGHAM_THEMES[(wallets.length > 1 ? idx + 1 : idx) % GINGHAM_THEMES.length],
      });
    });

    return list;
  }, [monthTotalsByWallet, totalWalletBalance, wallets, workspaceName]);

  useEffect(() => {
    if (activeSlide >= slides.length) {
      setActiveSlide(Math.max(0, slides.length - 1));
    }
  }, [activeSlide, slides.length]);

  const scrollToSlide = (idx: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(slides.length - 1, idx));
    setActiveSlide(clamped);
    el.scrollTo({
      left: clamped * el.clientWidth,
      behavior: 'smooth',
    });
  };

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || el.clientWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeSlide && idx >= 0 && idx < slides.length) {
      setActiveSlide(idx);
    }
  };

  const currentWalletId = slides[activeSlide]?.wallet?.id;
  const avatarSrc = activeGmail.avatarUrl || userAvatarImg;

  const shortcutItems = [
    {
      id: 'tagihan',
      label: 'Tagihan',
      icon: Receipt,
      bg: 'bg-rose-100 dark:bg-rose-900/60',
      color: 'text-rose-600 dark:text-rose-300',
      onClick: onOpenBillsTab,
    },
    {
      id: 'scan',
      label: 'Scan Struk',
      icon: Camera,
      bg: 'bg-sky-100 dark:bg-sky-900/60',
      color: 'text-sky-600 dark:text-sky-300',
      onClick: onOpenAiScan,
    },
    {
      id: 'split',
      label: 'Split Bill',
      icon: Users,
      bg: 'bg-emerald-100 dark:bg-emerald-900/60',
      color: 'text-emerald-600 dark:text-emerald-300',
      onClick: onOpenSplitBill,
    },
    {
      id: 'analitik',
      label: 'Analitik',
      icon: BarChart3,
      bg: 'bg-violet-100 dark:bg-violet-900/60',
      color: 'text-violet-600 dark:text-violet-300',
      onClick: () => onNavigateTab('kesehatan'),
    },
  ];

  return (
    <section className="space-y-4">
      {/* 1. Header Atas: Avatar + "Hai, [Nama]" + Toggle Pill Pribadi | Bisnis + Lonceng */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigateTab('profil', 'bulan-ini')}
          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
        >
          <div className="w-11 h-11 rounded-full overflow-hidden border-[2.5px] border-white dark:border-pink-400/40 shadow-sm bg-gradient-to-br from-sky-200 to-pink-200 shrink-0 flex items-center justify-center">
            {!avatarError ? (
              <img
                src={avatarSrc}
                alt={`Avatar ${userName}`}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <KawaiiCatMascot variant="coin" alt={userName} className="w-full h-full" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate leading-tight">
              Hai, {firstName}
            </h1>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              {workspaceName}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Toggle Pill: Pribadi | Bisnis */}
          <div
            role="group"
            aria-label="Pilih buku kas Pribadi atau Bisnis"
            className="inline-flex items-center p-0.5 rounded-full bg-white/90 dark:bg-slate-800 border border-pink-200/80 dark:border-slate-700 shadow-xs"
          >
            <button
              type="button"
              onClick={() => onSwitchPersonalBusiness(false)}
              aria-pressed={!businessMode}
              className={`min-h-[32px] px-2.5 sm:px-3 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                !businessMode
                  ? 'bg-gradient-to-r from-pink-400 to-sky-400 text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
              }`}
            >
              <User className="w-3 h-3 hidden sm:inline shrink-0" />
              <span>Pribadi</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchPersonalBusiness(true)}
              aria-pressed={businessMode}
              className={`min-h-[32px] px-2.5 sm:px-3 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                businessMode
                  ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
              }`}
            >
              <Store className="w-3 h-3 hidden sm:inline shrink-0" />
              <span>Bisnis</span>
            </button>
          </div>

          {/* Lonceng Notifikasi Pengingat Tagihan */}
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifikasi & pengingat tagihan"
            className="relative min-h-[40px] min-w-[40px] rounded-full bg-white/90 dark:bg-slate-800 border border-sky-100 dark:border-slate-700 shadow-xs flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-pink-300 transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            {alertCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-slate-900 tabular-nums">
                {alertCount > 9 ? '9+' : alertCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 2. Total Dana Tersedia + Dropdown Filter */}
      <div className="pt-1 flex items-end justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="relative inline-flex items-center">
            <button
              type="button"
              onClick={() => setPeriodMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-pink-600 dark:hover:text-pink-300 cursor-pointer"
            >
              <span>Dana Tersedia</span>
              <span className="text-slate-400">·</span>
              <span className="text-sky-600 dark:text-sky-400">{PERIOD_LABEL[periodRange]}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
            {periodMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setPeriodMenuOpen(false)}
                />
                <div className="absolute top-7 left-0 z-40 w-40 rounded-2xl bg-white dark:bg-slate-900 border border-pink-100 dark:border-slate-800 shadow-xl p-1.5 space-y-0.5">
                  {(['bulan', 'minggu', 'tahun', 'semua'] as HomePeriodRange[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        onChangePeriodRange(opt);
                        setPeriodMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2 rounded-xl text-left text-xs font-bold cursor-pointer transition-colors ${
                        periodRange === opt
                          ? 'bg-gradient-to-r from-sky-50 to-pink-50 dark:bg-sky-950/60 text-pink-600 dark:text-pink-300'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {PERIOD_LABEL[opt]}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenNetBalance}
              className="text-left cursor-pointer hover:opacity-90 transition-opacity min-w-0"
            >
              <span className="block text-[28px] sm:text-4xl font-extrabold font-num tracking-tight text-slate-900 dark:text-white truncate">
                {formatRupiah(totalWalletBalance)}
              </span>
            </button>
            <button
              type="button"
              onClick={onTogglePrivacyMode}
              aria-label={privacyMode ? 'Tampilkan saldo' : 'Sensor saldo'}
              title={privacyMode ? 'Tampilkan saldo' : 'Sensor saldo'}
              className={`min-h-[34px] min-w-[34px] rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                privacyMode
                  ? 'bg-pink-100 dark:bg-pink-950/70 text-pink-600 dark:text-pink-300'
                  : 'bg-white/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-pink-600'
              }`}
            >
              {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* 3. Kartu Dompet Geser (Gingham/Plaid Pastel + Maskot Kucing Mengintip) */}
      <div className="pt-11 sm:pt-12 relative">
        {/* Desktop Carousel Arrows */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => scrollToSlide(activeSlide - 1)}
              disabled={activeSlide === 0}
              aria-label="Kartu dompet sebelumnya"
              className="hidden sm:flex absolute left-2 top-[56%] -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 dark:bg-slate-900/90 border border-pink-100 dark:border-slate-700 shadow-md items-center justify-center text-slate-600 dark:text-slate-200 disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollToSlide(activeSlide + 1)}
              disabled={activeSlide === slides.length - 1}
              aria-label="Kartu dompet berikutnya"
              className="hidden sm:flex absolute right-2 top-[56%] -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 dark:bg-slate-900/90 border border-pink-100 dark:border-slate-700 shadow-md items-center justify-center text-slate-600 dark:text-slate-200 disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {/* Maskot Kucing Lucu Mengintip di Tepi Kanan Atas Kartu */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute top-0 right-5 sm:right-8 z-20 w-[86px] h-[72px] sm:w-[96px] sm:h-[78px] overflow-hidden rounded-t-[26px] bg-white border-[2.5px] border-b-0 border-white shadow-[0_-4px_14px_-6px_rgba(244,114,182,0.3)]"
        >
          {!catError ? (
            <img
              src={catPeekingImg}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setCatError(true)}
              className="w-full h-[94px] sm:h-[104px] object-cover object-center -mt-3.5"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-pink-50">
              <Sparkles className="w-6 h-6 text-pink-400" />
            </div>
          )}
        </div>

        {/* Efek Tumpuk (Stacked Card Backing) */}
        <div
          aria-hidden="true"
          className="absolute inset-x-4 sm:inset-x-8 bottom-0 top-[54px] sm:top-[58px] rounded-[28px] bg-gradient-to-r from-sky-200/70 to-pink-200/70 dark:from-sky-900/40 dark:to-pink-900/40 translate-y-2.5 rotate-[1.2deg] pointer-events-none"
        />

        {/* Scroller Kartu */}
        <div
          ref={scrollerRef}
          onScroll={handleScroll}
          className="relative z-10 flex overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth rounded-[28px]"
        >
          {slides.map((slide) => (
            <div key={slide.id} className="w-full shrink-0 snap-center">
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (slide.wallet) onSelectWalletDetail(slide.wallet);
                  else if (wallets.length === 0) onOpenAddWallet();
                  else onOpenNetBalance();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (slide.wallet) onSelectWalletDetail(slide.wallet);
                    else if (wallets.length === 0) onOpenAddWallet();
                    else onOpenNetBalance();
                  }
                }}
                className={`relative rounded-[28px] ${slide.themeClass} border-[3px] border-white dark:border-slate-700/80 shadow-[0_14px_30px_-14px_rgba(244,114,182,0.34)] p-4 sm:p-6 space-y-4 cursor-pointer active:scale-[0.99] transition-transform`}
              >
                {/* Card Header: Wallet Name + Type */}
                <div className="flex items-center justify-between gap-2 pr-20 sm:pr-24">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-10 h-10 rounded-2xl bg-white/95 dark:bg-slate-900/90 border border-white shadow-xs flex items-center justify-center shrink-0">
                      <CardGroupIcon group={slide.group} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                        {slide.title}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                        {slide.subtitle}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Card Balance + Inline Eye Sensor */}
                <div className="space-y-1">
                  <p className="text-[11px] font-bold text-slate-600/90 dark:text-slate-300">
                    {slide.isSummary ? 'Total Saldo Aktif' : 'Saldo Dompet'}
                  </p>
                  <div className="flex items-center gap-2.5">
                    <p className="text-2xl sm:text-3xl font-extrabold font-num text-slate-900 dark:text-white tracking-tight truncate">
                      {formatRupiah(slide.balance)}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePrivacyMode();
                      }}
                      aria-label={privacyMode ? 'Tampilkan saldo kartu' : 'Sensor saldo kartu'}
                      className="min-h-[34px] min-w-[34px] rounded-full bg-white/85 dark:bg-slate-900/80 flex items-center justify-center text-slate-600 dark:text-slate-200 hover:text-pink-600 transition-colors cursor-pointer shrink-0 shadow-xs"
                    >
                      {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Card Monthly Income / Expense Summary */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl bg-white/82 dark:bg-slate-900/75 backdrop-blur-xs px-3 py-2.5 flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-sky-100 dark:bg-sky-900/60 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
                      <ArrowDownLeft className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">
                        Masuk bln ini
                      </p>
                      <p className="text-xs sm:text-sm font-extrabold font-num text-sky-700 dark:text-sky-300 truncate">
                        {formatRupiah(slide.monthIncome)}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white/82 dark:bg-slate-900/75 backdrop-blur-xs px-3 py-2.5 flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-pink-100 dark:bg-pink-900/60 text-pink-600 dark:text-pink-300 flex items-center justify-center shrink-0">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">
                        Keluar bln ini
                      </p>
                      <p className="text-xs sm:text-sm font-extrabold font-num text-pink-600 dark:text-pink-300 truncate">
                        {formatRupiah(slide.monthExpense)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Indikator Titik Slide (• • •) + Tombol '+' Tambah Dompet */}
      <div className="pt-1 flex items-center justify-center gap-2.5">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Pilih kartu dompet">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={activeSlide === idx}
              aria-label={`Slide ${s.title}`}
              onClick={() => scrollToSlide(idx)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                activeSlide === idx
                  ? 'w-6 bg-gradient-to-r from-pink-400 to-sky-400'
                  : 'w-2 bg-pink-200 dark:bg-slate-700 hover:bg-pink-300'
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={onOpenAddWallet}
          aria-label="Tambah dompet baru"
          title="Tambah dompet baru"
          className="w-7 h-7 rounded-full bg-white dark:bg-slate-800 border border-pink-200 dark:border-slate-700 shadow-xs flex items-center justify-center text-pink-600 dark:text-pink-300 hover:bg-pink-50 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.6]" />
        </button>
      </div>

      {/* 4. Tombol Aksi Cepat (3 Pill dalam 1 Baris Rapi) */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => onOpenNewTx({ type: 'expense', walletId: currentWalletId })}
          className="min-h-[44px] px-2 sm:px-4 rounded-full bg-gradient-to-r from-pink-400 to-rose-400 hover:brightness-105 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1 shadow-[0_6px_16px_-6px_rgba(244,114,182,0.5)] cursor-pointer active:scale-[0.98] transition-all whitespace-nowrap"
        >
          <ArrowUpRight className="w-4 h-4 shrink-0" />
          <span>Pengeluaran</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenNewTx({ type: 'income', walletId: currentWalletId })}
          className="min-h-[44px] px-2 sm:px-4 rounded-full bg-gradient-to-r from-sky-400 to-cyan-400 hover:brightness-105 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1 shadow-[0_6px_16px_-6px_rgba(56,189,248,0.5)] cursor-pointer active:scale-[0.98] transition-all whitespace-nowrap"
        >
          <ArrowDownLeft className="w-4 h-4 shrink-0" />
          <span>Pemasukan</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenNewTx({ type: 'transfer', walletId: currentWalletId })}
          className="min-h-[44px] px-2 sm:px-4 rounded-full bg-white dark:bg-slate-800 border-2 border-sky-200 dark:border-slate-700 hover:border-pink-300 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1 shadow-xs cursor-pointer active:scale-[0.98] transition-all whitespace-nowrap"
        >
          <ArrowLeftRight className="w-4 h-4 text-sky-500 shrink-0" />
          <span>Transfer</span>
        </button>
      </div>

      {/* 5. 4 Pintasan Ikon Kotak (1 Baris) */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3 pt-1">
        {shortcutItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform"
            >
              <span
                className={`w-14 h-14 sm:w-16 sm:h-16 rounded-[20px] sticker-icon ${item.bg} ${item.color} flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5`}
              >
                <Icon className="w-6 h-6 stroke-[2.1]" />
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
