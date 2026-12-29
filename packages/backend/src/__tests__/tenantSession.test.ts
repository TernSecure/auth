import { generateKeyPairSync } from 'node:crypto';

import { decodeJwt } from 'jose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { verifyToken, auths, cookieStore } = vi.hoisted(() => ({
  verifyToken: vi.fn(),
  auths: new Map<string, any>(),
  cookieStore: { get: vi.fn(), set: vi.fn(), delete: vi.fn() },
}));
vi.mock('../tokens/verify', () => ({ verifyToken }));
vi.mock('../app-check', () => ({ getAppCheck: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: async () => cookieStore }));
vi.mock('firebase-admin/app-check', () => ({ getAppCheck: vi.fn() }));
vi.mock('firebase-admin', () => {
  const pool = (name: string) => {
    if (!auths.has(name)) {
      auths.set(name, {
        verifyIdToken: vi.fn(),
        verifySessionCookie: vi.fn(),
        revokeRefreshTokens: vi.fn(),
      });
    }
    return auths.get(name);
  };
  const auth = () => Object.assign(pool('default'), { tenantManager: () => ({ authForTenant: pool }) });
  return { default: { apps: [{}], auth, firestore: vi.fn() } };
});

import { ClearNextSessionCookie } from '../admin/nextSessionTernSecure';
import { clearSessionCookie } from '../admin/sessionTernSecure';
import { getAuth } from '../auth';

const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const exchange = vi.fn();
const session = (tenant?: string) => ({
  uid: 'u1',
  sub: 'u1',
  auth_time: 1,
  email_verified: true,
  firebase: { sign_in_provider: 'password', ...(tenant && { tenant }) },
});

beforeEach(() => {
  vi.resetAllMocks();
  auths.forEach((auth, name) => name !== 'default' && auths.delete(name));
  vi.stubEnv('FIREBASE_PRIVATE_KEY', privateKey);
  vi.stubEnv('FIREBASE_CLIENT_EMAIL', 'sdk@example.test');
  exchange.mockResolvedValue({ idToken: 'id', refreshToken: 'refresh' });
});

describe('creating a session (TAS-49)', () => {
  const create = (options = {}) =>
    getAuth({
      apiKey: 'key',
      apiClient: { tokens: { exchangeCustomForIdAndRefreshTokens: exchange } },
      ...options,
    } as any).createCustomIdAndRefreshToken('token', { referer: 'https://app.example' });

  it('keeps the tenant of the verified token', async () => {
    verifyToken.mockResolvedValue({ data: session('acme-1') });

    // A tenant from the configuration does not replace the one in the token.
    await create({ tenantId: 'other-2' });

    const [, body] = exchange.mock.calls[0];
    expect(body.tenantId).toBe('acme-1');
    expect(decodeJwt(body.token)).toMatchObject({ uid: 'u1', tenant_id: 'acme-1' });
  });

  it('stays in the default pool when the token has no tenant', async () => {
    verifyToken.mockResolvedValue({ data: session() });

    await create();

    const [, body] = exchange.mock.calls[0];
    expect(body).not.toHaveProperty('tenantId');
    expect(decodeJwt(body.token)).not.toHaveProperty('tenant_id');
  });

  it('does not ask Firebase for a session when the token is not valid', async () => {
    verifyToken.mockResolvedValue({ errors: [new Error('invalid')] });

    await expect(create()).rejects.toThrow('invalid');
    expect(exchange).not.toHaveBeenCalled();
  });
});

describe('signing out (TAS-49)', () => {
  const signOuts = {
    clearSessionCookie: () => clearSessionCookie(cookieStore as any, { cookies: {} }),
    ClearNextSessionCookie: () => ClearNextSessionCookie(''),
  };

  it.each(Object.entries(signOuts))('%s ends the session in its own tenant', async (_, signOut) => {
    cookieStore.get.mockReturnValue({ value: 'cookie' });
    auths.get('default').verifySessionCookie.mockResolvedValue(session('acme-1'));

    expect((await signOut()).success).toBe(true);

    expect(auths.get('acme-1').revokeRefreshTokens).toHaveBeenCalledWith('u1');
    expect(auths.get('default').revokeRefreshTokens).not.toHaveBeenCalled();
  });

  it.each(Object.entries(signOuts))('%s ends a session without a tenant in the default pool', async (_, signOut) => {
    cookieStore.get.mockReturnValue({ value: 'cookie' });
    auths.get('default').verifySessionCookie.mockResolvedValue(session());

    expect((await signOut()).success).toBe(true);

    expect(auths.get('default').revokeRefreshTokens).toHaveBeenCalledWith('u1');
  });

  it('uses the ID token when there is no session cookie', async () => {
    cookieStore.get.mockImplementation((name: string) => (name === '__session' ? undefined : { value: 'id' }));
    auths.get('default').verifyIdToken.mockResolvedValue(session('acme-1'));

    await ClearNextSessionCookie();

    expect(auths.get('acme-1').revokeRefreshTokens).toHaveBeenCalledWith('u1');
  });
});
