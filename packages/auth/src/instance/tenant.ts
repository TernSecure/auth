/**
 * Runtime Firebase tenant helpers (TAS-9).
 *
 * The client picks its tenant in this order:
 *   1. `tenantId` prop, 2. tenant resolved by the proxy, 3. `NEXT_PUBLIC_FIREBASE_TENANT_ID`
 *      (all three are merged into the static `tenantId` option before the instance loads),
 *   4. the URL parameter named by `tenantIdParam`, only when no static tenant is set.
 */

export const REDIRECT_TENANT_STORAGE_KEY = '__ternsecure_redirect_tenant';

/** Marker stored when a redirect sign-in starts with no tenant. */
const NO_TENANT = '';

export interface TenantStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Returns a trimmed tenant ID, or `null` for anything empty or not a string. */
export function normalizeTenantId(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

export interface TenantFromUrlParams {
  /** Tenant already set by the prop, the proxy or the environment variable. */
  staticTenantId?: string | null;
  /** Name of the query parameter to read. Off when empty. */
  tenantIdParam?: string | null;
  /** `window.location.search` or equivalent. */
  search: string;
}

/**
 * Returns the tenant to apply from the URL, or `undefined` when the URL must not change
 * the tenant: the option is off, a static tenant is set, or the parameter is missing.
 */
export function getTenantIdFromUrl({
  staticTenantId,
  tenantIdParam,
  search,
}: TenantFromUrlParams): string | undefined {
  const paramName = normalizeTenantId(tenantIdParam);
  if (!paramName || normalizeTenantId(staticTenantId)) {
    return undefined;
  }

  let value: string | null = null;
  try {
    value = new URLSearchParams(search).get(paramName);
  } catch {
    return undefined;
  }

  return normalizeTenantId(value) ?? undefined;
}

/**
 * Picks the tenant to set on Firebase Auth when the instance loads.
 * A static tenant always wins. Otherwise the tenant saved before a redirect sign-in is
 * restored, so Firebase can read the redirect result for the same tenant.
 */
export function resolveInitialTenantId(
  staticTenantId: string | null | undefined,
  pendingRedirectTenantId: string | null | undefined,
): string | null {
  return normalizeTenantId(staticTenantId) ?? normalizeTenantId(pendingRedirectTenantId);
}

export interface RedirectTenantStore {
  /** Saves the tenant in use right before a redirect sign-in leaves the page. */
  save(tenantId: string | null): void;
  /** Reads and removes the saved tenant. Returns `null` when nothing was saved. */
  consume(): string | null;
}

const defaultSessionStorage = (): TenantStorage | null => {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
};

/**
 * Keeps the runtime tenant across the page reload of a redirect sign-in.
 * Uses `sessionStorage` (per tab). Every storage error is swallowed: without storage
 * the redirect falls back to the static tenant, as before.
 */
export function createRedirectTenantStore(
  getStorage: () => TenantStorage | null = defaultSessionStorage,
): RedirectTenantStore {
  return {
    save(tenantId) {
      try {
        getStorage()?.setItem(REDIRECT_TENANT_STORAGE_KEY, normalizeTenantId(tenantId) ?? NO_TENANT);
      } catch {
        // Storage unavailable (private mode, blocked site data). Nothing to keep.
      }
    },
    consume() {
      try {
        const storage = getStorage();
        if (!storage) {
          return null;
        }
        const value = storage.getItem(REDIRECT_TENANT_STORAGE_KEY);
        storage.removeItem(REDIRECT_TENANT_STORAGE_KEY);
        return normalizeTenantId(value);
      } catch {
        return null;
      }
    },
  };
}
