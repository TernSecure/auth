import type { CookieDeleteOptions, CookieOptions, TernSecureHandlerOptions } from '@tern-secure/types';

import type { ApiHandlerOptions } from './types';
import { DEFAULT_ID_REFRESH_TOKEN_COOKIE_OPTIONS, DEFAULT_SESSION_COOKIE_OPTIONS } from './types';

const ONE_YEAR_IN_SECONDS = 365 * 24 * 60 * 60;

export type ResolvedCookieOptions = Required<
  Pick<CookieOptions, 'path' | 'httpOnly' | 'secure' | 'sameSite'>
> &
  Pick<CookieOptions, 'maxAge' | 'priority' | 'domain'>;

/**
 * Returns a usable cookie domain, or undefined for a host-only cookie.
 * Blank strings are treated as unset.
 */
function normalizeDomain(domain: string | undefined): string | undefined {
  const trimmed = domain?.trim();
  return trimmed ? trimmed : undefined;
}

/** Adds `domain` only when it is set, so unset stays host-only. */
function withDomain<T extends object>(options: T, domain: string | undefined): T & { domain?: string } {
  return domain ? { ...options, domain } : options;
}

/**
 * Merges user cookie options over the defaults, field by field.
 * `ApiHandlerOptions.cookies` is the source of truth; any field it leaves unset uses
 * `DEFAULT_ID_REFRESH_TOKEN_COOKIE_OPTIONS`. Safe to call on already-resolved options.
 */
export function resolveCookieOptions(
  cookies?: CookieOptions,
  defaults: CookieOptions = DEFAULT_ID_REFRESH_TOKEN_COOKIE_OPTIONS,
): ResolvedCookieOptions {
  return withDomain(
    {
      path: cookies?.path ?? defaults.path ?? '/',
      httpOnly: cookies?.httpOnly ?? defaults.httpOnly ?? true,
      secure: cookies?.secure ?? defaults.secure ?? process.env.NODE_ENV === 'production',
      sameSite: cookies?.sameSite ?? defaults.sameSite ?? 'strict',
      maxAge: cookies?.maxAge ?? defaults.maxAge,
      priority: cookies?.priority ?? defaults.priority,
    },
    normalizeDomain(cookies?.domain ?? defaults.domain),
  );
}

/** Options for the idToken, refreshToken and customToken cookies. */
export function getIdTokenCookieOptions(config?: Pick<ApiHandlerOptions, 'cookies'>): ResolvedCookieOptions {
  return resolveCookieOptions(config?.cookies);
}

/**
 * Options for the auth_time cookie. It keeps its own fixed attributes (readable by the client,
 * always secure, one year) but shares `path` and `domain` with the auth cookies so it is
 * visible on the same hosts and cleared together with them.
 */
export function getAuthTimeCookieOptions(config?: Pick<ApiHandlerOptions, 'cookies'>): CookieOptions {
  const { path, domain } = resolveCookieOptions(config?.cookies);
  return withDomain({ path, secure: true, maxAge: ONE_YEAR_IN_SECONDS }, domain);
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
