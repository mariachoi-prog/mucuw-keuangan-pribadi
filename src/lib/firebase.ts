import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  Firestore,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  getFirestore,
  onSnapshot,
  QuerySnapshot,
  setDoc,
  Unsubscribe,
  writeBatch,
} from 'firebase/firestore';
import { createDefaultWidgetSettings, createEmptyWorkspace } from '../data/defaults';
import {
  CategoryItem,
  FinanceBucket,
  TransactionItem,
  WalletAccount,
  WalletHistoryEntry,
  WidgetSettings,
  WorkspaceData,
} from '../types/tracker';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  databaseURL?: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export const DEFAULT_FIREBASE_CONFIG: FirebaseWebConfig = {
  apiKey: 'AIzaSyCnYWutkNVzVfac5N1bE_tuCDDM3vCXDFo',
  authDomain: 'mucuw-keuangan-pribadi.firebaseapp.com',
  databaseURL: 'https://mucuw-keuangan-pribadi-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'mucuw-keuangan-pribadi',
  storageBucket: 'mucuw-keuangan-pribadi.firebasestorage.app',
  messagingSenderId: '1075003604513',
  appId: '1:1075003604513:web:0ca8f81b84fe8effa46d60',
};

export const FIREBASE_CONFIG_STORAGE_KEY = 'kuang_firebase_config_v1';

export type FirebaseConfigSource = 'local' | 'env' | 'default' | 'none';

export function getEnvFirebaseConfig(): FirebaseWebConfig | null {
  const apiKey = (import.meta.env.VITE_FIREBASE_API_KEY || '').trim();
  const authDomain = (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
  const databaseURL = (import.meta.env.VITE_FIREBASE_DATABASE_URL || '').trim();
  const projectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  const storageBucket = (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '').trim();
  const messagingSenderId = (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim();
  const appId = (import.meta.env.VITE_FIREBASE_APP_ID || '').trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    ...(databaseURL ? { databaseURL } : {}),
    projectId,
    storageBucket: storageBucket || `${projectId}.firebasestorage.app`,
    messagingSenderId,
    appId,
  };
}

export function getStoredFirebaseConfig(): FirebaseWebConfig | null {
  try {
    const raw = window.localStorage.getItem(FIREBASE_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseWebConfig>;
    if (!parsed.apiKey || !parsed.authDomain || !parsed.projectId || !parsed.appId) {
      return null;
    }
    const dbUrl = typeof parsed.databaseURL === 'string' ? parsed.databaseURL.trim() : '';
    return {
      apiKey: parsed.apiKey.trim(),
      authDomain: parsed.authDomain.trim(),
      ...(dbUrl ? { databaseURL: dbUrl } : {}),
      projectId: parsed.projectId.trim(),
      storageBucket: (parsed.storageBucket || `${parsed.projectId}.firebasestorage.app`).trim(),
      messagingSenderId: (parsed.messagingSenderId || '').trim(),
      appId: parsed.appId.trim(),
    };
  } catch {
    return null;
  }
}

export function getEffectiveFirebaseConfig(): {
  config: FirebaseWebConfig | null;
  source: FirebaseConfigSource;
} {
  const local = getStoredFirebaseConfig();
  if (local) return { config: local, source: 'local' };
  const env = getEnvFirebaseConfig();
  if (env) return { config: env, source: 'env' };
  return { config: DEFAULT_FIREBASE_CONFIG, source: 'default' };
}

export function saveStoredFirebaseConfig(config: FirebaseWebConfig): void {
  window.localStorage.setItem(FIREBASE_CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export function clearStoredFirebaseConfig(): void {
  window.localStorage.removeItem(FIREBASE_CONFIG_STORAGE_KEY);
}

/**
 * Safely parses either JSON or JS object snippet copied from Firebase Console
 * (e.g. `const firebaseConfig = { apiKey: "...", ... };`) without eval.
 */
export function parseFirebaseConfigSnippet(rawInput: string): FirebaseWebConfig | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  try {
    const parsedJson = JSON.parse(trimmed) as Partial<FirebaseWebConfig>;
    if (parsedJson.apiKey && parsedJson.projectId && parsedJson.appId) {
      const dbUrl =
        typeof parsedJson.databaseURL === 'string' ? parsedJson.databaseURL.trim() : '';
      return {
        apiKey: String(parsedJson.apiKey).trim(),
        authDomain: String(
          parsedJson.authDomain || `${parsedJson.projectId}.firebaseapp.com`,
        ).trim(),
        ...(dbUrl ? { databaseURL: dbUrl } : {}),
        projectId: String(parsedJson.projectId).trim(),
        storageBucket: String(
          parsedJson.storageBucket || `${parsedJson.projectId}.firebasestorage.app`,
        ).trim(),
        messagingSenderId: String(parsedJson.messagingSenderId || '').trim(),
        appId: String(parsedJson.appId).trim(),
      };
    }
  } catch {
    // Fall through to safe regex extraction for JS object literals
  }

  const keys: (keyof FirebaseWebConfig)[] = [
    'apiKey',
    'authDomain',
    'databaseURL',
    'projectId',
    'storageBucket',
    'messagingSenderId',
    'appId',
  ];
  const result: Partial<FirebaseWebConfig> = {};

  keys.forEach((key) => {
    const re = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
    const match = trimmed.match(re);
    if (match?.[1]) {
      result[key] = match[1].trim();
    }
  });

  if (!result.apiKey || !result.projectId || !result.appId) {
    return null;
  }

  return {
    apiKey: result.apiKey,
    authDomain: result.authDomain || `${result.projectId}.firebaseapp.com`,
    ...(result.databaseURL ? { databaseURL: result.databaseURL } : {}),
    projectId: result.projectId,
    storageBucket: result.storageBucket || `${result.projectId}.firebasestorage.app`,
    messagingSenderId: result.messagingSenderId || '',
    appId: result.appId,
  };
}

let cachedConfigKey = '';
let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function getFirebaseServices(): {
  configured: boolean;
  source: FirebaseConfigSource;
  config: FirebaseWebConfig | null;
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
} {
  const { config, source } = getEffectiveFirebaseConfig();
  if (!config) {
    return { configured: false, source: 'none', config: null, app: null, auth: null, db: null };
  }

  const nextKey = JSON.stringify(config);
  if (cachedApp && cachedAuth && cachedDb && cachedConfigKey === nextKey) {
    return { configured: true, source, config, app: cachedApp, auth: cachedAuth, db: cachedDb };
  }

  const existingApps = getApps();
  const appName = `mucuw-${config.projectId}-${config.appId.slice(-6)}`;
  const existingNamed = existingApps.find((a) => a.name === appName);
  const app =
    existingNamed ||
    (existingApps.length === 0 ? initializeApp(config) : initializeApp(config, appName));

  const auth = getAuth(app);
  const db = getFirestore(app);

  cachedConfigKey = nextKey;
  cachedApp = app;
  cachedAuth = auth;
  cachedDb = db;

  return { configured: true, source, config, app, auth, db };
}

export function getActiveAppOrNull(): FirebaseApp | null {
  try {
    return getApps().length > 0 ? getApp() : cachedApp;
  } catch {
    return cachedApp;
  }
}

export async function signInWithGooglePopup(): Promise<User> {
  const { auth } = getFirebaseServices();
  if (!auth) {
    throw new Error('Konfigurasi Firebase belum diisi.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const { auth } = getFirebaseServices();
  if (!auth) {
    throw new Error('Konfigurasi Firebase belum diisi.');
  }
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function registerWithEmail(
  displayName: string,
  email: string,
  password: string,
): Promise<User> {
  const { auth } = getFirebaseServices();
  if (!auth) {
    throw new Error('Konfigurasi Firebase belum diisi.');
  }
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 60) });
  }
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  const { auth } = getFirebaseServices();
  if (!auth) return;
  await signOut(auth);
}

export function subscribeFirebaseAuth(cb: (user: User | null) => void): Unsubscribe {
  const { auth } = getFirebaseServices();
  if (!auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, cb);
}

export function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Login Google dibatalkan sebelum selesai.';
    case 'auth/popup-blocked':
      return 'Popup login diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.';
    case 'auth/unauthorized-domain':
      return `Domain ini belum diizinkan di Firebase Authentication. Tambahkan "${window.location.hostname}" di Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/operation-not-allowed':
      return 'Metode login ini belum diaktifkan di Firebase Console → Authentication → Sign-in method.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email atau kata sandi salah. Periksa kembali atau daftar akun baru.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk menggunakan kata sandi atau Login Google.';
    case 'auth/weak-password':
      return 'Kata sandi minimal 6 karakter.';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah saat menghubungi Firebase.';
    default:
      return msg || 'Terjadi kendala saat autentikasi Firebase.';
  }
}

export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    });
    return out as T;
  }
  return value;
}

// Firestore documents stored under users/{uid}/sections/{sectionId}
export type FirestoreSectionName =
  | 'profileSettings'
  | 'wallets'
  | 'transactions'
  | 'buckets'
  | 'categories'
  | 'widgetSettings'
  | 'workspaces';

export interface ProfileSettingsDoc {
  userName: string;
  darkMode: boolean;
  simpleMode: boolean;
  language: 'id' | 'en';
  businessMode: boolean;
  activeWorkspaceId: string;
  updatedAt: string;
}

export interface WalletsSectionDoc {
  byWorkspace: Record<string, WalletAccount[]>;
  historyByWorkspace: Record<string, WalletHistoryEntry[]>;
  lockByWorkspace: Record<string, boolean>;
  updatedAt: string;
}

export interface TransactionsSectionDoc {
  byWorkspace: Record<string, TransactionItem[]>;
  updatedAt: string;
}

export interface BucketsSectionDoc {
  byWorkspace: Record<string, FinanceBucket[]>;
  updatedAt: string;
}

export interface CategoriesSectionDoc {
  customCategories: CategoryItem[];
  updatedAt: string;
}

export type WidgetSettingsDoc = WidgetSettings;

export interface WorkspacesMetaDoc {
  list: Omit<
    WorkspaceData,
    'wallets' | 'walletHistory' | 'walletEditLocked' | 'transactions' | 'buckets'
  >[];
  updatedAt: string;
}

export interface UserFirestoreSections {
  profileSettings?: ProfileSettingsDoc;
  wallets?: WalletsSectionDoc;
  transactions?: TransactionsSectionDoc;
  buckets?: BucketsSectionDoc;
  categories?: CategoriesSectionDoc;
  widgetSettings?: WidgetSettingsDoc;
  workspaces?: WorkspacesMetaDoc;
}

export function buildCleanSlateSections(displayName: string): Required<UserFirestoreSections> {
  const now = new Date().toISOString();
  const baseWs = createEmptyWorkspace('ws_personal', 'Keuangan Pribadi');
  baseWs.householdMembers = [{ id: 'mem_owner', name: displayName || 'Kamu', role: 'Pemilik' }];
  baseWs.activeMemberName = displayName || 'Kamu';

  const { wallets, walletHistory, walletEditLocked, transactions, buckets, ...wsMeta } = baseWs;

  return {
    profileSettings: {
      userName: displayName || 'Teman Hemat',
      darkMode: false,
      simpleMode: false,
      language: 'id',
      businessMode: false,
      activeWorkspaceId: 'ws_personal',
      updatedAt: now,
    },
    wallets: {
      byWorkspace: { ws_personal: wallets },
      historyByWorkspace: { ws_personal: walletHistory },
      lockByWorkspace: { ws_personal: walletEditLocked },
      updatedAt: now,
    },
    transactions: {
      byWorkspace: { ws_personal: transactions },
      updatedAt: now,
    },
    buckets: {
      byWorkspace: { ws_personal: buckets },
      updatedAt: now,
    },
    categories: {
      customCategories: [],
      updatedAt: now,
    },
    widgetSettings: createDefaultWidgetSettings(),
    workspaces: {
      list: [wsMeta],
      updatedAt: now,
    },
  };
}

export function mapFirestoreError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message : '';

  switch (code) {
    case 'permission-denied':
      return 'Akses Cloud Firestore ditolak (permission-denied). Pastikan Firestore Rules mengizinkan baca/tulis pada users/{uid}.';
    case 'unauthenticated':
      return 'Sesi login tidak terautentikasi (unauthenticated). Silakan keluar lalu masuk ulang.';
    case 'unavailable':
      return 'Server Cloud Firestore tidak terjangkau (offline/unavailable). Periksa koneksi internet Anda.';
    case 'failed-precondition':
      return 'Database Cloud Firestore belum siap atau gagal prasyarat (failed-precondition).';
    case 'resource-exhausted':
      return 'Kuota baca/tulis Cloud Firestore sementara penuh (resource-exhausted).';
    case 'invalid-argument':
      return 'Format data tidak valid untuk disimpan ke Cloud Firestore (invalid-argument).';
    default:
      return msg ? `${msg}${code ? ` (${code})` : ''}` : 'Gagal menyinkronkan data ke Cloud Firestore.';
  }
}

export interface FirestoreRawSources {
  userDoc?: Record<string, unknown> | null;
  sectionsDocs: Record<string, Record<string, unknown>>;
  walletsDocs: Record<string, Record<string, unknown>>;
  transactionsDocs: Record<string, Record<string, unknown>>;
  bucketsDocs: Record<string, Record<string, unknown>>;
  categoriesDocs: Record<string, Record<string, unknown>>;
  settingsDocs: Record<string, Record<string, unknown>>;
}

function snapToMap(snap: QuerySnapshot): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {};
  snap.forEach((d) => {
    out[d.id] = d.data() as Record<string, unknown>;
  });
  return out;
}

function getUpdatedAtMs(obj: unknown): number {
  if (!obj || typeof obj !== 'object') return 0;
  const raw = (obj as { updatedAt?: unknown }).updatedAt;
  if (typeof raw !== 'string') return 0;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : 0;
}

function pickNewestSection<T extends object>(...candidates: (unknown | undefined)[]): T | undefined {
  let best: T | undefined;
  let bestTs = -1;

  candidates.forEach((cand) => {
    if (!cand || typeof cand !== 'object') return;
    const ts = getUpdatedAtMs(cand);
    if (!best || ts > bestTs) {
      best = cand as T;
      bestTs = ts;
    }
  });

  return best;
}

function buildWalletsFromCollection(
  walletsDocs: Record<string, Record<string, unknown>>,
): WalletsSectionDoc | undefined {
  if (walletsDocs.data && typeof walletsDocs.data === 'object') {
    return walletsDocs.data as unknown as WalletsSectionDoc;
  }
  const individualEntries = Object.entries(walletsDocs).filter(([id]) => id !== 'data');
  if (individualEntries.length === 0) return undefined;
  const wallets = individualEntries.map(([id, data]) => ({
    ...(data as unknown as WalletAccount),
    id: (data.id as string) || id,
  }));
  return {
    byWorkspace: { ws_personal: wallets },
    historyByWorkspace: { ws_personal: [] },
    lockByWorkspace: { ws_personal: false },
    updatedAt: new Date(0).toISOString(),
  };
}

function buildTransactionsFromCollection(
  txDocs: Record<string, Record<string, unknown>>,
): TransactionsSectionDoc | undefined {
  if (txDocs.data && typeof txDocs.data === 'object') {
    return txDocs.data as unknown as TransactionsSectionDoc;
  }
  const individualEntries = Object.entries(txDocs).filter(([id]) => id !== 'data');
  if (individualEntries.length === 0) return undefined;
  const txs = individualEntries.map(([id, data]) => ({
    ...(data as unknown as TransactionItem),
    id: (data.id as string) || id,
  }));
  return {
    byWorkspace: { ws_personal: txs },
    updatedAt: new Date(0).toISOString(),
  };
}

function buildBucketsFromCollection(
  bucketDocs: Record<string, Record<string, unknown>>,
): BucketsSectionDoc | undefined {
  if (bucketDocs.data && typeof bucketDocs.data === 'object') {
    return bucketDocs.data as unknown as BucketsSectionDoc;
  }
  const individualEntries = Object.entries(bucketDocs).filter(([id]) => id !== 'data');
  if (individualEntries.length === 0) return undefined;
  const buckets = individualEntries.map(([id, data]) => ({
    ...(data as unknown as FinanceBucket),
    id: (data.id as string) || id,
  }));
  return {
    byWorkspace: { ws_personal: buckets },
    updatedAt: new Date(0).toISOString(),
  };
}

export function extractSectionsFromSources(sources: FirestoreRawSources): UserFirestoreSections {
  const userDoc = sources.userDoc || {};
  const sec = sources.sectionsDocs;
  const setDocs = sources.settingsDocs;

  const userProfileFromRoot =
    (userDoc.settings as ProfileSettingsDoc | undefined) ||
    (userDoc.profileSettings as ProfileSettingsDoc | undefined);

  const profileSettings = pickNewestSection<ProfileSettingsDoc>(
    sec.profileSettings,
    setDocs.profileSettings,
    setDocs.default,
    userProfileFromRoot,
  );

  const wallets = pickNewestSection<WalletsSectionDoc>(
    sec.wallets,
    buildWalletsFromCollection(sources.walletsDocs),
    userDoc.wallets as WalletsSectionDoc | undefined,
  );

  const transactions = pickNewestSection<TransactionsSectionDoc>(
    sec.transactions,
    buildTransactionsFromCollection(sources.transactionsDocs),
    userDoc.transactions as TransactionsSectionDoc | undefined,
  );

  const buckets = pickNewestSection<BucketsSectionDoc>(
    sec.buckets,
    buildBucketsFromCollection(sources.bucketsDocs),
    userDoc.buckets as BucketsSectionDoc | undefined,
  );

  const categories = pickNewestSection<CategoriesSectionDoc>(
    sec.categories,
    sources.categoriesDocs.data,
    userDoc.categories as CategoriesSectionDoc | undefined,
  );

  const widgetSettings = pickNewestSection<WidgetSettingsDoc>(
    sec.widgetSettings,
    setDocs.widgetSettings,
    userDoc.widgetSettings as WidgetSettingsDoc | undefined,
  );

  const workspaces = pickNewestSection<WorkspacesMetaDoc>(
    sec.workspaces,
    setDocs.workspaces,
    userDoc.workspaces as WorkspacesMetaDoc | undefined,
  );

  return {
    ...(profileSettings ? { profileSettings } : {}),
    ...(wallets ? { wallets } : {}),
    ...(transactions ? { transactions } : {}),
    ...(buckets ? { buckets } : {}),
    ...(categories ? { categories } : {}),
    ...(widgetSettings ? { widgetSettings } : {}),
    ...(workspaces ? { workspaces } : {}),
  };
}

async function safeGetDocServerFirst(docRef: ReturnType<typeof doc>) {
  try {
    return await getDocFromServer(docRef);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'unavailable' || code === 'failed-precondition') {
      return await getDoc(docRef);
    }
    throw err;
  }
}

async function safeGetDocsServerFirst(colRef: ReturnType<typeof collection>) {
  try {
    return await getDocsFromServer(colRef);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'unavailable' || code === 'failed-precondition') {
      return await getDocs(colRef);
    }
    throw err;
  }
}

export async function ensureCleanSlateUserDocs(user: User): Promise<{
  isNewUser: boolean;
  initialSections: UserFirestoreSections;
  initialSources: FirestoreRawSources;
}> {
  const { db } = getFirebaseServices();
  if (!db) {
    throw new Error('Layanan Cloud Firestore belum terinisialisasi.');
  }

  const displayName =
    user.displayName?.trim() ||
    (user.email ? user.email.split('@')[0] : 'Teman Hemat');

  const userDocRef = doc(db, 'users', user.uid);
  const sectionsCol = collection(db, 'users', user.uid, 'sections');
  const walletsCol = collection(db, 'users', user.uid, 'wallets');
  const txCol = collection(db, 'users', user.uid, 'transactions');
  const bucketsCol = collection(db, 'users', user.uid, 'buckets');
  const catCol = collection(db, 'users', user.uid, 'categories');
  const settingsCol = collection(db, 'users', user.uid, 'settings');

  // Step 1: ALWAYS check server first if users/{uid} or any subcollection already exists!
  const [userDocSnap, sectionsSnap, walletsSnap, txSnap, bucketsSnap, catSnap, settingsSnap] =
    await Promise.all([
      safeGetDocServerFirst(userDocRef),
      safeGetDocsServerFirst(sectionsCol),
      safeGetDocsServerFirst(walletsCol),
      safeGetDocsServerFirst(txCol),
      safeGetDocsServerFirst(bucketsCol),
      safeGetDocsServerFirst(catCol),
      safeGetDocsServerFirst(settingsCol),
    ]);

  const hasExistingSubcollections =
    !sectionsSnap.empty ||
    !walletsSnap.empty ||
    !txSnap.empty ||
    !bucketsSnap.empty ||
    !catSnap.empty ||
    !settingsSnap.empty;

  const existingUserDoc = userDocSnap.exists();

  // Step 2: Only initialize empty clean-slate state if truly a brand-new user (!docSnap.exists() && no subcollections)
  if (!existingUserDoc && !hasExistingSubcollections) {
    const now = new Date().toISOString();
    const clean = buildCleanSlateSections(displayName);
    const batch = writeBatch(db);

    const rootPayload = stripUndefined({
      uid: user.uid,
      email: user.email || '',
      displayName,
      photoURL: user.photoURL || '',
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
      settings: clean.profileSettings,
      simpleMode: clean.profileSettings.simpleMode,
      darkMode: clean.profileSettings.darkMode,
      businessMode: clean.profileSettings.businessMode,
      userName: clean.profileSettings.userName,
      wallets: clean.wallets,
      categories: clean.categories,
      widgetSettings: clean.widgetSettings,
      workspaces: clean.workspaces,
      transactionCount: 0,
    });

    batch.set(userDocRef, rootPayload, { merge: true });

    Object.entries(clean).forEach(([key, payload]) => {
      batch.set(
        doc(db, 'users', user.uid, 'sections', key),
        stripUndefined(payload) as unknown as Record<string, unknown>,
      );
    });

    batch.set(
      doc(db, 'users', user.uid, 'wallets', 'data'),
      stripUndefined(clean.wallets) as unknown as Record<string, unknown>,
    );
    batch.set(
      doc(db, 'users', user.uid, 'transactions', 'data'),
      stripUndefined(clean.transactions) as unknown as Record<string, unknown>,
    );
    batch.set(
      doc(db, 'users', user.uid, 'buckets', 'data'),
      stripUndefined(clean.buckets) as unknown as Record<string, unknown>,
    );
    batch.set(
      doc(db, 'users', user.uid, 'categories', 'data'),
      stripUndefined(clean.categories) as unknown as Record<string, unknown>,
    );
    batch.set(
      doc(db, 'users', user.uid, 'settings', 'profileSettings'),
      stripUndefined(clean.profileSettings) as unknown as Record<string, unknown>,
    );
    batch.set(
      doc(db, 'users', user.uid, 'settings', 'widgetSettings'),
      stripUndefined(clean.widgetSettings) as unknown as Record<string, unknown>,
    );
    batch.set(
      doc(db, 'users', user.uid, 'settings', 'workspaces'),
      stripUndefined(clean.workspaces) as unknown as Record<string, unknown>,
    );

    await batch.commit();

    const initialSources: FirestoreRawSources = {
      userDoc: rootPayload as unknown as Record<string, unknown>,
      sectionsDocs: clean as unknown as Record<string, Record<string, unknown>>,
      walletsDocs: { data: clean.wallets as unknown as Record<string, unknown> },
      transactionsDocs: { data: clean.transactions as unknown as Record<string, unknown> },
      bucketsDocs: { data: clean.buckets as unknown as Record<string, unknown> },
      categoriesDocs: { data: clean.categories as unknown as Record<string, unknown> },
      settingsDocs: {
        profileSettings: clean.profileSettings as unknown as Record<string, unknown>,
        widgetSettings: clean.widgetSettings as unknown as Record<string, unknown>,
        workspaces: clean.workspaces as unknown as Record<string, unknown>,
      },
    };

    return {
      isNewUser: true,
      initialSections: clean,
      initialSources,
    };
  }

  // Step 3: Returning user -> NEVER overwrite existing wallets/transactions/settings with Rp 0!
  // Only record lightweight login timestamp & auth email/photo metadata.
  await setDoc(
    userDocRef,
    stripUndefined({
      uid: user.uid,
      email: user.email || '',
      photoURL: user.photoURL || '',
      lastLoginAt: new Date().toISOString(),
    }),
    { merge: true },
  );

  const initialSources: FirestoreRawSources = {
    userDoc: userDocSnap.exists() ? (userDocSnap.data() as Record<string, unknown>) : null,
    sectionsDocs: snapToMap(sectionsSnap),
    walletsDocs: snapToMap(walletsSnap),
    transactionsDocs: snapToMap(txSnap),
    bucketsDocs: snapToMap(bucketsSnap),
    categoriesDocs: snapToMap(catSnap),
    settingsDocs: snapToMap(settingsSnap),
  };

  return {
    isNewUser: false,
    initialSections: extractSectionsFromSources(initialSources),
    initialSources,
  };
}

export interface SnapshotSyncMeta {
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export function subscribeUserSections(
  uid: string,
  onData: (sections: UserFirestoreSections, meta: SnapshotSyncMeta) => void,
  onError: (message: string) => void,
  initialSources?: FirestoreRawSources,
): Unsubscribe {
  const { db } = getFirebaseServices();
  if (!db) return () => {};

  const sources: FirestoreRawSources = initialSources
    ? {
        userDoc: initialSources.userDoc,
        sectionsDocs: { ...initialSources.sectionsDocs },
        walletsDocs: { ...initialSources.walletsDocs },
        transactionsDocs: { ...initialSources.transactionsDocs },
        bucketsDocs: { ...initialSources.bucketsDocs },
        categoriesDocs: { ...initialSources.categoriesDocs },
        settingsDocs: { ...initialSources.settingsDocs },
      }
    : {
        userDoc: null,
        sectionsDocs: {},
        walletsDocs: {},
        transactionsDocs: {},
        bucketsDocs: {},
        categoriesDocs: {},
        settingsDocs: {},
      };

  const emitMerged = (fromCache: boolean, hasPendingWrites: boolean) => {
    onData(extractSectionsFromSources(sources), { fromCache, hasPendingWrites });
  };

  const handleErr = (err: unknown) => {
    console.error('Firestore onSnapshot error:', err);
    onError(mapFirestoreError(err));
  };

  const unsubUserDoc = onSnapshot(
    doc(db, 'users', uid),
    (docSnap) => {
      if (docSnap.exists()) {
        sources.userDoc = docSnap.data() as Record<string, unknown>;
        emitMerged(docSnap.metadata.fromCache, docSnap.metadata.hasPendingWrites);
      }
    },
    handleErr,
  );

  const unsubSections = onSnapshot(
    collection(db, 'users', uid, 'sections'),
    (snapshot) => {
      sources.sectionsDocs = snapToMap(snapshot);
      emitMerged(snapshot.metadata.fromCache, snapshot.metadata.hasPendingWrites);
    },
    handleErr,
  );

  const unsubWallets = onSnapshot(
    collection(db, 'users', uid, 'wallets'),
    (snapshot) => {
      if (!snapshot.empty) {
        sources.walletsDocs = snapToMap(snapshot);
        emitMerged(snapshot.metadata.fromCache, snapshot.metadata.hasPendingWrites);
      }
    },
    handleErr,
  );

  const unsubTransactions = onSnapshot(
    collection(db, 'users', uid, 'transactions'),
    (snapshot) => {
      if (!snapshot.empty) {
        sources.transactionsDocs = snapToMap(snapshot);
        emitMerged(snapshot.metadata.fromCache, snapshot.metadata.hasPendingWrites);
      }
    },
    handleErr,
  );

  const unsubBuckets = onSnapshot(
    collection(db, 'users', uid, 'buckets'),
    (snapshot) => {
      if (!snapshot.empty) {
        sources.bucketsDocs = snapToMap(snapshot);
        emitMerged(snapshot.metadata.fromCache, snapshot.metadata.hasPendingWrites);
      }
    },
    handleErr,
  );

  const unsubCategories = onSnapshot(
    collection(db, 'users', uid, 'categories'),
    (snapshot) => {
      if (!snapshot.empty) {
        sources.categoriesDocs = snapToMap(snapshot);
        emitMerged(snapshot.metadata.fromCache, snapshot.metadata.hasPendingWrites);
      }
    },
    handleErr,
  );

  const unsubSettings = onSnapshot(
    collection(db, 'users', uid, 'settings'),
    (snapshot) => {
      if (!snapshot.empty) {
        sources.settingsDocs = snapToMap(snapshot);
        emitMerged(snapshot.metadata.fromCache, snapshot.metadata.hasPendingWrites);
      }
    },
    handleErr,
  );

  return () => {
    unsubUserDoc();
    unsubSections();
    unsubWallets();
    unsubTransactions();
    unsubBuckets();
    unsubCategories();
    unsubSettings();
  };
}

export async function saveUserSectionsBatch(
  uid: string,
  sections: Partial<UserFirestoreSections>,
): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) {
    throw new Error('Layanan Cloud Firestore belum terhubung.');
  }

  const entries = Object.entries(sections).filter(([, val]) => val !== undefined);
  if (entries.length === 0) return;

  const now = new Date().toISOString();
  const batch = writeBatch(db);

  entries.forEach(([key, payload]) => {
    const cleanPayload = stripUndefined(payload) as unknown as Record<string, unknown>;
    batch.set(doc(db, 'users', uid, 'sections', key), cleanPayload);

    if (key === 'wallets') {
      batch.set(doc(db, 'users', uid, 'wallets', 'data'), cleanPayload);
    } else if (key === 'transactions') {
      batch.set(doc(db, 'users', uid, 'transactions', 'data'), cleanPayload);
    } else if (key === 'buckets') {
      batch.set(doc(db, 'users', uid, 'buckets', 'data'), cleanPayload);
    } else if (key === 'categories') {
      batch.set(doc(db, 'users', uid, 'categories', 'data'), cleanPayload);
    } else if (key === 'profileSettings' || key === 'widgetSettings' || key === 'workspaces') {
      batch.set(doc(db, 'users', uid, 'settings', key), cleanPayload);
    }
  });

  const rootUpdates: Record<string, unknown> = {
    uid,
    updatedAt: now,
  };

  if (sections.profileSettings) {
    rootUpdates.settings = stripUndefined(sections.profileSettings);
    rootUpdates.simpleMode = sections.profileSettings.simpleMode;
    rootUpdates.darkMode = sections.profileSettings.darkMode;
    rootUpdates.businessMode = sections.profileSettings.businessMode;
    rootUpdates.userName = sections.profileSettings.userName;
  }
  if (sections.wallets) {
    rootUpdates.wallets = stripUndefined(sections.wallets);
  }
  if (sections.buckets) {
    rootUpdates.buckets = stripUndefined(sections.buckets);
  }
  if (sections.categories) {
    rootUpdates.categories = stripUndefined(sections.categories);
  }
  if (sections.widgetSettings) {
    rootUpdates.widgetSettings = stripUndefined(sections.widgetSettings);
  }
  if (sections.workspaces) {
    rootUpdates.workspaces = stripUndefined(sections.workspaces);
  }
  if (sections.transactions) {
    const totalTx = Object.values(sections.transactions.byWorkspace || {}).reduce(
      (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
      0,
    );
    rootUpdates.transactionCount = totalTx;
  }

  batch.set(doc(db, 'users', uid), stripUndefined(rootUpdates), { merge: true });
  await batch.commit();
}

export async function verifyUserServerSync(uid: string): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) throw new Error('Layanan Cloud Firestore belum terhubung.');
  await getDocFromServer(doc(db, 'users', uid));
}
