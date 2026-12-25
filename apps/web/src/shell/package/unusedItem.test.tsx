// @vitest-environment jsdom
import '../editorTexts';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';
import { attentionOf, resetCheckup } from './attention';
import { indexPackage } from './lines';
import { PackageList } from './PackageList';

// An item that no test uses gets a solution in "Not right yet" (ADR 0069).

beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (id: string, title: string) =>
  parseItem(
    `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>${title}</p></qti-item-body></qti-assessment-item>`,
  );
const testXml = (id: string, body: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-test xmlns="${NS}" identifier="${id}" title="Final test"><qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">${body}</qti-test-part></qti-assessment-test>`;
const section = (body: string) =>
  `<qti-assessment-section identifier="A" title="Section A" visible="true">${body}</qti-assessment-section>`;
const ref = (id: string, href: string) =>
  `<qti-assessment-item-ref identifier="${id}" href="${href}"/>`;

function pkg(build: (p: cp.QtiPackage) => void): cp.QtiPackage {
  const p = cp.createPackage({ identifier: 'PKG-unused' });
  cp.addItem(p, item('q1', 'Question 1'), { path: 'items/q1.xml' });
  cp.addItem(p, item('q2', 'Question 2'), { path: 'items/q2.xml' });
  build(p);
  cp.finalizePackage(p);
  return p;
}
const withTest = (p: cp.QtiPackage): void => {
  cp.addTest(p, testXml('t1', section(ref('q1', '../items/q1.xml'))), {
    path: 'tests/t1.xml',
    identifier: 't1',
  });
};

const unused = (p: cp.QtiPackage) => {
  resetCheckup();
  return attentionOf(p, indexPackage(p)).flat.filter((a) => a.rule === 'UNUSED-ITEM');
};

describe('an item that no test uses, in "Not right yet"', () => {
  it('is a note with "add to the test" and "delete", and does not stop the export', () => {
    const p = pkg(withTest);
    expect(unused(p).map((a) => [a.path, a.severity, a.fixes.map((f) => f.id)])).toEqual([
      ['items/q2.xml', 'note', ['addToTest', 'deleteItem']],
    ]);
    expect(attentionOf(p, indexPackage(p)).blocksExport).toBe(false);
  });

  it('is not said in a package without a test', () => {
    expect(unused(pkg(() => undefined))).toEqual([]);
  });

  it('[asi-3.0.1:qti-assessment-section-ref] an item used through a section file is used', () => {
    const p = pkg((made) => {
      made.files.set(
        'tests/part.xml',
        cp.textToBytes(
          `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-section xmlns="${NS}" identifier="S" title="S" visible="true">${ref('q2', '../items/q2.xml')}</qti-assessment-section>`,
        ),
      );
      cp.addResource(made.manifest.root, {
        identifier: 'RES-part',
        type: 'imsqti_section_xmlv3p0',
        href: 'tests/part.xml',
        files: ['tests/part.xml'],
      });
      cp.addTest(
        made,
        testXml(
          't1',
          section(
            `${ref('q1', '../items/q1.xml')}<qti-assessment-section-ref identifier="S" href="part.xml"/>`,
          ),
        ),
        { path: 'tests/t1.xml', identifier: 't1' },
      );
    });
    expect(unused(p)).toEqual([]);
  });
});

async function open() {
  const made = createTestRuntime();
  const p = pkg(withTest);
  made.controller.disk.set(
    '/Documents/Unused.zip',
    zipPackage(createPackageData(cp.toPackageData(p).data.files)),
  );
  made.controller.nextPick('/Documents/Unused.zip');
  await made.runtime.controller.openPackage('file');
  render(<PackageList />, { wrapper: made.wrapper });
  const text = (path: string): string | undefined => {
    const file = made.runtime.controller.packageData()?.files.find((f) => f.path === path);
    return file ? cp.bytesToText(file.bytes) : undefined;
  };
  return { made, text };
}

const press = async (scope: HTMLElement, name: string) => {
  await act(async () => {
    fireEvent.click(within(scope).getByRole('button', { name }));
    await Promise.resolve();
  });
};
const entry = () => document.querySelector<HTMLElement>('[data-rule="UNUSED-ITEM"]');

describe('the two solutions', () => {
  it('[asi-3.0.1:qti-assessment-item-ref/@href] Add to the test… asks for the section and adds an item ref', async () => {
    const { text } = await open();
    await press(entry() as HTMLElement, 'Add to the test…');
    await press(screen.getByRole('dialog'), 'Add');
    expect(text('tests/t1.xml')).toMatch(
      /<qti-assessment-item-ref href="\.\.\/items\/q2\.xml" identifier="q2"/,
    );
    expect(entry()).toBeNull();
  });

  it('[info§2.2] Delete from the package takes the file and its resource out', async () => {
    const { text } = await open();
    await press(entry() as HTMLElement, 'Delete from the package');
    expect(text('items/q2.xml')).toBeUndefined();
    expect(text('imsmanifest.xml')).not.toContain('items/q2.xml');
    expect(entry()).toBeNull();
  });
});
