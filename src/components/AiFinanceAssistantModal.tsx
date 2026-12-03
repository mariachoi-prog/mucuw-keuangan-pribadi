import { Bot, Loader2, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import catMascotImg from '../assets/images/cat_roadmap_mascot_1796112632626.jpg';
import { CategoryItem, WorkspaceData } from '../types/tracker';
import { formatRupiah, getTodayYMD, toMonthKey } from '../utils/format';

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
      text: `Halo ${userName}! Aku analis keuangan pribadimu. Aku sudah membaca saldo, transaksi, anggaran, dan target tabungan di "${workspace.name}". Mau tanya apa hari ini?`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  // Build compact real-time financial snapshot for Gemini
  const financialContext = useMemo(() => {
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
      const catName =
        categories.find((c) => c.id === t.categoryId)?.name || t.categoryId;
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

    return {
      workspaceName: workspace.name,
      todayDate: todayYMD,
      remainingDaysInMonth,
      totalWalletBalance,
      netWorth,
      wallets: workspace.wallets.map((w) => ({
        name: w.name,
        group: w.group,
        balance: w.balance,
      })),
      currentMonthSummary: {
        month: currentYM,
        income: monthIncome,
        expense: monthExpense,
        cashflow: monthIncome - monthExpense,
        expenseByCategory: categoryExpenseThisMonth,
      },
      weeklyComparison: {
        foodThisWeek,
        foodLastWeek,
      },
      budgets: workspace.budgets.map((b) => {
        const catName = categories.find((c) => c.id === b.categoryId)?.name || 'Kategori';
        const spent = categoryExpenseThisMonth[catName] || 0;
        return { category: catName, limit: b.limitAmount, spentThisMonth: spent };
      }),
      goals: workspace.goals.map((g) => ({
        title: g.title,
        current: g.currentAmount,
        target: g.targetAmount,
        targetDate: g.targetDate,
      })),
      recentTransactions: workspace.transactions.slice(0, 35).map((t) => ({
        date: t.date,
        type: t.type,
        title: t.title,
        amount: t.amount,
        category: categories.find((c) => c.id === t.categoryId)?.name || t.categoryId,
        wallet: workspace.wallets.find((w) => w.id === t.walletId)?.name || '-',
        items: t.items?.map((it) => `${it.name} Rp${it.price}`).slice(0, 8),
      })),
    };
  }, [categories, netWorth, totalWalletBalance, workspace]);

  if (!open) return null;

  const sendQuestion = async (questionText: string) => {
    const clean = questionText.trim();
    if (!clean || loading) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: nextHistory
            .filter((m) => m.id !== 'welcome')
            .slice(-6)
            .map((m) => ({ role: m.role, text: m.text })),
          financialContext,
        }),
      });
      const payload = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !payload.reply) {
        throw new Error(payload.error || 'Gagal mendapatkan jawaban dari AI.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: payload.reply as string,
        },
      ]);
      onMarkAiUsed();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi AI Assistant.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg h-[86vh] sm:h-[640px] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={catMascotImg}
              alt="Maskot Asisten Keuangan AI"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border-2 border-white/60 shrink-0 bg-white"
            />
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold truncate flex items-center gap-1.5">
                <span>Tanya AI Keuangan</span>
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              </h2>
              <p className="text-[11px] text-blue-100 truncate">
                Analis pribadi · Saldo aktif {formatRupiah(totalWalletBalance)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup AI Assistant"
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
                    ? 'bg-blue-600 text-white rounded-br-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-800 rounded-bl-sm shadow-xs'
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-blue-600 dark:text-blue-400 font-semibold pl-9">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>AI sedang menganalisis data keuanganmu...</span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Suggested Quick Questions */}
        <div className="px-3.5 py-2 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {SUGGESTED_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => void sendQuestion(q)}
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
            void sendQuestion(input);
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
            disabled={loading || !input.trim()}
            aria-label="Kirim pertanyaan"
            className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white flex items-center justify-center transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
