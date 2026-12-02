import { expect, test } from '@playwright/test';

test('the stage picker stays out of the way until a ROM is ready and never brings the upload box back', async ({ page }) => {
  const mounted = Boolean(process.env.SONIC3_ROM_DIR);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const response = page.waitForResponse(res => new URL(res.url()).pathname === '/api/rom');
  await page.goto('/');
  expect((await response).status()).toBe(mounted ? 200 : 204);

  const picker = page.getByTestId('stage-select');
  await expect(picker.locator('option')).toHaveText(['Angel Island Ato 1', 'Angel Island Ato 2', 'Hydrocity Ato 1']);
  if (!mounted) {
    await expect(picker).toBeHidden();
    await expect(page.locator('#start-game')).toBeHidden();
    await expect(page.getByLabel('Choose ROM files')).toBeVisible();
    expect(errors).toEqual([]);
    return;
  }

  // A leitura e a conferência da ROM de 4 MiB levam alguns segundos no container.
  await expect(picker).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#start-game')).toBeVisible();
  await expect(page.getByLabel('Choose ROM files')).toBeHidden();
  await expect(page.locator('#rom-select-info')).toBeHidden();
  await expect(picker).toHaveValue('aiz1');

  await picker.selectOption('hcz1');
  await expect(picker).toHaveValue('hcz1');
  await expect(page.getByLabel('Choose ROM files')).toBeHidden();
  await picker.selectOption('aiz2');
  await picker.selectOption('hcz1');
  await page.locator('#start-game').click();
  await expect(page.getByTestId('rom-status')).toHaveText('Hydrocity Zone Ato 1', { timeout: 15_000 });
  await expect(page.locator('#hud-pos')).toContainText('X:');
  await expect(picker).toBeHidden();
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});
