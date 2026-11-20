// Testes de navegador no container aprovado, com o servidor real da plataforma na mesma origem.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  testIgnore: ['**/node_modules/**', '**/dist/**', '**/.scratch/**', '**/.maestri/**', '**/.git/**'],
  forbidOnly: true,
  retries: 0,
  reporter: 'list',
  outputDir: '/tmp/playwright-results',
  webServer: {
    command: 'node web/server/main.ts',
    url: 'http://127.0.0.1:8080/',
    reuseExistingServer: false,
    timeout: 15_000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:8080', serviceWorkers: 'block' } }],
});
