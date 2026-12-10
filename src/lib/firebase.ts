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
  getDocs,
  getFirestore,
  onSnapshot,
  setDoc,
  Unsubscribe,
  writeBatch,
} from 'firebase/firestore';
import { createDefaultWidgetSettings, createEmptyWorkspace } from '../data/defaults';
import {
  CategoryItem,
  TransactionItem,
  WalletAccount,
  WalletHistoryEntry,
  WidgetSettings,
  WorkspaceData,
} from '../types/tracker';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export const FIREBASE_CONFIG_STORAGE_KEY = 'kuang_firebase_config_v1';

export function getEnvFirebaseConfig(): FirebaseWebConfig | null {
  const apiKey = (import.meta.env.VITE_FIREBASE_API_KEY || '').trim();
  const authDomain = (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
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
    projectId,
    storageBucket: storageBucket || `${projectId}.appspot.com`,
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
    return {
      apiKey: parsed.apiKey.trim(),
      authDomain: parsed.authDomain.trim(),
      projectId: parsed.projectId.trim(),
      storageBucket: (parsed.storageBucket || `${parsed.projectId}.appspot.com`).trim(),
      messagingSenderId: (parsed.messagingSenderId || '').trim(),
      appId: parsed.appId.trim(),
    };
  } catch {
    return null;
  }
}

export function getEffectiveFirebaseConfig(): {
  config: FirebaseWebConfig | null;
  source: 'local' | 'env' | 'none';
} {
  const local = getStoredFirebaseConfig();
  if (local) return { config: local, source: 'local' };
  const env = getEnvFirebaseConfig();
  if (env) return { config: env, source: 'env' };
  return { config: null, source: 'none' };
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
      return {
        apiKey: String(parsedJson.apiKey).trim(),
        authDomain: String(
          parsedJson.authDomain || `${parsedJson.projectId}.firebaseapp.com`,
        ).trim(),
        projectId: String(parsedJson.projectId).trim(),
        storageBucket: String(
          parsedJson.storageBucket || `${parsedJson.projectId}.appspot.com`,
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
    projectId: result.projectId,
    storageBucket: result.storageBucket || `${result.projectId}.appspot.com`,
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
  source: 'local' | 'env' | 'none';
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

export interface CategoriesSectionDoc {
  customCategories: CategoryItem[];
  updatedAt: string;
}

export type WidgetSettingsDoc = WidgetSettings;

export interface WorkspacesMetaDoc {
  list: Omit<WorkspaceData, 'wallets' | 'walletHistory' | 'walletEditLocked' | 'transactions'>[];
  updatedAt: string;
}

export interface UserFirestoreSections {
  profileSettings?: ProfileSettingsDoc;
  wallets?: WalletsSectionDoc;
  transactions?: TransactionsSectionDoc;
  categories?: CategoriesSectionDoc;
  widgetSettings?: WidgetSettingsDoc;
  workspaces?: WorkspacesMetaDoc;
}

export function buildCleanSlateSections(displayName: string): Required<UserFirestoreSections> {
  const now = new Date().toISOString();
  const baseWs = createEmptyWorkspace('ws_personal', 'Keuangan Pribadi');
  baseWs.householdMembers = [{ id: 'mem_owner', name: displayName || 'Kamu', role: 'Pemilik' }];
  baseWs.activeMemberName = displayName || 'Kamu';

  const { wallets, walletHistory, walletEditLocked, transactions, ...wsMeta } = baseWs;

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

export async function ensureCleanSlateUserDocs(user: User): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;

  const displayName =
    user.displayName?.trim() ||
    (user.email ? user.email.split('@')[0] : 'Teman Hemat');

  const userDocRef = doc(db, 'users', user.uid);
  await setDoc(
    userDocRef,
    stripUndefined({
      uid: user.uid,
      email: user.email || '',
      displayName,
      photoURL: user.photoURL || '',
      updatedAt: new Date().toISOString(),
    }),
    { merge: true },
  );

  const sectionsCol = collection(db, 'users', user.uid, 'sections');
  const snap = await getDocs(sectionsCol);
  if (!snap.empty) return;

  const clean = buildCleanSlateSections(displayName);
  const batch = writeBatch(db);
  Object.entries(clean).forEach(([key, payload]) => {
    batch.set(
      doc(db, 'users', user.uid, 'sections', key),
      stripUndefined(payload) as unknown as Record<string, unknown>,
      { merge: true },
    );
  });
  await batch.commit();
}

export function subscribeUserSections(
  uid: string,
  onData: (sections: UserFirestoreSections) => void,
  onError: (message: string) => void,
): Unsubscribe {
  const { db } = getFirebaseServices();
  if (!db) return () => {};

  const sectionsCol = collection(db, 'users', uid, 'sections');
  return onSnapshot(
    sectionsCol,
    (snapshot) => {
      const next: UserFirestoreSections = {};
      snapshot.forEach((docSnap) => {
        const key = docSnap.id as FirestoreSectionName;
        (next as Record<string, unknown>)[key] = docSnap.data();
      });
      onData(next);
    },
    (err) => {
      console.error('Firestore onSnapshot error:', err);
      if (err.code === 'permission-denied') {
        onError(
          'Akses Cloud Firestore ditolak (permission-denied). Periksa Firestore Security Rules untuk path users/{uid}/...',
        );
      } else {
        onError(err.message || 'Gagal menyinkronkan data Cloud Firestore.');
      }
    },
  );
}

export async function saveUserSectionsBatch(
  uid: string,
  sections: Partial<UserFirestoreSections>,
): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;

  const entries = Object.entries(sections).filter(([, val]) => val !== undefined);
  if (entries.length === 0) return;

  const batch = writeBatch(db);
  entries.forEach(([key, payload]) => {
    batch.set(doc(db, 'users', uid, 'sections', key), stripUndefined(payload), { merge: true });
  });
  await batch.commit();
}
