// Core typed-array state backing all lockstep fields of docs/specs/RAM_MAP.md.
// Zero object allocations in the per-frame loop (ADR-0016).
// Serialized little-endian (ADR-0019 rule 4).
import { AIZ2_STATE_SIZE, Aiz2State } from './aiz2-state.ts';
import {
  AIZ2_BOSS_SNAPSHOT_SIZE,
  AIZ2_BOSS_STATE_VERSION,
  createAiz2BossState,
  hashAiz2BossState,
  isAiz2BossActive,
  resetAiz2BossState,
  restoreAiz2BossState,
} from './aiz2-boss-state.ts';
import { createAiz2BossTables } from './aiz2-boss-tables.ts';
import { HCZ1_STATE_SIZE, HCZ1_STATE_VERSION, HCZ1_TUNNEL_REGION_MAX, Hcz1State } from './hcz1-state.ts';
import { AIZ1_MINIBOSS_MODE_IDLE } from './types.ts';
import {
  MINIBOSS_SNAPSHOT_SIZE,
  createAiz1MinibossState,
  hashAiz1MinibossState,
  resetAiz1MinibossState,
  restoreAiz1MinibossState,
} from './aiz1-miniboss-state.ts';
import {
  OFFSET_ACCELERATION,
  OFFSET_ACCELERATION_P2,
  OFFSET_APPARENT_ACT,
  OFFSET_APPARENT_ZONE,
  OFFSET_BLUE_SPHERES_HEADER_FLAG,
  OFFSET_CAMERA_MAX_X_POS,
  OFFSET_CAMERA_MAX_Y_POS,
  OFFSET_CAMERA_MIN_X_POS,
  OFFSET_CAMERA_MIN_Y_POS,
  OFFSET_CAMERA_X_POS,
  OFFSET_CAMERA_Y_POS,
  OFFSET_CHAIN_BONUS_COUNTER,
  OFFSET_CTRL_1_HELD,
  OFFSET_CTRL_1_HELD_LOGICAL,
  OFFSET_CTRL_1_LOCKED,
  OFFSET_CTRL_1_PRESSED,
  OFFSET_CTRL_1_PRESSED_LOGICAL,
  OFFSET_CURRENT_ACT,
  OFFSET_CURRENT_ZONE,
  OFFSET_DEATH_SFX_KIND,
  OFFSET_DECELERATION,
  OFFSET_DECELERATION_P2,
  OFFSET_DISTANCE_FROM_TOP,
  OFFSET_DROWN_COUNTDOWN_NUMBER,
  OFFSET_DROWN_SUB_PHASE,
  OFFSET_EXTRA_LIFE_FLAGS,
  OFFSET_GAME_MODE,
  OFFSET_GAME_PAUSED,
  OFFSET_GRAPHICS_FLAGS,
  OFFSET_H_SCROLL_FRAME_OFFSET,
  OFFSET_INIT_MARKER,
  OFFSET_INSTA_SHIELD_TIMER,
  OFFSET_LEVEL_FRAME_COUNTER,
  OFFSET_LEVEL_STARTED_FLAG,
  OFFSET_LIFE_COUNT,
  OFFSET_MAX_SPEED,
  OFFSET_MAX_SPEED_P2,
  OFFSET_NEXT_EXTRA_LIFE_SCORE,
  OFFSET_PLAYER_MODE,
  OFFSET_RESTART_LEVEL_FLAG,
  OFFSET_REVERSE_GRAVITY_FLAG,
  OFFSET_RING_COUNT,
  OFFSET_RNG_SEED,
  OFFSET_ROUTINE_TIMER,
  OFFSET_SAVED_X_POS,
  OFFSET_SAVED_Y_POS,
  OFFSET_SCORE,
  OFFSET_SK_ALONE_FLAG,
  OFFSET_TIME_OVER_FLAG,
  OFFSET_TIMER_FRAME,
  OFFSET_TIMER_MINUTE,
  OFFSET_TIMER_SECOND,
  OFFSET_WATER_AIR_SUB_TIMER,
  OFFSET_WATER_ENTERED_COUNTER,
  OFFSET_WATER_LEVEL,
  SLOT_OFFSET_AIR_LEFT,
  SLOT_OFFSET_ANGLE,
  SLOT_OFFSET_ANIM,
  SLOT_OFFSET_ART_TILE,
  SLOT_OFFSET_CHARACTER_ID,
  SLOT_OFFSET_DEFAULT_X_RADIUS,
  SLOT_OFFSET_DEFAULT_Y_RADIUS,
  SLOT_OFFSET_DOUBLE_JUMP_FLAG,
  SLOT_OFFSET_DOUBLE_JUMP_PROPERTY,
  SLOT_OFFSET_FLIP_ANGLE,
  SLOT_OFFSET_FLIP_SPEED,
  SLOT_OFFSET_FLIP_TYPE,
  SLOT_OFFSET_FLIPS_REMAINING,
  SLOT_OFFSET_GROUND_VEL,
  SLOT_OFFSET_INVINCIBILITY_TIMER,
  SLOT_OFFSET_INVULNERABILITY_TIMER,
  SLOT_OFFSET_JUMPING,
  SLOT_OFFSET_LRB_SOLID_BIT,
  SLOT_OFFSET_MAPPING_FRAME,
  SLOT_OFFSET_ANIM_TIMER,
  OFFSET_DISABLE_DEATH_PLANE,
  OFFSET_KNUCKLES_GRIP_FLAGS,
  SLOT_OFFSET_MOVE_LOCK,
  SLOT_OFFSET_NEXT_TILT,
  SLOT_OFFSET_OBJECT_CONTROL,
  SLOT_OFFSET_PREV_ANIM,
  SLOT_OFFSET_ROUTINE,
  SLOT_OFFSET_SCROLL_DELAY_COUNTER,
  SLOT_OFFSET_SPEED_SHOES_TIMER,
  SLOT_OFFSET_SPIN_DASH_COUNTER,
  SLOT_OFFSET_SPIN_DASH_FLAG,
  SLOT_OFFSET_STATUS,
  SLOT_OFFSET_STATUS_SECONDARY,
  SLOT_OFFSET_STICK_TO_CONVEX,
  SLOT_OFFSET_SUPER_SONIC_KNUX_FLAG,
  OFFSET_SUPER_RING_TIMERS,
  OFFSET_SUPER_TRANSFORM_TIMERS,
  OFFSET_JUMP_HOLD_FRAMES,
  SLOT_OFFSET_SUPER_TAILS_FLAG,
  SLOT_OFFSET_TILT,
  SLOT_OFFSET_TOP_SOLID_BIT,
  SLOT_OFFSET_X_POS,
  SLOT_OFFSET_X_RADIUS,
  SLOT_OFFSET_X_VEL,
  SLOT_OFFSET_Y_POS,
  SLOT_OFFSET_Y_RADIUS,
  SLOT_OFFSET_Y_VEL,
  TOTAL_STATE_SIZE,
  playerSlotBase,
} from './schema.ts';

export class CoreState {
  private readonly stageBytes = new Uint8Array(TOTAL_STATE_SIZE + AIZ2_STATE_SIZE + HCZ1_STATE_SIZE);
  private readonly aiz2Snapshot = this.stageBytes.subarray(0, TOTAL_STATE_SIZE + AIZ2_STATE_SIZE);
  readonly bytes = new Uint8Array(TOTAL_STATE_SIZE);
  readonly view = new DataView(this.bytes.buffer);
  readonly aiz2 = new Aiz2State(this.stageBytes.buffer, TOTAL_STATE_SIZE);
  readonly hcz1 = new Hcz1State(this.stageBytes.buffer, TOTAL_STATE_SIZE + AIZ2_STATE_SIZE);
  private readonly eventBytes = this.stageBytes.subarray(TOTAL_STATE_SIZE);

  get waterActive(): boolean {
    return this.aiz2.waterTarget === 0 ? this.waterLevel > 0 : this.aiz2.waterStep !== 0;
  }

  readonly miniboss = createAiz1MinibossState();
  private readonly encounterBytes = new Uint8Array(
    TOTAL_STATE_SIZE + 4 + MINIBOSS_SNAPSHOT_SIZE + AIZ2_STATE_SIZE + HCZ1_STATE_SIZE);
  private readonly replayBytes = this.encounterBytes.subarray(0, TOTAL_STATE_SIZE + 4 + MINIBOSS_SNAPSHOT_SIZE);
  private readonly encounterAiz2Bytes = this.encounterBytes.subarray(0, this.replayBytes.length + AIZ2_STATE_SIZE);
  private readonly replayHeader = new DataView(this.replayBytes.buffer, TOTAL_STATE_SIZE, 4);
  private readonly replayBoss = new DataView(this.replayBytes.buffer, TOTAL_STATE_SIZE + 4);

  // Trecho final da AIZ2 (docs/specs/objects/aiz2-boss.md). Ocioso, o snapshot mantém um dos seis
  // layouts legados; ativo, o bloco versionado do chefe vem logo depois do layout legado do quadro.
  readonly aiz2Boss = createAiz2BossState();
  /** Tabelas lidas da ROM do usuário pela casca; o reset do núcleo não as apaga. */
  readonly aiz2BossTables = createAiz2BossTables();
  private readonly legacyLengths = Int32Array.of(
    TOTAL_STATE_SIZE,
    this.aiz2Snapshot.length,
    this.stageBytes.length,
    this.replayBytes.length,
    this.encounterAiz2Bytes.length,
    this.encounterBytes.length,
  );
  private readonly bossBytes = new Uint8Array(this.encounterBytes.length + AIZ2_BOSS_SNAPSHOT_SIZE);
  private readonly bossView = new DataView(this.bossBytes.buffer);
  private readonly bossSnapshots: readonly Uint8Array[] = Array.from(
    this.legacyLengths,
    (length) => this.bossBytes.subarray(0, length + AIZ2_BOSS_SNAPSHOT_SIZE),
  );

  reset(): void {
    resetAiz1MinibossState(this.miniboss);
    resetAiz2BossState(this.aiz2Boss);
    this.bytes.fill(0);
    this.eventBytes.fill(0);
  }

  snapshot(): Uint8Array {
    const legacy = this.legacySnapshot();
    if (!isAiz2BossActive(this.aiz2Boss)) return legacy;
    const index = this.legacyIndex(legacy.length);
    this.bossBytes.set(legacy);
    hashAiz2BossState(this.aiz2Boss, this.bossView, legacy.length);
    return this.bossSnapshots[index] ?? this.bossBytes;
  }

  /** Restaura também snapshots legados, capturados antes do encontro ou sem o chefe da AIZ2. */
  restore(snapshot: Uint8Array): void {
    const legacyLength = snapshot.length - AIZ2_BOSS_SNAPSHOT_SIZE;
    if (legacyLength > 0 && this.legacyIndex(legacyLength) >= 0) {
      if (snapshot[legacyLength] !== AIZ2_BOSS_STATE_VERSION) {
        throw new RangeError('Unsupported aiz2 boss block version');
      }
      this.restoreLegacy(snapshot.subarray(0, legacyLength));
      this.bossBytes.set(snapshot);
      restoreAiz2BossState(this.aiz2Boss, this.bossView, legacyLength);
      return;
    }
    this.restoreLegacy(snapshot);
    resetAiz2BossState(this.aiz2Boss);
  }

  private legacyIndex(length: number): number {
    for (let i = 0; i < this.legacyLengths.length; i++) {
      if (this.legacyLengths[i] === length) return i;
    }
    return -1;
  }

  private legacySnapshot(): Uint8Array {
    const inAiz2 = this.aiz2.waterTarget !== 0;
    const inHcz1 = this.hcz1.version !== 0;
    if (this.miniboss.mode === AIZ1_MINIBOSS_MODE_IDLE) {
      if (!inAiz2 && !inHcz1) return this.bytes;
      this.stageBytes.set(this.bytes);
      return inHcz1 ? this.stageBytes : this.aiz2Snapshot;
    }
    this.replayBytes.set(this.bytes);
    this.replayHeader.setInt32(0, hashAiz1MinibossState(this.miniboss, this.replayBoss), true);
    if (!inAiz2 && !inHcz1) return this.replayBytes;
    this.encounterBytes.set(this.eventBytes, this.replayBytes.length);
    return inHcz1 ? this.encounterBytes : this.encounterAiz2Bytes;
  }

  private restoreLegacy(snapshot: Uint8Array): void {
    const length = snapshot.length;
    const stage = length === TOTAL_STATE_SIZE || length === this.aiz2Snapshot.length ||
      length === this.stageBytes.length;
    const encounter = length === this.replayBytes.length || length === this.encounterAiz2Bytes.length ||
      length === this.encounterBytes.length;
    if (!stage && !encounter) throw new RangeError('Invalid core snapshot size');
    if (length === this.stageBytes.length || length === this.encounterBytes.length) {
      const block = length - HCZ1_STATE_SIZE;
      if (snapshot[block] !== HCZ1_STATE_VERSION) throw new RangeError('Unsupported hcz1 block version');
      if ((snapshot[block + 13] ?? 0xff) > HCZ1_TUNNEL_REGION_MAX) throw new RangeError('Invalid hcz1 tunnel region count');
    }
    if (stage) {
      this.bytes.set(snapshot.subarray(0, TOTAL_STATE_SIZE));
      this.eventBytes.fill(0);
      if (length > TOTAL_STATE_SIZE) this.eventBytes.set(snapshot.subarray(TOTAL_STATE_SIZE));
      resetAiz1MinibossState(this.miniboss);
      return;
    }
    this.encounterBytes.set(snapshot);
    restoreAiz1MinibossState(this.miniboss, this.replayBoss);
    this.bytes.set(snapshot.subarray(0, TOTAL_STATE_SIZE));
    this.eventBytes.fill(0);
    if (length > this.replayBytes.length) this.eventBytes.set(snapshot.subarray(this.replayBytes.length));
  }

  // Frame, RNG, Game state
  get levelFrameCounter(): number {
    return this.view.getUint16(OFFSET_LEVEL_FRAME_COUNTER, true);
  }
  set levelFrameCounter(value: number) {
    this.view.setUint16(OFFSET_LEVEL_FRAME_COUNTER, value, true);
  }

  get gamePaused(): number {
    return this.view.getUint16(OFFSET_GAME_PAUSED, true);
  }
  set gamePaused(value: number) {
    this.view.setUint16(OFFSET_GAME_PAUSED, value, true);
  }

  get rngSeed(): number {
    return this.view.getUint32(OFFSET_RNG_SEED, true);
  }
  set rngSeed(value: number) {
    this.view.setUint32(OFFSET_RNG_SEED, value, true);
  }

  get gameMode(): number {
    return this.view.getUint8(OFFSET_GAME_MODE);
  }
  set gameMode(value: number) {
    this.view.setUint8(OFFSET_GAME_MODE, value);
  }

  get currentZone(): number {
    return this.view.getUint8(OFFSET_CURRENT_ZONE);
  }
  set currentZone(value: number) {
    this.view.setUint8(OFFSET_CURRENT_ZONE, value);
  }

  get currentAct(): number {
    return this.view.getUint8(OFFSET_CURRENT_ACT);
  }
  set currentAct(value: number) {
    this.view.setUint8(OFFSET_CURRENT_ACT, value);
  }

  get apparentZone(): number {
    return this.view.getUint8(OFFSET_APPARENT_ZONE);
  }
  set apparentZone(value: number) {
    this.view.setUint8(OFFSET_APPARENT_ZONE, value);
  }

  get apparentAct(): number {
    return this.view.getUint8(OFFSET_APPARENT_ACT);
  }
  set apparentAct(value: number) {
    this.view.setUint8(OFFSET_APPARENT_ACT, value);
  }

  get playerMode(): number {
    return this.view.getUint16(OFFSET_PLAYER_MODE, true);
  }
  set playerMode(value: number) {
    this.view.setUint16(OFFSET_PLAYER_MODE, value, true);
  }

  get levelStartedFlag(): number {
    return this.view.getUint8(OFFSET_LEVEL_STARTED_FLAG);
  }
  set levelStartedFlag(value: number) {
    this.view.setUint8(OFFSET_LEVEL_STARTED_FLAG, value);
  }

  get reverseGravityFlag(): number {
    return this.view.getUint8(OFFSET_REVERSE_GRAVITY_FLAG);
  }
  set reverseGravityFlag(value: number) {
    this.view.setUint8(OFFSET_REVERSE_GRAVITY_FLAG, value);
  }

  get ringCount(): number {
    return this.view.getUint16(OFFSET_RING_COUNT, true);
  }
  set ringCount(value: number) {
    this.view.setUint16(OFFSET_RING_COUNT, value, true);
  }

  get lifeCount(): number {
    return this.view.getUint8(OFFSET_LIFE_COUNT);
  }
  set lifeCount(value: number) {
    this.view.setUint8(OFFSET_LIFE_COUNT, value);
  }

  get timerMinute(): number {
    return this.view.getUint8(OFFSET_TIMER_MINUTE);
  }
  set timerMinute(value: number) {
    this.view.setUint8(OFFSET_TIMER_MINUTE, value);
  }

  get timerSecond(): number {
    return this.view.getUint8(OFFSET_TIMER_SECOND);
  }
  set timerSecond(value: number) {
    this.view.setUint8(OFFSET_TIMER_SECOND, value);
  }

  get timerFrame(): number {
    return this.view.getUint8(OFFSET_TIMER_FRAME);
  }
  set timerFrame(value: number) {
    this.view.setUint8(OFFSET_TIMER_FRAME, value);
  }

  get skAloneFlag(): number {
    return this.view.getUint16(OFFSET_SK_ALONE_FLAG, true);
  }
  set skAloneFlag(value: number) {
    this.view.setUint16(OFFSET_SK_ALONE_FLAG, value, true);
  }

  get blueSpheresHeaderFlag(): number {
    return this.view.getUint8(OFFSET_BLUE_SPHERES_HEADER_FLAG);
  }
  set blueSpheresHeaderFlag(value: number) {
    this.view.setUint8(OFFSET_BLUE_SPHERES_HEADER_FLAG, value);
  }

  get graphicsFlags(): number {
    return this.view.getUint8(OFFSET_GRAPHICS_FLAGS);
  }
  set graphicsFlags(value: number) {
    this.view.setUint8(OFFSET_GRAPHICS_FLAGS, value);
  }

  get initMarker(): number {
    return this.view.getUint32(OFFSET_INIT_MARKER, true);
  }
  set initMarker(value: number) {
    this.view.setUint32(OFFSET_INIT_MARKER, value, true);
  }

  // Controller 1
  get ctrl1HeldLogical(): number {
    return this.view.getUint8(OFFSET_CTRL_1_HELD_LOGICAL);
  }
  set ctrl1HeldLogical(value: number) {
    this.view.setUint8(OFFSET_CTRL_1_HELD_LOGICAL, value);
  }

  get ctrl1PressedLogical(): number {
    return this.view.getUint8(OFFSET_CTRL_1_PRESSED_LOGICAL);
  }
  set ctrl1PressedLogical(value: number) {
    this.view.setUint8(OFFSET_CTRL_1_PRESSED_LOGICAL, value);
  }

  get ctrl1Held(): number {
    return this.view.getUint8(OFFSET_CTRL_1_HELD);
  }
  set ctrl1Held(value: number) {
    this.view.setUint8(OFFSET_CTRL_1_HELD, value);
  }

  get ctrl1Pressed(): number {
    return this.view.getUint8(OFFSET_CTRL_1_PRESSED);
  }
  set ctrl1Pressed(value: number) {
    this.view.setUint8(OFFSET_CTRL_1_PRESSED, value);
  }

  get ctrl1Locked(): number {
    return this.view.getUint8(OFFSET_CTRL_1_LOCKED);
  }
  set ctrl1Locked(value: number) {
    this.view.setUint8(OFFSET_CTRL_1_LOCKED, value);
  }

  // Camera
  get cameraXPos(): number {
    return this.view.getInt32(OFFSET_CAMERA_X_POS, true);
  }
  set cameraXPos(value: number) {
    this.view.setInt32(OFFSET_CAMERA_X_POS, value, true);
  }

  get cameraYPos(): number {
    return this.view.getInt32(OFFSET_CAMERA_Y_POS, true);
  }
  set cameraYPos(value: number) {
    this.view.setInt32(OFFSET_CAMERA_Y_POS, value, true);
  }

  // A árvore e outros eventos continuam donos dos limites da fase durante a apresentação.
  get effectiveCameraMinXPos(): number {
    return this.miniboss.bossFlag !== 0 && this.miniboss.cameraMinXPos >= 0
      ? this.miniboss.cameraMinXPos : this.cameraMinXPos;
  }

  get effectiveCameraMaxXPos(): number {
    return this.miniboss.bossFlag !== 0 && this.miniboss.cameraMaxXPos >= 0
      ? this.miniboss.cameraMaxXPos : this.cameraMaxXPos;
  }

  get cameraMinXPos(): number {
    return this.view.getUint16(OFFSET_CAMERA_MIN_X_POS, true);
  }
  set cameraMinXPos(value: number) {
    this.view.setUint16(OFFSET_CAMERA_MIN_X_POS, value, true);
  }

  get cameraMaxXPos(): number {
    return this.view.getUint16(OFFSET_CAMERA_MAX_X_POS, true);
  }
  set cameraMaxXPos(value: number) {
    this.view.setUint16(OFFSET_CAMERA_MAX_X_POS, value, true);
  }

  get cameraMinYPos(): number {
    return this.view.getUint16(OFFSET_CAMERA_MIN_Y_POS, true);
  }
  set cameraMinYPos(value: number) {
    this.view.setUint16(OFFSET_CAMERA_MIN_Y_POS, value, true);
  }

  get cameraMaxYPos(): number {
    return this.view.getUint16(OFFSET_CAMERA_MAX_Y_POS, true);
  }
  set cameraMaxYPos(value: number) {
    this.view.setUint16(OFFSET_CAMERA_MAX_Y_POS, value, true);
  }

  get distanceFromTop(): number {
    return this.view.getInt16(OFFSET_DISTANCE_FROM_TOP, true);
  }
  set distanceFromTop(value: number) {
    this.view.setInt16(OFFSET_DISTANCE_FROM_TOP, value, true);
  }

  // Speed parameters
  get maxSpeed(): number {
    return this.view.getInt16(OFFSET_MAX_SPEED, true);
  }
  set maxSpeed(value: number) {
    this.view.setInt16(OFFSET_MAX_SPEED, value, true);
  }

  get acceleration(): number {
    return this.view.getInt16(OFFSET_ACCELERATION, true);
  }
  set acceleration(value: number) {
    this.view.setInt16(OFFSET_ACCELERATION, value, true);
  }

  get deceleration(): number {
    return this.view.getInt16(OFFSET_DECELERATION, true);
  }
  set deceleration(value: number) {
    this.view.setInt16(OFFSET_DECELERATION, value, true);
  }

  get maxSpeedP2(): number {
    return this.view.getInt16(OFFSET_MAX_SPEED_P2, true);
  }
  set maxSpeedP2(value: number) {
    this.view.setInt16(OFFSET_MAX_SPEED_P2, value, true);
  }

  get accelerationP2(): number {
    return this.view.getInt16(OFFSET_ACCELERATION_P2, true);
  }
  set accelerationP2(value: number) {
    this.view.setInt16(OFFSET_ACCELERATION_P2, value, true);
  }

  get decelerationP2(): number {
    return this.view.getInt16(OFFSET_DECELERATION_P2, true);
  }
  set decelerationP2(value: number) {
    this.view.setInt16(OFFSET_DECELERATION_P2, value, true);
  }

  // Player slot fields (slot: 0 for Player 1, 1 for Player 2)
  playerRoutine(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_ROUTINE);
  }
  setPlayerRoutine(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_ROUTINE, value);
  }

  playerCharacterId(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_CHARACTER_ID);
  }
  setPlayerCharacterId(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_CHARACTER_ID, value);
  }

  playerXPos(slot: number): number {
    return this.view.getInt32(playerSlotBase(slot) + SLOT_OFFSET_X_POS, true);
  }
  setPlayerXPos(slot: number, value: number): void {
    this.view.setInt32(playerSlotBase(slot) + SLOT_OFFSET_X_POS, value, true);
  }

  playerYPos(slot: number): number {
    return this.view.getInt32(playerSlotBase(slot) + SLOT_OFFSET_Y_POS, true);
  }
  setPlayerYPos(slot: number, value: number): void {
    this.view.setInt32(playerSlotBase(slot) + SLOT_OFFSET_Y_POS, value, true);
  }

  playerXVel(slot: number): number {
    return this.view.getInt16(playerSlotBase(slot) + SLOT_OFFSET_X_VEL, true);
  }
  setPlayerXVel(slot: number, value: number): void {
    this.view.setInt16(playerSlotBase(slot) + SLOT_OFFSET_X_VEL, value, true);
  }

  playerYVel(slot: number): number {
    return this.view.getInt16(playerSlotBase(slot) + SLOT_OFFSET_Y_VEL, true);
  }
  setPlayerYVel(slot: number, value: number): void {
    this.view.setInt16(playerSlotBase(slot) + SLOT_OFFSET_Y_VEL, value, true);
  }

  playerGroundVel(slot: number): number {
    return this.view.getInt16(playerSlotBase(slot) + SLOT_OFFSET_GROUND_VEL, true);
  }
  setPlayerGroundVel(slot: number, value: number): void {
    this.view.setInt16(playerSlotBase(slot) + SLOT_OFFSET_GROUND_VEL, value, true);
  }

  playerAngle(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_ANGLE);
  }
  setPlayerAngle(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_ANGLE, value);
  }

  playerFlipAngle(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_FLIP_ANGLE);
  }
  setPlayerFlipAngle(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_FLIP_ANGLE, value);
  }

  playerStatus(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_STATUS);
  }
  setPlayerStatus(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_STATUS, value);
  }

  playerStatusSecondary(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_STATUS_SECONDARY);
  }
  setPlayerStatusSecondary(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_STATUS_SECONDARY, value);
  }

  playerYRadius(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_Y_RADIUS);
  }
  setPlayerYRadius(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_Y_RADIUS, value);
  }

  playerXRadius(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_X_RADIUS);
  }
  setPlayerXRadius(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_X_RADIUS, value);
  }

  playerDefaultYRadius(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_DEFAULT_Y_RADIUS);
  }
  setPlayerDefaultYRadius(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_DEFAULT_Y_RADIUS, value);
  }

  playerDefaultXRadius(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_DEFAULT_X_RADIUS);
  }
  setPlayerDefaultXRadius(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_DEFAULT_X_RADIUS, value);
  }

  playerAnim(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_ANIM);
  }
  setPlayerAnim(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_ANIM, value);
  }

  playerPrevAnim(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_PREV_ANIM);
  }
  setPlayerPrevAnim(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_PREV_ANIM, value);
  }

  playerMappingFrame(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_MAPPING_FRAME);
  }
  setPlayerMappingFrame(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_MAPPING_FRAME, value);
  }

  playerAnimTimer(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_ANIM_TIMER);
  }
  setPlayerAnimTimer(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_ANIM_TIMER, value);
  }

  get disableDeathPlane(): number { return this.view.getUint8(OFFSET_DISABLE_DEATH_PLANE); }
  set disableDeathPlane(value: number) { this.view.setUint8(OFFSET_DISABLE_DEATH_PLANE, value); }

  get knucklesGripFlags(): number { return this.view.getUint8(OFFSET_KNUCKLES_GRIP_FLAGS); }
  set knucklesGripFlags(value: number) { this.view.setUint8(OFFSET_KNUCKLES_GRIP_FLAGS, value); }

  playerDoubleJumpProperty(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_DOUBLE_JUMP_PROPERTY);
  }
  setPlayerDoubleJumpProperty(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_DOUBLE_JUMP_PROPERTY, value);
  }

  playerAirLeft(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_AIR_LEFT);
  }
  setPlayerAirLeft(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_AIR_LEFT, value);
  }

  playerFlipType(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_FLIP_TYPE);
  }
  setPlayerFlipType(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_FLIP_TYPE, value);
  }

  playerObjectControl(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_OBJECT_CONTROL);
  }
  setPlayerObjectControl(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_OBJECT_CONTROL, value);
  }

  playerDoubleJumpFlag(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_DOUBLE_JUMP_FLAG);
  }
  setPlayerDoubleJumpFlag(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_DOUBLE_JUMP_FLAG, value);
  }

  playerFlipsRemaining(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_FLIPS_REMAINING);
  }
  setPlayerFlipsRemaining(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_FLIPS_REMAINING, value);
  }

  playerFlipSpeed(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_FLIP_SPEED);
  }
  setPlayerFlipSpeed(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_FLIP_SPEED, value);
  }

  playerMoveLock(slot: number): number {
    return this.view.getUint16(playerSlotBase(slot) + SLOT_OFFSET_MOVE_LOCK, true);
  }
  setPlayerMoveLock(slot: number, value: number): void {
    this.view.setUint16(playerSlotBase(slot) + SLOT_OFFSET_MOVE_LOCK, value, true);
  }

  playerInvulnerabilityTimer(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_INVULNERABILITY_TIMER);
  }
  setPlayerInvulnerabilityTimer(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_INVULNERABILITY_TIMER, value);
  }

  playerInvincibilityTimer(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_INVINCIBILITY_TIMER);
  }
  setPlayerInvincibilityTimer(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_INVINCIBILITY_TIMER, value);
  }

  playerSpeedShoesTimer(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_SPEED_SHOES_TIMER);
  }
  setPlayerSpeedShoesTimer(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_SPEED_SHOES_TIMER, value);
  }

  playerScrollDelayCounter(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_SCROLL_DELAY_COUNTER);
  }
  setPlayerScrollDelayCounter(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_SCROLL_DELAY_COUNTER, value);
  }

  playerNextTilt(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_NEXT_TILT);
  }
  setPlayerNextTilt(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_NEXT_TILT, value);
  }

  playerTilt(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_TILT);
  }
  setPlayerTilt(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_TILT, value);
  }

  playerStickToConvex(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_STICK_TO_CONVEX);
  }
  setPlayerStickToConvex(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_STICK_TO_CONVEX, value);
  }

  playerSpinDashFlag(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_SPIN_DASH_FLAG);
  }
  setPlayerSpinDashFlag(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_SPIN_DASH_FLAG, value);
  }

  playerSpinDashCounter(slot: number): number {
    return this.view.getUint16(playerSlotBase(slot) + SLOT_OFFSET_SPIN_DASH_COUNTER, true);
  }
  setPlayerSpinDashCounter(slot: number, value: number): void {
    this.view.setUint16(playerSlotBase(slot) + SLOT_OFFSET_SPIN_DASH_COUNTER, value, true);
  }

  playerJumping(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_JUMPING);
  }
  setPlayerJumping(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_JUMPING, value);
  }

  playerTopSolidBit(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_TOP_SOLID_BIT);
  }
  setPlayerTopSolidBit(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_TOP_SOLID_BIT, value);
  }

  playerLrbSolidBit(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_LRB_SOLID_BIT);
  }
  setPlayerLrbSolidBit(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_LRB_SOLID_BIT, value);
  }

  playerArtTile(slot: number): number {
    return this.view.getUint16(playerSlotBase(slot) + SLOT_OFFSET_ART_TILE, true);
  }
  setPlayerArtTile(slot: number, value: number): void {
    this.view.setUint16(playerSlotBase(slot) + SLOT_OFFSET_ART_TILE, value, true);
  }

  superSonicKnuxFlag(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_SUPER_SONIC_KNUX_FLAG);
  }
  jumpHoldFrames(slot: number): number {
    return this.view.getUint16(OFFSET_JUMP_HOLD_FRAMES + (slot === 0 ? 0 : 2), true);
  }
  setJumpHoldFrames(slot: number, value: number): void {
    this.view.setUint16(OFFSET_JUMP_HOLD_FRAMES + (slot === 0 ? 0 : 2), value, true);
  }
  superTransformFrames(slot: number): number {
    return this.view.getUint8(OFFSET_SUPER_TRANSFORM_TIMERS + (slot === 0 ? 0 : 1));
  }
  setSuperTransformFrames(slot: number, value: number): void {
    this.view.setUint8(OFFSET_SUPER_TRANSFORM_TIMERS + (slot === 0 ? 0 : 1), value);
  }
  superRingTimer(slot: number): number {
    return this.view.getUint8(OFFSET_SUPER_RING_TIMERS + (slot === 0 ? 0 : 1));
  }
  setSuperRingTimer(slot: number, value: number): void {
    this.view.setUint8(OFFSET_SUPER_RING_TIMERS + (slot === 0 ? 0 : 1), value);
  }
  setSuperSonicKnuxFlag(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_SUPER_SONIC_KNUX_FLAG, value);
  }

  superTailsFlag(slot: number): number {
    return this.view.getUint8(playerSlotBase(slot) + SLOT_OFFSET_SUPER_TAILS_FLAG);
  }
  setSuperTailsFlag(slot: number, value: number): void {
    this.view.setUint8(playerSlotBase(slot) + SLOT_OFFSET_SUPER_TAILS_FLAG, value);
  }

  // Score, chain bonus, water level, checkpoint respawn, and drown countdown
  get score(): number {
    return this.view.getUint32(OFFSET_SCORE, true);
  }
  set score(value: number) {
    this.view.setUint32(OFFSET_SCORE, value, true);
  }

  get nextExtraLifeScore(): number {
    return this.view.getUint32(OFFSET_NEXT_EXTRA_LIFE_SCORE, true);
  }
  set nextExtraLifeScore(value: number) {
    this.view.setUint32(OFFSET_NEXT_EXTRA_LIFE_SCORE, value, true);
  }

  get chainBonusCounter(): number {
    return this.view.getUint16(OFFSET_CHAIN_BONUS_COUNTER, true);
  }
  set chainBonusCounter(value: number) {
    this.view.setUint16(OFFSET_CHAIN_BONUS_COUNTER, value, true);
  }

  get waterLevel(): number {
    return this.view.getInt16(OFFSET_WATER_LEVEL, true);
  }
  set waterLevel(value: number) {
    this.view.setInt16(OFFSET_WATER_LEVEL, value, true);
  }

  get savedXPos(): number {
    return this.view.getUint16(OFFSET_SAVED_X_POS, true);
  }
  set savedXPos(value: number) {
    this.view.setUint16(OFFSET_SAVED_X_POS, value, true);
  }

  get savedYPos(): number {
    return this.view.getUint16(OFFSET_SAVED_Y_POS, true);
  }
  set savedYPos(value: number) {
    this.view.setUint16(OFFSET_SAVED_Y_POS, value, true);
  }

  get extraLifeFlags(): number {
    return this.view.getUint8(OFFSET_EXTRA_LIFE_FLAGS);
  }
  set extraLifeFlags(value: number) {
    this.view.setUint8(OFFSET_EXTRA_LIFE_FLAGS, value);
  }

  get timeOverFlag(): number {
    return this.view.getUint8(OFFSET_TIME_OVER_FLAG);
  }
  set timeOverFlag(value: number) {
    this.view.setUint8(OFFSET_TIME_OVER_FLAG, value);
  }

  get restartLevelFlag(): number {
    return this.view.getUint8(OFFSET_RESTART_LEVEL_FLAG);
  }
  set restartLevelFlag(value: number) {
    this.view.setUint8(OFFSET_RESTART_LEVEL_FLAG, value);
  }

  get drownCountdownNumber(): number {
    return this.view.getInt8(OFFSET_DROWN_COUNTDOWN_NUMBER);
  }
  set drownCountdownNumber(value: number) {
    this.view.setInt8(OFFSET_DROWN_COUNTDOWN_NUMBER, value);
  }

  get hScrollFrameOffset(): number {
    return this.view.getUint16(OFFSET_H_SCROLL_FRAME_OFFSET, true);
  }
  set hScrollFrameOffset(value: number) {
    this.view.setUint16(OFFSET_H_SCROLL_FRAME_OFFSET, value, true);
  }

  get instaShieldTimer(): number {
    return this.view.getUint8(OFFSET_INSTA_SHIELD_TIMER);
  }
  set instaShieldTimer(value: number) {
    this.view.setUint8(OFFSET_INSTA_SHIELD_TIMER, value);
  }

  get waterAirSubTimer(): number {
    return this.view.getUint8(OFFSET_WATER_AIR_SUB_TIMER);
  }
  set waterAirSubTimer(value: number) {
    this.view.setUint8(OFFSET_WATER_AIR_SUB_TIMER, value);
  }

  get routineTimer(): number {
    return this.view.getUint16(OFFSET_ROUTINE_TIMER, true);
  }
  set routineTimer(value: number) {
    this.view.setUint16(OFFSET_ROUTINE_TIMER, value, true);
  }

  get drownSubPhase(): number {
    return this.view.getUint8(OFFSET_DROWN_SUB_PHASE);
  }
  set drownSubPhase(value: number) {
    this.view.setUint8(OFFSET_DROWN_SUB_PHASE, value);
  }

  get waterEnteredCounter(): number {
    return this.view.getUint8(OFFSET_WATER_ENTERED_COUNTER);
  }
  set waterEnteredCounter(value: number) {
    this.view.setUint8(OFFSET_WATER_ENTERED_COUNTER, value);
  }

  get deathSfxKind(): number {
    return this.view.getUint8(OFFSET_DEATH_SFX_KIND);
  }
  set deathSfxKind(value: number) {
    this.view.setUint8(OFFSET_DEATH_SFX_KIND, value);
  }
}
