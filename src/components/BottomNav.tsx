import {
  BarChart3,
  Camera,
  Edit3,
  HeartPulse,
  LayoutGrid,
  MessageCircle,
  Mic,
  Plus,
  ReceiptText,
  Target,
  User,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { MainTab } from '../types/tracker';
import { KawaiiCatMascot } from './PawAccent';

interface BottomNavProps {
  activeTab: MainTab;
  simpleMode: boolean;
  onSelectTab: (tab: MainTab) => void;
  onOpenQuickAdd: () => void;
  onOpenAiScan: () => void;
  onOpenVoiceInput: () => void;
  onOpenOneTap: () => void;
  onOpenSplitBill: () => void;
  onOpenAiAssistant: () => void;
}

const PRO_NAV_ITEMS: { id: MainTab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'beranda', label: 'Beranda', icon: LayoutGrid },
  { id: 'transaksi', label: 'Transaksi', icon: ReceiptText },
  { id: 'rencana', label: 'Rencana', icon: Target },
  { id: 'komunitas', label: 'Komunitas', icon: MessageCircle },
  { id: 'profil', label: 'Profil', icon: User },
  { id: 'kesehatan', label: 'Kesehatan', icon: HeartPulse },
];

export function BottomNav({
  activeTab,
  simpleMode,
  onSelectTab,
  onOpenQuickAdd,
  onOpenAiScan,
  onOpenVoiceInput,
  onOpenOneTap,
  onOpenSplitBill,
  onOpenAiAssistant,
}: BottomNavProps) {
  const [radialOpen, setRadialOpen] = useState(false);

  // Curved arc coordinates for 5 radial buttons centered above the bottom center
  const radialActions = [
    {
      id: 'manual',
      label: 'Manual',
      icon: Edit3,
      bg: 'from-sky-400 to-blue-500',
      offset: 'translate(-122px, -30px)',
      onClick: onOpenQuickAdd,
    },
    {
      id: 'voice',
      label: 'Suara',
      icon: Mic,
      bg: 'from-indigo-400 to-violet-500',
      offset: 'translate(-66px, -84px)',
      onClick: onOpenVoiceInput,
    },
    {
      id: 'struk',
      label: 'Struk',
      icon: Camera,
      bg: 'from-pink-400 to-rose-500',
      offset: 'translate(0px, -104px)',
      onClick: onOpenAiScan,
    },
    {
      id: 'onetap',
      label: '1 Tap',
      icon: Zap,
      bg: 'from-amber-400 to-orange-500',
      offset: 'translate(66px, -84px)',
      onClick: onOpenOneTap,
    },
    {
      id: 'patungan',
      label: 'Patungan',
      icon: Users,
      bg: 'from-emerald-400 to-teal-500',
      offset: 'translate(122px, -30px)',
      onClick: onOpenSplitBill,
    },
  ];

  const renderRadialOverlay = () => {
    if (!radialOpen) return null;
    return (
      <>
        <div
          className="fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-[2px]"
          onClick={() => setRadialOpen(false)}
          aria-hidden="true"
        />
        <div
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 w-0 h-0 flex items-center justify-center"
          role="menu"
          aria-label="Menu input cepat 5 cara"
        >
          {radialActions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setRadialOpen(false);
                  act.onClick();
                }}
                style={{ transform: act.offset }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 group cursor-pointer transition-transform duration-200 hover:scale-105"
              >
                <span
                  className={`w-12 h-12 rounded-full bg-gradient-to-br ${act.bg} text-white shadow-xl border-2 border-white dark:border-slate-900 flex items-center justify-center`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-white/95 dark:bg-slate-900/95 text-[10px] font-extrabold text-slate-800 dark:text-slate-100 shadow-sm whitespace-nowrap">
                  {act.label}
                </span>
              </button>
            );
          })}
        </div>
      </>
    );
  };

  if (simpleMode) {
    return (
      <>
        {renderRadialOverlay()}
        <nav
          aria-label="Navigasi utama mode simple"
          className="fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-sky-100/90 dark:border-pink-950/50"
        >
          <div className="mx-auto max-w-2xl h-full grid grid-cols-5 items-center px-1">
            <button
              type="button"
              onClick={() => onSelectTab('beranda')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
                activeTab === 'beranda'
                  ? 'text-pink-600 dark:text-pink-400 bg-gradient-to-b from-sky-50/90 to-pink-50/90 dark:from-sky-950/30 dark:to-pink-950/30'
                  : 'text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300'
              }`}
            >
              <LayoutGrid className={`w-5 h-5 ${activeTab === 'beranda' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
              <span className="text-[10px] sm:text-[11px] font-semibold whitespace-nowrap">
                Beranda
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenAiScan}
              className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 transition-colors cursor-pointer"
            >
              <Camera className="w-5 h-5 stroke-[2]" />
              <span className="text-[10px] sm:text-[11px] font-semibold whitespace-nowrap">
                Scan Struk
              </span>
            </button>

            <div className="flex flex-col items-center justify-center">
              <button
                type="button"
                onClick={() => setRadialOpen((v) => !v)}
                aria-expanded={radialOpen}
                aria-label="Buka menu radial 5 cara catat transaksi"
                className="-mt-5 w-13 h-13 rounded-full bg-gradient-to-br from-sky-500 via-blue-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 active:scale-95 text-white shadow-lg shadow-pink-400/35 border-2 border-white dark:border-slate-900 flex items-center justify-center transition-all cursor-pointer z-50"
              >
                {radialOpen ? <X className="w-6 h-6 stroke-[2.6]" /> : <Plus className="w-7 h-7 stroke-[2.6]" />}
              </button>
              <span className="text-[10px] font-bold text-pink-600 dark:text-pink-400 leading-tight mt-0.5">
                {radialOpen ? 'Tutup' : 'Catat'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onSelectTab('transaksi')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
                activeTab === 'transaksi'
                  ? 'text-pink-600 dark:text-pink-400 bg-gradient-to-b from-sky-50/90 to-pink-50/90 dark:from-sky-950/30 dark:to-pink-950/30'
                  : 'text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300'
              }`}
            >
              <ReceiptText className={`w-5 h-5 ${activeTab === 'transaksi' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
              <span className="text-[10px] sm:text-[11px] font-semibold whitespace-nowrap">
                Transaksi
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('kesehatan')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
                activeTab === 'kesehatan'
                  ? 'text-pink-600 dark:text-pink-400 bg-gradient-to-b from-sky-50/90 to-pink-50/90 dark:from-sky-950/30 dark:to-pink-950/30'
                  : 'text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300'
              }`}
            >
              <BarChart3 className={`w-5 h-5 ${activeTab === 'kesehatan' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
              <span className="text-[10px] sm:text-[11px] font-semibold whitespace-nowrap truncate max-w-full px-0.5">
                Report
              </span>
            </button>
          </div>
        </nav>
      </>
    );
  }

  return (
    <>
      {renderRadialOverlay()}

      {/* Bottom-Left Floating AI Assistant Button ("Tanya AI Keuangan") */}
      <button
        type="button"
        onClick={() => {
          setRadialOpen(false);
          onOpenAiAssistant();
        }}
        aria-label="Tanya AI Keuangan"
        title="Tanya AI Keuangan"
        className="fixed bottom-20 left-3 sm:left-8 z-30 h-12 w-12 sm:w-auto sm:px-3.5 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-2 border-pink-300 dark:border-pink-700 hover:border-sky-400 shadow-lg shadow-pink-200/40 dark:shadow-none active:scale-95 flex items-center justify-center gap-2 transition-all cursor-pointer"
      >
        <KawaiiCatMascot
          variant="coach"
          alt="Maskot kucing kawaii Tanya AI Keuangan"
          className="w-8 h-8 rounded-full shrink-0"
        />
        <span className="hidden sm:inline text-xs font-bold text-slate-900 dark:text-white pr-1 whitespace-nowrap">
          Tanya AI
        </span>
      </button>

      {/* Center Floating Radial '+' Button */}
      <button
        type="button"
        onClick={() => setRadialOpen((v) => !v)}
        aria-expanded={radialOpen}
        aria-label="Buka menu radial 5 cara catat transaksi"
        className={`fixed bottom-12 left-1/2 -translate-x-1/2 z-50 w-14 h-14 rounded-full bg-gradient-to-br from-sky-500 via-blue-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 active:scale-95 text-white shadow-xl shadow-pink-400/35 border-2 border-white dark:border-slate-900 flex items-center justify-center transition-transform duration-200 cursor-pointer ${
          radialOpen ? 'rotate-45' : 'rotate-0'
        }`}
      >
        <Plus className="w-7 h-7 stroke-[2.6]" />
      </button>

      {/* Fixed Bottom Navigation Bar (6 Tabs) */}
      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-t border-sky-100/90 dark:border-pink-950/50"
      >
        <div className="mx-auto max-w-4xl h-full grid grid-cols-6 items-center px-1">
          {PRO_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setRadialOpen(false);
                  onSelectTab(item.id);
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
                  active
                    ? 'text-pink-600 dark:text-pink-400 bg-gradient-to-b from-sky-50/90 to-pink-50/90 dark:from-sky-950/30 dark:to-pink-950/30'
                    : 'text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                <span className="text-[10px] sm:text-[11px] font-semibold whitespace-nowrap truncate max-w-full px-0.5">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
