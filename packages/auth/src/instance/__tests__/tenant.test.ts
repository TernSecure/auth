import { describe, expect, it } from 'vitest';

import {
  createRedirectTenantStore,
  getTenantIdFromUrl,
  normalizeTenantId,
  REDIRECT_TENANT_STORAGE_KEY,
  resolveInitialTenantId,
  type TenantStorage,
} from '../tenant';

const memoryStorage = (): TenantStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: key => void data.delete(key),
  };
};

describe('normalizeTenantId (TAS-9)', () => {
  it('trims a tenant ID', () => {
    expect(normalizeTenantId('  acme-1  ')).toBe('acme-1');
  });

  it('treats empty, blank and non-string values as no tenant', () => {
    expect(normalizeTenantId('')).toBeNull();
    expect(normalizeTenantId('   ')).toBeNull();
    expect(normalizeTenantId(null)).toBeNull();
    expect(normalizeTenantId(undefined)).toBeNull();
    expect(normalizeTenantId(42)).toBeNull();
  });
});

describe('getTenantIdFromUrl (TAS-9, URL parameter source)', () => {
  it('reads the tenant from the configured parameter', () => {
    expect(
      getTenantIdFromUrl({ tenantIdParam: 'org_id', search: '?org_id=acme-1&redirect_url=%2F' }),
    ).toBe('acme-1');
  });

  it('is off by default', () => {
    expect(getTenantIdFromUrl({ search: '?org_id=acme-1' })).toBeUndefined();
    expect(getTenantIdFromUrl({ tenantIdParam: '', search: '?org_id=acme-1' })).toBeUndefined();
  });

  it('is ignored when a static tenant is set (prop, proxy or environment variable)', () => {
    expect(
      getTenantIdFromUrl({
        staticTenantId: 'static-1',
        tenantIdParam: 'org_id',
        search: '?org_id=acme-1',
      }),
    ).toBeUndefined();
  });

  it('applies the parameter when the static tenant is empty', () => {
    expect(
      getTenantIdFromUrl({ staticTenantId: '', tenantIdParam: 'org_id', search: '?org_id=acme-1' }),
    ).toBe('acme-1');
  });

  it('leaves the tenant alone when the parameter is missing or empty', () => {
    expect(getTenantIdFromUrl({ tenantIdParam: 'org_id', search: '' })).toBeUndefined();
    expect(getTenantIdFromUrl({ tenantIdParam: 'org_id', search: '?org_id=' })).toBeUndefined();
    expect(getTenantIdFromUrl({ tenantIdParam: 'org_id', search: '?other=1' })).toBeUndefined();
  });

  it('only reads the configured parameter name', () => {
    expect(
      getTenantIdFromUrl({ tenantIdParam: 'tenant', search: '?org_id=acme-1&tenant=pbx-2' }),
    ).toBe('pbx-2');
  });
});

describe('resolveInitialTenantId (TAS-9, order at load)', () => {
  it('uses the static tenant first', () => {
    expect(resolveInitialTenantId('static-1', 'redirect-2')).toBe('static-1');
  });

  it('restores the redirect tenant when no static tenant is set', () => {
    expect(resolveInitialTenantId(undefined, 'redirect-2')).toBe('redirect-2');
    expect(resolveInitialTenantId('', 'redirect-2')).toBe('redirect-2');
  });

  it('returns null when nothing is set, so behaviour is unchanged', () => {
    expect(resolveInitialTenantId(undefined, null)).toBeNull();
    expect(resolveInitialTenantId('', '')).toBeNull();
  });
});

describe('createRedirectTenantStore (TAS-9, redirect sign-in)', () => {
  it('keeps the tenant across the reload and uses it once', () => {
    const storage = memoryStorage();
    const store = createRedirectTenantStore(() => storage);

    store.save('acme-1');
    expect(storage.data.get(REDIRECT_TENANT_STORAGE_KEY)).toBe('acme-1');

    // Next page load reads the result for the same tenant.
    expect(store.consume()).toBe('acme-1');
    // Later page loads start clean.
    expect(store.consume()).toBeNull();
  });

  it('a redirect started with no tenant does not restore an older one', () => {
    const storage = memoryStorage();
    const store = createRedirectTenantStore(() => storage);

    store.save('acme-1');
    store.save(null);
    expect(store.consume()).toBeNull();
  });

  it('works without storage', () => {
    const store = createRedirectTenantStore(() => null);
    expect(() => store.save('acme-1')).not.toThrow();
    expect(store.consume()).toBeNull();
  });

  it('swallows storage errors', () => {
    const throwing: TenantStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    const store = createRedirectTenantStore(() => throwing);
    expect(() => store.save('acme-1')).not.toThrow();
    expect(store.consume()).toBeNull();
  });
});
