// @vitest-environment jsdom
// The packing list (ADR 0051) as the person meets it: the arrival report, the solutions of "Not right
// yet", the contents with their file actions, and the history it shares with the sheet (ADR 0062 §2b).
// e2e/package-list.spec.ts and package-undo.spec.ts keep what needs a browser: the keys, the focus and
// what is saved.
import '../editorTexts';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestRuntime } from '../testing';
import { stepPackage, type PackageHistoryHost } from './history';
import { PackageList } from './PackageList';
import { usePackageStore, type PackageStep } from './state';

beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  usePackageStore.getState().reset();
});

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const item = (n: number, body = '') =>
  parseItem(
    `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/><qti-item-body><p>Question ${String(n)}</p>${body}</qti-item-body></qti-assessment-item>`,
  );
const img = (src: string) => `<p><img src="${src}" alt="A picture"/></p>`;
const stimulus = (id: string, title: string) =>
  parseStimulus(
    `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-stimulus xmlns="${NS}" identifier="${id}" title="${title}" xml:lang="en"><qti-stimulus-body><p>${title}</p></qti-stimulus-body></qti-assessment-stimulus>`,
  );

/** q1 and q2 show images/tide.png; q3 shows images/Moon.png (the file is moon.png); a stray notes.txt. */
function tides(options: { old?: boolean; foreign?: boolean } = {}): number[] {
  const p = cp.createPackage({ identifier: 'PKG-tides' });
  cp.addStimulus(p, stimulus('tide', 'The tide'), { path: 'stimuli/tide.xml' });
  cp.addItem(p, item(1, img('../images/tide.png')), { path: 'items/q1.xml' });
  cp.addItem(p, item(2, img('../images/tide.png')), { path: 'items/q2.xml' });
  cp.addItem(p, item(3, img('../images/Moon.png')), { path: 'items/q3.xml' });
  cp.addFile(p, 'images/tide.png', PNG);
  cp.addFile(p, 'images/moon.png', PNG);
  cp.addFile(p, 'notes.txt', new Uint8Array([104, 105]));
  cp.finalizePackage(p);
  const [r1, r2] = cp.getResources(p.manifest.root).filter((r) => r.href?.startsWith('items/'));
  const el = (name: string, prefix: string | null, ns: string | null) => ({
    kind: 'element' as const,
    name,
    prefix,
    ns,
    namespaces: ns && prefix ? { [prefix]: ns } : {},
    attributes: {},
    children: [],
  });
  if (options.foreign && r1) {
    const file = r1.element.children.find((c) => c.kind === 'element' && c.name === 'file');
    if (file?.kind === 'element')
      file.children.push({
        ...el('metadata', null, file.ns),
        children: [el('note', 'x', 'urn:other')],
      });
  }
  if (options.old && r1 && r2) {
    p.manifest.root.attributes['xsi:schemaLocation'] =
      `${cp.CP_NAMESPACE} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqtiv3p0_imscpv1p2_v1p0.xsd`;
    r1.element.children.push({
      ...el('variant', 'cpext', cp.CP_EXTENSION_NAMESPACE),
      attributes: { identifier: 'v1', identifierref: r2.identifier },
    });
  }
  const files = [...cp.writePackage(p, { cpVersion: options.old ? 'preserve' : '3.0.1' }).files];
  return [...zipPackage(createPackageData(files.map(([path, bytes]) => ({ path, bytes }))))];
}

/** 200 questions, 10 shared texts, 150 pictures (the size of the school year bank of the design). */
function bank(): number[] {
  const p = cp.createPackage({ identifier: 'PKG-bank' });
  for (let s = 0; s < 10; s += 1)
    cp.addStimulus(p, stimulus(`s${String(s)}`, `Text ${String(s)}`), {
      path: `stimuli/s${String(s)}.xml`,
    });
  for (let n = 1; n <= 200; n += 1) {
    cp.addItem(p, item(n, n <= 150 ? img(`../media/p${String(n)}.png`) : ''), {
      path: `items/q${String(n)}.xml`,
    });
    if (n <= 150) cp.addFile(p, `media/p${String(n)}.png`, PNG);
  }
  cp.finalizePackage(p);
  return [...zipPackage(createPackageData(cp.toPackageData(p).data.files))];
}

async function open(bytes: number[]) {
  const made = createTestRuntime();
  made.controller.disk.set('/Documents/Tides.zip', new Uint8Array(bytes));
  made.controller.nextPick('/Documents/Tides.zip');
  await made.runtime.controller.openPackage('file');
  const view = render(<PackageList />, { wrapper: made.wrapper });
  const q = (selector: string) => view.container.querySelector<HTMLElement>(selector);
  const get = (selector: string) => {
    const found = q(selector);
    if (!found) throw new Error(`no ${selector}`);
    return found;
  };
  const all = (selector: string) => [...view.container.querySelectorAll<HTMLElement>(selector)];
  const click = (el: Element) => {
    act(() => {
      fireEvent.click(el);
    });
  };
  const type = (label: string, value: string) => {
    act(() => {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    });
  };
  const key = (el: Element, name: string) => {
    act(() => {
      fireEvent.keyDown(el, { key: name });
    });
  };
  const lineButton = (path: string) => get(`[data-line="${path}"]`);
  const line = (path: string) => q(`[data-line-item="${path}"]`);
  const attention = (rule: string, text = '') =>
    all(`[data-attn][data-rule="${rule}"]`).filter((a) => a.textContent.includes(text));
  const file = (path: string) =>
    new TextDecoder().decode(
      made.runtime.controller.packageData()?.files.find((f) => f.path === path)?.bytes,
    );
  // Ctrl+Z on the packing list, which is the document in front.
  const undo = () => {
    act(() => {
      made.runtime.controller.undoRedo('undo');
    });
  };
  return { ...made, q, get, all, click, type, key, lineButton, line, attention, file, undo };
}

describe('[ADR 0051] the arrival report of a package that was brought in', () => {
  it('says what was adapted and what is lost, stays until put away, and leads to the reports', async () => {
    const v = await open(tides({ old: true, foreign: true }));
    const arrival = () => v.get('[data-arrival]');
    expect(arrival().textContent).toContain('Arrival report');
    expect(arrival().textContent).toContain('was made for QTI 3.0.0');
    const adapted = v.get('[data-report-part="adapted"]').textContent;
    expect(adapted).toContain('now points to 3.0.1');
    expect(adapted).toContain('has another version');
    v.click(screen.getByRole('button', { name: 'Put the report away' }));
    expect(v.q('[data-report-part="adapted"]')).toBeNull();
    v.click(v.get('[data-arrival-show]'));
    expect(arrival().textContent).toContain('now points to 3.0.1');
    v.click(screen.getByRole('button', { name: /Not right yet/ }));
    await waitFor(() => {
      expect(document.activeElement?.id).toBe('qe-attention-h');
    });
    v.click(v.lineButton('items/q2.xml'));
    expect(v.line('items/q2.xml')?.textContent).toContain('another version of');
    expect(v.get('[data-afa]').textContent).toContain('QTI 3.0.1 cannot store that');
    const [foreign] = v.attention('FILE-METADATA');
    expect(foreign?.textContent).toContain('Export is blocked until you delete it');
    const remove = [...(foreign?.querySelectorAll('button') ?? [])].find(
      (b) => b.textContent === 'Delete',
    );
    if (!remove) throw new Error('no Delete');
    v.click(remove);
    expect(v.attention('FILE-METADATA')).toHaveLength(0);
  });
});

describe('[ADR 0051] every report of "Not right yet" has its solution', () => {
  it('a missing picture takes the file with the same name; a stray file is kept; one undo step each', async () => {
    const v = await open(tides());
    const [stray] = v.attention('PKG-01', 'notes.txt');
    expect([...(stray?.querySelectorAll('button') ?? [])].map((b) => b.textContent)).toEqual(
      expect.arrayContaining(['Delete it', 'Keep it in the package']),
    );
    const [missing] = v.attention('PKG-01', 'Moon.png');
    const text = missing?.textContent ?? '';
    expect(text).toContain('Add the file…');
    expect(text).toContain('Take it out of the item');
    const choose = missing?.querySelector('select');
    if (!choose) throw new Error('no list of files');
    expect(choose.value).toBe('images/moon.png');
    // An arrow key in the list does nothing to the package (WCAG 3.2.2); Enter does.
    v.key(choose, 'ArrowDown');
    expect(v.attention('PKG-01', 'Moon.png')).toHaveLength(1);
    v.key(choose, 'Enter');
    expect(v.attention('PKG-01', 'Moon.png')).toHaveLength(0);
    expect(v.file('items/q3.xml')).toContain('../images/moon.png');
    v.click(screen.getByRole('button', { name: 'Keep it in the package' }));
    expect(v.all('[data-attn]').some((a) => a.textContent.includes('notes.txt'))).toBe(false);
    v.undo();
    expect(v.attention('PKG-01', 'notes.txt')).toHaveLength(1);
    v.undo();
    expect(v.attention('PKG-01', 'Moon.png')).toHaveLength(1);
  });
});

describe('[ADR 0051] the contents of the package', () => {
  it('groups the files, filters what is not used and finds by name', async () => {
    const v = await open(tides());
    for (const group of ['questions', 'shared', 'media', 'other'])
      expect(v.q(`[data-group="${group}"]`)).not.toBeNull();
    expect(v.all('[data-group="questions"] [data-line-item]')).toHaveLength(3);
    v.type('Show', 'unused');
    expect(v.all('[data-line-item]')).toHaveLength(3); // notes.txt, moon.png and the shared text
    v.type('Show', 'all');
    v.type('Find in the package', 'tide');
    expect(v.line('images/tide.png')).not.toBeNull();
    expect(v.line('items/q1.xml')).toBeNull();
  });

  it('rename, move and delete take the references along, and Ctrl+Z brings the file back', async () => {
    const v = await open(tides());
    v.click(v.lineButton('images/tide.png'));
    expect(v.line('images/tide.png')?.textContent).toContain('used by');
    v.click(v.get('[data-line-card="images/tide.png"] [data-action="rename"]'));
    const name = 'New name for tide.png';
    v.type(name, 'MOON');
    expect(v.line('images/tide.png')?.textContent).toContain(
      'differs from "images/moon.png" only in upper and lower case',
    );
    v.type(name, 'spring tide');
    expect(v.line('images/tide.png')?.textContent).toContain('A hyphen is safer');
    v.click(screen.getByRole('button', { name: 'Use hyphens instead' }));
    expect(screen.getByLabelText<HTMLInputElement>(name).value).toBe('spring-tide');
    v.key(screen.getByLabelText(name), 'Enter');
    expect(v.line('images/spring-tide.png')).not.toBeNull();
    expect(v.file('items/q1.xml')).toContain('../images/spring-tide.png');
    v.click(v.get('[data-line-card="images/spring-tide.png"] [data-action="move"]'));
    v.type('Folder', 'pictures');
    v.key(screen.getByLabelText('Folder'), 'Enter');
    expect(v.line('pictures/spring-tide.png')).not.toBeNull();
    expect(v.file('items/q1.xml')).toContain('../pictures/spring-tide.png');
    // Delete asks first, with the names of the questions; keeping is where the focus is.
    v.click(v.get('[data-line-card="pictures/spring-tide.png"] [data-action="remove"]'));
    const confirm = v.get('[data-confirm]');
    expect(confirm.textContent).toContain('2 documents use this picture');
    expect(confirm.textContent).toContain('Question 1');
    expect(confirm.querySelector('[data-autofocus]')?.textContent).toBe('Keep it');
    v.click(screen.getByRole('button', { name: 'Delete it and take it out of 2 documents' }));
    expect(v.line('pictures/spring-tide.png')).toBeNull();
    expect(v.file('items/q1.xml')).not.toContain('spring-tide.png');
    v.undo();
    expect(v.line('pictures/spring-tide.png')).not.toBeNull();
    expect(v.file('items/q1.xml')).toContain('../pictures/spring-tide.png');
  });

  it('Add files… puts a chosen file into the package and into the manifest', async () => {
    const v = await open(tides());
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (
      this: HTMLInputElement,
    ) {
      Object.defineProperty(this, 'files', { value: [new File([PNG], 'extra.png')] });
      this.onchange?.(new Event('change'));
    });
    v.click(screen.getByRole('button', { name: 'Add files…' }));
    await waitFor(() => {
      expect(v.line('extra.png')?.textContent).toContain('Not used yet · added just now');
    });
    expect(v.file('imsmanifest.xml')).toContain('extra.png');
  });

  it('a bank of 200 questions is folded, shows 60 at a time, and Find narrows it', async () => {
    const v = await open(bank());
    const fold = v.get('[data-fold="questions"]');
    expect(fold.getAttribute('aria-expanded')).toBe('false');
    v.click(fold);
    const shown = () => v.all('[data-group="questions"] [data-line-item]').length;
    expect(shown()).toBe(60);
    v.click(v.get('[data-more="questions"]'));
    expect(shown()).toBe(120);
    v.type('Find in the package', 'Question 17');
    expect(v.all('[data-line-item]')).toHaveLength(11); // Question 17 and 170 to 179
  }, 30_000);
});

describe('[ADR 0062 §2b] the packing list and the sheet share one history', () => {
  it('says in which tab the step it takes back or makes again was made', () => {
    const step = (origin: PackageStep['origin']): PackageStep => ({
      before: new Map(),
      after: new Map(),
      at: null,
      key: origin,
      origin,
    });
    const said: string[] = [];
    const host: PackageHistoryHost = {
      fileNow: () => null,
      openTabOf: () => null,
      write: () => undefined,
      announce: (t) => said.push(t),
    };
    const store = usePackageStore.getState();
    // The sheet first, then the list.
    store.patch({ undo: [step('sheet'), step('list')], redo: [] });
    stepPackage('undo', 'sheet', 'package:1', host);
    stepPackage('undo', 'sheet', 'package:1', host);
    stepPackage('redo', 'list', 'package:1', host);
    stepPackage('redo', 'list', 'package:1', host);
    stepPackage('redo', 'list', 'package:1', host);
    expect(said).toEqual([
      'Undone: a change made in the packing list.',
      'Undone.',
      'Redone: a change made in Shared texts and tools.',
      'Redone.',
      'Nothing to undo.',
    ]);
  });
});
