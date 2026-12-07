// State and simulation types conforming to ADR-0016, ADR-0019, and docs/specs/RAM_MAP.md.

export interface StateField {
  readonly name: string;
  readonly offset: number;
  readonly size: 1 | 2 | 4;
  readonly signed: boolean;
}

export interface Simulation {
  readonly fields: readonly StateField[];
  reset(): void;
  step(buttons: number): void;
  snapshot(): Uint8Array;
}

// Character IDs (RAM_MAP.md:195, sonic3k.constants.asm:66@73de97c)
export const CHARACTER_SONIC = 0;
export const CHARACTER_TAILS = 1;
export const CHARACTER_KNUCKLES = 2;
// Native project character (ADR-0025), stored in the same per-player byte.
export const CHARACTER_GHOST = 3;

export function usesSonicMoves(characterId: number): boolean {
  return characterId === CHARACTER_SONIC || characterId === CHARACTER_GHOST;
}

// Tails reads max_speed_p2 / acceleration_p2 / deceleration_p2 even when it occupies slot 0
// (docs/specs/player/tails.md: Entradas e Estado de RAM, sonic3k.asm:26153-26155@73de97c).
export function usesPlayer2SpeedParams(slot: number, characterId: number): boolean {
  return slot !== 0 || characterId === CHARACTER_TAILS;
}

// player_status bits (RAM_MAP.md:209-221, sonic3k.constants.asm:174-180@73de97c)
export const STATUS_FACING_LEFT = 1 << 0; // bit 0: facing left
export const STATUS_IN_AIR = 1 << 1; // bit 1: in air
export const STATUS_ROLLING = 1 << 2; // bit 2: rolling
export const STATUS_ON_OBJECT = 1 << 3; // bit 3: on object
export const STATUS_ROLL_JUMP = 1 << 4; // bit 4: jumped from roll
export const STATUS_PUSHING = 1 << 5; // bit 5: pushing wall
export const STATUS_UNDERWATER = 1 << 6; // bit 6: underwater

// player_status_secondary bits (RAM_MAP.md:223-234, sonic3k.constants.asm:184-190@73de97c)
export const STATUS2_SHIELD = 1 << 0; // bit 0: shield
export const STATUS2_INVINCIBLE = 1 << 1; // bit 1: invincible
export const STATUS2_SPEED_SHOES = 1 << 2; // bit 2: speed shoes
export const STATUS2_FIRE_SHIELD = 1 << 4; // bit 4: fire shield
export const STATUS2_LIGHTNING_SHIELD = 1 << 5; // bit 5: lightning shield
export const STATUS2_BUBBLE_SHIELD = 1 << 6; // bit 6: bubble shield
export const STATUS2_SLIDE_OR_CONTROL_LOCK = 1 << 7; // bit 7: forced slide / external lock

// player_spin_dash_flag bits (RAM_MAP.md:245-252, sonic3k.constants.asm:71@73de97c, docs/specs/player/spindash.md:46)
export const SPINDASH_CHARGING = 1 << 0; // bit 0: spin dash charging
export const SPINDASH_FORCED_ROLL = 1 << 7; // bit 7: forced roll tunnel

// Controller RAM bits (RAM_MAP.md:88-140, sonic3k.constants.asm:153-160@73de97c)
export const CTRL_UP = 1 << 0;
export const CTRL_DOWN = 1 << 1;
export const CTRL_LEFT = 1 << 2;
export const CTRL_RIGHT = 1 << 3;
export const CTRL_BUTTON_B = 1 << 4;
export const CTRL_BUTTON_C = 1 << 5;
export const CTRL_BUTTON_A = 1 << 6;
export const CTRL_START = 1 << 7;
export const CTRL_ACTION_BUTTONS = CTRL_BUTTON_A | CTRL_BUTTON_B | CTRL_BUTTON_C;

// 12-bit pad input mask bits from tools/harness/replay.ts:18
export const PAD_UP = 1 << 0;
export const PAD_DOWN = 1 << 1;
export const PAD_LEFT = 1 << 2;
export const PAD_RIGHT = 1 << 3;
export const PAD_BUTTON_A = 1 << 4;
export const PAD_BUTTON_B = 1 << 5;
export const PAD_BUTTON_C = 1 << 6;
export const PAD_START = 1 << 7;
export const PAD_BUTTON_X = 1 << 8;
export const PAD_BUTTON_Y = 1 << 9;
export const PAD_BUTTON_Z = 1 << 10;
export const PAD_BUTTON_MODE = 1 << 11;

// AIZ1 miniboss "Fire Breath" (docs/specs/objects/aiz1-miniboss.md, sonic3k.asm@73de97c)
export const AIZ1_MINIBOSS_MODE_IDLE = 0;
export const AIZ1_MINIBOSS_MODE_CUTSCENE = 1;
export const AIZ1_MINIBOSS_MODE_COMBAT = 2;
export const AIZ1_MINIBOSS_MODE_DONE = 3;

// Sound and music requests (spec "Audio" table, sonic3k.constants.asm@73de97c)
export const CUE_FADE_OUT = 0xe1;
export const CUE_MUS_MINIBOSS = 0x2e;
export const CUE_MUS_GOT_THROUGH_ACT = 0x29;
export const CUE_SFX_PROJECTILE = 0x4d;
export const CUE_SFX_MISSILE_EXPLODE = 0x4e;
export const CUE_SFX_FLAMETHROWER = 0x4f;
export const CUE_SFX_MISSILE_THROW = 0x51;
export const CUE_SFX_BOSS_HIT = 0x6e;
export const CUE_SFX_EXPLODE = 0xb4;
export const CUE_SFX_SIGNPOST = 0xb8;

// AIZ2 end boss, bomber ship and Knuckles cutscene (docs/specs/objects/aiz2-boss.md).
// The bomb launch ($51), explosion ($4E), projectile ($4D), boss hit ($6E) and fade ($E1)
// reuse the constants above.
export const CUE_MUS_FINAL_BOSS = 0x19;
export const CUE_MUS_KNUCKLES = 0x1f;
export const CUE_SFX_SPLASH = 0x4b;
export const CUE_SFX_BOMBER_SHIP = 0xbd;
export const CUE_SFX_SIREN = 0xbe;
