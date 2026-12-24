// @vitest-environment jsdom
// The custom question (PCI) and "try again" through the whole shell in jsdom. That the module runs
// and stays in its sandbox, and that the player agrees about attempts, needs a browser (e2e).
import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { itemToXml } from './itemModel';
import { Shell } from './Shell';
import { createTestRuntime } from './testing';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
  Object.assign(globalThis, {
    ResizeObserver: class {
      observe = () => undefined;
      unobserve = () => undefined;
      disconnect = () => undefined;
    },
  });
});
afterEach(cleanup);

function boot() {
  const t = createTestRuntime();
  render(<Shell />, { wrapper: t.wrapper });
  const { controller } = t.runtime;
  const state = () => t.runtime.store.getState();
  return {
    ...t,
    state,
    newItem(withChoice = false) {
      act(() => {
        controller.newItem({ withChoice });
      });
    },
    async run(id: string) {
      await act(async () => {
        t.runtime.services.commands.execute(id);
        await Promise.resolve();
      });
    },
    xml() {
      const item = controller.page.currentItem(state().activeId);
      if (!item) throw new Error('no item');
      return itemToXml(item);
    },
  };
}

const q = (selector: string) => document.querySelector(selector) as HTMLElement;
const field = (selector: string) => q(selector) as HTMLInputElement;

async function openCustomQuestion() {
  act(() => {
    fireEvent.click(q('[data-control-id="toolbar.insertQuestion"]'));
  });
  await act(async () => {
    const items = screen.queryAllByRole('menuitem');
    const entry = items.find((i) => i.textContent.includes('Custom question'));
    if (!entry)
      throw new Error(
        items.map((i) => i.textContent).join('|') ||
          q('[data-control-id="toolbar.insertQuestion"]').outerHTML,
      );
    fireEvent.click(entry);
    await Promise.resolve();
  });
  return screen.findByRole('dialog');
}

const type = (selector: string, value: string) => {
  act(() => {
    fireEvent.change(field(selector), { target: { value } });
  });
};

describe('Custom question (PCI)', () => {
  const insertButton = () =>
    within(screen.getByRole('dialog')).getByRole<HTMLButtonElement>('button', { name: 'Insert' });

  it('Insert › Custom question asks for module and type', async () => {
    const t = boot();
    t.newItem();
    const dialog = await openCustomQuestion();
    expect(insertButton().disabled).toBe(true);
    expect(
      within(dialog).getByRole('button', { name: /Add a module to the package/ }),
    ).toBeTruthy();
    type('[data-ix="pci-insert-module"]', 'myModule');
    type('[data-ix="pci-insert-type"]', 'urn:example.com:pci:thing');
    act(() => {
      fireEvent.click(insertButton());
    });
    await waitFor(() => {
      expect(q('#qe-doc-panel .qe-pci-name').textContent).toBe('thing');
    });
  });

  it('[info§7.17.1] a module file is added with the question and saved in the package', async () => {
    const t = boot();
    t.newItem();
    await openCustomQuestion();
    const source = 'define([], function () {});';
    await act(async () => {
      fireEvent.change(field('[data-ix="pci-insert-upload"]'), {
        target: { files: [new File([source], 'hello.js', { type: 'text/javascript' })] },
      });
      await Promise.resolve();
    });
    expect(field('[data-ix="pci-insert-module"]').value).toBe('hello');
    type('[data-ix="pci-insert-type"]', 'urn:example.com:pci:hello');
    act(() => {
      fireEvent.click(insertButton());
    });
    await waitFor(() => {
      expect(document.querySelector('#qe-doc-panel .qe-pci-name')).toBeTruthy();
    });

    t.controller.nextPick('/Documents/hello.zip');
    await act(async () => {
      expect(await t.runtime.controller.performSaveAs(t.state().activeId, 'hello', 'zip')).toBe(
        true,
      );
    });
    const files = unzipPackage(t.controller.disk.get('/Documents/hello.zip') as Uint8Array).files;
    const read = (end: string) =>
      new TextDecoder().decode(files.find((f) => f.path.endsWith(end))?.bytes);
    expect(read('modules/hello.js')).toBe(source);
    expect(read('imsmanifest.xml')).toContain('modules/hello.js');
    expect(read('imsmanifest.xml')).toContain('<dependency identifierref="RES-module-1"/>');
    const item = files.find((f) => f.path.endsWith('.xml') && f.path !== 'imsmanifest.xml');
    expect(new TextDecoder().decode(item?.bytes)).toContain(
      '<qti-interaction-module id="hello" primary-path="modules/hello"/>',
    );
  });

  it('[info§5.106.2] the module file is changed and taken out in Properties, with undo', async () => {
    const t = boot();
    const item = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="pci1" title="PCI" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
  <qti-item-body>
    <qti-portable-custom-interaction response-identifier="RESPONSE" module="likert" custom-interaction-type-identifier="urn:fdc:example.com:pci:likert">
      <qti-interaction-modules>
        <qti-interaction-module id="likert" primary-path="modules/likert.js"/>
      </qti-interaction-modules>
      <qti-interaction-markup><div class="root"/></qti-interaction-markup>
    </qti-portable-custom-interaction>
  </qti-item-body>
</qti-assessment-item>`;
    t.controller.disk.set(
      '/Documents/pci.zip',
      zipPackage(
        createPackageData([
          textFile('imsmanifest.xml', '<manifest/>'),
          textFile('items/pci.xml', item),
          textFile('items/modules/likert.js', '//'),
        ]),
      ),
    );
    t.controller.nextPick('/Documents/pci.zip');
    await act(() => t.runtime.controller.openPackage('file'));
    await act(async () => {
      fireEvent.click(screen.getAllByRole('treeitem', { name: /pci/i })[0] as HTMLElement);
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(q('[data-control-id="pci.moduleFile"]')).toBeTruthy();
    });
    const file = () => field('[data-control-id="pci.moduleFile"]').value;
    const module = () => field('[data-control-id="pci.module"]').value;
    expect(file()).toBe('items/modules/likert.js');
    await act(async () => {
      fireEvent.change(field('[data-ix="pci-module-upload"]'), {
        target: { files: [new File(['//'], 'scale.js', { type: 'text/javascript' })] },
      });
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(file()).toBe('modules/scale.js');
    });
    expect(module()).toBe('scale');
    await t.run('edit.undo');
    expect(file()).toBe('items/modules/likert.js');
    act(() => {
      fireEvent.change(field('[data-control-id="pci.moduleFile"]'), { target: { value: '' } });
    });
    expect(file()).toBe('');
    expect(module()).toBe('likert');
    await t.run('edit.undo');
    expect(file()).toBe('items/modules/likert.js');
  });
});

describe('try again (ADR 0029 section 2c)', () => {
  it('[info§2.2.2.3 | info§7.19.1] the Item setting is off, then on with three attempts, then off again', () => {
    const t = boot();
    t.newItem(true);
    act(() => {
      t.state().set({ propsTab: 'item' });
    });
    const setting = () => field('[data-control-id="item.tryAgain"]');
    const limit = () => field('[data-control-id="item.tryAgainLimit"]');
    expect(setting().checked).toBe(false);
    expect(limit().disabled).toBe(true);
    act(() => {
      fireEvent.click(setting());
    });
    expect(setting().checked).toBe(true);
    expect(limit().value).toBe('3');
    expect(document.body.textContent).toContain('or after 3 attempts.');
    expect(t.xml()).toContain('adaptive="true"');
    expect(t.xml()).toContain('<qti-variable identifier="numAttempts"/>');
    act(() => {
      fireEvent.click(setting());
    });
    expect(t.xml()).toContain('adaptive="false"');
    expect(t.xml()).not.toContain('ATTEMPT_FEEDBACK');
  });
});
