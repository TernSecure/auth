/**
 * Characters of a Firebase tenant ID. Firebase Admin puts the ID in the path of its
 * requests without encoding it, so nothing else may come from the browser.
 */
const TENANT_ID_PATTERN = /^[A-Za-z0-9-]{1,128}$/;

export type SignInTenant =
  /** `tenantId` is undefined for the default pool. */
  | { valid: true; tenantId: string | undefined }
  | { valid: false };

/**
 * Picks the Firebase tenant of a sign-in request (TAS-36). A tenant configured on the
 * server wins over the one sent by the browser. The browser's value only says where to
 * look: it proves nothing about the user.
 *
 * A malformed value is reported as invalid and never falls back to the default pool.
 */
export function resolveSignInTenant(
  configured: string | null | undefined,
  requested: unknown,
): SignInTenant {
  const configuredTenantId = configured?.trim();
  if (configuredTenantId) {
    return { valid: true, tenantId: configuredTenantId };
  }

  if (requested === undefined || requested === null || requested === '') {
    return { valid: true, tenantId: undefined };
  }

  if (typeof requested !== 'string' || !TENANT_ID_PATTERN.test(requested)) {
    return { valid: false };
  }

  return { valid: true, tenantId: requested };
}
