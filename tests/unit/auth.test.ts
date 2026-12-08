import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const verifyIdTokenMock = vi.fn();
const initializeAppMock = vi.fn(() => ({ name: 'mock-admin-app' }));
const getAppsMock = vi.fn(() => []);
const certMock = vi.fn((cfg: unknown) => cfg);
const settingsMock = vi.fn();
const getFirestoreMock = vi.fn(() => ({ settings: settingsMock }));

vi.mock('firebase-admin/app', () => ({
  initializeApp: initializeAppMock,
  getApps: getAppsMock,
  cert: certMock,
}));

vi.mock('firebase-admin/auth', () => ({
  getAuth: () => ({
    verifyIdToken: verifyIdTokenMock,
  }),
}));

vi.mock('firebase-admin/firestore', () => ({
  getFirestore: getFirestoreMock,
}));

describe('server/auth resolveCallerContext & Firebase Admin', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    process.env.FIREBASE_PROJECT_ID = 'demo-project';
    process.env.FIREBASE_CLIENT_EMAIL = 'admin@demo-project.iam.gserviceaccount.com';
    process.env.FIREBASE_PRIVATE_KEY = '"-----BEGIN PRIVATE KEY-----\\nKEY\\n-----END PRIVATE KEY-----\\n"';
  });

  afterEach(() => {
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;
  });

  it('authenticates a valid Firebase Bearer ID token with revocation checking enabled', async () => {
    verifyIdTokenMock.mockResolvedValueOnce({ uid: 'merchant-123' });
    const { resolveCallerContext } = await import('../../server/auth');

    const ctx = await resolveCallerContext({
      headers: { authorization: 'Bearer valid.jwt.token' },
    });

    expect(verifyIdTokenMock).toHaveBeenCalledWith('valid.jwt.token', true);
    expect(ctx).toEqual({ ok: true, mode: 'authenticated', uid: 'merchant-123' });
  });

  it('rejects invalid, expired, and revoked Firebase tokens with 401', async () => {
    const { resolveCallerContext } = await import('../../server/auth');

    verifyIdTokenMock.mockRejectedValueOnce(new Error('Invalid signature'));
    const invalid = await resolveCallerContext({
      headers: { authorization: 'Bearer bad.token' },
    });
    expect(invalid).toEqual({
      ok: false,
      status: 401,
      error: 'Invalid or expired authentication session',
    });

    verifyIdTokenMock.mockRejectedValueOnce(
      Object.assign(new Error('Firebase ID token has expired'), { code: 'auth/id-token-expired' }),
    );
    const expired = await resolveCallerContext({
      headers: { authorization: 'Bearer expired.token' },
    });
    expect(expired).toEqual({
      ok: false,
      status: 401,
      error: 'Invalid or expired authentication session',
    });

    verifyIdTokenMock.mockRejectedValueOnce(
      Object.assign(new Error('Firebase ID token has been revoked'), {
        code: 'auth/id-token-revoked',
      }),
    );
    const revoked = await resolveCallerContext({
      headers: { authorization: 'Bearer revoked.token' },
    });
    expect(revoked).toEqual({
      ok: false,
      status: 401,
      error: 'Invalid or expired authentication session',
    });
  });

  it('returns 503 when Firebase Admin credentials are not configured', async () => {
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;

    const { resolveCallerContext, isFirebaseAdminConfigured } = await import('../../server/auth');
    expect(isFirebaseAdminConfigured()).toBe(false);

    const ctx = await resolveCallerContext({
      headers: { authorization: 'Bearer some.token' },
    });
    expect(ctx.ok).toBe(false);
    if (!ctx.ok) {
      expect(ctx.status).toBe(503);
      expect(ctx.error).toContain('Cloud account persistence is not configured');
    }
  });

  it('rejects malformed Authorization headers and unauthenticated callers without demo header', async () => {
    const { resolveCallerContext } = await import('../../server/auth');

    const malformed = await resolveCallerContext({
      headers: { authorization: 'Basic abc123' },
    });
    expect(malformed).toEqual({
      ok: false,
      status: 401,
      error: 'Authentication required',
    });

    const missing = await resolveCallerContext({ headers: {} });
    expect(missing).toEqual({
      ok: false,
      status: 401,
      error: 'Authentication required. Sign in or select Demo Mode.',
    });
  });

  it('resolves isolated Demo Mode context only when explicitly requested via header', async () => {
    const { resolveCallerContext } = await import('../../server/auth');

    const demoCtx = await resolveCallerContext({
      headers: {
        'x-marketmate-mode': 'demo',
        'x-demo-session-id': 'sess_123!@#',
      },
    });
    expect(demoCtx).toEqual({
      ok: true,
      mode: 'demo',
      uid: 'demo-merchant',
      demoSessionId: 'sess_123',
    });
  });
});
