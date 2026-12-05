import type { StringValue } from '@tern-secure/shared/ms';
import type { CookieOptions } from '@tern-secure/types';

import type { AppCheckOptions, CheckRevokedOptions } from '../adapters';
import type { ApiClient } from '../fireRestApi';
import type { TernSecureConfig, TernSecureUserData, VerifyTokenVOptions } from './verify';

export type SessionCookieAttributes = {
  path?: string;
  domain?: string;
  expires?: Date;
  maxAge?: number;
  secure?: boolean;
  httpOnly?: boolean;
  sameSite?: 'lax' | 'strict' | 'none';
};

export type SessionCookieFromMiddleware = {
  name: string;
  attributes: SessionCookieAttributes;
  revokeRefreshTokensOnSignOut?: boolean;
};

export type MiddlewareCookiesOptions = {
  session_cookie: SessionCookieFromMiddleware;
};


export type AuthenticateFireRequestOptions = {
  signInUrl?: string;
  signUpUrl?: string;
  checkRevoked?: CheckRevokedOptions;
  apiClient?: ApiClient;
  apiUrl?: string;
  apiVersion?: string;
  firebaseConfig?: TernSecureConfig
} & VerifyTokenVOptions;

export type AuthenticateRequestOptions = {
  tenantId?: string;
  signInUrl?: string;
  signUpUrl?: string;
  checkRevoked?: CheckRevokedOptions;
  apiClient?: ApiClient;
  apiKey?: string;
  apiUrl?: string;
  apiVersion?: string;
  session?: { maxAge?: StringValue };
  debug?: boolean;
  enableCustomToken?: boolean;
  revokeRefreshTokensOnSignOut?: boolean;
  appCheck?: AppCheckOptions;
  /**
   * Attributes for the auth cookies written when an expired ID token is refreshed
   * (middleware) and when cookies are created or cleared (API handler).
   * Optional; each unset field uses `DEFAULT_AUTH_COOKIE_OPTIONS`. Pass the same value to
   * the middleware and the API handler, e.g. `domain: '.app.ternsecure.com'`.
   */
  cookies?: CookieOptions;
} & VerifyTokenVOptions;

export type { TernSecureUserData };


