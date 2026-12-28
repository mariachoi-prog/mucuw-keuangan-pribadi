import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AiFinanceAssistantModal } from './components/AiFinanceAssistantModal';
import { AiQuickInputModal } from './components/AiQuickInputModal';
import {
  AiReceiptScannerModal,
  AutoScanToastPayload,
} from './components/AiReceiptScannerModal';
import { BottomNav } from './components/BottomNav';
import { CommunityView } from './components/CommunityView';
import { DashboardView } from './components/DashboardView';
import { FirebaseConfigModal } from './components/FirebaseConfigModal';
import { GmailAuthScreen } from './components/GmailAuthScreen';
import { HeaderModals } from './components/HeaderModals';
import { HealthView } from './components/HealthView';
import { LainnyaView } from './components/LainnyaView';
import { NetBalanceModal } from './components/NetBalanceModal';
import { PlanView } from './components/PlanView';
import { ProfileWealthView } from './components/ProfileWealthView';
import {
  QuickTemplatesModal,
  SplitBillInitialData,
  SplitBillModal,
} from './components/QuickToolsModals';
import { ReceivableRepayModal } from './components/ReceivableRepayModal';
import { TopBar } from './components/TopBar';
import { TransactionModal, TxModalInitial } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import { WalletDetailFlipModal } from './components/WalletDetailFlipModal';
import { useTrackerStore } from './hooks/useTrackerStore';
import {
  DebtRecord,
  MainTab,
  TransactionItem,
  WalletAccount,
  WealthChapter,
} from './types/tracker';
import { PrivacyStyle, setPrivacyFormatState } from './utils/format';

export default function App() {
  const store = useTrackerStore();
  const [activeTab, setActiveTab] = useState<MainTab>('beranda');
  const [wealthChapter, setWealthChapter] = useState<WealthChapter>('bulan-ini');
  const [headerModal, setHeaderModal] = useState<
    'menu' | 'help' | 'collab' | 'notifications' | 'settings' | null
  >(null);

  const [firebaseConfigOpen, setFirebaseConfigOpen] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [txInitial, setTxInitial] = useState<TxModalInitial | null>(null);

  const [aiScanOpen, setAiScanOpen] = useState(false);
  const [aiInitialFile, setAiInitialFile] = useState<File | null>(null);

  const [quickAiOpen, setQuickAiOpen] = useState(false);
  const [quickAiMode, setQuickAiMode] = useState<'voice' | 'chat'>('voice');

  const [assistantOpen, setAssistantOpen] = useState(false);
  const [netBalanceOpen, setNetBalanceOpen] = useState(false);
  const [selectedWalletDetail, setSelectedWalletDetail] = useState<WalletAccount | null>(null);
  const [repayingReceivable, setRepayingReceivable] = useState<DebtRecord | null>(null);
  const [oneTapOpen, setOneTapOpen] = useState(false);
  const [splitBillOpen, setSplitBillOpen] = useState(false);
  const [splitBillInitial, setSplitBillInitial] = useState<SplitBillInitialData | null>(null);
  const [scanToast, setScanToast] = useState<AutoScanToastPayload | null>(null);
  const [planInitialTab, setPlanInitialTab] = useState<
    'kantong' | 'anggaran' | 'celengan' | 'utang' | 'tagihan' | 'langganan'
  >('kantong');
  const [privacyMode, setPrivacyMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('mucuw_privacy_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [privacyStyle, setPrivacyStyle] = useState<PrivacyStyle>(() => {
    try {
      return window.localStorage.getItem('mucuw_privacy_style') === 'blur' ? 'blur' : 'dots';
    } catch {
      return 'dots';
    }
  });

  // Ensure every formatRupiah() call rendered in this frame sees the latest privacy state
  setPrivacyFormatState(privacyMode, privacyStyle);

  useEffect(() => {
    try {
      window.localStorage.setItem('mucuw_privacy_mode', String(privacyMode));
      window.localStorage.setItem('mucuw_privacy_style', privacyStyle);
    } catch {
      // ignore storage errors
    }
    document.documentElement.dataset.privacyBlur =
      privacyMode && privacyStyle === 'blur' ? 'true' : 'false';
  }, [privacyMode, privacyStyle]);

  useEffect(() => {
    if (!scanToast) return;
    const timer = window.setTimeout(() => setScanToast(null), 5500);
    return () => window.clearTimeout(timer);
  }, [scanToast]);

  useEffect(() => {
    if (
      store.root.simpleMode &&
      (activeTab === 'komunitas' || activeTab === 'profil')
    ) {
      setActiveTab('beranda');
    }
  }, [activeTab, store.root.simpleMode]);

  if (store.authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 flex flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
        <p className="text-xs font-semibold">Menghubungkan ke Firebase Authentication...</p>
      </div>
    );
  }

  if (!store.activeGmail) {
    return <GmailAuthScreen authLoading={store.authLoading} />;
  }

  if (store.syncLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#F0F9FF] via-[#F8FBFF] to-[#FDF2F8] dark:from-[#090D18] dark:via-[#0F172A] dark:to-[#1E1124] flex flex-col items-center justify-center gap-3 px-4 text-center text-slate-700 dark:text-slate-200">
        <Loader2 className="w-8 h-8 animate-spin text-pink-500" />
        <p className="text-sm font-bold">Memuat data akun dari Cloud Firestore...</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Menyinkronkan saldo dompet, transaksi, & preferensi untuk {store.activeGmail.email}
        </p>
      </div>
    );
  }

  const openNewTx = (initial?: TxModalInitial) => {
    setEditingTx(null);
    setTxInitial(initial || null);
    setTxModalOpen(true);
  };

  const openEditTx = (tx: TransactionItem) => {
    setEditingTx(tx);
    setTxInitial(null);
    setTxModalOpen(true);
  };

  const openAiScan = (file?: File | null) => {
    setAiInitialFile(file || null);
    setAiScanOpen(true);
  };

  const openQuickAi = (mode: 'voice' | 'chat') => {
    setQuickAiMode(mode);
    setQuickAiOpen(true);
  };

  const handleNavigateTab = (tab: MainTab, chapter?: WealthChapter) => {
    setActiveTab(tab);
    if (chapter) setWealthChapter(chapter);
  };

  const handleOpenHelp = () => {
    store.completeOnboardingStep('quick_guide');
    setHeaderModal('help');
  };

  const isBusinessWorkspaceName = (name: string) =>
    /bisnis|usaha|toko|warung|pos|kasir|outlet|dagang/i.test(name);

  const businessWorkspace = store.root.workspaces.find((ws) => isBusinessWorkspaceName(ws.name));
  const personalWorkspace =
    store.root.workspaces.find((ws) => ws.id === 'ws_personal') ||
    store.root.workspaces.find((ws) => !isBusinessWorkspaceName(ws.name)) ||
    store.root.workspaces[0];

  const handleSwitchPersonalBusiness = (toBusiness: boolean) => {
    if (toBusiness !== store.root.businessMode) {
      store.toggleBusinessMode();
    }
    if (toBusiness && businessWorkspace && store.workspace.id !== businessWorkspace.id) {
      store.switchWorkspace(businessWorkspace.id);
    } else if (!toBusiness && personalWorkspace && store.workspace.id !== personalWorkspace.id) {
      store.switchWorkspace(personalWorkspace.id);
    }
  };

  const handleCreateBusinessWorkspace = () => {
    store.createWorkspace('Bisnis & Usaha');
    if (!store.root.businessMode) {
      store.toggleBusinessMode();
    }
    setScanToast({
      kind: 'success',
      message: 'Ruang kerja "Bisnis & Usaha" siap dipakai terpisah dari dompet pribadimu!',
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F0F9FF] via-[#F8FBFF] to-[#FDF2F8] dark:from-[#090D18] dark:via-[#0F172A] dark:to-[#1E1124] text-slate-900 dark:text-slate-100 transition-colors">
      <div className={activeTab === 'beranda' ? 'hidden sm:block' : 'block'}>
        <TopBar
          workspaces={store.root.workspaces}
          activeWorkspace={store.workspace}
          darkMode={store.root.darkMode}
          simpleMode={store.root.simpleMode}
          businessMode={store.root.businessMode}
          privacyMode={privacyMode}
          alertCount={store.derived.alerts.length}
          onToggleDarkMode={store.toggleDarkMode}
          onToggleBusinessMode={() => handleSwitchPersonalBusiness(!store.root.businessMode)}
          onTogglePrivacyMode={() => setPrivacyMode((prev) => !prev)}
          onSelectWorkspace={store.switchWorkspace}
          onCreateWorkspace={store.createWorkspace}
          onOpenMenu={() => setHeaderModal('menu')}
          onOpenHelp={handleOpenHelp}
          onOpenCollab={() => setHeaderModal('collab')}
          onOpenNotifications={() => setHeaderModal('notifications')}
          onOpenSettings={() => setHeaderModal('settings')}
        />
      </div>

      <main className="mx-auto max-w-6xl px-3.5 sm:px-6 pt-3 sm:pt-4 pb-32 sm:pb-28">
        {store.syncError && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-rose-800 dark:text-rose-200">
            <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 sm:mt-0" />
              <span className="font-semibold break-words">{store.syncError}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void store.forceSyncToCloud()}
                className="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-bold whitespace-nowrap"
              >
                Sync Ulang
              </button>
              <button
                type="button"
                onClick={() => setFirebaseConfigOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold whitespace-nowrap"
              >
                Periksa Config
              </button>
            </div>
          </div>
        )}

        {activeTab === 'beranda' && (
          <DashboardView
            userName={store.root.userName}
            activeGmail={store.activeGmail}
            userLevel={store.derived.userLevel}
            simpleMode={store.root.simpleMode}
            businessMode={store.root.businessMode}
            privacyMode={privacyMode}
            alertCount={store.derived.alerts.length}
            hasSeparateBusinessWorkspace={Boolean(businessWorkspace)}
            workspace={store.workspace}
            categories={store.categories}
            totalWalletBalance={store.derived.totalWalletBalance}
            totalInvestmentValue={store.derived.totalInvestmentValue}
            netWorth={store.derived.netWorth}
            onboarding={store.derived.onboarding}
            syncStatus={store.syncStatus}
            syncError={store.syncError}
            onForceSync={() => void store.forceSyncToCloud()}
            onSetSimpleMode={store.setSimpleMode}
            onTogglePrivacyMode={() => setPrivacyMode((prev) => !prev)}
            onSwitchPersonalBusiness={handleSwitchPersonalBusiness}
            onCreateBusinessWorkspace={handleCreateBusinessWorkspace}
            onOpenNotifications={() => setHeaderModal('notifications')}
            onOpenSplitBill={() => {
              setSplitBillInitial(null);
              setSplitBillOpen(true);
            }}
            onDismissOnboarding={() => store.dismissOnboarding(true)}
            onToggleSeedTomorrow={() => store.toggleOnboardingStep('seed_tomorrow')}
            onAddWallet={store.addWallet}
            onOpenAiScan={openAiScan}
            onOpenQuickAi={openQuickAi}
            onOpenNewTx={openNewTx}
            onEditTx={openEditTx}
            onNavigateTab={handleNavigateTab}
            onOpenNetBalance={() => setNetBalanceOpen(true)}
            onSelectWalletDetail={(w) => setSelectedWalletDetail(w)}
            onOpenBucketsTab={() => {
              setPlanInitialTab('kantong');
              setActiveTab('rencana');
            }}
            onPayBill={(subId, walletId) => {
              store.recordSubscriptionPayment(subId, walletId);
              setScanToast({
                kind: 'success',
                message: 'Tagihan ditandai lunas, transaksi dicatat & saldo dompet diperbarui!',
              });
            }}
            onOpenBillsTab={() => {
              setPlanInitialTab('langganan');
              setActiveTab('rencana');
            }}
          />
        )}

        {activeTab === 'transaksi' && (
          <TransactionsView
            workspace={store.workspace}
            categories={store.categories}
            simpleMode={store.root.simpleMode}
            onOpenNewTx={openNewTx}
            onOpenAiScan={() => openAiScan()}
            onEditTx={openEditTx}
            onExportCsv={store.exportTransactionsCsv}
            onOpenRepayReceivable={(debt) => setRepayingReceivable(debt)}
          />
        )}

        {activeTab === 'rencana' && (
          <PlanView
            workspace={store.workspace}
            categories={store.categories}
            onUpsertBudget={store.upsertBudget}
            onDeleteBudget={store.deleteBudget}
            onAddGoal={store.addGoal}
            onTopUpGoal={store.topUpGoal}
            onDeleteGoal={store.deleteGoal}
            onAddAutoDeposit={store.addAutoDeposit}
            onToggleAutoDeposit={store.toggleAutoDeposit}
            onDeleteAutoDeposit={store.deleteAutoDeposit}
            onRunAutoDepositNow={store.runAutoDepositNow}
            onAddSubscription={store.addSubscription}
            onToggleSubscriptionStatus={store.toggleSubscriptionStatus}
            onToggleSubscriptionReminder={store.toggleSubscriptionReminder}
            onDeleteSubscription={store.deleteSubscription}
            onRecordSubscriptionPayment={store.recordSubscriptionPayment}
            onAddScheduledTransfer={store.addScheduledTransfer}
            onToggleScheduledTransfer={store.toggleScheduledTransfer}
            onDeleteScheduledTransfer={store.deleteScheduledTransfer}
            onRunScheduledTransferNow={store.runScheduledTransferNow}
            onToggleDebtInNetWorth={store.toggleDebtInNetWorth}
            onOpenRepayReceivable={(debt) => setRepayingReceivable(debt)}
            onOpenNetBalance={() => setNetBalanceOpen(true)}
            onNavigateTab={handleNavigateTab}
            simpleMode={store.root.simpleMode}
            totalWalletBalance={store.derived.totalWalletBalance}
            initialPlanTab={planInitialTab}
            onAddBucket={store.addBucket}
            onAddBucketsFromTemplates={store.addBucketsFromTemplates}
            onUpdateBucket={store.updateBucket}
            onDeleteBucket={store.deleteBucket}
            onDepositToBucket={store.depositToBucket}
            onWithdrawFromBucket={store.withdrawFromBucket}
            onAllocateIncomeToBuckets={store.allocateIncomeToBuckets}
            onNotify={(message) => setScanToast({ kind: 'success', message })}
          />
        )}

        {activeTab === 'komunitas' && (
          <CommunityView
            workspace={store.workspace}
            userLevel={store.derived.userLevel}
            onJoinOrCheckInChallenge={store.joinOrCheckInChallenge}
            onAddPost={store.addCommunityPost}
            onToggleLike={store.togglePostLike}
            onAddComment={store.addPostComment}
            onToggleFeatureVote={store.toggleFeatureVote}
            onAddFeatureRequest={store.addFeatureRequest}
          />
        )}

        {activeTab === 'profil' && (
          <ProfileWealthView
            workspace={store.workspace}
            activeChapter={wealthChapter}
            onSelectChapter={setWealthChapter}
            totalWalletBalance={store.derived.totalWalletBalance}
            totalInvestmentValue={store.derived.totalInvestmentValue}
            totalPhysicalAssets={store.derived.totalPhysicalAssets}
            totalCreditCardDebt={store.derived.totalCreditCardDebt}
            totalActiveDebt={store.derived.totalActiveDebt}
            totalReceivables={store.derived.totalReceivables}
            netWorth={store.derived.netWorth}
            onOpenNewTx={openNewTx}
            onAddWallet={store.addWallet}
            onUpdateWallet={store.updateWallet}
            onDeleteWallet={store.deleteWallet}
            onToggleWalletLock={store.toggleWalletEditLock}
            onAddInvestment={store.addInvestment}
            onUpdateInvestmentValue={store.updateInvestmentValue}
            onDeleteInvestment={store.deleteInvestment}
            onAddPhysicalAsset={store.addPhysicalAsset}
            onDeletePhysicalAsset={store.deletePhysicalAsset}
            onAddCreditCard={store.addCreditCard}
            onPayCreditCard={store.payCreditCard}
            onDeleteCreditCard={store.deleteCreditCard}
            onAddDebtRecord={store.addDebtRecord}
            onPayDebtInstallment={store.payDebtInstallment}
            onDeleteDebtRecord={store.deleteDebtRecord}
            onOpenRepayReceivable={(debt) => setRepayingReceivable(debt)}
            onToggleIncludeDebt={store.toggleIncludeDebtInNetWorth}
            onToggleRoadmapStep={store.toggleRoadmapStep}
            onSetPaydayDay={store.setPaydayDay}
            onOpenSettings={() => setHeaderModal('settings')}
            onSelectWalletDetail={(w) => setSelectedWalletDetail(w)}
            onToggleDebtInNetWorth={store.toggleDebtInNetWorth}
            onOpenNetBalance={() => setNetBalanceOpen(true)}
            onToggleCreditCardReminder={store.toggleCreditCardReminder}
            onToggleCreditCardInNetWorth={store.toggleCreditCardInNetWorth}
            onRecordCreditCardAction={store.recordCreditCardAction}
          />
        )}

        {activeTab === 'kesehatan' && (
          <HealthView
            workspace={store.workspace}
            categories={store.categories}
            simpleMode={store.root.simpleMode}
            totalWalletBalance={store.derived.totalWalletBalance}
            totalInvestmentValue={store.derived.totalInvestmentValue}
            totalPhysicalAssets={store.derived.totalPhysicalAssets}
            totalCreditCardDebt={store.derived.totalCreditCardDebt}
            totalActiveDebt={store.derived.totalActiveDebt}
            grossAssets={store.derived.grossAssets}
            onNavigateTab={handleNavigateTab}
            onOpenAiAssistant={() => setAssistantOpen(true)}
          />
        )}

        {activeTab === 'lainnya' && (
          <LainnyaView
            userName={store.root.userName}
            workspaceName={store.workspace.name}
            darkMode={store.root.darkMode}
            simpleMode={store.root.simpleMode}
            privacyMode={privacyMode}
            alertCount={store.derived.alerts.length}
            onToggleDarkMode={store.toggleDarkMode}
            onSetSimpleMode={store.setSimpleMode}
            onTogglePrivacyMode={() => setPrivacyMode((prev) => !prev)}
            onNavigateTab={handleNavigateTab}
            onOpenPlanSection={(section) => {
              setPlanInitialTab(section);
              setActiveTab('rencana');
            }}
            onOpenAiAssistant={() => setAssistantOpen(true)}
            onOpenAiScan={() => openAiScan()}
            onOpenSplitBill={() => {
              setSplitBillInitial(null);
              setSplitBillOpen(true);
            }}
            onOpenOneTap={() => setOneTapOpen(true)}
            onOpenNetBalance={() => setNetBalanceOpen(true)}
            onOpenCollab={() => setHeaderModal('collab')}
            onOpenSettings={() => setHeaderModal('settings')}
            onOpenNotifications={() => setHeaderModal('notifications')}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        simpleMode={store.root.simpleMode}
        onSelectTab={setActiveTab}
        onOpenQuickAdd={() => openNewTx({ type: 'expense' })}
        onOpenAiScan={() => openAiScan()}
        onOpenVoiceInput={() => openQuickAi('voice')}
        onOpenOneTap={() => setOneTapOpen(true)}
        onOpenSplitBill={() => {
          setSplitBillInitial(null);
          setSplitBillOpen(true);
        }}
        onOpenAiAssistant={() => setAssistantOpen(true)}
      />

      <TransactionModal
        open={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
          setTxInitial(null);
        }}
        wallets={store.workspace.wallets}
        categories={store.categories}
        householdMembers={store.workspace.householdMembers}
        activeMemberName={store.workspace.activeMemberName}
        existingReceivables={store.workspace.debts.filter((d) => d.kind === 'receivable')}
        editingTx={editingTx}
        initial={txInitial}
        onSaveNew={store.addTransaction}
        onSaveBatch={store.addTransactionsBatch}
        onSaveEdit={store.updateTransaction}
        onDelete={store.deleteTransaction}
        onQuickAddWallet={store.addWallet}
        onSwitchToAiScan={() => openAiScan()}
        onQuickRepayReceivable={(debt) => setRepayingReceivable(debt)}
        onNotify={(message) => setScanToast({ kind: 'success', message })}
      />

      <NetBalanceModal
        open={netBalanceOpen}
        onClose={() => setNetBalanceOpen(false)}
        workspace={store.workspace}
        totalWalletBalance={store.derived.totalWalletBalance}
        totalInvestmentValue={store.derived.totalInvestmentValue}
        totalPhysicalAssets={store.derived.totalPhysicalAssets}
        totalCreditCardDebt={store.derived.totalCreditCardDebt}
        onToggleDebtInNetWorth={store.toggleDebtInNetWorth}
        onOpenManageAssets={() => handleNavigateTab('profil', 'rekening')}
        showTrendChart={!store.root.simpleMode}
      />

      <WalletDetailFlipModal
        wallet={
          selectedWalletDetail
            ? store.workspace.wallets.find((w) => w.id === selectedWalletDetail.id) ||
              selectedWalletDetail
            : null
        }
        transactions={store.workspace.transactions}
        allWallets={store.workspace.wallets}
        categories={store.categories}
        onClose={() => setSelectedWalletDetail(null)}
        onOpenNewTx={openNewTx}
        onEditTx={openEditTx}
      />

      <QuickTemplatesModal
        open={oneTapOpen}
        onClose={() => setOneTapOpen(false)}
        templates={store.workspace.quickTemplates || []}
        wallets={store.workspace.wallets}
        categories={store.categories}
        onAddTemplate={store.addQuickTemplate}
        onDeleteTemplate={store.deleteQuickTemplate}
        onRunTemplate={store.addTransaction}
      />

      <SplitBillModal
        open={splitBillOpen}
        onClose={() => {
          setSplitBillOpen(false);
          setSplitBillInitial(null);
        }}
        wallets={store.workspace.wallets}
        initialData={splitBillInitial}
        onSaveShare={store.addTransaction}
        onAddReceivable={store.addDebtRecord}
        onNotify={(message) => setScanToast({ kind: 'success', message })}
      />

      <AiReceiptScannerModal
        open={aiScanOpen}
        initialFile={aiInitialFile}
        onClose={() => {
          setAiScanOpen(false);
          setAiInitialFile(null);
        }}
        wallets={store.workspace.wallets}
        categories={store.categories}
        existingTransactions={store.workspace.transactions}
        userName={store.root.userName}
        onSaveTransaction={store.addTransaction}
        onSaveTransactionsBatch={store.addTransactionsBatch}
        onQuickAddWallet={store.addWallet}
        onScanSuccessMarkOnboarding={() => store.completeOnboardingStep('ai_scan')}
        onAutoSaveComplete={(toast) => setScanToast(toast)}
        onOpenManualForm={() => openNewTx()}
        onOpenSplitBillFromScan={(data) => {
          setSplitBillInitial(data);
          setSplitBillOpen(true);
        }}
      />

      <AiQuickInputModal
        open={quickAiOpen}
        initialMode={quickAiMode}
        onClose={() => setQuickAiOpen(false)}
        wallets={store.workspace.wallets}
        categories={store.categories}
        onSaveTransaction={store.addTransaction}
        onQuickAddWallet={store.addWallet}
        onSwitchToReceiptScan={(file) => openAiScan(file)}
        onMarkAiUsed={() => store.completeOnboardingStep('ai_scan')}
      />

      <AiFinanceAssistantModal
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        userName={store.root.userName}
        workspace={store.workspace}
        categories={store.categories}
        totalWalletBalance={store.derived.totalWalletBalance}
        netWorth={store.derived.netWorth}
        onMarkAiUsed={() => store.completeOnboardingStep('ai_scan')}
      />

      <HeaderModals
        activeModal={headerModal}
        onClose={() => setHeaderModal(null)}
        root={store.root}
        workspace={store.workspace}
        activeGmail={store.activeGmail}
        totalWalletBalance={store.derived.totalWalletBalance}
        alerts={store.derived.alerts}
        categories={store.categories}
        onNavigateTab={handleNavigateTab}
        onUpdateUserName={store.setUserName}
        onToggleDarkMode={store.toggleDarkMode}
        onToggleSimpleMode={store.toggleSimpleMode}
        onSetSimpleMode={store.setSimpleMode}
        onSetLanguage={store.setLanguage}
        onToggleBusinessMode={store.toggleBusinessMode}
        privacyMode={privacyMode}
        privacyStyle={privacyStyle}
        onTogglePrivacyMode={() => setPrivacyMode((prev) => !prev)}
        onSetPrivacyStyle={setPrivacyStyle}
        onCreateWorkspace={store.createWorkspace}
        onSelectWorkspace={store.switchWorkspace}
        onAddCustomCategory={store.addCustomCategory}
        onDeleteCustomCategory={store.deleteCustomCategory}
        onUpdateWidgetSettings={store.updateWidgetSettings}
        onAddHouseholdMember={store.addHouseholdMember}
        onRemoveHouseholdMember={store.removeHouseholdMember}
        onSetActiveMemberName={store.setActiveMemberName}
        onExportJson={store.exportBackupJson}
        onImportJson={store.importBackupJson}
        onExportCsv={store.exportTransactionsCsv}
        onResetWorkspace={store.resetActiveWorkspace}
        onReopenOnboarding={() => store.dismissOnboarding(false)}
        onOpenFirebaseConfig={() => setFirebaseConfigOpen(true)}
        onLogoutGmail={() => void store.logoutGmail()}
        syncStatus={store.syncStatus}
        lastSyncedAt={store.lastSyncedAt}
        syncError={store.syncError}
        onForceSyncToCloud={store.forceSyncToCloud}
      />

      <ReceivableRepayModal
        receivable={
          repayingReceivable
            ? store.workspace.debts.find((d) => d.id === repayingReceivable.id) ||
              repayingReceivable
            : null
        }
        wallets={store.workspace.wallets}
        onClose={() => setRepayingReceivable(null)}
        onConfirm={(debtId, amount, walletId, date, notes) => {
          store.payDebtInstallment(debtId, amount, walletId, date, notes);
          setScanToast({
            kind: 'success',
            message: walletId
              ? 'Pembayaran piutang dicatat! Saldo dompet tujuan bertambah & tidak dihitung sebagai Pemasukan bulanan.'
              : 'Sisa piutang berhasil diperbarui!',
          });
        }}
      />

      <FirebaseConfigModal
        open={firebaseConfigOpen}
        onClose={() => setFirebaseConfigOpen(false)}
        onConfigUpdated={store.refreshFirebaseConfig}
      />

      {scanToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-36 sm:bottom-8 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-md"
        >
          <div
            className={`flex items-start gap-2.5 px-4 py-3 rounded-2xl shadow-xl border backdrop-blur-md text-xs sm:text-sm font-semibold ${
              scanToast.kind === 'success'
                ? 'bg-emerald-600/95 text-white border-emerald-500'
                : 'bg-sky-600/95 text-white border-sky-500'
            }`}
          >
            {scanToast.kind === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-5 h-5 shrink-0 mt-0.5" />
            )}
            <span className="flex-1 leading-snug">{scanToast.message}</span>
            <button
              type="button"
              onClick={() => setScanToast(null)}
              aria-label="Tutup notifikasi"
              className="shrink-0 p-0.5 rounded-lg hover:bg-white/20"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
