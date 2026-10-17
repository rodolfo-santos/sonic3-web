// Política dos workflows do GitHub Actions (V7; ADR-0021, decisão 3), conferida no comando único:
// gatilhos só push na main e sob demanda; permissão só de leitura do conteúdo; sem segredos; ação de
// terceiros fixada por SHA de commit; tempo máximo em todo job; checkout sem guardar credencial; o job
// roda o comando único. Leitura por linhas e indentação: os workflows do projeto são simples.
// Uso no container: node tools/ci/workflow-policy.ts [pasta]   (padrão: .github/workflows)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit } from 'node:process';

const ALLOWED_TRIGGERS = new Set(['push', 'workflow_dispatch']);

interface Line {
  readonly number: number;
  readonly indent: number;
  readonly text: string;
}

function meaningfulLines(text: string): Line[] {
  return text
    .split('\n')
    .map((raw, index) => ({ number: index + 1, indent: raw.length - raw.trimStart().length, text: raw.trim() }))
    .filter((line) => line.text !== '' && !line.text.startsWith('#'));
}

// Linhas do bloco de uma chave do nível de cima (indentação 0).
function topBlock(lines: readonly Line[], key: string): Line[] | undefined {
  const start = lines.findIndex((line) => line.indent === 0 && (line.text === `${key}:` || line.text.startsWith(`${key}: `)));
  if (start < 0) return undefined;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.indent === 0);
  return end < 0 ? rest : rest.slice(0, end);
}

export function checkWorkflow(text: string): string[] {
  const problems: string[] = [];
  const lines = meaningfulLines(text);

  const on = topBlock(lines, 'on');
  if (on === undefined) problems.push('missing "on:"');
  else {
    const childIndent = Math.min(...on.map((line) => line.indent));
    const triggers = on.filter((line) => line.indent === childIndent).map((line) => line.text.replace(/:.*$/, ''));
    for (const trigger of triggers) {
      if (!ALLOWED_TRIGGERS.has(trigger)) problems.push(`trigger "${trigger}" is not allowed (only push to main and workflow_dispatch)`);
    }
    const pushIndex = on.findIndex((line) => line.indent === childIndent && line.text === 'push:');
    const afterPush = pushIndex < 0 ? [] : on.slice(pushIndex + 1);
    const pushEnd = afterPush.findIndex((line) => line.indent <= childIndent);
    const pushBody = pushEnd < 0 ? afterPush : afterPush.slice(0, pushEnd);
    if (pushBody.length !== 1 || pushBody[0]?.text !== 'branches: [main]') {
      problems.push('push must be limited to "branches: [main]"');
    }
    if (!triggers.includes('workflow_dispatch')) problems.push('missing workflow_dispatch (run on demand)');
  }

  const permissions = topBlock(lines, 'permissions');
  if (permissions === undefined || permissions.length !== 1 || permissions[0]?.text !== 'contents: read') {
    problems.push('top-level permissions must be exactly "contents: read"');
  }
  for (const line of lines) {
    if (/permissions:\s*(write-all|read-all)|:\s*write\b/.test(line.text)) problems.push(`line ${line.number}: write or blanket permission`);
    if (/secrets[.:[]|secrets: inherit/.test(line.text)) problems.push(`line ${line.number}: secrets are not allowed`);
    const uses = /^-?\s*uses:\s*(\S+)/.exec(line.text);
    if (uses !== null && !/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/.test(uses[1] ?? '')) {
      problems.push(`line ${line.number}: action must be pinned to a 40-character commit SHA`);
    }
  }

  const jobs = topBlock(lines, 'jobs');
  if (jobs === undefined || jobs.length === 0) problems.push('missing "jobs:"');
  else {
    const jobIndent = Math.min(...jobs.map((line) => line.indent));
    jobs.forEach((line, index) => {
      if (line.indent !== jobIndent) return;
      const next = jobs.slice(index + 1).findIndex((candidate) => candidate.indent === jobIndent);
      const body = next < 0 ? jobs.slice(index + 1) : jobs.slice(index + 1, index + 1 + next);
      const name = line.text.replace(/:$/, '');
      if (!body.some((entry) => entry.indent === jobIndent + 2 && /^timeout-minutes: \d+$/.test(entry.text))) {
        problems.push(`job "${name}" needs timeout-minutes`);
      }
      const stepStarts = body.map((entry, stepIndex) => entry.text.startsWith('- ') ? stepIndex : -1).filter((stepIndex) => stepIndex >= 0);
      for (const [stepNumber, start] of stepStarts.entries()) {
        const step = body.slice(start, stepStarts[stepNumber + 1]);
        const checkout = step.find((entry) => /^-?\s*uses: actions\/checkout@/.test(entry.text));
        if (checkout === undefined) continue;
        const stepIndent = body[start]?.indent ?? 0;
        const withIndex = step.findIndex((entry) => entry.indent === stepIndent + 2 && entry.text === 'with:');
        const afterWith = withIndex < 0 ? [] : step.slice(withIndex + 1);
        const withEnd = afterWith.findIndex((entry) => entry.indent <= stepIndent + 2);
        const inputs = withEnd < 0 ? afterWith : afterWith.slice(0, withEnd);
        if (!inputs.some((entry) => entry.indent === stepIndent + 4 && entry.text === 'persist-credentials: false')) {
          problems.push(`job "${name}" must check out with persist-credentials: false on its checkout step`);
        }
      }
    });
  }
  if (!lines.some((line) => /^-?\s*run: sh tools\/check\/check\.sh$/.test(line.text))) {
    problems.push('the workflow must run the single check command (sh tools/check/check.sh)');
  }
  return problems;
}

function main(): number {
  const dir = argv[2] ?? '.github/workflows';
  let files: string[];
  try {
    files = readdirSync(dir).filter((name) => name.endsWith('.yml') || name.endsWith('.yaml'));
  } catch {
    console.error(`workflow-policy: cannot read ${dir}`);
    return 2;
  }
  let total = 0;
  for (const file of files) {
    for (const problem of checkWorkflow(readFileSync(join(dir, file), 'utf8'))) {
      console.log(`BLOCK workflow-policy ${join(dir, file)} ${problem}`);
      total += 1;
    }
  }
  console.log(`workflow-policy: ${files.length} workflow(s), ${total} problem(s)`);
  return files.length > 0 && total === 0 ? 0 : 1;
}

if (import.meta.main) {
  exit(main());
}
