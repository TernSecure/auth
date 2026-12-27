import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Build-time globals that rspack's DefinePlugin injects.
  define: {
    __TERN_UI_PACKAGE_NAME__: JSON.stringify('@tern-secure/auth'),
    __TERN_UI_PACKAGE_VERSION__: JSON.stringify('test'),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Standalone manual runners, not vitest suites.
    exclude: ['src/__tests__/apiRequest.test.ts', 'src/__tests__/coreApiClient.test.ts'],
  },
});
