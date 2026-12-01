import {
  Camera,
  Edit3,
  HeartPulse,
  LayoutGrid,
  MessageCircle,
  Plus,
  ReceiptText,
  Target,
  User,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { MainTab } from '../types/tracker';

interface BottomNavProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  onOpenQuickAdd: () => void;
  onOpenAiScan: () => void;
}

const NAV_ITEMS: { id: MainTab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'beranda', label: 'Beranda', icon: LayoutGrid },
  { id: 'transaksi', label: 'Transaksi', icon: ReceiptText },
  { id: 'rencana', label: 'Rencana', icon: Target },
  { id: 'komunitas', label: 'Komunitas', icon: MessageCircle },
  { id: 'profil', label: 'Profil', icon: User },
  { id: 'kesehatan', label: 'Kesehatan', icon: HeartPulse },
];

export function BottomNav({
  activeTab,
  onSelectTab,
  onOpenQuickAdd,
  onOpenAiScan,
}: BottomNavProps) {
  const [fabMenuOpen, setFabMenuOpen] = useState(false);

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
                onOpenAiScan();
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 shadow-lg text-xs font-bold text-blue-700 dark:text-blue-300 inline-flex items-center gap-2 hover:bg-blue-50 dark:hover:bg-slate-800"
            >
              <Camera className="w-4 h-4" />
              <span>Scan Struk / Bukti Bayar (AI)</span>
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

      {/* Floating Action Button (FAB) */}
      <button
        type="button"
        onClick={() => setFabMenuOpen((v) => !v)}
        aria-label="Tambah transaksi atau scan struk"
        className="fixed bottom-20 right-4 sm:right-8 z-40 w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-95 text-white shadow-lg shadow-blue-600/30 flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 dark:focus-visible:ring-blue-800"
      >
        {fabMenuOpen ? (
          <X className="w-6 h-6 stroke-[2.5]" />
        ) : (
          <Plus className="w-7 h-7 stroke-[2.5]" />
        )}
      </button>

      {/* Fixed Bottom Navigation Bar (6 Tabs) */}
      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800"
      >
        <div className="mx-auto max-w-4xl h-full grid grid-cols-6 items-center px-1">
          {NAV_ITEMS.map((item) => {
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
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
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
