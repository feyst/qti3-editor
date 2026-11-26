import { it } from 'vitest';

// Run by src/worker-crash.test.ts in a separate vitest: a worker that dies of a signal.
it('kills its own worker', () => {
  process.kill(process.pid, 'SIGSEGV');
});
