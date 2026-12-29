import { createTernSecureRequest } from '@tern-secure/backend';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { signInVerifiedEmail } = vi.hoisted(() => ({ signInVerifiedEmail: vi.fn() }));
vi.mock('@tern-secure/backend/admin', () => ({
  signInVerifiedEmail,
  RetrieveUser: vi.fn(),
  clearSessionCookie: vi.fn(),
  assertSessionNotRevoked: vi.fn(),
}));
vi.mock('../server/ternsecureClient', () => ({ ternSecureBackendClient: vi.fn() }));

import type { EmailCodeOptions, EmailCodeStore } from '../app-router/admin';
import { createTernSecureNextJsHandler } from '../app-router/admin';
import { ipGroup } from '../app-router/admin/emailCode';

const EMAIL = 'user@example.com';
const COOKIE = '__dev_email_code';

/** Works like Redis: every method is one step. */
class MemoryStore implements EmailCodeStore {
  data = new Map<string, { value: string; expires: number }>();
  private live(key: string) {
    const entry = this.data.get(key);
    if (entry && entry.expires > Date.now()) return entry;
    this.data.delete(key);
    return undefined;
  }
  async set(key: string, value: string, ttl: number) {
    this.data.set(key, { value, expires: Date.now() + ttl * 1000 });
  }
  async get(key: string) {
    return this.live(key)?.value ?? null;
  }
  async delete(key: string) {
    const found = !!this.live(key);
    this.data.delete(key);
    return found;
  }
  async increment(key: string, ttl: number) {
    const entry = this.live(key) ?? { value: '0', expires: Date.now() + ttl * 1000 };
    entry.value = String(Number(entry.value) + 1);
    this.data.set(key, entry);
    return Number(entry.value);
  }
}

let store: MemoryStore;
let sendEmail: ReturnType<typeof vi.fn>;

const setup = (options: Partial<EmailCodeOptions> = {}, tenantId?: string) => {
  const { POST } = createTernSecureNextJsHandler({
    tenantId,
    emailCode: { flows: ['sign_up', 'sign_in'], store, sendEmail, secret: 's'.repeat(32), ...options },
  });
  return async (path: string, body: object, { cookie = '', ip = '1.2.3.4' } = {}) => {
    const request = new Request(`https://auth.example.com/api/auth/${path}`, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'x-real-ip': ip, ...(cookie && { cookie: `${COOKIE}=${cookie}` }) },
    });
    const response = await POST(createTernSecureRequest(request));
    const setCookie = response.headers.get('set-cookie') ?? '';
    return {
      status: response.status,
      body: await response.json(),
      setCookie,
      cookie: new RegExp(`${COOKIE}=([^;]*)`).exec(setCookie)?.[1] ?? '',
      headers: response.headers,
    };
  };
};

const lastCode = () => sendEmail.mock.lastCall?.[0].code as string;
const wrong = (code: string) => (code === '000000' ? '111111' : '000000');
const signUp = { strategy: 'email_code', identifier: EMAIL };

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  store = new MemoryStore();
  sendEmail = vi.fn().mockResolvedValue(undefined);
  signInVerifiedEmail.mockResolvedValue({ customToken: 'token', error: null });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('email codes (TAS-48)', () => {
  it('signs up with a correct code, once', async () => {
    const post = setup();
    const sent = await post('sign_ups/create', { ...signUp, identifier: ' User@Example.com ' });
    expect(sent.body).toMatchObject({ status: 'missing_requirements', unverifiedFields: ['email_address'] });
    expect(sent.setCookie).toMatch(/HttpOnly/i);
    expect(sent.setCookie).toMatch(/SameSite=strict/i);
    expect(sendEmail).toHaveBeenCalledWith({
      email: EMAIL,
      code: expect.stringMatching(/^\d{6}$/),
      flow: 'sign_up',
      expiresInMinutes: 10,
    });

    const body = { ...signUp, code: lastCode() };
    const done = await post('sign_ups/attemptEmailCode', body, { cookie: sent.cookie });
    expect(done.body).toMatchObject({ status: 'complete', customToken: 'token' });
    expect(done.headers.get('cache-control')).toBe('no-store');
    expect(signInVerifiedEmail).toHaveBeenCalledWith({ email: EMAIL, tenantId: undefined, createUser: true });

    expect((await post('sign_ups/attemptEmailCode', body, { cookie: sent.cookie })).body.error).toBe('INVALID_CODE');
    expect(signInVerifiedEmail).toHaveBeenCalledTimes(1);
  });

  it('signs in to a tenant without creating an account', async () => {
    const post = setup();
    const params = { ...signUp, tenantId: 'acme-1' };
    const sent = await post('sign_ins/create', params);
    expect(sent.body).toMatchObject({
      status: 'needs_first_factor',
      supportedFirstFactors: [{ strategy: 'email_code' }],
    });
    // Nothing about the account is known or told before the code.
    expect(sent.body).not.toHaveProperty('userId');
    expect(signInVerifiedEmail).not.toHaveBeenCalled();

    const done = await post('sign_ins/attemptEmailCode', { ...params, code: lastCode() }, { cookie: sent.cookie });
    expect(done.body).toMatchObject({ status: 'success', customToken: 'token' });
    expect(signInVerifiedEmail).toHaveBeenCalledWith({ email: EMAIL, tenantId: 'acme-1', createUser: false });
  });

  it('lets only one of two requests with the correct code through', async () => {
    const post = setup();
    const { cookie } = await post('sign_ups/create', signUp);
    const attempt = () => post('sign_ups/attemptEmailCode', { ...signUp, code: lastCode() }, { cookie });

    const statuses = (await Promise.all([attempt(), attempt(), attempt()])).map(({ status }) => status);
    expect(statuses.sort()).toEqual([200, 400, 400]);
    expect(signInVerifiedEmail).toHaveBeenCalledTimes(1);
  });

  it('needs the browser, address, tenant and flow the code was sent for', async () => {
    const post = setup();
    const { cookie } = await post('sign_ins/create', signUp);
    const body = { ...signUp, code: lastCode() };

    for (const [path, params, options] of [
      ['sign_ins/attemptEmailCode', body, {}],
      ['sign_ins/attemptEmailCode', body, { cookie: 'other' }],
      ['sign_ins/attemptEmailCode', { ...body, identifier: 'other@example.com' }, { cookie }],
      ['sign_ins/attemptEmailCode', { ...body, tenantId: 'acme-1' }, { cookie }],
      ['sign_ups/attemptEmailCode', body, { cookie }],
    ] as const) {
      expect((await post(path, params, options)).body.error).toBe('INVALID_CODE');
    }
    expect((await post('sign_ins/attemptEmailCode', body, { cookie })).status).toBe(200);
  });

  it('refuses a code after 10 minutes, and an old code after a new one', async () => {
    const post = setup();
    const first = await post('sign_ups/create', signUp);
    const firstCode = lastCode();
    const second = await post('sign_ups/create', signUp, { cookie: first.cookie });

    const old = await post('sign_ups/attemptEmailCode', { ...signUp, code: firstCode }, { cookie: first.cookie });
    expect(old.body.error).toBe('INVALID_CODE');

    vi.advanceTimersByTime(10 * 60 * 1000);
    const late = await post('sign_ups/attemptEmailCode', { ...signUp, code: lastCode() }, { cookie: second.cookie });
    expect(late.body.error).toBe('INVALID_CODE');
  });

  it('stops after 5 wrong attempts for an address, also with a new code, for an hour', async () => {
    const post = setup();
    let { cookie } = await post('sign_ups/create', signUp);
    const attempt = (code: string) => post('sign_ups/attemptEmailCode', { ...signUp, code }, { cookie });

    for (let i = 0; i < 3; i++) expect((await attempt(wrong(lastCode()))).status).toBe(400);
    ({ cookie } = await post('sign_ups/create', signUp, { cookie }));
    for (let i = 0; i < 2; i++) expect((await attempt(wrong(lastCode()))).status).toBe(400);

    expect((await attempt(lastCode())).status).toBe(400);
    expect((await post('sign_ups/create', signUp)).status).toBe(429);
    expect(signInVerifiedEmail).not.toHaveBeenCalled();

    vi.advanceTimersByTime(60 * 60 * 1000);
    ({ cookie } = await post('sign_ups/create', signUp));
    expect((await attempt(lastCode())).status).toBe(200);
  });

  it('gives no extra guesses to requests at the same moment', async () => {
    const post = setup();
    const { cookie } = await post('sign_ups/create', signUp);
    const attempt = (code: string) => post('sign_ups/attemptEmailCode', { ...signUp, code }, { cookie });

    await Promise.all(Array.from({ length: 20 }, () => attempt(wrong(lastCode()))));
    expect((await attempt(lastCode())).status).not.toBe(200);
  });

  it('does not count attempts without a code, so nobody can block an address that way', async () => {
    const post = setup();
    for (let i = 0; i < 10; i++) {
      await post('sign_ups/attemptEmailCode', { ...signUp, code: '123456' }, { cookie: 'made-up' });
    }
    const { cookie } = await post('sign_ups/create', signUp);
    expect((await post('sign_ups/attemptEmailCode', { ...signUp, code: lastCode() }, { cookie })).status).toBe(200);
  });

  it('limits emails per address, whatever the tenant and IP address', async () => {
    const post = setup();
    const send = (i: number) =>
      post('sign_ins/create', { ...signUp, tenantId: `tenant-${i}` }, { ip: `10.0.0.${i}` });

    for (let i = 0; i < 5; i++) expect((await send(i)).status).toBe(200);
    const refused = await send(6);
    expect(refused.status).toBe(429);
    expect(refused.headers.get('retry-after')).toBe('3600');
    expect(sendEmail).toHaveBeenCalledTimes(5);
  });

  it('limits emails per IP address', async () => {
    const post = setup();
    const send = (i: number) => post('sign_ups/create', { ...signUp, identifier: `user${i}@example.com` });

    for (let i = 0; i < 20; i++) expect((await send(i)).status).toBe(200);
    expect((await send(21)).status).toBe(429);
  });

  it.each(['get', 'set', 'delete', 'increment'] as const)('refuses when store.%s fails', async method => {
    const post = setup();
    const { cookie } = await post('sign_ups/create', signUp);
    vi.spyOn(store, method).mockRejectedValue(new Error('unreachable'));

    if (method === 'set') {
      expect((await post('sign_ups/create', signUp)).status).toBe(503);
      return;
    }
    const attempt = await post('sign_ups/attemptEmailCode', { ...signUp, code: lastCode() }, { cookie });
    expect(attempt.status).toBe(503);
    expect(signInVerifiedEmail).not.toHaveBeenCalled();
  });

  it('refuses when the store does not return a count', async () => {
    vi.spyOn(store, 'increment').mockResolvedValue(undefined as never);
    expect((await setup()('sign_ups/create', signUp)).status).toBe(503);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('never stores or logs the code or the address', async () => {
    const post = setup();
    const log = vi.spyOn(console, 'log');
    await post('sign_ups/create', signUp);
    const code = lastCode();
    sendEmail.mockImplementation(async (message: object) => {
      throw new Error(JSON.stringify(message));
    });
    expect((await post('sign_ups/create', signUp)).status).toBe(502);

    const stored = JSON.stringify([...store.data]);
    const logged = JSON.stringify([...vi.mocked(console.error).mock.calls, ...log.mock.calls]);
    for (const text of [stored, logged]) {
      expect(text).not.toContain(EMAIL);
      expect(text).not.toContain(`"${code}"`);
      expect(text).not.toContain(lastCode());
    }
  });

  it('is off unless the server turns the flow on', async () => {
    const post = setup({ flows: ['sign_up'] });
    expect((await post('sign_ins/create', signUp)).body.error).toBe('STRATEGY_NOT_ENABLED');
    expect((await post('sign_ins/attemptEmailCode', { ...signUp, code: '123456' })).body.error).toBe('STRATEGY_NOT_ENABLED');
    expect((await setup({ secret: 'short' })('sign_ups/create', signUp)).status).toBe(503);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('signs up only in the tenant configured on the server', async () => {
    const params = { ...signUp, tenantId: 'acme-1' };
    expect((await setup()('sign_ups/create', params)).body.error).toBe('SIGN_UP_NOT_ALLOWED');
    // The configured tenant always wins over the one from the browser.
    expect((await setup({}, 'static-9')('sign_ups/create', params)).status).toBe(200);
  });

  it('refuses malformed addresses', async () => {
    const post = setup();
    for (const identifier of ['', 'a', 'a@b', 'a@b.c,d@e.f', 'A <a@b.c>', 'a@b.c\nBcc: d@e.f', 42]) {
      expect((await post('sign_ups/create', { ...signUp, identifier })).body.error).toBe('INVALID_EMAIL');
    }
  });

  it('tells the reason only after the correct code', async () => {
    const post = setup();
    signInVerifiedEmail.mockResolvedValue({ customToken: null, error: 'USER_NOT_FOUND' });
    const sent = await post('sign_ins/create', signUp);
    expect(sent.status).toBe(200);
    const done = await post('sign_ins/attemptEmailCode', { ...signUp, code: lastCode() }, { cookie: sent.cookie });
    expect(done.body).toMatchObject({ error: 'USER_NOT_FOUND' });
    expect(done.body).not.toHaveProperty('customToken');
  });
});

describe('test codes (TAS-48)', () => {
  const test = { strategy: 'email_code', identifier: 'one@example.test' };

  it('accepts the fixed code for test addresses, without an email', async () => {
    const post = setup({ testCode: '424242' });
    const { cookie } = await post('sign_ups/create', test);
    expect((await post('sign_ups/attemptEmailCode', { ...test, code: '424242' }, { cookie })).status).toBe(200);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('does not accept it for other addresses', async () => {
    const post = setup({ testCode: '424242' });
    const { cookie } = await post('sign_ups/create', signUp);
    const code = lastCode() === '424242' ? '000000' : '424242';
    expect((await post('sign_ups/attemptEmailCode', { ...signUp, code }, { cookie })).status).toBe(400);
  });

  it('refuses test addresses without the setting, and in production even with it', async () => {
    expect((await setup()('sign_ups/create', test)).status).toBe(400);
    vi.stubEnv('VERCEL_ENV', 'production');
    expect((await setup({ testCode: '424242' })('sign_ups/create', test)).status).toBe(400);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

it('groups IPv6 addresses by /64', () => {
  expect(ipGroup('2001:db8:0:1::5')).toBe('2001:db8:0:1');
  expect(ipGroup('2001:0db8:0000:0001:9:9:9:9')).toBe('2001:db8:0:1');
  expect(ipGroup('::1')).toBe('0:0:0:0');
  expect(ipGroup('::ffff:1.2.3.4')).toBe('1.2.3.4');
  expect(ipGroup(' 1.2.3.4 ')).toBe('1.2.3.4');
  expect(ipGroup(undefined)).toBe('unknown');
});
