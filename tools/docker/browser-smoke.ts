// Prova do container do Playwright (V0): o pacote @playwright/test do lockfile encontra o
// Chromium que vem na imagem oficial e abre uma página local, sem rede.
import { chromium } from '@playwright/test';

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent('<p id="probe">ok</p>');
  const probe = await page.textContent('#probe');
  if (probe !== 'ok') {
    throw new Error(`unexpected probe text: ${String(probe)}`);
  }
  console.log(`browser-smoke: chromium ${browser.version()} rendered a local page`);
} finally {
  await browser.close();
}
