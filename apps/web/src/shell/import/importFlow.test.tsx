// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { cp } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { validateXsd } from '../../../../../packages/qti-model/test/helpers/validate';
import { useShellState } from '../context';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { ImportBar } from './ImportBar';

// The QTI 2.x import as the shell does it (ADR 0063): from the picked file to the bar and the save.

afterEach(cleanup);

const NS2 = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const choice = `<choiceInteraction responseIdentifier="RESPONSE" shuffle="false" maxChoices="1"><simpleChoice identifier="A">Yes</simpleChoice><simpleChoice identifier="B">No</simpleChoice></choiceInteraction>`;
const item = (identifier: string, title: string, body: string, ns = NS2): string =>
  `<?xml version="1.0" encoding="UTF-8"?><assessmentItem xmlns="${ns}" identifier="${identifier}" title="${title}" adaptive="false" timeDependent="false"><responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier"><correctResponse><value>A</value></correctResponse></responseDeclaration><itemBody>${body}</itemBody></assessmentItem>`;
const MARKED = item('marked', 'Marked item', `<p>Before.</p><blockquote>${choice}</blockquote>`);
const PLAIN = item('plain', 'Plain item', `<p>Pick one.</p>${choice}`);
const enc = new TextEncoder();

function Bar() {
  const doc = useShellState((s) => activeDoc(s));
  return doc ? <ImportBar doc={doc} /> : null;
}

async function open(path: string, bytes: Uint8Array) {
  const made = createTestRuntime();
  const { runtime, controller, wrapper } = made;
  controller.disk.set(path, bytes);
  controller.nextPick(path);
  await act(() => runtime.controller.openPackage('file'));
  render(<Bar />, { wrapper });
  return made;
}

const bar = (kind: 'item' | 'package') => {
  const el = document.querySelector<HTMLElement>(`[data-import-bar="${kind}"]`);
  if (!el) throw new Error(`no ${kind} bar`);
  return el;
};
const press = (name: string | RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
};

describe('[ADR 0063] a converted 2.x item in the shell', () => {
  it('is unsaved, a draft when a part is missing, and its first save leaves the original alone', async () => {
    const original = enc.encode(MARKED);
    const { runtime, controller } = await open('/Toetsen/old.xml', original);
    const id = runtime.store.getState().activeId;
    expect(activeDoc(runtime.store.getState())?.status.kind).toBe('dirty');
    expect(bar('item').textContent).toContain('Converted from QTI 2.2.');
    expect(bar('item').textContent).toContain('It is marked as a draft.');
    expect(bar('item').textContent).toContain('It is saved as QTI 3.0.1 in a new file');
    expect(bar('item').textContent).not.toContain('packing list');

    controller.nextPick('/Toetsen/old-qti3.zip');
    await act(() => runtime.controller.performSaveAs(id, 'old-qti3', 'zip'));
    expect(controller.saveNear.at(-1)).toBe('/Toetsen/old.xml');
    expect([...(controller.disk.get('/Toetsen/old.xml') ?? [])]).toEqual([...original]);
    const saved = unzipPackage(controller.disk.get('/Toetsen/old-qti3.zip') ?? new Uint8Array());
    expect(saved.files.map((f) => f.path).toSorted()).toEqual(['imsmanifest.xml', 'old.xml']);
    const results = await validateXsd(
      Object.fromEntries(saved.files.map((f) => [f.path, cp.bytesToText(f.bytes)])),
    );
    expect(Object.values(results).flatMap((r) => r.errors)).toEqual([]);
    await waitFor(() => {
      expect(bar('item').textContent).toContain('It is now saved as QTI 3.0.1');
    });
    // The first test of the file compiles the XSD: 4 s on a CI runner.
  }, 30_000);

  it('says it in words of a teacher; the QTI names show only with Show QTI names', async () => {
    const { runtime } = await open('/Documents/old.xml', enc.encode(MARKED));
    // What is still open is counted on the page.
    const host = document.body.appendChild(document.createElement('div'));
    act(() => {
      runtime.controller.page.mount(runtime.store.getState().activeId, host);
    });
    press('Show details');
    const error = () =>
      bar('item').querySelector<HTMLElement>('[data-import-message][data-level="error"]');
    await waitFor(() => {
      expect(error()).not.toBeNull();
    });
    expect(error()?.textContent).not.toMatch(/choiceInteraction|simpleChoice|blockquote|qti-|<\w+/);
    act(() => {
      runtime.store.getState().set({ showQtiNames: true });
    });
    expect(error()?.querySelector('[data-import-technical]')?.textContent).toContain(
      'choiceInteraction',
    );
  });

  it('does not say nothing is left while the report asks to check something', async () => {
    const odd = PLAIN.replace(' maxChoices="1"', ' maxChoices="1" speed="fast"');
    await open('/Documents/old.xml', enc.encode(odd));
    press('Show details');
    await waitFor(() => {
      expect(bar('item').querySelector('[data-import-message][data-level="warning"]')).toBeTruthy();
    });
    const line = () => bar('item').querySelector('.qe-import-line')?.textContent;
    expect(line()).not.toContain('left to look at');
    expect(line()).toContain('1 to check under Show details');
  });

  it('saves the report next to the original, as .json or .txt', async () => {
    const { controller } = await open('/Toetsen/old.xml', enc.encode(MARKED));
    const save = async (path: string) => {
      controller.nextPick(path);
      press('Save report…');
      await waitFor(() => {
        expect(controller.disk.get(path)).toBeDefined();
      });
      return new TextDecoder().decode(controller.disk.get(path));
    };
    const json = JSON.parse(await save('/Toetsen/report.json')) as {
      version: string;
      documents: Record<string, { counts: { error: number }; draft: boolean }>;
    };
    expect(json.version).toBe('2.2');
    expect(json.documents['old.xml']?.counts.error).toBe(1);
    expect(json.documents['old.xml']?.draft).toBe(true);
    expect(await save('/Toetsen/report.txt')).toContain('1 to check.');
    expect(controller.saveNear).toEqual(['/Toetsen/old.xml', '/Toetsen/old.xml']);
  });

  it('refuses a 2.0 file in words and opens nothing', async () => {
    const { controller } = await open(
      '/Documents/v20.xml',
      enc.encode(MARKED.replace('imsqti_v2p2', 'imsqti_v2p0')),
    );
    expect(controller.messages.map((m) => m.message)).toEqual([
      expect.stringContaining('cannot be opened'),
    ]);
    expect(document.querySelector('[data-import-bar]')).toBeNull();
  });
});

describe('[ADR 0063] a converted 2.x package in the shell', () => {
  const manifest = `<?xml version="1.0" encoding="UTF-8"?><manifest xmlns="http://www.imsglobal.org/xsd/imscp_v1p1" identifier="M1"><metadata><schema>QTIv2.2 Package</schema><schemaversion>1.0.0</schemaversion></metadata><organizations/><resources><resource identifier="plain" type="imsqti_item_xmlv2p2" href="plain.xml"><file href="plain.xml"/></resource><resource identifier="marked" type="imsqti_item_xmlv2p2" href="marked.xml"><file href="marked.xml"/></resource></resources></manifest>`;
  const zip = () =>
    zipPackage(
      createPackageData([
        { path: 'imsmanifest.xml', bytes: enc.encode(manifest) },
        { path: 'plain.xml', bytes: enc.encode(PLAIN) },
        { path: 'marked.xml', bytes: enc.encode(MARKED) },
      ]),
    );

  it('has one bar with a line per item, each called by its title with an “Open item” of its own', async () => {
    await open('/Documents/old.zip', zip());
    press('Show details');
    const lines = within(bar('package'));
    const line = (path: string) =>
      bar('package').querySelector(`[data-import-item="${path}"]`)?.textContent ?? '';
    await waitFor(() => {
      expect(line('marked.xml')).toMatch(/Marked item: .*1 error/);
    });
    expect(line('plain.xml')).toContain('Plain item');
    for (const name of ['Open item Marked item', 'Open item Plain item'])
      expect(lines.getByRole('button', { name }).textContent).toBe('Open item');
  });

  it('writes a 3.0 manifest that keeps the draft, and leaves the 2.x zip as it was', async () => {
    const original = zip();
    const { runtime, controller } = await open('/Documents/old.zip', original);
    controller.nextPick('/Documents/new.zip');
    await act(() =>
      runtime.controller.performSaveAs(runtime.store.getState().activeId, 'new', 'zip'),
    );
    expect([...(controller.disk.get('/Documents/old.zip') ?? [])]).toEqual([...original]);
    const saved = unzipPackage(controller.disk.get('/Documents/new.zip') ?? new Uint8Array());
    const out = cp.bytesToText(
      saved.files.find((f) => f.path === 'imsmanifest.xml')?.bytes ?? new Uint8Array(),
    );
    expect(out).toContain('imsqti_item_xmlv3p0');
    expect(out).toContain('draft');
  });

  const ECHO = resolve(
    __dirname,
    '../../../../../spec/examples-qti2/qtiv2p2-examples/CAT/CAT_Test01_Adaptive_EchoAdapt/CAT_Test01_Adaptive_EchoAdapt.zip',
  );
  it('calls the test “Open test” and every item link by the name of its item', async () => {
    // The corpus is not committed: get it when this checkout lacks it, never skip.
    execFileSync(
      process.execPath,
      [resolve(__dirname, '../../../../../spec/tools/ensure-qti2.mjs')],
      { stdio: 'inherit' },
    );
    await open('/Documents/echo.zip', new Uint8Array(readFileSync(ECHO)));
    press('Show details');
    const links = () => [...bar('package').querySelectorAll('[data-import-open]')];
    await waitFor(() => {
      expect(links().some((el) => el.textContent === 'Open test')).toBe(true);
    });
    const names = links().map((el) => el.getAttribute('aria-label'));
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain('Open item CAT02');
  });
});
