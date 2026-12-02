// Shared references to the static shell elements of web/public/index.html.
// Queried once when the module loads; every element may be absent, so callers keep the null checks.

function query<T extends HTMLElement>(selector: string): T | null {
  return document.querySelector<T>(selector);
}

export const dom = {
  mainContainer: query<HTMLElement>('main'),
  canvas: query<HTMLCanvasElement>('#screen'),
  input: query<HTMLInputElement>('#rom-files'),
  dropzone: query<HTMLElement>('[data-testid="rom-dropzone"]'),
  status: query<HTMLElement>('[data-testid="rom-status"]'),
  cancel: query<HTMLButtonElement>('#cancel-loading'),
  clear: query<HTMLButtonElement>('#clear-rom'),
  startButton: query<HTMLButtonElement>('#start-game'),
  stagePicker: query<HTMLElement>('#stage-picker'),
  stageSelect: query<HTMLSelectElement>('#stage-select'),
  controlsHint: query<HTMLElement>('#controls-hint'),
  romSelectInfo: query<HTMLElement>('#rom-select-info'),
  romTabNote: query<HTMLElement>('#rom-tab-note'),
  gameToolbar: query<HTMLElement>('#game-toolbar'),
  restartButton: query<HTMLButtonElement>('#restart-game'),
  pauseButton: query<HTMLButtonElement>('#pause-game'),
  muteButton: query<HTMLButtonElement>('#mute-game'),
} as const;

/** Drops focus from any other element and hands it to the game canvas. */
export function focusCanvas(): void {
  if (document.activeElement instanceof HTMLElement && document.activeElement !== dom.canvas) {
    document.activeElement.blur();
  }
  dom.canvas?.focus();
}
