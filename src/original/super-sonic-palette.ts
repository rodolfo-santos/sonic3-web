// ROM layout and timing: docs/specs/player/super-sonic-transformation.md.
export interface SuperSonicPalettes {
  readonly surface: Uint16Array;
  readonly water: Uint16Array;
}

export function readSuperSonicPalettes(rom: Uint8Array): SuperSonicPalettes {
  const data = new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
  function readSteps(base: number): Uint16Array {
    // Six transition steps and three pulse steps, each with three big-endian CRAM words.
    return Uint16Array.from({ length: 9 * 3 }, (_, word) => data.getUint16(base + word * 2));
  }
  return { surface: readSteps(0x00398e), water: readSteps(0x0039ca) };
}
