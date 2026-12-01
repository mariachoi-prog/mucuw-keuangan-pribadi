import {
  HeartPulse,
  LayoutGrid,
  MessageCircle,
  Plus,
  ReceiptText,
  Target,
  User,
} from 'lucide-react';
import { MainTab } from '../types/tracker';

interface BottomNavProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  onOpenQuickAdd: () => void;
}

const NAV_ITEMS: { id: MainTab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'beranda', label: 'Beranda', icon: LayoutGrid },
  { id: 'transaksi', label: 'Transaksi', icon: ReceiptText },
  { id: 'rencana', label: 'Rencana', icon: Target },
  { id: 'komunitas', label: 'Komunitas', icon: MessageCircle },
  { id: 'profil', label: 'Profil', icon: User },
  { id: 'kesehatan', label: 'Kesehatan', icon: HeartPulse },
];

export function BottomNav({ activeTab, onSelectTab, onOpenQuickAdd }: BottomNavProps) {
  return (
    <>
      {/* Floating Action Button (FAB) */}
      <button
        type="button"
        onClick={onOpenQuickAdd}
        aria-label="Catat transaksi baru"
        className="fixed bottom-20 right-4 sm:right-8 z-40 w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-95 text-white shadow-lg shadow-blue-600/30 flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 dark:focus-visible:ring-blue-800"
      >
        <Plus className="w-7 h-7 stroke-[2.5]" />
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
                onClick={() => onSelectTab(item.id)}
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
