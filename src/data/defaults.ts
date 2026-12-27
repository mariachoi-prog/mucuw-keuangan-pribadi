import {
  CategoryItem,
  CommunityPost,
  FeatureVoteItem,
  WidgetSettings,
  WorkspaceData,
} from '../types/tracker';

export function createDefaultWidgetSettings(): WidgetSettings {
  return {
    enabled: true,
    title: 'Dompet Mucuw',
    subtitle: 'Ringkasan Saldo Real-Time',
    style: 'pastel',
    accentColor: 'blue',
    showBalance: true,
    showQuickActions: true,
    updatedAt: new Date().toISOString(),
  };
}

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  {
    id: 'cat_food',
    name: 'Makan & Minum',
    type: 'expense',
    icon: 'utensils',
    emoji: '🍔',
    colorClass: 'text-amber-700 dark:text-amber-300',
    bgClass: 'bg-amber-50 dark:bg-amber-950/50',
  },
  {
    id: 'cat_transport',
    name: 'Transportasi',
    type: 'expense',
    icon: 'car',
    emoji: '🛵',
    colorClass: 'text-sky-700 dark:text-sky-300',
    bgClass: 'bg-sky-50 dark:bg-sky-950/50',
  },
  {
    id: 'cat_shopping',
    name: 'Belanja',
    type: 'expense',
    icon: 'shopping-bag',
    emoji: '🛍️',
    colorClass: 'text-pink-700 dark:text-pink-300',
    bgClass: 'bg-pink-50 dark:bg-pink-950/50',
  },
  {
    id: 'cat_bills',
    name: 'Tagihan & Utilitas',
    type: 'expense',
    icon: 'zap',
    emoji: '⚡',
    colorClass: 'text-purple-700 dark:text-purple-300',
    bgClass: 'bg-purple-50 dark:bg-purple-950/50',
  },
  {
    id: 'cat_health',
    name: 'Kesehatan',
    type: 'expense',
    icon: 'heart',
    emoji: '💊',
    colorClass: 'text-rose-700 dark:text-rose-300',
    bgClass: 'bg-rose-50 dark:bg-rose-950/50',
  },
  {
    id: 'cat_fun',
    name: 'Hiburan',
    type: 'expense',
    icon: 'gamepad',
    emoji: '🎮',
    colorClass: 'text-indigo-700 dark:text-indigo-300',
    bgClass: 'bg-indigo-50 dark:bg-indigo-950/50',
  },
  {
    id: 'cat_edu',
    name: 'Pendidikan',
    type: 'expense',
    icon: 'graduation-cap',
    emoji: '📚',
    colorClass: 'text-teal-700 dark:text-teal-300',
    bgClass: 'bg-teal-50 dark:bg-teal-950/50',
  },
  {
    id: 'cat_home',
    name: 'Rumah Tangga',
    type: 'expense',
    icon: 'home',
    emoji: '🏠',
    colorClass: 'text-emerald-700 dark:text-emerald-300',
    bgClass: 'bg-emerald-50 dark:bg-emerald-950/50',
  },
  {
    id: 'cat_salary',
    name: 'Gaji & Tunjangan',
    type: 'income',
    icon: 'wallet',
    emoji: '💰',
    colorClass: 'text-emerald-700 dark:text-emerald-300',
    bgClass: 'bg-emerald-50 dark:bg-emerald-950/50',
  },
  {
    id: 'cat_freelance',
    name: 'Usaha & Freelance',
    type: 'income',
    icon: 'briefcase',
    emoji: '💼',
    colorClass: 'text-blue-700 dark:text-blue-300',
    bgClass: 'bg-blue-50 dark:bg-blue-950/50',
  },
  {
    id: 'cat_invest_return',
    name: 'Dividen & Imbal Hasil',
    type: 'income',
    icon: 'trending-up',
    emoji: '📈',
    colorClass: 'text-amber-700 dark:text-amber-300',
    bgClass: 'bg-amber-50 dark:bg-amber-950/50',
  },
  {
    id: 'cat_gift',
    name: 'Hadiah & Bonus',
    type: 'income',
    icon: 'gift',
    emoji: '🎁',
    colorClass: 'text-pink-700 dark:text-pink-300',
    bgClass: 'bg-pink-50 dark:bg-pink-950/50',
  },
];

export const WALLET_PRESETS = [
  { name: "Livin' by Mandiri", institution: 'Bank Mandiri', group: 'bank' as const },
  { name: 'blu by BCA', institution: 'BCA Digital', group: 'digital_bank' as const },
  { name: 'SeaBank', institution: 'SeaBank Indonesia', group: 'digital_bank' as const },
  { name: 'BCA', institution: 'Bank Central Asia', group: 'bank' as const },
  { name: 'BRI', institution: 'Bank BRI', group: 'bank' as const },
  { name: 'Bank Jago', institution: 'Bank Jago', group: 'digital_bank' as const },
  { name: 'GoPay', institution: 'GoPay', group: 'ewallet' as const },
  { name: 'DANA', institution: 'DANA', group: 'ewallet' as const },
  { name: 'OVO', institution: 'OVO', group: 'ewallet' as const },
  { name: 'ShopeePay', institution: 'ShopeePay', group: 'ewallet' as const },
  { name: 'Flazz BCA', institution: 'BCA E-Money', group: 'emoney' as const },
  { name: 'e-Money Mandiri', institution: 'Mandiri E-Money', group: 'emoney' as const },
  { name: 'TapCash BNI', institution: 'BNI E-Money', group: 'emoney' as const },
  { name: 'Brizzi BRI', institution: 'BRI E-Money', group: 'emoney' as const },
  { name: 'Cash (Tunai)', institution: 'Uang Tunai', group: 'cash' as const },
];

export const FINANCE_QUOTES = [
  {
    quote:
      'Jangan menabung apa yang tersisa setelah membelanjakan, tetapi belanjakanlah apa yang tersisa setelah menabung.',
    author: 'Warren Buffett',
  },
  {
    quote:
      'Anggaran bukan untuk membatasi kebebasanmu, melainkan memberi izin pada dirimu untuk menikmati uang tanpa rasa bersalah.',
    author: 'Prinsip Keuangan Bijak',
  },
  {
    quote:
      'Kebocoran kecil di dompet harian bisa menenggelamkan rencana besar jika tidak pernah dicatat.',
    author: 'Benjamin Franklin (Adaptasi)',
  },
  {
    quote:
      'Dana darurat yang rapi membuatmu bisa tidur nyenyak saat keadaan tak terduga datang.',
    author: 'Panduan Perencanaan Keuangan',
  },
];

export const STARTER_COMMUNITY_POSTS: CommunityPost[] = [
  {
    id: 'post_pinned_1',
    channel: 'global',
    author: 'Raka Pratama',
    level: 7,
    badgeTitle: 'Petani Hemat',
    content:
      'Tips sederhana bulan ini: pisahkan rekening gaji dan rekening belanja harian lewat fitur Transfer Antar Rekening. Pengeluaran kopi dan jajan langsung jauh lebih terkontrol.',
    createdAt: 'Disematkan · Tips Mingguan',
    likes: 28,
    pinned: true,
    comments: [
      {
        id: 'cmt_1',
        author: 'Nadia Kusuma',
        level: 4,
        text: 'Setuju banget! Aku pisah di Bank Digital khusus jajan biar saldo utama aman.',
        createdAt: '2 jam lalu',
      },
    ],
  },
  {
    id: 'post_global_2',
    channel: 'global',
    author: 'Siti Rahma',
    level: 5,
    badgeTitle: 'Kolektor Dana Darurat',
    content:
      'Akhirnya bulan ini dana darurat tembus 3x pengeluaran bulanan setelah rutin catat pengeluaran kecil setiap malam sebelum tidur.',
    createdAt: '3 jam lalu',
    likes: 19,
    comments: [],
  },
  {
    id: 'post_news_1',
    channel: 'berita',
    author: 'Redaksi Finansial',
    level: 10,
    badgeTitle: 'Kurator Edukasi',
    content:
      'Aturan 50/30/20 tetap relevan sebagai patokan awal: maksimal 50% kebutuhan pokok, 30% gaya hidup, dan minimal 20% dialokasikan untuk tabungan atau pelunasan utang.',
    createdAt: 'Edukasi · Hari Ini',
    likes: 42,
    pinned: true,
    comments: [],
  },
  {
    id: 'post_news_2',
    channel: 'berita',
    author: 'Redaksi Finansial',
    level: 10,
    badgeTitle: 'Kurator Edukasi',
    content:
      'Evaluasi tagihan kartu kredit dan cicilan setiap tanggal 25 membantu menjaga rasio utang terhadap aset tetap berada di zona aman di bawah 35%.',
    createdAt: 'Edukasi · Kemarin',
    likes: 15,
    comments: [],
  },
];

export const STARTER_FEATURE_REQUESTS: FeatureVoteItem[] = [
  {
    id: 'feat_1',
    title: 'Pengingat Tagihan Listrik & Internet Otomatis',
    description: 'Notifikasi H-3 sebelum tanggal jatuh tempo tagihan rutin bulanan.',
    author: 'Raka Pratama',
    votes: 34,
    votedByMe: false,
  },
  {
    id: 'feat_2',
    title: 'Mode Split Bill dengan Teman via Scan Struk',
    description: 'Bagi rata item struk makan bareng langsung dari hasil scan AI.',
    author: 'Nadia Kusuma',
    votes: 29,
    votedByMe: false,
  },
  {
    id: 'feat_3',
    title: 'Grafik Tren Kekayaan Bersih Tahunan',
    description: 'Lihat grafik pertumbuhan aset vs utang per bulan selama 12 bulan terakhir.',
    author: 'Dimas Wijaya',
    votes: 21,
    votedByMe: false,
  },
];

export function createEmptyWorkspace(id: string, name: string): WorkspaceData {
  return {
    id,
    name,
    wallets: [],
    walletHistory: [],
    walletEditLocked: false,
    transactions: [],
    budgets: [],
    goals: [],
    autoDeposits: [],
    subscriptions: [],
    scheduledTransfers: [],
    investments: [],
    physicalAssets: [],
    creditCards: [],
    debts: [],
    includeDebtInNetWorth: true,
    onboardingDismissed: false,
    onboardingManualSteps: [],
    roadmapManualSteps: [],
    paydayDay: null,
    challengeJoined: false,
    challengeCheckIns: [],
    challengeCoins: 0,
    communityPosts: STARTER_COMMUNITY_POSTS,
    featureRequests: STARTER_FEATURE_REQUESTS,
    householdMembers: [
      { id: 'mem_owner', name: 'Kamu', role: 'Pemilik' },
    ],
    activeMemberName: 'Kamu',
  };
}
