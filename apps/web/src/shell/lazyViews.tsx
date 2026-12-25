/**
 * Heavy screens that most sessions never open are chunks of their own (docs/status.md, Grootte):
 * Try the test, the scoring editor and the catalog dialogs. They load the first time they show;
 * `prefetchWhenIdle` loads them, and the Citolab player and the XML editor, once the app has
 * nothing to do, so that first time is quick as well. Only this file imports them, and only with
 * import(): `lazyViews.test.ts` keeps it that way.
 *
 * A load that fails is tried once more at once; a second failure shows `LoadFailed`, whose Try
 * again starts a new load (React.lazy itself keeps a failed load for good).
 */
import { loadPreviewRenderer } from '@qti3-editor/preview-citolab';
import { lazy, Suspense, useMemo, useState, type ComponentType, type JSX } from 'react';
import { LoadFailed } from './LoadFailed';
import { loadXmlEditor } from './xml/load';

const loaders = {
  test: () => import('./test/TestPreview'),
  scoring: () => import('./scoring/ScoringView'),
  catalog: () => import('./a11y/CatalogDialog'),
  alternatives: () => import('./a11y/AlternativesDialog'),
  materials: () => import('./a11y/MaterialsDialog'),
};

export interface Screen {
  /** Loads the module (and remembers it); rejects when it does not load. */
  readonly get: () => Promise<unknown>;
  /** Forgets the loaded module (tests of the load path). */
  readonly forget: () => void;
}
const screens: Screen[] = [];

/**
 * A component that loads on first use; nothing shows while it loads (a split second, locally).
 * Once loaded (after `prefetchWhenIdle` or `preloadViews`), a new instance renders at once, without
 * Suspense. The choice is made per instance when it mounts, so an open dialog is never remounted.
 * Exported for the tests of the load path; the app uses the screens below.
 */
export function later<P extends object>(
  load: () => Promise<ComponentType<P>>,
  /** Where `preloadViews` and the prefetch find it; a test passes its own list. */
  registry: Screen[] = screens,
): (props: P) => JSX.Element {
  let loaded: ComponentType<P> | undefined;
  const get = (): Promise<ComponentType<P>> => load().then((component) => (loaded = component));
  registry.push({
    get,
    forget: () => {
      loaded = undefined;
    },
  });
  const make = (retry: () => void) =>
    lazy(async () => {
      try {
        return { default: await get().catch(() => get()) };
      } catch {
        const Failed = () => <LoadFailed onRetry={retry} />;
        return { default: Failed as unknown as ComponentType<P> };
      }
    });
  return function Later(props: P) {
    const [Direct] = useState(() => loaded);
    const [attempt, setAttempt] = useState(0);
    const Lazy = useMemo(
      () =>
        make(() => {
          setAttempt((n) => n + 1);
        }),
      // A new attempt is a new lazy component: the failed one keeps its failure.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [attempt],
    );
    const all = props as P & JSX.IntrinsicAttributes;
    if (Direct) return <Direct {...all} />;
    return (
      <Suspense fallback={null}>
        <Lazy key={attempt} {...all} />
      </Suspense>
    );
  };
}

/** Loads every lazy screen now; for tests that open one and look at it straight away. */
export function preloadViews(): Promise<unknown> {
  return Promise.all(screens.map((s) => s.get()));
}

/** Forgets every loaded screen, so a test goes the way of a first open in the app. */
export function forgetViewsForTests(): void {
  for (const s of screens) s.forget();
}

export const TestTab = later(() => loaders.test().then((m) => m.TestTab));
export const ScoringView = later(() => loaders.scoring().then((m) => m.ScoringView));
export const CatalogDialog = later(() => loaders.catalog().then((m) => m.CatalogDialog));
export const AlternativesDialog = later(() =>
  loaders.alternatives().then((m) => m.AlternativesDialog),
);
export const MaterialsDialog = later(() => loaders.materials().then((m) => m.MaterialsDialog));

let prefetched = false;

/**
 * Loads the lazy screens, the XML editor and the Citolab player when the app is idle (or after a
 * few seconds where the browser has no `requestIdleCallback`, as Safari). Once per page; a failed
 * load is tried again when the screen opens.
 */
export function prefetchWhenIdle(win: Window = window): void {
  if (prefetched) return;
  prefetched = true;
  const run = (): void => {
    void loadPreviewRenderer().catch(() => undefined);
    void loadXmlEditor().catch(() => undefined);
    for (const s of screens) void s.get().catch(() => undefined);
  };
  if (typeof win.requestIdleCallback === 'function')
    win.requestIdleCallback(run, { timeout: 10_000 });
  else win.setTimeout(run, 3000);
}
