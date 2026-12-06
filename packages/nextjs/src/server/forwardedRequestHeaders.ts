import { constants } from '@tern-secure/backend';

/**
 * Values the proxy resolved for this request and forwards to the app (server components,
 * `TernSecureProvider`) on internal request headers.
 *
 * Every key is always written, with an empty string when nothing was resolved. Next.js
 * request header overrides replace the incoming value, so a header sent by the browser
 * never reaches the app. Shared with TAS-17 (per-request sign-in URL).
 */
export interface ForwardedRequestValues {
  tenantId?: string | null;
}

export const ForwardedRequestHeaders = {
  TenantId: constants.Headers.TernSecureTenantId,
} as const;

type HeaderReader = { get(name: string): string | null | undefined };

const normalize = (value: unknown): string | null => {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

/** Headers to set on the request the proxy forwards to the app. */
export function getForwardedRequestHeaders(values: ForwardedRequestValues): Record<string, string> {
  return {
    [ForwardedRequestHeaders.TenantId]: normalize(values.tenantId) ?? '',
  };
}

/** Tenant resolved by the proxy for this request, or `null` when there is none. */
export function getForwardedTenantId(headers: HeaderReader): string | null {
  try {
    return normalize(headers.get(ForwardedRequestHeaders.TenantId));
  } catch {
    return null;
  }
}
