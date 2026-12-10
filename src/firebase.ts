import { GoogleAuthProvider } from 'firebase/auth';
import { DEFAULT_FIREBASE_CONFIG, getFirebaseServices } from './lib/firebase';

export const firebaseConfig = {
  apiKey: DEFAULT_FIREBASE_CONFIG.apiKey,
  authDomain: DEFAULT_FIREBASE_CONFIG.authDomain,
  databaseURL: DEFAULT_FIREBASE_CONFIG.databaseURL,
  projectId: DEFAULT_FIREBASE_CONFIG.projectId,
  storageBucket: DEFAULT_FIREBASE_CONFIG.storageBucket,
  messagingSenderId: DEFAULT_FIREBASE_CONFIG.messagingSenderId,
  appId: DEFAULT_FIREBASE_CONFIG.appId,
};

const services = getFirebaseServices();

export const app = services.app!;
export const auth = services.auth!;
export const db = services.db!;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export * from './lib/firebase';
