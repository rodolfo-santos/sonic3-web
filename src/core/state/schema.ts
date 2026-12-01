// State layout offsets and StateField definitions matching docs/specs/RAM_MAP.md.
// All multi-byte integers are serialized little-endian per ADR-0019 rule 4.
import type { StateField } from './types.ts';

export const TOTAL_STATE_SIZE = 256;
export const PLAYER_SLOT_SIZE = 74; // $4A
export const OFFSET_PLAYER_SLOT_0 = 72;
export const OFFSET_PLAYER_SLOT_1 = 146; // 72 + 74

// Global offsets
export const OFFSET_LEVEL_FRAME_COUNTER = 0;
export const OFFSET_GAME_PAUSED = 2;
export const OFFSET_RNG_SEED = 4;
export const OFFSET_GAME_MODE = 8;
export const OFFSET_CURRENT_ZONE = 9;
export const OFFSET_CURRENT_ACT = 10;
export const OFFSET_APPARENT_ZONE = 11;
export const OFFSET_APPARENT_ACT = 12;
export const OFFSET_LEVEL_STARTED_FLAG = 13;
export const OFFSET_REVERSE_GRAVITY_FLAG = 14;
export const OFFSET_LIFE_COUNT = 15;
export const OFFSET_PLAYER_MODE = 16;
export const OFFSET_RING_COUNT = 18;
export const OFFSET_TIMER_MINUTE = 20;
export const OFFSET_TIMER_SECOND = 21;
export const OFFSET_TIMER_FRAME = 22;
export const OFFSET_BLUE_SPHERES_HEADER_FLAG = 23;
export const OFFSET_SK_ALONE_FLAG = 24;
export const OFFSET_GRAPHICS_FLAGS = 26;
export const OFFSET_INIT_MARKER = 28;

// Controller 1 offsets
export const OFFSET_CTRL_1_HELD_LOGICAL = 32;
export const OFFSET_CTRL_1_PRESSED_LOGICAL = 33;
export const OFFSET_CTRL_1_HELD = 34;
export const OFFSET_CTRL_1_PRESSED = 35;
export const OFFSET_CTRL_1_LOCKED = 36;

// Camera offsets
export const OFFSET_CAMERA_X_POS = 40;
export const OFFSET_CAMERA_Y_POS = 44;
export const OFFSET_CAMERA_MIN_X_POS = 48;
export const OFFSET_CAMERA_MAX_X_POS = 50;
export const OFFSET_CAMERA_MIN_Y_POS = 52;
export const OFFSET_CAMERA_MAX_Y_POS = 54;
export const OFFSET_DISTANCE_FROM_TOP = 56;

// Speed parameters
export const OFFSET_MAX_SPEED = 60;
export const OFFSET_ACCELERATION = 62;
export const OFFSET_DECELERATION = 64;
export const OFFSET_MAX_SPEED_P2 = 66;
export const OFFSET_ACCELERATION_P2 = 68;
export const OFFSET_DECELERATION_P2 = 70;

// Gameplay, score, water, respawn, and drown countdown offsets (bytes 220..239)
export const OFFSET_SCORE = 220;
export const OFFSET_NEXT_EXTRA_LIFE_SCORE = 224;
export const OFFSET_CHAIN_BONUS_COUNTER = 228;
export const OFFSET_WATER_LEVEL = 230;
export const OFFSET_SAVED_X_POS = 232;
export const OFFSET_SAVED_Y_POS = 234;
export const OFFSET_EXTRA_LIFE_FLAGS = 236;
export const OFFSET_TIME_OVER_FLAG = 237;
export const OFFSET_RESTART_LEVEL_FLAG = 238;
export const OFFSET_DROWN_COUNTDOWN_NUMBER = 239;
export const OFFSET_H_SCROLL_FRAME_OFFSET = 240;
export const OFFSET_INSTA_SHIELD_TIMER = 242;
export const OFFSET_WATER_AIR_SUB_TIMER = 243;
export const OFFSET_ROUTINE_TIMER = 244;
export const OFFSET_DROWN_SUB_PHASE = 246;
export const OFFSET_WATER_ENTERED_COUNTER = 247;
export const OFFSET_DEATH_SFX_KIND = 248;
// Engine-owned 5-ring mode counters (one byte per player), retained in snapshots.
export const OFFSET_SUPER_RING_TIMERS = 249;
// Project transformation state in reserved snapshot space: two u8 timers and two u16 holds.
export const OFFSET_SUPER_TRANSFORM_TIMERS = 38;
export const OFFSET_JUMP_HOLD_FRAMES = 252;
export const OFFSET_DISABLE_DEATH_PLANE = 37;
export const OFFSET_KNUCKLES_GRIP_FLAGS = 251;

// Relative offsets within each player slot (+$xx from slot base)
export const SLOT_OFFSET_ROUTINE = 0x05;
export const SLOT_OFFSET_ART_TILE = 0x0a;
export const SLOT_OFFSET_X_POS = 0x10;
export const SLOT_OFFSET_Y_POS = 0x14;
export const SLOT_OFFSET_X_VEL = 0x18;
export const SLOT_OFFSET_Y_VEL = 0x1a;
export const SLOT_OFFSET_GROUND_VEL = 0x1c;
export const SLOT_OFFSET_Y_RADIUS = 0x1e;
export const SLOT_OFFSET_X_RADIUS = 0x1f;
export const SLOT_OFFSET_ANIM = 0x20;
export const SLOT_OFFSET_PREV_ANIM = 0x21;
export const SLOT_OFFSET_MAPPING_FRAME = 0x22;
export const SLOT_OFFSET_ANIM_TIMER = 0x24;
export const SLOT_OFFSET_DOUBLE_JUMP_PROPERTY = 0x25;
export const SLOT_OFFSET_ANGLE = 0x26;
export const SLOT_OFFSET_FLIP_ANGLE = 0x27;
export const SLOT_OFFSET_STATUS = 0x2a;
export const SLOT_OFFSET_STATUS_SECONDARY = 0x2b;
export const SLOT_OFFSET_AIR_LEFT = 0x2c;
export const SLOT_OFFSET_FLIP_TYPE = 0x2d;
export const SLOT_OFFSET_OBJECT_CONTROL = 0x2e;
export const SLOT_OFFSET_DOUBLE_JUMP_FLAG = 0x2f;
export const SLOT_OFFSET_FLIPS_REMAINING = 0x30;
export const SLOT_OFFSET_FLIP_SPEED = 0x31;
export const SLOT_OFFSET_MOVE_LOCK = 0x32;
export const SLOT_OFFSET_INVULNERABILITY_TIMER = 0x34;
export const SLOT_OFFSET_INVINCIBILITY_TIMER = 0x35;
export const SLOT_OFFSET_SPEED_SHOES_TIMER = 0x36;
export const SLOT_OFFSET_CHARACTER_ID = 0x38;
export const SLOT_OFFSET_SCROLL_DELAY_COUNTER = 0x39;
export const SLOT_OFFSET_NEXT_TILT = 0x3a;
export const SLOT_OFFSET_TILT = 0x3b;
export const SLOT_OFFSET_STICK_TO_CONVEX = 0x3c;
export const SLOT_OFFSET_SPIN_DASH_FLAG = 0x3d;
export const SLOT_OFFSET_SPIN_DASH_COUNTER = 0x3e;
export const SLOT_OFFSET_JUMPING = 0x40;
export const SLOT_OFFSET_DEFAULT_Y_RADIUS = 0x44;
export const SLOT_OFFSET_DEFAULT_X_RADIUS = 0x45;
export const SLOT_OFFSET_TOP_SOLID_BIT = 0x46;
export const SLOT_OFFSET_LRB_SOLID_BIT = 0x47;
export const SLOT_OFFSET_SUPER_SONIC_KNUX_FLAG = 0x48;
export const SLOT_OFFSET_SUPER_TAILS_FLAG = 0x49;

export function playerSlotBase(slot: number): number {
  return slot === 0 ? OFFSET_PLAYER_SLOT_0 : OFFSET_PLAYER_SLOT_1;
}

export const STATE_FIELDS: readonly StateField[] = [
  // Frame, RNG, Game state
  { name: 'level_frame_counter', offset: OFFSET_LEVEL_FRAME_COUNTER, size: 2, signed: false },
  { name: 'game_paused', offset: OFFSET_GAME_PAUSED, size: 2, signed: false },
  { name: 'rng_seed', offset: OFFSET_RNG_SEED, size: 4, signed: false },
  { name: 'game_mode', offset: OFFSET_GAME_MODE, size: 1, signed: false },
  { name: 'current_zone', offset: OFFSET_CURRENT_ZONE, size: 1, signed: false },
  { name: 'current_act', offset: OFFSET_CURRENT_ACT, size: 1, signed: false },
  { name: 'apparent_zone', offset: OFFSET_APPARENT_ZONE, size: 1, signed: false },
  { name: 'apparent_act', offset: OFFSET_APPARENT_ACT, size: 1, signed: false },
  { name: 'player_mode', offset: OFFSET_PLAYER_MODE, size: 2, signed: false },
  { name: 'level_started_flag', offset: OFFSET_LEVEL_STARTED_FLAG, size: 1, signed: false },
  { name: 'reverse_gravity_flag', offset: OFFSET_REVERSE_GRAVITY_FLAG, size: 1, signed: false },
  { name: 'ring_count', offset: OFFSET_RING_COUNT, size: 2, signed: false },
  { name: 'life_count', offset: OFFSET_LIFE_COUNT, size: 1, signed: false },
  { name: 'timer_minute', offset: OFFSET_TIMER_MINUTE, size: 1, signed: false },
  { name: 'timer_second', offset: OFFSET_TIMER_SECOND, size: 1, signed: false },
  { name: 'timer_frame', offset: OFFSET_TIMER_FRAME, size: 1, signed: false },
  { name: 'sk_alone_flag', offset: OFFSET_SK_ALONE_FLAG, size: 2, signed: false },
  { name: 'blue_spheres_header_flag', offset: OFFSET_BLUE_SPHERES_HEADER_FLAG, size: 1, signed: false },
  { name: 'graphics_flags', offset: OFFSET_GRAPHICS_FLAGS, size: 1, signed: false },
  { name: 'init_marker', offset: OFFSET_INIT_MARKER, size: 4, signed: false },

  // Controller 1
  { name: 'ctrl_1_held_logical', offset: OFFSET_CTRL_1_HELD_LOGICAL, size: 1, signed: false },
  { name: 'ctrl_1_pressed_logical', offset: OFFSET_CTRL_1_PRESSED_LOGICAL, size: 1, signed: false },
  { name: 'ctrl_1_held', offset: OFFSET_CTRL_1_HELD, size: 1, signed: false },
  { name: 'ctrl_1_pressed', offset: OFFSET_CTRL_1_PRESSED, size: 1, signed: false },
  { name: 'ctrl_1_locked', offset: OFFSET_CTRL_1_LOCKED, size: 1, signed: false },

  // Camera
  { name: 'camera_x_pos', offset: OFFSET_CAMERA_X_POS, size: 4, signed: false },
  { name: 'camera_y_pos', offset: OFFSET_CAMERA_Y_POS, size: 4, signed: false },
  { name: 'camera_min_x_pos', offset: OFFSET_CAMERA_MIN_X_POS, size: 2, signed: false },
  { name: 'camera_max_x_pos', offset: OFFSET_CAMERA_MAX_X_POS, size: 2, signed: false },
  { name: 'camera_min_y_pos', offset: OFFSET_CAMERA_MIN_Y_POS, size: 2, signed: false },
  { name: 'camera_max_y_pos', offset: OFFSET_CAMERA_MAX_Y_POS, size: 2, signed: false },

  // Speed parameters
  { name: 'max_speed', offset: OFFSET_MAX_SPEED, size: 2, signed: true },
  { name: 'acceleration', offset: OFFSET_ACCELERATION, size: 2, signed: true },
  { name: 'deceleration', offset: OFFSET_DECELERATION, size: 2, signed: true },
  { name: 'max_speed_p2', offset: OFFSET_MAX_SPEED_P2, size: 2, signed: true },
  { name: 'acceleration_p2', offset: OFFSET_ACCELERATION_P2, size: 2, signed: true },
  { name: 'deceleration_p2', offset: OFFSET_DECELERATION_P2, size: 2, signed: true },

  // Player 1 (slot 0)
  { name: 'player_routine', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_ROUTINE, size: 1, signed: false },
  { name: 'player_x_pos', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_X_POS, size: 4, signed: true },
  { name: 'player_y_pos', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_Y_POS, size: 4, signed: true },
  { name: 'player_x_vel', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_X_VEL, size: 2, signed: true },
  { name: 'player_y_vel', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_Y_VEL, size: 2, signed: true },
  { name: 'player_ground_vel', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_GROUND_VEL, size: 2, signed: true },
  { name: 'player_y_radius', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_Y_RADIUS, size: 1, signed: false },
  { name: 'player_x_radius', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_X_RADIUS, size: 1, signed: false },
  { name: 'player_anim', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_ANIM, size: 1, signed: false },
  { name: 'player_mapping_frame', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_MAPPING_FRAME, size: 1, signed: false },
  { name: 'player_double_jump_property', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_DOUBLE_JUMP_PROPERTY, size: 1, signed: false },
  { name: 'player_angle', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_ANGLE, size: 1, signed: false },
  { name: 'player_flip_angle', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_FLIP_ANGLE, size: 1, signed: false },
  { name: 'player_status', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_STATUS, size: 1, signed: false },
  { name: 'player_status_secondary', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_STATUS_SECONDARY, size: 1, signed: false },
  { name: 'player_air_left', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_AIR_LEFT, size: 1, signed: false },
  { name: 'player_flip_type', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_FLIP_TYPE, size: 1, signed: false },
  { name: 'player_object_control', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_OBJECT_CONTROL, size: 1, signed: false },
  { name: 'player_double_jump_flag', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_DOUBLE_JUMP_FLAG, size: 1, signed: false },
  { name: 'player_flips_remaining', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_FLIPS_REMAINING, size: 1, signed: false },
  { name: 'player_flip_speed', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_FLIP_SPEED, size: 1, signed: false },
  { name: 'player_move_lock', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_MOVE_LOCK, size: 2, signed: false },
  { name: 'player_invulnerability_timer', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_INVULNERABILITY_TIMER, size: 1, signed: false },
  { name: 'player_invincibility_timer', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_INVINCIBILITY_TIMER, size: 1, signed: false },
  { name: 'player_speed_shoes_timer', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_SPEED_SHOES_TIMER, size: 1, signed: false },
  { name: 'player_character_id', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_CHARACTER_ID, size: 1, signed: false },
  { name: 'player_scroll_delay_counter', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_SCROLL_DELAY_COUNTER, size: 1, signed: false },
  { name: 'player_next_tilt', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_NEXT_TILT, size: 1, signed: false },
  { name: 'player_tilt', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_TILT, size: 1, signed: false },
  { name: 'player_stick_to_convex', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_STICK_TO_CONVEX, size: 1, signed: false },
  { name: 'player_spin_dash_flag', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_SPIN_DASH_FLAG, size: 1, signed: false },
  { name: 'player_spin_dash_counter', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_SPIN_DASH_COUNTER, size: 2, signed: false },
  { name: 'player_jumping', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_JUMPING, size: 1, signed: false },
  { name: 'player_default_y_radius', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_DEFAULT_Y_RADIUS, size: 1, signed: false },
  { name: 'player_default_x_radius', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_DEFAULT_X_RADIUS, size: 1, signed: false },
  { name: 'player_top_solid_bit', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_TOP_SOLID_BIT, size: 1, signed: false },
  { name: 'player_lrb_solid_bit', offset: OFFSET_PLAYER_SLOT_0 + SLOT_OFFSET_LRB_SOLID_BIT, size: 1, signed: false },

  // Gameplay, score, water, respawn, and drown countdown (bytes 220..239)
  { name: 'score', offset: OFFSET_SCORE, size: 4, signed: false },
  { name: 'next_extra_life_score', offset: OFFSET_NEXT_EXTRA_LIFE_SCORE, size: 4, signed: false },
  { name: 'chain_bonus_counter', offset: OFFSET_CHAIN_BONUS_COUNTER, size: 2, signed: false },
  { name: 'water_level', offset: OFFSET_WATER_LEVEL, size: 2, signed: true },
  { name: 'saved_x_pos', offset: OFFSET_SAVED_X_POS, size: 2, signed: false },
  { name: 'saved_y_pos', offset: OFFSET_SAVED_Y_POS, size: 2, signed: false },
  { name: 'extra_life_flags', offset: OFFSET_EXTRA_LIFE_FLAGS, size: 1, signed: false },
  { name: 'time_over_flag', offset: OFFSET_TIME_OVER_FLAG, size: 1, signed: false },
  { name: 'restart_level_flag', offset: OFFSET_RESTART_LEVEL_FLAG, size: 1, signed: false },
  { name: 'drown_countdown_number', offset: OFFSET_DROWN_COUNTDOWN_NUMBER, size: 1, signed: true },
  { name: 'h_scroll_frame_offset', offset: OFFSET_H_SCROLL_FRAME_OFFSET, size: 2, signed: false },
  { name: 'insta_shield_timer', offset: OFFSET_INSTA_SHIELD_TIMER, size: 1, signed: false },
  { name: 'water_air_sub_timer', offset: OFFSET_WATER_AIR_SUB_TIMER, size: 1, signed: false },
  { name: 'routine_timer', offset: OFFSET_ROUTINE_TIMER, size: 2, signed: false },
  { name: 'drown_sub_phase', offset: OFFSET_DROWN_SUB_PHASE, size: 1, signed: false },
  { name: 'water_entered_counter', offset: OFFSET_WATER_ENTERED_COUNTER, size: 1, signed: false },
  { name: 'death_sfx_kind', offset: OFFSET_DEATH_SFX_KIND, size: 1, signed: false },
];
