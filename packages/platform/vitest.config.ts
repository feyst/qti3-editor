import { availableParallelism } from 'node:os';
import { defineConfig } from 'vitest/config';

/** Files that replace modules or globals (vi.mock, stubGlobal, fake timers): each keeps its own module graph. */
const ISOLATED = ['src/tauri/tauri.test.ts', 'src/tauri/real-deps.test.ts'];

export default defineConfig({
  test: {
    // Local runs share the machine with the author's other work: use at most a quarter of the cores.
    ...(process.env.CI ? {} : { maxWorkers: Math.max(1, Math.floor(availableParallelism() / 4)) }),
    projects: [
      {
        extends: true,
        test: {
          name: 'shared',
          include: ['src/**/*.test.ts'],
          exclude: ISOLATED,
          // One module graph per worker instead of one per file (checked with --sequence.shuffle).
          isolate: false,
        },
      },
      { extends: true, test: { name: 'isolated', include: ISOLATED } },
    ],
  },
});
