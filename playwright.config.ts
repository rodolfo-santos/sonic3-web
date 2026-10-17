// Testes de navegador (*.spec.ts, ADR-0019 ajuste A5), rodados no container do Playwright pelo
// comando único (ADR-0024). Dono: Engenheiro de Verificacao. O servidor local (webServer) entra
// quando o W1 existir, a pedido do Engenheiro de Plataforma Web.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  testIgnore: ['**/node_modules/**', '**/dist/**', '**/.scratch/**', '**/.maestri/**'],
  // test.only no repositório faz a execução falhar, em vez de pular o resto em silêncio.
  forbidOnly: true,
  retries: 0,
  reporter: 'list',
  // Resultados fora do repositório: o container apaga /tmp ao sair.
  outputDir: '/tmp/playwright-results',
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], serviceWorkers: 'block' } }],
});
