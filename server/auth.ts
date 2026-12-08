import { initializeApp, cert, getApps, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import type { ApiRequest } from './http.js';

export interface FirebaseAdminConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

export function readFirebaseAdminConfig(): FirebaseAdminConfig | null {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();

  if (!projectId || !clientEmail || !rawPrivateKey) {
    return null;
  }

  const privateKey = rawPrivateKey.replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');
  return { projectId, clientEmail, privateKey };
}

export function isFirebaseAdminConfigured(): boolean {
  return readFirebaseAdminConfig() !== null;
}

let cachedApp: App | null = null;
let firestoreConfigured = false;

export function getFirebaseAdminApp(): App | null {
  const cfg = readFirebaseAdminConfig();
  if (!cfg) return null;

  if (cachedApp) return cachedApp;
  const existing = getApps()[0];
  if (existing) {
    cachedApp = existing;
    return cachedApp;
  }

  cachedApp = initializeApp({
    credential: cert({
      projectId: cfg.projectId,
      clientEmail: cfg.clientEmail,
      privateKey: cfg.privateKey,
    }),
  });
  return cachedApp;
}

export function getServerFirestore(): Firestore | null {
  const app = getFirebaseAdminApp();
  if (!app) return null;
  const db = getFirestore(app);
  if (!firestoreConfigured) {
    firestoreConfigured = true;
    try {
      db.settings({ ignoreUndefinedProperties: true });
    } catch {
      // Already initialized with settings in this process
    }
  }
  return db;
}

export type CallerContext =
  | {
      ok: true;
      mode: 'demo';
      uid: 'demo-merchant';
      demoSessionId: string;
    }
  | {
      ok: true;
      mode: 'authenticated';
      uid: string;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

function sanitizeDemoSessionId(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return 'default-demo';
  const cleaned = value.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return cleaned.length >= 3 ? cleaned : 'default-demo';
}

export async function resolveCallerContext(req: ApiRequest): Promise<CallerContext> {
  const authHeader = req.headers.authorization;
  const bearer = Array.isArray(authHeader) ? authHeader[0] : authHeader;

  if (typeof bearer === 'string' && bearer.trim()) {
    const match = /^Bearer\s+(.+)$/i.exec(bearer.trim());
    if (!match) {
      return { ok: false, status: 401, error: 'Authentication required' };
    }

    const app = getFirebaseAdminApp();
    if (!app) {
      return {
        ok: false,
        status: 503,
        error:
          'Cloud account persistence is not configured on this server. Use Demo Mode or configure Firebase Admin credentials.',
      };
    }

    try {
      const decoded = await getAuth(app).verifyIdToken(match[1].trim(), true);
      if (!decoded.uid) {
        return { ok: false, status: 401, error: 'Authentication required' };
      }
      return {
        ok: true,
        mode: 'authenticated',
        uid: decoded.uid,
      };
    } catch {
      return { ok: false, status: 401, error: 'Invalid or expired authentication session' };
    }
  }

  const modeHeader = req.headers['x-marketmate-mode'];
  const requestedMode = Array.isArray(modeHeader) ? modeHeader[0] : modeHeader;
  if (requestedMode?.trim().toLowerCase() === 'demo') {
    const demoSessionId = sanitizeDemoSessionId(req.headers['x-demo-session-id']);
    return {
      ok: true,
      mode: 'demo',
      uid: 'demo-merchant',
      demoSessionId,
    };
  }

  return {
    ok: false,
    status: 401,
    error: 'Authentication required. Sign in or select Demo Mode.',
  };
}
