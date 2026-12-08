import type { Auth, User } from '@firebase/auth';

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

function readPublicFirebaseConfig(): FirebaseClientConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }
  return { apiKey, authDomain, projectId, appId };
}

export function isFirebaseClientConfigured(): boolean {
  return readPublicFirebaseConfig() !== null;
}

let cachedAuth: Auth | null = null;

async function getClientAuth(): Promise<Auth | null> {
  const cfg = readPublicFirebaseConfig();
  if (!cfg) return null;
  if (cachedAuth) return cachedAuth;

  const [{ getApps, initializeApp }, { getAuth }] = await Promise.all([
    import('@firebase/app'),
    import('@firebase/auth'),
  ]);
  const app = getApps()[0] ?? initializeApp(cfg);
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export function subscribeFirebaseAuth(callback: (user: User | null) => void): () => void {
  let cancelled = false;
  let unsub: (() => void) | undefined;

  void (async () => {
    const auth = await getClientAuth();
    if (!auth || cancelled) {
      if (!cancelled) callback(null);
      return;
    }
    const { onAuthStateChanged } = await import('@firebase/auth');
    if (cancelled) return;
    unsub = onAuthStateChanged(auth, callback);
  })();

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function getCurrentIdToken(): Promise<string | null> {
  const auth = await getClientAuth();
  if (!auth?.currentUser) return null;
  return auth.currentUser.getIdToken();
}

export async function signInAccount(email: string, password: string): Promise<User> {
  const auth = await getClientAuth();
  if (!auth) {
    throw new Error('Firebase authentication is not configured.');
  }
  const { signInWithEmailAndPassword } = await import('@firebase/auth');
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function registerAccount(email: string, password: string): Promise<User> {
  const auth = await getClientAuth();
  if (!auth) {
    throw new Error('Firebase authentication is not configured.');
  }
  const { createUserWithEmailAndPassword } = await import('@firebase/auth');
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  const auth = await getClientAuth();
  if (auth) {
    const { signOut } = await import('@firebase/auth');
    await signOut(auth);
  }
}

export function mapAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  if (code === 'auth/weak-password') {
    return 'Choose a stronger password (at least 6 characters).';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Unable to create account with those details. Try signing in instead.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many sign-in attempts. Please wait a minute and try again.';
  }
  return 'Could not sign in with that email and password. Please check and try again.';
}
