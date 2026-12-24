// @vitest-environment jsdom
import { cp } from '@qti3-editor/qti-model';
import { act, cleanup, fireEvent, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LabelForMany } from './LabelForMany';
import { buildPackage, manifestXml, mount, resourceOf } from './testkit';

vi.setConfig({ testTimeout: 180_000 });
afterEach(cleanup);

type XsdHelpers = {
  validateXsd: (
    x: Record<string, string>,
  ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
};
const helpers = import.meta.glob<XsdHelpers>('../../../../../../packages/editor/test/helpers.ts');
async function expectValid(pkg: cp.QtiPackage): Promise<void> {
  const load = Object.values(helpers)[0];
  if (!load) throw new Error('no XSD helpers');
  const r = (await (await load()).validateXsd({ manifest: manifestXml(pkg) }))['manifest'];
  expect(r?.errors).toEqual([]);
}

const ctl = (id: string): HTMLInputElement => {
  const el = document.querySelector<HTMLInputElement>(`[data-control-id="${id}"]`);
  if (!el) throw new Error(`no control ${id}`);
  return el;
};
const type = (id: string, value: string) => {
  fireEvent.change(ctl(id), { target: { value } });
};
const ok = (count: number) =>
  within(document.body).getByRole('button', { name: `Put it on ${String(count)} labels` });

function open(pkg: cp.QtiPackage, paths: string[]) {
  const closed: boolean[] = [];
  const h = mount(pkg, (p, edit) => (
    <LabelForMany
      pkg={p}
      resources={paths.map((x) => resourceOf(pkg, x))}
      edit={edit}
      onClose={() => {
        closed.push(true);
      }}
    />
  ));
  return { h, closed };
}

describe('Label for these n… (ADR 0051, ADR 0050; md§2.7, impl§6.4)', () => {
  it('puts a status, an author, a language and a learning goal on every chosen label, in one undo step', async () => {
    const start = buildPackage();
    const { h } = open(start, ['items/q1.xml', 'items/q2.xml', 'items/q3.xml']);
    type('label.many.status', 'draft');
    type('label.many.author', 'A. Teacher');
    type('label.many.language', 'fr');
    type('label.many.goal', 'Can explain tides');
    type('label.many.goalUri', 'https://case.example/CFItems/77');
    await act(async () => {
      fireEvent.click(ok(3));
      await Promise.resolve();
    });
    const pkg = h.pkg();
    for (const p of ['items/q1.xml', 'items/q2.xml', 'items/q3.xml']) {
      const owner = { resource: resourceOf(pkg, p) };
      const f = cp.readLomRecords(pkg, owner)[0]?.fields;
      expect(f?.status, p).toBe('draft');
      expect(f?.authors, p).toEqual(['A. Teacher']);
      expect(f?.languages.at(-1) === 'fr' || f?.languages.includes('fr'), p).toBe(true);
      expect(cp.readCurriculumStandards(pkg, owner)?.goals).toEqual([
        { guid: '77', label: 'Can explain tides', uri: 'https://case.example/CFItems/77' },
      ]);
    }
    expect(h.keys).toEqual(['label.many']);
    // the languages a label had stay, the new one comes after them
    expect(
      cp.readLomRecords(pkg, { resource: resourceOf(pkg, 'items/q2.xml') })[0]?.fields.languages,
    ).toEqual(['nl', 'fr']);
    await expectValid(pkg);
  });

  it('shows where the labels differ and keeps each until the author chooses to replace', async () => {
    const start = buildPackage();
    const q1 = { resource: resourceOf(start, 'items/q1.xml') };
    const q2 = { resource: resourceOf(start, 'items/q2.xml') };
    cp.setLom(start, q1, { status: 'final' });
    cp.setLom(start, q2, { status: 'draft' });
    const { h } = open(start, ['items/q1.xml', 'items/q2.xml', 'items/q3.xml']);
    expect(document.body.textContent).toContain('1 says final');
    expect(document.body.textContent).toContain('1 says draft');
    expect(document.body.textContent).toContain('1 says nothing');
    type('label.many.status', 'revised');
    await act(async () => {
      fireEvent.click(ok(3));
      await Promise.resolve();
    });
    const status = (o: { resource: string }) => cp.readLomRecords(h.pkg(), o)[0]?.fields.status;
    // only the label that said nothing got it
    expect([
      status(q1),
      status(q2),
      status({ resource: resourceOf(h.pkg(), 'items/q3.xml') }),
    ]).toEqual(['final', 'draft', 'revised']);
    expect(h.announced.at(-1)).toContain('kept what they had');
    await expectValid(h.pkg());
  });

  it('replaces what is there only when the author ticks it', async () => {
    const start = buildPackage();
    const q1 = { resource: resourceOf(start, 'items/q1.xml') };
    cp.setLom(start, q1, { status: 'final' });
    const { h } = open(start, ['items/q1.xml', 'items/q2.xml']);
    type('label.many.status', 'revised');
    fireEvent.click(within(document.body).getByLabelText('Also replace what is already there'));
    await act(async () => {
      fireEvent.click(ok(2));
      await Promise.resolve();
    });
    expect(cp.readLomRecords(h.pkg(), q1)[0]?.fields.status).toBe('revised');
  });

  it('does not add the same goal twice and adds to goals that are there', async () => {
    const start = buildPackage();
    const q1 = { resource: resourceOf(start, 'items/q1.xml') };
    cp.setCurriculumStandards(start, q1, {
      goals: [{ guid: '77', uri: 'https://case.example/CFItems/77' }, { guid: 'X' }],
    });
    const { h } = open(start, ['items/q1.xml', 'items/q2.xml']);
    type('label.many.goalUri', 'https://case.example/CFItems/77');
    await act(async () => {
      fireEvent.click(ok(2));
      await Promise.resolve();
    });
    expect(cp.readCurriculumStandards(h.pkg(), q1)?.goals.map((g) => g.guid)).toEqual(['77', 'X']);
    expect(
      cp.readCurriculumStandards(h.pkg(), { resource: resourceOf(h.pkg(), 'items/q2.xml') })?.goals
        .length,
    ).toBe(1);
  });

  it('puts rights in the language of each label', async () => {
    const start = buildPackage();
    const { h } = open(start, ['items/q1.xml', 'items/q2.xml']);
    type('label.many.rights', 'CC BY');
    await act(async () => {
      fireEvent.click(ok(2));
      await Promise.resolve();
    });
    expect(
      cp.readLomRecords(h.pkg(), { resource: resourceOf(h.pkg(), 'items/q1.xml') })[0]?.fields
        .rights,
    ).toEqual({ en: 'CC BY' });
    expect(
      cp.readLomRecords(h.pkg(), { resource: resourceOf(h.pkg(), 'items/q2.xml') })[0]?.fields
        .rights,
    ).toEqual({ nl: 'CC BY' });
    await expectValid(h.pkg());
  });

  it('refuses a goal address that is not https:// and offers nothing to put until something is filled in', () => {
    const start = buildPackage();
    open(start, ['items/q1.xml', 'items/q2.xml']);
    expect(ok(2).hasAttribute('disabled')).toBe(true);
    type('label.many.goalUri', 'nope nope');
    expect(document.body.textContent).toContain('starts with https://');
    expect(ok(2).hasAttribute('disabled')).toBe(true);
    type('label.many.goal', 'Only a name');
    type('label.many.goalUri', '');
    expect(document.body.textContent).toContain('needs a web address');
    expect(ok(2).hasAttribute('disabled')).toBe(true);
  });
});
