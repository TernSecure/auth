---
'@tern-secure/types': minor
'@tern-secure/auth': minor
'@tern-secure/nextjs': minor
---

feat: `<SignUp strategy='email_code' />` asks for an email address and a one-time code instead of a password (TAS-50). It needs the `emailCode` option on the API handler. Without the prop, sign-up asks for a password as before. The URL parameter named by `tenantIdParam` now stays in the URL between the screens of `<SignIn>` and `<SignUp>`, so a reload keeps the tenant.
