import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  LinearScale,
  Tooltip,
} from 'chart.js';
import {
  Banknote,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Edit3,
  HandCoins,
  History,
  Home,
  Landmark,
  Lock,
  Plus,
  Settings,
  Smartphone,
  Trash2,
  TrendingUp,
  Unlock,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { WALLET_PRESETS } from '../data/defaults';
import {
  CreditCardAccount,
  CreditCardActionKind,
  DebtRecord,
  InvestmentHolding,
  InvestmentKind,
  PhysicalAsset,
  PhysicalAssetKind,
  WalletAccount,
  WalletGroup,
  WealthChapter,
  WorkspaceData,
} from '../types/tracker';
import { formatRupiah, formatShortDate, getTodayYMD, isPrivacyModeActive } from '../utils/format';
import { CreditCardCarouselSection } from './CreditCardCarouselSection';
import { KawaiiCatMascot, PawPrintIcon } from './PawAccent';
import { TxModalInitial } from './TransactionModal';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

interface ProfileWealthViewProps {
  workspace: WorkspaceData;
  activeChapter: WealthChapter;
  onSelectChapter: (chapter: WealthChapter) => void;
  totalWalletBalance: number;
  totalInvestmentValue: number;
  totalPhysicalAssets: number;
  totalCreditCardDebt: number;
  totalActiveDebt: number;
  totalReceivables: number;
  netWorth: number;
  onOpenNewTx: (initial?: TxModalInitial) => void;
  onAddWallet: (input: Omit<WalletAccount, 'id' | 'updatedAt'>) => void;
  onUpdateWallet: (
    walletId: string,
    updates: Partial<Pick<WalletAccount, 'name' | 'institution' | 'group' | 'balance'>>,
  ) => void;
  onDeleteWallet: (walletId: string) => void;
  onToggleWalletLock: () => void;
  onAddInvestment: (input: Omit<InvestmentHolding, 'id'>) => void;
  onUpdateInvestmentValue: (id: string, value: number) => void;
  onDeleteInvestment: (id: string) => void;
  onAddPhysicalAsset: (input: Omit<PhysicalAsset, 'id'>) => void;
  onDeletePhysicalAsset: (id: string) => void;
  onAddCreditCard: (input: Omit<CreditCardAccount, 'id'>) => void;
  onPayCreditCard: (cardId: string, amount: number, walletId?: string) => void;
  onDeleteCreditCard: (id: string) => void;
  onAddDebtRecord: (input: Omit<DebtRecord, 'id'>) => void;
  onPayDebtInstallment: (
    debtId: string,
    amount: number,
    walletId?: string,
    date?: string,
    notes?: string,
  ) => void;
  onDeleteDebtRecord: (id: string) => void;
  onOpenRepayReceivable?: (debt: DebtRecord) => void;
  onToggleIncludeDebt: () => void;
  onToggleRoadmapStep: (stepId: string) => void;
  onSetPaydayDay: (day: number | null) => void;
  onOpenSettings?: () => void;
  onSelectWalletDetail: (wallet: WalletAccount) => void;
  onToggleDebtInNetWorth: (debtId: string) => void;
  onOpenNetBalance: () => void;
  onToggleCreditCardReminder: (cardId: string) => void;
  onToggleCreditCardInNetWorth: (cardId: string) => void;
  onRecordCreditCardAction: (
    cardId: string,
    action: CreditCardActionKind,
    amount: number,
    title: string,
    walletId?: string,
    months?: number,
  ) => void;
}

const CHAPTERS: {
  id: WealthChapter;
  label: string;
  icon: typeof Calendar;
  headerBg: string;
  activeTabBg: string;
}[] = [
  {
    id: 'bulan-ini',
    label: 'Bulan Ini',
    icon: Calendar,
    headerBg: 'bg-gradient-to-br from-sky-50 via-white to-pink-50 dark:from-slate-900 dark:via-slate-900 dark:to-pink-950/40 border-pink-200/80 dark:border-slate-800',
    activeTabBg: 'bg-gradient-to-r from-sky-500 to-pink-500 text-white',
  },
  {
    id: 'rekening',
    label: 'Rekening',
    icon: Landmark,
    headerBg: 'bg-gradient-to-br from-sky-100/90 via-white to-pink-100/90 dark:from-sky-950/70 dark:via-slate-900 dark:to-pink-950/40 border-pink-200/80 dark:border-sky-900/60',
    activeTabBg: 'bg-gradient-to-r from-sky-500 to-pink-500 text-white',
  },
  {
    id: 'investasi',
    label: 'Investasi',
    icon: TrendingUp,
    headerBg: 'bg-gradient-to-br from-amber-100 via-yellow-50 to-orange-50 dark:from-amber-950/60 dark:via-slate-900 dark:to-yellow-950/40 border-amber-200 dark:border-amber-900/60',
    activeTabBg: 'bg-amber-600 text-white',
  },
  {
    id: 'aset',
    label: 'Aset Fisik',
    icon: Home,
    headerBg: 'bg-gradient-to-br from-emerald-100 via-teal-50 to-mint-50 dark:from-emerald-950/60 dark:via-slate-900 dark:to-teal-950/40 border-emerald-200 dark:border-emerald-900/60',
    activeTabBg: 'bg-emerald-600 text-white',
  },
  {
    id: 'kartu-kredit',
    label: 'Kartu Kredit',
    icon: CreditCard,
    headerBg: 'bg-gradient-to-br from-purple-100 via-violet-50 to-indigo-50 dark:from-purple-950/60 dark:via-slate-900 dark:to-indigo-950/40 border-purple-200 dark:border-purple-900/60',
    activeTabBg: 'bg-purple-600 text-white',
  },
  {
    id: 'utang',
    label: 'Utang & Piutang',
    icon: HandCoins,
    headerBg: 'bg-gradient-to-br from-pink-100 via-rose-50 to-fuchsia-50 dark:from-pink-950/60 dark:via-slate-900 dark:to-rose-950/40 border-pink-200 dark:border-pink-900/60',
    activeTabBg: 'bg-pink-600 text-white',
  },
];

const WALLET_GROUP_META: { group: WalletGroup; title: string; icon: typeof Building2 }[] = [
  { group: 'bank', title: 'Bank', icon: Building2 },
  { group: 'digital_bank', title: 'Bank Digital', icon: Landmark },
  { group: 'ewallet', title: 'E-Wallet', icon: Smartphone },
  { group: 'emoney', title: 'E-Money', icon: CreditCard },
  { group: 'cash', title: 'Cash (Tunai)', icon: Banknote },
];

const STACK_CARD_GRADIENT: Record<WalletGroup, string> = {
  bank: 'from-sky-500 via-blue-500 to-indigo-500',
  digital_bank: 'from-cyan-400 via-sky-500 to-pink-500',
  ewallet: 'from-pink-400 via-rose-400 to-fuchsia-500',
  emoney: 'from-violet-400 via-purple-500 to-sky-500',
  cash: 'from-emerald-400 via-teal-500 to-sky-500',
};

export function ProfileWealthView({
  workspace,
  activeChapter,
  onSelectChapter,
  totalWalletBalance,
  totalInvestmentValue,
  totalPhysicalAssets,
  totalCreditCardDebt,
  totalActiveDebt,
  totalReceivables,
  netWorth,
  onOpenNewTx,
  onAddWallet,
  onUpdateWallet,
  onDeleteWallet,
  onToggleWalletLock,
  onAddInvestment,
  onUpdateInvestmentValue,
  onDeleteInvestment,
  onAddPhysicalAsset,
  onDeletePhysicalAsset,
  onAddCreditCard,
  onPayCreditCard,
  onDeleteCreditCard,
  onAddDebtRecord,
  onPayDebtInstallment,
  onDeleteDebtRecord,
  onOpenRepayReceivable,
  onToggleIncludeDebt,
  onToggleRoadmapStep,
  onSetPaydayDay,
  onOpenSettings,
  onSelectWalletDetail,
  onToggleDebtInNetWorth,
  onOpenNetBalance,
  onToggleCreditCardReminder,
  onToggleCreditCardInNetWorth,
  onRecordCreditCardAction,
}: ProfileWealthViewProps) {
  // Wallet modals, filter, sort & history
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<WalletAccount | null>(null);
  const [wName, setWName] = useState('');
  const [wInst, setWInst] = useState('');
  const [wGroup, setWGroup] = useState<WalletGroup>('bank');
  const [wBalance, setWBalance] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [walletFilter, setWalletFilter] = useState<'all' | WalletGroup>('all');
  const [walletSort, setWalletSort] = useState<'balance_desc' | 'balance_asc' | 'name_asc'>(
    'balance_desc',
  );

  // Investment modal
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [invKind, setInvKind] = useState<InvestmentKind>('reksadana');
  const [invName, setInvName] = useState('');
  const [invPlatform, setInvPlatform] = useState('');
  const [invBuy, setInvBuy] = useState('');
  const [invCurrent, setInvCurrent] = useState('');
  const [invUnits, setInvUnits] = useState('');

  // Physical Asset modal
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [assetKind, setAssetKind] = useState<PhysicalAssetKind>('kendaraan');
  const [assetName, setAssetName] = useState('');
  const [assetVal, setAssetVal] = useState('');
  const [assetNotes, setAssetNotes] = useState('');

  // Credit Card modals
  const [ccModalOpen, setCcModalOpen] = useState(false);
  const [ccName, setCcName] = useState('');
  const [ccBank, setCcBank] = useState('');
  const [ccLimit, setCcLimit] = useState('');
  const [ccUsage, setCcUsage] = useState('');
  const [ccDueDay, setCcDueDay] = useState('25');
  const [payingCard, setPayingCard] = useState<CreditCardAccount | null>(null);
  const [ccPayAmount, setCcPayAmount] = useState('');
  const [ccPayWallet, setCcPayWallet] = useState('');

  // Debt modals
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [debtKind, setDebtKind] = useState<'debt' | 'receivable'>('debt');
  const [debtTitle, setDebtTitle] = useState('');
  const [debtParty, setDebtParty] = useState('');
  const [debtTotal, setDebtTotal] = useState('');
  const [debtMonthly, setDebtMonthly] = useState('');
  const [debtDueDate, setDebtDueDate] = useState(getTodayYMD());
  const [payingDebt, setPayingDebt] = useState<DebtRecord | null>(null);
  const [debtPayAmt, setDebtPayAmt] = useState('');
  const [debtPayWallet, setDebtPayWallet] = useState('');

  // Payday inline editor
  const [paydayDraft, setPaydayDraft] = useState(String(workspace.paydayDay || 25));

  const currentChapterMeta = CHAPTERS.find((c) => c.id === activeChapter) || CHAPTERS[0];

  // Roadmap 5 steps computation
  const roadmapSteps = useMemo(() => {
    const hasWallets = workspace.wallets.length > 0;
    const hasIncomeOrPayday =
      workspace.transactions.some((t) => t.type === 'income') || workspace.paydayDay !== null;
    const hasBillsOrDebts =
      workspace.debts.length > 0 ||
      workspace.creditCards.length > 0 ||
      workspace.roadmapManualSteps.includes('step_3');
    const hasPlan =
      workspace.budgets.length > 0 ||
      workspace.goals.length > 0 ||
      workspace.roadmapManualSteps.includes('step_4');
    const hasHealthCheck = workspace.roadmapManualSteps.includes('step_5');

    return [
      {
        id: 'step_1',
        num: 1,
        title: 'Catat rekening & saldo awal',
        done: hasWallets || workspace.roadmapManualSteps.includes('step_1'),
      },
      {
        id: 'step_2',
        num: 2,
        title: 'Isi pemasukan / tanggal gajian',
        done: hasIncomeOrPayday || workspace.roadmapManualSteps.includes('step_2'),
      },
      {
        id: 'step_3',
        num: 3,
        title: 'Catat cicilan / jatuh tempo',
        done: hasBillsOrDebts,
      },
      {
        id: 'step_4',
        num: 4,
        title: 'Atur anggaran & target tabungan',
        done: hasPlan,
      },
      {
        id: 'step_5',
        num: 5,
        title: 'Tinjau posisi kekayaan bersih',
        done: hasHealthCheck,
      },
    ];
  }, [
    workspace.budgets.length,
    workspace.creditCards.length,
    workspace.debts.length,
    workspace.goals.length,
    workspace.paydayDay,
    workspace.roadmapManualSteps,
    workspace.transactions,
    workspace.wallets.length,
  ]);

  const roadmapDoneCount = roadmapSteps.filter((s) => s.done).length;
  const activeRoadmapIdx = Math.min(
    roadmapSteps.length - 1,
    roadmapSteps.findIndex((s) => !s.done) === -1
      ? roadmapSteps.length - 1
      : roadmapSteps.findIndex((s) => !s.done),
  );

  // Investment chart data
  const investmentChartData = useMemo(() => {
    const sums: Record<InvestmentKind, number> = {
      saham: 0,
      emas: 0,
      kripto: 0,
      reksadana: 0,
    };
    workspace.investments.forEach((i) => {
      sums[i.kind] = (sums[i.kind] || 0) + i.currentValue;
    });
    return {
      labels: ['Saham', 'Emas', 'Kripto', 'Reksa Dana'],
      datasets: [
        {
          data: [sums.saham, sums.emas, sums.kripto, sums.reksadana],
          backgroundColor: ['#D97706', '#F59E0B', '#FBBF24', '#FDE047'],
          borderRadius: 8,
        },
      ],
    };
  }, [workspace.investments]);

  // Debt payoff simulation
  const debtStats = useMemo(() => {
    const activeDebts = workspace.debts.filter((d) => d.kind === 'debt');
    const totalOriginal = activeDebts.reduce((s, d) => s + d.totalAmount, 0);
    const totalRemaining = activeDebts.reduce((s, d) => s + d.remainingAmount, 0);
    const totalMonthly = activeDebts.reduce((s, d) => s + d.monthlyInstallment, 0);
    const paidPct =
      totalOriginal > 0
        ? Math.min(100, Math.round(((totalOriginal - totalRemaining) / totalOriginal) * 100))
        : 0;
    const estMonths = totalMonthly > 0 ? Math.ceil(totalRemaining / totalMonthly) : 0;
    return { totalOriginal, totalRemaining, totalMonthly, paidPct, estMonths };
  }, [workspace.debts]);

  const openAddWalletModal = () => {
    setEditingWallet(null);
    setWName('');
    setWInst('');
    setWGroup('bank');
    setWBalance('');
    setWalletModalOpen(true);
  };

  const openEditWalletModal = (w: WalletAccount) => {
    setEditingWallet(w);
    setWName(w.name);
    setWInst(w.institution);
    setWGroup(w.group);
    setWBalance(String(w.balance));
    setWalletModalOpen(true);
  };

  const handleSaveWallet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wName.trim()) return;
    const bal = Number(wBalance) || 0;
    if (editingWallet) {
      onUpdateWallet(editingWallet.id, {
        name: wName.trim(),
        institution: wInst.trim() || wName.trim(),
        group: wGroup,
        balance: bal,
      });
    } else {
      onAddWallet({
        name: wName.trim(),
        institution: wInst.trim() || wName.trim(),
        group: wGroup,
        balance: bal,
      });
    }
    setWalletModalOpen(false);
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Multi-Bab Geser Horizontal */}
      <section className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Geser untuk pindah bab
          </p>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold font-num text-slate-700 dark:text-slate-200">
              Net Worth: {formatRupiah(netWorth)}
            </span>
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="min-h-[32px] px-2.5 rounded-xl bg-sky-50 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 text-[11px] font-bold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1 hover:bg-sky-100"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Pengaturan & Backup</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {CHAPTERS.map((chap) => {
            const Icon = chap.icon;
            const active = activeChapter === chap.id;
            return (
              <button
                key={chap.id}
                type="button"
                onClick={() => onSelectChapter(chap.id)}
                className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-2 shrink-0 border transition-all ${
                  active
                    ? `${chap.activeTabBg} border-transparent shadow-sm`
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{chap.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* BAB 1: BULAN INI (Roadmap / Jalur 30 Hari) */}
      {activeChapter === 'bulan-ini' && (
        <section className={`rounded-2xl border p-5 shadow-xs space-y-5 ${currentChapterMeta.headerBg}`}>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Jalur 30 Hari Bulan Ini
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {roadmapDoneCount} dari 5 langkah dicatat bulan ini
              </p>
            </div>
            {/* Ilustrasi Kalender */}
            <div className="w-14 h-14 rounded-2xl bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none">
                <rect x="6" y="10" width="36" height="32" rx="6" className="fill-blue-50 dark:fill-slate-700 stroke-blue-600" strokeWidth="2.5" />
                <path d="M6 19H42" className="stroke-blue-600" strokeWidth="2.5" />
                <path d="M16 6V13M32 6V13" className="stroke-blue-600" strokeWidth="2.5" strokeLinecap="round" />
                <text x="24" y="34" textAnchor="middle" className="fill-blue-700 dark:fill-blue-300 text-[12px] font-bold">
                  30
                </text>
              </svg>
            </div>
          </div>

          <div className="h-2.5 rounded-full bg-white/80 dark:bg-slate-800 overflow-hidden border border-blue-100 dark:border-slate-700">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${(roadmapDoneCount / 5) * 100}%` }}
            />
          </div>

          {/* Winding Path with Cat Mascot */}
          <div className="relative rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-4">
            <div className="space-y-3">
              {roadmapSteps.map((step, idx) => {
                const isCurrent = idx === activeRoadmapIdx;
                const indentClass =
                  idx % 2 === 1 ? 'sm:ml-10' : 'sm:mr-10';
                return (
                  <div
                    key={step.id}
                    className={`relative p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${indentClass} ${
                      isCurrent
                        ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800'
                        : step.done
                          ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
                          : 'bg-slate-50/70 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {isCurrent ? (
                        <KawaiiCatMascot
                          variant="coach"
                          alt="Maskot kucing penanda langkah"
                          className="w-11 h-11 rounded-full shrink-0"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => onToggleRoadmapStep(step.id)}
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                            step.done
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {step.done ? <CheckCircle2 className="w-4 h-4" /> : step.num}
                        </button>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Langkah {step.num}
                          {isCurrent ? ' · Posisi Saat Ini' : ''}
                        </p>
                        <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {step.title}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (step.id === 'step_1') onSelectChapter('rekening');
                        else if (step.id === 'step_2') onOpenNewTx({ type: 'income', title: 'Gaji Bulanan' });
                        else if (step.id === 'step_3') onSelectChapter('utang');
                        else onToggleRoadmapStep(step.id);
                      }}
                      className="w-full sm:w-auto px-3 py-2 sm:py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0 hover:bg-slate-50 whitespace-nowrap"
                    >
                      {step.done ? 'Beres' : 'Lakukan'}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Tanggal Gajian Cepat */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>Tanggal Gajian:</span>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={paydayDraft}
                  onChange={(e) => setPaydayDraft(e.target.value)}
                  className="w-16 h-8 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-num"
                />
                <button
                  type="button"
                  onClick={() => onSetPaydayDay(Math.min(31, Math.max(1, Number(paydayDraft) || 25)))}
                  className="px-2.5 h-8 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold"
                >
                  Simpan
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenNewTx({ type: 'expense' })}
                className="min-h-[42px] px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Catat</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* BAB 2: REKENING & DOMPET (Header Biru Muda) */}
      {activeChapter === 'rekening' && (
        <section className="space-y-4">
          <div className={`rounded-2xl border p-5 shadow-xs space-y-4 ${currentChapterMeta.headerBg}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-sky-800 dark:text-sky-300">
                  Total Saldo Rekening
                </p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold font-num text-slate-900 dark:text-white">
                  {formatRupiah(totalWalletBalance)}
                </h1>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  {workspace.wallets.length} rekening aktif
                </p>
              </div>

              <button
                type="button"
                onClick={openAddWalletModal}
                className="min-h-[42px] px-4 py-2 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md shadow-pink-500/20"
              >
                <PawPrintIcon className="w-3.5 h-3.5 text-white" />
                <span>Tambah rekening</span>
              </button>
            </div>

            {/* Kartu Status Kunci Pengeditan & Riwayat Perubahan */}
            <div className="rounded-xl bg-white/85 dark:bg-slate-900/85 border border-sky-200/70 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onToggleWalletLock}
                className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                {workspace.walletEditLocked ? (
                  <>
                    <Lock className="w-4 h-4 text-amber-600" />
                    <span>Pengeditan saldo terkunci (Ketuk untuk buka)</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-4 h-4 text-emerald-600" />
                    <span>Pengeditan saldo terbuka (Ketuk untuk kunci)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setHistoryOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
              >
                <History className="w-3.5 h-3.5" />
                <span>Riwayat ({workspace.walletHistory.length})</span>
              </button>
            </div>

            {historyOpen && (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2 max-h-52 overflow-y-auto">
                <p className="text-xs font-bold text-slate-800 dark:text-white">
                  Riwayat Perubahan Saldo
                </p>
                {workspace.walletHistory.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada riwayat perubahan saldo.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {workspace.walletHistory.slice(0, 12).map((h) => (
                      <div key={h.id} className="py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2 text-xs">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-800 dark:text-slate-200 break-words">
                            {h.walletName} · {h.note}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {new Date(h.timestamp).toLocaleString('id-ID')}
                          </p>
                        </div>
                        <span className="font-semibold font-num text-slate-700 dark:text-slate-200 shrink-0 whitespace-nowrap">
                          {formatRupiah(h.previousBalance)} → {formatRupiah(h.newBalance)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {workspace.wallets.length === 0 ? (
            <div className="rounded-3xl glossy-card p-8 text-center space-y-3">
              <div className="flex justify-center">
                <KawaiiCatMascot
                  variant="coin"
                  alt="Maskot kucing gemas memegang koin"
                  className="w-24 h-24 rounded-3xl"
                />
              </div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Belum ada rekening atau dompet
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Tambahkan rekening Bank (Mandiri, blu by BCA), Bank Digital (SeaBank), E-Wallet, atau uang tunai tanpa batas.
              </p>
              <button
                type="button"
                onClick={openAddWalletModal}
                className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-xs font-bold inline-flex items-center gap-2 shadow-md shadow-pink-500/20"
              >
                <PawPrintIcon className="w-4 h-4 text-white" />
                <span>+ Tambah Rekening Pertama</span>
              </button>
            </div>
          ) : (
            (() => {
              const filtered = workspace.wallets
                .filter((w) => (walletFilter === 'all' ? true : w.group === walletFilter))
                .sort((a, b) => {
                  if (walletSort === 'balance_desc') return b.balance - a.balance;
                  if (walletSort === 'balance_asc') return a.balance - b.balance;
                  return a.name.localeCompare(b.name);
                });

              const bankFilters: { id: 'all' | WalletGroup; label: string }[] = [
                { id: 'all', label: `Semua (${workspace.wallets.length})` },
                { id: 'bank', label: 'Bank' },
                { id: 'digital_bank', label: 'Bank Digital' },
                { id: 'ewallet', label: 'E-Wallet' },
                { id: 'emoney', label: 'E-Money' },
                { id: 'cash', label: 'Tunai' },
              ];

              return (
                <div className="space-y-4">
                  {/* Filter & Sort Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {bankFilters.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setWalletFilter(f.id)}
                          className={`min-h-[36px] px-3 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                            walletFilter === f.id
                              ? 'bg-gradient-to-r from-sky-500 to-pink-500 text-white shadow-xs'
                              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-pink-300'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={walletSort}
                        onChange={(e) =>
                          setWalletSort(
                            e.target.value as 'balance_desc' | 'balance_asc' | 'name_asc',
                          )
                        }
                        aria-label="Urutkan dompet"
                        className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200"
                      >
                        <option value="balance_desc">Saldo Tertinggi</option>
                        <option value="balance_asc">Saldo Terendah</option>
                        <option value="name_asc">Nama A–Z</option>
                      </select>
                      <button
                        type="button"
                        onClick={onOpenNetBalance}
                        className="min-h-[36px] px-3 rounded-xl bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300 text-[11px] font-bold cursor-pointer"
                      >
                        Timbangan
                      </button>
                    </div>
                  </div>

                  {/* Tumpukan Kartu Dompet (Stacked Cards Deck) */}
                  {filtered.length === 0 ? (
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
                      Belum ada dompet pada kategori ini.
                    </div>
                  ) : (
                    <div className="max-w-2xl mx-auto pt-1 pb-2">
                      {filtered.map((w, idx) => {
                        const groupLabel =
                          WALLET_GROUP_META.find((m) => m.group === w.group)?.title || 'Dompet';
                        const gradient = STACK_CARD_GRADIENT[w.group] || STACK_CARD_GRADIENT.bank;
                        const share =
                          totalWalletBalance > 0
                            ? Math.round((Math.max(0, w.balance) / totalWalletBalance) * 100)
                            : 0;
                        return (
                          <div
                            key={w.id}
                            className={`relative rounded-3xl p-4 sm:p-5 bg-gradient-to-br ${gradient} text-white shadow-lg border border-white/25 transition-transform duration-200 hover:-translate-y-1.5 hover:z-20 ${
                              idx > 0 ? '-mt-5 sm:-mt-6' : ''
                            }`}
                            style={{ zIndex: idx + 1 }}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => onSelectWalletDetail(w)}
                                className="flex-1 text-left cursor-pointer min-w-0"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="px-2 py-0.5 rounded-lg bg-white/20 text-[10px] font-bold">
                                    {groupLabel}
                                  </span>
                                  <span className="text-[10px] font-num text-white/85">
                                    {share}% dari dompet
                                  </span>
                                </div>
                                <h3 className="font-display text-lg font-extrabold mt-1.5 truncate">
                                  {w.name}
                                </h3>
                                <p className="text-[11px] text-white/80 truncate">
                                  {w.institution} · Ketuk untuk flip &amp; grafik mutasi
                                </p>
                              </button>

                              <div className="flex items-center gap-1 shrink-0">
                                {!workspace.walletEditLocked && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openEditWalletModal(w)}
                                      aria-label={`Edit ${w.name}`}
                                      className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteWallet(w.id)}
                                      aria-label={`Hapus ${w.name}`}
                                      className="w-8 h-8 rounded-xl bg-white/20 hover:bg-rose-500/80 flex items-center justify-center cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="mt-4 flex items-end justify-between gap-2 pb-2">
                              <button
                                type="button"
                                onClick={() => onSelectWalletDetail(w)}
                                className="text-left cursor-pointer"
                              >
                                <p className="text-[10px] text-white/80 font-semibold">Saldo</p>
                                <p className="font-num text-xl sm:text-2xl font-extrabold tracking-tight">
                                  {formatRupiah(w.balance)}
                                </p>
                              </button>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onOpenNewTx({ type: 'expense', walletId: w.id })}
                                  className="min-h-[34px] px-3 rounded-xl bg-white text-slate-900 text-[11px] font-extrabold hover:bg-sky-50 cursor-pointer"
                                >
                                  + Catat
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onSelectWalletDetail(w)}
                                  className="min-h-[34px] px-3 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Detail
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </section>
      )}

      {/* BAB 3: INVESTASI (Header Kuning Pastel) */}
      {activeChapter === 'investasi' && (
        <section className="space-y-4">
          <div className={`rounded-2xl border p-5 shadow-xs space-y-4 ${currentChapterMeta.headerBg}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                  Total Portofolio Investasi
                </p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold font-num text-slate-900 dark:text-white">
                  {formatRupiah(totalInvestmentValue)}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setInvModalOpen(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah investasi</span>
              </button>
            </div>

            {workspace.investments.length > 0 && (
              <div className="p-3.5 rounded-xl bg-white/85 dark:bg-slate-900/85 border border-amber-200/70 dark:border-slate-800 h-44">
                <Bar
                  data={investmentChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { display: false },
                      tooltip: {
                        callbacks: {
                          label: (ctx) =>
                            isPrivacyModeActive()
                              ? 'Rp ••••••'
                              : formatRupiah(Number(ctx.parsed.y) || 0),
                        },
                      },
                    },
                    scales: {
                      y: { beginAtZero: true, ticks: { display: false }, grid: { display: false } },
                      x: { grid: { display: false } },
                    },
                  }}
                />
              </div>
            )}
          </div>

          {workspace.investments.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 text-center space-y-2">
              <TrendingUp className="w-9 h-9 text-amber-500 mx-auto" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Belum ada aset investasi
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Catat kepemilikan Saham, Emas, Kripto, atau Reksa Dana untuk memantau nilainya.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {workspace.investments.map((inv) => {
                const diff = inv.currentValue - inv.buyValue;
                const pct = inv.buyValue > 0 ? Math.round((diff / inv.buyValue) * 100) : 0;
                return (
                  <div
                    key={inv.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 uppercase">
                          {inv.kind} · {inv.platform}
                        </p>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {inv.name} {inv.unitsLabel ? `(${inv.unitsLabel})` : ''}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteInvestment(inv.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="text-base font-extrabold font-num text-slate-900 dark:text-white">
                          {formatRupiah(inv.currentValue)}
                        </p>
                        <p
                          className={`text-xs font-semibold font-num ${
                            diff >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatRupiah(diff, true)} ({pct >= 0 ? '+' : ''}
                          {pct}%)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = inv.currentValue + 100000;
                          onUpdateInvestmentValue(inv.id, next);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 text-xs font-semibold"
                      >
                        +Rp 100 rb
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* BAB 4: ASET FISIK (Header Hijau Mint) */}
      {activeChapter === 'aset' && (
        <section className="space-y-4">
          <div className={`rounded-2xl border p-5 shadow-xs ${currentChapterMeta.headerBg}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  Total Estimasi Aset Fisik
                </p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold font-num text-slate-900 dark:text-white">
                  {formatRupiah(totalPhysicalAssets)}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setAssetModalOpen(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah aset</span>
              </button>
            </div>
          </div>

          {workspace.physicalAssets.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 text-center space-y-2">
              <Home className="w-9 h-9 text-emerald-500 mx-auto" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Belum ada aset fisik tercatat
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Catat nilai kendaraan, properti, perangkat kerja, atau barang koleksi untuk perhitungan Net Worth lengkap.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {workspace.physicalAssets.map((a) => (
                <div
                  key={a.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 capitalize">
                      {a.kind}
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {a.name}
                    </p>
                    {a.notes && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
                        {a.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                    <span className="text-sm font-bold font-num text-slate-900 dark:text-white whitespace-nowrap">
                      {formatRupiah(a.estimatedValue)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeletePhysicalAsset(a.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* BAB 5: KARTU KREDIT (Header Ungu Pastel) */}
      {activeChapter === 'kartu-kredit' && (
        <section className="space-y-4">
          <div className={`rounded-2xl border p-5 shadow-xs ${currentChapterMeta.headerBg}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-purple-800 dark:text-purple-300">
                  Total Pemakaian Kartu Kredit
                </p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold font-num text-slate-900 dark:text-white">
                  {formatRupiah(totalCreditCardDebt)}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setCcModalOpen(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah kartu</span>
              </button>
            </div>
          </div>

          <CreditCardCarouselSection
            creditCards={workspace.creditCards}
            wallets={workspace.wallets}
            onAddCard={() => setCcModalOpen(true)}
            onDeleteCard={onDeleteCreditCard}
            onToggleReminder={onToggleCreditCardReminder}
            onToggleInNetWorth={onToggleCreditCardInNetWorth}
            onRecordAction={onRecordCreditCardAction}
          />
        </section>
      )}

      {/* BAB 6: UTANG & PIUTANG (Header Pink Pastel) */}
      {activeChapter === 'utang' && (
        <section className="space-y-4">
          <div className={`rounded-2xl border p-5 shadow-xs space-y-4 ${currentChapterMeta.headerBg}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-pink-800 dark:text-pink-300">
                  Sisa Utang Aktif · Piutang {formatRupiah(totalReceivables)}
                </p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold font-num text-slate-900 dark:text-white">
                  {formatRupiah(totalActiveDebt)}
                </h1>
              </div>

              <button
                type="button"
                onClick={() => setDebtModalOpen(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Catat utang</span>
              </button>
            </div>

            {/* Simulasi Jalur Menuju Lunas */}
            {debtStats.totalOriginal > 0 && (
              <div className="rounded-xl bg-white/85 dark:bg-slate-900/85 border border-pink-200/70 dark:border-slate-800 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">
                    Jalur Menuju Lunas ({debtStats.paidPct}% terbayar)
                  </span>
                  <span className="text-slate-600 dark:text-slate-300 font-num">
                    {debtStats.totalRemaining === 0
                      ? 'Lunas!'
                      : debtStats.estMonths > 0
                        ? `Estimasi ${debtStats.estMonths} bulan lagi`
                        : 'Atur cicilan bulanan'}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-pink-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-pink-600 transition-all"
                    style={{ width: `${debtStats.paidPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Toggle Hitung Utang di Net Worth */}
            <div className="rounded-xl bg-white/85 dark:bg-slate-900/85 border border-pink-200/70 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Hitung utang di net worth
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={workspace.includeDebtInNetWorth}
                onClick={onToggleIncludeDebt}
                className={`w-12 h-7 rounded-full p-1 transition-colors ${
                  workspace.includeDebtInNetWorth ? 'bg-pink-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                    workspace.includeDebtInNetWorth ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {workspace.debts.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 text-center space-y-2">
              <HandCoins className="w-9 h-9 text-pink-500 mx-auto" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Belum ada catatan utang atau piutang
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Catat cicilan, pinjaman, atau dana yang dipinjam teman agar pelunasannya terpantau rapi.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {workspace.debts.map((d) => {
                const paidPct =
                  d.totalAmount > 0
                    ? Math.min(
                        100,
                        Math.round(((d.totalAmount - d.remainingAmount) / d.totalAmount) * 100),
                      )
                    : 0;
                return (
                  <div
                    key={d.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p
                          className={`text-xs font-bold ${
                            d.kind === 'debt'
                              ? 'text-pink-700 dark:text-pink-300'
                              : 'text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {d.kind === 'debt' ? 'Utang' : 'Piutang'} · {d.counterparty}
                        </p>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {d.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {d.dueDate
                            ? `Jatuh tempo ${formatShortDate(d.dueDate)}`
                            : 'Tanpa jatuh tempo'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteDebtRecord(d.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs font-num">
                        <span className="font-bold text-slate-900 dark:text-white">
                          Sisa: {formatRupiah(d.remainingAmount)}
                        </span>
                        <span className="text-slate-500">{paidPct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            d.kind === 'debt' ? 'bg-pink-600' : 'bg-emerald-600'
                          }`}
                          style={{ width: `${paidPct}%` }}
                        />
                      </div>
                    </div>

                    {d.remainingAmount > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (d.kind === 'receivable' && onOpenRepayReceivable) {
                              onOpenRepayReceivable(d);
                              return;
                            }
                            setPayingDebt(d);
                            setDebtPayAmt(
                              String(d.monthlyInstallment > 0 ? d.monthlyInstallment : d.remainingAmount),
                            );
                            setDebtPayWallet(workspace.wallets[0]?.id || '');
                          }}
                          className={`flex-1 min-h-[38px] px-2.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                            d.kind === 'receivable'
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                              : 'bg-pink-50 dark:bg-pink-950/50 text-pink-800 dark:text-pink-200 hover:bg-pink-100'
                          }`}
                        >
                          {d.kind === 'debt' ? 'Catat Bayar Cicilan' : 'Tandai Lunas / Terima Bayaran'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleDebtInNetWorth(d.id)}
                          className={`min-h-[38px] px-3 rounded-xl text-[11px] font-bold transition cursor-pointer shrink-0 ${
                            d.includedInNetWorth !== false
                              ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300'
                              : 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {d.includedInNetWorth !== false ? 'Ditimbang' : '+ Timbang'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* MODAL: TAMBAH / EDIT REKENING */}
      {walletModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {editingWallet ? 'Edit Rekening' : 'Tambah Rekening Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                className="p-2 rounded-xl text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!editingWallet && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Pilih cepat:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {WALLET_PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => {
                        setWName(p.name);
                        setWInst(p.institution);
                        setWGroup(p.group);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleSaveWallet} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nama Rekening / Dompet
                </label>
                <input
                  type="text"
                  required
                  value={wName}
                  onChange={(e) => setWName(e.target.value)}
                  placeholder="cth: Mandiri Utama, SeaBank"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Kategori
                  </label>
                  <select
                    value={wGroup}
                    onChange={(e) => setWGroup(e.target.value as WalletGroup)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    <option value="bank">Bank</option>
                    <option value="digital_bank">Bank Digital</option>
                    <option value="ewallet">E-Wallet</option>
                    <option value="emoney">E-Money</option>
                    <option value="cash">Cash (Tunai)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Saldo Saat Ini (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    value={wBalance}
                    onChange={(e) => setWBalance(e.target.value)}
                    placeholder="0"
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-sky-500 to-pink-500 hover:from-sky-600 hover:to-pink-600 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-md shadow-pink-500/20"
              >
                <PawPrintIcon className="w-4 h-4 text-white" />
                <span>{editingWallet ? 'Simpan Perubahan' : 'Simpan Rekening'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TAMBAH INVESTASI */}
      {invModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Tambah Aset Investasi
              </h3>
              <button type="button" onClick={() => setInvModalOpen(false)} className="p-2 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!invName.trim()) return;
                onAddInvestment({
                  kind: invKind,
                  name: invName.trim(),
                  platform: invPlatform.trim() || 'Portofolio',
                  buyValue: Number(invBuy) || 0,
                  currentValue: Number(invCurrent) || Number(invBuy) || 0,
                  unitsLabel: invUnits.trim(),
                });
                setInvName('');
                setInvPlatform('');
                setInvBuy('');
                setInvCurrent('');
                setInvUnits('');
                setInvModalOpen(false);
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={invKind}
                  onChange={(e) => setInvKind(e.target.value as InvestmentKind)}
                  className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  <option value="reksadana">Reksa Dana</option>
                  <option value="saham">Saham</option>
                  <option value="emas">Emas</option>
                  <option value="kripto">Kripto</option>
                </select>
                <input
                  type="text"
                  value={invPlatform}
                  onChange={(e) => setInvPlatform(e.target.value)}
                  placeholder="Platform (Bibit, Stockbit)"
                  className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
              <input
                type="text"
                required
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="Nama aset (cth: BBCA, Emas Antam, RDPU)"
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  required
                  value={invBuy}
                  onChange={(e) => setInvBuy(e.target.value)}
                  placeholder="Modal beli (Rp)"
                  className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                />
                <input
                  type="number"
                  required
                  value={invCurrent}
                  onChange={(e) => setInvCurrent(e.target.value)}
                  placeholder="Nilai saat ini (Rp)"
                  className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                />
              </div>
              <input
                type="text"
                value={invUnits}
                onChange={(e) => setInvUnits(e.target.value)}
                placeholder="Jumlah unit (cth: 5 gram, 2 lot)"
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold"
              >
                Simpan Investasi
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TAMBAH ASET FISIK */}
      {assetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Tambah Aset Fisik
              </h3>
              <button type="button" onClick={() => setAssetModalOpen(false)} className="p-2 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!assetName.trim()) return;
                onAddPhysicalAsset({
                  kind: assetKind,
                  name: assetName.trim(),
                  estimatedValue: Number(assetVal) || 0,
                  notes: assetNotes.trim() || undefined,
                });
                setAssetName('');
                setAssetVal('');
                setAssetNotes('');
                setAssetModalOpen(false);
              }}
              className="space-y-3"
            >
              <select
                value={assetKind}
                onChange={(e) => setAssetKind(e.target.value as PhysicalAssetKind)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="kendaraan">Kendaraan</option>
                <option value="properti">Properti</option>
                <option value="elektronik">Elektronik / Perangkat</option>
                <option value="koleksi">Barang Koleksi</option>
              </select>
              <input
                type="text"
                required
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="Nama aset (cth: Motor, Laptop)"
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
              <input
                type="number"
                required
                value={assetVal}
                onChange={(e) => setAssetVal(e.target.value)}
                placeholder="Estimasi nilai jual (Rp)"
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
              />
              <input
                type="text"
                value={assetNotes}
                onChange={(e) => setAssetNotes(e.target.value)}
                placeholder="Catatan (opsional)"
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
              >
                Simpan Aset Fisik
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TAMBAH KARTU KREDIT */}
      {ccModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Tambah Kartu Kredit
              </h3>
              <button type="button" onClick={() => setCcModalOpen(false)} className="p-2 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!ccName.trim()) return;
                onAddCreditCard({
                  name: ccName.trim(),
                  bank: ccBank.trim() || 'Bank',
                  creditLimit: Number(ccLimit) || 0,
                  currentUsage: Number(ccUsage) || 0,
                  dueDay: Math.min(31, Math.max(1, Number(ccDueDay) || 25)),
                });
                setCcName('');
                setCcBank('');
                setCcLimit('');
                setCcUsage('');
                setCcModalOpen(false);
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={ccName}
                  onChange={(e) => setCcName(e.target.value)}
                  placeholder="Nama Kartu (Visa Gold)"
                  className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <input
                  type="text"
                  value={ccBank}
                  onChange={(e) => setCcBank(e.target.value)}
                  placeholder="Bank Penerbit"
                  className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  required
                  value={ccLimit}
                  onChange={(e) => setCcLimit(e.target.value)}
                  placeholder="Limit Kredit (Rp)"
                  className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                />
                <input
                  type="number"
                  value={ccUsage}
                  onChange={(e) => setCcUsage(e.target.value)}
                  placeholder="Tagihan berjalan"
                  className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tanggal Jatuh Tempo (1–31)
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={ccDueDay}
                  onChange={(e) => setCcDueDay(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold"
              >
                Simpan Kartu Kredit
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: BAYAR TAGIHAN KARTU */}
      {payingCard && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Bayar {payingCard.name}</h3>
              <button type="button" onClick={() => setPayingCard(null)} className="p-2 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onPayCreditCard(payingCard.id, Number(ccPayAmount) || 0, ccPayWallet || undefined);
                setPayingCard(null);
              }}
              className="space-y-3"
            >
              <input
                type="number"
                required
                value={ccPayAmount}
                onChange={(e) => setCcPayAmount(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
              />
              <select
                value={ccPayWallet}
                onChange={(e) => setCcPayWallet(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="">Kurangi tagihan saja (tanpa potong rekening)</option>
                {workspace.wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    Bayar dari {w.name} ({formatRupiah(w.balance)})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-purple-600 text-white text-sm font-bold"
              >
                Konfirmasi Pembayaran
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CATAT UTANG / PIUTANG */}
      {debtModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Catat Utang / Piutang
              </h3>
              <button type="button" onClick={() => setDebtModalOpen(false)} className="p-2 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!debtTitle.trim()) return;
                const total = Number(debtTotal) || 0;
                onAddDebtRecord({
                  kind: debtKind,
                  title: debtTitle.trim(),
                  counterparty: debtParty.trim() || '-',
                  totalAmount: total,
                  remainingAmount: total,
                  monthlyInstallment: Number(debtMonthly) || 0,
                  dueDate: debtDueDate,
                });
                setDebtTitle('');
                setDebtParty('');
                setDebtTotal('');
                setDebtMonthly('');
                setDebtModalOpen(false);
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setDebtKind('debt')}
                  className={`h-9 rounded-lg text-xs font-bold ${
                    debtKind === 'debt' ? 'bg-white dark:bg-slate-900 text-pink-600 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Utang (Kewajiban)
                </button>
                <button
                  type="button"
                  onClick={() => setDebtKind('receivable')}
                  className={`h-9 rounded-lg text-xs font-bold ${
                    debtKind === 'receivable'
                      ? 'bg-white dark:bg-slate-900 text-emerald-600 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Piutang (Tagihan)
                </button>
              </div>
              <input
                type="text"
                required
                value={debtTitle}
                onChange={(e) => setDebtTitle(e.target.value)}
                placeholder="Judul (cth: Cicilan Motor, Pinjaman Teman)"
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
              <input
                type="text"
                value={debtParty}
                onChange={(e) => setDebtParty(e.target.value)}
                placeholder="Nama pemberi/penerima (cth: Leasing, Budi)"
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  required
                  value={debtTotal}
                  onChange={(e) => setDebtTotal(e.target.value)}
                  placeholder="Total nominal (Rp)"
                  className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                />
                <input
                  type="number"
                  value={debtMonthly}
                  onChange={(e) => setDebtMonthly(e.target.value)}
                  placeholder="Cicilan / bulan"
                  className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
                />
              </div>
              <input
                type="date"
                value={debtDueDate}
                onChange={(e) => setDebtDueDate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-sm font-bold"
              >
                Simpan Catatan
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: BAYAR CICILAN UTANG / TERIMA PIUTANG */}
      {payingDebt && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                {payingDebt.kind === 'debt' ? 'Bayar Cicilan' : 'Pelunasan'}: {payingDebt.title}
              </h3>
              <button type="button" onClick={() => setPayingDebt(null)} className="p-2 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onPayDebtInstallment(
                  payingDebt.id,
                  Number(debtPayAmt) || 0,
                  debtPayWallet || undefined,
                );
                setPayingDebt(null);
              }}
              className="space-y-3"
            >
              <input
                type="number"
                required
                value={debtPayAmt}
                onChange={(e) => setDebtPayAmt(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-num"
              />
              <select
                value={debtPayWallet}
                onChange={(e) => setDebtPayWallet(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="">Perbarui sisa saja (tanpa ubah saldo rekening)</option>
                {workspace.wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {payingDebt.kind === 'debt' ? 'Bayar dari' : 'Masuk ke'} {w.name} ({formatRupiah(w.balance)})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-pink-600 text-white text-sm font-bold"
              >
                Simpan Pembayaran
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
