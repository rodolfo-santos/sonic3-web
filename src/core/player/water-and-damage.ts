// Player damage, death, underwater physics transitions, air countdown, and per-frame timers.
// Matches docs/specs/objects/aiz1-badniks-damage.md, water-drowning.md, and shields-powerups.md.
import {
  add16,
  neg16,
  positionToPixel,
  shiftLeft16,
  shiftRightArithmetic16,
  sub16,
} from '../fixed/index.ts';
import { spillRings, type RingManagerState } from '../objects/rings.ts';
import type { CoreState } from '../state/core-state.ts';
import {
  CHARACTER_KNUCKLES,
  CHARACTER_TAILS,
  STATUS2_BUBBLE_SHIELD,
  STATUS2_FIRE_SHIELD,
  STATUS2_INVINCIBLE,
  STATUS2_LIGHTNING_SHIELD,
  STATUS2_SHIELD,
  STATUS2_SPEED_SHOES,
  STATUS_IN_AIR,
  STATUS_ON_OBJECT,
  STATUS_PUSHING,
  STATUS_ROLLING,
  STATUS_ROLL_JUMP,
  STATUS_UNDERWATER,
} from '../state/types.ts';
import { applyMovementProfile, endSuperForm, isSuperFormActive, stepSuperRingDrain } from './super-sonic.ts';

// Kills the character immediately (Kill_Character, docs/specs/objects/aiz1-badniks-damage.md:335-349).
export function killCharacter(
  state: CoreState,
  slot = 0,
  isSpikes = false,
): void {
  endSuperForm(state, slot);
  state.setPlayerStatusSecondary(slot, 0);
  state.setPlayerRoutine(slot, 6);
  state.drownSubPhase = 0;
  state.chainBonusCounter = 0;
  state.setPlayerDoubleJumpFlag(slot, 0);
  state.instaShieldTimer = 0;
  state.setPlayerJumping(slot, 0);
  state.setPlayerSpinDashFlag(slot, 0);

  const status = state.playerStatus(slot);
  state.setPlayerStatus(
    slot,
    (status & ~(STATUS_ROLLING | STATUS_ROLL_JUMP | STATUS_ON_OBJECT | STATUS_PUSHING)) |
      STATUS_IN_AIR,
  );
  state.setPlayerYVel(slot, -0x0700);
  state.setPlayerXVel(slot, 0);
  state.setPlayerGroundVel(slot, 0);
  state.setPlayerAnim(slot, 0x18);
  state.setPlayerArtTile(slot, state.playerArtTile(slot) | 0x8000);
  state.deathSfxKind = isSpikes ? 2 : 1;
}

// Applies damage to player: absorbs shield, spills rings, or kills character (HurtCharacter,
// docs/specs/objects/aiz1-badniks-damage.md:290-308).
export function hurtCharacter(
  state: CoreState,
  slot: number,
  hazardX: number,
  ringManager?: RingManagerState,
  isSpikes = false,
): boolean {
  if (isSuperFormActive(state, slot) || state.playerRoutine(slot) >= 4) {
    return false;
  }

  const status2 = state.playerStatusSecondary(slot);
  if ((status2 & STATUS2_SHIELD) !== 0) {
    state.setPlayerStatusSecondary(slot, status2 & 0x8e);
    state.deathSfxKind = isSpikes ? 2 : 4;
  } else if (state.ringCount > 0) {
    if (ringManager !== undefined) {
      spillRings(ringManager, state, slot);
    } else {
      state.ringCount = 0;
      state.extraLifeFlags = 0;
    }
    state.deathSfxKind = 1;
  } else {
    killCharacter(state, slot, isSpikes);
    return true;
  }

  endSuperForm(state, slot);
  state.setPlayerRoutine(slot, 4);
  state.chainBonusCounter = 0;
  state.setPlayerDoubleJumpFlag(slot, 0);
  state.instaShieldTimer = 0;
  state.setPlayerJumping(slot, 0);
  state.setPlayerSpinDashFlag(slot, 0);

  const status = state.playerStatus(slot);
  const underwater = (status & STATUS_UNDERWATER) !== 0;
  state.setPlayerStatus(
    slot,
    (status & ~(STATUS_ROLLING | STATUS_ROLL_JUMP | STATUS_ON_OBJECT | STATUS_PUSHING)) |
      STATUS_IN_AIR,
  );
  if (state.playerDefaultYRadius(slot) > 0) {
    state.setPlayerYRadius(slot, state.playerDefaultYRadius(slot));
    state.setPlayerXRadius(slot, state.playerDefaultXRadius(slot));
  }

  let xVel = underwater ? -0x0100 : -0x0200;
  const yVel = underwater ? -0x0200 : -0x0400;
  if (positionToPixel(state.playerXPos(slot)) >= hazardX) {
    xVel = neg16(xVel);
  }

  state.setPlayerXVel(slot, xVel);
  state.setPlayerYVel(slot, yVel);
  state.setPlayerGroundVel(slot, 0);
  state.setPlayerAnim(slot, 0x1a);
  state.setPlayerInvulnerabilityTimer(slot, 120);
  return true;
}

// Handles water surface entry/exit transitions and underwater speed parameters
// (Sonic_Water, docs/specs/player/water-drowning.md:111-156).
export function sonicWater(state: CoreState, slot = 0): void {
  if (state.waterLevel <= 0) {
    return;
  }

  const py = positionToPixel(state.playerYPos(slot));
  const status = state.playerStatus(slot);

  if (state.waterActive && py > state.waterLevel) {
    if ((status & STATUS_UNDERWATER) !== 0) {
      return;
    }
    state.setPlayerStatus(slot, status | STATUS_UNDERWATER);
    state.waterEnteredCounter = add16(state.waterEnteredCounter, 1) & 0xff;
    state.setPlayerAirLeft(slot, 30);
    state.waterAirSubTimer = 59;
    state.drownCountdownNumber = -1;

    const status2 = state.playerStatusSecondary(slot);
    if ((status2 & (STATUS2_FIRE_SHIELD | STATUS2_LIGHTNING_SHIELD)) !== 0) {
      state.setPlayerStatusSecondary(slot, status2 & 0x8e);
    }

    applyMovementProfile(state, slot);

    if (state.playerObjectControl(slot) === 0) {
      state.setPlayerXVel(slot, shiftRightArithmetic16(state.playerXVel(slot), 1));
      state.setPlayerYVel(slot, shiftRightArithmetic16(state.playerYVel(slot), 2));
    }
    return;
  }

  if ((status & STATUS_UNDERWATER) === 0) {
    return;
  }

  state.setPlayerStatus(slot, status & ~STATUS_UNDERWATER);
  state.waterEnteredCounter = add16(state.waterEnteredCounter, 1) & 0xff;
  state.setPlayerAirLeft(slot, 30);
  state.waterAirSubTimer = 59;
  state.drownCountdownNumber = -1;

  applyMovementProfile(state, slot);

  if (state.playerRoutine(slot) !== 4 && state.playerObjectControl(slot) === 0) {
    const curYVel = state.playerYVel(slot);
    if ((curYVel < 0 || state.playerCharacterId(slot) === CHARACTER_KNUCKLES) && curYVel >= -0x0400) {
      // Tails keeps the original -$1000 exit ceiling (docs/specs/player/tails.md section 3.3);
      // Sonic and Ghost keep the existing controlled -$0400 cap.
      const exitCeiling = (state.playerCharacterId(slot) === CHARACTER_TAILS ||
        state.playerCharacterId(slot) === CHARACTER_KNUCKLES) ? -0x1000 : -0x0400;
      let doubled = shiftLeft16(curYVel, 1);
      if (doubled < exitCeiling) {
        doubled = exitCeiling;
      }
      state.setPlayerYVel(slot, doubled);
    }
  }
}

// Triggers drowning death state (Sonic_Drowned, docs/specs/player/water-drowning.md:183-199).
export function sonicDrowned(state: CoreState, slot = 0): void {
  endSuperForm(state, slot);
  state.setPlayerRoutine(slot, 8);
  state.drownSubPhase = 1;
  state.routineTimer = 120;
  state.setPlayerObjectControl(slot, 0x81);
  state.setPlayerAirLeft(slot, 30);
  state.waterAirSubTimer = 59;
  state.drownCountdownNumber = -1;
  state.setPlayerStatusSecondary(slot, 0);
  state.chainBonusCounter = 0;
  state.setPlayerDoubleJumpFlag(slot, 0);
  state.instaShieldTimer = 0;
  state.setPlayerJumping(slot, 0);
  state.setPlayerSpinDashFlag(slot, 0);
  state.setPlayerAnim(slot, 0x17);
  state.setPlayerStatus(
    slot,
    (state.playerStatus(slot) &
      ~(STATUS_ROLLING | STATUS_ROLL_JUMP | STATUS_ON_OBJECT | STATUS_PUSHING)) |
      STATUS_IN_AIR,
  );
  state.setPlayerArtTile(slot, state.playerArtTile(slot) | 0x8000);
  state.setPlayerXVel(slot, 0);
  state.setPlayerYVel(slot, 0);
  state.setPlayerGroundVel(slot, 0);
  state.deathSfxKind = 3;
}

// Steps underwater oxygen countdown every 60 frames and updates drownCountdownNumber 5..0
// (AirCountdown_Countdown, docs/specs/player/water-drowning.md:168-182).
export function stepAirCountdown(state: CoreState, slot = 0): void {
  if (state.playerRoutine(slot) >= 6) {
    return;
  }
  if ((state.playerStatus(slot) & STATUS_UNDERWATER) === 0) {
    return;
  }
  if ((state.playerStatusSecondary(slot) & STATUS2_BUBBLE_SHIELD) !== 0) {
    return;
  }

  const subTimer = state.waterAirSubTimer;
  if (subTimer > 0) {
    state.waterAirSubTimer = sub16(subTimer, 1);
    return;
  }

  state.waterAirSubTimer = 59;
  const air = state.playerAirLeft(slot);
  if (air === 0) {
    sonicDrowned(state, slot);
    return;
  }

  const nextAir = sub16(air, 1);
  state.setPlayerAirLeft(slot, nextAir);
  if (nextAir <= 11 && (nextAir & 1) === 1) {
    state.drownCountdownNumber = shiftRightArithmetic16(nextAir, 1);
  }
}

// Decrements invulnerability, Insta-Shield, Invincibility, and Speed Shoes timers
// (Sonic_Display, docs/specs/player/shields-powerups.md:222-238).
export function stepPlayerTimers(state: CoreState, slot = 0): void {
  stepSuperRingDrain(state, slot);
  const invuln = state.playerInvulnerabilityTimer(slot);
  if (invuln > 0) {
    state.setPlayerInvulnerabilityTimer(slot, sub16(invuln, 1));
  }

  const insta = state.instaShieldTimer;
  if (insta > 0) {
    const nextInsta = sub16(insta, 1);
    state.instaShieldTimer = nextInsta;
    if (nextInsta === 0 && state.playerDoubleJumpFlag(slot) === 1) {
      state.setPlayerDoubleJumpFlag(slot, 2);
    }
  }

  if ((state.levelFrameCounter & 7) !== 0) {
    return;
  }

  const status2 = state.playerStatusSecondary(slot);
  if ((status2 & STATUS2_INVINCIBLE) !== 0) {
    const invTimer = state.playerInvincibilityTimer(slot);
    if (invTimer > 0) {
      const nextInv = sub16(invTimer, 1);
      state.setPlayerInvincibilityTimer(slot, nextInv);
      if (nextInv === 0) {
        state.setPlayerStatusSecondary(slot, state.playerStatusSecondary(slot) & ~STATUS2_INVINCIBLE);
      }
    }
  }

  if ((state.playerStatusSecondary(slot) & STATUS2_SPEED_SHOES) !== 0) {
    const shoeTimer = state.playerSpeedShoesTimer(slot);
    if (shoeTimer > 0) {
      const nextShoe = sub16(shoeTimer, 1);
      state.setPlayerSpeedShoesTimer(slot, nextShoe);
      if (nextShoe === 0) {
        state.setPlayerStatusSecondary(
          slot,
          state.playerStatusSecondary(slot) & ~STATUS2_SPEED_SHOES,
        );
        applyMovementProfile(state, slot, 'expiry');
      }
    }
  }
}

export function stepLevelClock(state: CoreState, slot: number): void {
  if (state.miniboss.hudTimerStopped !== 0 || state.aiz2Boss.hudTimerStopped !== 0 || state.playerRoutine(slot) >= 6 || state.gamePaused !== 0 || state.timeOverFlag !== 0) {
    return;
  }
  const nextFrame = add16(state.timerFrame, 1);
  if (nextFrame < 60) {
    state.timerFrame = nextFrame;
    return;
  }
  state.timerFrame = 0;
  const nextSecond = add16(state.timerSecond, 1);
  if (nextSecond < 60) {
    state.timerSecond = nextSecond;
    return;
  }
  state.timerSecond = 0;
  const nextMinute = add16(state.timerMinute, 1);
  if (nextMinute >= 10) {
    state.timerMinute = 9;
    state.timerSecond = 59;
    state.timerFrame = 59;
    state.timeOverFlag = 1;
    killCharacter(state, slot, false);
    return;
  }
  state.timerMinute = nextMinute;
}
