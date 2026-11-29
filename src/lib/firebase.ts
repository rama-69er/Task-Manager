import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || appletConfig.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || appletConfig.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || appletConfig.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || appletConfig.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletConfig.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || appletConfig.appId,
};

const firestoreDatabaseId =
  env.VITE_FIREBASE_DATABASE_ID || appletConfig.firestoreDatabaseId || '(default)';

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db =
  firestoreDatabaseId && firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firestoreDatabaseId)
    : getFirestore(app);

export const GOOGLE_DOCS_SCOPE = 'https://www.googleapis.com/auth/documents';
export const GOOGLE_OAUTH_CLIENT_ID =
  env.VITE_GOOGLE_OAUTH_CLIENT_ID ||
  '17007563140-32kfnkc7e1trf6sp8ats6gf7q6lcf32r.apps.googleusercontent.com';

export const BOOTSTRAP_ADMIN_EMAILS = [
  'ramananddashinghero@gmail.com',
  'ramanandubey@gmail.com',
];

// Strictly in-memory Google OAuth access token cache (NEVER persisted in localStorage/sessionStorage)
let cachedGoogleDocsToken: string | null = null;
let cachedGoogleDocsTokenExpiresAt = 0;

export function getCachedGoogleDocsToken(): string | null {
  if (!cachedGoogleDocsToken) return null;
  if (cachedGoogleDocsTokenExpiresAt && Date.now() >= cachedGoogleDocsTokenExpiresAt) {
    cachedGoogleDocsToken = null;
    cachedGoogleDocsTokenExpiresAt = 0;
    return null;
  }
  return cachedGoogleDocsToken;
}

export function clearCachedGoogleDocsToken(): void {
  cachedGoogleDocsToken = null;
  cachedGoogleDocsTokenExpiresAt = 0;
}

// Clear in-memory Google Docs token whenever auth session ends
onAuthStateChanged(auth, (user) => {
  if (!user) {
    clearCachedGoogleDocsToken();
  }
});

/**
 * Primary Google Sign-In via Firebase Auth popup (works reliably in AI Studio iframes & Vercel).
 * Requests Google Docs permission alongside profile sign-in so users can submit reports directly.
 */
export async function signInWithGoogleFirebase(includeDocsScope = true): Promise<{
  user: User;
  accessToken: string | null;
}> {
  const provider = new GoogleAuthProvider();
  if (includeDocsScope) {
    provider.addScope(GOOGLE_DOCS_SCOPE);
  }
  provider.setCustomParameters({ prompt: 'select_account' });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken || null;

  if (accessToken) {
    cachedGoogleDocsToken = accessToken;
    cachedGoogleDocsTokenExpiresAt = Date.now() + 50 * 60 * 1000;
  }

  return { user: result.user, accessToken };
}

/**
 * Dedicated Google Docs authorization using Google Identity Services (or Firebase popup fallback).
 * Token is retained strictly in JS memory with expiration.
 */
export async function requestGoogleDocsAccessToken(): Promise<{
  accessToken: string;
  email?: string;
  name?: string;
}> {
  const existing = getCachedGoogleDocsToken();
  if (existing) {
    return {
      accessToken: existing,
      email: auth.currentUser?.email || undefined,
      name: auth.currentUser?.displayName || undefined,
    };
  }

  // First try Firebase Auth popup with Docs scope if already using Firebase Auth
  if (auth.currentUser) {
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope(GOOGLE_DOCS_SCOPE);
      provider.setCustomParameters({ prompt: 'consent' });
      const result = await signInWithPopup(auth, provider);
      const cred = GoogleAuthProvider.credentialFromResult(result);
      if (cred?.accessToken) {
        cachedGoogleDocsToken = cred.accessToken;
        cachedGoogleDocsTokenExpiresAt = Date.now() + 50 * 60 * 1000;
        return {
          accessToken: cred.accessToken,
          email: result.user.email || undefined,
          name: result.user.displayName || undefined,
        };
      }
    } catch {
      // Fall through to Google Identity Services token client
    }
  }

  // Google Identity Services token client (preserves legacy script.js GIS workflow)
  const gsi = (window as any)?.google?.accounts?.oauth2;
  if (!gsi) {
    throw new Error(
      'Google Identity Services could not be loaded. Please check your connection and try again.'
    );
  }

  return new Promise((resolve, reject) => {
    const client = gsi.initTokenClient({
      client_id: GOOGLE_OAUTH_CLIENT_ID,
      scope: `${GOOGLE_DOCS_SCOPE} https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email`,
      callback: (response: any) => {
        if (!response || response.error || !response.access_token) {
          reject(
            new Error(
              response?.error_description ||
                response?.error ||
                'Google authorization was cancelled or denied.'
            )
          );
          return;
        }
        const expiresInSec = Number(response.expires_in) || 3000;
        cachedGoogleDocsToken = response.access_token;
        cachedGoogleDocsTokenExpiresAt = Date.now() + Math.max(60, expiresInSec - 120) * 1000;
        resolve({ accessToken: response.access_token });
      },
      error_callback: () => {
        reject(new Error('Google authorization popup failed or was blocked.'));
      },
    });
    client.requestAccessToken({ prompt: 'consent' });
  });
}

export async function signOutUser(): Promise<void> {
  clearCachedGoogleDocsToken();
  await firebaseSignOut(auth);
}

// -----------------------------------------------------------------------------
// Mandatory Firestore Connection Validation & Structured Error Handling
// -----------------------------------------------------------------------------
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
