import admin from 'firebase-admin';
import { getAppCheck } from "firebase-admin/app-check";

import { initializeAdminConfig } from './config';

if (!admin.apps.length) {
  try {
    const config = initializeAdminConfig();
    admin.initializeApp({
      credential: admin.credential.cert({
        ...config,
        privateKey: config.privateKey.replace(/\\n/g, '\n'),
      }),
    });
  } catch (error) {
    console.error('Firebase admin initialization error', error);
  }
}

export const adminTernSecureAuth: admin.auth.Auth = admin.auth();
export const adminTernSecureDb: admin.firestore.Firestore = admin.firestore();
export const TernSecureTenantManager: admin.auth.TenantManager = admin.auth().tenantManager();
export const appCheckAdmin: admin.appCheck.AppCheck = getAppCheck();

/**
 * Gets the appropriate Firebase Auth instance.
 * If a tenantId is provided, it returns the Auth instance for that tenant.
 * Otherwise, it returns the default project-level Auth instance.
 * @param tenantId - The optional tenant ID.
 * @returns An admin.auth.Auth instance.
 */
export function getAuthForTenant(tenantId?: string): admin.auth.Auth {
  if (tenantId) {
    return TernSecureTenantManager.authForTenant(tenantId) as unknown as admin.auth.Auth;
  }
  return admin.auth();
}

/**
 * Ends the sessions of the user a verified token belongs to, in that user's own tenant.
 * The tenant comes from the token: an app with many tenants has no fixed one to configure.
 */
export async function revokeSessionsOf(token: admin.auth.DecodedIdToken): Promise<void> {
  await getAuthForTenant(token.firebase?.tenant).revokeRefreshTokens(token.sub);
}
