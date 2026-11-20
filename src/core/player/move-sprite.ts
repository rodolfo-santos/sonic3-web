// Integration of 8.8 velocity into 16.16 position and gravity acceleration.
// Matches docs/specs/player/move-sprite.md (sonic3k.asm:36072-36142@73de97c).
import { add16, add32, neg16, speedToPositionDelta } from '../fixed/index.ts';
import type { CoreState } from '../state/core-state.ts';

const DEFAULT_GRAVITY = 0x0038; // 56 subpixels/frame^2

export function moveSprite(state: CoreState, slot: number): void {
  const xVel = state.playerXVel(slot);
  const xPos = state.playerXPos(slot);
  state.setPlayerXPos(slot, add32(xPos, speedToPositionDelta(xVel)));

  const preGravityYVel = state.playerYVel(slot);
  state.setPlayerYVel(slot, add16(preGravityYVel, DEFAULT_GRAVITY));
  const yPos = state.playerYPos(slot);
  state.setPlayerYPos(slot, add32(yPos, speedToPositionDelta(preGravityYVel)));
}

export function moveSprite2(state: CoreState, slot: number): void {
  const xVel = state.playerXVel(slot);
  const xPos = state.playerXPos(slot);
  state.setPlayerXPos(slot, add32(xPos, speedToPositionDelta(xVel)));

  const yVel = state.playerYVel(slot);
  const yPos = state.playerYPos(slot);
  state.setPlayerYPos(slot, add32(yPos, speedToPositionDelta(yVel)));
}

export function moveSpriteTestGravity(state: CoreState, slot: number, gravity = DEFAULT_GRAVITY): void {
  const xVel = state.playerXVel(slot);
  const xPos = state.playerXPos(slot);
  state.setPlayerXPos(slot, add32(xPos, speedToPositionDelta(xVel)));

  const preGravityYVel = state.playerYVel(slot);
  state.setPlayerYVel(slot, add16(preGravityYVel, gravity));

  const effectiveYVel = state.reverseGravityFlag !== 0 ? neg16(preGravityYVel) : preGravityYVel;
  const yPos = state.playerYPos(slot);
  state.setPlayerYPos(slot, add32(yPos, speedToPositionDelta(effectiveYVel)));
}

export function moveSpriteTestGravity2(state: CoreState, slot: number): void {
  const xVel = state.playerXVel(slot);
  const xPos = state.playerXPos(slot);
  state.setPlayerXPos(slot, add32(xPos, speedToPositionDelta(xVel)));

  const yVel = state.playerYVel(slot);
  const effectiveYVel = state.reverseGravityFlag !== 0 ? neg16(yVel) : yVel;
  const yPos = state.playerYPos(slot);
  state.setPlayerYPos(slot, add32(yPos, speedToPositionDelta(effectiveYVel)));
}
