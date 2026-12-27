import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('firebase/app', () => ({ getApps: vi.fn(() => []), initializeApp: vi.fn(() => ({})) }));
vi.mock('firebase/app-check', () => ({
  initializeAppCheck: vi.fn(),
  ReCaptchaEnterpriseProvider: vi.fn(),
  ReCaptchaV3Provider: vi.fn(),
}));
vi.mock('firebase/installations', () => ({ getInstallations: vi.fn() }));
vi.mock('firebase/auth', async importOriginal => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    initializeAuth: vi.fn(),
  };
});

type FakeAuth = { tenantId: string | null; currentUser: { uid: string; tenantId: string | null } | null };

let TernSecureAuth: typeof import('../ternsecure').TernSecureAuth;
let initializeAuth: ReturnType<typeof vi.fn>;

beforeAll(async () => {
  ({ TernSecureAuth } = await import('../ternsecure'));
  initializeAuth = (await import('firebase/auth')).initializeAuth as unknown as ReturnType<typeof vi.fn>;
});

const instanceWithAuth = (auth: FakeAuth) => {
  const instance = new TernSecureAuth('https://example.test/api/auth');
  (instance as any).auth = auth;
  return instance;
};

describe('TernSecureAuth.setTenantId (TAS-9, setter)', () => {
  it('sets auth.tenantId on the existing Auth instance without initializing Firebase again', () => {
    const auth: FakeAuth = { tenantId: null, currentUser: null };
    const instance = instanceWithAuth(auth);

    instance.setTenantId('acme-1');

    expect(auth.tenantId).toBe('acme-1');
    expect(instance.tenantId).toBe('acme-1');
    expect(initializeAuth).not.toHaveBeenCalled();
  });

  it('does not change a user who is already signed in', () => {
    const user = { uid: 'u1', tenantId: 'pbx-2' };
    const auth: FakeAuth = { tenantId: 'pbx-2', currentUser: user };
    const instance = instanceWithAuth(auth);

    instance.setTenantId('acme-1');

    expect(auth.currentUser).toBe(user);
    expect(auth.currentUser?.tenantId).toBe('pbx-2');
  });

  it('null or empty goes back to project-level sign-in', () => {
    const auth: FakeAuth = { tenantId: 'acme-1', currentUser: null };
    const instance = instanceWithAuth(auth);

    instance.setTenantId(null);
    expect(auth.tenantId).toBeNull();

    instance.setTenantId('acme-1');
    instance.setTenantId('  ');
    expect(auth.tenantId).toBeNull();
  });

  it('throws before the instance is loaded', () => {
    const instance = new TernSecureAuth('https://example.test/api/auth');
    expect(() => instance.setTenantId('acme-1')).toThrow(/before the instance was loaded/);
  });
});
