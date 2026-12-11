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
  X,
} from 'lucide-react';
import { useState } from 'react';
import { MainTab } from '../types/tracker';
import { KawaiiCatMascot, PawPrintIcon } from './PawAccent';

interface BottomNavProps {
  activeTab: MainTab;
  simpleMode: boolean;
  onSelectTab: (tab: MainTab) => void;
  onOpenQuickAdd: () => void;
  onOpenAiScan: () => void;
  onOpenVoiceInput: () => void;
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
  onOpenAiAssistant,
}: BottomNavProps) {
  const [fabMenuOpen, setFabMenuOpen] = useState(false);

  if (simpleMode) {
    return (
      <nav
        aria-label="Navigasi utama mode simple"
        className="fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-sky-100/90 dark:border-pink-950/50"
      >
        <div className="mx-auto max-w-2xl h-full grid grid-cols-5 items-center px-1">
          <button
            type="button"
            onClick={() => onSelectTab('beranda')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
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
            className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 transition-colors"
          >
            <Camera className="w-5 h-5 stroke-[2]" />
            <span className="text-[10px] sm:text-[11px] font-semibold whitespace-nowrap">
              Scan Struk
            </span>
          </button>

          <div className="flex flex-col items-center justify-center">
            <button
              type="button"
              onClick={onOpenQuickAdd}
              aria-label="Catat transaksi cepat atau pindah saldo"
              className="-mt-5 w-13 h-13 rounded-full bg-gradient-to-br from-sky-500 via-blue-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 active:scale-95 text-white shadow-lg shadow-pink-400/35 border-2 border-white dark:border-slate-900 flex items-center justify-center transition-all"
            >
              <Plus className="w-7 h-7 stroke-[2.6]" />
            </button>
            <span className="text-[10px] font-bold text-pink-600 dark:text-pink-400 leading-tight mt-0.5">
              Catat
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('transaksi')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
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
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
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
    );
  }

  return (
    <>
      {fabMenuOpen && (
        <>
          <div
            className="fixed inset-0 z-30 bg-slate-950/25 backdrop-blur-[1px]"
            onClick={() => setFabMenuOpen(false)}
          />
          <div className="fixed bottom-36 right-4 sm:right-8 z-40 flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={() => {
                setFabMenuOpen(false);
                onOpenVoiceInput();
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 shadow-lg text-xs font-bold text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-2 hover:bg-indigo-50 dark:hover:bg-slate-800"
            >
              <Mic className="w-4 h-4" />
              <span>Input Suara / Chat Kilat AI</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFabMenuOpen(false);
                onOpenAiScan();
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 shadow-lg text-xs font-bold text-blue-700 dark:text-blue-300 inline-flex items-center gap-2 hover:bg-blue-50 dark:hover:bg-slate-800"
            >
              <Camera className="w-4 h-4" />
              <span>Scan Struk / QRIS (AI)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFabMenuOpen(false);
                onOpenQuickAdd();
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Edit3 className="w-4 h-4 text-blue-600" />
              <span>Catat Transaksi Manual</span>
            </button>
          </div>
        </>
      )}

      {/* Bottom-Left Floating AI Assistant Button ("Tanya AI Keuangan") */}
      <button
        type="button"
        onClick={() => {
          setFabMenuOpen(false);
          onOpenAiAssistant();
        }}
        aria-label="Tanya AI Keuangan"
        title="Tanya AI Keuangan"
        className="fixed bottom-20 left-4 sm:left-8 z-40 h-14 px-2 sm:px-3.5 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-2 border-pink-300 dark:border-pink-700 hover:border-sky-400 shadow-lg shadow-pink-200/40 dark:shadow-none active:scale-95 flex items-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pink-200 dark:focus-visible:ring-pink-900"
      >
        <KawaiiCatMascot
          variant="coach"
          alt="Maskot kucing kawaii Tanya AI Keuangan"
          className="w-9 h-9 rounded-full shrink-0"
        />
        <span className="hidden sm:inline text-xs font-bold text-slate-900 dark:text-white pr-1 whitespace-nowrap">
          Tanya AI Keuangan
        </span>
      </button>

      {/* Bottom-Right Floating Action Button (FAB) */}
      <button
        type="button"
        onClick={() => setFabMenuOpen((v) => !v)}
        aria-label="Tambah transaksi, scan struk, atau input suara"
        className="fixed bottom-20 right-4 sm:right-8 z-40 w-14 h-14 rounded-full bg-gradient-to-br from-sky-500 via-blue-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 active:scale-95 text-white shadow-lg shadow-pink-400/30 flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-200 dark:focus-visible:ring-sky-900"
      >
        {fabMenuOpen ? (
          <X className="w-6 h-6 stroke-[2.5]" />
        ) : (
          <div className="relative flex items-center justify-center">
            <Plus className="w-7 h-7 stroke-[2.5]" />
            <PawPrintIcon className="w-3 h-3 text-pink-100 absolute -top-2 -right-2.5" />
          </div>
        )}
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
                  setFabMenuOpen(false);
                  onSelectTab(item.id);
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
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
