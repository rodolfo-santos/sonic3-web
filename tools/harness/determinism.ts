// Esqueleto do harness de replay determinístico (V4; ADR-0021, decisão 1d). O harness chama o passo
// da simulação direto, um quadro por vez, sem relógio (ADR-0024, D-L2), e depois de cada quadro tira o
// SHA-256 do estado serializado em little-endian (ADR-0019, regra 4). Mesmo replay, mesmos hashes;
// a primeira diferença aponta o quadro e os campos do estado.
import { createHash } from 'node:crypto';

// Campo do estado serializado: nome (do RAM_MAP, quando houver), posição e largura em bytes.
export interface StateField {
  readonly name: string;
  readonly offset: number;
  readonly size: 1 | 2 | 4;
  readonly signed: boolean;
}

// O que o harness precisa de uma simulação (a nossa engine ou uma simulação de teste).
export interface Simulation {
  readonly fields: readonly StateField[];
  reset(): void;
  step(buttons: number): void;
  // Estado em little-endian; o harness copia antes de guardar.
  snapshot(): Uint8Array;
}

export function hashState(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

// Hash do estado depois de cada quadro: hashes[n] é o estado ao fim do quadro n (0 = primeiro).
export function runReplay(sim: Simulation, inputs: Uint16Array): string[] {
  sim.reset();
  const hashes: string[] = [];
  for (const buttons of inputs) {
    sim.step(buttons);
    hashes.push(hashState(sim.snapshot()));
  }
  return hashes;
}

export function stateAfter(sim: Simulation, inputs: Uint16Array, frame: number): Uint8Array {
  if (frame < 0 || frame >= inputs.length) throw new RangeError(`frame ${frame} outside the replay`);
  sim.reset();
  for (let index = 0; index <= frame; index += 1) sim.step(inputs[index] ?? 0);
  return Uint8Array.from(sim.snapshot());
}

// Primeiro quadro em que as duas listas diferem; -1 se forem iguais. Tamanhos diferentes divergem no
// primeiro quadro que só uma delas tem.
export function firstDivergence(expected: readonly string[], actual: readonly string[]): number {
  const length = Math.min(expected.length, actual.length);
  for (let frame = 0; frame < length; frame += 1) {
    if (expected[frame] !== actual[frame]) return frame;
  }
  return expected.length === actual.length ? -1 : length;
}

export function readField(bytes: Uint8Array, field: StateField): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  switch (field.size) {
    case 1:
      return field.signed ? view.getInt8(field.offset) : view.getUint8(field.offset);
    case 2:
      return field.signed ? view.getInt16(field.offset, true) : view.getUint16(field.offset, true);
    case 4:
      return field.signed ? view.getInt32(field.offset, true) : view.getUint32(field.offset, true);
  }
}

export interface FieldDifference {
  readonly name: string;
  readonly expected: number;
  readonly actual: number;
}

export function differentFields(fields: readonly StateField[], expected: Uint8Array, actual: Uint8Array): FieldDifference[] {
  return fields
    .map((field) => ({ name: field.name, expected: readField(expected, field), actual: readField(actual, field) }))
    .filter((difference) => difference.expected !== difference.actual);
}

export interface Divergence {
  readonly frame: number;
  readonly fields: readonly FieldDifference[];
}

// Compara duas simulações com o mesmo replay: primeiro quadro divergente e os campos que mudaram.
export function compareRuns(reference: Simulation, candidate: Simulation, inputs: Uint16Array): Divergence | null {
  const frame = firstDivergence(runReplay(reference, inputs), runReplay(candidate, inputs));
  if (frame < 0) return null;
  return {
    frame,
    fields: differentFields(reference.fields, stateAfter(reference, inputs, frame), stateAfter(candidate, inputs, frame)),
  };
}
