export type MainTab =
  | 'beranda'
  | 'transaksi'
  | 'rencana'
  | 'komunitas'
  | 'profil'
  | 'kesehatan'
  | 'lainnya';

export type WealthChapter =
  | 'bulan-ini'
  | 'rekening'
  | 'investasi'
  | 'aset'
  | 'kartu-kredit'
  | 'utang';

export type WalletGroup = 'bank' | 'digital_bank' | 'ewallet' | 'emoney' | 'cash';

export interface GmailAccountProfile {
  uid?: string;
  email: string;
  name: string;
  avatarUrl?: string;
  provider?: 'google' | 'password';
  lastLoginAt: string;
}

export interface WalletAccount {
  id: string;
  name: string;
  institution: string;
  group: WalletGroup;
  balance: number;
  updatedAt: string;
}

export interface WalletHistoryEntry {
  id: string;
  walletId: string;
  walletName: string;
  previousBalance: number;
  newBalance: number;
  note: string;
  timestamp: string;
}

export type TransactionType =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'receivable'
  | 'receivable_payment';

export type CategoryIconKey =
  | 'utensils'
  | 'car'
  | 'shopping-bag'
  | 'zap'
  | 'heart'
  | 'gamepad'
  | 'graduation-cap'
  | 'wallet'
  | 'briefcase'
  | 'trending-up'
  | 'home'
  | 'gift'
  | 'repeat';

export interface CategoryItem {
  id: string;
  name: string;
  type: 'expense' | 'income';
  icon: CategoryIconKey;
  emoji?: string;
  isCustom?: boolean;
  colorClass: string;
  bgClass: string;
}

export interface WidgetSettings {
  enabled: boolean;
  title: string;
  subtitle: string;
  style: 'glass' | 'pastel' | 'minimal';
  accentColor: 'blue' | 'purple' | 'emerald' | 'pink';
  showBalance: boolean;
  showQuickActions: boolean;
  imageDataUrl?: string;
  updatedAt: string;
}

export interface ReceiptLineItem {
  name: string;
  qty?: number;
  price: number;
}

export interface TransactionItem {
  id: string;
  type: TransactionType;
  amount: number;
  title: string;
  categoryId: string;
  walletId: string;
  toWalletId?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  notes?: string;
  items?: ReceiptLineItem[];
  recordedBy?: string;
  updatedBy?: string;
  debtId?: string;
  counterparty?: string;
  dueDate?: string; // YYYY-MM-DD (optional due date for receivables)
}

export interface BudgetLimit {
  id: string;
  categoryId: string;
  limitAmount: number;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  accent: 'blue' | 'purple' | 'pink' | 'emerald' | 'amber';
}

export type BucketGroup = 'rutin' | 'masa_depan' | 'gaya_hidup' | 'khusus';

export type BucketAccent = 'sky' | 'pink' | 'purple' | 'emerald' | 'amber' | 'indigo';

export interface FinanceBucket {
  id: string;
  name: string;
  emoji: string;
  group: BucketGroup;
  balance: number;
  targetAmount?: number;
  allocationPct?: number;
  accent: BucketAccent;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AutoDepositRule {
  id: string;
  title: string;
  amount: number;
  dayOfMonth: number; // 1 - 31
  walletId: string;
  categoryId: string;
  enabled: boolean;
  lastProcessedMonth?: string; // YYYY-MM
}

export interface SubscriptionItem {
  id: string;
  name: string;
  amount: number;
  cycle: 'monthly' | 'yearly';
  billingDay: number; // 1 - 31
  billingMonth?: number; // 1 - 12 (for yearly)
  categoryId: string;
  walletId?: string;
  label: string; // e.g., #Hiburan, #Kerja, #Rumah
  status: 'active' | 'paused';
  remindBeforeDue?: boolean;
  lastPaidMonth?: string; // YYYY-MM
  notes?: string;
}

export interface ScheduledTransferRule {
  id: string;
  title: string;
  amount: number;
  dayOfMonth: number; // 1 - 31
  fromWalletId: string;
  toWalletId: string;
  enabled: boolean;
  lastProcessedMonth?: string; // YYYY-MM
  notes?: string;
}

export type InvestmentKind = 'saham' | 'emas' | 'kripto' | 'reksadana';

export interface InvestmentHolding {
  id: string;
  kind: InvestmentKind;
  name: string;
  platform: string;
  buyValue: number;
  currentValue: number;
  unitsLabel: string;
}

export type PhysicalAssetKind = 'kendaraan' | 'properti' | 'elektronik' | 'koleksi';

export interface PhysicalAsset {
  id: string;
  kind: PhysicalAssetKind;
  name: string;
  estimatedValue: number;
  notes?: string;
}

export type CreditCardActionKind =
  | 'payment'
  | 'cashout'
  | 'admin_fee'
  | 'refund'
  | 'expense'
  | 'installment';

export interface CreditCardHistoryEntry {
  id: string;
  action: CreditCardActionKind;
  title: string;
  amount: number;
  date: string;
  walletId?: string;
}

export interface CreditCardAccount {
  id: string;
  name: string;
  bank: string;
  creditLimit: number;
  currentUsage: number;
  dueDay: number; // 1 - 31
  lastPaidMonth?: string;
  remindBeforeDue?: boolean;
  includeInNetWorth?: boolean;
  history?: CreditCardHistoryEntry[];
}

export interface QuickTemplateItem {
  id: string;
  title: string;
  type: 'expense' | 'income';
  amount: number;
  categoryId: string;
  walletId?: string;
}

export interface DebtRecord {
  id: string;
  kind: 'debt' | 'receivable';
  counterparty: string;
  title: string;
  totalAmount: number;
  remainingAmount: number;
  monthlyInstallment: number;
  dueDate: string;
  notes?: string;
  includedInNetWorth?: boolean;
}

export interface CommunityComment {
  id: string;
  author: string;
  level: number;
  text: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  channel: 'global' | 'keluarga' | 'berita';
  author: string;
  level: number;
  badgeTitle: string;
  content: string;
  createdAt: string;
  likes: number;
  likedByMe?: boolean;
  pinned?: boolean;
  comments: CommunityComment[];
}

export interface FeatureVoteItem {
  id: string;
  title: string;
  description: string;
  author: string;
  votes: number;
  votedByMe?: boolean;
}

export interface HouseholdMember {
  id: string;
  name: string;
  role: 'Pemilik' | 'Pasangan' | 'Anggota';
  email?: string;
}

export interface WorkspaceData {
  id: string;
  name: string;
  wallets: WalletAccount[];
  walletHistory: WalletHistoryEntry[];
  walletEditLocked: boolean;
  transactions: TransactionItem[];
  budgets: BudgetLimit[];
  goals: SavingsGoal[];
  buckets: FinanceBucket[];
  autoDeposits: AutoDepositRule[];
  subscriptions: SubscriptionItem[];
  scheduledTransfers: ScheduledTransferRule[];
  investments: InvestmentHolding[];
  physicalAssets: PhysicalAsset[];
  creditCards: CreditCardAccount[];
  debts: DebtRecord[];
  quickTemplates?: QuickTemplateItem[];
  includeDebtInNetWorth: boolean;
  onboardingDismissed: boolean;
  onboardingManualSteps: string[];
  roadmapManualSteps: string[];
  paydayDay: number | null;
  challengeJoined: boolean;
  challengeCheckIns: string[]; // YYYY-MM-DD
  challengeCoins: number;
  communityPosts: CommunityPost[];
  featureRequests: FeatureVoteItem[];
  householdMembers: HouseholdMember[];
  activeMemberName: string;
}

export interface TrackerRootState {
  userName: string;
  darkMode: boolean;
  simpleMode: boolean;
  language: 'id' | 'en';
  businessMode: boolean;
  activeWorkspaceId: string;
  customCategories: CategoryItem[];
  widgetSettings: WidgetSettings;
  workspaces: WorkspaceData[];
}
