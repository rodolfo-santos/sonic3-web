// Bloco versionado do Hydrocity Ato 1, little-endian, logo após o bloco da AIZ2.
// A área legada continua com 256 bytes (docs/specs/level/hcz1.md).
import { add32, mul32 } from '../fixed/index.ts';

export const HCZ1_STATE_VERSION = 1;
export const HCZ1_TUNNEL_REGION_MAX = 15;
const TUNNEL_TABLE_OFFSET = 28;
const TUNNEL_RECORD_SIZE = 14;
export const HCZ1_STATE_SIZE = add32(TUNNEL_TABLE_OFFSET, mul32(HCZ1_TUNNEL_REGION_MAX, TUNNEL_RECORD_SIZE));

function recordBase(index: number): number {
  return add32(TUNNEL_TABLE_OFFSET, mul32(index, TUNNEL_RECORD_SIZE));
}

/** Convenção interna do núcleo; o leitor da ROM normaliza o valor bruto do eixo. */
export const HCZ1_TUNNEL_AXIS_X = 0;
export const HCZ1_TUNNEL_AXIS_Y = 1;

export class Hcz1State {
  private readonly view: DataView;

  constructor(buffer: ArrayBuffer, offset: number) {
    this.view = new DataView(buffer, offset, HCZ1_STATE_SIZE);
  }

  get version(): number { return this.view.getUint8(0); }
  set version(value: number) { this.view.setUint8(0, value); }

  /** 0 inicial, 1 cores alteradas, 2 evento encerrado. */
  get resizeState(): number { return this.view.getUint8(1); }
  set resizeState(value: number) { this.view.setUint8(1, value); }

  /** Máscara: 1 arena ativa, 2 eixo X travado, 4 eixo Y travado. */
  get cameraPhase(): number { return this.view.getUint8(2); }
  set cameraPhase(value: number) { this.view.setUint8(2, value); }

  get bossMusicRequested(): number { return this.view.getUint8(3); }
  set bossMusicRequested(value: number) { this.view.setUint8(3, value); }

  get eventsFg5(): number { return this.view.getUint8(4); }
  set eventsFg5(value: number) { this.view.setUint8(4, value); }

  /** 0 parado, 1 troca de terreno enfileirada, 2 concluída. */
  get transitionState(): number { return this.view.getUint8(5); }
  set transitionState(value: number) { this.view.setUint8(5, value); }

  get artRequests(): number { return this.view.getUint8(6); }
  set artRequests(value: number) { this.view.setUint8(6, value & 0xff); }

  get screenSubmerged(): number { return this.view.getUint8(7); }
  set screenSubmerged(value: number) { this.view.setUint8(7, value); }

  /** 0 tela toda com água, 1 a 222 linha da troca, 255 tela toda normal. */
  get waterLineCounter(): number { return this.view.getUint8(8); }
  set waterLineCounter(value: number) { this.view.setUint8(8, value); }

  get deformationLocked(): boolean { return this.view.getUint8(9) !== 0; }
  set deformationLocked(value: boolean) { this.view.setUint8(9, value ? 1 : 0); }

  get tunnelBlockMask(): number { return this.view.getUint8(10); }
  set tunnelBlockMask(value: number) { this.view.setUint8(10, value); }

  tunnelFlag(index: number): number { return this.view.getUint8(11 + (index & 1)); }
  setTunnelFlag(index: number, value: number): void { this.view.setUint8(11 + (index & 1), value); }

  get tunnelRegionCount(): number { return this.view.getUint8(13); }
  set tunnelRegionCount(value: number) { this.view.setUint8(13, value); }

  get waterAverage(): number { return this.view.getUint16(14, true); }
  set waterAverage(value: number) { this.view.setUint16(14, value, true); }

  get waterTarget(): number { return this.view.getUint16(16, true); }
  set waterTarget(value: number) { this.view.setUint16(16, value, true); }

  get waterStep(): number { return this.view.getUint8(18); }
  set waterStep(value: number) { this.view.setUint8(18, value); }

  get checkpointValid(): number { return this.view.getUint8(19); }
  set checkpointValid(value: number) { this.view.setUint8(19, value); }

  get checkpointWaterAverage(): number { return this.view.getUint16(20, true); }
  set checkpointWaterAverage(value: number) { this.view.setUint16(20, value, true); }

  get checkpointCameraMaxY(): number { return this.view.getUint16(22, true); }
  set checkpointCameraMaxY(value: number) { this.view.setUint16(22, value, true); }

  get checkpointResizeState(): number { return this.view.getUint8(24); }
  set checkpointResizeState(value: number) { this.view.setUint8(24, value); }

  get checkpointScreenSubmerged(): number { return this.view.getUint8(25); }
  set checkpointScreenSubmerged(value: number) { this.view.setUint8(25, value); }

  /** Zera os escalares e preserva a tabela de túneis carregada da ROM. */
  resetScalars(): void {
    for (let i = 0; i < TUNNEL_TABLE_OFFSET; i++) {
      if (i !== 13) this.view.setUint8(i, 0);
    }
  }

  setTunnelRegion(index: number, left: number, top: number, right: number, bottom: number,
    xVel: number, yVel: number, axis: number): void {
    const base = recordBase(index);
    this.view.setInt16(base, left, true);
    this.view.setInt16(base + 2, top, true);
    this.view.setInt16(base + 4, right, true);
    this.view.setInt16(base + 6, bottom, true);
    this.view.setInt16(base + 8, xVel, true);
    this.view.setInt16(base + 10, yVel, true);
    this.view.setInt16(base + 12, axis, true);
  }

  tunnelRegionXVel(index: number): number {
    return this.view.getInt16(recordBase(index) + 8, true);
  }

  tunnelRegionYVel(index: number): number {
    return this.view.getInt16(recordBase(index) + 10, true);
  }

  tunnelRegionAxis(index: number): number {
    return this.view.getInt16(recordBase(index) + 12, true);
  }

  /** Primeira região que contém o ponto: borda esquerda e superior incluídas, direita e inferior excluídas. */
  findTunnelRegion(x: number, y: number): number {
    const count = Math.min(this.tunnelRegionCount, HCZ1_TUNNEL_REGION_MAX);
    for (let i = 0; i < count; i++) {
      const base = recordBase(i);
      if (x >= this.view.getInt16(base, true) && x < this.view.getInt16(base + 4, true) &&
        y >= this.view.getInt16(base + 2, true) && y < this.view.getInt16(base + 6, true)) return i;
    }
    return -1;
  }
}
