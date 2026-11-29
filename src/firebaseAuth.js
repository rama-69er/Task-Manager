import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

let authInstance = null;
let persistencePromise = null;
let activeUnsubscribe = null;

function getFirebaseAuthInstance() {
  if (authInstance) {
    return authInstance;
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  authInstance = getAuth(app);
  return authInstance;
}

/**
 * Ensures Firebase Auth uses browserLocalPersistence (persists across
 * page reloads, tab closes, browser restarts, and multi-day revisits
 * until explicit signOut or token revocation).
 */
export function ensureLocalPersistence() {
  const auth = getFirebaseAuthInstance();
  if (!persistencePromise) {
    persistencePromise = setPersistence(auth, browserLocalPersistence).catch((error) => {
      console.error('Failed to configure Firebase browserLocalPersistence:', error);
    });
  }
  return persistencePromise;
}

/**
 * Initializes persistent Firebase Authentication once and attaches a
 * single onAuthStateChanged listener after persistence is configured.
 * Invokes callback({ user, initialized: true }) once the restored
 * session state is resolved so UI never flashes signed-out state prematurely.
 */
export function subscribeToPersistentAuth(onStateChange) {
  const auth = getFirebaseAuthInstance();

  if (activeUnsubscribe) {
    activeUnsubscribe();
    activeUnsubscribe = null;
  }

  let cancelled = false;

  ensureLocalPersistence().finally(() => {
    if (cancelled) return;
    activeUnsubscribe = onAuthStateChanged(auth, (user) => {
      onStateChange({ user: user || null, initialized: true });
    });
  });

  return function unsubscribe() {
    cancelled = true;
    if (activeUnsubscribe) {
      activeUnsubscribe();
      activeUnsubscribe = null;
    }
  };
}

/**
 * Signs in with Google via Firebase Authentication popup using
 * browserLocalPersistence.
 */
export async function signInWithGoogleFirebase() {
  const auth = getFirebaseAuthInstance();
  await ensureLocalPersistence();

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  const result = await signInWithPopup(auth, provider);
  return result.user;
}

/**
 * Explicitly signs out the current Firebase user and clears persisted auth state.
 */
export async function signOutFirebase() {
  const auth = getFirebaseAuthInstance();
  await signOut(auth);
}

/**
 * Returns the currently signed-in Firebase user (if any).
 */
export function getCurrentFirebaseUser() {
  const auth = getFirebaseAuthInstance();
  return auth.currentUser || null;
}
