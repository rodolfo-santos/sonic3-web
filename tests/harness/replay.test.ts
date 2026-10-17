import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUTTON_LETTERS, formatReplay, lettersToMask, maskToLetters, parseReplay } from '../../tools/harness/replay.ts';

const HEADER = 'format: sonic3-web-replay/1\npad: 3button\nstart: synthetic:test\n';

test('button bits follow the agreed order: bit 0 Up ... bit 11 Mode', () => {
  assert.deepEqual([...BUTTON_LETTERS], ['U', 'D', 'L', 'R', 'A', 'B', 'C', 'S', 'X', 'Y', 'Z', 'M']);
  assert.equal(lettersToMask('U', '6button', 1), 1);
  assert.equal(lettersToMask('RA', '3button', 1), (1 << 3) | (1 << 4));
  assert.equal(lettersToMask('S', '3button', 1), 1 << 7);
  assert.equal(lettersToMask('M', '6button', 1), 1 << 11);
  assert.equal(maskToLetters(0), '.');
});

test('parses run-length lines into one button state per frame', () => {
  const replay = parseReplay(`${HEADER}frames: 5\n---\n2 .\n# comment\n3 RA\n`);
  assert.deepEqual([...replay.inputs], [0, 0, 24, 24, 24]);
  assert.equal(replay.pad, '3button');
});

test('format and parse round trip', () => {
  const replay = parseReplay(`${HEADER}frames: 6\n---\n1 U\n2 UL\n3 .\n`);
  assert.deepEqual([...parseReplay(formatReplay(replay)).inputs], [...replay.inputs]);
});

test('rejects malformed replays with the line number', () => {
  const cases: Array<[string, RegExp]> = [
    [`${HEADER}frames: 2\n---\n2 Q\n`, /line 6: unknown button 'Q'/],
    [`${HEADER}frames: 2\n---\n2 AR\n`, /in the order/],
    [`${HEADER}frames: 2\n---\n2 RR\n`, /in the order/],
    [`${HEADER}frames: 2\n---\n2 X\n`, /6-button pad/],
    [`${HEADER}frames: 3\n---\n2 R\n`, /body has 2 frames, header says 3/],
    [`${HEADER}frames: 1\n---\n2 R\n`, /more than 1 frames/],
    [`${HEADER}frames: 2\n---\n0 R\n2 R\n`, /expected "<frames> <buttons>"/],
    ['format: sonic3-web-replay/1\npad: 3button\nframes: 1\n---\n1 .\n', /missing header key 'start'/],
    [`${HEADER}frames: 1\n1 .\n`, /expected "key: value"/],
    [`format: other/1\npad: 3button\nstart: x\nframes: 1\n---\n1 .\n`, /format must be/],
  ];
  for (const [text, message] of cases) {
    assert.throws(() => parseReplay(text), message);
  }
});
