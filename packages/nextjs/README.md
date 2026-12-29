# @tern-secure/nextjs

A comprehensive Firebase authentication solution for Next.js applications, providing seamless integration with Firebase Auth, including email/password, Google, and Microsoft authentication methods.

[![npm version](https://badge.fury.io/js/@tern-secure%2Fnextjs.svg)](https://www.npmjs.com/package/@tern-secure/nextjs)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](https://opensource.org/licenses/ISC)

## Features

- 🔐 Multiple authentication methods:
  - Email/Password authentication
  - Google OAuth
  - Microsoft OAuth
- 🔄 Session management with cookies
- ⚡ Server-side and client-side components
- 🎨 Customizable UI components
- 📦 TypeScript support
- 🚀 Next.js App Router compatible

## Installation 

## Environment Variables

Required environment variables:
```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
FIREBASE_ADMIN_CLIENT_EMAIL=
FIREBASE_ADMIN_PRIVATE_KEY=
``` 
## One-time codes by email

A code confirms that the user owns an email address, without a password. The SDK creates and checks the codes. Your app provides the store and sends the email, so you can use any service. Codes are off until you set `emailCode` on the API handler:

```ts
// lib/auth.ts
import type { ApiHandlerOptions, EmailCodeStore } from '@tern-secure/nextjs/admin';
import { Redis } from '@upstash/redis';

const redis = Redis.fromEnv();
const prefix = 'email-code:';

const store: EmailCodeStore = {
  set: (key, value, ttl) => redis.set(prefix + key, value, { ex: ttl }),
  get: key => redis.get<string>(prefix + key),
  delete: async key => (await redis.del(prefix + key)) === 1,
  // One transaction, so a counter always expires.
  increment: async (key, ttl) => {
    const [, value] = await redis
      .multi()
      .set(prefix + key, 0, { ex: ttl, nx: true })
      .incr(prefix + key)
      .exec<[unknown, number]>();
    return value;
  },
};

export const authHandlerOptions: ApiHandlerOptions = {
  emailCode: {
    flows: ['sign_up'],
    store,
    sendEmail: async ({ email, code, expiresInMinutes }) => {
      // Send the email. Throw if your email service did not accept it.
    },
    secret: process.env.EMAIL_CODE_SECRET!, // at least 32 random characters
  },
};
```

The sign-up component then asks for an email address and the code, and no password:

```tsx
<SignUp strategy='email_code' />
```

Or build your own screens:

```ts
await signUp.sendEmailCode({ email });
const result = await signUp.attemptEmailCode({ code });
if (result.status === 'complete') {
  await createActiveSession({ session: result.user, redirectUrl: '/' });
}
```

- **Flows.** `sign_up` creates the account after the correct code, or signs in to the one the address already has. It works in the `tenantId` set on the handler or in the default pool, never in a tenant sent by the browser. `sign_in` lets existing users sign in with the `email_code` strategy, also in a tenant sent by the browser. A code by email is only as safe as the mailbox, so decide whether that is enough before you turn on `sign_in`.
- **Limits.** A code has 6 digits, works once, only in the browser that asked for it, for 10 minutes. Each hour an address can get 5 emails and has 5 wrong attempts, and an IP address can ask for 20 emails. If the store fails, codes are refused.
- **IP address.** The SDK reads `x-real-ip`, then the first address in `x-forwarded-for`. If your host does not set these itself, pass `getIpAddress`.
- **Accounts with an unconfirmed email.** Someone else may have created them. After a correct code, the password is replaced with a random one, linked providers and the phone number are removed, and other sessions end.
- **Second factor.** Accounts with a second factor can't use a code.
- **Tests.** Set `testCode` to a fixed 6-digit code for addresses at `example.test`, which then get no email. Leave it out in production. It is ignored when `VERCEL_ENV` is `production`.

## Auth cookie options

The `cookies` option controls the auth cookies (ID token, refresh token, custom token and `auth_time`). Two places write these cookies, and both accept the same `cookies` option:

- **The API handler**, `createTernSecureNextJsHandler(options)`, creates the cookies at sign-in, refreshes them through `/sessions/refresh`, and clears them on sign-out.
- **The middleware**, `ternSecureProxy(handler, options)`, rewrites the ID token and `auth_time` cookies when it refreshes an expired ID token.

**Pass the same `cookies` to both.** If the middleware gets a different value, a refresh writes a second cookie with the same name, for example a host-only one next to the shared one. The browser then sends both, the server reads the stale one, and the user ends up signed out.

`cookies` is optional, and so is every field in it. Any field you leave out uses its default:

| Option     | Default                         | Notes |
| ---------- | ------------------------------- | ----- |
| `path`     | `'/'`                           | |
| `httpOnly` | `true`                          | |
| `secure`   | `true` in production            | `process.env.NODE_ENV === 'production'` |
| `sameSite` | `'strict'`                      | `'strict'` still works across sibling subdomains of the same site, e.g. `auth.app.ternsecure.com` and `acme.app.ternsecure.com`. |
| `maxAge`   | one year (`31536000` seconds)   | |
| `priority` | `'high'`                        | |
| `domain`   | not set (host-only cookie)      | Set it to share the session across subdomains. |

The ID token and refresh token cookies are named with a `__Secure-` prefix in production and `__dev_` otherwise. Browsers only accept `__Secure-` cookies over HTTPS with the `Secure` attribute, so do not set `secure: false` in production.

### Sharing the session across subdomains

```ts
// lib/auth.ts
import type { ApiHandlerOptions } from '@tern-secure/nextjs/admin';

export const authCookies: ApiHandlerOptions['cookies'] = {
  domain: '.app.ternsecure.com',
};

export const authHandlerOptions: ApiHandlerOptions = {
  cookies: authCookies,
};
```

```ts
// app/api/auth/[[...auth]]/route.ts
import { createTernSecureNextJsHandler } from '@tern-secure/nextjs/admin';
import { authHandlerOptions } from '@/lib/auth';

export const { GET, POST } = createTernSecureNextJsHandler(authHandlerOptions);
```

```ts
// proxy.ts (or middleware.ts)
import { ternSecureProxy } from '@tern-secure/nextjs/server';
import { authCookies } from '@/lib/auth';

export default ternSecureProxy(
  async (auth, request) => {
    /* ... */
  },
  { cookies: authCookies },
);
```

If you sign out with the `clearNextSessionCookie` server action, pass it the same `cookies` so it deletes the cookies on that domain:

```ts
await clearNextSessionCookie({ cookies: authHandlerOptions.cookies });
```
