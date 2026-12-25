// @vitest-environment jsdom
import { cp } from '@qti3-editor/qti-model';
import { act, cleanup, fireEvent, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONTROLS } from '../../controls';
import { LABEL_CONTROLS } from './controls';
import { Label } from './Label';
import { buildPackage, manifestXml, mount, resourceOf } from './testkit';

// Validating against the CP schema compiles it in WebAssembly the first time.
vi.setConfig({ testTimeout: 180_000 });
afterEach(cleanup);

type XsdHelpers = {
  validateXsd: (
    x: Record<string, string>,
  ) => Promise<Record<string, { valid: boolean; errors: string[]; schema?: string }>>;
};
const helpers = import.meta.glob<XsdHelpers>('../../../../../../packages/editor/test/helpers.ts');

/** The manifest the package is written as, validated against the CP 3.0.1 schema. */
async function expectManifestValid(pkg: cp.QtiPackage): Promise<string> {
  const load = Object.values(helpers)[0];
  if (!load) throw new Error('no XSD helpers');
  const xml = manifestXml(pkg);
  const r = (await (await load()).validateXsd({ manifest: xml }))['manifest'];
  expect({ errors: r?.errors ?? ['no result'], schema: r?.schema }).toEqual({
    errors: [],
    schema: 'cp-3.0.1',
  });
  return xml;
}

const ctl = (id: string, at: ParentNode = document): HTMLInputElement => {
  const el = at.querySelector<HTMLInputElement>(`[data-control-id="${id}"]`);
  if (!el) throw new Error(`no control ${id}`);
  return el;
};
const type = (id: string, value: string, at?: ParentNode) => {
  fireEvent.change(ctl(id, at), { target: { value } });
};

const RES = (pkg: cp.QtiPackage, path = 'items/q1.xml') => ({ resource: resourceOf(pkg, path) });

function labelOf(owner: 'manifest' | { resource: string }) {
  return (pkg: cp.QtiPackage, edit: Parameters<typeof Label>[0]['edit']) => (
    <Label pkg={pkg} owner={owner} edit={edit} />
  );
}

describe('the label: LOM fields (md§2.7, CP 3.0.1 ResourceMetadataDType)', () => {
  it('registers a control id for everything it renders', () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    const ids = new Set(
      [...h.result.container.querySelectorAll('[data-control-id]')].map((e) =>
        e.getAttribute('data-control-id'),
      ),
    );
    for (const id of ids) expect(Object.keys(CONTROLS), String(id)).toContain(id);
    for (const [id, info] of Object.entries(LABEL_CONTROLS)) {
      expect(CONTROLS[id as keyof typeof CONTROLS].where).toBe('package');
      expect(info.xsdPath.length).toBeGreaterThan(0);
    }
  });

  it('Title: the title of the question and the first title text of its label say the same (PKG-04)', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    type('label.title', 'Spring tides');
    const pkg = h.pkg();
    const doc = cp.bytesToText(pkg.files.get('items/q1.xml') as Uint8Array);
    expect(doc).toContain('title="Spring tides"');
    expect(cp.readLomRecords(pkg, RES(pkg))[0]?.fields.title).toEqual({ en: 'Spring tides' });
    expect(h.keys.at(-1)).toMatch(/^label\.title:/);
    // an empty title is refused and changes nothing
    type('label.title', '');
    expect(cp.bytesToText(h.pkg().files.get('items/q1.xml') as Uint8Array)).toContain(
      'title="Spring tides"',
    );
    expect(within(h.result.container).getByText('A title cannot be empty.')).toBeTruthy();
    await expectManifestValid(h.pkg());
  });

  it('Description, Keywords, Author, Status, Kind, Copyright, Rights are written under their LOM names', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    type('label.description', 'About tides');
    // while the author types, the field keeps the text (it has focus)
    act(() => {
      ctl('label.keywords').focus();
    });
    type('label.keywords', 'moon, tide ,');
    type('label.author', 'A. Teacher; B. Writer');
    type('label.status', 'final');
    type('label.kind', 'exercise');
    type('label.copyright', 'yes');
    type('label.rights', 'CC BY 4.0');
    const pkg = h.pkg();
    const f = cp.readLomRecords(pkg, RES(pkg))[0]?.fields;
    expect(f?.description).toEqual({ en: 'About tides' });
    expect(f?.keywords).toEqual({ en: ['moon', 'tide'] });
    expect(f?.authors).toEqual(['A. Teacher', 'B. Writer']);
    expect(f?.status).toBe('final');
    expect(f?.learningResourceType).toBe('exercise');
    expect(f?.copyright).toBe(true);
    expect(f?.rights).toEqual({ en: 'CC BY 4.0' });
    const xml = await expectManifestValid(pkg);
    expect(xml).toContain('<lom:value>final</lom:value>');
    expect(xml).toContain('<lom:source>LOMv1.0</lom:source>');
    // the text field keeps what the author typed, also when the model normalises it
    expect(ctl('label.keywords').value).toBe('moon, tide ,');
    act(() => {
      ctl('label.keywords').blur();
    });
    expect(ctl('label.keywords').value).toBe('moon, tide');
    // a choice can be taken back
    type('label.status', '');
    expect(cp.readLomRecords(h.pkg(), RES(h.pkg()))[0]?.fields.status).toBeUndefined();
    await expectManifestValid(h.pkg());
  });

  it('a label that is not written yet is made with the identifier, title, language and format of the question', async () => {
    const start = buildPackage();
    // opened without LOM: take it off first
    const r = cp.getResources(start.manifest.root).find((x) => x.href === 'items/q1.xml');
    const md = r?.element.children.find((c) => c.kind === 'element' && c.name === 'metadata');
    if (md?.kind === 'element')
      md.children = md.children.filter((c) => !(c.kind === 'element' && c.name === 'lom'));
    const h = mount(start, labelOf(RES(start)));
    expect(cp.readLomRecords(start, RES(start))).toEqual([]);
    type('label.status', 'draft');
    const f = cp.readLomRecords(h.pkg(), RES(h.pkg()))[0]?.fields;
    expect(f?.status).toBe('draft');
    expect(f?.identifiers).toEqual([{ entry: 'q1' }]);
    expect(f?.title).toEqual({ en: 'Spring tide' });
    expect(f?.languages).toEqual(['en']);
    expect(f?.format).toBe('text/x-imsqti-item-xml');
    await expectManifestValid(h.pkg());
  });

  it('Language: sets the language of the question, names it first and keeps the others', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    // the label names nl already, as the label of a bilingual question would
    type('label.language', 'nl');
    const pkg = h.pkg();
    expect(cp.bytesToText(pkg.files.get('items/q1.xml') as Uint8Array)).toContain('xml:lang="nl"');
    const f = cp.readLomRecords(pkg, RES(pkg))[0]?.fields;
    expect(f?.languages).toEqual(['nl', 'en']);
    // the title text that carried the old language moves with the question
    expect(f?.title).toEqual({ nl: 'Spring tide' });
    await expectManifestValid(pkg);
  });

  it('Texts of this label in: adds a language and writes the second text in the same record (ADR 0041)', async () => {
    const start = buildPackage();
    const seen: Array<string | null> = [];
    const h = mount(start, (pkg, edit) => (
      <Label
        pkg={pkg}
        owner={RES(start)}
        edit={edit}
        onLanguage={(l) => {
          seen.push(l);
        }}
      />
    ));
    type('label.view', '+nl');
    expect(seen.at(-1)).toBe('nl');
    expect(cp.readLomRecords(h.pkg(), RES(h.pkg()))[0]?.fields.languages).toEqual(['en', 'nl']);
    // now in Nederlands: the title is a text of the label only, the question keeps its title
    type('label.title', 'Springtij');
    type('label.description', 'Over springtij');
    const pkg = h.pkg();
    const f = cp.readLomRecords(pkg, RES(pkg))[0]?.fields;
    expect(f?.title).toEqual({ en: 'Spring tide', nl: 'Springtij' });
    expect(f?.description).toEqual({ nl: 'Over springtij' });
    expect(cp.bytesToText(pkg.files.get('items/q1.xml') as Uint8Array)).toContain(
      'title="Spring tide"',
    );
    const xml = await expectManifestValid(pkg);
    expect(xml.match(/<lom:lom>/g)?.length ?? xml.match(/<lom:lom[ >]/g)?.length).toBe(3);
  });

  it('never fills a language in: a text without language stays without (ADR 0038)', async () => {
    const start = cp.createPackage({ identifier: 'PKG' });
    cp.addItem(start, (await import('./testkit')).item('q9', 'No language', undefined), {
      path: 'items/q9.xml',
    });
    cp.finalizePackage(start);
    const owner = { resource: resourceOf(start, 'items/q9.xml') };
    const h = mount(start, labelOf(owner));
    type('label.description', 'Plain');
    const f = cp.readLomRecords(h.pkg(), owner)[0]?.fields;
    expect(f?.description).toEqual({ '': 'Plain' });
    expect(f?.languages).toEqual([]);
    expect(manifestXml(h.pkg())).not.toContain('language="');
    await expectManifestValid(h.pkg());
  });
});

describe('the label of the package (imscp:schema, imscp:manifest/@identifier)', () => {
  it('Kind of package, Identifier and Title; the identifier must be an xs:ID not used by a line', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf('manifest'));
    type('label.schema', 'QTI Item Bank');
    type('label.title', 'Tides');
    type('label.identifier', '1bad');
    expect(h.pkg().manifest.root.attributes['identifier']).toBe('PKG');
    type('label.identifier', resourceOf(start, 'items/q1.xml'));
    expect(h.pkg().manifest.root.attributes['identifier']).toBe('PKG');
    type('label.identifier', 'TIDES');
    const xml = await expectManifestValid(h.pkg());
    expect(xml).toContain('<schema>QTI Item Bank</schema>');
    expect(xml).toContain('identifier="TIDES"');
    expect(cp.readLomRecords(h.pkg(), 'manifest')[0]?.fields.title).toEqual({ '': 'Tides' });
  });

  it('Language of the package: the content language first, then the languages in use; Add the languages the package uses', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf('manifest'));
    type('label.language', 'en');
    expect(cp.readLomRecords(h.pkg(), 'manifest')[0]?.fields.languages).toEqual(['en', 'nl']);
    await expectManifestValid(h.pkg());
  });

  it('shows the language gap with an action that names every language the package uses', async () => {
    const start = buildPackage();
    const setup = mount(start, labelOf('manifest'));
    type('label.title', 'Tides', setup.result.container);
    cleanup();
    const h = mount(setup.pkg(), labelOf('manifest'));
    expect(within(h.result.container).getByText(/The documents use en, nl/)).toBeTruthy();
    fireEvent.click(ctl('label.addPackageLanguages'));
    expect(cp.readLomRecords(h.pkg(), 'manifest')[0]?.fields.languages).toEqual(['en', 'nl']);
    await expectManifestValid(h.pkg());
  });
});

describe('QTI metadata: the two values a person gives (md§2.3 scoringMode, toolVendor)', () => {
  it('Scored by and Maker of the tool end up in qtim:qtiMetadata, in schema order', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    fireEvent.click(ctl('label.scoredByPerson'));
    fireEvent.click(ctl('label.scoredByMachine'));
    type('label.vendor', 'Acme Tools');
    const xml = await expectManifestValid(h.pkg());
    expect(xml).toContain('<qtim:toolVendor>Acme Tools</qtim:toolVendor>');
    expect(xml).toContain('<qtim:scoringMode>human</qtim:scoringMode>');
    expect(xml).toContain('<qtim:scoringMode>externalmachine</qtim:scoringMode>');
    fireEvent.click(ctl('label.scoredByPerson'));
    type('label.vendor', '');
    const after = await expectManifestValid(h.pkg());
    expect(after).not.toContain('<qtim:scoringMode>human</qtim:scoringMode>');
    expect(after).not.toContain('toolVendor');
    expect(after).toContain('externalmachine');
    type('label.vendor', 'x'.repeat(257));
    expect(h.pkg()).toBeTruthy();
    expect(manifestXml(h.pkg())).not.toContain('xxxxxxxx');
  });

  it('How the student answers is a free line, at most 256 characters, written as interactionKind', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    type('label.interactionKind', 'drawing on a map');
    const xml = await expectManifestValid(h.pkg());
    expect(xml).toContain('<qtim:interactionKind>drawing on a map</qtim:interactionKind>');
    type('label.interactionKind', 'x'.repeat(257));
    expect(manifestXml(h.pkg())).not.toContain('xxxxxxxx');
    type('label.interactionKind', '');
    expect(await expectManifestValid(h.pkg())).not.toContain('interactionKind');
  });

  it('the automatic part is text with no fields', () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    const auto = h.result.container.querySelector('.qe-label-auto') as HTMLElement;
    expect(auto.querySelector('input,select,textarea')).toBeNull();
    expect(within(auto).getByText('Multiple choice')).toBeTruthy();
    expect(within(auto).getByText('Filled in automatically')).toBeTruthy();
  });
});

describe('accessible names', () => {
  it('every field of a goal and of the label has its label', () => {
    const start = buildPackage();
    mount(start, labelOf(RES(start)));
    fireEvent.click(ctl('label.goal.add'));
    for (const name of [
      'Goal',
      'Web address',
      'Code',
      'Title',
      'Description',
      'Keywords',
      'Author',
      'Status',
      'Rights and licence',
      'Texts of this label in',
    ])
      expect(within(document.body).getByLabelText(name), name).toBeTruthy();
  });
});

describe('Learning goals (CSM impl§6.4, csm 1.1 XSD)', () => {
  const goalRow = (n = 0) => document.querySelectorAll('fieldset.qe-label-goal')[n] as HTMLElement;

  it('Add a learning goal: an address alone is enough, the code is taken from it and stays changeable', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    fireEvent.click(ctl('label.goal.add'));
    // not written until it can be: a goal needs a web address or a code
    expect(cp.readCurriculumStandards(h.pkg(), RES(h.pkg()))).toBeUndefined();
    expect(within(goalRow()).getByText(/Not written yet/)).toBeTruthy();
    type('label.goal.label', 'Can explain tides', goalRow());
    type('label.goal.uri', 'https://case.example/CFItems/8f1c-77', goalRow());
    expect(cp.readCurriculumStandards(h.pkg(), RES(h.pkg()))?.goals).toEqual([
      { guid: '8f1c-77', label: 'Can explain tides', uri: 'https://case.example/CFItems/8f1c-77' },
    ]);
    const guid = ctl('label.goal.guid', goalRow());
    expect(guid.value).toBe('');
    expect(guid.placeholder).toBe('8f1c-77 (from the address)');
    type('label.goal.guid', 'MY-CODE', goalRow());
    expect(cp.readCurriculumStandards(h.pkg(), RES(h.pkg()))?.goals[0]?.guid).toBe('MY-CODE');
    const xml = await expectManifestValid(h.pkg());
    expect(xml).toContain('<csm:GUID>MY-CODE</csm:GUID>');
    expect(xml).toContain(
      '<csm:caseItemURI>https://case.example/CFItems/8f1c-77</csm:caseItemURI>',
    );
  });

  it('refuses an address that is not an https:// address without spaces', () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    fireEvent.click(ctl('label.goal.add'));
    type('label.goal.uri', 'not an address', goalRow());
    expect(within(goalRow()).getByText(/starts with https/)).toBeTruthy();
    expect(cp.readCurriculumStandards(h.pkg(), RES(h.pkg()))).toBeUndefined();
  });

  it('Whose list, region, version…: goals with the same three values share one setOfGUIDs', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    for (const [n, code] of [
      [0, 'A'],
      [1, 'B'],
      [2, 'C'],
    ] as const) {
      fireEvent.click(ctl('label.goal.add'));
      type('label.goal.guid', code, goalRow(n));
      fireEvent.click(within(goalRow(n)).getByText('Whose list, region, version…'));
      type('label.goal.provider', 'SLO', goalRow(n));
      type('label.goal.region', n === 2 ? 'BE' : 'NL', goalRow(n));
      type('label.goal.version', '2024', goalRow(n));
    }
    const xml = await expectManifestValid(h.pkg());
    expect(xml.match(/<csm:setOfGUIDs /g)?.length).toBe(2);
    expect(xml.match(/<csm:curriculumStandardsMetadata /g)?.length).toBe(1);
    expect(xml).toContain('providerId="SLO"');
  });

  it('Goals for a part only…: Part is a choice of the identifiers of the document and says one set per label', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    fireEvent.click(ctl('label.goal.add'));
    type('label.goal.guid', 'A', goalRow(0));
    fireEvent.click(within(document.body).getByText('Goals for a part only…'));
    expect(document.body.textContent).toContain('one set of goals for each label');
    type('label.goal.about', 'The first choice', document.body);
    type('label.goal.part', 'RESPONSE', document.body);
    const cs = cp.readCurriculumStandards(h.pkg(), RES(h.pkg()));
    expect(cs).toMatchObject({ resourceLabel: 'The first choice', resourcePartId: 'RESPONSE' });
    expect(manifestXml(h.pkg())).toContain('resourcePartId="RESPONSE"');
    await expectManifestValid(h.pkg());
  });

  it('Part says per kind what a part is: a score of an item, a question of a package (C-triage 2026-12-25)', () => {
    const start = buildPackage();
    mount(start, labelOf(RES(start)));
    fireEvent.click(ctl('label.goal.add'));
    type('label.goal.guid', 'A', goalRow(0));
    fireEvent.click(within(document.body).getByText('Goals for a part only…'));
    expect(document.body.textContent).toContain(
      'one part of the item, for instance one of its scores',
    );
    expect(document.body.textContent).not.toContain('two questions');
    cleanup();
    const whole = buildPackage();
    mount(whole, labelOf('manifest'));
    fireEvent.click(ctl('label.goal.add'));
    type('label.goal.guid', 'A', goalRow(0));
    fireEvent.click(within(document.body).getByText('Goals for a part only…'));
    expect(document.body.textContent).toContain(
      'one part of the package, for instance one of its questions',
    );
  });

  it('Remove this goal takes the set away with its last goal', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    fireEvent.click(ctl('label.goal.add'));
    type('label.goal.guid', 'A', goalRow());
    expect(cp.readCurriculumStandards(h.pkg(), RES(h.pkg()))?.goals.length).toBe(1);
    fireEvent.click(ctl('label.goal.remove', goalRow()));
    expect(cp.readCurriculumStandards(h.pkg(), RES(h.pkg()))).toBeUndefined();
    expect(manifestXml(h.pkg())).not.toContain('curriculumStandardsMetadataSet');
    await expectManifestValid(h.pkg());
  });

  it('keeps a goal layout that was read until the author adds or changes a goal', async () => {
    const start = buildPackage();
    const owner = RES(start);
    cp.setCurriculumStandards(start, owner, {
      goals: [
        { guid: 'A', provider: 'P1' },
        { guid: 'B', provider: 'P2' },
        { guid: 'C', provider: 'P1' },
      ],
    });
    const before = JSON.stringify(start.manifest);
    const h = mount(start, labelOf(owner));
    expect(document.querySelectorAll('fieldset.qe-label-goal').length).toBe(3);
    expect(JSON.stringify(h.pkg().manifest)).toBe(before);
    type('label.goal.label', 'Named', goalRow(1));
    expect(cp.readCurriculumStandards(h.pkg(), owner)?.goals.map((g) => g.guid)).toEqual([
      'A',
      'C',
      'B',
    ]);
    await expectManifestValid(h.pkg());
  });
});

describe('More lines: Add a line…', () => {
  it('offers the lines the model can write by rubric; Version and a Number in another system', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    fireEvent.click(within(document.body).getByText('Add a line…'));
    const items = [...document.querySelectorAll('[role="menuitem"]')].map((e) => e.textContent);
    expect(items).toContain('Number in another system');
    expect(items).toContain('Version');
    expect(items.some((t) => t.startsWith('Difficulty'))).toBe(true);
    fireEvent.click(within(document.body).getByRole('menuitem', { name: 'Version' }));
    type('label.version', '2.1');
    fireEvent.click(within(document.body).getByText('Add a line…'));
    fireEvent.click(
      within(document.body).getByRole('menuitem', { name: 'Number in another system' }),
    );
    type('label.otherId.catalog', 'doi');
    type('label.otherId.entry', '10.1000/xyz');
    const pkg = h.pkg();
    const f = cp.readLomRecords(pkg, RES(pkg))[0]?.fields;
    expect(f?.version).toEqual({ en: '2.1' });
    expect(f?.identifiers).toEqual([{ entry: 'q1' }, { catalog: 'doi', entry: '10.1000/xyz' }]);
    const xml = await expectManifestValid(pkg);
    expect(xml).toContain('<lom:catalog>doi</lom:catalog>');
  });

  it('writes the one-value lines into the LOM record and the manifest stays XSD-valid (md§2.7)', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    const add = (name: string) => {
      fireEvent.click(within(document.body).getByText('Add a line…'));
      fireEvent.click(
        within(document.body).getByRole('menuitem', { name: new RegExp(`^${name}`) }),
      );
    };
    add('Difficulty');
    fireEvent.change(
      document.querySelector(
        'select[data-control-id="label.line.difficulty"]',
      ) as HTMLSelectElement,
      {
        target: { value: 'easy' },
      },
    );
    add('Where it is used');
    fireEvent.change(
      document.querySelector('select[data-control-id="label.line.context"]') as HTMLSelectElement,
      {
        target: { value: 'school' },
      },
    );
    add('Time a student needs');
    type('label.line.time', 'PT30M');
    add('Costs money');
    fireEvent.change(
      document.querySelector('select[data-control-id="label.line.cost"]') as HTMLSelectElement,
      {
        target: { value: 'no' },
      },
    );
    add('Time, place or culture it is about');
    type('label.line.coverage', 'Netherlands, 2024');
    add('Web address where it can be found');
    type('label.line.location', 'https://example.org/q1');
    const pkg = h.pkg();
    const f = cp.readLomRecords(pkg, RES(pkg))[0]?.fields;
    expect(f?.difficulty).toBe('easy');
    expect(f?.context).toEqual(['school']);
    expect(f?.learningTime).toBe('PT30M');
    expect(f?.cost).toBe(false);
    expect(f?.coverage).toEqual([{ en: 'Netherlands, 2024' }]);
    expect(f?.locations).toEqual(['https://example.org/q1']);
    await expectManifestValid(pkg);
  });

  it('removes a one-value line from the record', () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    fireEvent.click(within(document.body).getByText('Add a line…'));
    fireEvent.click(within(document.body).getByRole('menuitem', { name: /^Difficulty/ }));
    fireEvent.change(
      document.querySelector(
        'select[data-control-id="label.line.difficulty"]',
      ) as HTMLSelectElement,
      {
        target: { value: 'easy' },
      },
    );
    fireEvent.click(
      within(document.body).getByRole('button', { name: 'Delete the line Difficulty' }),
    );
    const f = cp.readLomRecords(h.pkg(), RES(h.pkg()))[0]?.fields;
    expect(f?.difficulty).toBeUndefined();
  });

  it('the Escape key closes the menu and gives the focus back to the button', () => {
    const start = buildPackage();
    mount(start, labelOf(RES(start)));
    const button = within(document.body).getByText('Add a line…');
    fireEvent.click(button);
    const menu = document.querySelector('[role="menu"]') as HTMLElement;
    expect(menu).toBeTruthy();
    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(button);
  });
});

describe('Kept as it arrived, and a label in a file of its own (impl§6.3)', () => {
  it('shows a foreign element of file/metadata and Remove takes it out', async () => {
    const start = buildPackage();
    const owner = RES(start);
    const res = cp.getResources(start.manifest.root).find((r) => r.identifier === owner.resource);
    const file = res?.element.children.find((c) => c.kind === 'element' && c.name === 'file');
    if (file?.kind === 'element')
      file.children.push({
        kind: 'element',
        name: 'metadata',
        prefix: file.prefix,
        ns: file.ns,
        namespaces: {},
        attributes: {},
        children: [
          {
            kind: 'element',
            name: 'thing',
            prefix: 'x',
            ns: 'urn:example:x',
            namespaces: { x: 'urn:example:x' },
            attributes: {},
            children: [{ kind: 'text', value: 'hello' }],
          },
        ],
      });
    const h = mount(start, labelOf(owner));
    expect(within(document.body).getByText(/x:thing = hello/)).toBeTruthy();
    expect(within(document.body).getByText('Kept as it arrived')).toBeTruthy();
    fireEvent.click(ctl('label.kept.remove'));
    expect(
      cp.writePackage(h.pkg()).messages.filter((m) => m.code === 'cp.file-metadata-foreign'),
    ).toEqual([]);
    expect(within(document.body).queryByText(/x:thing/)).toBeNull();
    await expectManifestValid(h.pkg());
  });

  it('shows a LOM line the editor has no field for with its words, and the advice against it', () => {
    const start = buildPackage();
    const owner = RES(start);
    const res = cp.getResources(start.manifest.root).find((r) => r.identifier === owner.resource);
    const md = res?.element.children.find((c) => c.kind === 'element' && c.name === 'metadata');
    const lom =
      md?.kind === 'element'
        ? md.children.find((c) => c.kind === 'element' && c.name === 'lom')
        : undefined;
    const educational = {
      kind: 'element' as const,
      name: 'educational',
      prefix: 'lom',
      ns: cp.LOM_NAMESPACE,
      namespaces: {},
      attributes: {},
      children: [
        {
          kind: 'element' as const,
          name: 'difficulty',
          prefix: 'lom',
          ns: cp.LOM_NAMESPACE,
          namespaces: {},
          attributes: {},
          children: [
            {
              kind: 'element' as const,
              name: 'source',
              prefix: 'lom',
              ns: cp.LOM_NAMESPACE,
              namespaces: {},
              attributes: {},
              children: [{ kind: 'text' as const, value: 'LOMv1.0' }],
            },
            {
              kind: 'element' as const,
              name: 'value',
              prefix: 'lom',
              ns: cp.LOM_NAMESPACE,
              namespaces: {},
              attributes: {},
              children: [{ kind: 'text' as const, value: 'easy' }],
            },
          ],
        },
      ],
    };
    if (lom?.kind === 'element') lom.children.push(educational);
    const h = mount(start, labelOf(owner));
    expect(within(document.body).getByText(/Difficulty = easy: not advised for QTI/)).toBeTruthy();
    fireEvent.click(ctl('label.kept.remove'));
    expect(manifestXml(h.pkg())).not.toContain('difficulty');
  });
});

function withExternalLom(): { pkg: cp.QtiPackage; owner: { resource: string } } {
  const pkg = buildPackage();
  const owner = { resource: resourceOf(pkg, 'items/q2.xml') };
  cp.setLom(pkg, owner, { title: {}, identifiers: [], languages: [], format: undefined });
  const file = 'meta/q2.xml';
  cp.addFile(
    pkg,
    file,
    cp.textToBytes(
      '<lom xmlns="http://ltsc.ieee.org/xsd/LOM"><general><title><string language="nl">Titel</string></title></general><lifeCycle><status><source>LOMv1.0</source><value>draft</value></status></lifeCycle></lom>',
    ),
  );
  cp.addResource(pkg.manifest.root, {
    identifier: 'M-q2',
    type: 'resourcemetadata/xml',
    href: file,
    files: [file],
  });
  const q2 = cp.getResources(pkg.manifest.root).find((r) => r.identifier === owner.resource);
  q2?.element.children.push({
    kind: 'element',
    name: 'dependency',
    prefix: null,
    ns: q2.element.ns,
    namespaces: {},
    attributes: { identifierref: 'M-q2' },
    children: [],
  });
  return { pkg, owner };
}

describe('a label in a file of its own (impl§6.3, ADR 0041 §3)', () => {
  it('shows what the file holds, changes it in that file, and brings it into the label', async () => {
    const { pkg: start, owner } = withExternalLom();
    const h = mount(start, labelOf(owner));
    expect(within(document.body).getByText('In a file of its own')).toBeTruthy();
    expect(within(document.body).getByText(/q2\.xml holds: “Titel”; “draft”/)).toBeTruthy();
    // what is filled in goes into the file; the manifest gets no record (ADR 0041)
    type('label.status', 'final');
    expect(cp.bytesToText(h.pkg().files.get('meta/q2.xml') as Uint8Array)).toMatch(
      />final<\/(lom:)?value>/,
    );
    expect(cp.readLomRecords(h.pkg(), owner).map((r) => r.source)).toEqual(['meta/q2.xml']);
    fireEvent.click(ctl('label.bringIn'));
    const pkg = h.pkg();
    expect(pkg.files.has('meta/q2.xml')).toBe(false);
    expect(cp.getResources(pkg.manifest.root).map((r) => r.identifier)).not.toContain('M-q2');
    const records = cp.readLomRecords(pkg, owner);
    expect(records.map((r) => r.source)).toEqual(['manifest']);
    expect(records[0]?.fields.status).toBe('final');
    expect(records[0]?.fields.title).toEqual({ nl: 'Titel' });
    const xml = await expectManifestValid(pkg);
    expect(xml).not.toContain('M-q2');
    expect(within(document.body).queryByText('In a file of its own')).toBeNull();
  });

  it('does not move a file that holds a line the editor only keeps as it is', () => {
    const { pkg: start, owner } = withExternalLom();
    start.files.set(
      'meta/q2.xml',
      cp.textToBytes(
        '<lom xmlns="http://ltsc.ieee.org/xsd/LOM"><general><title><string language="nl">Titel</string></title></general><classification><purpose><source>LOMv1.0</source><value>discipline</value></purpose></classification></lom>',
      ),
    );
    mount(start, labelOf(owner));
    expect(ctl('label.bringIn').hasAttribute('disabled')).toBe(true);
    expect(document.body.textContent).toContain('stay in the file');
  });
});

describe('Add the languages the package uses (ADR 0051 §3, PKG-06)', () => {
  it('names the missing languages after the ones a label has, and leaves a label without record alone', async () => {
    const { addPackageLanguages } = await import('./addPackageLanguages');
    const pkg = buildPackage();
    cp.setLom(pkg, 'manifest', { languages: ['nl'] });
    const q1 = { resource: resourceOf(pkg, 'items/q1.xml') };
    cp.setLom(pkg, q1, { languages: [] });
    const changed = addPackageLanguages(pkg);
    expect(cp.readLomRecords(pkg, 'manifest')[0]?.fields.languages).toEqual(['nl', 'en']);
    expect(cp.readLomRecords(pkg, q1)[0]?.fields.languages).toEqual(['en']);
    expect(changed).toContainEqual('manifest');
    // a second run changes nothing
    expect(addPackageLanguages(pkg)).toEqual([]);
    await expectManifestValid(pkg);
  });
});
