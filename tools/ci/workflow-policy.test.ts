import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkWorkflow } from './workflow-policy.ts';

const REAL = readFileSync('.github/workflows/check.yml', 'utf8');

test('the project workflow follows ADR-0021, decision 3', () => {
  assert.deepEqual(checkWorkflow(REAL), []);
});

test('each policy break is reported', () => {
  const cases: Array<[string, string, RegExp]> = [
    ['unpinned action', REAL.replace(/checkout@[0-9a-f]{40}/, 'checkout@v7'), /pinned to a 40-character commit SHA/],
    ['write permission', REAL.replace('contents: read', 'contents: write'), /write or blanket permission|exactly "contents: read"/],
    ['extra permission', REAL.replace('  contents: read\n', '  contents: read\n  id-token: write\n'), /exactly "contents: read"/],
    ['secret', REAL.replace('run: sh tools/check/check.sh', 'run: sh tools/check/check.sh ${{ secrets.TOKEN }}'), /secrets are not allowed/],
    ['pull_request_target trigger', REAL.replace('  workflow_dispatch:\n', '  workflow_dispatch:\n  pull_request_target:\n'), /trigger "pull_request_target" is not allowed/],
    ['push to any branch', REAL.replace('    branches: [main]\n', ''), /limited to "branches: \[main\]"/],
    ['no manual run', REAL.replace('  workflow_dispatch:\n', ''), /missing workflow_dispatch/],
    ['no timeout', REAL.replace('    timeout-minutes: 30\n', ''), /needs timeout-minutes/],
    ['credentials kept', REAL.replace('          persist-credentials: false\n', ''), /persist-credentials: false/],
    ['other command', REAL.replace('run: sh tools/check/check.sh', 'run: echo ok'), /must run the single check command/],
  ];
  for (const [name, workflow, message] of cases) {
    assert.notEqual(workflow, REAL, `${name}: the injection changed nothing`);
    const problems = checkWorkflow(workflow);
    assert.ok(problems.some((problem) => message.test(problem)), `${name}: ${JSON.stringify(problems)}`);
  }
});

test('push filters are checked in the push block and cannot also enable tags', () => {
  const tagged = REAL.replace('    branches: [main]\n', '    branches: [main]\n    tags: ["*"]\n');
  assert.ok(checkWorkflow(tagged).some((problem) => /push must be limited/.test(problem)));
  const misplaced = REAL.replace('    branches: [main]\n', '').replace('  workflow_dispatch:\n', '  workflow_dispatch:\n    branches: [main]\n');
  assert.ok(checkWorkflow(misplaced).some((problem) => /push must be limited/.test(problem)));
});

test('checkout credentials must be disabled on that checkout step', () => {
  const unrelated = REAL.replace('          persist-credentials: false\n', '').replace('        run: sh tools/check/check.sh', '        with:\n          persist-credentials: false\n        run: sh tools/check/check.sh');
  assert.ok(checkWorkflow(unrelated).some((problem) => /persist-credentials: false/.test(problem)));
});
