// Extrai, em ordem, os blocos de código ```ts de um arquivo Markdown para arquivos numa pasta.
// Uso: node tools/proofs/extract-code-blocks.ts <arquivo.md> <pasta> <nome1.ts> [nome2.ts ...]
// O n-ésimo bloco ```ts vai para o n-ésimo nome; sobra de blocos ou de nomes é erro.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit } from 'node:process';

export function extractTsBlocks(markdown: string): string[] {
  const blocks: string[] = [];
  let current: string[] | undefined;
  for (const line of markdown.split('\n')) {
    if (current === undefined && line === '```ts') {
      current = [];
    } else if (current !== undefined && line === '```') {
      blocks.push(`${current.join('\n')}\n`);
      current = undefined;
    } else if (current !== undefined) {
      current.push(line);
    }
  }
  return blocks;
}

function main(): number {
  const [markdownFile, outDir, ...names] = argv.slice(2);
  if (markdownFile === undefined || outDir === undefined || names.length === 0) {
    console.error('usage: extract-code-blocks.ts <file.md> <dir> <name.ts>...');
    return 2;
  }
  const blocks = extractTsBlocks(readFileSync(markdownFile, 'utf8'));
  if (blocks.length !== names.length) {
    console.error(`extract-code-blocks: ${blocks.length} ts block(s) found, ${names.length} name(s) given`);
    return 1;
  }
  mkdirSync(outDir, { recursive: true });
  names.forEach((name, index) => writeFileSync(join(outDir, name), blocks[index] ?? ''));
  console.log(`extract-code-blocks: wrote ${names.join(', ')} to ${outDir}`);
  return 0;
}

if (import.meta.main) {
  exit(main());
}
