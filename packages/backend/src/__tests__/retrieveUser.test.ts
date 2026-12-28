import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getAuthForTenant, getUserByEmail } = vi.hoisted(() => ({
  getAuthForTenant: vi.fn(),
  getUserByEmail: vi.fn(),
}));

vi.mock('../utils/admin-init', () => ({ getAuthForTenant }));

import { RetrieveUser } from '../admin/user';

const firebaseError = (code: string, message: string) => Object.assign(new Error(message), { code });
const internalError = (answer: string) =>
  firebaseError(
    'auth/internal-error',
    `An internal error has occurred. Raw server response: "{"error":{"code":400,"message":"${answer}"}}"`,
  );

beforeEach(() => {
  vi.resetAllMocks();
  getAuthForTenant.mockReturnValue({ getUserByEmail });
});

describe('RetrieveUser with a tenant (TAS-36)', () => {
  it('looks in the given tenant', async () => {
    getUserByEmail.mockResolvedValue({ uid: 'u1' });

    const { data } = await RetrieveUser('acme-1').getUserByEmail('user@example.com');

    expect(data?.uid).toBe('u1');
    expect(getAuthForTenant).toHaveBeenCalledWith('acme-1');
  });

  it('reports a tenant that does not exist as INVALID_ARGUMENT', async () => {
    getUserByEmail.mockRejectedValue(internalError('INVALID_TENANT_ID'));

    const { error } = await RetrieveUser('missing-1').getUserByEmail('user@example.com');

    expect(error?.code).toBe('INVALID_ARGUMENT');
  });

  it('keeps other errors as they are', async () => {
    getUserByEmail.mockRejectedValue(internalError('BACKEND_ERROR'));
    expect((await RetrieveUser('acme-1').getUserByEmail('user@example.com')).error?.code).toBe('INTERNAL_ERROR');

    getUserByEmail.mockRejectedValue(firebaseError('auth/user-not-found', 'No user record'));
    expect((await RetrieveUser('acme-1').getUserByEmail('user@example.com')).error?.code).toBe('USER_NOT_FOUND');
  });
});
