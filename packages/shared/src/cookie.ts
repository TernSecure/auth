import type { CookieOptions, CookieStore } from '@tern-secure/types';
import Cookies from 'js-cookie';

type removeCookieParams = {
  path?: string;
  domain?: string;
};

export function cookieHandler(cookieNanme: string) {
  return {
    set(value: string, options: Cookies.CookieAttributes = {}): void {
      Cookies.set(cookieNanme, value, options);
    },
    get() {
      return Cookies.get(cookieNanme);
    },
    remove(removeCookieParams?: removeCookieParams) {
      Cookies.remove(cookieNanme, removeCookieParams);
    },
  };
}

export type CookieAttributes = Cookies.CookieAttributes;

export function serverCookieHandler(response: Response): CookieStore {
  const getCookie = async (name: string): Promise<{ value: string | undefined }> => {
    const cookies = response.headers.get('cookie');
    if (!cookies) return { value: undefined };

    const match = cookies.match(new RegExp(`${name}=([^;]+)`));
    return { value: match ? decodeURIComponent(match[1]) : undefined };
  };

  const setCookie = async (
    name: string,
    value: string,
    options: CookieOptions = {},
  ): Promise<void> => {
    const { maxAge, httpOnly = true, secure = true, sameSite = 'strict', path = '/' } = options;

    let cookieString = `${name}=${encodeURIComponent(value)}`;

    if (maxAge) cookieString += `; Max-Age=${maxAge}`;
    if (httpOnly) cookieString += '; HttpOnly';
    if (secure) cookieString += '; Secure';
    if (sameSite) cookieString += `; SameSite=${sameSite}`;
    if (path) cookieString += `; Path=${path}`;

    response.headers.append('Set-Cookie', cookieString);
  };

  const deleteCookie = async (name: string): Promise<void> => {
    await setCookie(name, '', {
      maxAge: 0,
      httpOnly: true,
      secure: true,
      path: '/',
    });
  };

  return {
    get: getCookie,
    set: setCookie,
    delete: deleteCookie,
  };
}

/**
 * Name prefix of the ID token and refresh token cookies.
 * Production uses `__Secure-`, not `__Host-`: browsers reject a `__Host-` cookie that has
 * a `Domain`, which `cookies.domain` sets. `__Secure-` needs the `Secure` attribute on
 * every write, including a delete.
 */
export const getCookiePrefix = (): string => {
  const isProduction = process.env.NODE_ENV === 'production';
  return isProduction ? '__Secure-' : '__dev_';
};

export const getCookieName = (baseName: string, prefix?: string): string => {
  return prefix ? `${prefix}${baseName}` : baseName;
};

const ONE_YEAR_IN_SECONDS = 365 * 24 * 60 * 60;

/**
 * Default attributes for the auth cookies (idToken, refreshToken, customToken).
 * Shared by the API handler and the middleware so both write identical cookies.
 * `domain` has no default: the cookie is host-only unless a domain is configured.
 */
export const DEFAULT_AUTH_COOKIE_OPTIONS: Readonly<CookieOptions> = Object.freeze({
  httpOnly: true,
  path: '/',
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: ONE_YEAR_IN_SECONDS,
  priority: 'high',
});

export type ResolvedCookieOptions = Required<
  Pick<CookieOptions, 'path' | 'httpOnly' | 'secure' | 'sameSite'>
> &
  Pick<CookieOptions, 'maxAge' | 'priority' | 'domain'>;

/** Returns a usable cookie domain, or undefined (host-only). Blank strings count as unset. */
const normalizeDomain = (domain: string | undefined): string | undefined => {
  const trimmed = domain?.trim();
  return trimmed ? trimmed : undefined;
};

/** Adds `domain` only when it is set, so an unset domain stays host-only. */
const withDomain = <T extends object>(options: T, domain: string | undefined): T & { domain?: string } => {
  return domain ? { ...options, domain } : options;
};

/**
 * Merges configured cookie options over the defaults, field by field.
 * Every field is optional; each unset field uses `defaults`. Idempotent.
 */
export function resolveCookieOptions(
  cookies?: CookieOptions,
  defaults: CookieOptions = DEFAULT_AUTH_COOKIE_OPTIONS,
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

/**
 * Options for the auth_time cookie. It keeps fixed attributes (readable by the client,
 * always secure, strict, one year) but shares `path` and `domain` with the auth cookies
 * so it is visible on the same hosts and cleared together with them.
 */
export function getAuthTimeCookieOptions(cookies?: CookieOptions): CookieOptions {
  const { path, domain } = resolveCookieOptions(cookies);
  return withDomain(
    { path, secure: true, sameSite: 'strict' as const, maxAge: ONE_YEAR_IN_SECONDS },
    domain,
  );
}
