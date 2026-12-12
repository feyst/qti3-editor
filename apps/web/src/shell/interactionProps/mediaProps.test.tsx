import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { createItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanup();
  for (const c of cleanups.splice(0)) c();
});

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

type Kind = 'media' | 'drawing' | 'upload';

function setup(kind: Kind, options: { track?: boolean } = {}) {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor: PageEditor = createPageEditor(mount, {
    item: createItem({ identifier: 'i1', title: 'T', lang: 'en' }),
    t: editorT,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  cleanups.push(() => {
    editor.destroy();
    mount.remove();
  });
  editor.run('insert.interaction', {
    kind,
    ...(kind === 'media' ? { src: 'media/rain.mp4' } : {}),
    ...(kind === 'drawing' ? { src: 'images/plan.svg', alt: 'A plan' } : {}),
  });
  if (options.track) mount.querySelector<HTMLButtonElement>('[data-ix="add-track"]')?.click();
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor } },
  } as unknown as typeof runtime.context;
  const ui = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return (
      <ShellContextProvider value={context}>
        <PageProperties doc={doc} />
      </ShellContextProvider>
    );
  };
  const view = render(ui(), { wrapper: ({ children }) => wrapper({ children }) });
  const control = (name: string) => {
    const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(
      `[data-control-id="${name}"]`,
    );
    if (!el) throw new Error(`no control ${name}`);
    return el;
  };
  const change = (name: string, value: string) => {
    fireEvent.change(control(name), { target: { value } });
    view.rerender(ui());
  };
  const click = (name: string) => {
    fireEvent.click(control(name));
    view.rerender(ui());
  };
  return { editor, change, click, control, xml: () => serializeItem(editor.currentItem()) };
}

async function xsdErrors(source: string): Promise<string[]> {
  const path = new URL('../../../../../packages/editor/test/helpers.ts', import.meta.url).pathname;
  const mod = (await import(/* @vite-ignore */ path)) as {
    validateXsd: (
      x: Record<string, string>,
    ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
  };
  const r = (await mod.validateXsd({ x: source }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
}

const ids = (prefix: string) => Object.keys(CONTROLS).filter((k) => k.startsWith(`${prefix}.`));

vi.setConfig({ testTimeout: 120_000 }); // the first XSD validation compiles the schemas

describe('Media Properties set the XML', () => {
  it('plays, start, loop, size, controls, clickable part and the four player attributes', () => {
    const t = setup('media');
    t.change('media.maxPlays', '2');
    expect(t.xml()).toContain('max-plays="2"');
    t.change('media.minPlays', '1');
    expect(t.xml()).toContain('min-plays="1"');
    t.change('media.minPlays', '5');
    expect(t.xml()).toContain('min-plays="1"');
    t.click('media.autostart');
    expect(t.xml()).toContain('autostart="true"');
    t.click('media.loop');
    expect(t.xml()).toContain('loop="true"');
    t.change('media.width', '320');
    t.change('media.height', '180');
    expect(t.xml()).toMatch(/<video[^>]*width="320"/);
    t.click('media.controls');
    expect(t.xml()).not.toMatch(/<video[^>]*controls=/);
    t.change('media.coords', '10,10,200,120');
    expect(t.xml()).toContain('coords="10,10,200,120"');
    t.change('media.playerControls', 'play rewind');
    t.change('media.playerPauseCount', '2');
    t.change('media.playerPauseDelay', '5');
    t.change('media.playerPauseDuration', '30');
    const xml = t.xml();
    expect(xml).toContain('data-qti-media-player-controls="play rewind"');
    expect(xml).toContain('data-qti-media-player-pause-count="2"');
    expect(xml).toContain('data-qti-media-player-pause-delay="5"');
    expect(xml).toContain('data-qti-media-player-pause-duration="30"');
    t.change('media.playerPauseDelay', '');
    expect(t.xml()).not.toContain('pause-delay');
  });

  it('an unknown player value stays and warns', () => {
    const t = setup('media');
    t.change('media.playerControls', 'fancy');
    expect(t.xml()).toContain('data-qti-media-player-controls="fancy"');
    expect(document.body.textContent).toContain(editorT('page.props.media.warn.controls'));
  });

  it('files, text tracks and shown as', () => {
    const t = setup('media', { track: true });
    t.change('media.fileSrc', 'media/rain2.mp4');
    expect(t.xml()).toContain('src="media/rain2.mp4"');
    t.change('media.fileType', 'video/webm');
    expect(t.xml()).toContain('type="video/webm"');
    t.change('media.trackLabel', 'English');
    t.change('media.trackKind', 'captions');
    t.change('media.trackLang', 'en');
    t.change('media.trackSrc', 'media/rain.en.vtt');
    t.click('media.trackDefault');
    const xml = t.xml();
    for (const part of ['label="English"', 'kind="captions"', 'srclang="en"', 'default="default"'])
      expect(xml, part).toContain(part);
    t.change('media.shownAs', 'audio');
    expect(t.xml()).toContain('<audio');
    t.change('media.shownAs', 'object');
    t.change('media.objectFile', 'media/rain.mp3');
    expect(t.xml()).toContain('<object data="media/rain.mp3"');
  });

  it('ADR 0055: preload, autoplay, muted, poster of the video and media of a source are written on those elements', () => {
    const t = setup('media');
    t.change('page.own.video.preload', 'metadata');
    t.click('page.own.video.autoplay');
    t.click('page.own.video.muted');
    // text rows of Specific to this element commit when the field is left
    t.change('page.own.video.poster', 'media/still.png');
    fireEvent.blur(t.control('page.own.video.poster'));
    t.change('page.own.source.media', '(min-width: 600px)');
    fireEvent.blur(t.control('page.own.source.media'));
    const xml = t.xml();
    expect(xml).toMatch(/<video[^>]*preload="metadata"/);
    expect(xml).toMatch(/<video[^>]*autoplay="true"/);
    expect(xml).toMatch(/<video[^>]*muted="true"/);
    expect(xml).toMatch(/<video[^>]*poster="media\/still.png"/);
    expect(xml).toMatch(/<source[^>]*media="\(min-width: 600px\)"/);
  });

  it('renders every registered media control (with a text track)', () => {
    setup('media', { track: true });
    // the object's own rows show for an object; the fix for the loop only when the loops differ
    const object = new Set([
      'media.objectFile',
      'media.paramRemove',
      'media.paramName',
      'media.paramValue',
      'media.paramValueType',
      'media.paramType',
      'media.paramAdd',
      'media.loopFix',
    ]);
    for (const id of ids('media').filter((x) => !object.has(x)))
      expect(document.querySelector(`[data-control-id="${id}"]`), id).not.toBeNull();
  });

  it('a file that loops while the question does not gets a note and a fix in one click (ADR 0049 §5, ADR 0055, info§5.9.6)', async () => {
    const t = setup('media');
    expect(document.querySelector('[data-control-id="media.loopFix"]')).toBeNull();
    t.click('page.own.video.loop');
    expect(t.xml()).toMatch(/<video[^>]*loop="(true|loop)"/);
    expect(document.body.textContent).toContain(editorT('page.props.media.loopMismatch'));
    t.click('media.loopFix');
    expect(t.xml()).toMatch(/<qti-media-interaction[^>]*loop="true"/);
    expect(document.querySelector('[data-control-id="media.loopFix"]')).toBeNull();
    expect(await xsdErrors(t.xml())).toEqual([]);
  });

  it('the settings (param) of an object: name, value, value is and type, add and remove (ADR 0049 §1, info§7.29)', async () => {
    const t = setup('media');
    t.change('media.shownAs', 'object');
    t.change('media.objectFile', 'media/game.swf');
    t.click('media.paramAdd');
    t.change('media.paramName', 'speed');
    t.change('media.paramValue', 'fast');
    expect(t.xml()).toContain('<param name="speed" value="fast" valuetype="DATA"');
    t.change('media.paramValueType', 'REF');
    t.change('media.paramType', 'text/plain');
    expect(t.xml()).toContain('valuetype="REF"');
    expect(t.xml()).toContain('type="text/plain"');
    t.click('media.paramAdd');
    expect(document.querySelectorAll('[data-control-id="media.paramName"]')).toHaveLength(2);
    expect(await xsdErrors(t.xml())).toEqual([]);
    t.change('media.paramType', '');
    expect(t.xml()).not.toContain('type="text/plain"');
    t.click('media.paramRemove');
    expect(document.querySelectorAll('[data-control-id="media.paramName"]')).toHaveLength(1);
  });
});

describe('Drawing Properties set the XML', () => {
  it('picture, description (never empty), stored as and size', () => {
    const t = setup('drawing');
    t.change('drawing.picture', 'images/plan2.svg');
    expect(t.xml()).toContain('src="images/plan2.svg"');
    t.change('drawing.description', 'A new plan');
    expect(t.xml()).toContain('alt="A new plan"');
    t.change('drawing.description', '');
    expect(t.xml()).toContain('alt="A new plan"');
    t.change('drawing.width', '560');
    t.change('drawing.height', '320');
    expect(t.xml()).toContain('width="560"');
    t.change('drawing.storedAs', 'picture');
    expect(t.xml()).toContain('<picture>');
    t.change('drawing.storedAs', 'object');
    expect(t.xml()).toContain('<object data="images/plan2.svg"');
  });

  it('renders every registered drawing control', () => {
    setup('drawing');
    for (const id of ids('drawing'))
      expect(document.querySelector(`[data-control-id="${id}"]`), id).not.toBeNull();
  });
});

describe('Upload Properties mirror the rows', () => {
  it('shows the file types made on the page', () => {
    const t = setup('upload');
    expect(document.body.textContent).toContain(editorT('editor.ix.upload.anyHint'));
    const select = t.editor.view.dom.querySelector<HTMLSelectElement>('[data-ix="add-type"]');
    if (select) {
      select.value = 'application/pdf';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    expect(t.xml()).toContain('type="application/pdf"');
  });
});
