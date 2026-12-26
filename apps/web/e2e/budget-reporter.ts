import type {
  FullConfig,
  FullResult,
  Reporter,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';

// The whole suite stays under ten minutes: per browser, the test time of all tests together has a
// ceiling (docs: SNOEIEN, e2e budget). A shard gets its share of it.
// WebKit: the same 17 tests took 132 s and 159 s on two GitHub runners (2026-12-25), under 2 minutes on
// the clock; the ceiling leaves room for a slow runner.
const SECONDS: Record<string, number> = { chromium: 600, webkit: 240 };

export default class BudgetReporter implements Reporter {
  private shards = 1;
  private readonly spent = new Map<string, number>();

  onBegin(config: FullConfig): void {
    // The parts of CI (E2E_PART, playwright.config.ts) or Playwright's own --shard.
    this.shards = Number(process.env['E2E_PART']?.split('/')[1] ?? config.shard?.total ?? 1);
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
