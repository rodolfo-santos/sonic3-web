// W2 independente: arquivos inteiramente sintéticos; nenhuma ROM real, hash aceito ou modo de teste.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const MIB = 1024 * 1024;
const UNKNOWN = 'Unknown ROM. Choose an unmodified Sonic 3 & Knuckles copy.';
const PRIVATE_NAME = 'private-selection-never-send.md';
const PRIVATE_MARKER = 'SYNTHETIC-PRIVATE-CONTENT-DO-NOT-SEND';

function cartridge(serial: string): Buffer {
  const bytes = Buffer.alloc(2 * MIB);
  bytes.write('SEGA GENESIS    ', 0x100, 'ascii');
  bytes.write(serial, 0x180, 'ascii');
  bytes.writeUInt32BE(bytes.byteLength - 1, 0x1a4);
  bytes.write(PRIVATE_MARKER, 0x600, 'ascii');
  return bytes;
}

function syntheticCombined(): Buffer {
  return Buffer.concat([cartridge('GM MK-1563 -00'), cartridge('GM MK-1079 -00')]);
}

async function openLoader(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('platform-status')).toHaveText('Local platform ready.');
  await expect(page.getByLabel('Choose ROM files')).toBeAttached();
}

function file(buffer: Buffer, name = PRIVATE_NAME) {
  return { name, mimeType: 'application/octet-stream', buffer };
}

test('the loader rejects empty and invalid sizes without showing private names', async ({ page }) => {
  await openLoader(page);
  const input = page.getByLabel('Choose ROM files');
  const status = page.getByTestId('rom-status');
  await expect(status).toHaveText('Choose your own ROM to continue.');
  for (const [bytes, message] of [
    [Buffer.alloc(0), 'The selected file is empty.'],
    [Buffer.alloc(513), 'Choose one 4 MiB combined ROM or two 2 MiB cartridge ROMs.'],
    [Buffer.alloc(2 * MIB), 'Select both Sonic 3 and Sonic & Knuckles cartridges.'],
    [Buffer.alloc(4 * MIB - 1), 'Choose one 4 MiB combined ROM or two 2 MiB cartridge ROMs.'],
  ] as const) {
    await input.setInputFiles(file(bytes));
    await expect(status).toHaveText(message);
    await expect(page.locator('body')).not.toContainText(PRIVATE_NAME);
  }
});

test('the production loader rejects synthetic single and paired images including changed headers', async ({ page }) => {
  await openLoader(page);
  const input = page.getByLabel('Choose ROM files');
  const status = page.getByTestId('rom-status');
  for (const bytes of [Buffer.alloc(4 * MIB, 0x5a), syntheticCombined()]) {
    // Measure strictly inside the page (change event -> status DOM mutation) so 4 MiB CDP IPC
    // upload overhead and Playwright polling do not skew the B4 < 1000 ms browser latency gate.
    await page.evaluate((expectedStatus) => {
      const inputEl = document.querySelector<HTMLInputElement>('#rom-files');
      const statusEl = document.querySelector<HTMLElement>('[data-testid="rom-status"]');
      if (inputEl === null || statusEl === null) throw new Error('Missing ROM loader elements.');
      const tracker: { changeAt: number | undefined; rejectedAt: number | undefined } = {
        changeAt: undefined,
        rejectedAt: undefined,
      };
      const observer = new MutationObserver(() => {
        if (tracker.changeAt !== undefined && tracker.rejectedAt === undefined && statusEl.textContent === expectedStatus) {
          tracker.rejectedAt = performance.now();
          observer.disconnect();
        }
      });
      observer.observe(statusEl, { childList: true, characterData: true, subtree: true });
      inputEl.addEventListener('change', () => {
        tracker.changeAt = performance.now();
      }, { once: true, capture: true });
      Object.defineProperty(window, '__b4RomLatency', { configurable: true, writable: true, value: tracker });
    }, UNKNOWN);

    await input.setInputFiles(file(bytes));
    await expect(status).toHaveText(UNKNOWN);

    const probeStart = performance.now();
    const { inPageElapsed, probeAlive } = await page.evaluate(() => {
      const tracker = Reflect.get(window, '__b4RomLatency') as { changeAt?: number; rejectedAt?: number } | undefined;
      Reflect.deleteProperty(window, '__b4RomLatency');
      if (tracker?.changeAt === undefined || tracker.rejectedAt === undefined) {
        throw new Error('Missing in-page B4 rejection timing.');
      }
      return {
        inPageElapsed: tracker.rejectedAt - tracker.changeAt,
        probeAlive: document.readyState === 'complete',
      };
    });
    const responsivenessElapsed = performance.now() - probeStart;
    expect(probeAlive).toBe(true);
    expect(inPageElapsed, '4 MiB change-to-rejection in-page latency (ms)').toBeLessThan(1000);
    expect(responsivenessElapsed, 'post-selection evaluate responsiveness (ms)').toBeLessThan(1000);
  }
  const changed = syntheticCombined();
  changed[0x100] = 0;
  await input.setInputFiles(file(changed));
  await expect(status).toHaveText(UNKNOWN);
  for (const pair of [
    [cartridge('GM MK-1079 -00'), cartridge('GM MK-1563 -00')],
    [cartridge('GM MK-1563 -00'), cartridge('GM MK-1079 -00')],
  ]) {
    await input.setInputFiles(pair.map((bytes, index) => file(bytes, `private-cart-${index}.md`)));
    await expect(status).toHaveText(UNKNOWN);
  }
});

test('the loader rejects duplicate, malformed and excessive cartridge selections', async ({ page }) => {
  await openLoader(page);
  const input = page.getByLabel('Choose ROM files');
  const status = page.getByTestId('rom-status');
  await input.setInputFiles([file(cartridge('GM MK-1563 -00'), 'a.md'), file(cartridge('GM MK-1563 -00'), 'b.md')]);
  await expect(status).toHaveText(UNKNOWN);
  await input.setInputFiles([file(cartridge('GM MK-1563 -00'), 'a.md'), file(Buffer.alloc(17), 'b.md')]);
  await expect(status).toHaveText('Choose one 4 MiB combined ROM or two 2 MiB cartridge ROMs.');
  await input.setInputFiles([file(Buffer.alloc(1), 'a.md'), file(Buffer.alloc(1), 'b.md'), file(Buffer.alloc(1), 'c.md')]);
  await expect(status).toHaveText('Select one combined ROM or two cartridge ROMs.');
});

test('cancellation and a replacement selection cannot be overwritten by an older read', async ({ page }) => {
  await openLoader(page);
  for (const action of ['cancel', 'replace'] as const) {
    await page.evaluate(({ action }) => {
      const input = document.querySelector<HTMLInputElement>('#rom-files');
      if (input === null) throw new Error('Missing ROM input.');
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(4 * 1024 * 1024)], 'private-long-read.md'));
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      if (action === 'cancel') {
        const button = [...document.querySelectorAll<HTMLButtonElement>('button')].find((entry) => entry.textContent?.trim() === 'Cancel loading');
        if (button === undefined || button.disabled || button.hidden) throw new Error('Cancellation is unavailable while reading.');
        button.click();
      } else {
        const replacement = new DataTransfer();
        replacement.items.add(new File([], 'private-replacement.md'));
        input.files = replacement.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }, { action });
    await expect(page.getByTestId('rom-status')).toHaveText(action === 'cancel' ? 'Loading cancelled.' : 'The selected file is empty.');
    // Let a real FileReader/hash from the prior selection settle; no mock or artificial loader delay.
    await page.waitForTimeout(100);
    await expect(page.getByTestId('rom-status')).toHaveText(action === 'cancel' ? 'Loading cancelled.' : 'The selected file is empty.');
  }
});

test('dropping files follows the same validation as the file chooser', async ({ page }) => {
  await openLoader(page);
  const dropzone = page.getByTestId('rom-dropzone');
  await expect(dropzone).toBeVisible();
  for (const shape of ['empty', 'single', 'pair'] as const) {
    const transfer = await page.evaluateHandle((shape) => {
      const transfer = new DataTransfer();
      const makeCartridge = (serial: string) => {
        const bytes = new Uint8Array(2 * 1024 * 1024);
        bytes.set(new TextEncoder().encode('SEGA GENESIS    '), 0x100);
        bytes.set(new TextEncoder().encode(serial), 0x180);
        new DataView(bytes.buffer).setUint32(0x1a4, bytes.byteLength - 1);
        return bytes;
      };
      if (shape === 'empty') transfer.items.add(new File([], 'private-drop.md'));
      else if (shape === 'single') {
        const bytes = new Uint8Array(4 * 1024 * 1024);
        bytes.set(makeCartridge('GM MK-1563 -00'));
        bytes.set(makeCartridge('GM MK-1079 -00'), 2 * 1024 * 1024);
        transfer.items.add(new File([bytes], 'private-drop.md'));
      } else {
        transfer.items.add(new File([makeCartridge('GM MK-1079 -00')], 'private-drop-a.md'));
        transfer.items.add(new File([makeCartridge('GM MK-1563 -00')], 'private-drop-b.md'));
      }
      return transfer;
    }, shape);
    await dropzone.dispatchEvent('drop', { dataTransfer: transfer });
    await transfer.dispose();
    await expect(page.getByTestId('rom-status')).toHaveText(shape === 'empty' ? 'The selected file is empty.' : UNKNOWN);
  }
});

test('selection sends no file metadata or content and writes no persistent storage for 60 real seconds', async ({ page, context }) => {
  test.setTimeout(75_000);
  await page.addInitScript(() => {
    const writes: string[] = [];
    Object.defineProperty(window, '__romPersistenceEvents', { value: writes });
    const observe = (prototype: object, method: string, event: string) => {
      const original = Reflect.get(prototype, method);
      if (typeof original !== 'function') return;
      Object.defineProperty(prototype, method, {
        configurable: true,
        value: function (this: unknown, ...args: unknown[]) {
          writes.push(event);
          return Reflect.apply(original, this, args);
        },
      });
    };
    observe(Storage.prototype, 'setItem', 'storage.setItem');
    observe(IDBFactory.prototype, 'open', 'indexedDB.open');
    observe(CacheStorage.prototype, 'open', 'caches.open');
    observe(Object.getPrototypeOf(navigator.storage) as object, 'getDirectory', 'storage.getDirectory');
    const cookie = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
    const setCookie = cookie?.set;
    if (cookie !== undefined && setCookie !== undefined) {
      Object.defineProperty(Document.prototype, 'cookie', {
        ...cookie,
        set(value: string) {
          writes.push('document.cookie');
          Reflect.apply(setCookie, this, [value]);
        },
      });
    }
  });
  const requests: Array<{ url: string; method: string; body: string | null; headers: Record<string, string> }> = [];
  const sockets: string[] = [];
  await context.route('**/*', async (route) => {
    const request = route.request();
    requests.push({ url: request.url(), method: request.method(), body: request.postData(), headers: request.headers() });
    await route.continue();
  });
  page.on('websocket', (socket) => sockets.push(socket.url()));
  await openLoader(page);
  const startCount = requests.length;
  await page.getByLabel('Choose ROM files').setInputFiles(file(syntheticCombined()));
  await expect(page.getByTestId('rom-status')).toHaveText(UNKNOWN);
  await page.getByLabel('Choose ROM files').setInputFiles([
    file(cartridge('GM MK-1079 -00'), 'private-cart-a.md'),
    file(cartridge('GM MK-1563 -00'), 'private-cart-b.md'),
  ]);
  await expect(page.getByTestId('rom-status')).toHaveText(UNKNOWN);
  // TEST_PLAN B5: one real observation window after selection, not virtual time.
  await page.waitForTimeout(60_000);
  expect(requests.slice(startCount)).toEqual([]);
  for (const request of requests) {
    expect(new URL(request.url).origin).toBe('http://127.0.0.1:8080');
    expect(request.method).toBe('GET');
    expect(request.body).toBeNull();
    expect(JSON.stringify(request)).not.toContain(PRIVATE_NAME);
    expect(JSON.stringify(request)).not.toContain(PRIVATE_MARKER);
    expect(JSON.stringify(request)).not.toContain('private-cart-');
  }
  expect(sockets).toEqual([]);
  expect(await page.evaluate(() => Reflect.get(window, '__romPersistenceEvents') as string[])).toEqual([]);
  expect(await page.evaluate(() => ({
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
  }))).toEqual({ local: [], session: [] });
  expect(await page.evaluate(async () => indexedDB.databases())).toEqual([]);
  expect(await page.evaluate(async () => caches.keys())).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  await expect(page.locator('body')).not.toContainText(PRIVATE_NAME);
  await expect(page.locator('body')).not.toContainText(PRIVATE_MARKER);
});

test('leaving and restoring the page resets pending loading and permits a fresh selection', async ({ page }) => {
  await openLoader(page);
  await page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>('#rom-files');
    if (input === null) throw new Error('Missing ROM input.');
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(4 * 1024 * 1024)], 'private-navigation.md'));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await expect(page.getByTestId('rom-status')).toHaveText('Choose your own ROM to continue.');
  await expect(page.getByRole('button', { name: 'Cancel loading' })).toBeHidden();
  await page.getByLabel('Choose ROM files').setInputFiles(file(Buffer.alloc(0)));
  await expect(page.getByTestId('rom-status')).toHaveText('The selected file is empty.');
});
