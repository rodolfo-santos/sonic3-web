import { expect, test } from '@playwright/test';

test('all four characters can be chosen by keyboard or pointer before loading a cartridge', async ({ page }) => {
  await page.goto('/');
  const selection = page.getByRole('group', { name: 'Escolha seu personagem' });
  const sonic = selection.getByRole('radio', { name: 'Sonic The Hedgehog', exact: true });
  const tails = selection.getByRole('radio', { name: 'Tails', exact: true });
  const ghost = selection.getByRole('radio', { name: 'Ghost', exact: true });

  const knuckles = selection.getByRole('radio', { name: 'Knuckles', exact: true });
  await expect(selection.getByRole('radio')).toHaveCount(4);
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

  await page.keyboard.press('ArrowRight');
  await expect(knuckles).toBeFocused();
  await expect(knuckles).toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(sonic).toBeChecked();

  await knuckles.click();
  await expect(knuckles).toBeChecked();
  // Pointer selection for Tails and Sonic
  await page.getByText('Tails', { exact: true }).click();
  await expect(tails).toBeChecked();
  await expect(ghost).not.toBeChecked();

  await page.getByText('Sonic The Hedgehog', { exact: true }).click();
  await expect(sonic).toBeChecked();
  await expect(tails).not.toBeChecked();
  if (process.env.SONIC3_ROM_DIR) {
    await expect(page.locator('#preview-knuckles')).toHaveAttribute('data-ready', 'true');
    await expect(page.getByLabel('Choose ROM files')).toBeHidden();
    await knuckles.click();
    await page.locator('#start-game').click();
    await expect(page.locator('#hud-character-name')).toHaveText('Knuckles');
    await expect(page.locator('#hud-knuckles-preview')).toBeVisible();
  } else {
    await expect(page.locator('#start-game')).toBeHidden();
    await expect(page.getByLabel('Choose ROM files')).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('all four choices fit on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  const selection = page.getByRole('group', { name: 'Escolha seu personagem' });
  await expect(selection.getByRole('radio')).toHaveCount(4);
  for (const name of ['Sonic The Hedgehog', 'Tails', 'Ghost', 'Knuckles']) {
    await selection.getByText(name, { exact: true }).click();
    await expect(selection.getByRole('radio', { name, exact: true })).toBeChecked();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
