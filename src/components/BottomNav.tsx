import {
  Camera,
  Edit3,
  Home,
  Mic,
  MoreHorizontal,
  Plus,
  ReceiptText,
  Target,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { MainTab } from '../types/tracker';
import { RibbonBowIcon } from './PawAccent';

interface BottomNavProps {
  activeTab: MainTab;
  simpleMode?: boolean;
  onSelectTab: (tab: MainTab) => void;
  onOpenQuickAdd: () => void;
  onOpenAiScan: () => void;
  onOpenVoiceInput: () => void;
  onOpenOneTap: () => void;
  onOpenSplitBill: () => void;
  onOpenAiAssistant?: () => void;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  onOpenQuickAdd,
  onOpenAiScan,
  onOpenVoiceInput,
  onOpenOneTap,
  onOpenSplitBill,
}: BottomNavProps) {
  const [radialOpen, setRadialOpen] = useState(false);

  const radialActions = [
    {
      id: 'manual',
      label: 'Manual',
      icon: Edit3,
      bg: 'from-sky-400 to-blue-500',
      offset: 'translate(-122px, -34px)',
      onClick: onOpenQuickAdd,
    },
    {
      id: 'voice',
      label: 'Suara',
      icon: Mic,
      bg: 'from-indigo-400 to-violet-500',
      offset: 'translate(-66px, -88px)',
      onClick: onOpenVoiceInput,
    },
    {
      id: 'struk',
      label: 'Struk',
      icon: Camera,
      bg: 'from-pink-400 to-rose-500',
      offset: 'translate(0px, -108px)',
      onClick: onOpenAiScan,
    },
    {
      id: 'onetap',
      label: '1 Tap',
      icon: Zap,
      bg: 'from-amber-400 to-orange-500',
      offset: 'translate(66px, -88px)',
      onClick: onOpenOneTap,
    },
    {
      id: 'patungan',
      label: 'Split Bill',
      icon: Users,
      bg: 'from-emerald-400 to-teal-500',
      offset: 'translate(122px, -34px)',
      onClick: onOpenSplitBill,
    },
  ];

  const handleTab = (tab: MainTab) => {
    setRadialOpen(false);
    onSelectTab(tab);
  };

  const isLainnyaActive =
    activeTab === 'lainnya' ||
    activeTab === 'komunitas' ||
    activeTab === 'profil' ||
    activeTab === 'kesehatan';

  return (
    <>
      {radialOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-[2px]"
            onClick={() => setRadialOpen(false)}
            aria-hidden="true"
          />
          <div
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-0 h-0 flex items-center justify-center"
            role="menu"
            aria-label="Menu catat cepat 5 cara"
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
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 cursor-pointer transition-transform duration-150 hover:scale-105"
                >
                  <span
                    className={`w-12 h-12 rounded-full bg-gradient-to-br ${act.bg} text-white shadow-xl border-[3px] border-white dark:border-slate-900 flex items-center justify-center`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-white/95 dark:bg-slate-900/95 text-[10px] font-bold text-slate-800 dark:text-slate-100 shadow-sm whitespace-nowrap">
                    {act.label}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Navigasi Bawah 5 Item: Beranda • Transaksi • + (Pita Pink-Biru) • Target • Lainnya */}
      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 left-0 right-0 z-30 h-[66px] bg-white/92 dark:bg-slate-900/92 backdrop-blur-md border-t border-pink-100/90 dark:border-pink-950/50 shadow-[0_-8px_28px_-14px_rgba(244,114,182,0.22)]"
      >
        <div className="mx-auto max-w-3xl h-full grid grid-cols-5 items-center px-1.5">
          {/* 1. Beranda */}
          <button
            type="button"
            onClick={() => handleTab('beranda')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors cursor-pointer ${
              activeTab === 'beranda'
                ? 'text-pink-600 dark:text-pink-300'
                : 'text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300'
            }`}
          >
            <Home
              className={`w-[22px] h-[22px] transition-transform ${
                activeTab === 'beranda' ? 'stroke-[2.4] scale-105' : 'stroke-[1.9]'
              }`}
            />
            <span className="text-[10px] sm:text-[11px] font-bold whitespace-nowrap tracking-tight">
              Beranda
            </span>
          </button>

          {/* 2. Transaksi */}
          <button
            type="button"
            onClick={() => handleTab('transaksi')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors cursor-pointer ${
              activeTab === 'transaksi'
                ? 'text-pink-600 dark:text-pink-300'
                : 'text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300'
            }`}
          >
            <ReceiptText
              className={`w-[22px] h-[22px] transition-transform ${
                activeTab === 'transaksi' ? 'stroke-[2.4] scale-105' : 'stroke-[1.9]'
              }`}
            />
            <span className="text-[10px] sm:text-[11px] font-bold whitespace-nowrap tracking-tight">
              Transaksi
            </span>
          </button>

          {/* 3. Tombol Tengah '+' Berpita Pink-Biru Menonjol */}
          <div className="flex flex-col items-center justify-center relative">
            <button
              type="button"
              onClick={() => setRadialOpen((v) => !v)}
              aria-expanded={radialOpen}
              aria-label="Catat transaksi cepat"
              className="relative -mt-6 w-14 h-14 rounded-full bg-gradient-to-br from-pink-400 via-rose-400 to-sky-400 hover:brightness-105 active:scale-95 text-white shadow-[0_10px_24px_-6px_rgba(244,114,182,0.58)] border-[3px] border-white dark:border-slate-900 flex items-center justify-center transition-transform duration-200 cursor-pointer z-50"
            >
              {!radialOpen && (
                <RibbonBowIcon className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-9 h-5 drop-shadow-xs pointer-events-none" />
              )}
              {radialOpen ? (
                <X className="w-6 h-6 stroke-[2.8]" />
              ) : (
                <Plus className="w-7 h-7 stroke-[2.8]" />
              )}
            </button>
          </div>

          {/* 4. Target */}
          <button
            type="button"
            onClick={() => handleTab('rencana')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors cursor-pointer ${
              activeTab === 'rencana'
                ? 'text-pink-600 dark:text-pink-300'
                : 'text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300'
            }`}
          >
            <Target
              className={`w-[22px] h-[22px] transition-transform ${
                activeTab === 'rencana' ? 'stroke-[2.4] scale-105' : 'stroke-[1.9]'
              }`}
            />
            <span className="text-[10px] sm:text-[11px] font-bold whitespace-nowrap tracking-tight">
              Target
            </span>
          </button>

          {/* 5. Lainnya */}
          <button
            type="button"
            onClick={() => handleTab('lainnya')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors cursor-pointer ${
              isLainnyaActive
                ? 'text-pink-600 dark:text-pink-300'
                : 'text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300'
            }`}
          >
            <MoreHorizontal
              className={`w-[22px] h-[22px] transition-transform ${
                isLainnyaActive ? 'stroke-[2.6] scale-105' : 'stroke-[2]'
              }`}
            />
            <span className="text-[10px] sm:text-[11px] font-bold whitespace-nowrap tracking-tight">
              Lainnya
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
