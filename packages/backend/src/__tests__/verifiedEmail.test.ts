import { beforeEach, describe, expect, it, vi } from 'vitest';

const { calls, auth, authForTenant } = vi.hoisted(() => {
  const calls: string[] = [];
  return {
    calls,
    authForTenant: vi.fn(),
    auth: {
      getUserByEmail: vi.fn(),
      createUser: vi.fn(),
      updateUser: vi.fn(),
      revokeRefreshTokens: vi.fn(),
      createCustomToken: vi.fn(),
      verifyIdToken: vi.fn(),
    },
  };
});
vi.mock('../utils/admin-init', () => ({ getAuthForTenant: authForTenant }));

import { assertSessionNotRevoked, signInVerifiedEmail } from '../admin/verifiedEmail';

const email = 'user@example.com';
const account = (values = {}) => ({ uid: 'u1', emailVerified: true, disabled: false, providerData: [], ...values });
const notFound = Object.assign(new Error('none'), { code: 'auth/user-not-found' });

beforeEach(() => {
  vi.resetAllMocks();
  calls.length = 0;
  authForTenant.mockReturnValue(auth);
  auth.createCustomToken.mockResolvedValue('token');
  auth.updateUser.mockImplementation(async (_uid, values) => void calls.push(Object.keys(values).join()));
  auth.revokeRefreshTokens.mockImplementation(async () => void calls.push('revoke'));
});

describe('signInVerifiedEmail (TAS-48)', () => {
  it('creates the account with a confirmed email and no password', async () => {
    auth.getUserByEmail.mockRejectedValue(notFound);
    auth.createUser.mockResolvedValue(account());

    expect(await signInVerifiedEmail({ email, createUser: true })).toEqual({ customToken: 'token', error: null });
    expect(auth.createUser).toHaveBeenCalledWith({ email, emailVerified: true });
  });

  it('does not create an account at sign-in, or in a tenant that does not exist', async () => {
    auth.getUserByEmail.mockRejectedValueOnce(notFound);
    expect((await signInVerifiedEmail({ email, createUser: false })).error).toBe('USER_NOT_FOUND');

    auth.getUserByEmail.mockRejectedValueOnce(new Error('{"message":"INVALID_TENANT_ID"}'));
    expect((await signInVerifiedEmail({ email, tenantId: 'x', createUser: false })).error).toBe('USER_NOT_FOUND');
    expect(auth.createUser).not.toHaveBeenCalled();
  });

  it('uses the account another request created at the same moment', async () => {
    auth.getUserByEmail.mockRejectedValueOnce(notFound).mockResolvedValueOnce(account({ uid: 'u2' }));
    auth.createUser.mockRejectedValue(Object.assign(new Error('exists'), { code: 'auth/email-already-exists' }));

    await signInVerifiedEmail({ email, createUser: true });
    expect(auth.createCustomToken).toHaveBeenCalledWith('u2');
  });

  it('signs in to a confirmed account in its tenant and leaves it unchanged', async () => {
    auth.getUserByEmail.mockResolvedValue(account());

    await signInVerifiedEmail({ email, tenantId: 'acme-1', createUser: false });
    expect(authForTenant).toHaveBeenCalledWith('acme-1');
    expect(calls).toEqual([]);
  });

  it('removes earlier access from an unconfirmed account, and confirms it last', async () => {
    auth.getUserByEmail.mockResolvedValue(
      account({
        emailVerified: false,
        phoneNumber: '+15550001111',
        providerData: [{ providerId: 'password' }, { providerId: 'phone' }, { providerId: 'google.com' }],
      }),
    );

    await signInVerifiedEmail({ email, createUser: true });
    expect(calls).toEqual(['password,providersToUnlink,phoneNumber', 'revoke', 'emailVerified']);
    expect(auth.updateUser.mock.calls[0][1]).toMatchObject({
      password: expect.stringMatching(/^.{43}$/),
      providersToUnlink: ['google.com'],
      phoneNumber: null,
    });
  });

  it('gives no session when earlier access could not be removed', async () => {
    auth.getUserByEmail.mockResolvedValue(account({ emailVerified: false }));
    auth.revokeRefreshTokens.mockRejectedValue(new Error('down'));

    await expect(signInVerifiedEmail({ email, createUser: true })).rejects.toThrow('down');
    expect(calls).toEqual(['password']);
    expect(auth.createCustomToken).not.toHaveBeenCalled();
  });

  it('refuses disabled accounts and accounts with a second factor', async () => {
    auth.getUserByEmail.mockResolvedValueOnce(account({ disabled: true }));
    expect((await signInVerifiedEmail({ email, createUser: true })).error).toBe('USER_DISABLED');

    auth.getUserByEmail.mockResolvedValueOnce(account({ multiFactor: { enrolledFactors: [{}] } }));
    expect((await signInVerifiedEmail({ email, createUser: true })).error).toBe('SECOND_FACTOR_REQUIRED');
    expect(auth.createCustomToken).not.toHaveBeenCalled();
  });
});

it('checks a session in its own tenant, revocation included (TAS-48)', async () => {
  auth.verifyIdToken.mockRejectedValue(new Error('revoked'));

  await expect(assertSessionNotRevoked('id', 'acme-1')).rejects.toThrow('revoked');
  expect(authForTenant).toHaveBeenCalledWith('acme-1');
  expect(auth.verifyIdToken).toHaveBeenCalledWith('id', true);
});
