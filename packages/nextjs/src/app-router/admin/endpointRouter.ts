import type { RequestProcessorContext } from '@tern-secure/backend';
import type { AuthEndpoint } from '@tern-secure/types';

import { sessionEndpointHandler, signInEndpointHandler, signUpEndpointHandler } from './handlers';
import { createApiErrorResponse } from './responses';
import type { ApiHandlerOptions } from './types';

export interface EndpointHandler {
  canHandle(endpoint: AuthEndpoint): boolean;
  handle(context: RequestProcessorContext, config: ApiHandlerOptions): Promise<Response>;
}

class SessionsHandler implements EndpointHandler {
  canHandle(endpoint: AuthEndpoint): boolean {
    return endpoint === 'sessions';
  }

  async handle(
    context: RequestProcessorContext,
    config: ApiHandlerOptions,
  ): Promise<Response> {
    return await sessionEndpointHandler(context, config);
  }
}

class UsersHandler implements EndpointHandler {
  canHandle(endpoint: AuthEndpoint): boolean {
    return endpoint === 'users';
  }

  handle(_context: RequestProcessorContext, _config: ApiHandlerOptions): Promise<Response> {
    return Promise.resolve(
      createApiErrorResponse('ENDPOINT_NOT_IMPLEMENTED', 'Users endpoint not implemented', 501),
    );
  }
}


class SignInsHandler implements EndpointHandler {
  canHandle(endpoint: AuthEndpoint): boolean {
    return endpoint === 'sign_ins';
  }

  async handle(context: RequestProcessorContext, config: ApiHandlerOptions): Promise<Response> {
    return await signInEndpointHandler(context, config);
  }
}

class SignUpsHandler implements EndpointHandler {
  canHandle(endpoint: AuthEndpoint): boolean {
    return endpoint === 'sign_ups';
  }

  async handle(context: RequestProcessorContext, config: ApiHandlerOptions): Promise<Response> {
    return await signUpEndpointHandler(context, config);
  }
}

export class EndpointRouter {
  private static readonly handlers: EndpointHandler[] = [
    new SessionsHandler(),
    new UsersHandler(),
    new SignInsHandler(),
    new SignUpsHandler(),
  ];

  static async route(
    context: RequestProcessorContext,
    config: ApiHandlerOptions,
  ): Promise<Response> {
    const { endpoint } = context;

    if (!endpoint) {
      return createApiErrorResponse('ENDPOINT_REQUIRED', 'Endpoint is required', 400);
    }

    const handler = this.handlers.find(h => h.canHandle(endpoint));

    if (!handler) {
      return createApiErrorResponse('ENDPOINT_NOT_FOUND', 'Endpoint not found', 404);
    }

    return handler.handle(context, config);
  }

  static addHandler(handler: EndpointHandler): void {
    this.handlers.push(handler);
  }

  static removeHandler(predicate: (handler: EndpointHandler) => boolean): void {
    const index = this.handlers.findIndex(predicate);
    if (index > -1) {
      this.handlers.splice(index, 1);
    }
  }
}
