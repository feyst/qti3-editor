// @vitest-environment jsdom
import { parseItem, serializeItem, validation } from '@qti3-editor/qti-model';
import { NodeSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import {
  A11Y_RULES,
  accessibilityFindings,
  allowedRoles,
  altStateOf,
  ARIA_ATTRIBUTES,
  ariaPlace,
  asDecorative,
  DEDICATED_ARIA,
  exportBlockers,
  GENERAL_ARIA,
  markPictureDecorative,
  readAria,
  readLongDescription,
  removeCatalogReference,
  skipFormulaInReadAloud,
  validAriaValue,
  withDescription,
  writeAria,
  writeLongDescription,
  writtenName,
} from '../../src/a11y/checkApi';
import { imageEntries as menuImageEntries } from '../../src/a11y/imageMenu';
import { createPageEditor } from '../../src/view/createPageEditor';
import { pageProblemsFor } from '../../src/view/itemBridge';
import type { DialogRequest, PageEditor } from '../../src/view/types';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const MATH = 'http://www.w3.org/1998/Math/MathML';
const xml = (body: string, lang = 'xml:lang="en"') =>
  `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" ${lang}>
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`;

const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 } as DOMRect;
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => rect;
Element.prototype.scrollIntoView = () => undefined;

const rigs: { editor: PageEditor; mount: HTMLElement }[] = [];
function rig(source: string) {
  const mount = document.createElement('div');
  document.body.append(mount);
  const dialogs: DialogRequest[] = [];
  const announced: string[] = [];
  const editor = createPageEditor(mount, {
    item: parseItem(source),
    t: (key, params) => (params ? `${key} ${JSON.stringify(params)}` : key),
    itemLanguage: 'en',
    callbacks: {
      announce: (x) => announced.push(x),
      status: () => undefined,
      onChange: () => undefined,
      onSelection: () => undefined,
      onPasteReport: () => undefined,
      requestDialog: (d) => dialogs.push(d),
      requestBlockMenu: () => undefined,
      requestLeave: () => undefined,
    },
    label: 'Item text',
    describedBy: 'help',
  });
  rigs.push({ editor, mount });
  return { editor, dialogs, announced };
}
afterEach(() => {
  for (const r of rigs.splice(0)) {
    r.editor.destroy();
    r.mount.remove();
  }
});

const posOf = (editor: PageEditor, type: string): number => {
  let found = -1;
  editor.view.state.doc.descendants((node, pos) => {
    if (node.type.name === type && found < 0) found = pos;
    return found < 0;
  });
  return found;
};
const valid = async (source: string) => {
  const result = await validateXsd({ item: source });
  expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
};

describe('alt text states (info§5.69.2, ADR 0019, ADR 0022)', () => {
  it('alt="" with the marker is ALT-01, without the marker it is decorative', () => {
    expect(altStateOf({ alt: 'A cat', needsDescription: false })).toBe('described');
    expect(altStateOf({ alt: '', needsDescription: true })).toBe('needs');
    expect(altStateOf({ alt: '', needsDescription: false })).toBe('decorative');
    expect(withDescription('   ')).toEqual({ alt: '   ', needsDescription: true });
    expect(asDecorative()).toEqual({ alt: '', needsDescription: false });
  });
});

describe('the ARIA attributes (info§5.2, vocab§1.1.1.4, ADR 0011)', () => {
  it('has the 46 attributes of the XSD, 42 of them in the general list', () => {
    expect(ARIA_ATTRIBUTES).toHaveLength(46);
    expect(new Set(ARIA_ATTRIBUTES.map((a) => a.name)).size).toBe(46);
    expect(GENERAL_ARIA).toHaveLength(42);
    expect(DEDICATED_ARIA).toHaveLength(4);
    expect(ARIA_ATTRIBUTES.some((a) => a.name === 'keyshorts')).toBe(false);
  });

  it('writes an attribute QTI does not know on an empty element as data-qti-aria-*', () => {
    expect(ariaPlace('paragraph', 'keyshortcuts')).toBe('aria');
    expect(ariaPlace('image', 'keyshortcuts')).toBe('data');
    expect(writtenName('image', 'keyshortcuts')).toBe('data-qti-aria-keyshortcuts');
    const next = writeAria('image', {}, {}, 'keyshortcuts', 'Alt+K');
    expect(next).toEqual({ aria: {}, data: { 'data-qti-aria-keyshortcuts': 'Alt+K' } });
    expect(readAria('image', next.aria, next.data, 'keyshortcuts')).toBe('Alt+K');
    expect(writeAria('image', next.aria, next.data, 'keyshortcuts', '').data).toEqual({});
  });

  it('checks values against the value space of the XSD', () => {
    const attr = (name: string) => ARIA_ATTRIBUTES.find((a) => a.name === name);
    expect(validAriaValue(attr('level') as never, '0')).toBe(false);
    expect(validAriaValue(attr('level') as never, '2')).toBe(true);
    expect(validAriaValue(attr('colcount') as never, '-1')).toBe(false);
    expect(validAriaValue(attr('setsize') as never, '-1')).toBe(true);
    expect(validAriaValue(attr('valuenow') as never, '2.5')).toBe(true);
    expect(validAriaValue(attr('live') as never, 'rude')).toBe(false);
    expect(validAriaValue(attr('relevant') as never, 'additions text')).toBe(true);
    expect(validAriaValue(attr('relevant') as never, 'all bogus')).toBe(false);
  });

  it('offers only the roles an element may have (ARIA-01, ARIA-02)', () => {
    const all = ['button', 'heading', 'tab', 'presentation'];
    expect(allowedRoles('source', all)).toEqual([]);
    expect(allowedRoles('heading', all)).toEqual(['heading', 'tab', 'presentation']);
    expect(allowedRoles('paragraph', all)).toBe(all);
  });
});

describe('the check shows what the validation layer finds (kaart.md "Accessibility check")', () => {
  const BODY = `<p>Text</p><p><img src="a.png" alt="" data-qte-needs-description="true"/></p>`;

  it('ALT-01 is an error with the actions describe and decorative; decorative removes it', async () => {
    const { editor } = rig(xml(BODY));
    const before = accessibilityFindings(editor.problems(), editor.view.state.doc);
    const alt = before.find((f) => f.ruleId === 'ALT-01');
    expect(alt).toMatchObject({
      severity: 'error',
      object: 'picture',
      fixes: ['describe', 'decorative'],
      blocksExport: true,
    });
    expect(exportBlockers(editor.problems()).length).toBeGreaterThan(0);

    expect(markPictureDecorative(editor.view, alt?.pos as number)).toBe(true);
    expect(
      accessibilityFindings(editor.problems(), editor.view.state.doc).some(
        (f) => f.ruleId === 'ALT-01',
      ),
    ).toBe(false);
    expect(exportBlockers(editor.problems())).toHaveLength(0);
    const out = serializeItem(editor.currentItem());
    expect(out).toContain('alt=""');
    expect(out).not.toContain('data-qte-needs-description');
    await valid(out);
  });

  it('every rule the check lists exists in the layer', () => {
    for (const id of A11Y_RULES) expect(validation.RULE_IDS).toContain(id);
  });

  it('a missing language is AUTH-16 (a tip, ADR 0038) with the fix "set a language", never filled in', () => {
    const { editor } = rig(xml('<p>Text</p>', ''));
    const lang = accessibilityFindings(editor.problems(), editor.view.state.doc).find(
      (f) => f.ruleId === 'AUTH-16',
    );
    expect(lang).toMatchObject({ severity: 'tip', object: 'item', fixes: ['setLanguage'] });
    expect(lang?.blocksExport).toBe(false);
    expect(serializeItem(editor.currentItem())).not.toContain('xml:lang');
  });

  it('CAT-01 offers "remove the link", which takes the reference off', async () => {
    const { editor } = rig(xml('<p data-catalog-idref="gone">Text</p>'));
    const cat = accessibilityFindings(editor.problems(), editor.view.state.doc).find(
      (f) => f.ruleId === 'CAT-01',
    );
    expect(cat).toMatchObject({ severity: 'error', fixes: ['removeLink'], catalogId: 'gone' });
    expect(removeCatalogReference(editor.view, cat?.pos as number, 'gone')).toBe(1);
    expect(
      accessibilityFindings(editor.problems(), editor.view.state.doc).some(
        (f) => f.ruleId === 'CAT-01',
      ),
    ).toBe(false);
    const out = serializeItem(editor.currentItem());
    expect(out).not.toContain('data-catalog-idref');
    await valid(out);
  });

  it('CAT-01 on a span inside a paragraph is found and fixed too', () => {
    const { editor } = rig(xml('<p>A <span data-catalog-idref="gone">word</span> here</p>'));
    const cat = accessibilityFindings(editor.problems(), editor.view.state.doc).find(
      (f) => f.ruleId === 'CAT-01',
    );
    expect(cat).toBeDefined();
    expect(removeCatalogReference(editor.view, cat?.pos as number, 'gone')).toBe(1);
    expect(serializeItem(editor.currentItem())).not.toContain('data-catalog-idref');
  });

  it('a formula without voice text is a tip; "don\'t read it aloud" writes computer-read-aloud and clears it', async () => {
    const { editor } = rig(
      xml(`<p>Solve <math xmlns="${MATH}"><mi>x</mi><mo>=</mo><mn>2</mn></math></p>`),
    );
    const tip = accessibilityFindings(editor.problems(), editor.view.state.doc).find(
      (f) => f.severity === 'tip',
    );
    expect(tip).toMatchObject({
      object: 'formula',
      fixes: ['sayHowItSounds', 'dontRead'],
      blocksExport: false,
    });
    expect(skipFormulaInReadAloud(editor.view, tip?.pos as number)).toBe(true);
    expect(
      accessibilityFindings(editor.problems(), editor.view.state.doc).some(
        (f) => f.severity === 'tip',
      ),
    ).toBe(false);
    const out = serializeItem(editor.currentItem());
    expect(out).toContain('data-qti-suppress-tts="computer-read-aloud"');
    await valid(out);
  });

  it('errors come before warnings before tips', () => {
    const { editor } = rig(xml(`${BODY}<p><math xmlns="${MATH}"><mi>y</mi></math></p>`, ''));
    const order = accessibilityFindings(editor.problems(), editor.view.state.doc).map(
      (f) => f.severity,
    );
    expect(order).toEqual(
      [...order].sort((a, b) => 'ewt'.indexOf(a[0] ?? '') - 'ewt'.indexOf(b[0] ?? '')),
    );
    expect(order[0]).toBe('error');
    expect(order.at(-1)).toBe('tip');
  });

  it('problems of the layer are the same list the page uses (validate on the written item)', () => {
    const { editor } = rig(xml(BODY));
    expect(editor.problems().map((p) => p.problem.ruleId)).toEqual(
      pageProblemsFor(editor.currentItem(), editor.view.state.doc).map((p) => p.problem.ruleId),
    );
  });
});

describe('cards without content or without their file (CAT-03, CAT-04; info§5.26)', () => {
  const source = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" xml:lang="en">
  <qti-item-body><p>One</p><p data-catalog-idref="cat1">Two</p></qti-item-body>
  <qti-catalog-info>
    <qti-catalog id="cat1">
      <qti-card support="transcript"/>
      <qti-card support="sign-language"><qti-html-content><qti-file-href mime-type="video/mp4">media/sign.mp4</qti-file-href></qti-html-content></qti-card>
    </qti-catalog>
  </qti-catalog-info>
</qti-assessment-item>`;

  it('lists them as alternatives with the action "edit the alternative" at the block that points at the catalog', () => {
    const { editor } = rig(source);
    const findings = accessibilityFindings(
      editor.problems(),
      editor.view.state.doc,
      editor.currentItem(),
    );
    const empty = findings.find((f) => f.ruleId === 'CAT-04');
    expect(empty).toMatchObject({
      object: 'alternative',
      severity: 'warning',
      catalogId: 'cat1',
      support: 'transcript',
      fixes: ['editAlternative'],
      blocksExport: false,
    });
    expect(editor.view.state.doc.nodeAt(empty?.hostPos as number)?.textContent).toBe('Two');
    const file = findings.find((f) => f.ruleId === 'CAT-03');
    expect(file).toMatchObject({
      object: 'alternative',
      catalogId: 'cat1',
      support: 'sign-language',
      fixes: ['editAlternative'],
    });
  });

  it('offers no action when no block points at the catalog (nowhere to open the dialog)', () => {
    const { editor } = rig(source.replace(' data-catalog-idref="cat1"', ''));
    const empty = accessibilityFindings(
      editor.problems(),
      editor.view.state.doc,
      editor.currentItem(),
    ).find((f) => f.ruleId === 'CAT-04');
    expect(empty?.fixes).toEqual([]);
  });
});

describe('Shift+F10 on a picture (kaart.md "Overige haken")', () => {
  const select = (editor: PageEditor) => {
    const pos = posOf(editor, 'image');
    editor.view.dispatch(
      editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, pos)),
    );
    return pos;
  };
  const env = (r: ReturnType<typeof rig>) => ({
    t: (key: string) => key,
    callbacks: {
      announce: (x: string) => r.announced.push(x),
      requestDialog: (d: DialogRequest) => r.dialogs.push(d),
    },
    item: () => r.editor.currentItem(),
  });

  it('offers edit alt text, mark as decorative and long description', () => {
    const r = rig(xml('<p><img src="a.png" alt="A cat"/></p>'));
    const pos = select(r.editor);
    const entries = menuImageEntries(r.editor.view, env(r) as never, pos);
    expect(entries.map((e) => e.id)).toEqual([
      'a11y.image.editAlt',
      'a11y.image.decorative',
      'a11y.image.longDescription',
    ]);
    entries[0]?.run();
    expect(r.dialogs[0]).toMatchObject({ kind: 'image', mode: 'edit', alt: 'A cat' });
    entries[2]?.run();
    expect(r.dialogs[1]).toEqual({ kind: 'longDescription', pos });
  });

  it('mark as decorative writes alt="" without the marker; choosing it again asks for a description', async () => {
    const r = rig(xml('<p><img src="a.png" alt="" data-qte-needs-description="true"/></p>'));
    const pos = select(r.editor);
    const run = () =>
      menuImageEntries(r.editor.view, env(r) as never, pos).find(
        (e) => e.id === 'a11y.image.decorative',
      );
    run()?.run();
    const out = serializeItem(r.editor.currentItem());
    expect(out).toContain('alt=""');
    expect(out).not.toContain('data-qte-needs-description');
    await valid(out);
    expect(run()?.checked).toBe(true);
    run()?.run();
    expect(serializeItem(r.editor.currentItem())).toContain('data-qte-needs-description="true"');
    expect(r.announced.filter((x) => x.startsWith('editor.a11y.'))).toEqual([
      'editor.a11y.announce.decorative',
      'editor.a11y.announce.needsDescription',
    ]);
  });

  it('offers nothing off a picture', () => {
    const r = rig(xml('<p>Text</p>'));
    expect(menuImageEntries(r.editor.view, env(r) as never, 0)).toEqual([]);
  });
});

describe('long description of a picture (card long-description, info§5.26)', () => {
  it('writes catalog and card, reads them back and removes both when emptied', async () => {
    const item = parseItem(xml('<p><img src="a.png" alt="A map"/></p>'));
    const first = writeLongDescription(item, null, 'A map of the river with three bridges.');
    expect(first.idref).toBe('alt-img');
    const out = serializeItem(first.item);
    expect(out).toContain('<qti-card support="long-description">');
    expect(readLongDescription(first.item, first.idref)).toBe(
      'A map of the river with three bridges.',
    );
    // the reference goes on the picture; XSD check with the reference in place
    await valid(
      out.replace(
        '<img src="a.png" alt="A map"/>',
        '<img src="a.png" alt="A map" data-catalog-idref="alt-img"/>',
      ),
    );
    const gone = writeLongDescription(first.item, first.idref, '  ');
    expect(gone.idref).toBeNull();
    expect(serializeItem(gone.item)).not.toContain('qti-catalog-info');
  });
});
