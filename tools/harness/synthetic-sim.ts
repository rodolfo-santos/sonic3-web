// Simulação de teste do harness (V4): um corpo que anda, pula e cai, em inteiros de 32 bits, com um
// gerador aleatório próprio. Serve só para provar o harness antes da engine existir. Todas as
// constantes são inventadas e diferentes das do jogo original (ADR-0018, regra 2).
import type { Simulation, StateField } from './determinism.ts';

const BUTTON_LEFT = 1 << 2;
const BUTTON_RIGHT = 1 << 3;
const BUTTON_A = 1 << 4;

const ACCELERATION = 10;
const FRICTION = 8;
const MAX_SPEED = 1200;
const JUMP_SPEED = -1500;
const GRAVITY = 50;
const GROUND_Y = 0x00a0_0000;

// Posição em 16.16, velocidade em 8.8 (a velocidade entra na posição deslocada 8 bits).
const NAMES = ['frame', 'x_pos', 'y_pos', 'x_vel', 'y_vel', 'on_ground', 'rng'] as const;
const [FRAME, X_POS, Y_POS, X_VEL, Y_VEL, ON_GROUND, RNG] = [0, 1, 2, 3, 4, 5, 6];

export class SyntheticSim implements Simulation {
  readonly fields: readonly StateField[] = NAMES.map((name, index) => ({ name, offset: index * 4, size: 4, signed: true }));
  private readonly state = new Int32Array(NAMES.length);
  private readonly bytes = new Uint8Array(NAMES.length * 4);
  private readonly view = new DataView(this.bytes.buffer);

  reset(): void {
    this.state.fill(0);
    this.state[Y_POS] = GROUND_Y;
    this.state[ON_GROUND] = 1;
    this.state[RNG] = 0x2a;
  }

  step(buttons: number): void {
    const s = this.state;
    s[FRAME] = (s[FRAME] ?? 0) + 1;
    s[RNG] = (Math.imul(s[RNG] ?? 0, 1_103_515_245) + 12_345) | 0;
    let xVel = s[X_VEL] ?? 0;
    if ((buttons & BUTTON_RIGHT) !== 0) xVel = Math.min(xVel + ACCELERATION, MAX_SPEED);
    else if ((buttons & BUTTON_LEFT) !== 0) xVel = Math.max(xVel - ACCELERATION, -MAX_SPEED);
    else xVel = xVel > 0 ? Math.max(xVel - FRICTION, 0) : Math.min(xVel + FRICTION, 0);
    s[X_VEL] = xVel;
    if ((buttons & BUTTON_A) !== 0 && s[ON_GROUND] === 1) {
      s[Y_VEL] = JUMP_SPEED;
      s[ON_GROUND] = 0;
    }
    if (s[ON_GROUND] === 0) s[Y_VEL] = (s[Y_VEL] ?? 0) + GRAVITY;
    s[X_POS] = ((s[X_POS] ?? 0) + (xVel << 8)) | 0;
    s[Y_POS] = ((s[Y_POS] ?? 0) + ((s[Y_VEL] ?? 0) << 8)) | 0;
    if ((s[Y_POS] ?? 0) >= GROUND_Y) {
      s[Y_POS] = GROUND_Y;
      s[Y_VEL] = 0;
      s[ON_GROUND] = 1;
    }
  }

  snapshot(): Uint8Array {
    this.state.forEach((value, index) => this.view.setInt32(index * 4, value, true));
    return this.bytes;
  }

  // Só para os testes de divergência: altera um campo como se a engine tivesse errado.
  poke(name: (typeof NAMES)[number], delta: number): void {
    const index = NAMES.indexOf(name);
    this.state[index] = ((this.state[index] ?? 0) + delta) | 0;
  }
}
