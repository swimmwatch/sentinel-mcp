import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const workflow = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');

test('requires a passing repository scan in pull request CI', () => {
  const sections = workflow.split(/^ {2}(?=\w+:$)/mu);
  const repository = sections.find((section) => section.startsWith('repository:\n'));
  const required = sections.find((section) => section.startsWith('required:\n'));

  expect(workflow).toMatch(/^on: pull_request$/mu);
  expect(workflow).toContain('\npermissions:\n  contents: read\n\n');
  expect(repository).toContain('\n      - run: npm run scan:repository\n');
  expect(repository).not.toContain('continue-on-error:');
  expect(required).toContain('\n    if: always()\n    needs: [check, repository]\n');
  expect(required).toContain("needs.repository.result != 'success'");
  expect(required).toContain('\n        run: exit 1\n');
});
