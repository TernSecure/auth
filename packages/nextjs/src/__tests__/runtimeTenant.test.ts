import type { RequestState } from '@tern-secure/backend';
import { createTernSecureRequest } from '@tern-secure/backend';
import { NextRequest, NextResponse } from 'next/server';
import { afterEach, describe, expect, it } from 'vitest';

import {
  ForwardedRequestHeaders,
  getForwardedRequestHeaders,
  getForwardedTenantId,
} from '../server/forwardedRequestHeaders';
import { decorateRequest } from '../server/utils';
import { allNextProviderPropsWithEnv, resolveClientTenantId } from '../utils/allNextProviderProps';

const TENANT_HEADER = ForwardedRequestHeaders.TenantId;
const FORWARDED = `x-middleware-request-${TENANT_HEADER}`;

const requestState = (): RequestState =>
  ({
    status: 'signed-out',
    reason: '',
    token: null,
    headers: new Headers(),
  }) as unknown as RequestState;

/** Runs the proxy's decorate step for a `NextResponse.next()` result. */
const forward = (incomingHeaders: Record<string, string>, tenantId?: string) => {
  const req = new NextRequest('https://acme.app.localhost/dashboard', { headers: incomingHeaders });
  const res = decorateRequest(
    createTernSecureRequest(req),
    NextResponse.next(),
    requestState(),
    tenantId === undefined ? {} : { tenantId },
  );
  return res.headers;
};

describe('resolveClientTenantId (TAS-9, order)', () => {
  it('prop wins over proxy and environment variable', () => {
    expect(resolveClientTenantId({ prop: 'prop-1', proxy: 'proxy-2', env: 'env-3' })).toBe('prop-1');
  });

  it('proxy wins over environment variable when there is no prop', () => {
    expect(resolveClientTenantId({ proxy: 'proxy-2', env: 'env-3' })).toBe('proxy-2');
    expect(resolveClientTenantId({ prop: null, proxy: 'proxy-2', env: 'env-3' })).toBe('proxy-2');
  });

  it('falls back to the environment variable', () => {
    expect(resolveClientTenantId({ proxy: null, env: 'env-3' })).toBe('env-3');
    expect(resolveClientTenantId({ proxy: '  ', env: 'env-3' })).toBe('env-3');
  });

  it('returns an empty tenant when nothing is set, as today', () => {
    expect(resolveClientTenantId({})).toBe('');
    expect(resolveClientTenantId({ env: '' })).toBe('');
  });
});

describe('allNextProviderPropsWithEnv tenant merge (TAS-9)', () => {
  const ENV = 'NEXT_PUBLIC_FIREBASE_TENANT_ID';
  const original = process.env[ENV];

  afterEach(() => {
    if (original === undefined) delete process.env[ENV];
    else process.env[ENV] = original;
  });

  it('keeps the static prop (static tenant stays)', () => {
    process.env[ENV] = 'env-3';
    const props = allNextProviderPropsWithEnv({ tenantId: 'prop-1' } as any, { proxyTenantId: 'proxy-2' });
    expect(props.tenantId).toBe('prop-1');
  });

  it('uses the proxy tenant without a prop', () => {
    process.env[ENV] = 'env-3';
    const props = allNextProviderPropsWithEnv({} as any, { proxyTenantId: 'proxy-2' });
    expect(props.tenantId).toBe('proxy-2');
  });

  it('keeps using the environment variable when the proxy resolved nothing', () => {
    process.env[ENV] = 'env-3';
    expect(allNextProviderPropsWithEnv({} as any).tenantId).toBe('env-3');
    expect(allNextProviderPropsWithEnv({} as any, { proxyTenantId: null }).tenantId).toBe('env-3');
  });

  it('has no tenant when nothing is set', () => {
    delete process.env[ENV];
    expect(allNextProviderPropsWithEnv({} as any).tenantId).toBe('');
  });
});

describe('forwarded tenant header (TAS-9, organization host)', () => {
  it('always writes the header, empty when no tenant was resolved', () => {
    expect(getForwardedRequestHeaders({ tenantId: 'acme-1' })).toEqual({ [TENANT_HEADER]: 'acme-1' });
    expect(getForwardedRequestHeaders({})).toEqual({ [TENANT_HEADER]: '' });
    expect(getForwardedRequestHeaders({ tenantId: '  ' })).toEqual({ [TENANT_HEADER]: '' });
  });

  it('reads the forwarded tenant and treats empty as none', () => {
    expect(getForwardedTenantId(new Headers({ [TENANT_HEADER]: 'acme-1' }))).toBe('acme-1');
    expect(getForwardedTenantId(new Headers({ [TENANT_HEADER]: '' }))).toBeNull();
    expect(getForwardedTenantId(new Headers())).toBeNull();
  });

  it('the proxy forwards the tenant returned by the options callback', () => {
    const headers = forward({}, 'acme-1');
    expect(headers.get(FORWARDED)).toBe('acme-1');
    expect(headers.get('x-middleware-override-headers')).toContain(TENANT_HEADER);
  });

  it('drops a tenant header forged by the browser when the proxy resolved none', () => {
    const headers = forward({ [TENANT_HEADER]: 'forged-tenant' });
    expect(headers.get(FORWARDED)).toBe('');
  });

  it('overwrites a forged tenant header with the tenant the proxy resolved', () => {
    const headers = forward({ [TENANT_HEADER]: 'forged-tenant' }, 'acme-1');
    expect(headers.get(FORWARDED)).toBe('acme-1');
  });
});
