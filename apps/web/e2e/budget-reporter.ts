import type {
  FullConfig,
  FullResult,
  Reporter,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';

// The whole suite stays under ten minutes: per browser, the test time of all tests together has a
// ceiling (docs: SNOEIEN, e2e budget). A shard gets its share of it.
// WebKit: the 17 tests take 132 s on a GitHub runner when all pass (2026-12-25), 1.3 minutes on the clock.
const SECONDS: Record<string, number> = { chromium: 600, webkit: 150 };

export default class BudgetReporter implements Reporter {
  private shards = 1;
  private readonly spent = new Map<string, number>();

  onBegin(config: FullConfig): void {
    this.shards = config.shard?.total ?? 1;
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const browser = test.parent.project()?.name ?? '';
    this.spent.set(browser, (this.spent.get(browser) ?? 0) + result.duration);
  }

  onEnd(): Promise<{ status: FullResult['status'] } | undefined> {
    let over = false;
    for (const [browser, ms] of this.spent) {
      const limit = (SECONDS[browser] ?? Infinity) / this.shards;
      if (ms / 1000 <= limit) continue;
      over = true;
      console.error(
        `e2e budget: ${browser} took ${String(Math.round(ms / 1000))} s of test time, the limit of this run is ${String(Math.round(limit))} s. Fold tests together or move them to vitest.`,
      );
    }
    return Promise.resolve(over ? { status: 'failed' } : undefined);
  }
}
