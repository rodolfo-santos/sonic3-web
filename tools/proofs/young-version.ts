// Escolhe, na hora da prova, uma versão estável de um pacote já aprovado (devDependencies) publicada
// há menos de 13 dias, para provar que a idade mínima de 14 dias do pnpm recusa a instalação.
// Uma versão fixa no script envelhece e deixa de servir (aconteceu com eslint 10.12.0).
// Imprime "nome@versão" e sai com 0; sai com 1 se nenhum pacote tiver versão nova o bastante.
// Só lê metadados do registro (npm view), sem baixar pacote. Roda no container dev.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { exit } from 'node:process';

const MAX_AGE_DAYS = 13;

export function youngVersions(times: Readonly<Record<string, string>>, now: number, maxAgeDays: number): string[] {
  const limit = now - maxAgeDays * 24 * 60 * 60 * 1000;
  return Object.entries(times)
    .filter(([version, date]) => version !== 'created' && version !== 'modified' && !version.includes('-') && Date.parse(date) > limit)
    .sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]))
    .map(([version]) => version);
}

function main(): number {
  const manifest = JSON.parse(readFileSync('/workspace/package.json', 'utf8')) as { devDependencies: Record<string, string> };
  for (const name of Object.keys(manifest.devDependencies)) {
    const times = JSON.parse(execFileSync('npm', ['view', name, 'time', '--json'], { encoding: 'utf8' })) as Record<string, string>;
    const [version] = youngVersions(times, Date.now(), MAX_AGE_DAYS);
    if (version !== undefined) {
      console.error(`young-version: ${name}@${version} published ${times[version] ?? '?'}`);
      console.log(`${name}@${version}`);
      return 0;
    }
  }
  console.error(`young-version: no approved package has a stable version younger than ${MAX_AGE_DAYS} days`);
  return 1;
}

if (import.meta.main) {
  exit(main());
}
