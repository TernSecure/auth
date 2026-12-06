import { useTernSecure } from '@tern-secure/shared/react';
import React from 'react';

import { getTenantIdFromUrl } from '../../instance/tenant';

/**
 * Applies the tenant from the URL parameter named by `tenantIdParam` (TAS-9).
 *
 * Runs once, during the first render, so the tenant is set before any child
 * starts a sign-in call. Does nothing when the option is off, when a static tenant
 * is set (prop, proxy or environment variable), or when the parameter is missing.
 */
export function useTenantIdFromUrl(): void {
  const ternSecure = useTernSecure();
  const applied = React.useRef(false);

  if (applied.current || typeof window === 'undefined') {
    return;
  }
  applied.current = true;

  const tenantId = getTenantIdFromUrl({
    staticTenantId: ternSecure._internal_getOption('tenantId'),
    tenantIdParam: ternSecure._internal_getOption('tenantIdParam'),
    search: window.location.search,
  });

  if (tenantId !== undefined) {
    ternSecure.setTenantId(tenantId);
  }
}
