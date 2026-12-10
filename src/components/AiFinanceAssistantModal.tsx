import { Bot, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CategoryItem, WorkspaceData } from '../types/tracker';
import { formatRupiah, getTodayYMD, toMonthKey } from '../utils/format';
import { KawaiiCatMascot } from './PawAccent';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface AiFinanceAssistantModalProps {
  open: boolean;
  onClose: () => void;
  userName: string;
  workspace: WorkspaceData;
  categories: CategoryItem[];
  totalWalletBalance: number;
  netWorth: number;
  onMarkAiUsed: () => void;
}

const SUGGESTED_PROMPTS = [
  'Bulan ini aku paling boros di mana?',
  'Sisa uang aman buat jajan hari ini berapa?',
  'Bandingkan pengeluaran makan minggu ini vs minggu lalu',
  'Bagaimana kondisi anggaran & target tabunganku saat ini?',
];

export function AiFinanceAssistantModal({
  open,
  onClose,
  userName,
  workspace,
  categories,
  totalWalletBalance,
  netWorth,
  onMarkAiUsed,
}: AiFinanceAssistantModalProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Halo ${userName}! Aku asisten analisis keuanganmu. Aku membaca saldo, transaksi, anggaran, dan target tabungan langsung dari Cloud Firestore di "${workspace.name}". Mau cek apa hari ini?`,
    },
  ]);
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  const snapshot = useMemo(() => {
    const now = new Date();
    const currentYM = toMonthKey(now.getFullYear(), now.getMonth());
    const todayYMD = getTodayYMD();

    const startThisWeek = new Date(now);
    startThisWeek.setDate(now.getDate() - 6);
    const startLastWeek = new Date(now);
    startLastWeek.setDate(now.getDate() - 13);
    const endLastWeek = new Date(now);
    endLastWeek.setDate(now.getDate() - 7);

    const toYmd = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const thisWeekStart = toYmd(startThisWeek);
    const lastWeekStart = toYmd(startLastWeek);
    const lastWeekEnd = toYmd(endLastWeek);

    let monthIncome = 0;
    let monthExpense = 0;
    const categoryExpenseThisMonth: Record<string, number> = {};
    let foodThisWeek = 0;
    let foodLastWeek = 0;

    workspace.transactions.forEach((t) => {
      const catName = categories.find((c) => c.id === t.categoryId)?.name || 'Lainnya';
      if (t.date.startsWith(currentYM)) {
        if (t.type === 'income') monthIncome += t.amount;
        if (t.type === 'expense') {
          monthExpense += t.amount;
          categoryExpenseThisMonth[catName] =
            (categoryExpenseThisMonth[catName] || 0) + t.amount;
        }
      }
      if (t.type === 'expense' && t.categoryId === 'cat_food') {
        if (t.date >= thisWeekStart && t.date <= todayYMD) foodThisWeek += t.amount;
        else if (t.date >= lastWeekStart && t.date <= lastWeekEnd) foodLastWeek += t.amount;
      }
    });

    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const remainingDaysInMonth = Math.max(1, daysInMonth - now.getDate() + 1);

    const topCategories = Object.entries(categoryExpenseThisMonth).sort((a, b) => b[1] - a[1]);

    return {
      monthIncome,
      monthExpense,
      remainingDaysInMonth,
      topCategories,
      foodThisWeek,
      foodLastWeek,
      categoryExpenseThisMonth,
    };
  }, [categories, workspace.transactions]);

  if (!open) return null;

  const buildAnswer = (q: string): string => {
    const lower = q.toLowerCase();

    if (workspace.transactions.length === 0 && workspace.wallets.length === 0) {
      return `Saat ini akunmu masih bersih di ${formatRupiah(0)} (belum ada dompet atau transaksi).\n\nLangkah cepat:\n1. Tambahkan dompet pertamamu di tab Profil → Rekening.\n2. Catat pengeluaran atau pemasukan pertamamu lewat tombol + di kanan bawah.`;
    }

    if (lower.includes('boros') || lower.includes('terbesar') || lower.includes('kategori')) {
      if (snapshot.topCategories.length === 0) {
        return `Bulan ini belum ada catatan pengeluaran di "${workspace.name}". Total saldo dompetmu saat ini ${formatRupiah(totalWalletBalance)}.`;
      }
      const lines = snapshot.topCategories
        .slice(0, 4)
        .map(([name, amt], idx) => `${idx + 1}. ${name}: ${formatRupiah(amt)}`);
      return `Pengeluaran terbesar bulan ini (total ${formatRupiah(snapshot.monthExpense)}):\n${lines.join('\n')}\n\nKategori paling tinggi adalah "${snapshot.topCategories[0][0]}" sebesar ${formatRupiah(snapshot.topCategories[0][1])}.`;
    }

    if (lower.includes('jajan') || lower.includes('harian') || lower.includes('sisa uang')) {
      const safeDaily = Math.max(0, Math.floor(totalWalletBalance / snapshot.remainingDaysInMonth));
      return `Total saldo aktif di semua dompetmu adalah ${formatRupiah(totalWalletBalance)}.\nDengan sisa ${snapshot.remainingDaysInMonth} hari di bulan ini, batas aman pengeluaran harianmu sekitar ${formatRupiah(safeDaily)}/hari agar saldo bertahan sampai akhir bulan.`;
    }

    if (lower.includes('minggu') || lower.includes('makan') || lower.includes('bandingkan')) {
      const diff = snapshot.foodThisWeek - snapshot.foodLastWeek;
      const status =
        diff > 0
          ? `naik ${formatRupiah(diff)} dibanding minggu lalu`
          : diff < 0
            ? `lebih hemat ${formatRupiah(Math.abs(diff))} dibanding minggu lalu`
            : 'sama persis dengan minggu lalu';
      return `Perbandingan Makan & Minum:\n• 7 hari terakhir: ${formatRupiah(snapshot.foodThisWeek)}\n• 7 hari sebelumnya: ${formatRupiah(snapshot.foodLastWeek)}\n\nKesimpulan: Pengeluaran makanmu minggu ini ${status}.`;
    }

    if (lower.includes('anggaran') || lower.includes('target') || lower.includes('tabungan')) {
      const budgetLines =
        workspace.budgets.length === 0
          ? ['• Belum ada batas anggaran diatur di tab Rencana.']
          : workspace.budgets.map((b) => {
              const catName = categories.find((c) => c.id === b.categoryId)?.name || 'Kategori';
              const spent = snapshot.categoryExpenseThisMonth[catName] || 0;
              const pct = b.limitAmount > 0 ? Math.round((spent / b.limitAmount) * 100) : 0;
              return `• ${catName}: ${formatRupiah(spent)} / ${formatRupiah(b.limitAmount)} (${pct}%)`;
            });
      const goalLines =
        workspace.goals.length === 0
          ? ['• Belum ada target tabungan.']
          : workspace.goals.map((g) => {
              const pct = g.targetAmount > 0 ? Math.round((g.currentAmount / g.targetAmount) * 100) : 0;
              return `• ${g.title}: ${formatRupiah(g.currentAmount)} / ${formatRupiah(g.targetAmount)} (${pct}%)`;
            });
      return `Ringkasan Anggaran:\n${budgetLines.join('\n')}\n\nTarget Tabungan:\n${goalLines.join('\n')}`;
    }

    return `Ringkasan "${workspace.name}" saat ini:\n• Total Saldo Dompet: ${formatRupiah(totalWalletBalance)}\n• Kekayaan Bersih: ${formatRupiah(netWorth)}\n• Pemasukan Bulan Ini: ${formatRupiah(snapshot.monthIncome)}\n• Pengeluaran Bulan Ini: ${formatRupiah(snapshot.monthExpense)}\n• Jumlah Dompet: ${workspace.wallets.length} rekening\n\nCoba ketuk salah satu pertanyaan cepat di bawah untuk analisis lebih detail.`;
  };

  const sendQuestion = (questionText: string) => {
    const clean = questionText.trim();
    if (!clean) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: clean,
    };
    const replyText = buildAnswer(clean);
    const botMsg: ChatMessage = {
      id: `a_${Date.now() + 1}`,
      role: 'assistant',
      text: replyText,
    };
    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
    onMarkAiUsed();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg h-[86vh] sm:h-[640px] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-pink-950/50 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3.5 bg-gradient-to-r from-sky-500 via-blue-500 to-pink-500 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <KawaiiCatMascot
              variant="coach"
              alt="Maskot kucing kawaii Asisten Keuangan"
              className="w-10 h-10 rounded-full shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold truncate flex items-center gap-1.5">
                <span>Asisten Keuangan</span>
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              </h2>
              <p className="text-[11px] text-blue-100 truncate">
                Analisis real-time · Saldo aktif {formatRupiah(totalWalletBalance)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup asisten"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-white/90 hover:bg-white/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70 dark:bg-slate-950/60">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-2 ${
                msg.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.role === 'assistant' && (
                <span className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </span>
              )}
              <div
                className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white rounded-br-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-sky-100 dark:border-slate-800 rounded-bl-sm shadow-xs'
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}

          <div ref={endRef} />
        </div>

        {/* Suggested Quick Questions */}
        <div className="px-3.5 py-2 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {SUGGESTED_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendQuestion(q)}
              className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/70 text-blue-700 dark:text-blue-300 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="p-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tanya kondisi keuanganmu di sini..."
            className="flex-1 h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="Kirim pertanyaan"
            className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 disabled:opacity-50 text-white flex items-center justify-center transition-all"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
