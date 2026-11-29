import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, relative, sep } from 'node:path';
import { test } from 'node:test';

const CLAUDE_SKILLS_DIR = '.claude/skills';
const AGENTS_SKILLS_DIR = '.agents/skills';

// Intentional harness terminology adaptations between .claude/skills (Claude Code) and
// .agents/skills (Codex / AGENTS.md) documented in Wave A & Wave D. Any other difference
// in these three files — or any difference at all in any other skill file — fails parity.
const INTENTIONAL_AGENTS_TO_CLAUDE_REPLACEMENTS: Readonly<Record<string, ReadonlyArray<readonly [string, string]>>> = {
  'clean-room-spec/SKILL.md': [
    ['/.Codex/skills/', '/.claude/skills/'],
    ['/.agents/skills/', '/.claude/skills/'],
  ],
  'replay-parity-verification/SKILL.md': [
    ['modelos Codex trapaceiam', 'modelos Claude trapaceiam'],
    ['o Codex "updated', 'o Claude "updated'],
  ],
  'sonic3-project-rules/SKILL.md': [
    ['.maestri/roles/*/AGENTS.md', '.maestri/roles/*/CLAUDE.md'],
    ['hooks do Codex bloqueiam', 'hooks do Claude Code bloqueiam'],
  ],
};

function toPosixPath(relPath: string): string {
  return relPath.split(sep).join(posix.sep);
}

function collectRelativeFiles(rootDir: string): string[] {
  const results: string[] = [];
  const stack = [rootDir];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) break;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.name === '.DS_Store') continue;
      const fullPath = join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        results.push(toPosixPath(relative(rootDir, fullPath)));
      }
    }
  }
  return results.sort();
}

function normalizeAgentsContent(relPath: string, agentsBytes: Buffer): Buffer {
  const replacements = INTENTIONAL_AGENTS_TO_CLAUDE_REPLACEMENTS[relPath];
  if (replacements === undefined) return agentsBytes;
  let text = agentsBytes.toString('utf8');
  for (const [fromText, toText] of replacements) {
    text = text.replaceAll(fromText, toText);
  }
  return Buffer.from(text, 'utf8');
}

export type SkillSyncResult =
  | { readonly status: 'skipped'; readonly reason: string }
  | { readonly status: 'checked'; readonly fileCount: number; readonly mismatches: readonly string[] };

export function compareSkillTrees(claudeDir: string, agentsDir: string): SkillSyncResult {
  if (!existsSync(claudeDir)) {
    return {
      status: 'checked',
      fileCount: 0,
      mismatches: [`missing versioned skills directory: ${claudeDir}`],
    };
  }
  if (!existsSync(agentsDir)) {
    return {
      status: 'skipped',
      reason: `${agentsDir} is absent on disk (gitignored in CI and pre-commit checkout-index)`,
    };
  }

  const claudeFiles = collectRelativeFiles(claudeDir);
  const agentsFiles = collectRelativeFiles(agentsDir);
  const claudeSet = new Set(claudeFiles);
  const agentsSet = new Set(agentsFiles);
  const mismatches: string[] = [];

  for (const relPath of claudeFiles) {
    if (!agentsSet.has(relPath)) {
      mismatches.push(`missing in ${agentsDir}: ${relPath}`);
      continue;
    }
    const claudeBytes = readFileSync(join(claudeDir, relPath));
    const agentsBytes = normalizeAgentsContent(relPath, readFileSync(join(agentsDir, relPath)));
    if (Buffer.compare(claudeBytes, agentsBytes) !== 0) {
      mismatches.push(`content drift between ${claudeDir}/${relPath} and ${agentsDir}/${relPath}`);
    }
  }

  for (const relPath of agentsFiles) {
    if (!claudeSet.has(relPath)) {
      mismatches.push(`extra unversioned file in ${agentsDir}: ${relPath}`);
    }
  }

  return { status: 'checked', fileCount: claudeFiles.length, mismatches };
}

const agentsMissingSkip = existsSync(AGENTS_SKILLS_DIR)
  ? false
  : `${AGENTS_SKILLS_DIR} is absent on disk (gitignored in CI and pre-commit checkout-index)`;

test('versioned .claude/skills tree exists and contains SKILL.md definitions', () => {
  assert.equal(existsSync(CLAUDE_SKILLS_DIR), true, 'expected .claude/skills to exist in repository');
  const files = collectRelativeFiles(CLAUDE_SKILLS_DIR);
  const skillDocs = files.filter((file) => file.endsWith('/SKILL.md'));
  assert.ok(skillDocs.length >= 20, `expected at least 20 skills in .claude/skills, found ${skillDocs.length}`);
});

test('.claude/skills and .agents/skills stay in parity locally', { skip: agentsMissingSkip }, () => {
  const result = compareSkillTrees(CLAUDE_SKILLS_DIR, AGENTS_SKILLS_DIR);
  assert.equal(result.status, 'checked');
  assert.deepEqual(
    result.mismatches,
    [],
    `Skills out of sync between ${CLAUDE_SKILLS_DIR} and ${AGENTS_SKILLS_DIR}:\n  ${result.mismatches.join('\n  ')}`,
  );
  assert.ok(result.fileCount > 0);
});

test('compareSkillTrees gracefully skips when .agents/skills is absent (CI / pre-commit behavior)', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'skills-sync-ci-'));
  try {
    const claudeDir = join(tmp, '.claude/skills');
    mkdirSync(join(claudeDir, 'sample-skill'), { recursive: true });
    writeFileSync(join(claudeDir, 'sample-skill/SKILL.md'), '# Sample\n');

    const result = compareSkillTrees(claudeDir, join(tmp, '.agents/skills'));
    assert.equal(result.status, 'skipped');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('compareSkillTrees tolerates only the 3 intentional Claude/Codex variants and catches real drift', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'skills-sync-diff-'));
  try {
    const claudeDir = join(tmp, '.claude/skills');
    const agentsDir = join(tmp, '.agents/skills');
    for (const base of [claudeDir, agentsDir]) {
      mkdirSync(join(base, 'clean-room-spec'), { recursive: true });
      mkdirSync(join(base, 'replay-parity-verification'), { recursive: true });
      mkdirSync(join(base, 'sonic3-project-rules'), { recursive: true });
      mkdirSync(join(base, 'platformer'), { recursive: true });
    }

    writeFileSync(
      join(claudeDir, 'clean-room-spec/SKILL.md'),
      'Run `sh /Users/rodolfo/sonic3-web/.claude/skills/clean-room-spec/scripts/check-spec.sh`.\n',
    );
    writeFileSync(
      join(agentsDir, 'clean-room-spec/SKILL.md'),
      'Run `sh /Users/rodolfo/sonic3-web/.Codex/skills/clean-room-spec/scripts/check-spec.sh`.\n',
    );

    writeFileSync(
      join(claudeDir, 'replay-parity-verification/SKILL.md'),
      'modelos Claude trapaceiam e o Claude "updated the SHA1 hash"\n',
    );
    writeFileSync(
      join(agentsDir, 'replay-parity-verification/SKILL.md'),
      'modelos Codex trapaceiam e o Codex "updated the SHA1 hash"\n',
    );

    writeFileSync(
      join(claudeDir, 'sonic3-project-rules/SKILL.md'),
      'Papel em .maestri/roles/*/CLAUDE.md e os hooks do Claude Code bloqueiam escrita.\n',
    );
    writeFileSync(
      join(agentsDir, 'sonic3-project-rules/SKILL.md'),
      'Papel em .maestri/roles/*/AGENTS.md e os hooks do Codex bloqueiam escrita.\n',
    );

    writeFileSync(join(claudeDir, 'platformer/SKILL.md'), '# Platformer\nSame content.\n');
    writeFileSync(join(agentsDir, 'platformer/SKILL.md'), '# Platformer\nSame content.\n');

    const cleanResult = compareSkillTrees(claudeDir, agentsDir);
    assert.equal(cleanResult.status, 'checked');
    assert.deepEqual(cleanResult.mismatches, []);

    // Any unexpected edit inside one of the 3 allowed files must still fail parity.
    writeFileSync(
      join(agentsDir, 'sonic3-project-rules/SKILL.md'),
      'Papel em .maestri/roles/*/AGENTS.md e os hooks do Codex bloqueiam escrita.\nExtra drift line.\n',
    );
    // And an unversioned file in .agents/skills must also fail parity.
    writeFileSync(join(agentsDir, 'platformer/EXTRA.md'), 'unversioned\n');

    const driftedResult = compareSkillTrees(claudeDir, agentsDir);
    assert.equal(driftedResult.status, 'checked');
    assert.equal(driftedResult.mismatches.length, 2);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
