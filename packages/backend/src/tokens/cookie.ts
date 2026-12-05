import {
  getAuthTimeCookieOptions,
  getCookieName as getCookieNameEnvironment,
  getCookiePrefix,
  resolveCookieOptions,
} from '@tern-secure/shared/cookie';
import type { CookieOptions } from '@tern-secure/types';
import { serialize } from 'cookie';

export const getCookieName = (cookieDirective: string): string => {
  return cookieDirective.split(';')[0]?.split('=')[0];
};

export const getCookieValue = (cookieDirective: string): string => {
  return cookieDirective.split(';')[0]?.split('=')[1];
};

/**
 * Builds a `Set-Cookie` header value from cookie options.
 * `domain` is only written when set, so an unset domain keeps the cookie host-only.
 */
export const serializeCookie = (name: string, value: string, options: CookieOptions): string => {
  return serialize(name, value, {
    path: options.path,
    domain: options.domain || undefined,
    maxAge: options.maxAge,
    expires: options.expires,
    httpOnly: options.httpOnly,
    secure: options.secure,
    sameSite: options.sameSite,
    priority: options.priority,
    partitioned: options.partitioned,
  });
};

export { getAuthTimeCookieOptions, getCookieNameEnvironment, getCookiePrefix, resolveCookieOptions };
