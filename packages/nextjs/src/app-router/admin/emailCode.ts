import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

import type { RequestProcessorContext } from '@tern-secure/backend';
import { signInVerifiedEmail } from '@tern-secure/backend/admin';
import { getCookieName, getCookiePrefix } from '@tern-secure/shared/cookie';
import type { NextResponse } from 'next/server';

import { createApiErrorResponse, createApiSuccessResponse } from './responses';
import { resolveSignInTenant } from './signInTenant';
import type { ApiHandlerOptions } from './types';

/**
 * Keeps codes and counters. It must be shared by all server instances. Every method must
 * throw when the store cannot be reached: the request is then refused.
 */
export interface EmailCodeStore {
  /** Saves a value for `ttlSeconds`, replacing the one before. */
  set(key: string, value: string, ttlSeconds: number): Promise<unknown>;
  get(key: string): Promise<string | null>;
  /** Removes a key. True only for the one call that removed it (Redis: `DEL` returned 1). */
  delete(key: string): Promise<boolean>;
  /**
   * Adds 1 and returns the new number, in one step. The key expires `ttlSeconds` after it was
   * created: later calls must not extend it, and it must never be left without an expiry.
   */
  increment(key: string, ttlSeconds: number): Promise<number>;
}

export type EmailCodeFlow = 'sign_up' | 'sign_in';

export interface EmailCodeMessage {
  email: string;
  code: string;
  flow: EmailCodeFlow;
  expiresInMinutes: number;
}

export interface EmailCodeOptions {
  /**
   * What a code can be used for.
   * - `sign_up`: creates the account, or signs in to the one the address already has. Only in
   *   the `tenantId` of the handler, or in the default pool. A tenant sent by the browser is
   *   refused, or anyone could join any tenant.
   * - `sign_in`: signs in to an existing account, also in a tenant sent by the browser.
   */
  flows: EmailCodeFlow[];
  store: EmailCodeStore;
  /** Sends the email. Must throw when it was not accepted. Never log the code. */
  sendEmail: (message: EmailCodeMessage) => Promise<unknown>;
  /** Hashes codes and addresses before they are stored. At least 32 random characters. */
  secret: string;
  /**
   * The IP address used to limit requests. By default `x-real-ip`, then the first address of
   * `x-forwarded-for`. Set it if your host lets visitors choose those headers.
   */
  getIpAddress?: (request: Request) => string | undefined;
  /**
   * A fixed 6-digit code for addresses at `example.test`, which get no email. For tests only:
   * leave it out in production. It is ignored when `VERCEL_ENV` is `production`.
   */
  testCode?: string;
}

type Config = Pick<ApiHandlerOptions, 'tenantId' | 'emailCode'>;

const CODE_TTL = 10 * 60;
const LIMIT_WINDOW = 60 * 60;
const MAX_ATTEMPTS = 5;
const MAX_EMAILS_PER_ADDRESS = 5;
const MAX_EMAILS_PER_IP = 20;

const CODE_PATTERN = /^\d{6}$/;
const EMAIL_PATTERN = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]+$/;
const TEST_DOMAIN = '@example.test';

const noStore = (response: NextResponse): NextResponse => {
  response.headers.set('Cache-Control', 'no-store');
  return response;
};

const fail = (code: string, message: string, status: number): NextResponse =>
  noStore(createApiErrorResponse(code, message, status));

const invalidCode = () => fail('INVALID_CODE', 'The code is wrong or has expired.', 400);

const tooMany = () => {
  const response = fail('TOO_MANY_ATTEMPTS', 'Too many attempts. Please try again in an hour.', 429);
  response.headers.set('Retry-After', String(LIMIT_WINDOW));
  return response;
};

/** For a store that failed: without it nothing can be limited or checked. */
const unavailable = (error: unknown) => {
  console.error('[TernSecure] Email code failed:', error instanceof Error ? error.name : 'unknown error');
  return fail('EMAIL_CODE_UNAVAILABLE', 'Codes are not available right now. Please try again later.', 503);
};

/** Groups the addresses one visitor controls: an IPv6 connection usually has a whole /64. */
export function ipGroup(ip: string | undefined): string {
  const address = ip?.trim().toLowerCase();
  if (!address) return 'unknown';
  if (!address.includes(':')) return address;

  const mappedV4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(address);
  if (mappedV4) return mappedV4[1];

  const [head, tail] = address.split('::');
  const start = head ? head.split(':') : [];
  const end = tail ? tail.split(':') : [];
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - start.length - end.length);
  return [...start, ...Array<string>(zeros).fill('0'), ...end]
    .slice(0, 4)
    .map(group => group.replace(/^0+(?=.)/, ''))
    .join(':');
}

const defaultIpAddress = (request: Request): string | undefined =>
  request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0];

type Setup =
  | { error: Response }
  | {
      error?: undefined;
      options: EmailCodeOptions;
      email: string;
      tenantId: string | undefined;
      testCode: string | undefined;
      hash: (...parts: string[]) => string;
    };

/** Everything both requests need before they touch the store. Knows nothing about accounts. */
function prepare(config: Config, flow: EmailCodeFlow, body: Record<string, unknown>): Setup {
  const options = config.emailCode;
  if (!options?.flows?.includes(flow)) {
    return { error: fail('STRATEGY_NOT_ENABLED', 'Codes by email are not enabled.', 400) };
  }
  if (!options.store || !options.sendEmail || !options.secret || options.secret.length < 32) {
    console.error('[TernSecure] emailCode needs a store, sendEmail and a secret of at least 32 characters.');
    return { error: fail('EMAIL_CODE_UNAVAILABLE', 'Codes are not available right now.', 503) };
  }

  const { identifier, tenantId: requestedTenantId } = body;
  const email = typeof identifier === 'string' ? identifier.trim().toLowerCase() : '';
  const invalidEmail = () => fail('INVALID_EMAIL', 'Invalid email format', 400);
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return { error: invalidEmail() };

  let testCode: string | undefined;
  if (email.endsWith(TEST_DOMAIN)) {
    // The domain can never receive an email, so without test codes there is nothing to send.
    if (process.env.VERCEL_ENV === 'production' || !CODE_PATTERN.test(options.testCode ?? '')) {
      return { error: invalidEmail() };
    }
    testCode = options.testCode;
  }

  const tenant = resolveSignInTenant(config.tenantId, requestedTenantId);
  if (!tenant.valid) return { error: fail('INVALID_ARGUMENT', 'Invalid tenant', 400) };
  if (flow === 'sign_up' && tenant.tenantId && tenant.tenantId !== config.tenantId?.trim()) {
    return { error: fail('SIGN_UP_NOT_ALLOWED', 'Sign-up is not available here.', 403) };
  }

  const { secret } = options;
  return {
    options,
    email,
    tenantId: tenant.tenantId,
    testCode,
    // JSON keeps the parts apart, so two different lists never give the same hash.
    hash: (...parts) => createHmac('sha256', secret).update(JSON.stringify(parts)).digest('hex'),
  };
}

type Ready = Extract<Setup, { options: EmailCodeOptions }>;

const codeKey = ({ hash, email, tenantId }: Ready, flow: EmailCodeFlow, browser: string) =>
  `code:${hash('code-key', flow, tenantId ?? '', email, browser)}`;
/** Counted per address only. The tenant comes from the browser and must not give a new count. */
const attemptsKey = ({ hash, email }: Ready) => `attempts:${hash('attempts', email)}`;
/** The prefix keeps a Redis client from reading the value as a number. */
const codeValue = ({ hash }: Ready, key: string, code: string) => `v1:${hash('code', key, code)}`;

const count = async (store: EmailCodeStore, key: string): Promise<number> => {
  const value = await store.increment(key, LIMIT_WINDOW);
  if (!Number.isInteger(value) || value < 1) throw new Error('increment() did not return a count');
  return value;
};

const sameValue = (a: string, b: string): boolean => {
  const [left, right] = [Buffer.from(a), Buffer.from(b)];
  return left.length === right.length && timingSafeEqual(left, right);
};

const browserCookieName = () => getCookieName('email_code', getCookiePrefix());

/** Ties a code to the browser that asked for it. Host-only, and unreadable for scripts. */
const setBrowserCookie = (response: NextResponse, value: string, maxAge: number) => {
  response.cookies.set(browserCookieName(), value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge,
  });
};

/** Sends a new code. The answer is the same whether or not the address has an account. */
export async function requestEmailCode(
  context: RequestProcessorContext,
  config: Config,
  flow: EmailCodeFlow,
  body: Record<string, unknown>,
): Promise<Response> {
  const setup = prepare(config, flow, body);
  if (setup.error) return setup.error;
  const { options, email, hash, testCode } = setup;
  const { store } = options;

  const code = testCode ?? String(randomInt(1_000_000)).padStart(6, '0');
  const browser = randomBytes(32).toString('base64url');
  const key = codeKey(setup, flow, browser);

  try {
    // No attempts left: a new code could not work either.
    if (Number(await store.get(attemptsKey(setup))) >= MAX_ATTEMPTS) return tooMany();

    if (!testCode) {
      const ip = ipGroup((options.getIpAddress ?? defaultIpAddress)(context.request));
      if ((await count(store, `ip:${hash('ip', ip)}`)) > MAX_EMAILS_PER_IP) return tooMany();
      if ((await count(store, `emails:${hash('emails', email)}`)) > MAX_EMAILS_PER_ADDRESS) return tooMany();
    }

    const previousBrowser = context.request.cookies.get(browserCookieName());
    if (previousBrowser) await store.delete(codeKey(setup, flow, previousBrowser));

    await store.set(key, codeValue(setup, key, code), CODE_TTL);
  } catch (error) {
    return unavailable(error);
  }

  if (!testCode) {
    try {
      await options.sendEmail({ email, code, flow, expiresInMinutes: CODE_TTL / 60 });
    } catch {
      // The error may contain the message, and so the code. The app can log its own.
      console.error('[TernSecure] emailCode.sendEmail failed.');
      await store.delete(key).catch(() => undefined);
      return fail('EMAIL_NOT_SENT', 'The email could not be sent. Please try again later.', 502);
    }
  }

  const response = noStore(
    createApiSuccessResponse(
      flow === 'sign_up'
        ? { status: 'missing_requirements', unverifiedFields: ['email_address'], message: 'Code sent' }
        : {
            status: 'needs_first_factor',
            identifier: email,
            supportedFirstFactors: [{ strategy: 'email_code' }],
            message: 'Code sent',
          },
    ),
  );
  setBrowserCookie(response, browser, CODE_TTL);
  return response;
}

const REFUSALS = {
  USER_NOT_FOUND: ['There is no account for this email address.', 400],
  USER_DISABLED: ['This account has been disabled', 403],
  SECOND_FACTOR_REQUIRED: ['This account needs a second step. Sign in with another method.', 403],
} as const;

/** Checks a code. The correct one works once and returns a custom token for the browser. */
export async function attemptEmailCode(
  context: RequestProcessorContext,
  config: Config,
  flow: EmailCodeFlow,
  body: Record<string, unknown>,
): Promise<Response> {
  const setup = prepare(config, flow, body);
  if (setup.error) return setup.error;
  const { options, email, tenantId } = setup;
  const { store } = options;

  const browser = context.request.cookies.get(browserCookieName());
  const { code } = body;
  if (!browser || typeof code !== 'string' || !CODE_PATTERN.test(code)) return invalidCode();

  const key = codeKey(setup, flow, browser);

  try {
    const stored = await store.get(key);
    // Not counted: without this, anyone could block an address without asking for a code.
    if (!stored) return invalidCode();

    // Counted before the comparison, so requests at the same moment get no extra guesses.
    const attempts = await count(store, attemptsKey(setup));
    if (attempts > MAX_ATTEMPTS) {
      await store.delete(key);
      return tooMany();
    }

    if (!sameValue(String(stored), codeValue(setup, key, code))) {
      if (attempts === MAX_ATTEMPTS) await store.delete(key);
      return invalidCode();
    }

    // Of two requests with the correct code, only the one that removes it goes on.
    if ((await store.delete(key)) !== true) return invalidCode();
  } catch (error) {
    return unavailable(error);
  }

  // The address is proven. Failing to reset its count is not a reason to refuse.
  await store.delete(attemptsKey(setup)).catch(() => undefined);

  try {
    const result = await signInVerifiedEmail({ email, tenantId, createUser: flow === 'sign_up' });
    if (result.error !== null) {
      const [message, status] = REFUSALS[result.error];
      return fail(result.error, message, status);
    }

    const response = noStore(
      createApiSuccessResponse({
        status: flow === 'sign_up' ? 'complete' : 'success',
        customToken: result.customToken,
      }),
    );
    setBrowserCookie(response, '', 0);
    return response;
  } catch (error) {
    console.error('[TernSecure] Sign-in after an email code failed:', (error as { code?: string })?.code);
    return fail('SIGN_IN_FAILED', 'Something went wrong. Please ask for a new code.', 500);
  }
}
