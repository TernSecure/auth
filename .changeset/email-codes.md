---
'@tern-secure/types': minor
'@tern-secure/backend': minor
'@tern-secure/nextjs': minor
'@tern-secure/auth': minor
---

feat: confirm an email address with a one-time code (TAS-48). Turn it on with the new `emailCode` option of `createTernSecureNextJsHandler`: your app passes in a store for the codes, a function that sends the email, and a secret. Then use `signUp.sendEmailCode()` and `signUp.attemptEmailCode()`, or sign in with the `email_code` strategy, which now has a code screen. See the README of `@tern-secure/nextjs`.

Changes for existing apps:

- `signIn.create({ strategy: 'email_code' })` sends a code. Before, it only looked the user up. Without the `emailCode` option it now answers `STRATEGY_NOT_ENABLED`.
- Creating or refreshing a session through the API handler now asks Firebase whether the session was ended or the user disabled. Before, an ID token could still be exchanged for a new session for up to an hour after that.
