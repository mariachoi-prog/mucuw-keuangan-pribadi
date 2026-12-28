import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createDefaultWidgetSettings,
  createEmptyWorkspace,
  BucketTemplatePreset,
  DEFAULT_CATEGORIES,
  STARTER_COMMUNITY_POSTS,
  STARTER_FEATURE_REQUESTS,
} from '../data/defaults';
import {
  ensureCleanSlateUserDocs,
  FirestoreSectionName,
  getFirebaseServices,
  mapFirestoreError,
  saveUserSectionsBatch,
  signOutFirebase,
  subscribeFirebaseAuth,
  subscribeUserSections,
  UserFirestoreSections,
  verifyUserServerSync,
} from '../firebase';
import {
  AutoDepositRule,
  BudgetLimit,
  CategoryItem,
  CommunityPost,
  CreditCardAccount,
  CreditCardActionKind,
  DebtRecord,
  FeatureVoteItem,
  FinanceBucket,
  GmailAccountProfile,
  HouseholdMember,
  InvestmentHolding,
  PhysicalAsset,
  QuickTemplateItem,
  SavingsGoal,
  ScheduledTransferRule,
  SubscriptionItem,
  TrackerRootState,
  TransactionItem,
  WalletAccount,
  WidgetSettings,
  WorkspaceData,
} from '../types/tracker';
import { getDueSoonBills } from '../utils/billReminders';
import { formatRupiah, getCurrentTimeHM, getTodayYMD, toMonthKey } from '../utils/format';

function createInitialRootState(userName = 'Teman Hemat'): TrackerRootState {
  return {
    userName,
    darkMode: false,
    simpleMode: false,
    language: 'id',
    businessMode: false,
    activeWorkspaceId: 'ws_personal',
    customCategories: [],
    widgetSettings: createDefaultWidgetSettings(),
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
    buckets: Array.isArray(ws.buckets) ? ws.buckets : [],
    autoDeposits: Array.isArray(ws.autoDeposits) ? ws.autoDeposits : [],
    subscriptions: Array.isArray(ws.subscriptions) ? ws.subscriptions : [],
    scheduledTransfers: Array.isArray(ws.scheduledTransfers) ? ws.scheduledTransfers : [],
    investments: Array.isArray(ws.investments) ? ws.investments : [],
    physicalAssets: Array.isArray(ws.physicalAssets) ? ws.physicalAssets : [],
    creditCards: Array.isArray(ws.creditCards) ? ws.creditCards : [],
    debts: Array.isArray(ws.debts) ? ws.debts : [],
    quickTemplates: Array.isArray(ws.quickTemplates) ? ws.quickTemplates : [],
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
    if (tx.type === 'receivable' && w.id === tx.walletId) {
      return {
        ...w,
        balance: w.balance - tx.amount * direction,
        updatedAt: new Date().toISOString(),
      };
    }
    if (tx.type === 'receivable_payment' && w.id === tx.walletId) {
      return {
        ...w,
        balance: w.balance + tx.amount * direction,
        updatedAt: new Date().toISOString(),
      };
    }
    return w;
  });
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

function processDueScheduledTransfers(ws: WorkspaceData): WorkspaceData {
  if (!ws.scheduledTransfers || ws.scheduledTransfers.length === 0) return ws;
  const now = new Date();
  const currentYM = toMonthKey(now.getFullYear(), now.getMonth());
  const todayDay = now.getDate();

  let changed = false;
  let nextWallets = ws.wallets;
  let nextTxs = ws.transactions;

  const nextRules = ws.scheduledTransfers.map((rule) => {
    if (!rule.enabled || rule.amount <= 0) return rule;
    if (rule.lastProcessedMonth === currentYM) return rule;
    if (todayDay < rule.dayOfMonth) return rule;
    if (rule.fromWalletId === rule.toWalletId) return rule;
    const fromWallet = nextWallets.find((w) => w.id === rule.fromWalletId);
    const toWallet = nextWallets.find((w) => w.id === rule.toWalletId);
    if (!fromWallet || !toWallet) return rule;

    changed = true;
    const tx: TransactionItem = {
      id: `tx_stf_${rule.id}_${currentYM}`,
      type: 'transfer',
      amount: rule.amount,
      title: `${rule.title} (Rutin)`,
      categoryId: 'cat_bills',
      walletId: rule.fromWalletId,
      toWalletId: rule.toWalletId,
      date: `${currentYM}-${String(rule.dayOfMonth).padStart(2, '0')}`,
      time: '09:00',
      notes: rule.notes || `Transfer terjadwal setiap tanggal ${rule.dayOfMonth}`,
      recordedBy: 'Transfer Rutin',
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
    scheduledTransfers: nextRules,
  };
}

function hydrateRootFromSections(
  sections: UserFirestoreSections,
  fallbackName: string,
): TrackerRootState {
  const profile = sections.profileSettings;
  const walletsDoc = sections.wallets;
  const txDoc = sections.transactions;
  const bucketsDoc = sections.buckets;
  const catDoc = sections.categories;
  const widgetDoc = sections.widgetSettings;
  const wsMetaList = sections.workspaces?.list;

  const baseWorkspaces =
    Array.isArray(wsMetaList) && wsMetaList.length > 0
      ? wsMetaList.map((meta, idx) => {
          const id = meta?.id || `ws_${idx + 1}`;
          const name = meta?.name || `Ruang ${idx + 1}`;
          return normalizeWorkspace(
            {
              ...meta,
              wallets: walletsDoc?.byWorkspace?.[id] || [],
              walletHistory: walletsDoc?.historyByWorkspace?.[id] || [],
              walletEditLocked: Boolean(walletsDoc?.lockByWorkspace?.[id]),
              transactions: txDoc?.byWorkspace?.[id] || [],
              buckets: bucketsDoc?.byWorkspace?.[id] || [],
            },
            id,
            name,
          );
        })
      : [
          normalizeWorkspace(
            {
              wallets: walletsDoc?.byWorkspace?.ws_personal || [],
              walletHistory: walletsDoc?.historyByWorkspace?.ws_personal || [],
              walletEditLocked: Boolean(walletsDoc?.lockByWorkspace?.ws_personal),
              transactions: txDoc?.byWorkspace?.ws_personal || [],
              buckets: bucketsDoc?.byWorkspace?.ws_personal || [],
            },
            'ws_personal',
            'Keuangan Pribadi',
          ),
        ];

  const activeId =
    profile?.activeWorkspaceId &&
    baseWorkspaces.some((w) => w.id === profile.activeWorkspaceId)
      ? profile.activeWorkspaceId
      : baseWorkspaces[0].id;

  const defaultWidget = createDefaultWidgetSettings();

  return {
    userName: (profile?.userName || fallbackName || 'Teman Hemat').slice(0, 60),
    darkMode: Boolean(profile?.darkMode),
    simpleMode: Boolean(profile?.simpleMode),
    language: profile?.language === 'en' ? 'en' : 'id',
    businessMode: Boolean(profile?.businessMode),
    activeWorkspaceId: activeId,
    customCategories: Array.isArray(catDoc?.customCategories) ? catDoc.customCategories : [],
    widgetSettings: widgetDoc ? { ...defaultWidget, ...widgetDoc } : defaultWidget,
    workspaces: baseWorkspaces,
  };
}

function serializeSections(
  nextRoot: TrackerRootState,
  dirty: FirestoreSectionName[],
): Partial<UserFirestoreSections> {
  const now = new Date().toISOString();
  const payload: Partial<UserFirestoreSections> = {};

  if (dirty.includes('profileSettings')) {
    payload.profileSettings = {
      userName: nextRoot.userName,
      darkMode: nextRoot.darkMode,
      simpleMode: nextRoot.simpleMode,
      language: nextRoot.language,
      businessMode: nextRoot.businessMode,
      activeWorkspaceId: nextRoot.activeWorkspaceId,
      updatedAt: now,
    };
  }

  if (dirty.includes('wallets')) {
    const byWorkspace: Record<string, WalletAccount[]> = {};
    const historyByWorkspace: Record<string, WorkspaceData['walletHistory']> = {};
    const lockByWorkspace: Record<string, boolean> = {};
    nextRoot.workspaces.forEach((ws) => {
      byWorkspace[ws.id] = ws.wallets;
      historyByWorkspace[ws.id] = ws.walletHistory;
      lockByWorkspace[ws.id] = ws.walletEditLocked;
    });
    payload.wallets = {
      byWorkspace,
      historyByWorkspace,
      lockByWorkspace,
      updatedAt: now,
    };
  }

  if (dirty.includes('transactions')) {
    const byWorkspace: Record<string, TransactionItem[]> = {};
    nextRoot.workspaces.forEach((ws) => {
      byWorkspace[ws.id] = ws.transactions;
    });
    payload.transactions = {
      byWorkspace,
      updatedAt: now,
    };
  }

  if (dirty.includes('buckets')) {
    const byWorkspace: Record<string, FinanceBucket[]> = {};
    nextRoot.workspaces.forEach((ws) => {
      byWorkspace[ws.id] = ws.buckets;
    });
    payload.buckets = {
      byWorkspace,
      updatedAt: now,
    };
  }

  if (dirty.includes('categories')) {
    payload.categories = {
      customCategories: nextRoot.customCategories,
      updatedAt: now,
    };
  }

  if (dirty.includes('widgetSettings')) {
    payload.widgetSettings = {
      ...nextRoot.widgetSettings,
      updatedAt: now,
    };
  }

  if (dirty.includes('workspaces')) {
    payload.workspaces = {
      list: nextRoot.workspaces.map(
        ({
          wallets: _w,
          walletHistory: _wh,
          walletEditLocked: _wl,
          transactions: _tx,
          buckets: _bk,
          ...meta
        }) => meta,
      ),
      updatedAt: now,
    };
  }

  return payload;
}

export interface NotificationAlert {
  id: string;
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'danger';
}

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

function findLegacyLocalStorageRoot(email?: string): Partial<TrackerRootState> | null {
  try {
    const candidates: { score: number; data: Partial<TrackerRootState> }[] = [];
    const normalizedEmail = (email || '').trim().toLowerCase();

    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (
        key === 'kuang_firebase_config_v1' ||
        key.startsWith('firebase:') ||
        key.startsWith('firebaseLocalStorage')
      ) {
        continue;
      }

      const raw = window.localStorage.getItem(key);
      if (!raw || raw.length < 10 || raw[0] !== '{') continue;

      try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const rootCandidate = (
          parsed.root && typeof parsed.root === 'object' ? parsed.root : parsed
        ) as Partial<TrackerRootState>;

        if (!Array.isArray(rootCandidate.workspaces) || rootCandidate.workspaces.length === 0) {
          continue;
        }

        const totalItems = rootCandidate.workspaces.reduce((sum, ws) => {
          const wLen = Array.isArray(ws?.wallets) ? ws.wallets.length : 0;
          const tLen = Array.isArray(ws?.transactions) ? ws.transactions.length : 0;
          return sum + wLen + tLen;
        }, 0);

        if (totalItems === 0) continue;

        const keyLower = key.toLowerCase();
        const emailMatchBonus = normalizedEmail && keyLower.includes(normalizedEmail) ? 1000 : 0;
        candidates.push({ score: emailMatchBonus + totalItems, data: rootCandidate });
      } catch {
        // Ignore non-JSON localStorage entries
      }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].data;
  } catch {
    return null;
  }
}

export function useTrackerStore() {
  const [firebaseRevision, setFirebaseRevision] = useState(0);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [activeGmail, setActiveGmail] = useState<GmailAccountProfile | null>(null);
  const [root, setRoot] = useState<TrackerRootState>(() => createInitialRootState('Teman Hemat'));

  const rootRef = useRef(root);
  rootRef.current = root;
  const activeGmailRef = useRef(activeGmail);
  activeGmailRef.current = activeGmail;
  const autoDepositsCheckedForUidRef = useRef<string | null>(null);
  const pendingWritesRef = useRef(0);

  const firebaseState = useMemo(() => {
    void firebaseRevision;
    return getFirebaseServices();
  }, [firebaseRevision]);

  const refreshFirebaseConfig = useCallback(() => {
    setFirebaseRevision((r) => r + 1);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', root.darkMode);
  }, [root.darkMode]);

  // Listen to Firebase Auth state & bind real-time Firestore onSnapshot listener
  useEffect(() => {
    if (!firebaseState.configured) {
      setAuthLoading(false);
      setActiveGmail(null);
      setSyncLoading(false);
      setSyncStatus('idle');
      setLastSyncedAt(null);
      setSyncError(null);
      setRoot(createInitialRootState('Teman Hemat'));
      return;
    }

    setAuthLoading(true);
    let disposed = false;
    let authSeq = 0;
    let unsubscribeFirestore: (() => void) | null = null;

    const unsubscribeAuth = subscribeFirebaseAuth((fbUser) => {
      const currentSeq = ++authSeq;
      if (unsubscribeFirestore) {
        unsubscribeFirestore();
        unsubscribeFirestore = null;
      }
      pendingWritesRef.current = 0;

      if (!fbUser) {
        autoDepositsCheckedForUidRef.current = null;
        setActiveGmail(null);
        setSyncLoading(false);
        setSyncStatus('idle');
        setLastSyncedAt(null);
        setSyncError(null);
        setRoot(createInitialRootState('Teman Hemat'));
        setAuthLoading(false);
        return;
      }

      const fallbackName =
        fbUser.displayName?.trim() ||
        (fbUser.email ? fbUser.email.split('@')[0] : 'Teman Hemat');

      const profile: GmailAccountProfile = {
        uid: fbUser.uid,
        email: fbUser.email || '',
        name: fallbackName,
        avatarUrl: fbUser.photoURL || undefined,
        provider: fbUser.providerData.some((p) => p.providerId === 'google.com')
          ? 'google'
          : 'password',
        lastLoginAt: new Date().toISOString(),
      };

      setActiveGmail(profile);
      setAuthLoading(false);
      setSyncLoading(true);
      setSyncStatus('syncing');
      setSyncError(null);

      void ensureCleanSlateUserDocs(fbUser)
        .then(({ initialSections, initialSources }) => {
          if (disposed || currentSeq !== authSeq) return;

          const initialHydrated = hydrateRootFromSections(initialSections, profile.name);
          rootRef.current = initialHydrated;
          setRoot(initialHydrated);
          setSyncLoading(false);
          setSyncStatus('synced');
          setLastSyncedAt(new Date().toISOString());
          setSyncError(null);

          unsubscribeFirestore = subscribeUserSections(
            fbUser.uid,
            (sections, meta) => {
              if (disposed || currentSeq !== authSeq) return;
              if (pendingWritesRef.current > 0 || meta.hasPendingWrites) {
                return;
              }
              const hydrated = hydrateRootFromSections(sections, profile.name);
              rootRef.current = hydrated;
              setRoot(hydrated);
              setSyncLoading(false);
              setSyncStatus('synced');
              setLastSyncedAt(new Date().toISOString());
              setSyncError(null);

              // Run due Auto-Deposit rules once per session login
              if (autoDepositsCheckedForUidRef.current !== fbUser.uid) {
                autoDepositsCheckedForUidRef.current = fbUser.uid;
                let anyChanged = false;
                const updatedWorkspaces = hydrated.workspaces.map((ws) => {
                  const afterAuto = processDueAutoDeposits(ws);
                  const nextWs = processDueScheduledTransfers(afterAuto);
                  if (nextWs !== ws) anyChanged = true;
                  return nextWs;
                });
                if (anyChanged) {
                  const nextRoot = { ...hydrated, workspaces: updatedWorkspaces };
                  rootRef.current = nextRoot;
                  setRoot(nextRoot);
                  const batchPayload = serializeSections(nextRoot, [
                    'wallets',
                    'transactions',
                    'workspaces',
                  ]);
                  void saveUserSectionsBatch(fbUser.uid, batchPayload).catch((e) => {
                    console.error('Auto-deposit sync error:', e);
                    setSyncStatus('error');
                    setSyncError(mapFirestoreError(e));
                  });
                }
              }
            },
            (errMsg) => {
              if (disposed || currentSeq !== authSeq) return;
              setSyncLoading(false);
              setSyncStatus('error');
              setSyncError(errMsg);
            },
            initialSources,
          );
        })
        .catch((err: unknown) => {
          if (disposed || currentSeq !== authSeq) return;
          console.error('Firestore init error:', err);
          setSyncLoading(false);
          setSyncStatus('error');
          setSyncError(mapFirestoreError(err));
        });
    });

    return () => {
      disposed = true;
      unsubscribeAuth();
      if (unsubscribeFirestore) unsubscribeFirestore();
    };
  }, [firebaseState.configured, firebaseState.config]);

  const commitRootChange = useCallback(
    (
      updater: (prev: TrackerRootState) => TrackerRootState,
      dirtySections: FirestoreSectionName[],
    ) => {
      const nextRoot = updater(rootRef.current);
      rootRef.current = nextRoot;
      setRoot(nextRoot);

      const uid = activeGmailRef.current?.uid;
      if (uid) {
        const batchPayload = serializeSections(nextRoot, dirtySections);
        pendingWritesRef.current += 1;
        setSyncStatus('syncing');
        void saveUserSectionsBatch(uid, batchPayload)
          .then(() => {
            pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
            if (pendingWritesRef.current === 0) {
              setSyncStatus('synced');
              setLastSyncedAt(new Date().toISOString());
              setSyncError(null);
            }
          })
          .catch((err) => {
            pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
            console.error('Firestore save error:', err);
            setSyncStatus('error');
            setSyncError(mapFirestoreError(err));
          });
      }
    },
    [],
  );

  const forceSyncToCloud = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const uid = activeGmailRef.current?.uid;
    const email = activeGmailRef.current?.email;
    if (!uid) {
      return {
        ok: false,
        message: 'Anda belum login. Silakan masuk dengan akun Google atau Email terlebih dahulu.',
      };
    }

    setSyncStatus('syncing');
    setSyncError(null);

    try {
      let targetRoot = rootRef.current;
      let recoveredLegacyCount = 0;

      const currentHasAnyData = targetRoot.workspaces.some(
        (ws) => ws.wallets.length > 0 || ws.transactions.length > 0,
      );

      if (!currentHasAnyData) {
        const legacy = findLegacyLocalStorageRoot(email);
        if (legacy && Array.isArray(legacy.workspaces) && legacy.workspaces.length > 0) {
          const normalizedWorkspaces = legacy.workspaces.map((w, idx) =>
            normalizeWorkspace(w, w?.id || `ws_${idx + 1}`, w?.name || `Ruang ${idx + 1}`),
          );
          recoveredLegacyCount = normalizedWorkspaces.reduce(
            (sum, ws) => sum + ws.wallets.length + ws.transactions.length,
            0,
          );
          targetRoot = {
            userName: (legacy.userName || targetRoot.userName || 'Teman Hemat').slice(0, 60),
            darkMode:
              typeof legacy.darkMode === 'boolean' ? legacy.darkMode : targetRoot.darkMode,
            simpleMode:
              typeof legacy.simpleMode === 'boolean' ? legacy.simpleMode : targetRoot.simpleMode,
            language: legacy.language === 'en' ? 'en' : targetRoot.language,
            businessMode:
              typeof legacy.businessMode === 'boolean'
                ? legacy.businessMode
                : targetRoot.businessMode,
            activeWorkspaceId: normalizedWorkspaces.some((w) => w.id === legacy.activeWorkspaceId)
              ? (legacy.activeWorkspaceId as string)
              : normalizedWorkspaces[0].id,
            customCategories: Array.isArray(legacy.customCategories)
              ? legacy.customCategories
              : targetRoot.customCategories,
            widgetSettings: legacy.widgetSettings
              ? { ...createDefaultWidgetSettings(), ...legacy.widgetSettings }
              : targetRoot.widgetSettings,
            workspaces: normalizedWorkspaces,
          };
          rootRef.current = targetRoot;
          setRoot(targetRoot);
        }
      }

      const fullPayload = serializeSections(targetRoot, [
        'profileSettings',
        'wallets',
        'transactions',
        'buckets',
        'categories',
        'widgetSettings',
        'workspaces',
      ]);

      await saveUserSectionsBatch(uid, fullPayload);
      await verifyUserServerSync(uid);

      const walletCount = targetRoot.workspaces.reduce((s, ws) => s + ws.wallets.length, 0);
      const txCount = targetRoot.workspaces.reduce((s, ws) => s + ws.transactions.length, 0);

      setSyncStatus('synced');
      setLastSyncedAt(new Date().toISOString());
      setSyncError(null);

      return {
        ok: true,
        message:
          recoveredLegacyCount > 0
            ? `Data lokal lama ditemukan dan berhasil diunggah ke Cloud Firestore (${walletCount} dompet, ${txCount} transaksi).`
            : `Sinkronisasi berhasil! ${walletCount} dompet & ${txCount} transaksi tersimpan aman di Cloud Firestore.`,
      };
    } catch (err) {
      const msg = mapFirestoreError(err);
      setSyncStatus('error');
      setSyncError(msg);
      return { ok: false, message: msg };
    }
  }, []);

  const logoutGmail = useCallback(async () => {
    await signOutFirebase();
  }, []);

  const categories = useMemo(
    () => [...DEFAULT_CATEGORIES, ...root.customCategories],
    [root.customCategories],
  );

  const workspace = useMemo(
    () => root.workspaces.find((w) => w.id === root.activeWorkspaceId) || root.workspaces[0],
    [root.activeWorkspaceId, root.workspaces],
  );

  const updateActiveWorkspace = useCallback(
    (
      updater: (ws: WorkspaceData) => WorkspaceData,
      dirtySections: FirestoreSectionName[] = ['workspaces'],
    ) => {
      commitRootChange(
        (prev) => ({
          ...prev,
          workspaces: prev.workspaces.map((ws) =>
            ws.id === prev.activeWorkspaceId ? updater(ws) : ws,
          ),
        }),
        dirtySections,
      );
    },
    [commitRootChange],
  );

  // Profile & Theme Settings
  const toggleDarkMode = useCallback(() => {
    commitRootChange(
      (prev) => ({ ...prev, darkMode: !prev.darkMode }),
      ['profileSettings'],
    );
  }, [commitRootChange]);

  const toggleSimpleMode = useCallback(() => {
    commitRootChange(
      (prev) => ({ ...prev, simpleMode: !prev.simpleMode }),
      ['profileSettings'],
    );
  }, [commitRootChange]);

  const setSimpleMode = useCallback(
    (simpleMode: boolean) => {
      commitRootChange(
        (prev) => (prev.simpleMode === simpleMode ? prev : { ...prev, simpleMode }),
        ['profileSettings'],
      );
    },
    [commitRootChange],
  );

  const setLanguage = useCallback(
    (language: 'id' | 'en') => {
      commitRootChange(
        (prev) => ({ ...prev, language }),
        ['profileSettings'],
      );
    },
    [commitRootChange],
  );

  const toggleBusinessMode = useCallback(() => {
    commitRootChange(
      (prev) => ({ ...prev, businessMode: !prev.businessMode }),
      ['profileSettings'],
    );
  }, [commitRootChange]);

  const setUserName = useCallback(
    (name: string) => {
      const clean = name.trim().slice(0, 60);
      if (!clean) return;
      commitRootChange(
        (prev) => ({ ...prev, userName: clean }),
        ['profileSettings'],
      );
      if (activeGmailRef.current) {
        setActiveGmail({ ...activeGmailRef.current, name: clean });
      }
    },
    [commitRootChange],
  );

  const switchWorkspace = useCallback(
    (workspaceId: string) => {
      commitRootChange(
        (prev) => ({ ...prev, activeWorkspaceId: workspaceId }),
        ['profileSettings'],
      );
    },
    [commitRootChange],
  );

  const createWorkspace = useCallback(
    (name: string) => {
      const clean = name.trim().slice(0, 60);
      if (!clean) return;
      const newWs = createEmptyWorkspace(`ws_${Date.now()}`, clean);
      commitRootChange(
        (prev) => ({
          ...prev,
          activeWorkspaceId: newWs.id,
          workspaces: [...prev.workspaces, newWs],
        }),
        ['profileSettings', 'wallets', 'transactions', 'workspaces'],
      );
    },
    [commitRootChange],
  );

  // Custom Categories with Emoji
  const addCustomCategory = useCallback(
    (input: { name: string; type: 'expense' | 'income'; emoji: string }) => {
      const clean = input.name.trim().slice(0, 40);
      if (!clean) return;
      const created: CategoryItem = {
        id: `cat_custom_${Date.now()}`,
        name: clean,
        type: input.type,
        icon: input.type === 'income' ? 'wallet' : 'shopping-bag',
        emoji: input.emoji.trim() || (input.type === 'income' ? '💵' : '🏷️'),
        isCustom: true,
        colorClass:
          input.type === 'income'
            ? 'text-emerald-700 dark:text-emerald-300'
            : 'text-blue-700 dark:text-blue-300',
        bgClass:
          input.type === 'income'
            ? 'bg-emerald-50 dark:bg-emerald-950/50'
            : 'bg-blue-50 dark:bg-blue-950/50',
      };
      commitRootChange(
        (prev) => ({
          ...prev,
          customCategories: [...prev.customCategories, created],
        }),
        ['categories'],
      );
    },
    [commitRootChange],
  );

  const deleteCustomCategory = useCallback(
    (categoryId: string) => {
      commitRootChange(
        (prev) => ({
          ...prev,
          customCategories: prev.customCategories.filter((c) => c.id !== categoryId),
        }),
        ['categories'],
      );
    },
    [commitRootChange],
  );

  // Widget iOS Settings
  const updateWidgetSettings = useCallback(
    (patch: Partial<WidgetSettings>) => {
      commitRootChange(
        (prev) => ({
          ...prev,
          widgetSettings: {
            ...prev.widgetSettings,
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        }),
        ['widgetSettings'],
      );
    },
    [commitRootChange],
  );

  // Wallets
  const addWallet = useCallback(
    (input: Omit<WalletAccount, 'id' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const newWallet: WalletAccount = {
        ...input,
        id: `wal_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        updatedAt: now,
      };
      updateActiveWorkspace(
        (ws) => ({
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
        }),
        ['wallets'],
      );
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
      updateActiveWorkspace(
        (ws) => {
          if (ws.walletEditLocked) return ws;
          const target = ws.wallets.find((w) => w.id === walletId);
          if (!target) return ws;
          const nextBalance =
            typeof updates.balance === 'number' ? updates.balance : target.balance;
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
        },
        ['wallets'],
      );
    },
    [updateActiveWorkspace],
  );

  const deleteWallet = useCallback(
    (walletId: string) => {
      updateActiveWorkspace(
        (ws) => {
          if (ws.walletEditLocked) return ws;
          return {
            ...ws,
            wallets: ws.wallets.filter((w) => w.id !== walletId),
          };
        },
        ['wallets'],
      );
    },
    [updateActiveWorkspace],
  );

  const toggleWalletEditLock = useCallback(() => {
    updateActiveWorkspace(
      (ws) => ({
        ...ws,
        walletEditLocked: !ws.walletEditLocked,
      }),
      ['wallets'],
    );
  }, [updateActiveWorkspace]);

  // Transactions
  const addTransaction = useCallback(
    (input: Omit<TransactionItem, 'id'>) => {
      const recorder =
        input.recordedBy ||
        workspace.activeMemberName ||
        rootRef.current.userName ||
        'Kamu';
      const nowMs = Date.now();
      const rand = Math.random().toString(36).slice(2, 6);
      const isReceivable = input.type === 'receivable';
      const isReceivablePayment = input.type === 'receivable_payment';
      const linkedDebtId =
        input.debtId || (isReceivable ? `dbt_rec_${nowMs}_${rand}` : undefined);

      const newTx: TransactionItem = {
        ...input,
        debtId: linkedDebtId,
        recordedBy: recorder,
        id: `tx_${nowMs}_${rand}`,
      };

      const dirtySections: FirestoreSectionName[] =
        isReceivable || (isReceivablePayment && Boolean(linkedDebtId))
          ? ['wallets', 'transactions', 'workspaces']
          : ['wallets', 'transactions'];

      updateActiveWorkspace(
        (ws) => {
          let nextDebts = ws.debts;
          if (isReceivable && linkedDebtId) {
            const exists = ws.debts.some((d) => d.id === linkedDebtId);
            if (!exists) {
              const counterparty = (input.counterparty || input.title || 'Teman').trim();
              const newDebt: DebtRecord = {
                id: linkedDebtId,
                kind: 'receivable',
                title: input.title || `Piutang ke ${counterparty}`,
                counterparty,
                totalAmount: input.amount,
                remainingAmount: input.amount,
                monthlyInstallment: 0,
                dueDate: input.dueDate || '',
                includedInNetWorth: true,
              };
              nextDebts = [newDebt, ...ws.debts];
            }
          } else if (isReceivablePayment && linkedDebtId) {
            nextDebts = ws.debts.map((d) =>
              d.id === linkedDebtId
                ? { ...d, remainingAmount: Math.max(0, d.remainingAmount - input.amount) }
                : d,
            );
          }

          return {
            ...ws,
            transactions: [newTx, ...ws.transactions],
            wallets: applyTxToWallets(ws.wallets, newTx, 1),
            debts: nextDebts,
          };
        },
        dirtySections,
      );
      return newTx;
    },
    [updateActiveWorkspace, workspace.activeMemberName],
  );

  const addTransactionsBatch = useCallback(
    (inputs: Omit<TransactionItem, 'id'>[]): TransactionItem[] => {
      if (!inputs.length) return [];
      const defaultRecorder =
        workspace.activeMemberName || rootRef.current.userName || 'Kamu';
      const nowMs = Date.now();
      const createdList: TransactionItem[] = inputs.map((input, idx) => ({
        ...input,
        recordedBy: input.recordedBy || defaultRecorder,
        id: `tx_${nowMs}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      }));
      updateActiveWorkspace(
        (ws) => {
          let nextWallets = ws.wallets;
          for (const tx of createdList) {
            nextWallets = applyTxToWallets(nextWallets, tx, 1);
          }
          return {
            ...ws,
            transactions: [...createdList, ...ws.transactions],
            wallets: nextWallets,
          };
        },
        ['wallets', 'transactions'],
      );
      return createdList;
    },
    [updateActiveWorkspace, workspace.activeMemberName],
  );

  const updateTransaction = useCallback(
    (updated: TransactionItem) => {
      const editor = workspace.activeMemberName || rootRef.current.userName || 'Kamu';
      updateActiveWorkspace(
        (ws) => {
          const oldTx = ws.transactions.find((t) => t.id === updated.id);
          let nextWallets = ws.wallets;
          if (oldTx) nextWallets = applyTxToWallets(nextWallets, oldTx, -1);
          const withMeta: TransactionItem = {
            ...updated,
            debtId: updated.debtId ?? oldTx?.debtId,
            recordedBy: oldTx?.recordedBy || updated.recordedBy || editor,
            updatedBy: editor,
          };
          nextWallets = applyTxToWallets(nextWallets, withMeta, 1);

          let nextDebts = ws.debts;
          if (oldTx?.type === 'receivable' && withMeta.type === 'receivable' && oldTx.debtId) {
            const delta = withMeta.amount - oldTx.amount;
            nextDebts = ws.debts.map((d) => {
              if (d.id !== oldTx.debtId) return d;
              const counterparty = (withMeta.counterparty || d.counterparty || 'Teman').trim();
              return {
                ...d,
                title: withMeta.title || d.title,
                counterparty,
                dueDate: withMeta.dueDate ?? d.dueDate,
                totalAmount: Math.max(0, withMeta.amount),
                remainingAmount: Math.max(
                  0,
                  Math.min(withMeta.amount, d.remainingAmount + delta),
                ),
              };
            });
          } else if (
            oldTx?.type === 'receivable_payment' &&
            withMeta.type === 'receivable_payment' &&
            oldTx.debtId
          ) {
            const delta = withMeta.amount - oldTx.amount;
            nextDebts = ws.debts.map((d) =>
              d.id === oldTx.debtId
                ? {
                    ...d,
                    remainingAmount: Math.max(
                      0,
                      Math.min(d.totalAmount, d.remainingAmount - delta),
                    ),
                  }
                : d,
            );
          }

          return {
            ...ws,
            wallets: nextWallets,
            debts: nextDebts,
            transactions: ws.transactions.map((t) => (t.id === updated.id ? withMeta : t)),
          };
        },
        ['wallets', 'transactions', 'workspaces'],
      );
    },
    [updateActiveWorkspace, workspace.activeMemberName],
  );

  const deleteTransaction = useCallback(
    (txId: string) => {
      updateActiveWorkspace(
        (ws) => {
          const target = ws.transactions.find((t) => t.id === txId);
          if (!target) return ws;
          let nextDebts = ws.debts;
          if (target.type === 'receivable' && target.debtId) {
            nextDebts = ws.debts.filter((d) => d.id !== target.debtId);
          } else if (target.type === 'receivable_payment' && target.debtId) {
            nextDebts = ws.debts.map((d) =>
              d.id === target.debtId
                ? {
                    ...d,
                    remainingAmount: Math.min(d.totalAmount, d.remainingAmount + target.amount),
                  }
                : d,
            );
          }
          return {
            ...ws,
            wallets: applyTxToWallets(ws.wallets, target, -1),
            debts: nextDebts,
            transactions: ws.transactions.filter((t) => t.id !== txId),
          };
        },
        ['wallets', 'transactions', 'workspaces'],
      );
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
      updateActiveWorkspace(
        (ws) => {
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
        },
        ['wallets', 'transactions', 'workspaces'],
      );
    },
    [updateActiveWorkspace],
  );

  const deleteGoal = useCallback(
    (goalId: string) => {
      updateActiveWorkspace((ws) => ({ ...ws, goals: ws.goals.filter((g) => g.id !== goalId) }));
    },
    [updateActiveWorkspace],
  );

  // Finance Buckets (Kantong / Pos Keuangan -> synced to users/{uid}/buckets)
  const addBucket = useCallback(
    (input: Omit<FinanceBucket, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const created: FinanceBucket = {
        ...input,
        id: `bkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        balance: Math.max(0, Math.round(Number(input.balance) || 0)),
        targetAmount:
          input.targetAmount && input.targetAmount > 0
            ? Math.round(input.targetAmount)
            : undefined,
        allocationPct:
          typeof input.allocationPct === 'number' && input.allocationPct >= 0
            ? Math.min(100, Math.round(input.allocationPct * 10) / 10)
            : undefined,
        createdAt: now,
        updatedAt: now,
      };
      updateActiveWorkspace(
        (ws) => ({
          ...ws,
          buckets: [...ws.buckets, created],
        }),
        ['buckets'],
      );
      return created;
    },
    [updateActiveWorkspace],
  );

  const addBucketsFromTemplates = useCallback(
    (presets: BucketTemplatePreset[]): number => {
      if (!presets.length) return 0;
      const now = new Date().toISOString();
      let addedCount = 0;
      updateActiveWorkspace(
        (ws) => {
          const existingNames = new Set(ws.buckets.map((b) => b.name.trim().toLowerCase()));
          const nextToAdd: FinanceBucket[] = [];
          presets.forEach((p, idx) => {
            if (existingNames.has(p.name.trim().toLowerCase())) return;
            existingNames.add(p.name.trim().toLowerCase());
            nextToAdd.push({
              id: `bkt_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
              name: p.name,
              emoji: p.emoji,
              group: p.group,
              balance: 0,
              allocationPct: p.defaultPct > 0 ? p.defaultPct : undefined,
              accent: p.accent,
              notes: p.description,
              createdAt: now,
              updatedAt: now,
            });
          });
          addedCount = nextToAdd.length;
          if (nextToAdd.length === 0) return ws;
          return {
            ...ws,
            buckets: [...ws.buckets, ...nextToAdd],
          };
        },
        ['buckets'],
      );
      return addedCount;
    },
    [updateActiveWorkspace],
  );

  const updateBucket = useCallback(
    (bucketId: string, patch: Partial<Omit<FinanceBucket, 'id' | 'createdAt'>>) => {
      const now = new Date().toISOString();
      updateActiveWorkspace(
        (ws) => ({
          ...ws,
          buckets: ws.buckets.map((b) =>
            b.id === bucketId
              ? {
                  ...b,
                  ...patch,
                  balance:
                    typeof patch.balance === 'number'
                      ? Math.max(0, Math.round(patch.balance))
                      : b.balance,
                  targetAmount:
                    'targetAmount' in patch
                      ? patch.targetAmount && patch.targetAmount > 0
                        ? Math.round(patch.targetAmount)
                        : undefined
                      : b.targetAmount,
                  allocationPct:
                    'allocationPct' in patch
                      ? typeof patch.allocationPct === 'number' && patch.allocationPct > 0
                        ? Math.min(100, Math.round(patch.allocationPct * 10) / 10)
                        : undefined
                      : b.allocationPct,
                  updatedAt: now,
                }
              : b,
          ),
        }),
        ['buckets'],
      );
    },
    [updateActiveWorkspace],
  );

  const deleteBucket = useCallback(
    (bucketId: string) => {
      updateActiveWorkspace(
        (ws) => ({
          ...ws,
          buckets: ws.buckets.filter((b) => b.id !== bucketId),
        }),
        ['buckets'],
      );
    },
    [updateActiveWorkspace],
  );

  const depositToBucket = useCallback(
    (
      bucketId: string,
      amount: number,
      options?: { recordAsIncome?: boolean; walletId?: string; note?: string },
    ) => {
      const cleanAmount = Math.round(Number(amount) || 0);
      if (cleanAmount <= 0) return;
      const now = new Date().toISOString();
      const dirty: FirestoreSectionName[] = options?.recordAsIncome && options?.walletId
        ? ['buckets', 'wallets', 'transactions']
        : ['buckets'];
      updateActiveWorkspace(
        (ws) => {
          const target = ws.buckets.find((b) => b.id === bucketId);
          if (!target) return ws;
          let nextWallets = ws.wallets;
          let nextTxs = ws.transactions;
          if (options?.recordAsIncome && options?.walletId) {
            const tx: TransactionItem = {
              id: `tx_bkt_in_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              type: 'income',
              amount: cleanAmount,
              title: `Isi Kantong: ${target.name}`,
              categoryId: 'cat_salary',
              walletId: options.walletId,
              date: getTodayYMD(),
              time: getCurrentTimeHM(),
              notes: options.note?.trim() || `Dana masuk langsung ke kantong ${target.name}`,
            };
            nextWallets = applyTxToWallets(nextWallets, tx, 1);
            nextTxs = [tx, ...nextTxs];
          }
          return {
            ...ws,
            wallets: nextWallets,
            transactions: nextTxs,
            buckets: ws.buckets.map((b) =>
              b.id === bucketId ? { ...b, balance: b.balance + cleanAmount, updatedAt: now } : b,
            ),
          };
        },
        dirty,
      );
    },
    [updateActiveWorkspace],
  );

  const withdrawFromBucket = useCallback(
    (
      bucketId: string,
      amount: number,
      options?: { recordAsExpense?: boolean; walletId?: string; categoryId?: string; note?: string },
    ) => {
      const cleanAmount = Math.round(Number(amount) || 0);
      if (cleanAmount <= 0) return;
      const now = new Date().toISOString();
      const dirty: FirestoreSectionName[] = options?.recordAsExpense && options?.walletId
        ? ['buckets', 'wallets', 'transactions']
        : ['buckets'];
      updateActiveWorkspace(
        (ws) => {
          const target = ws.buckets.find((b) => b.id === bucketId);
          if (!target) return ws;
          const actualWithdraw = Math.min(target.balance, cleanAmount);
          if (actualWithdraw <= 0) return ws;
          let nextWallets = ws.wallets;
          let nextTxs = ws.transactions;
          if (options?.recordAsExpense && options?.walletId) {
            const tx: TransactionItem = {
              id: `tx_bkt_out_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              type: 'expense',
              amount: actualWithdraw,
              title: `Tarik dari ${target.name}`,
              categoryId: options.categoryId || 'cat_shopping',
              walletId: options.walletId,
              date: getTodayYMD(),
              time: getCurrentTimeHM(),
              notes: options.note?.trim() || `Penggunaan dana dari kantong ${target.name}`,
            };
            nextWallets = applyTxToWallets(nextWallets, tx, 1);
            nextTxs = [tx, ...nextTxs];
          }
          return {
            ...ws,
            wallets: nextWallets,
            transactions: nextTxs,
            buckets: ws.buckets.map((b) =>
              b.id === bucketId
                ? { ...b, balance: Math.max(0, b.balance - actualWithdraw), updatedAt: now }
                : b,
            ),
          };
        },
        dirty,
      );
    },
    [updateActiveWorkspace],
  );

  const allocateIncomeToBuckets = useCallback(
    (
      totalAmount: number,
      options?: { recordAsIncome?: boolean; walletId?: string; title?: string },
    ): number => {
      const cleanTotal = Math.round(Number(totalAmount) || 0);
      if (cleanTotal <= 0) return 0;
      const now = new Date().toISOString();
      let allocatedBuckets = 0;
      const dirty: FirestoreSectionName[] =
        options?.recordAsIncome && options?.walletId
          ? ['buckets', 'wallets', 'transactions']
          : ['buckets'];

      updateActiveWorkspace(
        (ws) => {
          const activeWithPct = ws.buckets.filter(
            (b) => typeof b.allocationPct === 'number' && b.allocationPct > 0,
          );
          if (activeWithPct.length === 0) return ws;
          allocatedBuckets = activeWithPct.length;

          const totalPct = activeWithPct.reduce((s, b) => s + (b.allocationPct || 0), 0);
          const scaleFactor = totalPct > 100 ? 100 / totalPct : 1;

          let nextWallets = ws.wallets;
          let nextTxs = ws.transactions;
          if (options?.recordAsIncome && options?.walletId) {
            const tx: TransactionItem = {
              id: `tx_alloc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              type: 'income',
              amount: cleanTotal,
              title: options.title?.trim() || 'Pemasukan (Dibagi Otomatis ke Kantong)',
              categoryId: 'cat_salary',
              walletId: options.walletId,
              date: getTodayYMD(),
              time: getCurrentTimeHM(),
              notes: `Dibagi otomatis ke ${activeWithPct.length} kantong sesuai persentase alokasi`,
            };
            nextWallets = applyTxToWallets(nextWallets, tx, 1);
            nextTxs = [tx, ...nextTxs];
          }

          return {
            ...ws,
            wallets: nextWallets,
            transactions: nextTxs,
            buckets: ws.buckets.map((b) => {
              if (!b.allocationPct || b.allocationPct <= 0) return b;
              const share = Math.round((cleanTotal * (b.allocationPct * scaleFactor)) / 100);
              if (share <= 0) return b;
              return {
                ...b,
                balance: b.balance + share,
                updatedAt: now,
              };
            }),
          };
        },
        dirty,
      );
      return allocatedBuckets;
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
      updateActiveWorkspace(
        (ws) =>
          processDueAutoDeposits({
            ...ws,
            autoDeposits: [...ws.autoDeposits, created],
          }),
        ['wallets', 'transactions', 'workspaces'],
      );
    },
    [updateActiveWorkspace],
  );

  const toggleAutoDeposit = useCallback(
    (ruleId: string) => {
      updateActiveWorkspace(
        (ws) =>
          processDueAutoDeposits({
            ...ws,
            autoDeposits: ws.autoDeposits.map((r) =>
              r.id === ruleId ? { ...r, enabled: !r.enabled } : r,
            ),
          }),
        ['wallets', 'transactions', 'workspaces'],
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
      updateActiveWorkspace(
        (ws) => {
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
        },
        ['wallets', 'transactions', 'workspaces'],
      );
    },
    [updateActiveWorkspace],
  );

  // Subscriptions (Langganan)
  const addSubscription = useCallback(
    (input: Omit<SubscriptionItem, 'id'>) => {
      const created: SubscriptionItem = {
        ...input,
        id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      };
      updateActiveWorkspace((ws) => ({
        ...ws,
        subscriptions: [created, ...ws.subscriptions],
      }));
    },
    [updateActiveWorkspace],
  );

  const toggleSubscriptionStatus = useCallback(
    (subId: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        subscriptions: ws.subscriptions.map((s) =>
          s.id === subId
            ? { ...s, status: s.status === 'active' ? 'paused' : 'active' }
            : s,
        ),
      }));
    },
    [updateActiveWorkspace],
  );

  const toggleSubscriptionReminder = useCallback(
    (subId: string) => {
      updateActiveWorkspace(
        (ws) => ({
          ...ws,
          subscriptions: ws.subscriptions.map((s) =>
            s.id === subId
              ? { ...s, remindBeforeDue: s.remindBeforeDue === false ? true : false }
              : s,
          ),
        }),
        ['workspaces'],
      );
    },
    [updateActiveWorkspace],
  );

  const deleteSubscription = useCallback(
    (subId: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        subscriptions: ws.subscriptions.filter((s) => s.id !== subId),
      }));
    },
    [updateActiveWorkspace],
  );

  const recordSubscriptionPayment = useCallback(
    (subId: string, walletId?: string) => {
      updateActiveWorkspace(
        (ws) => {
          const sub = ws.subscriptions.find((s) => s.id === subId);
          if (!sub || sub.amount <= 0) return ws;
          const targetWalletId = walletId || sub.walletId || ws.wallets[0]?.id;
          if (!targetWalletId) return ws;
          const now = new Date();
          const currentYM = toMonthKey(now.getFullYear(), now.getMonth());
          const tx: TransactionItem = {
            id: `tx_sub_${Date.now()}`,
            type: 'expense',
            amount: sub.amount,
            title: `Tagihan: ${sub.name}`,
            categoryId: sub.categoryId || 'cat_bills',
            walletId: targetWalletId,
            date: getTodayYMD(),
            time: getCurrentTimeHM(),
            notes: `${sub.label} · ${sub.cycle === 'yearly' ? 'Tahunan' : 'Bulanan'} (Lunas)`,
          };
          return {
            ...ws,
            wallets: applyTxToWallets(ws.wallets, tx, 1),
            transactions: [tx, ...ws.transactions],
            subscriptions: ws.subscriptions.map((s) =>
              s.id === subId ? { ...s, lastPaidMonth: currentYM } : s,
            ),
          };
        },
        ['wallets', 'transactions', 'workspaces'],
      );
    },
    [updateActiveWorkspace],
  );

  // Scheduled Recurring Transfers (Transfer Terjadwal)
  const addScheduledTransfer = useCallback(
    (input: Omit<ScheduledTransferRule, 'id' | 'lastProcessedMonth'>) => {
      const created: ScheduledTransferRule = {
        ...input,
        id: `stf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      };
      updateActiveWorkspace(
        (ws) =>
          processDueScheduledTransfers({
            ...ws,
            scheduledTransfers: [created, ...ws.scheduledTransfers],
          }),
        ['wallets', 'transactions', 'workspaces'],
      );
    },
    [updateActiveWorkspace],
  );

  const toggleScheduledTransfer = useCallback(
    (ruleId: string) => {
      updateActiveWorkspace(
        (ws) =>
          processDueScheduledTransfers({
            ...ws,
            scheduledTransfers: ws.scheduledTransfers.map((r) =>
              r.id === ruleId ? { ...r, enabled: !r.enabled } : r,
            ),
          }),
        ['wallets', 'transactions', 'workspaces'],
      );
    },
    [updateActiveWorkspace],
  );

  const deleteScheduledTransfer = useCallback(
    (ruleId: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        scheduledTransfers: ws.scheduledTransfers.filter((r) => r.id !== ruleId),
      }));
    },
    [updateActiveWorkspace],
  );

  const runScheduledTransferNow = useCallback(
    (ruleId: string) => {
      const now = new Date();
      const currentYM = toMonthKey(now.getFullYear(), now.getMonth());
      updateActiveWorkspace(
        (ws) => {
          const rule = ws.scheduledTransfers.find((r) => r.id === ruleId);
          if (!rule || rule.amount <= 0 || rule.fromWalletId === rule.toWalletId) return ws;
          const tx: TransactionItem = {
            id: `tx_stf_now_${Date.now()}`,
            type: 'transfer',
            amount: rule.amount,
            title: `${rule.title} (Transfer Rutin)`,
            categoryId: 'cat_bills',
            walletId: rule.fromWalletId,
            toWalletId: rule.toWalletId,
            date: getTodayYMD(),
            time: getCurrentTimeHM(),
            notes: rule.notes || `Eksekusi manual transfer rutin tgl ${rule.dayOfMonth}`,
            recordedBy: 'Transfer Rutin',
          };
          return {
            ...ws,
            wallets: applyTxToWallets(ws.wallets, tx, 1),
            transactions: [tx, ...ws.transactions],
            scheduledTransfers: ws.scheduledTransfers.map((r) =>
              r.id === ruleId ? { ...r, lastProcessedMonth: currentYM } : r,
            ),
          };
        },
        ['wallets', 'transactions', 'workspaces'],
      );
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
      updateActiveWorkspace(
        (ws) => {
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
        },
        ['wallets', 'transactions', 'workspaces'],
      );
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

  const toggleCreditCardReminder = useCallback(
    (cardId: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        creditCards: ws.creditCards.map((c) =>
          c.id === cardId ? { ...c, remindBeforeDue: !(c.remindBeforeDue !== false) } : c,
        ),
      }));
    },
    [updateActiveWorkspace],
  );

  const toggleCreditCardInNetWorth = useCallback(
    (cardId: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        creditCards: ws.creditCards.map((c) =>
          c.id === cardId ? { ...c, includeInNetWorth: !(c.includeInNetWorth !== false) } : c,
        ),
      }));
    },
    [updateActiveWorkspace],
  );

  const recordCreditCardAction = useCallback(
    (
      cardId: string,
      action: CreditCardActionKind,
      amount: number,
      title: string,
      walletId?: string,
      months?: number,
    ) => {
      if (amount <= 0) return;
      updateActiveWorkspace(
        (ws) => {
          const card = ws.creditCards.find((c) => c.id === cardId);
          if (!card) return ws;
          const now = new Date();
          const ym = toMonthKey(now.getFullYear(), now.getMonth());
          const today = getTodayYMD();
          const time = getCurrentTimeHM();
          let nextWallets = ws.wallets;
          let nextTxs = ws.transactions;
          let nextDebts = ws.debts;
          let nextUsage = card.currentUsage;
          let lastPaidMonth = card.lastPaidMonth;

          const entry = {
            id: `cch_${Date.now()}`,
            action,
            title: title.trim() || action,
            amount,
            date: today,
            walletId,
          };

          if (action === 'payment') {
            const paid = Math.min(amount, card.currentUsage);
            nextUsage = Math.max(0, card.currentUsage - paid);
            lastPaidMonth = ym;
            if (walletId) {
              const tx: TransactionItem = {
                id: `tx_cc_pay_${Date.now()}`,
                type: 'expense',
                amount: paid,
                title: title.trim() || `Bayar Tagihan ${card.name}`,
                categoryId: 'cat_bills',
                walletId,
                date: today,
                time,
                notes: `Pembayaran kartu kredit ${card.bank}`,
              };
              nextWallets = applyTxToWallets(nextWallets, tx, 1);
              nextTxs = [tx, ...nextTxs];
            }
          } else if (action === 'cashout') {
            nextUsage = card.currentUsage + amount;
            if (walletId) {
              const tx: TransactionItem = {
                id: `tx_cc_cash_${Date.now()}`,
                type: 'income',
                amount,
                title: title.trim() || `Pencairan ${card.name}`,
                categoryId: 'cat_freelance',
                walletId,
                date: today,
                time,
                notes: `Pencairan limit kartu kredit ${card.bank}`,
              };
              nextWallets = applyTxToWallets(nextWallets, tx, 1);
              nextTxs = [tx, ...nextTxs];
            }
          } else if (action === 'refund') {
            nextUsage = Math.max(0, card.currentUsage - amount);
            if (walletId) {
              const tx: TransactionItem = {
                id: `tx_cc_ref_${Date.now()}`,
                type: 'income',
                amount,
                title: title.trim() || `Refund ${card.name}`,
                categoryId: 'cat_gift',
                walletId,
                date: today,
                time,
                notes: `Pengembalian dana kartu kredit ${card.bank}`,
              };
              nextWallets = applyTxToWallets(nextWallets, tx, 1);
              nextTxs = [tx, ...nextTxs];
            }
          } else if (action === 'admin_fee' || action === 'expense') {
            nextUsage = card.currentUsage + amount;
          } else if (action === 'installment') {
            const tenor = Math.max(2, months || 6);
            const monthly = Math.ceil(amount / tenor);
            nextUsage = Math.max(0, card.currentUsage - amount);
            nextDebts = [
              {
                id: `dbt_cc_${Date.now()}`,
                kind: 'debt',
                counterparty: card.bank,
                title: title.trim() || `Cicilan ${card.name} (${tenor}x)`,
                totalAmount: amount,
                remainingAmount: amount,
                monthlyInstallment: monthly,
                dueDate: `${ym}-${String(Math.min(28, card.dueDay)).padStart(2, '0')}`,
                notes: `Dikonversi dari tagihan ${card.name}`,
                includedInNetWorth: true,
              },
              ...nextDebts,
            ];
          }

          return {
            ...ws,
            wallets: nextWallets,
            transactions: nextTxs,
            debts: nextDebts,
            creditCards: ws.creditCards.map((c) =>
              c.id === cardId
                ? {
                    ...c,
                    currentUsage: nextUsage,
                    lastPaidMonth,
                    history: [entry, ...(c.history || [])].slice(0, 40),
                  }
                : c,
            ),
          };
        },
        ['wallets', 'transactions', 'workspaces'],
      );
    },
    [updateActiveWorkspace],
  );

  // Quick 1-Tap Templates
  const addQuickTemplate = useCallback(
    (input: Omit<QuickTemplateItem, 'id'>) => {
      const created: QuickTemplateItem = {
        ...input,
        id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      };
      updateActiveWorkspace((ws) => ({
        ...ws,
        quickTemplates: [created, ...(ws.quickTemplates || [])],
      }));
    },
    [updateActiveWorkspace],
  );

  const deleteQuickTemplate = useCallback(
    (tplId: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        quickTemplates: (ws.quickTemplates || []).filter((t) => t.id !== tplId),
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
    (debtId: string, amount: number, walletId?: string, date?: string, customNote?: string) => {
      if (amount <= 0) return;
      const recorder = workspace.activeMemberName || rootRef.current.userName || 'Kamu';
      updateActiveWorkspace(
        (ws) => {
          const target = ws.debts.find((d) => d.id === debtId);
          if (!target) return ws;
          const applied = Math.min(amount, target.remainingAmount);
          let nextWallets = ws.wallets;
          let nextTxs = ws.transactions;
          if (walletId) {
            const isReceivable = target.kind === 'receivable';
            const tx: TransactionItem = {
              id: `tx_dbt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              // Receivable repayment is NOT counted as monthly Income — it converts receivable asset back to cash.
              type: isReceivable ? 'receivable_payment' : 'expense',
              amount: applied,
              title: isReceivable
                ? `Pelunasan Piutang: ${target.counterparty}`
                : `Cicilan Utang: ${target.title}`,
              categoryId: isReceivable ? 'receivable_payment' : 'cat_bills',
              walletId,
              date: date || getTodayYMD(),
              time: getCurrentTimeHM(),
              notes:
                customNote?.trim() ||
                (isReceivable
                  ? `${target.title} · Pihak: ${target.counterparty}`
                  : `Pihak terkait: ${target.counterparty}`),
              debtId: target.id,
              counterparty: target.counterparty,
              recordedBy: recorder,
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
        },
        ['wallets', 'transactions', 'workspaces'],
      );
    },
    [updateActiveWorkspace, workspace.activeMemberName],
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

  const toggleDebtInNetWorth = useCallback(
    (debtId: string) => {
      updateActiveWorkspace((ws) => ({
        ...ws,
        debts: ws.debts.map((d) => {
          if (d.id !== debtId) return d;
          const currentlyIncluded = d.includedInNetWorth !== false;
          return { ...d, includedInNetWorth: !currentlyIncluded };
        }),
      }));
    },
    [updateActiveWorkspace],
  );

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
      app: 'Mucuw Personal Finance Tracker',
      version: 2,
      uid: activeGmailRef.current?.uid || '',
      email: activeGmailRef.current?.email || '',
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

  const importBackupJson = useCallback(
    (rawJson: string): { ok: boolean; message: string } => {
      try {
        const parsed = JSON.parse(rawJson);
        const incoming = (parsed?.root || parsed) as Partial<TrackerRootState>;
        if (!incoming || !Array.isArray(incoming.workspaces) || incoming.workspaces.length === 0) {
          return { ok: false, message: 'Format file JSON tidak dikenali.' };
        }
        const normalizedWorkspaces = incoming.workspaces.map((w, idx) =>
          normalizeWorkspace(w, w?.id || `ws_${idx + 1}`, w?.name || `Ruang ${idx + 1}`),
        );
        commitRootChange(
          () => ({
            userName: (incoming.userName || activeGmailRef.current?.name || 'Teman Hemat').slice(
              0,
              60,
            ),
            darkMode: Boolean(incoming.darkMode),
            simpleMode: Boolean(incoming.simpleMode),
            language: incoming.language === 'en' ? 'en' : 'id',
            businessMode: Boolean(incoming.businessMode),
            activeWorkspaceId: normalizedWorkspaces.some((w) => w.id === incoming.activeWorkspaceId)
              ? (incoming.activeWorkspaceId as string)
              : normalizedWorkspaces[0].id,
            customCategories: Array.isArray(incoming.customCategories)
              ? incoming.customCategories
              : [],
            widgetSettings: incoming.widgetSettings
              ? { ...createDefaultWidgetSettings(), ...incoming.widgetSettings }
              : createDefaultWidgetSettings(),
            workspaces: normalizedWorkspaces,
          }),
          [
            'profileSettings',
            'wallets',
            'transactions',
            'buckets',
            'categories',
            'widgetSettings',
            'workspaces',
          ],
        );
        return {
          ok: true,
          message: 'Data backup berhasil dipulihkan & disinkronkan ke Cloud Firestore.',
        };
      } catch {
        return { ok: false, message: 'Gagal membaca file JSON. Pastikan isi file valid.' };
      }
    },
    [commitRootChange],
  );

  const exportTransactionsCsv = useCallback(() => {
    const ws =
      rootRef.current.workspaces.find((w) => w.id === rootRef.current.activeWorkspaceId) ||
      rootRef.current.workspaces[0];
    const allCats = [...DEFAULT_CATEGORIES, ...rootRef.current.customCategories];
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
        allCats.find((c) => c.id === t.categoryId)?.name ||
        (t.type === 'transfer'
          ? 'Transfer'
          : t.type === 'receivable'
            ? 'Piutang'
            : t.type === 'receivable_payment'
              ? 'Bayar Piutang'
              : 'Lainnya');
      const wal = ws.wallets.find((w) => w.id === t.walletId)?.name || '-';
      const tipe =
        t.type === 'income'
          ? 'Pemasukan'
          : t.type === 'expense'
            ? 'Pengeluaran'
            : t.type === 'receivable'
              ? 'Piutang'
              : t.type === 'receivable_payment'
                ? 'Pelunasan Piutang'
                : 'Transfer';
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
    updateActiveWorkspace(
      (ws) => createEmptyWorkspace(ws.id, ws.name),
      ['wallets', 'transactions', 'buckets', 'workspaces'],
    );
  }, [updateActiveWorkspace]);

  // Derived Real-Time Totals & Alerts
  const derived = useMemo(() => {
    const totalWalletBalance = workspace.wallets.reduce((sum, w) => sum + w.balance, 0);
    const totalInvestmentValue = workspace.investments.reduce((sum, i) => sum + i.currentValue, 0);
    const totalPhysicalAssets = workspace.physicalAssets.reduce(
      (sum, a) => sum + a.estimatedValue,
      0,
    );
    const totalCreditCardDebt = workspace.creditCards
      .filter((c) => c.includeInNetWorth !== false)
      .reduce((sum, c) => sum + c.currentUsage, 0);
    const totalActiveDebt = workspace.debts
      .filter((d) => d.kind === 'debt')
      .reduce((sum, d) => sum + d.remainingAmount, 0);
    const totalReceivables = workspace.debts
      .filter((d) => d.kind === 'receivable')
      .reduce((sum, d) => sum + d.remainingAmount, 0);

    const includedDebtTotal = workspace.debts
      .filter((d) => d.kind === 'debt' && d.remainingAmount > 0 && d.includedInNetWorth !== false)
      .reduce((sum, d) => sum + d.remainingAmount, 0);
    const includedReceivableTotal = workspace.debts
      .filter(
        (d) =>
          d.kind === 'receivable' && d.remainingAmount > 0 && d.includedInNetWorth !== false,
      )
      .reduce((sum, d) => sum + d.remainingAmount, 0);

    const grossAssets =
      totalWalletBalance +
      totalInvestmentValue +
      totalPhysicalAssets +
      includedReceivableTotal;
    const totalLiabilities = includedDebtTotal + totalCreditCardDebt;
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
      const catName = categories.find((c) => c.id === b.categoryId)?.name || 'Kategori';
      if (pct >= 100) {
        alerts.push({
          id: `notif_bdg_${b.id}`,
          title: `Anggaran ${catName} terlewati`,
          description: `Pengeluaran ${formatRupiah(spent, false, true)} melebihi batas ${formatRupiah(b.limitAmount, false, true)}.`,
          severity: 'danger',
        });
      } else if (pct >= 80) {
        alerts.push({
          id: `notif_bdg_${b.id}`,
          title: `Anggaran ${catName} hampir penuh (${Math.round(pct)}%)`,
          description: `Terpakai ${formatRupiah(spent, false, true)} dari ${formatRupiah(b.limitAmount, false, true)}.`,
          severity: 'warning',
        });
      }
    });

    workspace.creditCards.forEach((cc) => {
      if (cc.currentUsage > 0 && cc.remindBeforeDue !== false) {
        const todayDate = now.getDate();
        const daysLeft =
          cc.dueDay >= todayDate
            ? cc.dueDay - todayDate
            : new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - todayDate + cc.dueDay;
        alerts.push({
          id: `notif_cc_${cc.id}`,
          title:
            daysLeft <= 3
              ? `Segera jatuh tempo! ${cc.name} (H-${daysLeft})`
              : `Tagihan ${cc.name} jatuh tempo tgl ${cc.dueDay}`,
          description: `Pemakaian aktif sebesar ${formatRupiah(cc.currentUsage, false, true)}.`,
          severity: daysLeft <= 3 ? 'danger' : 'warning',
        });
      }
    });

    getDueSoonBills(workspace.subscriptions, now, 3).forEach(({ sub, daysLeft, dueDateLabel }) => {
      alerts.push({
        id: `notif_bill_${sub.id}`,
        title:
          daysLeft === 0
            ? `Jatuh tempo hari ini! ${sub.name}`
            : `Pengingat ${sub.name} (${dueDateLabel})`,
        description: `Tagihan rutin ${formatRupiah(sub.amount, false, true)} belum ditandai lunas bulan ini.`,
        severity: daysLeft === 0 ? 'danger' : 'warning',
      });
    });

    // H-3 (and overdue) reminders for unpaid Receivables (Piutang) with dueDate
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    workspace.debts
      .filter((d) => d.kind === 'receivable' && d.remainingAmount > 0 && Boolean(d.dueDate))
      .forEach((d) => {
        const [y, m, day] = d.dueDate.split('-').map(Number);
        if (!y || !m || !day) return;
        const dueMs = new Date(y, m - 1, day).getTime();
        const daysLeft = Math.round((dueMs - todayMidnight) / 86400000);
        if (daysLeft <= 3) {
          alerts.push({
            id: `notif_rec_${d.id}`,
            title:
              daysLeft < 0
                ? `Piutang lewat jatuh tempo! ${d.counterparty}`
                : daysLeft === 0
                  ? `Piutang jatuh tempo hari ini! ${d.counterparty}`
                  : `Pengingat Piutang ${d.counterparty} (H-${daysLeft})`,
            description: `${d.title} · Sisa ${formatRupiah(d.remainingAmount, false, true)}.`,
            severity: daysLeft <= 0 ? 'danger' : 'warning',
          });
        }
      });

    const totalBucketBalance = (workspace.buckets || []).reduce((sum, b) => sum + b.balance, 0);
    const totalBucketAllocationPct =
      Math.round(
        (workspace.buckets || []).reduce((sum, b) => sum + (b.allocationPct || 0), 0) * 10,
      ) / 10;
    const unallocatedWalletBalance = totalWalletBalance - totalBucketBalance;

    return {
      totalWalletBalance,
      totalBucketBalance,
      totalBucketAllocationPct,
      unallocatedWalletBalance,
      totalInvestmentValue,
      totalPhysicalAssets,
      totalCreditCardDebt,
      totalActiveDebt,
      totalReceivables,
      includedDebtTotal,
      includedReceivableTotal,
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
  }, [categories, workspace]);

  return {
    firebaseConfigured: firebaseState.configured,
    firebaseSource: firebaseState.source,
    refreshFirebaseConfig,
    authLoading,
    syncLoading,
    syncStatus,
    lastSyncedAt,
    syncError,
    forceSyncToCloud,
    activeGmail,
    logoutGmail,
    root,
    workspace,
    categories,
    derived,
    toggleDarkMode,
    toggleSimpleMode,
    setSimpleMode,
    setLanguage,
    toggleBusinessMode,
    setUserName,
    switchWorkspace,
    createWorkspace,
    addCustomCategory,
    deleteCustomCategory,
    updateWidgetSettings,
    addWallet,
    updateWallet,
    deleteWallet,
    toggleWalletEditLock,
    addTransaction,
    addTransactionsBatch,
    updateTransaction,
    deleteTransaction,
    upsertBudget,
    deleteBudget,
    addGoal,
    topUpGoal,
    deleteGoal,
    addBucket,
    addBucketsFromTemplates,
    updateBucket,
    deleteBucket,
    depositToBucket,
    withdrawFromBucket,
    allocateIncomeToBuckets,
    addAutoDeposit,
    toggleAutoDeposit,
    deleteAutoDeposit,
    runAutoDepositNow,
    addSubscription,
    toggleSubscriptionStatus,
    toggleSubscriptionReminder,
    deleteSubscription,
    recordSubscriptionPayment,
    addScheduledTransfer,
    toggleScheduledTransfer,
    deleteScheduledTransfer,
    runScheduledTransferNow,
    addInvestment,
    updateInvestmentValue,
    deleteInvestment,
    addPhysicalAsset,
    deletePhysicalAsset,
    addCreditCard,
    payCreditCard,
    deleteCreditCard,
    toggleCreditCardReminder,
    toggleCreditCardInNetWorth,
    recordCreditCardAction,
    addQuickTemplate,
    deleteQuickTemplate,
    addDebtRecord,
    payDebtInstallment,
    deleteDebtRecord,
    toggleIncludeDebtInNetWorth,
    toggleDebtInNetWorth,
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
