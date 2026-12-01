import { expect, test } from '@playwright/test';

test('all three characters can be chosen by keyboard or pointer before loading a cartridge', async ({ page }) => {
  await page.goto('/');
  const selection = page.getByRole('group', { name: 'Escolha seu personagem' });
  const sonic = selection.getByRole('radio', { name: 'Sonic The Hedgehog', exact: true });
  const tails = selection.getByRole('radio', { name: 'Tails', exact: true });
  const ghost = selection.getByRole('radio', { name: 'Ghost', exact: true });

  await expect(sonic).toBeChecked();
  await sonic.focus();

  // Sonic -> Tails -> Ghost with ArrowRight
  await page.keyboard.press('ArrowRight');
  await expect(tails).toBeFocused();
  await expect(tails).toBeChecked();
  await expect(sonic).not.toBeChecked();
  await expect(ghost).not.toBeChecked();

  await page.keyboard.press('ArrowRight');
  await expect(ghost).toBeFocused();
  await expect(ghost).toBeChecked();
  await expect(tails).not.toBeChecked();
  await expect.poll(() => page.locator('#preview-ghost').evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d');
    if (!context) return 0;
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const colors = new Set<number>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 255) colors.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
    }
    return colors.size;
  })).toBeGreaterThan(4);

  // Pointer selection for Tails and Sonic
  await page.getByText('Tails', { exact: true }).click();
  await expect(tails).toBeChecked();
  await expect(ghost).not.toBeChecked();

  await page.getByText('Sonic The Hedgehog', { exact: true }).click();
  await expect(sonic).toBeChecked();
  await expect(tails).not.toBeChecked();
  await expect(page.locator('#start-game')).toBeHidden();
  await expect(page.getByLabel('Choose ROM files')).toBeVisible();
});

test('all three choices fit on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByText('Tails', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Tails', exact: true })).toBeChecked();
  await page.getByText('Ghost', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Ghost', exact: true })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
