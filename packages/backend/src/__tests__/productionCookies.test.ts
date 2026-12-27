import type { CookieStore } from '@tern-secure/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SHARED_DOMAIN = '.app.ternsecure.com';

vi.mock('../utils/admin-init', () => ({ getAuthForTenant: () => ({}) }));

describe('production auth cookies (TAS-19)', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    // The default `secure` is read from NODE_ENV when the module loads.
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const load = async () => {
    const { constants } = await import('../constants.js');
    const cookie = await import('../tokens/cookie.js');
    return { ...cookie, Cookies: constants.Cookies };
  };

  it('writes a cookie that browsers accept on a shared domain', async () => {
    const { Cookies, getCookieNameEnvironment, getCookiePrefix, resolveCookieOptions, serializeCookie } =
      await load();

    const header = serializeCookie(
      getCookieNameEnvironment(Cookies.IdToken, getCookiePrefix()),
      'token',
      resolveCookieOptions({ domain: SHARED_DOMAIN }),
    );

    expect(header.startsWith(`__Secure-${Cookies.IdToken}=token;`)).toBe(true);
    expect(header).toContain(`Domain=${SHARED_DOMAIN}`);
    expect(header).toContain('; Secure');
  });

  it('reads the same cookie names it writes', async () => {
    const { Cookies } = await load();
    const { createRequestProcessor } = await import('../tokens/c-authenticateRequestProcessor.js');
    const { createTernSecureRequest } = await import('../tokens/ternSecureRequest.js');

    const request = createTernSecureRequest(
      new Request('https://acme.app.ternsecure.com/', {
        headers: {
          cookie: `__Secure-${Cookies.IdToken}=id; __Secure-${Cookies.Refresh}=refresh`,
        },
      }),
    );
    const context = createRequestProcessor(request, { apiKey: 'key' });

    expect(context.idTokenInCookie).toBe('id');
    expect(context.refreshTokenInCookie).toBe('refresh');
  });

  it.each([SHARED_DOMAIN, undefined])('deletes with Secure on sign-out (domain %s)', async domain => {
    const { Cookies } = await load();
    const { clearSessionCookie } = await import('../admin/sessionTernSecure.js');
    const store = {
      get: vi.fn().mockResolvedValue({ value: undefined }),
      set: vi.fn(),
      delete: vi.fn().mockResolvedValue(undefined),
    } satisfies CookieStore;

    const result = await clearSessionCookie(store, { cookies: { domain } });

    expect(result.success).toBe(true);
    for (const name of [Cookies.IdToken, Cookies.Refresh]) {
      const call = store.delete.mock.calls.find(([deleted]) => deleted === `__Secure-${name}`);
      expect(call?.[1]).toMatchObject({ path: '/', secure: true });
      expect(call?.[1].domain).toBe(domain);
    }
  });
});
