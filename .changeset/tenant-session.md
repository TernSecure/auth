---
'@tern-secure/backend': patch
'@tern-secure/nextjs': patch
---

fix: a tenant sign-in now creates a session in that tenant (TAS-49). Before, the session belonged to an account with the same user ID in the default pool, so it had no tenant and often no email or name, and Firebase created that account if it did not exist. The tenant is read from the verified ID token. Signing out now ends the session in the same tenant. Users who are already signed in get a tenant session the next time they sign in. Sign-in without a tenant is unchanged.
