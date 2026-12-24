// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { SearchIndex } from '@qti3-editor/ui';
import { bindShellCommands } from './bindCommands';
import { createSearchSources } from './searchSources';
import { createTestRuntime } from './testing';
import { i18n } from '../i18n';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
  document.body.replaceChildren();
});

function boot() {
  const { runtime } = createTestRuntime({});
  cleanups.push(
    bindShellCommands(
      {
        store: runtime.store,
        platform: runtime.context.platform,
        env: runtime.env,
        services: runtime.services,
        menubar: { current: null },
        searchBox: { current: null },
      },
      runtime.controller,
    ),
  );
  const index = new SearchIndex();
  for (const source of createSearchSources(
    i18n.t.bind(i18n),
    runtime.services,
    runtime.store,
    runtime.controller,
  ))
    index.register(source);
  const commands = (query: string) =>
    index
      .search(query)
      .filter((hit) => hit.kind === 'command')
      .map((hit) => hit.id);
  const first = (query: string) => index.search(query)[0]?.id;
  return { ...runtime, commands, first };
}

describe('Alt+Q ranks Insert first in an open item', () => {
  it('[docs/testen.md step 3] "Multiple choice" adds a question to the open item', () => {
    const runtime = boot();
    const id = runtime.controller.newItem();
    const host = document.createElement('div');
    document.body.appendChild(host);
    runtime.controller.page.mount(id, host);
    expect(runtime.commands('Multiple choice')[0]).toBe('insert.multipleChoice');
  });

  it('[docs/testen.md step 3] "Picture" offers Insert › Picture… before settings that only mention pictures', () => {
    const runtime = boot();
    const id = runtime.controller.newItem();
    const host = document.createElement('div');
    document.body.appendChild(host);
    runtime.controller.page.mount(id, host);
    expect(runtime.first('Picture')).toBe('insert.picture');
  });

  it('without an open item the order is that of the menus: File › New first', () => {
    const runtime = boot();
    expect(runtime.commands('Multiple choice')[0]).toBe('file.new.multipleChoice');
  });
});
