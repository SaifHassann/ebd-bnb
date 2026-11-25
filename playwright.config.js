import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:5273',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node scripts/test-server.js',
      url: 'http://127.0.0.1:3100/api/health',
      gracefulShutdown: { signal: 'SIGTERM', timeout: 15000 },
      reuseExistingServer: false,
      timeout: 120000,
    },
    {
      command: 'npm run dev -w frontend -- --host 127.0.0.1 --port 5273',
      env: { API_PROXY_TARGET: 'http://127.0.0.1:3100' },
      url: 'http://127.0.0.1:5273',
      reuseExistingServer: false,
      timeout: 60000,
    },
  ],
});
