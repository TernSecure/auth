import type { AuthenticateRequestOptions } from '@tern-secure/backend';
import { DEFAULT_AUTH_COOKIE_OPTIONS } from '@tern-secure/shared/cookie';
import type {
  AuthEndpoint,
  AuthSubEndpoint,
  CookieEndpointConfig,
  CookieOpts as CookieOptions,
  CorsOptions,
  EndpointConfig,
  SecurityOptions,
  SessionEndpointConfig,
  SessionSubEndpoint,
  SignInEndpointConfig,
  SignInSubEndpoint,
  TernSecureHandlerOptions,
  TokenCookieConfig
} from '@tern-secure/types';
import { type NextResponse } from 'next/server';

import type { EmailCodeOptions } from './emailCode';



export const DEFAULT_CORS_OPTIONS: CorsOptions = {
  allowedOrigins: [],
  allowedMethods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  allowCredentials: true,
  maxAge: 86400, // 24 hours
};

export const DEFAULT_SESSION_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  path: '/',
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 12 * 60 * 60 * 24, // twelve days
  priority: 'high',
};

/**
 * Defaults for the auth cookies (idToken, refreshToken, customToken), shared with the middleware.
 * Any field left unset in `cookies` falls back to the value here.
 * `domain` has no default: the cookie is host-only unless a domain is configured.
 */
export const DEFAULT_ID_REFRESH_TOKEN_COOKIE_OPTIONS: CookieOptions = { ...DEFAULT_AUTH_COOKIE_OPTIONS };

export const FIXED_TOKEN_CONFIGS = {
  id: {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    maxAge: 3600, // 1 hour
  },
  refresh: {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    maxAge: 3600 * 24 * 30, // 30 days (changes when user events occur)
  },
  signature: {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    maxAge: 3600 * 24 * 7, // 1 week (as needed)
  },
  custom: {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    maxAge: 3600 * 24 * 7, // 1 week (as needed)
  },
} as const;

export const DEFAULT_SECURITY_OPTIONS: SecurityOptions = {
  requireCSRF: true,
  allowedReferers: [],
  requiredHeaders: {},
  ipWhitelist: [],
  userAgent: {
    block: [],
    allow: [],
  },
};

export const DEFAULT_ENDPOINT_CONFIG: EndpointConfig = {
  enabled: true,
  methods: ['GET', 'POST'],
  requireAuth: false,
  security: DEFAULT_SECURITY_OPTIONS,
};

export const DEFAULT_COOKIE_REQUEST_CONFIG: CookieEndpointConfig = {
  ...DEFAULT_ENDPOINT_CONFIG,
  subEndpoints: {
    get: {
      enabled: true,
      methods: ['GET'],
      requireAuth: false,
      security: {
        requireCSRF: true,
        allowedReferers: [],
      },
    },
  },
};

export const DEFAULT_SESSIONS_CONFIG: SessionEndpointConfig = {
  ...DEFAULT_ENDPOINT_CONFIG,
  subEndpoints: {
    verify: {
      enabled: true,
      methods: ['GET'],
      requireAuth: false,
      security: {
        requireCSRF: true,
        allowedReferers: [],
      },
    },
    createsession: {
      enabled: true,
      methods: ['POST'],
      requireAuth: false,
      security: {
        requireCSRF: true,
      },
    },
    refresh: {
      enabled: true,
      methods: ['POST'],
      requireAuth: true,
      security: {
        requireCSRF: true,
      },
    },
    revoke: {
      enabled: true,
      methods: ['POST'],
      requireAuth: true,
      security: {
        requireCSRF: true,
      },
    },
  },
};

export const DEFAULT_SIGNINS_CONFIG: SignInEndpointConfig = {
  ...DEFAULT_ENDPOINT_CONFIG,
  subEndpoints: {
    resetPasswordEmail: {
      enabled: true,
      methods: ['POST'],
      requireAuth: false
    },
  },
};

export const DEFAULT_HANDLER_OPTIONS: Required<TernSecureHandlerOptions> & {
  endpoints: Required<NonNullable<TernSecureHandlerOptions['endpoints']>>;
} = {
  cors: DEFAULT_CORS_OPTIONS,
  cookies: DEFAULT_SESSION_COOKIE_OPTIONS,
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 100,
    skipSuccessful: false,
    skipFailedRequests: false,
  },
  security: DEFAULT_SECURITY_OPTIONS,
  endpoints: {
    cookies: DEFAULT_COOKIE_REQUEST_CONFIG,
    sessions: DEFAULT_SESSIONS_CONFIG,
    signIns: DEFAULT_SIGNINS_CONFIG,
  },
  tenantId: '',
  revokeRefreshTokensOnSignOut: true,
  enableCustomToken: false,
  debug: false,
  environment: 'production',
  basePath: '/api/auth',
};

export interface ValidationResult {
  error?: NextResponse;
  data?: any;
}

export interface ValidationConfig {
  cors?: CorsOptions;
  security?: SecurityOptions;
  endpoint?: {
    name: AuthEndpoint;
    config: EndpointConfig;
  };
  subEndpoint?: {
    name: SessionSubEndpoint;
    config: EndpointConfig;
  };
  requireIdToken?: boolean;
  requireCsrfToken?: boolean;
}

export interface ComprehensiveValidationResult {
  isValid: boolean;
  error?: Response;
  corsResponse?: Response;
  sessionData?: {
    body: any;
    idToken?: string;
    csrfToken?: string;
  };
}

export type suffix = 'session' | 'id' | 'refresh' | 'signature' | 'custom';

export class CookieUtils {
  static getCookieName(namePrefix: string, tokenType: suffix): string {
    return `${namePrefix}.${tokenType}`;
  }

  static getCookieNames(namePrefix: string) {
    return {
      session: this.getCookieName(namePrefix, 'session'),
      id: this.getCookieName(namePrefix, 'id'),
      refresh: this.getCookieName(namePrefix, 'refresh'),
      signature: this.getCookieName(namePrefix, 'signature'),
      custom: this.getCookieName(namePrefix, 'custom'),
    };
  }

  static getSessionConfig(cookieOptions: CookieOptions): TokenCookieConfig {
    return {
      path: cookieOptions.path ?? '/',
      httpOnly: cookieOptions.httpOnly ?? true,
      sameSite: cookieOptions.sameSite ?? 'lax',
      maxAge: cookieOptions.maxAge ?? 3600 * 24 * 7,
    };
  }

  static getFixedTokenConfig(
    tokenType: Exclude<suffix, 'session'>,
  ): TokenCookieConfig {
    const fixedConfig = FIXED_TOKEN_CONFIGS[tokenType];

    return {
      path: fixedConfig.path,
      httpOnly: fixedConfig.httpOnly,
      sameSite: fixedConfig.sameSite,
      maxAge: fixedConfig.maxAge,
    };
  }

  static validateSessionMaxAge(maxAge: number): boolean {
    const minAge = 300; // 5 minutes
    const maxAgeLimit = 3600 * 24 * 14; // 2 weeks
    return maxAge >= minAge && maxAge <= maxAgeLimit;
  }
}

/**
 * API Handler Options - Unified with Middleware
 * 
 * Since API routes are protected by middleware, they use the same
 * AuthenticateRequestOptions type. No separate config needed.
 * 
 * Key fields used by API handlers:
 * - tenantId: Multi-tenant support
 * - enableCustomToken: Whether to create custom token cookie
 * - debug: Debug logging
 * - revokeRefreshTokensOnSignOut: Token revocation behavior
 * 
 * Fields handled by middleware (not needed in API):
 * - firebaseConfig: Used for authentication
 * - firebaseAdminConfig: Server-side Firebase admin
 * - checkRevoked: Token revocation checking
 */
export type ApiHandlerOptions = AuthenticateRequestOptions & {
  /**
   * Attributes for the auth cookies, used when they are created, refreshed and cleared.
   * Optional; each unset field falls back to `DEFAULT_ID_REFRESH_TOKEN_COOKIE_OPTIONS`:
   * - path: '/'
   * - httpOnly: true
   * - secure: true in production
   * - sameSite: 'strict' (still works across sibling subdomains of the same site)
   * - maxAge: one year
   * - priority: 'high'
   * - domain: unset (host-only). Set e.g. '.app.ternsecure.com' to share across subdomains.
   */
  cookies?: CookieOptions;
  /** One-time codes sent by email. Off unless set. */
  emailCode?: EmailCodeOptions;
};

export const DEFAULT_API_HANDLER_OPTIONS: Partial<ApiHandlerOptions> = {
    tenantId: undefined,
    cookies: DEFAULT_ID_REFRESH_TOKEN_COOKIE_OPTIONS,
    enableCustomToken: false,
    debug: false,
    revokeRefreshTokensOnSignOut: true,
};

export {
  AuthEndpoint,
  AuthSubEndpoint,
  CookieOptions,
  CorsOptions,
  SecurityOptions,
  SessionSubEndpoint,
  EndpointConfig,
  SessionEndpointConfig,
  SignInEndpointConfig,
  SignInSubEndpoint,
  TernSecureHandlerOptions,
};
