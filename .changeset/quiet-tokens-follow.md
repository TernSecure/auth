---
'@tern-secure/backend': minor
'@tern-secure/nextjs': minor
'@tern-secure/shared': minor
---

feat: the middleware token refresh now uses the configured cookie options. `AuthenticateRequestOptions` (the `ternSecureProxy` options) accepts an optional `cookies`, the same shape as `ApiHandlerOptions.cookies`. When an expired ID token is refreshed, the ID token and `auth_time` cookies are written with the configured `domain`, `path` and other attributes instead of hardcoded host-only values. A cookie set on a shared domain is therefore replaced, not shadowed. The cookie defaults now live in `@tern-secure/shared/cookie` (`DEFAULT_AUTH_COOKIE_OPTIONS`, `resolveCookieOptions`), so the API handler and the middleware write identical cookies. The API handler's `auth_time` cookie now also sets `SameSite=Strict`, matching the middleware.
