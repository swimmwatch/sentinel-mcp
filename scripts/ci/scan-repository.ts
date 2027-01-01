import process from 'node:process';
import { scanRepository } from '#scripts/ci/repository-scan';

const controller = new AbortController();
const stop = () => controller.abort();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
try {
  const { status, stdout, stderr } = await scanRepository(process.cwd(), controller.signal);
  process.stdout.write(stdout);
  process.stderr.write(stderr);
  process.exitCode = status;
} finally {
  process.off('SIGTERM', stop);
  process.off('SIGINT', stop);
}
