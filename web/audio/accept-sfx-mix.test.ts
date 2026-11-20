// Aceite escrito pelo Engenheiro de Verificacao (rodada 2026-11-20). Fica em web/ porque a regra
// tests-not-to-web (ADR-0019) proibe tests/ de importar web/. Quem implementa o jogo não edita este
// arquivo; a Gerente de Engenharia confirma o dono do arquivo. Nenhum hash é gravado.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Aiz1BgmPlayer } from './bgm-player.ts';

// ---------------------------------------------------------------------------------------------
// W6: SFX de anel em estéreo alternado; volume do SFX acima do da BGM (pedido do Rodolfo, 2026-11-20)
// ---------------------------------------------------------------------------------------------

class FakeParam {
  value = 0;
  readonly points: number[] = [];
  setValueAtTime(v: number): this { this.points.push(v); this.value = v; return this; }
  linearRampToValueAtTime(v: number): this { this.points.push(v); return this; }
  exponentialRampToValueAtTime(v: number): this { this.points.push(v); return this; }
  setTargetAtTime(v: number): this { this.points.push(v); return this; }
  cancelScheduledValues(): this { return this; }
  get peak(): number { return Math.max(Math.abs(this.value), ...this.points.map(Math.abs)); }
}

class FakeNode {
  readonly kind: string;
  readonly out: FakeNode[] = [];
  readonly gain = new FakeParam();
  readonly pan = new FakeParam();
  readonly frequency = new FakeParam();
  readonly detune = new FakeParam();
  readonly Q = new FakeParam();
  readonly threshold = new FakeParam();
  readonly knee = new FakeParam();
  readonly ratio = new FakeParam();
  readonly attack = new FakeParam();
  readonly release = new FakeParam();
  type = '';
  constructor(kind: string) { this.kind = kind; this.gain.value = kind === 'gain' ? 1 : 0; }
  connect(n: FakeNode): FakeNode { this.out.push(n); return n; }
  disconnect(): void {}
  start(): void {}
  stop(): void {}
}

class FakeContext {
  readonly nodes: FakeNode[] = [];
  readonly destination = new FakeNode('destination');
  state = 'running';
  currentTime = 1;
  sampleRate = 44100;
  private make(kind: string): FakeNode { const n = new FakeNode(kind); this.nodes.push(n); return n; }
  createGain(): FakeNode { return this.make('gain'); }
  createOscillator(): FakeNode { return this.make('osc'); }
  createStereoPanner(): FakeNode { return this.make('panner'); }
  createDynamicsCompressor(): FakeNode { return this.make('compressor'); }
  createBiquadFilter(): FakeNode { return this.make('filter'); }
  createBufferSource(): FakeNode { return this.make('source'); }
  createBuffer(_c: number, len: number): { getChannelData(): Float32Array } {
    const d = new Float32Array(len);
    return { getChannelData: () => d };
  }
  resume(): Promise<void> { return Promise.resolve(); }
  close(): Promise<void> { return Promise.resolve(); }
}

function withFakeAudio<T>(fn: (ctx: FakeContext, player: Aiz1BgmPlayer) => T): T {
  const g = globalThis as unknown as { AudioContext?: unknown };
  const saved = g.AudioContext;
  let created: FakeContext | undefined;
  g.AudioContext = function FakeAudioContext(): FakeContext {
    created = new FakeContext();
    return created;
  };
  try {
    const player = new Aiz1BgmPlayer(new Uint8Array(0x8000));
    player.start();
    assert.ok(created, 'the player did not create an AudioContext');
    return fn(created, player);
  } finally {
    g.AudioContext = saved;
  }
}

// Procura, entre os nós criados depois de `from`, os osciladores e devolve o caminho até o destino.
function pathToDestination(start: FakeNode, dest: FakeNode): FakeNode[] | undefined {
  const walk = (n: FakeNode, seen: Set<FakeNode>): FakeNode[] | undefined => {
    if (n === dest) return [n];
    if (seen.has(n)) return undefined;
    seen.add(n);
    for (const next of n.out) {
      const p = walk(next, seen);
      if (p !== undefined) return [n, ...p];
    }
    return undefined;
  };
  return walk(start, new Set());
}

function ringPan(player: Aiz1BgmPlayer, ctx: FakeContext, stereoLeft: boolean): number {
  const before = ctx.nodes.length;
  player.playRingSfx(stereoLeft);
  const added = ctx.nodes.slice(before);
  const panner = added.find((n) => n.kind === 'panner');
  assert.ok(panner, 'ring SFX created no stereo panner: it cannot be placed left or right');
  return panner.pan.value;
}

test('W6: consecutive ring SFX alternate sides: left, right, left, right (pan sign flips, magnitude > 0)', () => {
  withFakeAudio((ctx, player) => {
    const pans = [true, false, true, false].map((left) => ringPan(player, ctx, left));
    assert.ok(pans.every((p) => Math.abs(p) > 0.2), `pan magnitudes too small to hear: ${pans.join(',')}`);
    assert.deepEqual(pans.map(Math.sign), [-1, 1, -1, 1]);
    assert.equal(pans[0], pans[2], 'left pan differs between plays');
    assert.equal(pans[1], pans[3], 'right pan differs between plays');
    assert.equal(pans[0], -(pans[1] as number), 'left and right are not mirrored');
  });
});

// Requisito do Rodolfo: o volume do SFX é maior que o da BGM. Medida: ganho de pico do caminho do SFX
// de anel (envelope * buses até o destino) contra o ganho de um canal de BGM no pico (barramento da
// música * BGM_VOICE_PEAK_CAP). O valor 0.5 é uma proposta minha de teto para a voz da BGM; peço aprovação.
const BGM_VOICE_PEAK_CAP = 0.5;

test('W6: ring SFX peak level through the output chain is above the BGM voice peak level', () => {
  withFakeAudio((ctx, player) => {
    const before = ctx.nodes.length;
    player.playRingSfx(false);
    const sfxOscs = ctx.nodes.slice(before).filter((n) => n.kind === 'osc');
    assert.ok(sfxOscs.length > 0, 'ring SFX created no oscillator');
    const gainOf = (path: FakeNode[]): number =>
      path.filter((n) => n.kind === 'gain').reduce((acc, n) => acc * n.gain.peak, 1);
    const sfxLevel = Math.max(
      ...sfxOscs.map((o) => {
        const p = pathToDestination(o, ctx.destination);
        assert.ok(p, 'ring SFX oscillator is not connected to the destination');
        return gainOf(p);
      }),
    );
    // Barramentos: o mestre é o ganho que alimenta o compressor/destino; os barramentos são os ganhos
    // que alimentam o mestre. O do SFX é o que está no caminho do anel; o outro é o da música.
    const master = ctx.nodes.find((n) => n.kind === 'gain' && n.out.some((o) => o.kind === 'compressor' || o === ctx.destination));
    assert.ok(master, 'master gain not found');
    const buses = ctx.nodes.filter((n) => n.kind === 'gain' && n.out.includes(master));
    const sfxPath = pathToDestination(sfxOscs[0] as FakeNode, ctx.destination) as FakeNode[];
    const musicBus = buses.find((b) => !sfxPath.includes(b));
    assert.ok(musicBus, 'music bus not found');
    const musicLevel = musicBus.gain.peak * master.gain.peak * BGM_VOICE_PEAK_CAP;
    assert.ok(
      sfxLevel > musicLevel,
      `SFX peak ${sfxLevel.toFixed(3)} is not above BGM voice peak ${musicLevel.toFixed(3)}`,
    );
  });
});
