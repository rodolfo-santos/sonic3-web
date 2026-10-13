// Regra 4 do Anexo A (docs/KICKOFF.md): nenhum binário nativo nas dependências sem pedido próprio
// ao Rodolfo. Procura módulos nativos, executáveis e WebAssembly dentro de node_modules; cada
// binário aceito precisa de entrada em allowed-binaries.json com caminho e sha256.
// Uso: node tools/deps-check/native-binaries.ts [diretório] [--allowlist arquivo]
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, openSync, readSync, closeSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { argv, exit } from 'node:process';

export interface NativeFinding {
  readonly path: string;
  readonly kind: string;
}

export interface AllowedBinary {
  readonly path: string;
  readonly sha256: string;
  readonly kind: string;
  readonly reason: string;
  readonly approvedBy: string;
  readonly date: string;
}

export const DEFAULT_ALLOWLIST = 'tools/deps-check/allowed-binaries.json';

// Código de máquina de verdade: só entra com aprovação do Rodolfo (Anexo A, regra 4).
const NATIVE_KINDS = new Set(['node-addon', 'shared-library', 'windows-binary', 'elf', 'mach-o', 'mach-o-universal']);

const NATIVE_EXTENSIONS = new Map<string, string>([
  ['.node', 'node-addon'],
  ['.so', 'shared-library'],
  ['.dylib', 'shared-library'],
  ['.dll', 'windows-binary'],
  ['.exe', 'windows-binary'],
  ['.wasm', 'webassembly'],
]);

const MAGIC: ReadonlyArray<{ readonly bytes: readonly number[]; readonly kind: string }> = [
  { bytes: [0x7f, 0x45, 0x4c, 0x46], kind: 'elf' },
  { bytes: [0xfe, 0xed, 0xfa, 0xce], kind: 'mach-o' },
  { bytes: [0xfe, 0xed, 0xfa, 0xcf], kind: 'mach-o' },
  { bytes: [0xce, 0xfa, 0xed, 0xfe], kind: 'mach-o' },
  { bytes: [0xcf, 0xfa, 0xed, 0xfe], kind: 'mach-o' },
  { bytes: [0xca, 0xfe, 0xba, 0xbe], kind: 'mach-o-universal' },
  { bytes: [0x00, 0x61, 0x73, 0x6d], kind: 'webassembly' },
];

function readHead(path: string): Uint8Array {
  const head = new Uint8Array(4);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, head, 0, head.length, 0);
  } finally {
    closeSync(fd);
  }
  return head;
}

function magicKind(head: Uint8Array): string | undefined {
  for (const entry of MAGIC) {
    if (entry.bytes.every((value, index) => head[index] === value)) {
      return entry.kind;
    }
  }
  return undefined;
}

// Não segue links simbólicos: o pnpm liga node_modules/<pacote> a node_modules/.pnpm/, que é
// percorrido diretamente.
export function findNativeBinaries(root: string): NativeFinding[] {
  const findings: NativeFinding[] = [];
  const pending: string[] = [root];
  while (pending.length > 0) {
    const dir = pending.pop();
    if (dir === undefined) break;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        pending.push(full);
        continue;
      }
      if (!entry.isFile()) continue;
      const byExtension = NATIVE_EXTENSIONS.get(extname(entry.name).toLowerCase());
      const kind = byExtension ?? (lstatSync(full).size >= 4 ? magicKind(readHead(full)) : undefined);
      if (kind !== undefined) {
        findings.push({ path: relative(root, full), kind });
      }
    }
  }
  return findings.sort((a, b) => a.path.localeCompare(b.path));
}

export function loadAllowlist(file: string): AllowedBinary[] {
  if (!existsSync(file)) return [];
  const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
  const entries = (parsed as { entries?: unknown }).entries;
  if (!Array.isArray(entries)) {
    throw new Error(`${file}: expected an "entries" array`);
  }
  return entries.map((raw: unknown, index: number) => {
    const entry = raw as Record<string, unknown>;
    for (const field of ['path', 'sha256', 'kind', 'reason', 'approvedBy', 'date']) {
      if (typeof entry[field] !== 'string' || entry[field] === '') {
        throw new Error(`${file}: entry ${index} needs a non-empty "${field}"`);
      }
    }
    if (NATIVE_KINDS.has(entry['kind'] as string) && entry['approvedBy'] !== 'Rodolfo') {
      throw new Error(`${file}: entry ${index} is native code and must be approved by Rodolfo`);
    }
    return entry as unknown as AllowedBinary;
  });
}

function sha256(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

// Devolve só o que não está coberto por uma entrada com o mesmo caminho, tipo e sha256.
export function unapproved(root: string, findings: readonly NativeFinding[], allowlist: readonly AllowedBinary[]): NativeFinding[] {
  return findings.filter((finding) => {
    const entry = allowlist.find((candidate) => candidate.path === finding.path && candidate.kind === finding.kind);
    return entry === undefined || entry.sha256 !== sha256(join(root, finding.path));
  });
}

export function parseArgs(args: readonly string[]): { readonly root: string; readonly allowlist: string } {
  let root: string | undefined;
  let allowlist = DEFAULT_ALLOWLIST;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--allowlist') {
      const value = args[index + 1];
      if (value === undefined) throw new Error('--allowlist needs a file');
      allowlist = value;
      index += 1;
    } else if (arg !== undefined && root === undefined) {
      root = arg;
    } else {
      throw new Error(`unexpected argument ${String(arg)}`);
    }
  }
  return { root: root ?? 'node_modules', allowlist };
}

function main(): void {
  let root: string;
  let allowlistFile: string;
  try {
    ({ root, allowlist: allowlistFile } = parseArgs(argv.slice(2)));
  } catch (error) {
    console.error(`native-binaries: ${error instanceof Error ? error.message : String(error)}`);
    exit(2);
  }
  const found = findNativeBinaries(root);
  const blocked = unapproved(root, found, loadAllowlist(allowlistFile));
  for (const finding of found) {
    const status = blocked.includes(finding) ? 'BLOCK' : 'ALLOWED';
    console.log(`${status} ${finding.kind} ${finding.path}`);
  }
  console.log(`native-binaries: ${found.length} binary file(s) under ${root}, ${blocked.length} not approved`);
  exit(blocked.length === 0 ? 0 : 1);
}

if (import.meta.main) {
  main();
}
