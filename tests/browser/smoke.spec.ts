// Prova de vida da metade de navegador do comando único: o Chromium da imagem do Playwright abre
// uma página local, roda JavaScript e não tem rede. Os testes da casca entram depois do portão.
import { expect, test } from '@playwright/test';

test('chromium renders a local page and runs script', async ({ page }) => {
  await page.setContent('<main id="probe">ok</main><script>document.title = "ready";</script>');
  await expect(page.locator('#probe')).toHaveText('ok');
  await expect(page).toHaveTitle('ready');
});

test('the browser container has no network', async ({ page }) => {
  const failure = await page.evaluate(async () => {
    try {
      await fetch('https://registry.npmjs.org/');
      return 'reached the network';
    } catch (error) {
      return String(error);
    }
  });
  expect(failure).not.toBe('reached the network');
});
