// Varredura de uma árvore (ou de uma lista de arquivos) com as regras de rules.ts e a lista de
// exceções aprovadas (allowlist.json: caminho + sha256 + regras + motivo).
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { checkFile, DEFAULT_LIMITS } from './rules.ts';
import type { Finding, Limits, RuleId } from './rules.ts';

export const DEFAULT_ALLOWLIST = 'tools/ip-check/allowlist.json';

// Pastas fora do git (ADR-0019, regra 8) ou que nunca entram na varredura.
const SKIPPED_DIRS = new Set(['.git', 'node_modules', '.scratch', '.maestri', 'dist']);

export interface AllowlistEntry {
  readonly path: string;
  readonly sha256: string;
  readonly rules: readonly RuleId[];
  readonly reason: string;
  readonly approvedBy: string;
  readonly date: string;
}

export interface ScanOptions {
  readonly root: string;
  // Caminhos relativos à raiz; ausente = árvore inteira.
  readonly files?: readonly string[] | undefined;
  readonly allowlist?: readonly AllowlistEntry[] | undefined;
  readonly limits?: Limits | undefined;
}

export interface ScanResult {
  readonly scanned: number;
  readonly findings: readonly Finding[];
  readonly allowed: readonly Finding[];
  // Entradas da allowlist que não cobriram nenhum achado (arquivo mudou ou saiu).
  readonly unusedAllowlist: readonly string[];
}

function toPosix(path: string): string {
  return path.split(sep).join('/');
}

export function listTree(root: string): string[] {
  const files: string[] = [];
  const pending: string[] = [root];
  while (pending.length > 0) {
    const dir = pending.pop();
    if (dir === undefined) break;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIPPED_DIRS.has(entry.name)) pending.push(full);
      } else if (entry.isFile()) {
        files.push(toPosix(relative(root, full)));
      }
      // Links simbólicos não são seguidos: o git guarda só o destino, não o conteúdo.
    }
  }
  return files.sort();
}

export function loadAllowlist(file: string): AllowlistEntry[] {
  if (!existsSync(file)) return [];
  const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
  const entries = (parsed as { entries?: unknown }).entries;
  if (!Array.isArray(entries)) {
    throw new Error(`${file}: expected an "entries" array`);
  }
  return entries.map((raw: unknown, index: number) => {
    const entry = raw as Record<string, unknown>;
    for (const field of ['path', 'sha256', 'reason', 'approvedBy', 'date']) {
      if (typeof entry[field] !== 'string' || entry[field] === '') {
        throw new Error(`${file}: entry ${index} needs a non-empty "${field}"`);
      }
    }
    if (!Array.isArray(entry['rules']) || entry['rules'].length === 0) {
      throw new Error(`${file}: entry ${index} needs a non-empty "rules" array`);
    }
    return entry as unknown as AllowlistEntry;
  });
}

export function scan(options: ScanOptions): ScanResult {
  const limits = options.limits ?? DEFAULT_LIMITS;
  const allowlist = options.allowlist ?? [];
  const paths = options.files ?? listTree(options.root);
  const findings: Finding[] = [];
  const allowed: Finding[] = [];
  const usedEntries = new Set<AllowlistEntry>();

  for (const path of paths) {
    const full = join(options.root, path);
    if (!existsSync(full) || !lstatSync(full).isFile()) {
      throw new Error(`${path}: not a regular file under ${options.root}`);
    }
    const bytes = readFileSync(full);
    const fileFindings = checkFile({ path: toPosix(path), bytes }, limits);
    if (fileFindings.length === 0) continue;
    const digest = createHash('sha256').update(bytes).digest('hex');
    for (const finding of fileFindings) {
      const entry = allowlist.find(
        (candidate) => candidate.path === finding.path && candidate.sha256 === digest && candidate.rules.includes(finding.rule),
      );
      if (entry === undefined) {
        findings.push(finding);
      } else {
        usedEntries.add(entry);
        allowed.push(finding);
      }
    }
  }

  return {
    scanned: paths.length,
    findings,
    allowed,
    unusedAllowlist: allowlist.filter((entry) => !usedEntries.has(entry)).map((entry) => entry.path),
  };
}
