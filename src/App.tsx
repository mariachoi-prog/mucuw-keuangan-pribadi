import { useState } from 'react';
import { AiReceiptScannerModal } from './components/AiReceiptScannerModal';
import { BottomNav } from './components/BottomNav';
import { CommunityView } from './components/CommunityView';
import { DashboardView } from './components/DashboardView';
import { GmailAuthScreen } from './components/GmailAuthScreen';
import { HeaderModals } from './components/HeaderModals';
import { HealthView } from './components/HealthView';
import { PlanView } from './components/PlanView';
import { ProfileWealthView } from './components/ProfileWealthView';
import { TopBar } from './components/TopBar';
import { TransactionModal, TxModalInitial } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import { useTrackerStore } from './hooks/useTrackerStore';
import { MainTab, TransactionItem, WealthChapter } from './types/tracker';

export default function App() {
  const store = useTrackerStore();
  const [activeTab, setActiveTab] = useState<MainTab>('beranda');
  const [wealthChapter, setWealthChapter] = useState<WealthChapter>('bulan-ini');
  const [headerModal, setHeaderModal] = useState<
    'menu' | 'help' | 'collab' | 'notifications' | 'settings' | null
  >(null);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [txInitial, setTxInitial] = useState<TxModalInitial | null>(null);

  const [aiScanOpen, setAiScanOpen] = useState(false);
  const [aiInitialFile, setAiInitialFile] = useState<File | null>(null);

  if (!store.activeGmail) {
    return (
      <GmailAuthScreen
        savedGmails={store.savedGmails}
        onLoginGmail={store.loginWithGmail}
        onRemoveSavedGmail={store.removeSavedGmail}
      />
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

  const handleNavigateTab = (tab: MainTab, chapter?: WealthChapter) => {
    setActiveTab(tab);
    if (chapter) setWealthChapter(chapter);
  };

  const handleOpenHelp = () => {
    store.completeOnboardingStep('quick_guide');
    setHeaderModal('help');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <TopBar
        workspaces={store.root.workspaces}
        activeWorkspace={store.workspace}
        darkMode={store.root.darkMode}
        alertCount={store.derived.alerts.length}
        onToggleDarkMode={store.toggleDarkMode}
        onSelectWorkspace={store.switchWorkspace}
        onCreateWorkspace={store.createWorkspace}
        onOpenMenu={() => setHeaderModal('menu')}
        onOpenHelp={handleOpenHelp}
        onOpenCollab={() => setHeaderModal('collab')}
        onOpenNotifications={() => setHeaderModal('notifications')}
        onOpenSettings={() => setHeaderModal('settings')}
      />

      <main className="mx-auto max-w-6xl px-3 sm:px-6 pt-4 pb-24">
        {activeTab === 'beranda' && (
          <DashboardView
            userName={store.root.userName}
            activeGmail={store.activeGmail}
            userLevel={store.derived.userLevel}
            simpleMode={store.root.simpleMode}
            workspace={store.workspace}
            categories={store.categories}
            totalWalletBalance={store.derived.totalWalletBalance}
            netWorth={store.derived.netWorth}
            onboarding={store.derived.onboarding}
            onToggleSimpleMode={store.toggleSimpleMode}
            onDismissOnboarding={() => store.dismissOnboarding(true)}
            onToggleSeedTomorrow={() => store.toggleOnboardingStep('seed_tomorrow')}
            onOpenAiScan={openAiScan}
            onOpenNewTx={openNewTx}
            onEditTx={openEditTx}
            onNavigateTab={handleNavigateTab}
          />
        )}

        {activeTab === 'transaksi' && (
          <TransactionsView
            workspace={store.workspace}
            categories={store.categories}
            onOpenNewTx={openNewTx}
            onOpenAiScan={() => openAiScan()}
            onEditTx={openEditTx}
            onExportCsv={store.exportTransactionsCsv}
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
            onToggleIncludeDebt={store.toggleIncludeDebtInNetWorth}
            onToggleRoadmapStep={store.toggleRoadmapStep}
            onSetPaydayDay={store.setPaydayDay}
          />
        )}

        {activeTab === 'kesehatan' && (
          <HealthView
            workspace={store.workspace}
            totalWalletBalance={store.derived.totalWalletBalance}
            totalInvestmentValue={store.derived.totalInvestmentValue}
            totalPhysicalAssets={store.derived.totalPhysicalAssets}
            totalCreditCardDebt={store.derived.totalCreditCardDebt}
            totalActiveDebt={store.derived.totalActiveDebt}
            grossAssets={store.derived.grossAssets}
            onNavigateTab={handleNavigateTab}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenQuickAdd={() => openNewTx({ type: 'expense' })}
        onOpenAiScan={() => openAiScan()}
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
        editingTx={editingTx}
        initial={txInitial}
        onSaveNew={store.addTransaction}
        onSaveEdit={store.updateTransaction}
        onDelete={store.deleteTransaction}
        onQuickAddWallet={store.addWallet}
        onSwitchToAiScan={() => openAiScan()}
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
        onSaveTransaction={store.addTransaction}
        onQuickAddWallet={store.addWallet}
        onScanSuccessMarkOnboarding={() => store.completeOnboardingStep('ai_scan')}
      />

      <HeaderModals
        activeModal={headerModal}
        onClose={() => setHeaderModal(null)}
        root={store.root}
        workspace={store.workspace}
        activeGmail={store.activeGmail}
        alerts={store.derived.alerts}
        onNavigateTab={handleNavigateTab}
        onUpdateUserName={store.setUserName}
        onToggleDarkMode={store.toggleDarkMode}
        onToggleSimpleMode={store.toggleSimpleMode}
        onCreateWorkspace={store.createWorkspace}
        onSelectWorkspace={store.switchWorkspace}
        onAddHouseholdMember={store.addHouseholdMember}
        onRemoveHouseholdMember={store.removeHouseholdMember}
        onExportJson={store.exportBackupJson}
        onImportJson={store.importBackupJson}
        onExportCsv={store.exportTransactionsCsv}
        onResetWorkspace={store.resetActiveWorkspace}
        onReopenOnboarding={() => store.dismissOnboarding(false)}
        onLogoutGmail={store.logoutGmail}
      />
    </div>
  );
}
