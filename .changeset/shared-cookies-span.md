---
'@tern-secure/nextjs': minor
'@tern-secure/backend': minor
'@tern-secure/types': minor
---

feat: add an optional `cookies.domain` to `ApiHandlerOptions` so the auth cookies can be shared across subdomains (for example `.app.ternsecure.com`). `ApiHandlerOptions.cookies` is now used when cookies are created, refreshed and cleared on sign-out; any field left unset falls back to the documented defaults. Without `domain` the cookies stay host-only, as before.
