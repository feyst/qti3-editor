// @vitest-environment jsdom
import { cp } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, within } from '@testing-library/react';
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

const select = (id: string, value: string, at?: ParentNode) => {
  fireEvent.change(ctl(id, at), { target: { value } });
};
const addLine = (name: string) => {
  fireEvent.click(within(document.body).getByText('Add a line…'));
  fireEvent.click(within(document.body).getByRole('menuitem', { name: new RegExp(`^${name}`) }));
};
const rowOf = (n = 0): HTMLElement =>
  document.querySelectorAll<HTMLElement>('fieldset.qe-label-goal')[n] as HTMLElement;
const fields = (pkg: cp.QtiPackage) => cp.readLomRecords(pkg, RES(pkg))[0]?.fields as cp.LomFields;

describe('More lines: lists of structures (md§2.7)', () => {
  it('Also worked on it: a name and a role are written as lifeCycle/contribute, the manifest stays valid', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    addLine('Also worked on it');
    type('label.line.contributor.name', 'Sam de Vries');
    // a name without a role gets a role of the vocabulary that says nothing
    expect(fields(h.pkg()).contributors).toEqual([{ role: 'unknown', entities: ['Sam de Vries'] }]);
    select('label.line.contributor.role', 'editor');
    type('label.line.contributor.date', '2024-05-17');
    expect(fields(h.pkg()).contributors).toEqual([
      { role: 'editor', entities: ['Sam de Vries'], date: '2024-05-17' },
    ]);
    const xml = await expectManifestValid(h.pkg());
    expect(xml).toContain('<lom:value>editor</lom:value>');
  });

  it('Add another and Remove this one: rows are written in order, an empty row is not written', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    addLine('Remark');
    type('label.line.annotation.name', 'First');
    fireEvent.click(ctl('label.line.annotation.add'));
    expect(document.querySelectorAll('fieldset.qe-label-goal').length).toBe(2);
    expect(fields(h.pkg()).annotations?.length).toBe(1);
    type('label.line.annotation.description', 'Second remark', rowOf(1));
    expect(fields(h.pkg()).annotations?.map((a) => a.entity ?? a.description?.['en'])).toEqual([
      'First',
      'Second remark',
    ]);
    await expectManifestValid(h.pkg());
    fireEvent.click(within(rowOf(0)).getByText('Delete this one'));
    expect(fields(h.pkg()).annotations?.length).toBe(1);
    expect(document.querySelectorAll('fieldset.qe-label-goal').length).toBe(1);
    fireEvent.click(within(rowOf(0)).getByText('Delete this one'));
    expect(fields(h.pkg()).annotations ?? []).toEqual([]);
    expect(document.querySelectorAll('fieldset.qe-label-goal').length).toBe(0);
    await expectManifestValid(h.pkg());
  });

  it('Who filled in this label and Number of this label are written under metaMetadata', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    addLine('Who filled in this label');
    type('label.line.metaBy.name', 'Team A');
    expect(fields(h.pkg()).metadataContributors).toEqual([
      { role: 'creator', entities: ['Team A'] },
    ]);
    addLine('Number of this label');
    type('label.line.metaId.catalog', 'urn');
    type('label.line.metaId.entry', 'x-1');
    expect(fields(h.pkg()).metadataIdentifiers).toEqual([{ catalog: 'urn', entry: 'x-1' }]);
    const xml = await expectManifestValid(h.pkg());
    expect(xml).toContain('<lom:metaMetadata>');
  });

  it('Needs this software: kind and name of the first alternative', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    addLine('Needs this software');
    select('label.line.requirement.type', 'operating system');
    select('label.line.requirement.name', 'macos');
    expect(fields(h.pkg()).requirements).toEqual([
      { orComposites: [{ type: 'operating system', name: 'macos' }] },
    ]);
    await expectManifestValid(h.pkg());
  });

  it('Belongs with something else: kind, identifier and description', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    addLine('Belongs with something else');
    select('label.line.relation.kind', 'references');
    type('label.line.relation.catalog', 'doi');
    type('label.line.relation.entry', '10.1/x');
    type('label.line.relation.description', 'The source text');
    expect(fields(h.pkg()).relations).toEqual([
      {
        kind: 'references',
        identifiers: [{ catalog: 'doi', entry: '10.1/x' }],
        description: { en: 'The source text' },
      },
    ]);
    await expectManifestValid(h.pkg());
  });

  it('Subject or level in a list: purpose, source, code and name of the first taxon', async () => {
    const start = buildPackage();
    const h = mount(start, labelOf(RES(start)));
    addLine('Subject or level in a list');
    select('label.line.classification.purpose', 'discipline');
    type('label.line.classification.source', 'SLO');
    type('label.line.classification.id', 'A1');
    type('label.line.classification.entry', 'Geography');
    expect(fields(h.pkg()).classifications).toEqual([
      {
        purpose: 'discipline',
        paths: [{ source: { en: 'SLO' }, taxons: [{ id: 'A1', entry: { en: 'Geography' } }] }],
      },
    ]);
    await expectManifestValid(h.pkg());
  });

  it('keeps what a row does not show: a second taxon and a second alternative stay when the first is edited', () => {
    const start = buildPackage();
    cp.setLom(start, RES(start), {
      classifications: [
        {
          purpose: 'discipline',
          paths: [
            {
              source: { en: 'SLO' },
              taxons: [
                { id: 'A', entry: { en: 'One' } },
                { id: 'B', entry: { en: 'Two' } },
              ],
            },
          ],
        },
      ],
      requirements: [
        {
          orComposites: [
            { type: 'browser', name: 'opera' },
            { type: 'browser', name: 'amaya' },
          ],
        },
      ],
    });
    const h = mount(start, labelOf(RES(start)));
    type('label.line.classification.entry', 'Uno');
    select('label.line.requirement.name', 'any');
    const f = fields(h.pkg());
    expect(f.classifications?.[0]?.paths[0]?.taxons).toEqual([
      { id: 'A', entry: { en: 'Uno' } },
      { id: 'B', entry: { en: 'Two' } },
    ]);
    expect(f.requirements?.[0]?.orComposites).toEqual([
      { type: 'browser', name: 'any' },
      { type: 'browser', name: 'amaya' },
    ]);
  });

  it('[cp-3.0.1:lom:orComposite] md§2.7 (requirement/orComposite): every alternative of a requirement is shown, one is added and removed, an empty one is not written', async () => {
    const start = buildPackage();
    cp.setLom(start, RES(start), {
      requirements: [
        {
          orComposites: [
            { type: 'browser', name: 'opera', minimumVersion: '9' },
            { type: 'browser', name: 'amaya' },
          ],
        },
      ],
    });
    const h = mount(start, labelOf(RES(start)));
    expect(
      document.querySelectorAll('[data-control-id="label.line.requirement.name"]'),
    ).toHaveLength(2);
    const second = document.querySelectorAll<HTMLElement>(
      'fieldset.qe-label-part',
    )[1] as HTMLElement;
    select('label.line.requirement.name', 'any', second);
    type('label.line.requirement.minimumVersion', '12', second);
    type('label.line.requirement.maximumVersion', '', second);
    expect(fields(h.pkg()).requirements?.[0]?.orComposites).toEqual([
      { type: 'browser', name: 'opera', minimumVersion: '9' },
      { type: 'browser', name: 'any', minimumVersion: '12' },
    ]);
    expect(ctl('label.line.requirement.minimumVersion').value).toBe('9');
    fireEvent.click(ctl('label.line.requirement.addPart'));
    expect(document.querySelectorAll('fieldset.qe-label-part')).toHaveLength(3);
    // a draft alternative is not written
    expect(fields(h.pkg()).requirements?.[0]?.orComposites).toHaveLength(2);
    const third = document.querySelectorAll<HTMLElement>(
      'fieldset.qe-label-part',
    )[2] as HTMLElement;
    select('label.line.requirement.type', 'operating system', third);
    select('label.line.requirement.name', 'macos', third);
    expect(fields(h.pkg()).requirements?.[0]?.orComposites[2]).toEqual({
      type: 'operating system',
      name: 'macos',
    });
    fireEvent.click(ctl('label.line.requirement.removePart', second));
    expect(fields(h.pkg()).requirements?.[0]?.orComposites).toEqual([
      { type: 'browser', name: 'opera', minimumVersion: '9' },
      { type: 'operating system', name: 'macos' },
    ]);
    await expectManifestValid(h.pkg());
  });

  it('a list line that arrives is shown, and the lines are offered under Add a line… until they are on the label', () => {
    const start = buildPackage();
    cp.setLom(start, RES(start), {
      annotations: [{ entity: 'Pat', description: { en: 'Check' } }],
    });
    mount(start, labelOf(RES(start)));
    expect(ctl('label.line.annotation.name').value).toBe('Pat');
    fireEvent.click(within(document.body).getByText('Add a line…'));
    const items = [...document.querySelectorAll('[role="menuitem"]')].map((e) => e.textContent);
    expect(items.some((t) => t.startsWith('Also worked on it'))).toBe(true);
    expect(items.some((t) => t.startsWith('Remark'))).toBe(false);
  });

  it('registers a control id for everything it renders, and every id of a list line has a text and an XSD path', () => {
    const start = buildPackage();
    mount(start, labelOf(RES(start)));
    for (const name of [
      'Also worked on it',
      'Who filled in this label',
      'Number of this label',
      'Needs this software',
      'Belongs with something else',
      'Remark',
      'Subject or level in a list',
    ])
      addLine(name);
    const ids = new Set(
      [...document.querySelectorAll('[data-control-id^="label.line."]')].map((e) =>
        e.getAttribute('data-control-id'),
      ),
    );
    expect(ids.size).toBeGreaterThan(25);
    for (const id of ids) {
      expect(Object.keys(CONTROLS), String(id)).toContain(id);
      const info = (LABEL_CONTROLS as Record<string, { xsdPath: string }>)[String(id)];
      expect(info?.xsdPath, String(id)).toMatch(/^lom:/);
    }
  });
});
