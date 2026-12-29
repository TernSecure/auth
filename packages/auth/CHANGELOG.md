# @tern-secure/auth

## 1.1.0

### Minor Changes

- feat: confirm an email address with a one-time code (TAS-48). Turn it on with the new `emailCode` option of `createTernSecureNextJsHandler`: your app passes in a store for the codes, a function that sends the email, and a secret. Then use `signUp.sendEmailCode()` and `signUp.attemptEmailCode()`, or sign in with the `email_code` strategy, which now has a code screen. See the README of `@tern-secure/nextjs`. ([#106](https://github.com/TernSecure/auth/pull/106)) by [@kayp514](https://github.com/kayp514)

  Changes for existing apps:
  - `signIn.create({ strategy: 'email_code' })` sends a code. Before, it only looked the user up. Without the `emailCode` option it now answers `STRATEGY_NOT_ENABLED`.
  - Creating or refreshing a session through the API handler now asks Firebase whether the session was ended or the user disabled. Before, an ID token could still be exchanged for a new session for up to an hour after that.

- feat: your app's global CSS no longer changes the sign-in, sign-up and user button UI. Rules such as `button { … }`, `input[type='email'] { … }` or `* { padding: 0 }` used to override the package styles. The package stylesheet also no longer defines global animation names (`spin`, `enter`, `caret-blink`) or `--tw-*` properties that could clash with yours. ([#102](https://github.com/TernSecure/auth/pull/102)) by [@kayp514](https://github.com/kayp514)

  **If you restyle these components with global CSS, those overrides stop working.** The `--tern-*` colour and radius variables are unchanged. Rules with `!important`, very specific selectors and a changed root font size can still affect the UI.

- feat: set the Firebase tenant on the client at runtime (TAS-9). The instance has a new `setTenantId(tenantId | null)` method and a `tenantId` getter. The setter changes `auth.tenantId` on the existing Firebase Auth instance for the next sign-in call, without initializing Firebase again or changing a signed-in user. When the `ternSecureProxy` options callback returns a `tenantId`, the proxy forwards it to the app on the internal `x-ternsecure-tenant-id` request header, always overwriting any value sent by the browser, and the server `TernSecureProvider` uses it when no `tenantId` prop is set. A new opt-in `tenantIdParam` option (for example `"org_id"`) lets `SignIn` and `SignUp` read the tenant from the URL on a shared sign-in host. The client picks its tenant in this order: prop, tenant resolved by the proxy, `NEXT_PUBLIC_FIREBASE_TENANT_ID`, URL parameter. The static prop and environment variable keep working unchanged. Redirect sign-in keeps the runtime tenant across the reload. With nothing set, behaviour is unchanged. ([#95](https://github.com/TernSecure/auth/pull/95)) by [@kayp514](https://github.com/kayp514)

- feat: `<SignUp strategy='email_code' />` asks for an email address and a one-time code instead of a password (TAS-50). It needs the `emailCode` option on the API handler. Without the prop, sign-up asks for a password as before. The URL parameter named by `tenantIdParam` now stays in the URL between the screens of `<SignIn>` and `<SignUp>`, so a reload keeps the tenant. ([#107](https://github.com/TernSecure/auth/pull/107)) by [@kayp514](https://github.com/kayp514)

- add features to the authentication ([#22](https://github.com/TernSecure/auth/pull/22)) by [@kayp514](https://github.com/kayp514)

- add features to the authentication ([#24](https://github.com/TernSecure/auth/pull/24)) by [@kayp514](https://github.com/kayp514)

- feat: choose the color theme of the sign-in and sign-up UI with `appearance={{ theme: 'light' | 'dark' | 'auto' }}`. `auto` follows the user's system setting. Without `theme`, nothing changes: the UI is dark inside an element with the `dark` class. ([#103](https://github.com/TernSecure/auth/pull/103)) by [@kayp514](https://github.com/kayp514)

- Removed overrides for React types in pnpm workspace configuration by [@kayp514](https://github.com/kayp514)

### Patch Changes

- fix: updated react ([#55](https://github.com/TernSecure/auth/pull/55)) by [@kayp514](https://github.com/kayp514)

- feat: integrate OTP input component and enhance phone verification flow ([#75](https://github.com/TernSecure/auth/pull/75)) by [@kayp514](https://github.com/kayp514)

- feat(auth): enhance sign-in flow with improved redirect handling and session management ([#48](https://github.com/TernSecure/auth/pull/48)) by [@kayp514](https://github.com/kayp514)

- feat: add 'tern' prefix to button styles and update components configuration ([#67](https://github.com/TernSecure/auth/pull/67)) by [@kayp514](https://github.com/kayp514)

- fix(auth): update default project ID in .firebaserc and improve error handling in TokenApi ([#38](https://github.com/TernSecure/auth/pull/38)) by [@kayp514](https://github.com/kayp514)

- feat(auth): implement getAuth functionality for custom token handling ([#29](https://github.com/TernSecure/auth/pull/29)) by [@kayp514](https://github.com/kayp514)

- Refactor authentication types and context ([#43](https://github.com/TernSecure/auth/pull/43)) by [@kayp514](https://github.com/kayp514)

  Updated exports in index.ts to include theme.

  Refactored instanceTree.ts to import types from auth instead of auth module.

  Renamed types in signIn.ts for consistency and clarity.

  Updated signUp.ts to use the new SignInResponse type.

  Removed deprecated ternsecure.ts file.

  Updated pnpm-lock.yaml with new dependencies and versions.

  Added SignInCtx context provider for managing sign-in state and actions in React

- refactor: simplify body styles by removing redundant background application ([#70](https://github.com/TernSecure/auth/pull/70)) by [@kayp514](https://github.com/kayp514)

- fix: types missing ([#81](https://github.com/TernSecure/auth/pull/81)) by [@kayp514](https://github.com/kayp514)

- feat: Implement Tern Secure instrumentation and authentication for Next.js ([#51](https://github.com/TernSecure/auth/pull/51)) by [@kayp514](https://github.com/kayp514)

- feat(auth): centralize authentication handler options and improve cookie management ([#46](https://github.com/TernSecure/auth/pull/46)) by [@kayp514](https://github.com/kayp514)

- fix(auth): enhance error handling and add referer support in token exchange and session management ([#41](https://github.com/TernSecure/auth/pull/41)) by [@kayp514](https://github.com/kayp514)

- feat: implement CSS isolation for .tern-secure-auth and update postcss configuration ([#63](https://github.com/TernSecure/auth/pull/63)) by [@kayp514](https://github.com/kayp514)

- refactor: remove unnecessary wrapper div from SignInRoutes component ([#62](https://github.com/TernSecure/auth/pull/62)) by [@kayp514](https://github.com/kayp514)

- feat: add 'tern' prefix to styles and components for consistent theming ([#69](https://github.com/TernSecure/auth/pull/69)) by [@kayp514](https://github.com/kayp514)

- feat: enhance social login support by adding multiple providers and updating related components ([#71](https://github.com/TernSecure/auth/pull/71)) by [@kayp514](https://github.com/kayp514)

- Refactor authentication handling in Next.js app-router ([#44](https://github.com/TernSecure/auth/pull/44)) by [@kayp514](https://github.com/kayp514)
  - Updated error messages in `buildRequestLike` to clarify usage of auth functions.
  - Removed deprecated `useAuth` export and replaced it with `usePromiseAuth` from `PromiseAuthProvider`.
  - Changed import path for `TernSecureProvider` to point to the server version.
  - Deleted unused edge session and JWT verification files to streamline codebase.
  - Introduced `TernSecureProvider` for better state management in the app-router.
  - Added `NextOptionsCtx` and `PromiseAuthProvider` for improved context handling.
  - Enhanced `useAuth` hook to derive authentication state more effectively.
  - Updated types to include extended session claims and user information.
  - Improved serialization of auth objects for server-client communication.

- feat: implement redirect result handling in SignIn class and add effect in SignInSocialButtons component ([#73](https://github.com/TernSecure/auth/pull/73)) by [@kayp514](https://github.com/kayp514)

- feat: add appCheckToken support to resetPasswordEmail method and update handler ([#59](https://github.com/TernSecure/auth/pull/59)) by [@kayp514](https://github.com/kayp514)

- feat(auth): implement RequestProcessorContext for enhanced request handling ([#33](https://github.com/TernSecure/auth/pull/33)) by [@kayp514](https://github.com/kayp514)

- feat: Enhance API client with base path and local URL handling; add utility functions for path and case transformations ([#26](https://github.com/TernSecure/auth/pull/26)) by [@kayp514](https://github.com/kayp514)

- fix(auth): enhance error handling and response structure in session creation ([#37](https://github.com/TernSecure/auth/pull/37)) by [@kayp514](https://github.com/kayp514)

- fix: update verification URL handling in SignIn class and comment out requiresVerification in RootLayout ([#60](https://github.com/TernSecure/auth/pull/60)) by [@kayp514](https://github.com/kayp514)

- feat: Update Firebase initialization in TernSecureAuth and refine request handling in ternSecureEdgeMiddleware ([#27](https://github.com/TernSecure/auth/pull/27)) by [@kayp514](https://github.com/kayp514)

- Update cookie handling and refactor session management in TernSecureAuth and related modules ([#28](https://github.com/TernSecure/auth/pull/28)) by [@kayp514](https://github.com/kayp514)

- feat: enhance dark mode support in postcss config and add isolation to body in index.css ([#61](https://github.com/TernSecure/auth/pull/61)) by [@kayp514](https://github.com/kayp514)

- feat(auth): enhance phone authentication flow with reCAPTCHA support and verification code handling ([#53](https://github.com/TernSecure/auth/pull/53)) by [@kayp514](https://github.com/kayp514)

- fix(auth): update cookie handling and session management for improved security and configuration ([#42](https://github.com/TernSecure/auth/pull/42)) by [@kayp514](https://github.com/kayp514)

- feat: implemented authentication timeout. ([#52](https://github.com/TernSecure/auth/pull/52)) by [@kayp514](https://github.com/kayp514)

- refactor: update redirect result handling to use status property in SignIn context ([#74](https://github.com/TernSecure/auth/pull/74)) by [@kayp514](https://github.com/kayp514)

- feat: appcheck uses REST API ([#54](https://github.com/TernSecure/auth/pull/54)) by [@kayp514](https://github.com/kayp514)

- fix: the sign-in, sign-up and user button UI no longer depends on Tailwind classes from your app. Several components used class names that the package stylesheet does not contain, so spacing, the "Or continue with" separator, error text and the hover, focus and disabled styles of buttons were missing. You can remove any CSS or Tailwind setup you added only to make these components look right. ([#101](https://github.com/TernSecure/auth/pull/101)) by [@kayp514](https://github.com/kayp514)

- refactor: update components and styles for improved responsiveness and consistency ([#68](https://github.com/TernSecure/auth/pull/68)) by [@kayp514](https://github.com/kayp514)

- feat: Implement AppCheck token management and verification ([#56](https://github.com/TernSecure/auth/pull/56)) by [@kayp514](https://github.com/kayp514)

- feat: Refactor session handling and endpoint routing ([#25](https://github.com/TernSecure/auth/pull/25)) by [@kayp514](https://github.com/kayp514)

- fix(auth): update response handling in getAuth to correctly access idToken and refreshToken ([#40](https://github.com/TernSecure/auth/pull/40)) by [@kayp514](https://github.com/kayp514)

  refactor(TokenApi): streamline exchangeCustomForIdAndRefreshTokens method by removing try-catch and simplifying request logic

  style(TokenApi): standardize string quotes and remove unnecessary whitespace

  chore(request): clean up code by removing extra line in createRequest function

- feat: update class names for consistent prefixing and enhance postcss configuration ([#65](https://github.com/TernSecure/auth/pull/65)) by [@kayp514](https://github.com/kayp514)

- fix: email sign-in and the password reset email use the current Firebase tenant (TAS-36). The client now sends its tenant with both requests, and the API handler looks for the user in that tenant instead of the default pool. A `tenantId` set in the handler options, or `NEXT_PUBLIC_FIREBASE_TENANT_ID`, wins over the value sent by the browser. An unknown tenant gets the same answer as an unknown user. Without a tenant, behaviour is unchanged. ([#104](https://github.com/TernSecure/auth/pull/104)) by [@kayp514](https://github.com/kayp514)

- feat: update sendPasswordResetEmail method to use \_basePost and return SignInResource ([#58](https://github.com/TernSecure/auth/pull/58)) by [@kayp514](https://github.com/kayp514)

- Refactor code structure for improved readability and maintainability ([#76](https://github.com/TernSecure/auth/pull/76)) by [@kayp514](https://github.com/kayp514)

- feat: clearcookie with cookieoptions ([#45](https://github.com/TernSecure/auth/pull/45)) by [@kayp514](https://github.com/kayp514)

- refactor: simplify postcss configuration and remove CSS isolation for .tern-secure-auth ([#64](https://github.com/TernSecure/auth/pull/64)) by [@kayp514](https://github.com/kayp514)

- refactor: remove redundant redirect result check in SignIn class and add effect for redirect handling in SignInStart component ([#72](https://github.com/TernSecure/auth/pull/72)) by [@kayp514](https://github.com/kayp514)

- fix: update JWT decoding in getAuthDataFromRequest to use ternDecodeJwt ([#79](https://github.com/TernSecure/auth/pull/79)) by [@kayp514](https://github.com/kayp514)

- fix(auth): update project ID in .firebaserc and enhance error handling in TokenApi ([#36](https://github.com/TernSecure/auth/pull/36)) by [@kayp514](https://github.com/kayp514)

- feat(auth): enhance social sign-in functionality with custom parameters and options ([#47](https://github.com/TernSecure/auth/pull/47)) by [@kayp514](https://github.com/kayp514)

- canary release: Removed getCookieName in custom token ([#30](https://github.com/TernSecure/auth/pull/30)) by [@kayp514](https://github.com/kayp514)

- feat(auth): enhance TernSecureAuth initialization with appName and tenantId options; refactor session management and request handling ([#49](https://github.com/TernSecure/auth/pull/49)) by [@kayp514](https://github.com/kayp514)

- canary release: fix: emulator ([#31](https://github.com/TernSecure/auth/pull/31)) by [@kayp514](https://github.com/kayp514)

- fix(auth): improve error handling in token exchange by checking for idToken ([#39](https://github.com/TernSecure/auth/pull/39)) by [@kayp514](https://github.com/kayp514)

- feat(auth): add debug logging for custom tokens in refreshCookieWithIdToken function ([#35](https://github.com/TernSecure/auth/pull/35)) by [@kayp514](https://github.com/kayp514)

- feat(deps): update React and TypeScript dependencies to use catalog references; ([#50](https://github.com/TernSecure/auth/pull/50)) by [@kayp514](https://github.com/kayp514)

- feat(auth): enhance custom token endpoint for emulator support and add debug logging for cookie extraction ([#32](https://github.com/TernSecure/auth/pull/32)) by [@kayp514](https://github.com/kayp514)

- Updated dependencies [[`a3b4db9`](https://github.com/TernSecure/auth/commit/a3b4db954aa667904d33f2a78538d3e5a713f6ac), [`4ae94b2`](https://github.com/TernSecure/auth/commit/4ae94b2a8572e7c747b5be5af409c96d29389a7f), [`f502628`](https://github.com/TernSecure/auth/commit/f5026288569cbebe85fcc4b33fc627c51ba51a63), [`d6f6fb5`](https://github.com/TernSecure/auth/commit/d6f6fb50b3d6039f48ca422ffac321c7849c8f90), [`cf0b8df`](https://github.com/TernSecure/auth/commit/cf0b8df93fa5987398f783b78b112497b4eb65dd), [`27553ab`](https://github.com/TernSecure/auth/commit/27553abbe3574f4a4f3c71ccb32058eb51848487), [`7ce164e`](https://github.com/TernSecure/auth/commit/7ce164e83be56216dd7bf301f371d205f5a03bb1), [`cf6417c`](https://github.com/TernSecure/auth/commit/cf6417ccabdace8242ca6619f85673e09999fa61), [`589fe85`](https://github.com/TernSecure/auth/commit/589fe8500c45c1d5c451fe6558bdd3b86f3684df), [`3c779bf`](https://github.com/TernSecure/auth/commit/3c779bfdcc5872e4dddbd71a19363e699e6b6b97), [`a8cee1a`](https://github.com/TernSecure/auth/commit/a8cee1a2cc2bdc59a0147d20306b48a4e933836d), [`fcb909e`](https://github.com/TernSecure/auth/commit/fcb909e9b5b8aba514b59f194886e6dd2d80087e), [`db27265`](https://github.com/TernSecure/auth/commit/db27265152844583de0f89c5b7af075ea9780061), [`5002028`](https://github.com/TernSecure/auth/commit/5002028a57ab959022e8d1e5951b21319bdb3815), [`b4a161a`](https://github.com/TernSecure/auth/commit/b4a161a0f59f3cbf7b57a2b75dcf776e5d46fe82), [`34642ab`](https://github.com/TernSecure/auth/commit/34642abf1dcd5ce485b42343be4bc8182bfad360), [`b342dc4`](https://github.com/TernSecure/auth/commit/b342dc4e7b1969e20aabca988efe51cabc493331), [`dc941c6`](https://github.com/TernSecure/auth/commit/dc941c6f254e9d198d2956696bdec85bf2a6ab88), [`51c563e`](https://github.com/TernSecure/auth/commit/51c563ef5db3ecbc894d14642fe78ddf6ba6f648), [`3567ad0`](https://github.com/TernSecure/auth/commit/3567ad0c467b9c8d16ff11ef934b2a1a74fc6bb3), [`476a384`](https://github.com/TernSecure/auth/commit/476a384d5950e502735889defe60d536e2421933), [`6c3e841`](https://github.com/TernSecure/auth/commit/6c3e8413bbb902a8f2531c0cc920c00f41ebb6ab), [`317b226`](https://github.com/TernSecure/auth/commit/317b2262c6ff2341a710b114da89311529ba33d0), [`6bd52d2`](https://github.com/TernSecure/auth/commit/6bd52d270f845de9b9ce8212c72bde979c00a1c4), [`0ac61be`](https://github.com/TernSecure/auth/commit/0ac61be65bbcb014fced34a65557dc569afa6a41), [`f51907e`](https://github.com/TernSecure/auth/commit/f51907ebf876161ac73703a356f8a7b1a567580b), [`dc74371`](https://github.com/TernSecure/auth/commit/dc743712e2c42d764b1512e32ec0152e42f621bf), [`9c5c4aa`](https://github.com/TernSecure/auth/commit/9c5c4aac94775b337ea14dfc4ea91e5790aa80be), [`59a888d`](https://github.com/TernSecure/auth/commit/59a888d13efc248289a4f99e224a52ca144b4590), [`b39d9bc`](https://github.com/TernSecure/auth/commit/b39d9bc38db6896a8f33c8a641d22d95ff9771ff), [`fb08ec2`](https://github.com/TernSecure/auth/commit/fb08ec210f9a324ab76947cda4bb539c9d482def), [`be59eda`](https://github.com/TernSecure/auth/commit/be59eda4c9696c4ef8719d46bcc61f6799d41c6a), [`844b992`](https://github.com/TernSecure/auth/commit/844b9925651c41b1d1e55c004348a6cd9a358f8f), [`8b9c2bb`](https://github.com/TernSecure/auth/commit/8b9c2bbaeddceb31ed5c7e7131bf3ed2ba541012), [`728c672`](https://github.com/TernSecure/auth/commit/728c6723e35a75c97f3fcd246283b5c443b31e7c), [`303a149`](https://github.com/TernSecure/auth/commit/303a1499ee2af65c3d30dd2ccf83196bf0d8be49), [`a90bf41`](https://github.com/TernSecure/auth/commit/a90bf410443eaa0f2ad5618123d980942b00f30e), [`38e9681`](https://github.com/TernSecure/auth/commit/38e9681625b4aa51985f29ba8208b5972e0f3343), [`711e49b`](https://github.com/TernSecure/auth/commit/711e49bbcde4e8304f394bca9f37ae61183644f8), [`0db3d6b`](https://github.com/TernSecure/auth/commit/0db3d6b723f575a03504e2a76096964075ce4624), [`a5d5175`](https://github.com/TernSecure/auth/commit/a5d5175cc144ae0f652af5d2b9b41b14bbe6ead1), [`d5afeeb`](https://github.com/TernSecure/auth/commit/d5afeeb9900f4eb7d77b1b6793dbd82b812858f8), [`2ab4368`](https://github.com/TernSecure/auth/commit/2ab43681510205a70348fcbc254ce7cf1a5f60eb), [`15631dd`](https://github.com/TernSecure/auth/commit/15631dddd55c519c500a39778d3ff4dbdfc08e2c)]:
  - @tern-secure/shared@1.3.0
  - @tern-secure/types@1.1.0

## 1.0.1

### Patch Changes

- aeb1f5a: Canary Release
- Updated dependencies [aeb1f5a]
  - @tern-secure/shared@1.2.1
  - @tern-secure/types@1.0.5
