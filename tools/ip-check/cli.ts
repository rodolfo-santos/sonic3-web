// Checagem de propriedade intelectual (V1). Saída: 0 sem achados, 1 com achados, 2 erro de uso.
// Uso: node tools/ip-check/cli.ts [--root DIR] [--allowlist FILE] [--] [arquivos relativos a DIR...]
// Sem arquivos, varre a árvore inteira de DIR (padrão: diretório atual). A allowlist padrão é a
// da própria árvore varrida (DIR/tools/ip-check/allowlist.json).
import { join, resolve } from 'node:path';
import { argv, cwd, exit } from 'node:process';
import { DEFAULT_ALLOWLIST, loadAllowlist, scan } from './scan.ts';

interface CliArgs {
  readonly root: string;
  readonly allowlist: string | undefined;
  readonly files: readonly string[] | undefined;
}

function parseArgs(args: readonly string[]): CliArgs {
  let root = cwd();
  let allowlist: string | undefined;
  const files: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--') {
      files.push(...args.slice(index + 1));
      break;
    }
    if (arg === '--root' || arg === '--allowlist') {
      const value = args[index + 1];
      if (value === undefined) throw new Error(`${arg} needs a value`);
      if (arg === '--root') root = resolve(value);
      else allowlist = resolve(value);
      index += 1;
    } else if (arg !== undefined && arg.startsWith('--')) {
      throw new Error(`unknown option ${arg}`);
    } else if (arg !== undefined) {
      files.push(arg);
    }
  }
  return { root, allowlist, files: files.length > 0 ? files : undefined };
}

function main(): number {
  let result;
  try {
    const args = parseArgs(argv.slice(2));
    const allowlist = loadAllowlist(args.allowlist ?? join(args.root, DEFAULT_ALLOWLIST));
    result = scan({ root: args.root, files: args.files, allowlist });
  } catch (error) {
    console.error(`ip-check: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
  // Só regra, caminho e linha: nunca o conteúdo do arquivo.
  for (const finding of result.findings) {
    const where = finding.line === undefined ? finding.path : `${finding.path}:${finding.line}`;
    console.log(`BLOCK ${finding.rule} ${where} - ${finding.message}`);
  }
  for (const finding of result.allowed) {
    console.log(`ALLOWED ${finding.rule} ${finding.path} - approved in allowlist`);
  }
  for (const path of result.unusedAllowlist) {
    console.log(`WARN allowlist entry not used (file changed or removed): ${path}`);
  }
  console.log(`ip-check: ${result.scanned} file(s) scanned, ${result.findings.length} blocked, ${result.allowed.length} allowed`);
  return result.findings.length === 0 ? 0 : 1;
}

exit(main());
