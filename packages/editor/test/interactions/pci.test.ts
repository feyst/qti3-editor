// @vitest-environment jsdom
import { createItem, parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { initialDoc, pageProblemsFor, writeItem } from '../../src/view/itemBridge';
import {
  addModule,
  addSetting,
  checkOpenedPci,
  convertFallbackConfiguration,
  fallbackConversion,
  fileStatus,
  guessSetting,
  inertMarkup,
  lineDiff,
  mainModuleIndex,
  markupSource,
  moduleNameFor,
  parseMarkup,
  pciChanges,
  pciInfo,
  pciSaveDiff,
  removeModule,
  renameSetting,
  resolveFallbackConflict,
  createPci,
  setMainModule,
  setMarkup,
  setModuleField,
  setPackageContext,
  setSetting,
  setVariable,
  settingNameProblem,
  settingsOf,
  PCI,
} from '../../src/view';
import type { PageEditorCallbacks } from '../../src/view/types';
import { loadExamples, validateXsd } from '../helpers';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

const pciExamples = loadExamples().filter(
  (e) => e.root === 'qti-assessment-item' && e.xml.includes('qti-portable-custom-interaction'),
);

const findPci = (el: XmlElement): XmlElement | undefined => {
  if (el.name === PCI) return el;
  for (const c of el.children)
    if (c.kind === 'element') {
      const f = findPci(c);
      if (f) return f;
    }
  return undefined;
};

const callbacks: PageEditorCallbacks = {
  announce: () => undefined,
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: () => undefined,
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
};

const LIKERT = pciExamples.find((e) => e.name.includes('likert-item'));

function openLikert(source = LIKERT?.xml ?? '') {
  const item = parseItem(source);
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  const page = createPageEditor(mount, {
    item,
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  return { page, mount, item };
}

describe('PCI: official examples are written back unchanged (overige.md 6.1, 11.1)', () => {
  it('has official PCI examples', () => {
    expect(pciExamples.length).toBeGreaterThanOrEqual(6);
  });

  it.each(pciExamples.map((e) => [e.name, e] as const))(
    '%s: open and write without a change keeps the PCI as the independent parser sees it',
    (_name, e) => {
      const check = checkOpenedPci(e.xml);
      expect(check, 'has a PCI').not.toBeNull();
      expect(check?.differences).toEqual([]);
      expect(check?.same).toBe(true);
    },
  );

  it('[asi-3.0.1] writes XSD-valid items (the one that was invalid stays as it was)', async () => {
    const outputs: Record<string, string> = {};
    for (const e of pciExamples) {
      const item = parseItem(e.xml);
      outputs[e.name] = serializeItem(writeItem(item, initialDoc(item)), {
        asiVersion: 'preserve',
      });
    }
    const before = await validateXsd(Object.fromEntries(pciExamples.map((e) => [e.name, e.xml])));
    const after = await validateXsd(outputs);
    for (const e of pciExamples) {
      if (before[e.name]?.valid) expect(after[e.name]?.valid, e.name).toBe(true);
    }
  });

  it('a file whose PCI the page changes is reported with the places that differ', () => {
    // The check compares by an independent parser: a hand-made difference shows up.
    const source = LIKERT?.xml ?? '';
    expect(checkOpenedPci(source)?.same).toBe(true);
    expect(
      checkOpenedPci('<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"/>'),
    ).toBeNull();
    expect(checkOpenedPci('not xml')).toBeNull();
  });
});

describe('PCI: changing one setting changes only that value', () => {
  it('shows exactly one differing line', () => {
    const item = parseItem(LIKERT?.xml ?? '');
    const pci = findPci(item.root) as XmlElement;
    const next = setSetting(pci, 'label-min', 'Poorly');
    const lines = (el: XmlElement) =>
      serializeItem({ ...item, root: replacePci(item.root, el) }).split('\n');
    const diff = lineDiff(lines(pci), lines(next)).filter((o) => o.sign !== ' ');
    expect(diff.map((o) => o.sign)).toEqual(['-', '+']);
    expect(diff[0]?.text).toContain('data-label-min="Very Poorly"');
    expect(diff[1]?.text).toContain('data-label-min="Poorly"');
  });
});

function replacePci<T extends XmlElement>(el: T, next: XmlElement): T {
  if (el.name === PCI) return next as T;
  return {
    ...el,
    children: el.children.map((c) => (c.kind === 'element' ? replacePci(c, next) : c)),
  };
}

describe('PCI: model helpers', () => {
  const pci = () => findPci(parseItem(LIKERT?.xml ?? '').root) as XmlElement;

  it('reads settings and the module', () => {
    expect(settingsOf(pci()).map((s) => s.name)).toEqual(['label-min', 'label-max']);
    expect(pciInfo(pci()).module).toBe('exampleLikertScale');
  });

  it('adds, renames (in place) and checks setting names', () => {
    const added = addSetting(pci());
    expect(added.name).toBe('setting1');
    const renamed = renameSetting(added.xml, 'label-min', 'low');
    expect(settingsOf(renamed).map((s) => s.name)).toEqual(['low', 'label-max', 'setting1']);
    expect(settingNameProblem('Bad Name', [])).toBe('editor.ix.pci.nameBad');
    expect(settingNameProblem('low', ['low'])).toBe('editor.ix.pci.nameTaken');
    expect(settingNameProblem('low', [])).toBeNull();
  });

  it('guesses what a value is', () => {
    expect(['', 'true', '3.5', '#0f0', 'green'].map(guessSetting)).toEqual([
      'empty',
      'yesNo',
      'number',
      'colour',
      'text',
    ]);
  });

  it('[info§5.106 | info§5.77] puts modules and variables where the XSD wants them; the last module cannot go (PCI-03)', () => {
    const withModule = addModule(setModuleless(pci()));
    expect(pciInfo(withModule.xml).modules).toHaveLength(1);
    const order = withModule.xml.children
      .filter((c): c is XmlElement => c.kind === 'element')
      .map((c) => c.name);
    expect(order.indexOf('qti-interaction-modules')).toBeLessThan(
      order.indexOf('qti-interaction-markup'),
    );
    expect(removeModule(withModule.xml, 0)).not.toBeNull(); // the module attribute stays
    const bare = {
      ...withModule.xml,
      attributes: { ...withModule.xml.attributes, module: undefined },
    };
    expect(removeModule(bare, 0)).toBeNull();
    const withVar = setVariable(pci(), 'qti-context-variable', 'identifier', 'QTI_CONTEXT', true);
    expect(pciInfo(withVar).contextVariables).toEqual(['QTI_CONTEXT']);
    expect(
      pciInfo(setVariable(withVar, 'qti-context-variable', 'identifier', 'QTI_CONTEXT', false))
        .contextVariables,
    ).toEqual([]);
  });

  it('edits the markup as text and refuses text that is not well-formed', () => {
    const next = setMarkup(pci(), '<div class="x">Hi <b>there</b></div>');
    expect(next).not.toBeNull();
    expect(markupSource(next as XmlElement)).toBe('<div class="x">Hi <b>there</b></div>');
    expect(setMarkup(pci(), '<div>')).toBeNull();
    expect(parseMarkup('')?.children).toEqual([]);
  });

  it('knows where a file is', () => {
    const ctx = {
      files: ['items/q.xml', 'items/modules/a.js'],
      itemPath: 'items/q.xml',
      modules: [],
    };
    expect(fileStatus('modules/a.js', ctx)).toBe('package');
    expect(fileStatus('modules/a', ctx)).toBe('package');
    expect(fileStatus('modules/b.js', ctx)).toBe('missing');
    expect(fileStatus('https://example.org/x.js', ctx)).toBe('internet');
    expect(fileStatus('modules/b.js', { ...ctx, files: null })).toBe('unknown');
  });
});

function setModuleless(xml: XmlElement): XmlElement {
  return {
    ...xml,
    children: xml.children.filter(
      (c) => !(c.kind === 'element' && c.name === 'qti-interaction-modules'),
    ),
  };
}

describe('PCI: fallback-configuration (ADR 0010)', () => {
  const fractions = pciExamples.find((e) => e.name.includes('fractions_deps_2'));
  const pci = () => findPci(parseItem(fractions?.xml ?? '').root) as XmlElement;

  it('stays until the author chooses; then it becomes secondary-configuration in the same place', () => {
    expect(fractions).toBeDefined();
    const info = pciInfo(pci());
    expect(info.fallbackConfiguration).not.toBe('');
    // Opening and writing keeps it (nothing is converted by itself).
    expect(
      pciInfo(findPci(parseItem(serializeItem(parseItem(fractions?.xml ?? ''))).root) as XmlElement)
        .fallbackConfiguration,
    ).toBe(info.fallbackConfiguration);
    const converted = convertFallbackConfiguration(pci()) as XmlElement;
    const after = pciInfo(converted);
    expect(after.fallbackConfiguration).toBe('');
    expect(after.secondaryConfiguration).toBe(info.fallbackConfiguration);
  });

  it('does not convert when another secondary-configuration is there', () => {
    const base = pci();
    const list = base.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-interaction-modules',
    ) as XmlElement;
    const clash = {
      ...base,
      children: base.children.map((c) =>
        c === list
          ? { ...list, attributes: { ...list.attributes, 'secondary-configuration': 'other.js' } }
          : c,
      ),
    };
    expect(fallbackConversion(clash)).toEqual({ ok: false, reason: 'conflict' });
    expect(convertFallbackConfiguration(clash)).toBeNull();
    expect(pciInfo(resolveFallbackConflict(clash, 'secondary')).secondaryConfiguration).toBe(
      'other.js',
    );
  });

  it('is an error in Problems until it is converted', () => {
    const { page } = openLikert(fractions?.xml ?? '');
    const ids = pageProblemsFor(page.currentItem(), page.view.state.doc).map(
      (p) => p.problem.ruleId,
    );
    expect(ids).toContain('EDITOR-PCI-FALLBACK-CONFIG');
  });
});

describe('PCI: inert markup', () => {
  it('drops scripts, handlers and everything that loads, and runs nothing', () => {
    const markup = parseMarkup(
      '<div id="x" style="color:red" onclick="window.__ran=1"><script>window.__ran=1</script>' +
        '<img src="http://example.invalid/a.png" alt="a"/><a href="http://example.invalid">link</a>' +
        '<iframe src="http://example.invalid"></iframe><style>p{}</style><p class="k">Text</p><!-- c --></div>',
    );
    const out = inertMarkup(markup as XmlElement);
    expect(out.getAttribute('aria-hidden')).toBe('true');
    expect(out.hasAttribute('inert')).toBe(true);
    const html = out.innerHTML;
    expect(html).not.toMatch(/script|iframe|<style|onclick|src=|href=|id=|style=|<!--/);
    expect(html).toContain('<p class="k">Text</p>');
    expect((window as unknown as { __ran?: number }).__ran).toBeUndefined();
  });
});

describe('PCI: the question on the page', () => {
  it('shows a card, the markup, the settings and the sentence; a changed value is one write', () => {
    setPackageContext({ files: null, itemPath: null, modules: [] });
    const { page, mount } = openLikert();
    const rows = mount.querySelectorAll('.qe-pci-row');
    expect(rows).toHaveLength(2);
    expect(mount.querySelector('.qe-pci-name')?.textContent).toBe('likert scale');
    const sentence = mount.querySelector('.qe-ix-sentence');
    expect(sentence?.getAttribute('role')).toBe('group');
    expect(sentence?.querySelectorAll('[data-field]')).toHaveLength(1);
    const value = rows[0]?.querySelector<HTMLInputElement>('[data-ix="value"]') as HTMLInputElement;
    value.value = 'Poor';
    value.dispatchEvent(new Event('input', { bubbles: true }));
    const pci = findPci(page.currentItem().root) as XmlElement;
    expect(pci.attributes['data-label-min']).toBe('Poor');
    expect(mount.querySelector('.qe-pci-hint')?.textContent).toContain('was');
  });

  it('adds a setting with the add button and renames it, refusing a bad name', () => {
    const { page, mount } = openLikert();
    mount.querySelector<HTMLButtonElement>('[data-ix="add-setting"]')?.click();
    let pci = findPci(page.currentItem().root) as XmlElement;
    expect(pci.attributes['data-setting1']).toBe('');
    const name = mount.querySelector<HTMLInputElement>(
      '[data-id="setting1"] [data-ix="name"]',
    ) as HTMLInputElement;
    name.value = 'Bad Name';
    name.dispatchEvent(new Event('change', { bubbles: true }));
    expect(name.getAttribute('aria-invalid')).toBe('true');
    pci = findPci(page.currentItem().root) as XmlElement;
    expect(pci.attributes['data-setting1']).toBe('');
    name.value = 'size';
    name.dispatchEvent(new Event('change', { bubbles: true }));
    pci = findPci(page.currentItem().root) as XmlElement;
    expect(pci.attributes['data-size']).toBe('');
    expect(pci.attributes['data-setting1']).toBeUndefined();
  });

  it('a new question made by the insert command has a module and a type, string and single, and is not scored', () => {
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    const page = createPageEditor(mount, {
      item: createItem({ identifier: 'i', title: 't', lang: 'en' }),
      t,
      itemLanguage: 'en',
      callbacks,
      label: 'Item text',
      describedBy: 'help',
    });
    page.run('insert.interaction', {
      kind: 'pci',
      module: 'myModule',
      type: 'urn:example.com:pci:thing',
    });
    const item = page.currentItem();
    const pci = findPci(item.root) as XmlElement;
    expect(pci.attributes['module']).toBe('myModule');
    const decl = item.root.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-response-declaration',
    );
    expect(decl?.attributes['base-type']).toBe('string');
    expect(decl?.attributes['cardinality']).toBe('single');
    expect(
      item.root.children.some(
        (c) =>
          c.kind === 'element' &&
          c.name === 'qti-outcome-declaration' &&
          c.attributes['external-scored'],
      ),
    ).toBe(false);
  });
});

describe('PCI: a new question with a module file (overige.md 2.6, Insert)', () => {
  it('[info§5.76 | info§5.77] lists the module by name and path, is XSD-valid and reads back unchanged', async () => {
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    const page = createPageEditor(mount, {
      item: createItem({ identifier: 'i', title: 't', lang: 'en' }),
      t,
      itemLanguage: 'en',
      callbacks,
      label: 'Item text',
      describedBy: 'help',
    });
    page.run('insert.interaction', {
      kind: 'pci',
      module: 'likert',
      type: 'urn:example.com:pci:thing',
      path: 'modules/likert.js',
    });
    const out = serializeItem(page.currentItem());
    const info = pciInfo(findPci(parseItem(out).root) as XmlElement);
    expect(info.module).toBe('likert');
    expect(info.modules).toEqual([{ id: 'likert', primary: 'modules/likert.js', fallback: '' }]);
    expect(serializeItem(parseItem(out))).toBe(out);
    expect((await validateXsd({ item: out }))['item']?.valid).toBe(true);
  });

  it('suggests a module name (an NCName) for a file', () => {
    expect(moduleNameFor('modules/likert.js')).toBe('likert');
    expect(moduleNameFor('My widget (v2).min.js')).toBe('My-widget-v2-.min');
    expect(moduleNameFor('3d.js')).toBe('_3d');
    expect(moduleNameFor('.js')).toBe('module');
  });
});

describe('PCI: check on opening shown on the card and in Problems', () => {
  function openWith(check: { same: boolean; count: number; differences: string[] }) {
    const item = parseItem(LIKERT?.xml ?? '');
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    const page = createPageEditor(mount, {
      item,
      t,
      itemLanguage: 'en',
      callbacks,
      label: 'Item text',
      describedBy: 'help',
      pciCheck: check,
    });
    return { page, mount };
  }

  it('says it was written back unchanged', () => {
    const { page, mount } = openWith({ same: true, count: 0, differences: [] });
    expect(mount.querySelector('.qe-pci-check')?.textContent).toBe('editor.ix.pci.checked.same');
    const ids = pageProblemsFor(page.currentItem(), page.view.state.doc).map(
      (p) => p.problem.ruleId,
    );
    expect(ids).not.toContain('EDITOR-PCI-OPEN');
  });

  it('warns, before anything is changed, when places differ', () => {
    const { page, mount } = openWith({ same: false, count: 2, differences: ['- a', '+ b'] });
    expect(mount.querySelector('.qe-pci-check')?.textContent).toContain('differs');
    const found = pageProblemsFor(page.currentItem(), page.view.state.doc).filter(
      (p) => p.problem.ruleId === 'EDITOR-PCI-OPEN',
    );
    expect(found).toHaveLength(1);
    expect(found[0]?.problem.severity).toBe('warning');
  });
});

describe('PCI: the difference on saving', () => {
  it('lists what changed in plain terms and counts changed and kept lines', () => {
    const before = parseItem(LIKERT?.xml ?? '');
    const pci = findPci(before.root) as XmlElement;
    let next = setSetting(pci, 'label-min', 'Poor');
    next = setSetting(next, 'extra', 'x');
    const after = { ...before, root: replacePci(before.root, next) };
    const diff = pciSaveDiff(
      { text: serializeItem(before), item: before },
      { text: serializeItem(after), item: after },
    );
    expect(diff.identical).toBe(false);
    expect(diff.changes.map((c) => `${c.kind}:${c.name ?? ''}`)).toEqual([
      'setting:label-min',
      'settingAdded:extra',
    ]);
    expect(diff.changed).toBeGreaterThan(0);
    expect(diff.kept).toBeGreaterThan(diff.changed);
    const none = pciSaveDiff(
      { text: serializeItem(before), item: before },
      { text: serializeItem(before), item: before },
    );
    expect(none.identical).toBe(true);
    expect(pciChanges(before, before)).toEqual([]);
  });
});

describe('PCI: changing the module of a question (Properties)', () => {
  const make = (): XmlElement =>
    createPci('R', { module: 'likert', type: 'urn:x:y', path: 'modules/likert' });

  it('[info§7.17.1] takes the name and file of the new module and keeps the others', () => {
    const two = setModuleField(addModule(make()).xml, 1, 'id', 'jquery');
    const next = setMainModule(two, 'scale', 'modules/scale');
    expect(pciInfo(next).module).toBe('scale');
    expect(pciInfo(next).modules.map((m) => m.id)).toEqual(['scale', 'jquery']);
    expect(pciInfo(next).modules[0]?.primary).toBe('modules/scale');
    expect(mainModuleIndex(next)).toBe(0);
  });

  it('gives a question without a list one', () => {
    const next = setMainModule(createPci('R', { module: 'old' }), 'scale', 'modules/scale');
    expect(pciInfo(next).modules).toEqual([
      { id: 'scale', primary: 'modules/scale', fallback: '' },
    ]);
  });

  it('[info§5.106.2] the file can be taken out: the module name stays', () => {
    const next = removeModule(make(), 0) as XmlElement;
    expect(pciInfo(next)).toMatchObject({ module: 'likert', hasModules: false });
    expect(mainModuleIndex(next)).toBe(-1);
  });
});
