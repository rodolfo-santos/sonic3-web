// Aceite W1 com servidor, JavaScript e Chromium reais. Nenhum dado de ROM.
import { expect, test } from '@playwright/test';

test('the local platform boots under its CSP without external requests or browser errors', async ({ page }) => {
  const errors: string[] = [];
  const externalRequests: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== 'http://127.0.0.1:8080') externalRequests.push(request.url());
  });
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle('Sonic 3 Web');
  await expect(page.getByRole('heading', { name: 'Sonic 3 Web', level: 1 })).toBeVisible();
  await expect(page.getByTestId('platform-status')).toHaveText('Local platform ready.');
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
  expect(errors).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test('the server serves public assets with their MIME types and blocks repository files', async ({ request }) => {
  for (const [path, type] of [['/', 'text/html'], ['/styles.css', 'text/css'], ['/dist/web/main.js', 'text/javascript']] as const) {
    const response = await request.get(path ?? '/');
    expect(response.status(), path).toBe(200);
    expect(response.headers()['content-type'], path).toContain(type);
  }
  const head = await request.head('/');
  expect(head.status()).toBe(200);
  expect(await head.body()).toHaveLength(0);
  const post = await request.post('/');
  expect(post.status()).toBe(405);
  expect(post.headers()['allow']).toBe('GET, HEAD');
  for (const path of ['/package.json', '/.git/config', '/docs/BRIEF.md', '/web/server/main.ts', '/game.md', '/game.bin', '/dist/web/main.js.map', '/dist/web/main.test.js', '/dist/web/main.ts', '/%2e%2e/package.json', '/dist/%2e%2e/%2e%2e/package.json', '/%ZZ']) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

test('every response carries the restrictive CSP and isolation headers', async ({ request }) => {
  const csp = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
  const required: Record<string, string> = {
    'content-security-policy': csp,
    'cross-origin-opener-policy': 'same-origin',
    'cross-origin-embedder-policy': 'require-corp',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'cache-control': 'no-store',
  };
  for (const path of ['/', '/styles.css', '/dist/web/main.js', '/.git/config']) {
    const response = await request.get(path);
    for (const [header, value] of Object.entries(required)) expect(response.headers()[header], `${path}: ${header}`).toBe(value);
  }
  const refused = await request.post('/');
  for (const [header, value] of Object.entries(required)) expect(refused.headers()[header], `POST: ${header}`).toBe(value);
});
