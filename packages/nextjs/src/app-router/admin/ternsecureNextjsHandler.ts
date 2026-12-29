import { createRequestProcessor, createTernSecureRequest } from '@tern-secure/backend';

import { TENANT_ID } from './constants';
import { resolveCookieOptions } from './cookieOptionsHelper';
import { EndpointRouter } from './endpointRouter';
import { createApiErrorResponse } from './responses';
import type { ApiHandlerOptions } from './types';
import { DEFAULT_API_HANDLER_OPTIONS } from './types';

/**
 * Create API route handlers with unified options
 * Uses the same AuthenticateRequestOptions as middleware
 */
export function createTernSecureNextJsHandler(options?: ApiHandlerOptions) {
  const config: ApiHandlerOptions = {
    ...DEFAULT_API_HANDLER_OPTIONS,
    ...options,
    tenantId: options?.tenantId || TENANT_ID,
    // Field-by-field merge so a partial `cookies` keeps the defaults for unset fields.
    cookies: resolveCookieOptions(options?.cookies),
  };

  const handler = async (request: Request): Promise<Response> => {
    try {
      
      const ternRequest = createTernSecureRequest(request);
      // The context can end up in debug output, so it does not get the secret.
      const { emailCode: _emailCode, ...contextOptions } = config;
      const context = createRequestProcessor(ternRequest, contextOptions);

      if (!context.endpoint) {
        return createApiErrorResponse('ENDPOINT_REQUIRED', 'Endpoint is required', 400);
      }

      return await EndpointRouter.route(context, config);
    } catch (error) {
      return createApiErrorResponse('INTERNAL_SERVER_ERROR', 'Internal server error', 500);
    }
  };

  return {
    GET: handler,
    POST: handler,
  } as const;
}
