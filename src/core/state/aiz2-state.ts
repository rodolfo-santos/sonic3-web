// Extensão little-endian exclusiva da AIZ2. A área legada continua com 256 bytes.
export const AIZ2_STATE_SIZE = 8;

export class Aiz2State {
  private readonly view: DataView;

  constructor(buffer: ArrayBuffer, offset: number) {
    this.view = new DataView(buffer, offset, AIZ2_STATE_SIZE);
  }

  get waterStep(): number { return this.view.getUint8(0); }
  set waterStep(value: number) { this.view.setUint8(0, value); }

  get drainSwitch(): boolean { return this.view.getUint8(1) !== 0; }
  set drainSwitch(value: boolean) { this.view.setUint8(1, value ? 1 : 0); }

  get waterTarget(): number { return this.view.getUint16(2, true); }
  set waterTarget(value: number) { this.view.setUint16(2, value, true); }

  get cameraPhase(): number { return this.view.getUint8(4); }
  set cameraPhase(value: number) { this.view.setUint8(4, value); }

  get deformationLocked(): boolean { return this.view.getUint8(5) !== 0; }
  set deformationLocked(value: boolean) { this.view.setUint8(5, value ? 1 : 0); }

  get checkpointWaterLevel(): number { return this.view.getUint16(6, true); }
  set checkpointWaterLevel(value: number) { this.view.setUint16(6, value, true); }
}
