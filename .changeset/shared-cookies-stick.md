---
'@tern-secure/backend': minor
'@tern-secure/nextjs': minor
'@tern-secure/shared': minor
---

fix: the ID token and refresh token cookies now use the `__Secure-` prefix in production instead of `__HOST-`. Browsers reject a `__Host-` cookie that has a `Domain`, so sign-in did not persist in production when `cookies.domain` was set. Sign-out now also sends `Secure` when it deletes these cookies, otherwise the browser ignores the deletion. Users who are signed in with the old cookie names in production need to sign in again once after upgrading.
