import {
  getAuthTimeCookieOptions as getSharedAuthTimeCookieOptions,
  resolveCookieOptions,
  type ResolvedCookieOptions,
} from '@tern-secure/shared/cookie';
import type { CookieDeleteOptions, CookieOptions, TernSecureHandlerOptions } from '@tern-secure/types';

import type { ApiHandlerOptions } from './types';
import { DEFAULT_SESSION_COOKIE_OPTIONS } from './types';

// The defaults and merge logic live in @tern-secure/shared/cookie so the API handler
// and the middleware token refresh always write identical cookies.
export { resolveCookieOptions, type ResolvedCookieOptions };

/** Adds `domain` only when it is set, so unset stays host-only. */
function withDomain<T extends object>(options: T, domain: string | undefined): T & { domain?: string } {
  return domain ? { ...options, domain } : options;
}

/** Options for the idToken, refreshToken and customToken cookies. */
export function getIdTokenCookieOptions(config?: Pick<ApiHandlerOptions, 'cookies'>): ResolvedCookieOptions {
  return resolveCookieOptions(config?.cookies);
}

/** Options for the auth_time cookie; shares `path` and `domain` with the auth cookies. */
export function getAuthTimeCookieOptions(config?: Pick<ApiHandlerOptions, 'cookies'>): CookieOptions {
  return getSharedAuthTimeCookieOptions(config?.cookies);
}

/**
 * Attributes needed to delete the auth cookies. Must match the `path`/`domain`
 * used when they were set, otherwise the browser keeps the original cookie.
 */
export function getCookieDeleteOptions(config?: Pick<ApiHandlerOptions, 'cookies'>): CookieDeleteOptions {
  const { path, httpOnly, secure, sameSite, domain } = resolveCookieOptions(config?.cookies);
  return withDomain({ path, httpOnly, secure, sameSite }, domain);
}

export function getSessionCookieOptions(config?: TernSecureHandlerOptions): ResolvedCookieOptions {
  return resolveCookieOptions(config?.cookies, DEFAULT_SESSION_COOKIE_OPTIONS);
}

export function getDeleteOptions(options?: {
  cookies?: ApiHandlerOptions['cookies'];
  revokeRefreshTokensOnSignOut?: boolean;
}): CookieDeleteOptions & { revokeRefreshTokensOnSignOut?: boolean } {
  return {
    ...getCookieDeleteOptions(options),
    revokeRefreshTokensOnSignOut: options?.revokeRefreshTokensOnSignOut ?? true,
  };
}
