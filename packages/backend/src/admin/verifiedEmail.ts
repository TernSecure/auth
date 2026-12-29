import { randomBytes } from 'node:crypto';

import type { UserRecord } from 'firebase-admin/auth';

import { getAuthForTenant } from '../utils/admin-init';

export type VerifiedEmailErrorCode = 'USER_NOT_FOUND' | 'USER_DISABLED' | 'SECOND_FACTOR_REQUIRED';

export type VerifiedEmailResult =
  | { customToken: string; error: null }
  | { customToken: null; error: VerifiedEmailErrorCode };

type TenantAuth = ReturnType<typeof getAuthForTenant>;

const refused = (error: VerifiedEmailErrorCode): VerifiedEmailResult => ({ customToken: null, error });

const codeOf = (error: unknown): string | undefined => (error as { code?: string } | null)?.code;

async function findUser(auth: TenantAuth, email: string): Promise<UserRecord | null> {
  try {
    return await auth.getUserByEmail(email);
  } catch (error) {
    const { message } = (error ?? {}) as { message?: string };
    // firebase-admin reports a tenant that does not exist as an internal error.
    if (codeOf(error) === 'auth/user-not-found' || message?.includes('"INVALID_TENANT_ID"')) {
      return null;
    }
    throw error;
  }
}

/**
 * Takes an account whose email was never confirmed away from whoever created it: they may
 * not own the address. The user ID stays, so data the app keeps for it is not lost.
 */
async function removeAccess(auth: TenantAuth, user: UserRecord): Promise<void> {
  const linkedProviders = user.providerData
    .map(({ providerId }) => providerId)
    .filter(providerId => providerId !== 'password' && providerId !== 'phone');

  await auth.updateUser(user.uid, {
    // Replaced by a random value nobody knows. Firebase has no documented way for a server
    // to leave an email account without a password once it has one.
    password: randomBytes(32).toString('base64url'),
    ...(linkedProviders.length > 0 && { providersToUnlink: linkedProviders }),
    ...(user.phoneNumber && { phoneNumber: null }),
  });
  await auth.revokeRefreshTokens(user.uid);
  // Last: if a step above fails, the next attempt still sees an unconfirmed account.
  await auth.updateUser(user.uid, { emailVerified: true });
}

/**
 * Signs in the owner of an email address. Call it only after the address was proven, for
 * example with a one-time code: it checks nothing itself.
 */
export async function signInVerifiedEmail(options: {
  email: string;
  tenantId?: string;
  /** Create the account when there is none. */
  createUser: boolean;
}): Promise<VerifiedEmailResult> {
  const { email, tenantId, createUser } = options;
  const auth = getAuthForTenant(tenantId);

  let user = await findUser(auth, email);

  if (!user) {
    if (!createUser) return refused('USER_NOT_FOUND');
    try {
      user = await auth.createUser({ email, emailVerified: true });
    } catch (error) {
      if (codeOf(error) !== 'auth/email-already-exists') throw error;
      // Created by another request in the meantime.
      user = await findUser(auth, email);
      if (!user) throw error;
    }
  }

  if (user.disabled) return refused('USER_DISABLED');
  // A custom token would skip the second step.
  if (user.multiFactor?.enrolledFactors?.length) return refused('SECOND_FACTOR_REQUIRED');

  if (!user.emailVerified) await removeAccess(auth, user);

  return { customToken: await auth.createCustomToken(user.uid), error: null };
}

/**
 * Throws when the session behind an ID token was ended, or its user is disabled or deleted.
 * An ID token stays valid for up to an hour after that, and must not be exchanged for a
 * new session.
 */
export async function assertSessionNotRevoked(idToken: string, tenantId?: string): Promise<void> {
  await getAuthForTenant(tenantId).verifyIdToken(idToken, true);
}
