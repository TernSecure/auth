import type { AuthenticateRequestOptions } from '@tern-secure/backend';
import { constants } from '@tern-secure/backend';
import { assertSessionNotRevoked } from '@tern-secure/backend/admin';
import { getAuth } from '@tern-secure/backend/auth';
import { ternDecodeJwtUnguarded } from '@tern-secure/backend/jwt';
import { getCookieName, getCookiePrefix } from '@tern-secure/shared/cookie';

import { ternSecureBackendClient } from '../../server/ternsecureClient';
import type { NextCookieStore } from '../../utils/NextCookieAdapter';
import {
  FIREBASE_API_KEY,
} from './constants';
import { getAuthTimeCookieOptions, getIdTokenCookieOptions } from './cookieOptionsHelper';
import type { ApiHandlerOptions } from './types';

export async function refreshCookieWithIdToken(
  idToken: string,
  cookieStore: NextCookieStore,
  config: ApiHandlerOptions,
  referrer?: string,
  appCheckToken?: string,
): Promise<void> {
  // Only says where to check: assertSessionNotRevoked verifies the token for this tenant.
  const { data: decoded } = ternDecodeJwtUnguarded(idToken);
  const claims = decoded?.payload.firebase as { tenant?: string } | undefined;
  await assertSessionNotRevoked(idToken, claims?.tenant);

  const backendClient = await ternSecureBackendClient();

  const authOptions: AuthenticateRequestOptions = {
    tenantId: config?.tenantId || undefined,
    apiKey: FIREBASE_API_KEY,
    apiClient: backendClient,
  };

  const COOKIE_OPTIONS = getIdTokenCookieOptions(config);

  const { createCustomIdAndRefreshToken } = getAuth(authOptions);

  const customTokens = await createCustomIdAndRefreshToken(idToken, {
    referer: referrer,
    appCheckToken,
  });


  const cookiePrefix = getCookiePrefix();

  const cookiePromises = [
    cookieStore.set(
      getCookieName(constants.Cookies.IdToken, cookiePrefix),
      customTokens.idToken,
      COOKIE_OPTIONS,
    ),
    cookieStore.set(
      getCookieName(constants.Cookies.Refresh, cookiePrefix),
      customTokens.refreshToken,
      COOKIE_OPTIONS,
    ),

    cookieStore.set(
      constants.Cookies.TernAut,
      customTokens.auth_time.toString(),
      getAuthTimeCookieOptions(config),
    ),
  ];

  if (config?.enableCustomToken) {
    cookiePromises.push(
      cookieStore.set(constants.Cookies.Custom, customTokens.customToken, COOKIE_OPTIONS),
    );
  }

  await Promise.all(cookiePromises);
}
