// Copies the browser script built from this branch's `packages/auth` into `public/ternsecure`,
// so a deployed playground runs the same code as the branch and not a published version.
import { cp, rm } from 'node:fs/promises';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const from = fileURLToPath(new URL('../../../packages/auth/dist', import.meta.url));
const to = fileURLToPath(new URL('../public/ternsecure', import.meta.url));

// The npm-only builds and the type files are not loaded by the browser.
const skip = new Set(['types', 'ternsecure.js', 'ternsecure.mjs']);

await rm(to, { recursive: true, force: true });
await cp(from, to, { recursive: true, filter: source => !skip.has(basename(source)) });
