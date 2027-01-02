import { ESLint } from 'eslint';

export const runtimePaddingOptions = {
  fix: true,
  fixTypes: ['layout'],
  ruleFilter: ({ ruleId }) => ruleId === '@stylistic/padding-line-between-statements',
} satisfies ESLint.Options;

if (process.argv[1] === import.meta.filename) {
  const eslint = new ESLint(runtimePaddingOptions);
  const results = await eslint.lintFiles(['src/**/*.ts']);
  if (results.some(({ errorCount }) => errorCount > 0)) {
    const formatter = await eslint.loadFormatter();
    console.error(await formatter.format(results));
    process.exitCode = 1;
  } else {
    await ESLint.outputFixes(results);
  }
}
