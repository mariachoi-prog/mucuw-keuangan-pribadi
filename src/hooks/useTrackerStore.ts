import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createEmptyWorkspace,
  DEFAULT_CATEGORIES,
  STARTER_COMMUNITY_POSTS,
  STARTER_FEATURE_REQUESTS,
} from '../data/defaults';
import {
  AutoDepositRule,
  BudgetLimit,
  CommunityPost,
  CreditCardAccount,
  DebtRecord,
  FeatureVoteItem,
  GmailAccountProfile,
  HouseholdMember,
  InvestmentHolding,
  PhysicalAsset,
  SavingsGoal,
  TrackerRootState,
  TransactionItem,
  WalletAccount,
  WorkspaceData,
} from '../types/tracker';
import { formatRupiah, getCurrentTimeHM, getTodayYMD, toMonthKey } from '../utils/format';

export const GMAIL_ACCOUNTS_KEY = 'kuang_gmail_accounts_v1';
export const ACTIVE_GMAIL_KEY = 'kuang_active_gmail_v1';
export const USER_DATA_PREFIX = 'kuang_user_data_';

export function normalizeGmail(email: string): string {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed) return '';
  if (!trimmed.includes('@')) return `${trimmed}@gmail.com`;
  return trimmed;
}

export function getUserStorageKey(email: string): string {
  return `${USER_DATA_PREFIX}${normalizeGmail(email)}`;
}

function createInitialRootState(userName = 'Teman Hemat'): TrackerRootState {
  return {
    userName,
    darkMode: false,
    simpleMode: false,
    activeWorkspaceId: 'ws_personal',
    workspaces: [createEmptyWorkspace('ws_personal', 'Keuangan Pribadi')],
  };
}

function normalizeWorkspace(
  ws: Partial<WorkspaceData> | null | undefined,
  fallbackId: string,
  fallbackName: string,
): WorkspaceData {
  const empty = createEmptyWorkspace(fallbackId, fallbackName);
  if (!ws || typeof ws !== 'object') return empty;
  return {
    id: ws.id || fallbackId,
    name: (ws.name || fallbackName).slice(0, 60),
    wallets: Array.isArray(ws.wallets) ? ws.wallets : [],
    walletHistory: Array.isArray(ws.walletHistory) ? ws.walletHistory : [],
    walletEditLocked: Boolean(ws.walletEditLocked),
    transactions: Array.isArray(ws.transactions) ? ws.transactions : [],
    budgets: Array.isArray(ws.budgets) ? ws.budgets : [],
    goals: Array.isArray(ws.goals) ? ws.goals : [],
    autoDeposits: Array.isArray(ws.autoDeposits) ? ws.autoDeposits : [],
    investments: Array.isArray(ws.investments) ? ws.investments : [],
    physicalAssets: Array.isArray(ws.physicalAssets) ? ws.physicalAssets : [],
    creditCards: Array.isArray(ws.creditCards) ? ws.creditCards : [],
    debts: Array.isArray(ws.debts) ? ws.debts : [],
    includeDebtInNetWorth:
      typeof ws.includeDebtInNetWorth === 'boolean' ? ws.includeDebtInNetWorth : true,
    onboardingDismissed: Boolean(ws.onboardingDismissed),
    onboardingManualSteps: Array.isArray(ws.onboardingManualSteps) ? ws.onboardingManualSteps : [],
    roadmapManualSteps: Array.isArray(ws.roadmapManualSteps) ? ws.roadmapManualSteps : [],
    paydayDay: typeof ws.paydayDay === 'number' ? ws.paydayDay : null,
    challengeJoined: Boolean(ws.challengeJoined),
    challengeCheckIns: Array.isArray(ws.challengeCheckIns) ? ws.challengeCheckIns : [],
    challengeCoins: Number(ws.challengeCoins) || 0,
    communityPosts:
      Array.isArray(ws.communityPosts) && ws.communityPosts.length > 0
        ? ws.communityPosts
        : STARTER_COMMUNITY_POSTS,
    featureRequests:
      Array.isArray(ws.featureRequests) && ws.featureRequests.length > 0
        ? ws.featureRequests
        : STARTER_FEATURE_REQUESTS,
    householdMembers:
      Array.isArray(ws.householdMembers) && ws.householdMembers.length > 0
        ? ws.householdMembers
        : empty.householdMembers,
    activeMemberName:
      typeof ws.activeMemberName === 'string' && ws.activeMemberName.trim()
        ? ws.activeMemberName
        : empty.householdMembers[0]?.name || 'Kamu',
  };
}

function processDueAutoDeposits(ws: WorkspaceData): WorkspaceData {
  if (!ws.autoDeposits || ws.autoDeposits.length === 0) return ws;
  const now = new Date();
  const currentYM = toMonthKey(now.getFullYear(), now.getMonth());
  const todayDay = now.getDate();

  let changed = false;
  let nextWallets = ws.wallets;
  let nextTxs = ws.transactions;

  const nextRules = ws.autoDeposits.map((rule) => {
    if (!rule.enabled || rule.amount <= 0) return rule;
    if (rule.lastProcessedMonth === currentYM) return rule;
    if (todayDay < rule.dayOfMonth) return rule;
    const targetWallet = nextWallets.find((w) => w.id === rule.walletId);
    if (!targetWallet) return rule;

    changed = true;
    const tx: TransactionItem = {
      id: `tx_auto_${rule.id}_${currentYM}`,
      type: 'income',
      amount: rule.amount,
      title: `${rule.title} (Otomatis)`,
      categoryId: rule.categoryId || 'cat_salary',
      walletId: rule.walletId,
      date: `${currentYM}-${String(rule.dayOfMonth).padStart(2, '0')}`,
      time: '08:00',
      notes: `Auto-Deposit rutin setiap tanggal ${rule.dayOfMonth}`,
      recordedBy: 'Auto-Deposit',
    };
    nextWallets = applyTxToWallets(nextWallets, tx, 1);
    nextTxs = [tx, ...nextTxs];
    return { ...rule, lastProcessedMonth: currentYM };
  });

  if (!changed) return ws;
  return {
    ...ws,
    wallets: nextWallets,
    transactions: nextTxs,
    autoDeposits: nextRules,
  };
}

function loadSavedGmailAccounts(): GmailAccountProfile[] {
  try {
    const raw = window.localStorage.getItem(GMAIL_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((a) => a && typeof a.email === 'string' && a.email.includes('@'))
      : [];
  } catch {
    return [];
  }
}

function saveGmailAccounts(accounts: GmailAccountProfile[]): void {
  try {
    window.localStorage.setItem(GMAIL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage errors
  }
}

function loadActiveGmailSession(): GmailAccountProfile | null {
  try {
    const email = window.localStorage.getItem(ACTIVE_GMAIL_KEY);
    if (!email) return null;
    const norm = normalizeGmail(email);
    const list = loadSavedGmailAccounts();
    return list.find((a) => a.email === norm) || null;
  } catch {
    return null;
  }
}

function loadUserRootFromStorage(email: string, fallbackName: string): TrackerRootState {
  try {
    const raw = window.localStorage.getItem(getUserStorageKey(email));
    if (!raw) return createInitialRootState(fallbackName);
    const parsed = JSON.parse(raw) as Partial<TrackerRootState>;
    const workspaces =
      Array.isArray(parsed.workspaces) && parsed.workspaces.length > 0
        ? parsed.workspaces.map((w, idx) =>
            normalizeWorkspace(w, w?.id || `ws_${idx + 1}`, w?.name || `Ruang ${idx + 1}`),
          )
        : [createEmptyWorkspace('ws_personal', 'Keuangan Pribadi')];
    const activeId = workspaces.some((w) => w.id === parsed.activeWorkspaceId)
      ? (parsed.activeWorkspaceId as string)
      : workspaces[0].id;
    return {
      userName: (parsed.userName || fallbackName).slice(0, 60),
      darkMode: Boolean(parsed.darkMode),
      simpleMode: Boolean(parsed.simpleMode),
      activeWorkspaceId: activeId,
      workspaces,
    };
  } catch {
    return createInitialRootState(fallbackName);
  }
}

function applyTxToWallets(
  wallets: WalletAccount[],
  tx: TransactionItem,
  direction: 1 | -1,
): WalletAccount[] {
  return wallets.map((w) => {
    if (tx.type === 'expense' && w.id === tx.walletId) {
      return {
        ...w,
        balance: w.balance - tx.amount * direction,
        updatedAt: new Date().toISOString(),
      };
    }
    if (tx.type === 'income' && w.id === tx.walletId) {
      return {
        ...w,
        balance: w.balance + tx.amount * direction,
        updatedAt: new Date().toISOString(),
      };
    }
    if (tx.type === 'transfer') {
      if (w.id === tx.walletId) {
        return {
          ...w,
          balance: w.balance - tx.amount * direction,
          updatedAt: new Date().toISOString(),
        };
      }
      if (tx.toWalletId && w.id === tx.toWalletId) {
        return {
          ...w,
          balance: w.balance + tx.amount * direction,
          updatedAt: new Date().toISOString(),
        };
      }
    }
    return w;
  });
}

export interface NotificationAlert {
  id: string;
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'danger';
}

export function useTrackerStore() {
  const [savedGmails, setSavedGmails] = useState<GmailAccountProfile[]>(() =>
    loadSavedGmailAccounts(),
  );
  const [activeGmail, setActiveGmail] = useState<GmailAccountProfile | null>(() =>
    loadActiveGmailSession(),
  );
  const [root, setRoot] = useState<TrackerRootState>(() => {
    const active = loadActiveGmailSession();
    return active
      ? loadUserRootFromStorage(active.email, active.name)
      : createInitialRootState('Teman Hemat');
  });

  const rootRef = useRef(root);
  rootRef.current = root;
  const activeGmailRef = useRef(activeGmail);
  activeGmailRef.current = activeGmail;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', root.darkMode);
  }, [root.darkMode]);

  useEffect(() => {
    if (!activeGmail) return;
    // Process any due Auto-Deposit rules when session/workspace becomes active
    setRoot((prev) => {
      let anyChanged = false;
      const updated = prev.workspaces.map((ws) => {
        const nextWs = processDueAutoDeposits(ws);
        if (nextWs !== ws) anyChanged = true;
        return nextWs;
      });
      return anyChanged ? { ...prev, workspaces: updated } : prev;
    });
  }, [activeGmail]);

  useEffect(() => {
    if (!activeGmail) return;
    try {
      window.localStorage.setItem(getUserStorageKey(activeGmail.email), JSON.stringify(root));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [activeGmail, root]);

  const loginWithGmail = useCallback(
    (emailInput: string, nameInput?: string, avatarUrl?: string) => {
      const email = normalizeGmail(emailInput);
      if (!email || !email.endsWith('@gmail.com')) {
        return { ok: false, error: 'Gunakan alamat email @gmail.com yang valid.' };
      }

      const existing = loadSavedGmailAccounts();
      const matched = existing.find((a) => a.email === email);
      const displayName =
        (nameInput && nameInput.trim()) ||
        matched?.name ||
        email
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (ch) => ch.toUpperCase());

      const profile: GmailAccountProfile = {
        email,
        name: displayName.slice(0, 60),
        avatarUrl: avatarUrl || matched?.avatarUrl,
        lastLoginAt: new Date().toISOString(),
      };

      const updatedList = [profile, ...existing.filter((a) => a.email !== email)];
      saveGmailAccounts(updatedList);
      setSavedGmails(updatedList);

      try {
        window.localStorage.setItem(ACTIVE_GMAIL_KEY, email);
      } catch {
        // Ignore
      }

      const loadedRoot = loadUserRootFromStorage(email, profile.name);
      if (nameInput && nameInput.trim()) {
        loadedRoot.userName = profile.name;
      }
      setActiveGmail(profile);
      setRoot(loadedRoot);
      try {
        window.localStorage.setItem(getUserStorageKey(email), JSON.stringify(loadedRoot));
      } catch {
        // Ignore
      }
      return { ok: true };
    },
    [],
  );

  const logoutGmail = useCallback(() => {
    try {
      window.localStorage.removeItem(ACTIVE_GMAIL_KEY);
    } catch {
      // Ignore
    }
    setSavedGmails(loadSavedGmailAccounts());
    setActiveGmail(null);
    setRoot(createInitialRootState('Teman Hemat'));
  }, []);

  const removeSavedGmail = useCallback((email: string) => {
    const norm = normalizeGmail(email);
    const updated = loadSavedGmailAccounts().filter((a) => a.email !== norm);
    saveGmailAccounts(updated);
    setSavedGmails(updated);
  }, []);

  const workspace = useMemo(
    () => root.workspaces.find((w) => w.id === root.activeWorkspaceId) || root.workspaces[0],
    [root.activeWorkspaceId, root.workspaces],
  );

  const updateActiveWorkspace = useCallback((updater: (ws: WorkspaceData) => WorkspaceData) => {
    setRoot((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((ws) =>
        ws.id === prev.activeWorkspaceId ? updater(ws) : ws,
      ),
    }));
  }, []);

  const toggleDarkMode = useCallback(() => {
    setRoot((prev) => ({ ...prev, darkMode: !prev.darkMode }));
  }, []);

  const toggleSimpleMode = useCallback(() => {
    setRoot((prev) => ({ ...prev, simpleMode: !prev.simpleMode }));
  }, []);

  const setUserName = useCallback((name: string) => {
    const clean = name.trim().slice(0, 60);
    if (!clean) return;
    setRoot((prev) => ({ ...prev, userName: clean }));
    if (activeGmailRef.current) {
      const email = activeGmailRef.current.email;
      const updatedProfile: GmailAccountProfile = { ...activeGmailRef.current, name: clean };
      setActiveGmail(updatedProfile);
      const list = loadSavedGmailAccounts().map((a) => (a.email === email ? updatedProfile : a));
      saveGmailAccounts(list);
      setSavedGmails(list);
    }
  }, []);

  const switchWorkspace = useCallback((workspaceId: string) => {
    setRoot((prev) => ({ ...prev, activeWorkspaceId: workspaceId }));
  }, []);

  const createWorkspace = useCallback((name: string) => {
    const clean = name.trim().slice(0, 60);
    if (!clean) return;
    const newWs = createEmptyWorkspace(`ws_${Date.now()}`, clean);
    setRoot((prev) => ({
      ...prev,
      activeWorkspaceId: newWs.id,
      workspaces: [...prev.workspaces, newWs],
    }));
  }, []);

  // Wallets
  const addWallet = useCallback(
    (input: Omit<WalletAccount, 'id' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const newWallet: WalletAccount = {
        ...input,
        id: `wal_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        updatedAt: now,
      };
      updateActiveWorkspace((ws) => ({
        ...ws,
        wallets: [...ws.wallets, newWallet],
        walletHistory: [
          {
            id: `wh_${Date.now()}`,
            walletId: newWallet.id,
            walletName: newWallet.name,
            previousBalance: 0,
            newBalance: newWallet.balance,
            note: 'Rekening baru ditambahkan',
            timestamp: now,
          },
          ...ws.walletHistory,
        ].slice(0, 50),
      }));
      return newWallet;
    },
    [updateActiveWorkspace],
  );

  const updateWallet = useCallback(
    (
      walletId: string,
      updates: Partial<Pick<WalletAccount, 'name' | 'institution' | 'group' | 'balance'>>,
    ) => {
      const now = new Date().toISOString();
      updateActiveWorkspace((ws) => {
        if (ws.walletEditLocked) return ws;
        const target = ws.wallets.find((w) => w.id === walletId);
        if (!target) return ws;
        const nextBalance = typeof updates.balance === 'number' ? updates.balance : target.balance;
        const nextName = updates.name ?? target.name;
        const balanceChanged = nextBalance !== target.balance;
        return {
          ...ws,
          wallets: ws.wallets.map((w) =>
            w.id === walletId ? { ...w, ...updates, balance: nextBalance, updatedAt: now } : w,
          ),
          walletHistory: balanceChanged
            ? [
                {
                  id: `wh_${Date.now()}`,
                  walletId,
                  walletName: nextName,
                  previousBalance: target.balance,
                  newBalance: nextBalance,
                  note: 'Penyesuaian saldo manual',
                  timestamp: now,
                },
                ...ws.walletHistory,
              ].slice(0, 50)
            : ws.walletHistory,
        };
      });
    },
    [updateActiveWorkspace],
  );

  const deleteWallet = useCallback(
    (walletId: string) => {
      updateActiveWorkspace((ws) => {
        if (ws.walletEditLocked) return ws;
        return {
          ...ws,
          wallets: ws.wallets.filter((w) => w.id !== walletId),
        };
      });
    },
    [updateActiveWorkspace],
  );

  const toggleWalletEditLock = useCallback(() => {
    updateActiveWorkspace((ws) => ({
      ...ws,
      walletEditLocked: !ws.walletEditLocked,
    }));
  }, [updateActiveWorkspace]);

  // Transactions
  const addTransaction = useCallback(
    (input: Omit<TransactionItem, 'id'>) => {
      const recorder =
        input.recordedBy ||
        workspace.activeMemberName ||
        rootRef.current.userName ||
        'Kamu';
      const newTx: TransactionItem = {
        ...input,
        recordedBy: recorder,
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      };
      updateActiveWorkspace((ws) => ({
        ...ws,
        transactions: [newTx, ...ws.transactions],
        wallets: applyTxToWallets(ws.wallets, newTx, 1),
      }));
      return newTx;
    },
    [updateActiveWorkspace, workspace.activeMemberName],
  );

  const updateTransaction = useCallback(
    (updated: TransactionItem) => {
      const editor =
        workspace.activeMemberName || rootRef.current.userName || 'Kamu';
      updateActiveWorkspace((ws) => {
        const oldTx = ws.transactions.find((t) => t.id === updated.id);
        let nextWallets = ws.wallets;
        if (oldTx) nextWallets = applyTxToWallets(nextWallets, oldTx, -1);
        const withMeta: TransactionItem = {
          ...updated,
          recordedBy: oldTx?.recordedBy || updated.recordedBy || editor,
          updatedBy: editor,
        };
        nextWallets = applyTxToWallets(nextWallets, withMeta, 1);
        return {
          ...ws,
          wallets: nextWallets,
          transactions: ws.transactions.map((t) => (t.id === updated.id ? withMeta : t)),
        };
      });
    },
    [updateActiveWorkspace, workspace.activeMemberName],
  );

  const deleteTransaction = useCallback(
    (txId: string) => {
      updateActiveWorkspace((ws) => {
        const target = ws.transactions.find((t) => t.id === txId);
        if (!target) return ws;
        return {
          ...ws,
          wallets: applyTxToWallets(ws.wallets, target, -1),
          transactions: ws.transactions.filter((t) => t.id !== txId),
        };
      });
    },
    [updateActiveWorkspace],
  );

  // Budgets
  const upsertBudget = useCallback(
    (categoryId: string, limitAmount: number) => {
      updateActiveWorkspace((ws) => {
        const existing = ws.budgets.find((b) => b.categoryId === categoryId);
        if (existing) {
          return {
            ...ws,
            budgets: ws.budgets.map((b) =>
              b.categoryId === categoryId ? { ...b, limitAmount } : b,
            ),
          };
        }
        const created: BudgetLimit = {
          id: `bdg_${Date.now()}`,
          categoryId,
          limitAmount,
        };
        return { ...ws, budgets: [...ws.budgets, created] };
      });
    },
    [updateActiveWorkspace],
  );

  const deleteBudget = useCallback(
    (budgetId: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        budgets: ws.budgets.filter((b) => b.id !== budgetId),
      }));
    },
    [updateActiveWorkspace],
  );

  // Savings Goals
  const addGoal = useCallback(
    (input: Omit<SavingsGoal, 'id'>) => {
      const created: SavingsGoal = { ...input, id: `goal_${Date.now()}` };
      updateActiveWorkspace((ws) => ({ ...ws, goals: [...ws.goals, created] }));
    },
    [updateActiveWorkspace],
  );

  const topUpGoal = useCallback(
    (goalId: string, amount: number, sourceWalletId?: string) => {
      if (amount <= 0) return;
      updateActiveWorkspace((ws) => {
        const goal = ws.goals.find((g) => g.id === goalId);
        if (!goal) return ws;
        let nextWallets = ws.wallets;
        let nextTxs = ws.transactions;
        if (sourceWalletId) {
          const tx: TransactionItem = {
            id: `tx_goal_${Date.now()}`,
            type: 'expense',
            amount,
            title: `Setoran Target: ${goal.title}`,
            categoryId: 'cat_bills',
            walletId: sourceWalletId,
            date: getTodayYMD(),
            time: getCurrentTimeHM(),
            notes: 'Dialokasikan ke target tabungan',
          };
          nextWallets = applyTxToWallets(nextWallets, tx, 1);
          nextTxs = [tx, ...nextTxs];
        }
        return {
          ...ws,
          wallets: nextWallets,
          transactions: nextTxs,
          goals: ws.goals.map((g) =>
            g.id === goalId ? { ...g, currentAmount: g.currentAmount + amount } : g,
          ),
        };
      });
    },
    [updateActiveWorkspace],
  );

  const deleteGoal = useCallback(
    (goalId: string) => {
      updateActiveWorkspace((ws) => ({ ...ws, goals: ws.goals.filter((g) => g.id !== goalId) }));
    },
    [updateActiveWorkspace],
  );

  // Auto-Deposit Income Rules
  const addAutoDeposit = useCallback(
    (input: Omit<AutoDepositRule, 'id' | 'lastProcessedMonth'>) => {
      const created: AutoDepositRule = {
        ...input,
        id: `auto_${Date.now()}`,
      };
      updateActiveWorkspace((ws) => processDueAutoDeposits({
        ...ws,
        autoDeposits: [...ws.autoDeposits, created],
      }));
    },
    [updateActiveWorkspace],
  );

  const toggleAutoDeposit = useCallback(
    (ruleId: string) => {
      updateActiveWorkspace((ws) =>
        processDueAutoDeposits({
          ...ws,
          autoDeposits: ws.autoDeposits.map((r) =>
            r.id === ruleId ? { ...r, enabled: !r.enabled } : r,
          ),
        }),
      );
    },
    [updateActiveWorkspace],
  );

  const deleteAutoDeposit = useCallback(
    (ruleId: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        autoDeposits: ws.autoDeposits.filter((r) => r.id !== ruleId),
      }));
    },
    [updateActiveWorkspace],
  );

  const runAutoDepositNow = useCallback(
    (ruleId: string) => {
      const now = new Date();
      const currentYM = toMonthKey(now.getFullYear(), now.getMonth());
      updateActiveWorkspace((ws) => {
        const rule = ws.autoDeposits.find((r) => r.id === ruleId);
        if (!rule || rule.amount <= 0) return ws;
        const tx: TransactionItem = {
          id: `tx_auto_now_${Date.now()}`,
          type: 'income',
          amount: rule.amount,
          title: `${rule.title} (Auto-Deposit)`,
          categoryId: rule.categoryId || 'cat_salary',
          walletId: rule.walletId,
          date: getTodayYMD(),
          time: getCurrentTimeHM(),
          notes: `Pemasukan rutin otomatis (tgl ${rule.dayOfMonth})`,
          recordedBy: 'Auto-Deposit',
        };
        return {
          ...ws,
          wallets: applyTxToWallets(ws.wallets, tx, 1),
          transactions: [tx, ...ws.transactions],
          autoDeposits: ws.autoDeposits.map((r) =>
            r.id === ruleId ? { ...r, lastProcessedMonth: currentYM } : r,
          ),
        };
      });
    },
    [updateActiveWorkspace],
  );

  // Investments
  const addInvestment = useCallback(
    (input: Omit<InvestmentHolding, 'id'>) => {
      const created: InvestmentHolding = { ...input, id: `inv_${Date.now()}` };
      updateActiveWorkspace((ws) => ({ ...ws, investments: [...ws.investments, created] }));
    },
    [updateActiveWorkspace],
  );

  const updateInvestmentValue = useCallback(
    (id: string, currentValue: number) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        investments: ws.investments.map((i) => (i.id === id ? { ...i, currentValue } : i)),
      }));
    },
    [updateActiveWorkspace],
  );

  const deleteInvestment = useCallback(
    (id: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        investments: ws.investments.filter((i) => i.id !== id),
      }));
    },
    [updateActiveWorkspace],
  );

  // Physical Assets
  const addPhysicalAsset = useCallback(
    (input: Omit<PhysicalAsset, 'id'>) => {
      const created: PhysicalAsset = { ...input, id: `phy_${Date.now()}` };
      updateActiveWorkspace((ws) => ({ ...ws, physicalAssets: [...ws.physicalAssets, created] }));
    },
    [updateActiveWorkspace],
  );

  const deletePhysicalAsset = useCallback(
    (id: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        physicalAssets: ws.physicalAssets.filter((a) => a.id !== id),
      }));
    },
    [updateActiveWorkspace],
  );

  // Credit Cards
  const addCreditCard = useCallback(
    (input: Omit<CreditCardAccount, 'id'>) => {
      const created: CreditCardAccount = { ...input, id: `cc_${Date.now()}` };
      updateActiveWorkspace((ws) => ({ ...ws, creditCards: [...ws.creditCards, created] }));
    },
    [updateActiveWorkspace],
  );

  const payCreditCard = useCallback(
    (cardId: string, amount: number, walletId?: string) => {
      if (amount <= 0) return;
      updateActiveWorkspace((ws) => {
        const card = ws.creditCards.find((c) => c.id === cardId);
        if (!card) return ws;
        const paid = Math.min(amount, card.currentUsage);
        let nextWallets = ws.wallets;
        let nextTxs = ws.transactions;
        if (walletId) {
          const tx: TransactionItem = {
            id: `tx_cc_${Date.now()}`,
            type: 'expense',
            amount: paid,
            title: `Bayar Tagihan ${card.name}`,
            categoryId: 'cat_bills',
            walletId,
            date: getTodayYMD(),
            time: getCurrentTimeHM(),
            notes: `Pembayaran kartu kredit ${card.bank}`,
          };
          nextWallets = applyTxToWallets(nextWallets, tx, 1);
          nextTxs = [tx, ...nextTxs];
        }
        const now = new Date();
        const ym = toMonthKey(now.getFullYear(), now.getMonth());
        return {
          ...ws,
          wallets: nextWallets,
          transactions: nextTxs,
          creditCards: ws.creditCards.map((c) =>
            c.id === cardId
              ? { ...c, currentUsage: Math.max(0, c.currentUsage - paid), lastPaidMonth: ym }
              : c,
          ),
        };
      });
    },
    [updateActiveWorkspace],
  );

  const deleteCreditCard = useCallback(
    (id: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        creditCards: ws.creditCards.filter((c) => c.id !== id),
      }));
    },
    [updateActiveWorkspace],
  );

  // Debts & Receivables
  const addDebtRecord = useCallback(
    (input: Omit<DebtRecord, 'id'>) => {
      const created: DebtRecord = { ...input, id: `dbt_${Date.now()}` };
      updateActiveWorkspace((ws) => ({ ...ws, debts: [...ws.debts, created] }));
    },
    [updateActiveWorkspace],
  );

  const payDebtInstallment = useCallback(
    (debtId: string, amount: number, walletId?: string) => {
      if (amount <= 0) return;
      updateActiveWorkspace((ws) => {
        const target = ws.debts.find((d) => d.id === debtId);
        if (!target) return ws;
        const applied = Math.min(amount, target.remainingAmount);
        let nextWallets = ws.wallets;
        let nextTxs = ws.transactions;
        if (walletId) {
          const tx: TransactionItem = {
            id: `tx_dbt_${Date.now()}`,
            type: target.kind === 'debt' ? 'expense' : 'income',
            amount: applied,
            title:
              target.kind === 'debt'
                ? `Cicilan Utang: ${target.title}`
                : `Pelunasan Piutang: ${target.title}`,
            categoryId: target.kind === 'debt' ? 'cat_bills' : 'cat_freelance',
            walletId,
            date: getTodayYMD(),
            time: getCurrentTimeHM(),
            notes: `Pihak terkait: ${target.counterparty}`,
          };
          nextWallets = applyTxToWallets(nextWallets, tx, 1);
          nextTxs = [tx, ...nextTxs];
        }
        return {
          ...ws,
          wallets: nextWallets,
          transactions: nextTxs,
          debts: ws.debts.map((d) =>
            d.id === debtId
              ? { ...d, remainingAmount: Math.max(0, d.remainingAmount - applied) }
              : d,
          ),
        };
      });
    },
    [updateActiveWorkspace],
  );

  const deleteDebtRecord = useCallback(
    (id: string) => {
      updateActiveWorkspace((ws) => ({ ...ws, debts: ws.debts.filter((d) => d.id !== id) }));
    },
    [updateActiveWorkspace],
  );

  const toggleIncludeDebtInNetWorth = useCallback(() => {
    updateActiveWorkspace((ws) => ({
      ...ws,
      includeDebtInNetWorth: !ws.includeDebtInNetWorth,
    }));
  }, [updateActiveWorkspace]);

  // Onboarding & Roadmap
  const toggleOnboardingStep = useCallback(
    (stepId: string) => {
      updateActiveWorkspace((ws) => {
        const exists = ws.onboardingManualSteps.includes(stepId);
        return {
          ...ws,
          onboardingManualSteps: exists
            ? ws.onboardingManualSteps.filter((s) => s !== stepId)
            : [...ws.onboardingManualSteps, stepId],
        };
      });
    },
    [updateActiveWorkspace],
  );

  const completeOnboardingStep = useCallback(
    (stepId: string) => {
      updateActiveWorkspace((ws) =>
        ws.onboardingManualSteps.includes(stepId)
          ? ws
          : { ...ws, onboardingManualSteps: [...ws.onboardingManualSteps, stepId] },
      );
    },
    [updateActiveWorkspace],
  );

  const dismissOnboarding = useCallback(
    (dismissed: boolean) => {
      updateActiveWorkspace((ws) => ({ ...ws, onboardingDismissed: dismissed }));
    },
    [updateActiveWorkspace],
  );

  const toggleRoadmapStep = useCallback(
    (stepId: string) => {
      updateActiveWorkspace((ws) => {
        const exists = ws.roadmapManualSteps.includes(stepId);
        return {
          ...ws,
          roadmapManualSteps: exists
            ? ws.roadmapManualSteps.filter((s) => s !== stepId)
            : [...ws.roadmapManualSteps, stepId],
        };
      });
    },
    [updateActiveWorkspace],
  );

  const setPaydayDay = useCallback(
    (day: number | null) => {
      updateActiveWorkspace((ws) => ({ ...ws, paydayDay: day }));
    },
    [updateActiveWorkspace],
  );

  // Community & Challenge
  const joinOrCheckInChallenge = useCallback(() => {
    const today = getTodayYMD();
    updateActiveWorkspace((ws) => {
      if (!ws.challengeJoined) {
        return {
          ...ws,
          challengeJoined: true,
          challengeCheckIns: [today],
          challengeCoins: ws.challengeCoins + 25,
        };
      }
      if (ws.challengeCheckIns.includes(today)) return ws;
      return {
        ...ws,
        challengeCheckIns: [...ws.challengeCheckIns, today],
        challengeCoins: ws.challengeCoins + 15,
      };
    });
  }, [updateActiveWorkspace]);

  const addCommunityPost = useCallback(
    (channel: CommunityPost['channel'], content: string, userLevel: number) => {
      const clean = content.trim();
      if (!clean) return;
      const newPost: CommunityPost = {
        id: `post_${Date.now()}`,
        channel,
        author: rootRef.current.userName || 'Teman Hemat',
        level: userLevel,
        badgeTitle:
          userLevel >= 5 ? 'Ahli Anggaran' : userLevel >= 2 ? 'Petani Hemat' : 'Pemula Cermat',
        content: clean,
        createdAt: 'Baru saja',
        likes: 0,
        likedByMe: false,
        comments: [],
      };
      updateActiveWorkspace((ws) => ({
        ...ws,
        communityPosts: [newPost, ...ws.communityPosts],
      }));
    },
    [updateActiveWorkspace],
  );

  const togglePostLike = useCallback(
    (postId: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        communityPosts: ws.communityPosts.map((p) =>
          p.id === postId
            ? {
                ...p,
                likedByMe: !p.likedByMe,
                likes: p.likedByMe ? Math.max(0, p.likes - 1) : p.likes + 1,
              }
            : p,
        ),
      }));
    },
    [updateActiveWorkspace],
  );

  const addPostComment = useCallback(
    (postId: string, text: string, userLevel: number) => {
      const clean = text.trim();
      if (!clean) return;
      updateActiveWorkspace((ws) => ({
        ...ws,
        communityPosts: ws.communityPosts.map((p) =>
          p.id === postId
            ? {
                ...p,
                comments: [
                  ...p.comments,
                  {
                    id: `cmt_${Date.now()}`,
                    author: rootRef.current.userName || 'Teman Hemat',
                    level: userLevel,
                    text: clean,
                    createdAt: 'Baru saja',
                  },
                ],
              }
            : p,
        ),
      }));
    },
    [updateActiveWorkspace],
  );

  // Community Feature Requests Voting
  const toggleFeatureVote = useCallback(
    (featureId: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        featureRequests: ws.featureRequests.map((f) =>
          f.id === featureId
            ? {
                ...f,
                votedByMe: !f.votedByMe,
                votes: f.votedByMe ? Math.max(0, f.votes - 1) : f.votes + 1,
              }
            : f,
        ),
      }));
    },
    [updateActiveWorkspace],
  );

  const addFeatureRequest = useCallback(
    (title: string, description: string) => {
      const cleanTitle = title.trim();
      if (!cleanTitle) return;
      const created: FeatureVoteItem = {
        id: `feat_${Date.now()}`,
        title: cleanTitle.slice(0, 80),
        description: description.trim().slice(0, 200) || 'Usulan fitur dari komunitas.',
        author: rootRef.current.userName || 'Teman Hemat',
        votes: 1,
        votedByMe: true,
      };
      updateActiveWorkspace((ws) => ({
        ...ws,
        featureRequests: [created, ...ws.featureRequests],
      }));
    },
    [updateActiveWorkspace],
  );

  // Household Members (Unlimited)
  const addHouseholdMember = useCallback(
    (name: string, role: HouseholdMember['role'], email?: string) => {
      const clean = name.trim();
      if (!clean) return;
      updateActiveWorkspace((ws) => ({
        ...ws,
        householdMembers: [
          ...ws.householdMembers,
          { id: `mem_${Date.now()}`, name: clean, role, email: email?.trim() || undefined },
        ],
      }));
    },
    [updateActiveWorkspace],
  );

  const removeHouseholdMember = useCallback(
    (memberId: string) => {
      updateActiveWorkspace((ws) => {
        const target = ws.householdMembers.find((m) => m.id === memberId);
        const filtered = ws.householdMembers.filter(
          (m) => m.id !== memberId || m.role === 'Pemilik',
        );
        const nextActive =
          target && ws.activeMemberName === target.name
            ? filtered[0]?.name || 'Kamu'
            : ws.activeMemberName;
        return {
          ...ws,
          householdMembers: filtered,
          activeMemberName: nextActive,
        };
      });
    },
    [updateActiveWorkspace],
  );

  const setActiveMemberName = useCallback(
    (memberName: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        activeMemberName: memberName.trim() || 'Kamu',
      }));
    },
    [updateActiveWorkspace],
  );

  // Backup / Export / Reset
  const exportBackupJson = useCallback(() => {
    const payload = {
      app: 'Personal Finance Tracker',
      version: 1,
      gmailEmail: activeGmailRef.current?.email || '',
      exportedAt: new Date().toISOString(),
      root: rootRef.current,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `catatan-keuangan-${activeGmailRef.current?.email || 'backup'}-${getTodayYMD()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const importBackupJson = useCallback((rawJson: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(rawJson);
      const incoming = (parsed?.root || parsed) as Partial<TrackerRootState>;
      if (!incoming || !Array.isArray(incoming.workspaces) || incoming.workspaces.length === 0) {
        return { ok: false, message: 'Format file JSON tidak dikenali.' };
      }
      const normalizedWorkspaces = incoming.workspaces.map((w, idx) =>
        normalizeWorkspace(w, w?.id || `ws_${idx + 1}`, w?.name || `Ruang ${idx + 1}`),
      );
      setRoot({
        userName: (incoming.userName || activeGmailRef.current?.name || 'Teman Hemat').slice(0, 60),
        darkMode: Boolean(incoming.darkMode),
        simpleMode: Boolean(incoming.simpleMode),
        activeWorkspaceId: normalizedWorkspaces.some((w) => w.id === incoming.activeWorkspaceId)
          ? (incoming.activeWorkspaceId as string)
          : normalizedWorkspaces[0].id,
        workspaces: normalizedWorkspaces,
      });
      return { ok: true, message: 'Data backup berhasil dipulihkan dari file JSON.' };
    } catch {
      return { ok: false, message: 'Gagal membaca file JSON. Pastikan isi file valid.' };
    }
  }, []);

  const exportTransactionsCsv = useCallback(() => {
    const ws =
      rootRef.current.workspaces.find((w) => w.id === rootRef.current.activeWorkspaceId) ||
      rootRef.current.workspaces[0];
    const header = [
      'Tanggal',
      'Jam',
      'Tipe',
      'Judul',
      'Kategori',
      'Rekening',
      'Nominal',
      'Rincian Item',
      'Dicatat Oleh',
      'Catatan',
    ];
    const rows = ws.transactions.map((t) => {
      const cat =
        DEFAULT_CATEGORIES.find((c) => c.id === t.categoryId)?.name ||
        (t.type === 'transfer' ? 'Transfer' : 'Lainnya');
      const wal = ws.wallets.find((w) => w.id === t.walletId)?.name || '-';
      const tipe =
        t.type === 'income' ? 'Pemasukan' : t.type === 'expense' ? 'Pengeluaran' : 'Transfer';
      const itemsText =
        t.items && t.items.length > 0
          ? t.items.map((it) => `${it.name} (${it.qty || 1}x Rp${it.price})`).join('; ')
          : '';
      return [
        t.date,
        t.time,
        tipe,
        t.title,
        cat,
        wal,
        String(t.amount),
        itemsText,
        t.recordedBy || '-',
        t.notes || '',
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transaksi-${ws.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${getTodayYMD()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const resetActiveWorkspace = useCallback(() => {
    updateActiveWorkspace((ws) => createEmptyWorkspace(ws.id, ws.name));
  }, [updateActiveWorkspace]);

  // Derived Real-Time Totals & Alerts
  const derived = useMemo(() => {
    const totalWalletBalance = workspace.wallets.reduce((sum, w) => sum + w.balance, 0);
    const totalInvestmentValue = workspace.investments.reduce((sum, i) => sum + i.currentValue, 0);
    const totalPhysicalAssets = workspace.physicalAssets.reduce(
      (sum, a) => sum + a.estimatedValue,
      0,
    );
    const totalCreditCardDebt = workspace.creditCards.reduce((sum, c) => sum + c.currentUsage, 0);
    const totalActiveDebt = workspace.debts
      .filter((d) => d.kind === 'debt')
      .reduce((sum, d) => sum + d.remainingAmount, 0);
    const totalReceivables = workspace.debts
      .filter((d) => d.kind === 'receivable')
      .reduce((sum, d) => sum + d.remainingAmount, 0);

    const grossAssets =
      totalWalletBalance + totalInvestmentValue + totalPhysicalAssets + totalReceivables;
    const totalLiabilities = totalActiveDebt + totalCreditCardDebt;
    const netWorth = workspace.includeDebtInNetWorth
      ? grossAssets - totalLiabilities
      : grossAssets - totalCreditCardDebt;

    const xp =
      workspace.transactions.length * 20 +
      workspace.wallets.length * 30 +
      workspace.budgets.length * 25 +
      workspace.goals.length * 25 +
      workspace.investments.length * 30 +
      workspace.challengeCoins;
    const userLevel = Math.max(1, Math.floor(xp / 120) + 1);

    // Onboarding progress (4 steps):
    // 1. Catat transaksi pertama
    // 2. Siram bibit: catat lagi besok
    // 3. Atur dompet & saldo
    // 4. Coba scan struk pakai AI
    const step1Done = workspace.transactions.length > 0;
    const step2Done = workspace.onboardingManualSteps.includes('seed_tomorrow');
    const step3Done = workspace.wallets.length > 0;
    const step4Done = workspace.onboardingManualSteps.includes('ai_scan');
    const onboardingDoneCount = [step1Done, step2Done, step3Done, step4Done].filter(Boolean).length;

    const now = new Date();
    const currentYM = toMonthKey(now.getFullYear(), now.getMonth());
    const alerts: NotificationAlert[] = [];

    if (workspace.wallets.length === 0) {
      alerts.push({
        id: 'notif_no_wallet',
        title: 'Tambahkan rekening pertamamu',
        description:
          'Buka menu Profil → Rekening untuk mencatat saldo bank, e-wallet, atau tunai.',
        severity: 'info',
      });
    }

    workspace.budgets.forEach((b) => {
      const spent = workspace.transactions
        .filter(
          (t) =>
            t.type === 'expense' &&
            t.categoryId === b.categoryId &&
            t.date.startsWith(currentYM),
        )
        .reduce((s, t) => s + t.amount, 0);
      const pct = b.limitAmount > 0 ? (spent / b.limitAmount) * 100 : 0;
      const catName = DEFAULT_CATEGORIES.find((c) => c.id === b.categoryId)?.name || 'Kategori';
      if (pct >= 100) {
        alerts.push({
          id: `notif_bdg_${b.id}`,
          title: `Anggaran ${catName} terlewati`,
          description: `Pengeluaran ${formatRupiah(spent)} melebihi batas ${formatRupiah(b.limitAmount)}.`,
          severity: 'danger',
        });
      } else if (pct >= 80) {
        alerts.push({
          id: `notif_bdg_${b.id}`,
          title: `Anggaran ${catName} hampir penuh (${Math.round(pct)}%)`,
          description: `Terpakai ${formatRupiah(spent)} dari ${formatRupiah(b.limitAmount)}.`,
          severity: 'warning',
        });
      }
    });

    workspace.creditCards.forEach((cc) => {
      if (cc.currentUsage > 0) {
        alerts.push({
          id: `notif_cc_${cc.id}`,
          title: `Tagihan ${cc.name} jatuh tempo tgl ${cc.dueDay}`,
          description: `Pemakaian aktif sebesar ${formatRupiah(cc.currentUsage)}.`,
          severity: 'warning',
        });
      }
    });

    return {
      totalWalletBalance,
      totalInvestmentValue,
      totalPhysicalAssets,
      totalCreditCardDebt,
      totalActiveDebt,
      totalReceivables,
      grossAssets,
      totalLiabilities,
      netWorth,
      userLevel,
      onboarding: {
        step1Done,
        step2Done,
        step3Done,
        step4Done,
        doneCount: onboardingDoneCount,
      },
      alerts,
    };
  }, [workspace]);

  return {
    savedGmails,
    activeGmail,
    loginWithGmail,
    logoutGmail,
    removeSavedGmail,
    root,
    workspace,
    categories: DEFAULT_CATEGORIES,
    derived,
    toggleDarkMode,
    toggleSimpleMode,
    setUserName,
    switchWorkspace,
    createWorkspace,
    addWallet,
    updateWallet,
    deleteWallet,
    toggleWalletEditLock,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    upsertBudget,
    deleteBudget,
    addGoal,
    topUpGoal,
    deleteGoal,
    addAutoDeposit,
    toggleAutoDeposit,
    deleteAutoDeposit,
    runAutoDepositNow,
    addInvestment,
    updateInvestmentValue,
    deleteInvestment,
    addPhysicalAsset,
    deletePhysicalAsset,
    addCreditCard,
    payCreditCard,
    deleteCreditCard,
    addDebtRecord,
    payDebtInstallment,
    deleteDebtRecord,
    toggleIncludeDebtInNetWorth,
    toggleOnboardingStep,
    completeOnboardingStep,
    dismissOnboarding,
    toggleRoadmapStep,
    setPaydayDay,
    joinOrCheckInChallenge,
    addCommunityPost,
    togglePostLike,
    addPostComment,
    toggleFeatureVote,
    addFeatureRequest,
    addHouseholdMember,
    removeHouseholdMember,
    setActiveMemberName,
    exportBackupJson,
    importBackupJson,
    exportTransactionsCsv,
    resetActiveWorkspace,
  };
}
