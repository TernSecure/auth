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
## Auth handler cookie options

`createTernSecureNextJsHandler(options)` takes `ApiHandlerOptions`. Its `cookies` field controls the auth cookies (ID token, refresh token, custom token and `auth_time`) when they are created, refreshed and cleared on sign-out.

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

### Sharing the session across subdomains

```ts
// lib/auth.ts
import type { ApiHandlerOptions } from '@tern-secure/nextjs/admin';

export const authHandlerOptions: ApiHandlerOptions = {
  cookies: {
    domain: '.app.ternsecure.com',
  },
};
```

```ts
// app/api/auth/[[...auth]]/route.ts
import { createTernSecureNextJsHandler } from '@tern-secure/nextjs/admin';
import { authHandlerOptions } from '@/lib/auth';

export const { GET, POST } = createTernSecureNextJsHandler(authHandlerOptions);
```

If you sign out with the `clearNextSessionCookie` server action, pass it the same `cookies` so it deletes the cookies on that domain:

```ts
await clearNextSessionCookie({ cookies: authHandlerOptions.cookies });
```
