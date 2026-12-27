# Agent rules for TernSecure Auth

TernSecure Auth is an SDK that adds Firebase Authentication to Next.js and React apps. This pnpm and Turborepo monorepo publishes it to npm. Any change to exports, handler or proxy options, cookies, headers or redirect parameters is a contract change for the apps that use the SDK: say so in the PR and the changeset.

## Things the code doesn't make obvious

- Merging to `main` publishes a canary of all six packages to npm (`.github/workflows/release-canary.yml`). Merging the "chore: version packages" PR publishes the stable release. Only the maintainer merges.
- A PR that changes a package needs a changeset, or CI fails: `pnpm changeset`, or `pnpm changeset --empty` when nothing needs a release. Its text is the changelog entry, so write it for people who use the SDK. Versions and `CHANGELOG.md` files are generated: don't edit them.
- The session cookies are written in two places: the API handler (`packages/nextjs/src/app-router/admin`) and the proxy's token refresh (`packages/backend/src/tokens/request.ts`). Both must use the same names and options, which come from `packages/shared/src/cookie.ts`. If they differ, the browser keeps two copies and the user is signed out.
- Cookie names and `Secure` depend on `NODE_ENV`, so a cookie change that works in development can still fail in production. Test the production names too.
- There are two request processors, both named `c-authenticateRequestProcessor.ts`: `packages/backend/src/tokens` for the proxy and `packages/nextjs/src/app-router/admin` for the API handler. A change to how a request is read usually belongs in both.
- `firebase-admin` is loaded only through `@tern-secure/backend/admin`. Keep it out of the main entry of `@tern-secure/backend`, which the Next.js proxy imports.
- `packages/auth` is the browser client and the sign-in UI. Apps load it as a script, not as an import: in development, `packages/nextjs` loads it from `http://localhost:4000`, which `pnpm --filter @tern-secure/auth dev` serves.
- `apps/playground` is a Next.js app for trying changes by hand, locally with `pnpm playground` or on a Vercel preview. It uses the packages in the same branch. The root `build` and `lint` commands, CI and releases skip it because its scripts are named `build:app` and `lint:app`: keep those names. A change to it alone needs no changeset and publishes nothing.

## Run and check

- Node 24.15 or later, and the pnpm version in `package.json`. Run `pnpm install`, then `pnpm build`: packages import each other's build output, so build again after a change in a package that others use.
- Before every PR, run `pnpm build` and `pnpm lint` once. CI runs both, but no tests, so run the tests of the packages you changed: `pnpm --filter <package> test`, for `@tern-secure/auth`, `@tern-secure/backend` and `@tern-secure/nextjs`.
- `pnpm check-types` covers only `shared` and `types`. The other packages are type-checked by their build. The `backend` build also type-checks its tests, where a dynamic `import()` of a local file needs the `.js` extension.
- Don't repeat checks that passed or add benchmarks unless asked. For a risky change (cookies, tokens, sessions, redirects, tenants) or a bug that's hard to reproduce, check as much as you need to.
- In the PR, say what you couldn't check.

## How we work

- The Jira ticket (project TAS) is the spec. One ticket per branch and per PR.
- Branch from an up-to-date `main`: `feature/TAS-<number>-<short-name>`, `fix/` for a bug, or `chore/` for docs, tooling and cleanup. Never commit to `main`.
- Commit messages and PR titles: `[TAS-<number>]: what changed`.
- Use `.github/pull_request_template.md`. List each ticket under Ticket(s) as `[TAS-<number>](https://lifesprintcare.atlassian.net/browse/TAS-<number>)`, and tick every type of change that applies.
- Keep a PR to its ticket. If you find another problem, note it in the PR for a new ticket instead of fixing it.
- No Claude or other AI attribution in commits, PRs or comments.

## Limits

- Don't publish packages or run the `release` and `version-packages` scripts. Releases go through GitHub Actions.
- Don't change `.github/workflows/`, `.env` files or secrets unless the ticket is about them.
- Never put tokens, keys, `.env` values or user data in code, commits, logs or PR text.
