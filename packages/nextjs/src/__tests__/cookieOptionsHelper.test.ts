import {
  DEFAULT_AUTH_COOKIE_OPTIONS,
  getAuthTimeCookieOptions as getSharedAuthTimeCookieOptions,
  resolveCookieOptions as resolveSharedCookieOptions,
} from '@tern-secure/shared/cookie';
import { describe, expect, it } from 'vitest';

import {
  getAuthTimeCookieOptions,
  getCookieDeleteOptions,
  getDeleteOptions,
  getIdTokenCookieOptions,
  resolveCookieOptions,
} from '../app-router/admin/cookieOptionsHelper';
import { DEFAULT_ID_REFRESH_TOKEN_COOKIE_OPTIONS } from '../app-router/admin/types';

const ONE_YEAR = 365 * 24 * 60 * 60;

describe('cookie options (TAS-8)', () => {
  it('uses the defaults when cookies are not configured', () => {
    const options = getIdTokenCookieOptions({});
    expect(options).toEqual({
      path: '/',
      httpOnly: true,
      secure: DEFAULT_ID_REFRESH_TOKEN_COOKIE_OPTIONS.secure,
      sameSite: 'strict',
      maxAge: ONE_YEAR,
      priority: 'high',
    });
    expect(options).not.toHaveProperty('domain');
  });

  it('keeps defaults for fields a partial config leaves unset', () => {
    const options = getIdTokenCookieOptions({ cookies: { maxAge: 60 } });
    expect(options.maxAge).toBe(60);
    expect(options.path).toBe('/');
    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe('strict');
  });

  it('applies a configured domain', () => {
    const options = getIdTokenCookieOptions({ cookies: { domain: '.app.ternsecure.com' } });
    expect(options.domain).toBe('.app.ternsecure.com');
  });

  it('treats a blank domain as unset (host-only)', () => {
    expect(getIdTokenCookieOptions({ cookies: { domain: '  ' } })).not.toHaveProperty('domain');
  });

  it('is idempotent, so resolving in the handler factory and again later is safe', () => {
    const once = resolveCookieOptions({ domain: '.app.ternsecure.com', maxAge: 60 });
    expect(resolveCookieOptions(once)).toEqual(once);
  });

  it('gives the auth_time cookie the same path and domain', () => {
    const options = getAuthTimeCookieOptions({ cookies: { domain: '.app.ternsecure.com', path: '/app' } });
    expect(options).toEqual({
      path: '/app',
      domain: '.app.ternsecure.com',
      secure: true,
      sameSite: 'strict',
      maxAge: ONE_YEAR,
    });
  });

  it('uses the same defaults as the middleware token refresh (TAS-13)', () => {
    expect(DEFAULT_ID_REFRESH_TOKEN_COOKIE_OPTIONS).toEqual(DEFAULT_AUTH_COOKIE_OPTIONS);
    const cookies = { domain: '.app.ternsecure.com', maxAge: 60 };
    expect(getIdTokenCookieOptions({ cookies })).toEqual(resolveSharedCookieOptions(cookies));
    expect(getAuthTimeCookieOptions({ cookies })).toEqual(getSharedAuthTimeCookieOptions(cookies));
  });

  it('deletes with the same path and domain the cookies were set with', () => {
    const cookies = { domain: '.app.ternsecure.com', path: '/app' };
    const set = getIdTokenCookieOptions({ cookies });
    const del = getCookieDeleteOptions({ cookies });
    expect(del.domain).toBe(set.domain);
    expect(del.path).toBe(set.path);
  });

  it('getDeleteOptions carries domain and the revoke flag', () => {
    const options = getDeleteOptions({ cookies: { domain: '.app.ternsecure.com' } });
    expect(options.domain).toBe('.app.ternsecure.com');
    expect(options.revokeRefreshTokensOnSignOut).toBe(true);
    expect(getDeleteOptions()).not.toHaveProperty('domain');
  });
});
