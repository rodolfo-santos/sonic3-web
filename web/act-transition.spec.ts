import { expect, test } from '@playwright/test';

test('results lead to the act title with synthetic events or the mounted local ROM', async ({ page }) => {
  const mounted = Boolean(process.env.SONIC3_ROM_DIR);
  const errors: string[] = [];
  let romRequests = 0;
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/api/rom') romRequests++;
  });
  // Usa a mesma entrada da aplicação com os callbacks injetados da 6A.
  await page.route('**/dist/web/main.js', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto('/');
  const response = page.waitForResponse(res => new URL(res.url()).pathname === '/api/rom');
  const shell = await page.evaluateHandle(async () => {
    const modules = '/dist/web/';
    const { RomSession } = await import(modules + 'rom-session.js') as typeof import('./rom-session.ts');
    const { CharacterSelect } = await import(modules + 'character-select.js') as typeof import('./character-select.ts');
    const { GameLoop } = await import(modules + 'game-loop.js') as typeof import('./game-loop.ts');
    const characters = new CharacterSelect();
    const loop = new GameLoop();
    const session = new RomSession(characters, { stopGame() { loop.stop(); } });
    session.bind();
    return { session, characters, loop };
  });
  expect((await response).status()).toBe(mounted ? 200 : 204);
  if (mounted) {
    await expect(page.locator('#start-game')).toBeVisible();
    await expect(page.locator('#rom-files')).toBeHidden();
    const initial = await shell.evaluate(async ({ session, characters, loop }) => {
      const modules = '/dist/web/';
      const { CanvasPresenter } = await import(modules + 'video/canvas.js') as typeof import('./video/canvas.ts');
      const { startGame } = await import(modules + 'game-session.js') as typeof import('./game-session.ts');
      const first = session.stage.level!;
      const commit = session.prepareStage('aiz2');
      const pending = session.stage.level === first;
      commit();
      const level = session.stage.level!;
      const intact = level.tiles.every((pixel, i) => session.stage.objectAssets?.vramTiles[i] === pixel);
      const presenter = new CanvasPresenter(document.querySelector<HTMLCanvasElement>('#screen')!);
      startGame({
        presenter, session, characters, loop,
        aiz2Events: {
          activateAiz2(core) {
            core.currentAct = 1;
            core.apparentAct = 0;
            core.waterLevel = 1320;
            core.miniboss.resultsRequested = 1;
          },
          finishAiz2Results(core) { core.apparentAct = 1; },
        },
      });
      return { pending, intact, id: session.stageDefinition.id, spawn: level.startPosition };
    });
    expect(initial).toEqual({ pending: true, intact: true, id: 'aiz2', spawn: { x: 6304, y: 1242 } });
  } else {
    await expect(page.locator('#rom-files')).toBeVisible();
    await expect(page.locator('#start-game')).toBeHidden();
    await page.evaluate(async () => {
      const modules = '/dist/';
      const { CoreState } = await import(modules + 'src/core/state/core-state.js') as typeof import('../src/core/state/core-state.ts');
      const { ActTransition } = await import(modules + 'web/act-transition.js') as typeof import('./act-transition.ts');
      const { setActCard } = await import(modules + 'web/hud.js') as typeof import('./hud.ts');
      const core = new CoreState();
      const transition = new ActTransition(core, {
        activateAiz2(state) { state.currentAct = 1; },
        finishAiz2Results(state) { state.apparentAct = 1; },
      });
      core.miniboss.eventsFg5 = 1;
      transition.step('aiz1', () => () => {});
      core.miniboss.resultsRequested = 1;
      transition.step('aiz2', () => () => {});
      function advance(): void {
        transition.advance();
        setActCard(transition.card, advance);
      }
      setActCard(transition.card, advance);
    });
  }
  await expect(page.getByRole('heading', { name: 'Angel Island · Ato 1 concluído' })).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Angel Island · Ato 2', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.locator('#act-card')).toBeHidden();
  await expect(page.locator('#rom-files')).toBeVisible({ visible: !mounted });
  expect(romRequests).toBe(1);
  expect(errors).toEqual([]);
});
