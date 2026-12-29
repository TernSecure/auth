# Playground

A Next.js app for trying SDK changes from this repo before they are merged. It uses the packages in the same branch, not the published ones. It is never published to npm.

## Run it locally

1. Put the Firebase and Redis variables in `apps/playground/.env.local`.
2. From the repo root, run `pnpm install`, then `pnpm playground`.
3. Open <http://localhost:3000>.

`pnpm playground` builds the packages once, then runs the playground, the browser script (port 4000) and the package builds in watch mode.

To check production behavior, such as cookie names, run `pnpm build:app` and then `pnpm start` in `apps/playground`.

## Sign-up methods

- `/sign-up` asks for an email address and a password.
- `/sign-up-code` asks for an email address and a code. Set `EMAIL_CODE_SECRET` (at least 32 random characters) and `EMAIL_CODE_TEST_CODE` (6 digits). The playground sends no emails: use any address at `example.test` and enter the test code. This does not work on a Vercel production deployment.

## Deploy it to Vercel

- Set the project's Root Directory to `apps/playground`, and keep "Include source files outside of the Root Directory" on. `vercel.json` sets the build command.
- Add the same variables as in `.env.local`.
- Every branch gets a preview built from the packages in that branch, including the browser script.
- For Google and other provider sign-in, add the preview's host to the authorized domains in Firebase Authentication.

## Releases

Changes in this folder need no changeset, and merging them publishes nothing. A PR that also changes a package follows the normal release rules.

The scripts are named `build:app` and `lint:app` so that the root `build` and `lint` commands, CI and releases cover only the packages.
