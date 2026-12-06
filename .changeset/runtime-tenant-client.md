---
'@tern-secure/auth': minor
'@tern-secure/react': minor
'@tern-secure/nextjs': minor
'@tern-secure/backend': minor
'@tern-secure/types': minor
---

feat: set the Firebase tenant on the client at runtime (TAS-9). The instance has a new `setTenantId(tenantId | null)` method and a `tenantId` getter. The setter changes `auth.tenantId` on the existing Firebase Auth instance for the next sign-in call, without initializing Firebase again or changing a signed-in user. When the `ternSecureProxy` options callback returns a `tenantId`, the proxy forwards it to the app on the internal `x-ternsecure-tenant-id` request header, always overwriting any value sent by the browser, and the server `TernSecureProvider` uses it when no `tenantId` prop is set. A new opt-in `tenantIdParam` option (for example `"org_id"`) lets `SignIn` and `SignUp` read the tenant from the URL on a shared sign-in host. The client picks its tenant in this order: prop, tenant resolved by the proxy, `NEXT_PUBLIC_FIREBASE_TENANT_ID`, URL parameter. The static prop and environment variable keep working unchanged. Redirect sign-in keeps the runtime tenant across the reload. With nothing set, behaviour is unchanged.
