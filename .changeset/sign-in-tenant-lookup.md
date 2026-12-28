---
'@tern-secure/auth': patch
'@tern-secure/backend': patch
'@tern-secure/nextjs': patch
---

fix: email sign-in and the password reset email use the current Firebase tenant (TAS-36). The client now sends its tenant with both requests, and the API handler looks for the user in that tenant instead of the default pool. A `tenantId` set in the handler options, or `NEXT_PUBLIC_FIREBASE_TENANT_ID`, wins over the value sent by the browser. An unknown tenant gets the same answer as an unknown user. Without a tenant, behaviour is unchanged.
