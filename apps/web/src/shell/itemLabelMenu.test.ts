// @vitest-environment jsdom
import { cp } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { bindShellCommands } from './bindCommands';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

// Item > Metadata, Item > Set label status to draft and Help > QTI 3 specification.

function boot() {
  const made = createTestRuntime();
  const { runtime } = made;
  const unbind = bindShellCommands(
    {
      store: runtime.store,
      platform: runtime.context.platform,
      env: runtime.env,
      services: runtime.services,
      menubar: { current: null },
      searchBox: { current: null },
    },
    runtime.controller,
  );
  return { ...made, unbind };
}

describe('menu items that open the label of the item', () => {
  it('[md§2.7.1.3] Set label status to draft writes lifeCycle/status in the LOM of the item and the packing list shows it', async () => {
    const { runtime, controller, unbind } = boot();
    const id = runtime.controller.newItem();
    controller.nextPick('/Documents/a.zip');
    expect(await runtime.controller.performSaveAs(id, 'a', 'zip')).toBe(true);
    runtime.store.getState().activate(id);
    const { commands } = runtime.services;
    commands.invalidate();
    expect(commands.state('item.markDraft')).toBe('ready');
    commands.execute('item.markDraft');
    expect(activeDoc(runtime.store.getState())?.view).toBe('package');
    const data = runtime.controller.packageData();
    const pkg = data ? cp.openPackageData(data).opened?.package : undefined;
    const resource = pkg ? cp.getResources(pkg.manifest.root)[0]?.identifier : undefined;
    const lom = pkg && resource ? cp.readLomRecords(pkg, { resource }) : [];
    expect(JSON.stringify(lom)).toContain('draft');
    unbind();
  });

  it('Metadata opens the packing list, and says why when the item is in no package', async () => {
    const { runtime, controller, unbind } = boot();
    const id = runtime.controller.newItem();
    const { commands } = runtime.services;
    commands.invalidate();
    commands.execute('item.metadata');
    expect(runtime.store.getState().announcement.text).toMatch(/package/i);
    controller.nextPick('/Documents/b.zip');
    expect(await runtime.controller.performSaveAs(id, 'b', 'zip')).toBe(true);
    runtime.store.getState().activate(id);
    commands.execute('item.metadata');
    expect(activeDoc(runtime.store.getState())?.view).toBe('package');
    unbind();
  });

  it('Help > QTI 3 specification opens the 1EdTech site through the platform', async () => {
    const { runtime, controller, unbind } = boot();
    runtime.services.commands.execute('help.spec');
    await Promise.resolve();
    expect(controller.state.opened).toEqual([
      expect.stringMatching(/^https:\/\/www\.imsglobal\.org\//),
    ]);
    unbind();
  });
});

describe('File > New > Empty package', () => {
  it('[cp-3.0.1:imscp:resources] opens a package without questions in the packing list; a question saved into it joins it', async () => {
    const { runtime, controller, unbind } = boot();
    runtime.services.commands.execute('file.new.package');
    expect(activeDoc(runtime.store.getState())?.view).toBe('package');
    expect(runtime.store.getState().pkg?.items).toEqual([]);
    const data = runtime.controller.packageData();
    expect(data?.files.map((f) => f.path)).toEqual(['imsmanifest.xml']);
    const id = runtime.controller.newItem();
    controller.nextPick('/Documents/empty.zip');
    expect(await runtime.controller.performSaveAs(id, 'empty', 'zip')).toBe(true);
    expect(runtime.controller.packageData()?.files.map((f) => f.path)).toContain(id);
    unbind();
  });
});
