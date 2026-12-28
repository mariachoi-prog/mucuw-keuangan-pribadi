import {
  Bell,
  Calculator,
  CalendarClock,
  Camera,
  ChevronRight,
  CreditCard,
  Eye,
  EyeOff,
  Flame,
  HandCoins,
  HeartPulse,
  Home,
  Layers,
  MessageCircle,
  Moon,
  PiggyBank,
  Plane,
  Repeat,
  Scale,
  Settings,
  Sparkles,
  Sun,
  Tag,
  TrendingUp,
  Trophy,
  User,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { MainTab, WealthChapter } from '../types/tracker';
import { formatRupiah } from '../utils/format';
import { mucuwAiBannerImg } from './PawAccent';

type PlanSectionTab = 'kantong' | 'anggaran' | 'celengan' | 'utang' | 'tagihan' | 'langganan';

interface LainnyaViewProps {
  userName: string;
  workspaceName: string;
  darkMode: boolean;
  simpleMode: boolean;
  privacyMode: boolean;
  alertCount: number;
  onToggleDarkMode: () => void;
  onSetSimpleMode: (simple: boolean) => void;
  onTogglePrivacyMode: () => void;
  onNavigateTab: (tab: MainTab, chapter?: WealthChapter) => void;
  onOpenPlanSection: (section: PlanSectionTab) => void;
  onOpenAiAssistant: () => void;
  onOpenAiScan: () => void;
  onOpenSplitBill: () => void;
  onOpenOneTap: () => void;
  onOpenNetBalance: () => void;
  onOpenCollab: () => void;
  onOpenSettings: () => void;
  onOpenNotifications: () => void;
}

interface StickerMenuItem {
  id: string;
  label: string;
  icon: typeof Wallet;
  bgClass: string;
  iconColorClass: string;
  badgeText?: string;
  onClick: () => void;
}

export function LainnyaView({
  userName,
  workspaceName,
  darkMode,
  simpleMode,
  privacyMode,
  alertCount,
  onToggleDarkMode,
  onSetSimpleMode,
  onTogglePrivacyMode,
  onNavigateTab,
  onOpenPlanSection,
  onOpenAiAssistant,
  onOpenAiScan,
  onOpenSplitBill,
  onOpenOneTap,
  onOpenNetBalance,
  onOpenCollab,
  onOpenSettings,
  onOpenNotifications,
}: LainnyaViewProps) {
  const [bannerImgError, setBannerImgError] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [priceCompareOpen, setPriceCompareOpen] = useState(false);

  // Kalkulator Cicilan state
  const [principalStr, setPrincipalStr] = useState('12000000');
  const [rateStr, setRateStr] = useState('12');
  const [tenorStr, setTenorStr] = useState('12');
  const [calcMethod, setCalcMethod] = useState<'flat' | 'efektif'>('flat');

  // Bandingkan Harga Barang state
  const [itemAName, setItemAName] = useState('Kemasan A');
  const [itemAPrice, setItemAPrice] = useState('18000');
  const [itemAQty, setItemAQty] = useState('250');
  const [itemBName, setItemBName] = useState('Kemasan B');
  const [itemBPrice, setItemBPrice] = useState('32000');
  const [itemBQty, setItemBQty] = useState('500');
  const [unitLabel, setUnitLabel] = useState('g');

  const installmentResult = useMemo(() => {
    const p = Math.max(0, Number(principalStr.replace(/\D/g, '')) || 0);
    const annualRate = Math.max(0, Number(rateStr.replace(',', '.')) || 0);
    const months = Math.max(1, Math.min(360, Number(tenorStr.replace(/\D/g, '')) || 12));

    if (p <= 0) {
      return { monthly: 0, totalInterest: 0, totalPayment: 0 };
    }

    if (calcMethod === 'flat') {
      const monthlyPrincipal = p / months;
      const monthlyInterest = (p * (annualRate / 100)) / 12;
      const monthly = Math.round(monthlyPrincipal + monthlyInterest);
      const totalInterest = Math.round(monthlyInterest * months);
      return { monthly, totalInterest, totalPayment: p + totalInterest };
    }

    const r = annualRate / 100 / 12;
    if (r === 0) {
      const monthly = Math.round(p / months);
      return { monthly, totalInterest: 0, totalPayment: p };
    }
    const monthly = Math.round((p * r) / (1 - Math.pow(1 + r, -months)));
    const totalPayment = monthly * months;
    return { monthly, totalInterest: Math.max(0, totalPayment - p), totalPayment };
  }, [calcMethod, principalStr, rateStr, tenorStr]);

  const compareResult = useMemo(() => {
    const pA = Math.max(0, Number(itemAPrice.replace(/\D/g, '')) || 0);
    const qA = Math.max(0.01, Number(itemAQty.replace(',', '.')) || 0);
    const pB = Math.max(0, Number(itemBPrice.replace(/\D/g, '')) || 0);
    const qB = Math.max(0.01, Number(itemBQty.replace(',', '.')) || 0);
    const unitA = pA > 0 && qA > 0 ? pA / qA : 0;
    const unitB = pB > 0 && qB > 0 ? pB / qB : 0;
    let cheaper: 'A' | 'B' | 'equal' | 'none' = 'none';
    let savePct = 0;
    if (unitA > 0 && unitB > 0) {
      if (Math.abs(unitA - unitB) < 0.01) {
        cheaper = 'equal';
      } else if (unitA < unitB) {
        cheaper = 'A';
        savePct = Math.round(((unitB - unitA) / unitB) * 100);
      } else {
        cheaper = 'B';
        savePct = Math.round(((unitA - unitB) / unitA) * 100);
      }
    }
    return { unitA, unitB, cheaper, savePct };
  }, [itemAPrice, itemAQty, itemBPrice, itemBQty]);

  const dailyItems: StickerMenuItem[] = [
    {
      id: 'dompet',
      label: 'Dompet & Kartu',
      icon: Wallet,
      bgClass: 'bg-sky-100 dark:bg-sky-900/60',
      iconColorClass: 'text-sky-600 dark:text-sky-300',
      onClick: () => onNavigateTab('profil', 'rekening'),
    },
    {
      id: 'galeri-kartu',
      label: 'Galeri Kartu',
      icon: CreditCard,
      bgClass: 'bg-pink-100 dark:bg-pink-900/60',
      iconColorClass: 'text-pink-600 dark:text-pink-300',
      onClick: () => onNavigateTab('profil', 'kartu-kredit'),
    },
    {
      id: 'investasi',
      label: 'Investasi',
      icon: TrendingUp,
      bgClass: 'bg-amber-100 dark:bg-amber-900/60',
      iconColorClass: 'text-amber-600 dark:text-amber-300',
      onClick: () => onNavigateTab('profil', 'investasi'),
    },
    {
      id: 'ai-coach',
      label: 'AI Coach',
      icon: Sparkles,
      bgClass: 'bg-violet-100 dark:bg-violet-900/60',
      iconColorClass: 'text-violet-600 dark:text-violet-300',
      onClick: onOpenAiAssistant,
    },
    {
      id: 'celengan',
      label: 'Tabungan',
      icon: PiggyBank,
      bgClass: 'bg-rose-100 dark:bg-rose-900/60',
      iconColorClass: 'text-rose-600 dark:text-rose-300',
      onClick: () => onOpenPlanSection('celengan'),
    },
    {
      id: 'cicilan',
      label: 'Hitung Cicilan',
      icon: Calculator,
      bgClass: 'bg-cyan-100 dark:bg-cyan-900/60',
      iconColorClass: 'text-cyan-700 dark:text-cyan-300',
      onClick: () => setCalcOpen(true),
    },
    {
      id: 'kategori',
      label: 'Kategori',
      icon: Tag,
      bgClass: 'bg-fuchsia-100 dark:bg-fuchsia-900/60',
      iconColorClass: 'text-fuchsia-600 dark:text-fuchsia-300',
      onClick: onOpenSettings,
    },
    {
      id: 'template',
      label: 'Template',
      icon: Zap,
      bgClass: 'bg-yellow-100 dark:bg-yellow-900/60',
      iconColorClass: 'text-amber-600 dark:text-amber-300',
      onClick: onOpenOneTap,
    },
    {
      id: 'harga-barang',
      label: 'Harga Barang',
      icon: Scale,
      bgClass: 'bg-emerald-100 dark:bg-emerald-900/60',
      iconColorClass: 'text-emerald-600 dark:text-emerald-300',
      onClick: () => setPriceCompareOpen(true),
    },
    {
      id: 'rencana-uang',
      label: 'Rencana Uang',
      icon: Layers,
      bgClass: 'bg-blue-100 dark:bg-blue-900/60',
      iconColorClass: 'text-blue-600 dark:text-blue-300',
      onClick: () => onOpenPlanSection('kantong'),
    },
    {
      id: 'utang-piutang',
      label: 'Utang/Piutang',
      icon: HandCoins,
      bgClass: 'bg-orange-100 dark:bg-orange-900/60',
      iconColorClass: 'text-orange-600 dark:text-orange-300',
      onClick: () => onNavigateTab('profil', 'utang'),
    },
    {
      id: 'rumah-tangga',
      label: 'Rumah Tangga',
      icon: Home,
      bgClass: 'bg-teal-100 dark:bg-teal-900/60',
      iconColorClass: 'text-teal-600 dark:text-teal-300',
      onClick: onOpenCollab,
    },
    {
      id: 'trip',
      label: 'Trip / Liburan',
      icon: Plane,
      bgClass: 'bg-sky-100 dark:bg-sky-900/60',
      iconColorClass: 'text-sky-600 dark:text-sky-300',
      onClick: () => onOpenPlanSection('celengan'),
    },
    {
      id: 'pengingat',
      label: 'Pengingat',
      icon: Bell,
      bgClass: 'bg-pink-100 dark:bg-pink-900/60',
      iconColorClass: 'text-pink-600 dark:text-pink-300',
      badgeText: alertCount > 0 ? String(alertCount > 9 ? '9+' : alertCount) : undefined,
      onClick: onOpenNotifications,
    },
  ];

  const advancedItems: StickerMenuItem[] = [
    {
      id: 'rutin',
      label: 'Transaksi Rutin',
      icon: Repeat,
      bgClass: 'bg-indigo-100 dark:bg-indigo-900/60',
      iconColorClass: 'text-indigo-600 dark:text-indigo-300',
      onClick: () => onOpenPlanSection('langganan'),
    },
    {
      id: 'net-worth',
      label: 'Kekayaan Bersih',
      icon: TrendingUp,
      bgClass: 'bg-emerald-100 dark:bg-emerald-900/60',
      iconColorClass: 'text-emerald-600 dark:text-emerald-300',
      onClick: onOpenNetBalance,
    },
    {
      id: 'kesehatan',
      label: 'Skor Kesehatan',
      icon: HeartPulse,
      bgClass: 'bg-rose-100 dark:bg-rose-900/60',
      iconColorClass: 'text-rose-600 dark:text-rose-300',
      onClick: () => onNavigateTab('kesehatan'),
    },
    {
      id: 'otomasi',
      label: 'Otomasi',
      icon: CalendarClock,
      bgClass: 'bg-sky-100 dark:bg-sky-900/60',
      iconColorClass: 'text-sky-600 dark:text-sky-300',
      onClick: () => onOpenPlanSection('celengan'),
    },
    {
      id: 'scan-struk',
      label: 'Scan Struk',
      icon: Camera,
      bgClass: 'bg-pink-100 dark:bg-pink-900/60',
      iconColorClass: 'text-pink-600 dark:text-pink-300',
      onClick: onOpenAiScan,
    },
    {
      id: 'split-bill',
      label: 'Split Bill',
      icon: Users,
      bgClass: 'bg-cyan-100 dark:bg-cyan-900/60',
      iconColorClass: 'text-cyan-700 dark:text-cyan-300',
      onClick: onOpenSplitBill,
    },
    {
      id: 'komunitas',
      label: 'Komunitas',
      icon: MessageCircle,
      bgClass: 'bg-violet-100 dark:bg-violet-900/60',
      iconColorClass: 'text-violet-600 dark:text-violet-300',
      onClick: () => onNavigateTab('komunitas'),
    },
    {
      id: 'duel-dompet',
      label: 'Duel Dompet',
      icon: Trophy,
      bgClass: 'bg-amber-100 dark:bg-amber-900/60',
      iconColorClass: 'text-amber-600 dark:text-amber-300',
      onClick: () => onNavigateTab('komunitas'),
    },
    {
      id: 'heatmap',
      label: 'Heatmap',
      icon: Flame,
      bgClass: 'bg-orange-100 dark:bg-orange-900/60',
      iconColorClass: 'text-orange-600 dark:text-orange-300',
      onClick: () => onNavigateTab('transaksi'),
    },
    {
      id: 'profil',
      label: 'Profil & Aset',
      icon: User,
      bgClass: 'bg-blue-100 dark:bg-blue-900/60',
      iconColorClass: 'text-blue-600 dark:text-blue-300',
      onClick: () => onNavigateTab('profil', 'bulan-ini'),
    },
    {
      id: 'sensor',
      label: privacyMode ? 'Sensor Aktif' : 'Sensor Saldo',
      icon: privacyMode ? EyeOff : Eye,
      bgClass: privacyMode
        ? 'bg-pink-200 dark:bg-pink-800/80'
        : 'bg-slate-100 dark:bg-slate-800',
      iconColorClass: privacyMode
        ? 'text-pink-700 dark:text-pink-200'
        : 'text-slate-600 dark:text-slate-300',
      onClick: onTogglePrivacyMode,
    },
    {
      id: 'pengaturan',
      label: 'Pengaturan',
      icon: Settings,
      bgClass: 'bg-fuchsia-100 dark:bg-fuchsia-900/60',
      iconColorClass: 'text-fuchsia-600 dark:text-fuchsia-300',
      onClick: onOpenSettings,
    },
  ];

  const renderGrid = (items: StickerMenuItem[]) => (
    <div className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-7 gap-x-2 gap-y-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className="group flex flex-col items-center gap-1.5 text-center cursor-pointer active:scale-95 transition-transform min-w-0"
          >
            <div className="relative">
              <span
                className={`w-14 h-14 sm:w-15 sm:h-15 rounded-[20px] sticker-icon ${item.bgClass} ${item.iconColorClass} flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5`}
              >
                <Icon className="w-6 h-6 stroke-[2.1]" />
              </span>
              {item.badgeText && (
                <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-slate-900 tabular-nums">
                  {item.badgeText}
                </span>
              )}
            </div>
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 leading-tight line-clamp-2 max-w-[78px]">
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-5 pb-4">
      {/* Header Judul Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Semua Fitur
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {userName} · {workspaceName}
          </p>
        </div>

        {/* Pengaturan cepat tampilan */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center p-1 rounded-2xl bg-white/85 dark:bg-slate-800 border border-sky-100 dark:border-slate-700 shadow-xs">
            <button
              type="button"
              onClick={() => onSetSimpleMode(true)}
              className={`min-h-[32px] px-3 rounded-xl text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                simpleMode
                  ? 'bg-sky-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Ringkas
            </button>
            <button
              type="button"
              onClick={() => onSetSimpleMode(false)}
              className={`min-h-[32px] px-3 rounded-xl text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                !simpleMode
                  ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Lengkap
            </button>
          </div>
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            className="min-h-[40px] min-w-[40px] rounded-2xl bg-white/90 dark:bg-slate-800 border border-sky-100 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-amber-300 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Banner Asisten: Tanya Mucuw AI */}
      <button
        type="button"
        onClick={onOpenAiAssistant}
        className="w-full text-left rounded-[28px] p-4 sm:p-5 bg-gradient-to-r from-sky-100/95 via-white to-pink-100/95 dark:from-sky-950/60 dark:via-slate-900 dark:to-pink-950/55 border-2 border-white dark:border-pink-900/40 shadow-[0_12px_28px_-14px_rgba(56,189,248,0.38)] flex items-center justify-between gap-3.5 hover:scale-[1.01] active:scale-[0.99] transition-transform cursor-pointer"
      >
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl sticker-icon overflow-hidden shrink-0 bg-gradient-to-br from-sky-100 to-pink-100 flex items-center justify-center">
            {!bannerImgError ? (
              <img
                src={mucuwAiBannerImg}
                alt="Asisten Kucing Mucuw AI"
                referrerPolicy="no-referrer"
                onError={() => setBannerImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Sparkles className="w-7 h-7 text-pink-500" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
              Tanya Mucuw AI
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-snug">
              Bantuan cepat & insight keuanganmu
            </p>
          </div>
        </div>
        <span className="w-9 h-9 rounded-full bg-white/90 dark:bg-slate-800 text-pink-500 flex items-center justify-center shrink-0 shadow-xs">
          <ChevronRight className="w-5 h-5" />
        </span>
      </button>

      {/* Kelompok HARIAN */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-extrabold tracking-wider text-slate-500 dark:text-slate-400">
            HARIAN
          </h2>
          <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
            {dailyItems.length} pintasan
          </span>
        </div>
        <div className="rounded-[28px] glossy-card px-3 py-5 sm:p-6">
          {renderGrid(dailyItems)}
        </div>
      </section>

      {/* Kelompok LANJUTAN */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-extrabold tracking-wider text-slate-500 dark:text-slate-400">
            LANJUTAN
          </h2>
          <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
            {advancedItems.length} alat
          </span>
        </div>
        <div className="rounded-[28px] glossy-card px-3 py-5 sm:p-6">
          {renderGrid(advancedItems)}
        </div>
      </section>

      {/* Modal Kalkulator Cicilan */}
      {calcOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-pink-100 dark:border-slate-800 p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-2xl bg-cyan-100 dark:bg-cyan-900/60 text-cyan-700 dark:text-cyan-300 flex items-center justify-center">
                  <Calculator className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                    Kalkulator Cicilan
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Simulasi cepat bunga flat & efektif
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCalcOpen(false)}
                aria-label="Tutup kalkulator cicilan"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="inline-flex w-full p-1 rounded-2xl bg-sky-50 dark:bg-slate-800 border border-sky-100 dark:border-slate-700">
              {(['flat', 'efektif'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCalcMethod(m)}
                  className={`flex-1 min-h-[36px] rounded-xl text-xs font-bold cursor-pointer transition-all ${
                    calcMethod === m
                      ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m === 'flat' ? 'Bunga Flat' : 'Bunga Efektif'}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Nominal Pinjaman / Barang (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={principalStr}
                  onChange={(e) => setPrincipalStr(e.target.value.replace(/[^\d]/g, ''))}
                  className="w-full h-11 px-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm font-num font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Bunga / tahun (%)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={rateStr}
                    onChange={(e) => setRateStr(e.target.value.replace(/[^\d.,]/g, ''))}
                    className="w-full h-11 px-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm font-num font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Tenor (bulan)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={tenorStr}
                    onChange={(e) => setTenorStr(e.target.value.replace(/[^\d]/g, ''))}
                    className="w-full h-11 px-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-sm font-num font-bold"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl p-4 bg-gradient-to-br from-sky-50 to-pink-50 dark:from-sky-950/50 dark:to-pink-950/40 border border-pink-100 dark:border-pink-900/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Estimasi Cicilan / Bulan
                </span>
                <span className="text-lg font-extrabold font-num text-pink-600 dark:text-pink-300">
                  {formatRupiah(installmentResult.monthly, false, true)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Total Bunga</span>
                <span className="font-num font-bold text-slate-700 dark:text-slate-200">
                  {formatRupiah(installmentResult.totalInterest, false, true)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-pink-100/80 dark:border-slate-700">
                <span>Total Pembayaran</span>
                <span className="font-num font-bold text-slate-900 dark:text-white">
                  {formatRupiah(installmentResult.totalPayment, false, true)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Bandingkan Harga Barang */}
      {priceCompareOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-pink-100 dark:border-slate-800 p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                  <Scale className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                    Cek Harga Barang
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Bandingkan harga per satuan biar lebih hemat
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPriceCompareOpen(false)}
                aria-label="Tutup cek harga barang"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Satuan:</span>
              {['g', 'ml', 'pcs'].map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnitLabel(u)}
                  className={`min-h-[32px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                    unitLabel === u
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  name: itemAName,
                  setName: setItemAName,
                  price: itemAPrice,
                  setPrice: setItemAPrice,
                  qty: itemAQty,
                  setQty: setItemAQty,
                  unit: compareResult.unitA,
                  win: compareResult.cheaper === 'A',
                },
                {
                  name: itemBName,
                  setName: setItemBName,
                  price: itemBPrice,
                  setPrice: setItemBPrice,
                  qty: itemBQty,
                  setQty: setItemBQty,
                  unit: compareResult.unitB,
                  win: compareResult.cheaper === 'B',
                },
              ].map((card, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-2xl border space-y-2 ${
                    card.win
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700'
                      : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <input
                    type="text"
                    value={card.name}
                    onChange={(e) => card.setName(e.target.value)}
                    className="w-full h-8 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={card.price}
                    onChange={(e) => card.setPrice(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Harga (Rp)"
                    className="w-full h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-num font-bold"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    value={card.qty}
                    onChange={(e) => card.setQty(e.target.value.replace(/[^\d.,]/g, ''))}
                    placeholder={`Isi (${unitLabel})`}
                    className="w-full h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-num"
                  />
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 font-num">
                    {formatRupiah(card.unit, false, true)}/{unitLabel}
                  </p>
                </div>
              ))}
            </div>

            {compareResult.cheaper !== 'none' && (
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-sky-50 dark:from-emerald-950/40 dark:to-sky-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 text-center">
                {compareResult.cheaper === 'equal'
                  ? 'Keduanya sama hematnya per satuan!'
                  : `${compareResult.cheaper === 'A' ? itemAName : itemBName} lebih hemat sekitar ${compareResult.savePct}% per ${unitLabel}!`}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
