import { computedMaxScore, testOutline } from '@qti3-editor/editor';
import { cp, getAttribute, isElement, parseItem, type XmlElement } from '@qti3-editor/qti-model';
import { useCallback } from 'react';
import { useShell } from '../context';
import { itemName } from '../documentTitle';
import { useLiveFiles } from '../package/usePackageEdit';
import type { Doc } from '../store';
import { tt, type TestTextKey } from './texts';
import { useTestStore, type TestDocState } from './state';

export interface ItemInfo {
  readonly identifier: string;
  readonly title: string;
  /**
   * Highest score: SCORE's `normal-maximum`, else MAXSCORE's default, else what the editor
   * computes from the questions (a response processing template has no MAXSCORE, ADR 0029 §3);
   * `undefined` when unknown.
   */
  readonly points: number | undefined;
  /** The shared texts the item uses (`qti-assessment-stimulus-ref`), by title, else by file name. */
  readonly stimuli: readonly string[];
}

const outcome = (root: XmlElement, id: string) =>
  root.children.find(
    (c): c is XmlElement =>
      isElement(c) && c.name === 'qti-outcome-declaration' && getAttribute(c, 'identifier') === id,
  );

function defaultNumber(decl: XmlElement | undefined): number | undefined {
  const dv = decl?.children.find(
    (c): c is XmlElement => isElement(c) && c.name === 'qti-default-value',
  );
  const v = dv?.children.find((c): c is XmlElement => isElement(c) && c.name === 'qti-value');
  const text = v?.children.map((c) => (c.kind === 'text' ? c.value : '')).join('') ?? '';
  const n = Number(text.trim());
  return text.trim() && Number.isFinite(n) ? n : undefined;
}

/** The shared texts an item refers to, each by its title, else by the name of its file. */
export function stimulusTitlesOf(root: XmlElement): string[] {
  return root.children
    .filter((c): c is XmlElement => isElement(c) && c.name === 'qti-assessment-stimulus-ref')
    .map(
      (c) =>
        getAttribute(c, 'title')?.trim() ||
        (getAttribute(c, 'href') ?? '').replace(/^.*\//, '').replace(/\.xml$/, ''),
    )
    .filter(Boolean);
}

/** Title, identifier and highest score of an item file (`null` when it is not an item). */
export function itemInfoOf(xml: string): ItemInfo | null {
  try {
    const doc = parseItem(xml);
    const { root } = doc;
    const max = getAttribute(outcome(root, 'SCORE') ?? root, 'normal-maximum');
    const points =
      max !== undefined && Number.isFinite(Number(max))
        ? Number(max)
        : (defaultNumber(outcome(root, 'MAXSCORE')) ?? computedMaxScore(root) ?? undefined);
    return {
      identifier: getAttribute(root, 'identifier') ?? '',
      // Its name for the teacher: title, else its first line of text (documentTitle.ts).
      title: itemName(doc),
      points,
      stimuli: stimulusTitlesOf(root),
    };
  } catch {
    return null;
  }
}

const sectionCache = new Map<string, XmlElement | null>();
/** A section file read and rebased to the test, remembered per text and place. */
function cachedSection(xml: string, sectionPath: string, testPath: string): XmlElement | null {
  const key = `${sectionPath}\n${testPath}\n${xml}`;
  if (!sectionCache.has(key)) {
    const section = testOutline.readSectionFile(xml);
    sectionCache.set(
      key,
      section ? testOutline.rebaseSection(section, sectionPath, testPath) : null,
    );
  }
  return sectionCache.get(key) ?? null;
}

const infoCache = new Map<string, ItemInfo | null>();
/** {@link itemInfoOf}, remembered per file text. */
function cachedItemInfo(xml: string): ItemInfo | null {
  if (!infoCache.has(xml)) infoCache.set(xml, itemInfoOf(xml));
  return infoCache.get(xml) ?? null;
}

/** The editing actions of one test tab, with the history, the tab title and the announcements. */
export function useTest(doc: Doc) {
  const { store, controller } = useShell();
  const state = useTestStore((s) => s.docs[doc.id]);
  const id = doc.id;

  // What a test says about its questions is about them as their tabs have them, saved or not.
  const live = useLiveFiles();
  const packageText = useCallback(
    (packagePath: string): string | null => {
      const bytes = live.get(packagePath);
      return bytes ? cp.bytesToText(bytes) : controller.packageText(packagePath);
    },
    [live, controller],
  );
  const items = useCallback(
    (packagePath: string): ItemInfo | null => {
      const text = packageText(packagePath);
      return text === null ? null : cachedItemInfo(text);
    },
    [packageText],
  );

  const filePath = state?.filePath ?? '';
  const itemTitle = (href: string) =>
    items(testOutline.resolveHref(filePath, href))?.title || undefined;
  const itemPoints = (href: string) => items(testOutline.resolveHref(filePath, href))?.points;
  /** The section a section ref of the test points to, its hrefs relative to the test. */
  const sectionFile = (href: string): XmlElement | undefined => {
    const path = testOutline.resolveHref(filePath, href);
    const text = packageText(path);
    return text === null ? undefined : (cachedSection(text, path, filePath) ?? undefined);
  };

  /** Applies an edit: history, tab title, change count and what to say. */
  const apply = (result: testOutline.EditResult, key?: string) => {
    if (result.changed) {
      const changeKey = key ?? `test-${String(Date.now())}-${String(Math.random())}`;
      // An edit that keeps the selection on the same element keeps the row key too (a row in a
      // section file, "Feedback (n)").
      const now = useTestStore.getState().docs[id]?.selected ?? '';
      const selectedKey = testOutline.pathKey(result.selected);
      const keep = selectedKey === testOutline.pathKey(testOutline.pathFromKey(now));
      useTestStore.getState().commit(id, result.doc, keep ? now : selectedKey, changeKey);
      const title = getAttribute(result.doc.root, 'title') ?? '';
      store.getState().update(
        id,
        (d) => {
          d.attrs.title = title;
        },
        changeKey,
      );
    }
    if (result.message !== 'changed') {
      const params: Record<string, string | number> = { ...result.params };
      if (result.params?.['count']) params['count'] = Number(result.params['count']);
      controller.announce(tt(`edit.${result.message}` as TestTextKey, params));
    }
    return result.changed;
  };

  const select = (key: string) => {
    useTestStore.getState().patch(id, { selected: key });
  };

  const patch = (change: Partial<TestDocState>) => {
    useTestStore.getState().patch(id, change);
  };

  return {
    state,
    apply,
    select,
    patch,
    packageText,
    items,
    itemTitle,
    itemPoints,
    sectionFile,
    controller,
    store,
  };
}
