import { parseDocument, parseItem, rp } from '@qti3-editor/qti-model';
import type { ItemStatus, TestSessionEngine, TestSessionObservation } from './test-session-types';
import type { RpValue } from './types';

/** The test-session engine of `@qti3-editor/qti-model` behind the runner's interface. */
export const qtiModelTestSessionEngine: TestSessionEngine = {
  name: '@qti3-editor/qti-model createTestSession',
  runTestSession(input) {
    const test = parseDocument(input.testXml).root;
    const items = Object.fromEntries(
      Object.entries(input.items).map(([href, xml]) => [href, parseItem(xml).root]),
    );
    const session = rp.createTestSession(test, {
      items,
      seed: input.seed ?? 1,
      ...(input.resolveTemplate ? { resolveTemplate: input.resolveTemplate } : {}),
    });
    const plan = session.items().map((i) => i.identifier);
    const observe = (
      skipped: readonly string[],
      messages: readonly string[],
    ): TestSessionObservation => {
      const records = session.items();
      return {
        position: session.position?.item ?? null,
        state: session.state,
        outcomes: session.outcomes as Record<string, RpValue>,
        skipped,
        items: Object.fromEntries(records.map((r) => [r.identifier, r.status as ItemStatus])),
        attempted: records.filter((r) => r.attempted).map((r) => r.identifier),
        messages,
      };
    };
    const steps = input.steps.map((s) => {
      if (s.action === 'submit') {
        const r = session.submit(s.responses as Record<string, rp.Value>, {
          ...(s.duration === undefined ? {} : { duration: s.duration }),
        });
        return observe(
          [],
          r.messages.map((m) => m.code),
        );
      }
      const nav =
        s.action === 'next'
          ? session.next()
          : s.action === 'goto'
            ? session.goto(s.item)
            : session.finish();
      return observe(
        nav.skipped.map((k) => k.identifier),
        nav.messages.map((m) => m.code),
      );
    });
    return { plan, steps };
  },
};
