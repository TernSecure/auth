import { beforeEach, describe, expect, it, vi } from 'vitest';

const { RetrieveUser, getUserByEmail, resetPasswordEmail } = vi.hoisted(() => ({
  RetrieveUser: vi.fn(),
  getUserByEmail: vi.fn(),
  resetPasswordEmail: vi.fn(),
}));

vi.mock('@tern-secure/backend/admin', () => ({ RetrieveUser, clearSessionCookie: vi.fn() }));
vi.mock('../server/ternsecureClient', () => ({
  ternSecureBackendClient: async () => ({ signIn: { resetPasswordEmail } }),
}));

import { signInEndpointHandler } from '../app-router/admin/handlers';

const EMAIL = 'user@example.com';
const NOT_FOUND = { data: null, error: { success: false, code: 'USER_NOT_FOUND', message: 'User not found' } };
const NO_TENANT = {
  data: null,
  error: { success: false, code: 'INVALID_ARGUMENT', message: 'Invalid tenant ID' },
};
const MALFORMED = ['../other-project', 'a/b', 'acme-1?x=1', ' ', 'a'.repeat(129), 42, { id: 'acme-1' }, ['acme-1']];

const send = async (subEndpoint: string, body: unknown, config: { tenantId?: string } = {}) => {
  const context = { subEndpoint, method: 'POST', request: { json: async () => body } };
  const res = await signInEndpointHandler(context as any, config as any);
  return { status: res.status, body: await res.json() };
};

beforeEach(() => {
  vi.resetAllMocks();
  RetrieveUser.mockReturnValue({ getUserByEmail });
  getUserByEmail.mockResolvedValue({ data: { uid: 'u1', emailVerified: true }, error: null });
  resetPasswordEmail.mockResolvedValue({ email: EMAIL });
});

describe.each(['password', 'email_code', 'reset_password_email_code'])('sign-in lookup, %s (TAS-36)', strategy => {
  const create = (tenantId?: unknown, config?: { tenantId?: string }) =>
    send('create', { strategy, identifier: EMAIL, ...(tenantId !== undefined && { tenantId }) }, config);

  it('looks for the user in the tenant sent by the browser', async () => {
    const res = await create('acme-1');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('needs_first_factor');
    expect(RetrieveUser.mock.calls).toEqual([['acme-1']]);
  });

  it('uses the default pool when there is no tenant', async () => {
    expect((await create()).status).toBe(200);
    expect((await create('')).status).toBe(200);
    expect((await create(null)).status).toBe(200);
    expect(RetrieveUser.mock.calls).toEqual([[undefined], [undefined], [undefined]]);
  });

  it('the tenant configured on the server wins', async () => {
    await create('acme-1', { tenantId: 'static-9' });

    expect(RetrieveUser.mock.calls).toEqual([['static-9']]);
  });

  it('does not fall back to the default pool when the user is not in the tenant', async () => {
    getUserByEmail.mockResolvedValue(NOT_FOUND);

    expect((await create('acme-1')).body.error).toBe('USER_NOT_FOUND');
    expect(RetrieveUser.mock.calls).toEqual([['acme-1']]);
  });

  it('answers an unknown or malformed tenant exactly like an unknown user', async () => {
    getUserByEmail.mockResolvedValue(NOT_FOUND);
    const unknownUser = await create('acme-1');

    getUserByEmail.mockResolvedValue(NO_TENANT);
    expect(await create('missing-1')).toEqual(unknownUser);

    RetrieveUser.mockClear();
    for (const value of MALFORMED) {
      expect(await create(value)).toEqual(unknownUser);
    }
    expect(RetrieveUser).not.toHaveBeenCalled();
  });
});

describe('password reset email (TAS-36)', () => {
  const reset = (tenantId?: unknown, config?: { tenantId?: string }) =>
    send('resetPasswordEmail', { email: EMAIL, ...(tenantId !== undefined && { tenantId }) }, config);

  it('sends the tenant to Firebase, and leaves it out when there is none', async () => {
    await reset('acme-1');
    await reset('acme-1', { tenantId: 'static-9' });
    await reset();

    expect(resetPasswordEmail.mock.calls.map(call => call[1])).toEqual([
      { email: EMAIL, requestType: 'PASSWORD_RESET', tenantId: 'acme-1' },
      { email: EMAIL, requestType: 'PASSWORD_RESET', tenantId: 'static-9' },
      { email: EMAIL, requestType: 'PASSWORD_RESET' },
    ]);
  });

  it('gives one answer for an unknown user, an unknown tenant and a malformed tenant', async () => {
    resetPasswordEmail.mockRejectedValue(new Error('EMAIL_NOT_FOUND'));
    const unknownUser = await reset('acme-1');
    resetPasswordEmail.mockRejectedValue(new Error('TENANT_NOT_FOUND'));
    expect(await reset('missing-1')).toEqual(unknownUser);

    resetPasswordEmail.mockClear();
    for (const value of MALFORMED) {
      expect(await reset(value)).toEqual(unknownUser);
    }
    expect(resetPasswordEmail).not.toHaveBeenCalled();
  });
});
