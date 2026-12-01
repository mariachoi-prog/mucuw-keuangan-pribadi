import {
  Bell,
  Check,
  ChevronDown,
  HelpCircle,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { WorkspaceData } from '../types/tracker';

interface TopBarProps {
  workspaces: WorkspaceData[];
  activeWorkspace: WorkspaceData;
  darkMode: boolean;
  alertCount: number;
  onToggleDarkMode: () => void;
  onSelectWorkspace: (id: string) => void;
  onCreateWorkspace: (name: string) => void;
  onOpenMenu: () => void;
  onOpenHelp: () => void;
  onOpenCollab: () => void;
  onOpenNotifications: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  workspaces,
  activeWorkspace,
  darkMode,
  alertCount,
  onToggleDarkMode,
  onSelectWorkspace,
  onCreateWorkspace,
  onOpenMenu,
  onOpenHelp,
  onOpenCollab,
  onOpenNotifications,
  onOpenSettings,
}: TopBarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [creatingWs, setCreatingWs] = useState(false);
  const [newWsName, setNewWsName] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;
    onCreateWorkspace(newWsName.trim());
    setNewWsName('');
    setCreatingWs(false);
    setDropdownOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
      <div className="mx-auto max-w-6xl h-full px-2 sm:px-4 flex items-center justify-between gap-2">
        {/* Kiri: Hamburger, Mode Terang/Gelap, Bantuan (?) */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Buka menu navigasi"
            className="min-h-[44px] min-w-[40px] sm:min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            className="min-h-[44px] min-w-[40px] sm:min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {darkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            aria-label="Panduan singkat"
            className="min-h-[44px] min-w-[40px] sm:min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </div>

        {/* Tengah: Dropdown pemilih ruang kerja */}
        <div className="relative flex justify-center min-w-0">
          <button
            type="button"
            onClick={() => setDropdownOpen((v) => !v)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors max-w-[165px] sm:max-w-[240px]"
          >
            <span className="truncate">{activeWorkspace.name}</span>
            <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          </button>

          {dropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => {
                  setDropdownOpen(false);
                  setCreatingWs(false);
                }}
              />
              <div className="absolute top-12 left-1/2 -translate-x-1/2 z-50 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-2 space-y-1">
                <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Pilih Ruang Kerja
                </p>
                {workspaces.map((ws) => {
                  const active = ws.id === activeWorkspace.id;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => {
                        onSelectWorkspace(ws.id);
                        setDropdownOpen(false);
                      }}
                      className={`w-full min-h-[40px] px-2.5 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                        active
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">{ws.name}</span>
                      {active && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}

                <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                  {creatingWs ? (
                    <form onSubmit={handleCreate} className="p-1 space-y-1.5">
                      <input
                        type="text"
                        value={newWsName}
                        onChange={(e) => setNewWsName(e.target.value)}
                        placeholder="Nama ruang (cth: Rumah Tangga)"
                        autoFocus
                        className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="submit"
                          className="flex-1 h-8 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreatingWs(false)}
                          className="px-2.5 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium"
                        >
                          Batal
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCreatingWs(true)}
                      className="w-full min-h-[40px] px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Buat Ruang Baru</span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Kanan: Kolaborasi/Keluarga, Notifikasi, Pengaturan */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCollab}
            aria-label="Keluarga dan kolaborasi"
            className="min-h-[44px] min-w-[40px] sm:min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Users className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifikasi"
            className="relative min-h-[44px] min-w-[40px] sm:min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Bell className="w-5 h-5" />
            {alertCount > 0 && (
              <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {alertCount > 9 ? '9+' : alertCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Pengaturan"
            className="min-h-[44px] min-w-[40px] sm:min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
