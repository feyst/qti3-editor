// @vitest-environment jsdom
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
  const refresh = () => {
    view.rerender(ui());
  };
  return {
    editor,
    change,
    click,
    control,
    refresh,
    xml: () => serializeItem(editor.currentItem()),
  };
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

// The Properties of a media question have many rows now (every shared attribute of each file and track).
describe(
  'Media Properties set the XML (info§5.92, info§5.9, info§5.166, info§5.135, info§5.163)',
  { timeout: 30_000 },
  () => {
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
      for (const part of [
        'label="English"',
        'kind="captions"',
        'srclang="en"',
        'default="default"',
      ])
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

    it('ADR 0055: source and track have the shared attributes, one row each, written on that element; XSD-valid', async () => {
      const t = setup('media', { track: true });
      const scope = (element: string) =>
        document.querySelector<HTMLElement>(`[data-attributes-of="${element}"]`) as HTMLElement;
      const put = (element: string, name: string, value: string) => {
        const field = scope(element).querySelector<HTMLInputElement | HTMLSelectElement>(
          `[data-control-id="page.attr.${name}"]`,
        );
        if (!field) throw new Error(`no row ${name} on ${element}`);
        fireEvent.change(field, { target: { value } });
        if (field.tagName === 'INPUT') fireEvent.blur(field);
        t.refresh();
      };
      // The rows of the two elements: no row for what has its own control (src and type of a file; label of a track).
      const rowsOf = (element: string) =>
        [...scope(element).querySelectorAll('[data-control-id^="page.attr."]')].map((e) =>
          (e.getAttribute('data-control-id') ?? '').replace('page.attr.', ''),
        );
      for (const name of [
        'id',
        'class',
        'lang',
        'dir',
        'data-catalog-idref',
        'data-qti-suppress-tts',
      ])
        for (const element of ['source', 'track'])
          expect(rowsOf(element), `${element} ${name}`).toContain(name);
      expect(rowsOf('source')).toContain('label');
      expect(rowsOf('track')).not.toContain('label');

      const values: Record<string, string> = {
        id: 'f1',
        class: 'qti-hide',
        lang: 'en',
        dir: 'ltr',
        'data-catalog-idref': 'cat1',
        'data-qti-suppress-tts': 'screen-reader',
      };
      for (const element of ['source', 'track']) {
        for (const [name, value] of Object.entries(values))
          put(element, name, element === 'track' && name === 'id' ? 't1' : value);
      }
      put('source', 'label', 'Clip');
      const xml = t.xml();
      const tag = (name: string) => xml.match(new RegExp(`<${name} [^>]*>`))?.[0] ?? '';
      for (const [name, value] of Object.entries(values)) {
        expect(tag('source'), `source ${name}`).toContain(
          `${name}="${name === 'id' ? 'f1' : value}"`,
        );
        expect(tag('track'), `track ${name}`).toContain(
          `${name}="${name === 'id' ? 't1' : value}"`,
        );
      }
      expect(tag('source')).toContain('label="Clip"');
      expect(await xsdErrors(t.xml())).toEqual([]);
    }, 120_000);

    it.each(['source', 'track'])(
      '[asi-3.0.1:%s/@data-*] a free data attribute is written on that element; XSD-valid',
      async (element) => {
        const t = setup('media', { track: true });
        const scope = document.querySelector<HTMLElement>(`[data-attributes-of="${element}"]`);
        const free = scope?.querySelector<HTMLInputElement>(
          '[data-control-id="page.attr.data-name"]',
        );
        expect(free).not.toBeNull();
        const data = [
          ...(scope?.querySelectorAll<HTMLInputElement>(
            '[data-control-id="page.attr.data-value"]',
          ) ?? []),
        ].at(-1);
        fireEvent.change(free as HTMLInputElement, { target: { value: 'data-topic' } });
        fireEvent.change(data as HTMLInputElement, { target: { value: 'rain' } });
        t.refresh();
        const again = document.querySelector<HTMLElement>(`[data-attributes-of="${element}"]`);
        fireEvent.click(
          again?.querySelector('button[class*="qe-btn"]:not([aria-label])') as HTMLElement,
        );
        expect(t.xml()).toMatch(new RegExp(`<${element} [^>]*data-topic="rain"`));
        expect(await xsdErrors(t.xml())).toEqual([]);
      },
      120_000,
    );

    it('[page.own.audio.crossorigin | page.own.audio.preload | page.own.audio.autoplay | page.own.audio.mediagroup | page.own.audio.muted | page.own.video.crossorigin | page.own.video.mediagroup | page.own.source.sizes] each row writes its attribute on that element; XSD-valid', async () => {
      const t = setup('media');
      const text = (id: string, value: string) => {
        t.change(id, value);
        fireEvent.blur(t.control(id));
        t.refresh();
      };
      // video
      t.change('page.own.video.crossorigin', 'anonymous');
      text('page.own.video.mediagroup', 'lesson');
      text('page.own.source.sizes', '(max-width: 600px) 480px');
      expect(t.xml()).toMatch(/<video[^>]*crossorigin="anonymous"/);
      expect(t.xml()).toMatch(/<video[^>]*mediagroup="lesson"/);
      expect(t.xml()).toMatch(/<source[^>]*sizes="\(max-width: 600px\) 480px"/);
      expect(await xsdErrors(t.xml())).toEqual([]);
      // audio
      t.change('media.shownAs', 'audio');
      t.change('page.own.audio.crossorigin', 'use-credentials');
      t.change('page.own.audio.preload', 'auto');
      t.click('page.own.audio.autoplay');
      t.click('page.own.audio.muted');
      text('page.own.audio.mediagroup', 'lesson');
      const xml = t.xml();
      expect(xml).toMatch(/<audio[^>]*crossorigin="use-credentials"/);
      expect(xml).toMatch(/<audio[^>]*preload="auto"/);
      expect(xml).toMatch(/<audio[^>]*autoplay="true"/);
      expect(xml).toMatch(/<audio[^>]*muted="true"/);
      expect(xml).toMatch(/<audio[^>]*mediagroup="lesson"/);
      expect(await xsdErrors(xml)).toEqual([]);
    }, 120_000);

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
  },
);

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

describe('Upload Properties: the prompt and the file types (info§5.165)', () => {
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

  it('[asi-3.0.1:qti-upload-interaction/@type] Properties add and delete file types like the rows on the page; a type that is not one stays with its reason; XSD-valid', async () => {
    const t = setup('upload');
    t.change('upload.addType', 'application/pdf');
    expect(t.xml()).toContain('type="application/pdf"');
    // The page has the same row.
    expect(t.editor.view.dom.querySelector('.qe-ix-row[data-id="application/pdf"]')).not.toBeNull();
    // PDF is not offered twice.
    const offered = [...(t.control('upload.addType') as HTMLSelectElement).options].map(
      (o) => o.value,
    );
    expect(offered).not.toContain('application/pdf');

    t.change('upload.otherType', 'not a type');
    fireEvent.keyDown(t.control('upload.otherType'), { key: 'Enter' });
    t.refresh();
    expect(document.body.textContent).toContain(editorT('editor.ix.upload.notMime'));
    expect(t.control('upload.otherType')).toHaveProperty('value', 'not a type');
    expect(t.xml()).toContain('type="application/pdf"');

    t.change('upload.otherType', 'image/svg+xml');
    fireEvent.keyDown(t.control('upload.otherType'), { key: 'Enter' });
    t.refresh();
    expect(t.xml()).toContain('type="application/pdf image/svg+xml"');
    expect(t.control('upload.otherType')).toHaveProperty('value', '');
    expect(document.body.textContent).not.toContain(editorT('editor.ix.upload.notMime'));

    t.click('upload.removeType');
    expect(t.xml()).toContain('type="image/svg+xml"');
    expect(await xsdErrors(t.xml())).toEqual([]);
  });

  it('[asi-3.0.1:qti-prompt] the prompt of a file upload is written from Properties on Enter, and the page shows it; XSD-valid', async () => {
    const t = setup('upload');
    t.change('upload.prompt', 'Hand in your essay as a PDF.');
    fireEvent.keyDown(t.control('upload.prompt'), { key: 'Enter' });
    t.refresh();
    expect(t.xml()).toContain('<qti-prompt>Hand in your essay as a PDF.</qti-prompt>');
    expect(t.editor.view.dom.querySelector<HTMLInputElement>('[data-ix="prompt"]')?.value).toBe(
      'Hand in your essay as a PDF.',
    );
    expect(await xsdErrors(t.xml())).toEqual([]);
  });

  it('renders every registered upload control (with one file type)', () => {
    const t = setup('upload');
    t.change('upload.addType', 'image/png');
    for (const id of ids('upload'))
      expect(document.querySelector(`[data-control-id="${id}"]`), id).not.toBeNull();
  });
});

describe('the free class field of drawing and upload (info§5.15.2)', () => {
  it.each(['drawing', 'upload'] as const)(
    '[asi-3.0.1:qti-drawing-interaction/@class | asi-3.0.1:qti-upload-interaction/@class] %s: Attributes › Class writes on the interaction; XSD-valid',
    async (kind) => {
      const t = setup(kind);
      t.change('page.attr.class', 'wide-box');
      fireEvent.blur(t.control('page.attr.class'));
      t.refresh();
      expect(t.xml()).toMatch(new RegExp(`<qti-${kind}-interaction [^>]*class="wide-box"`));
      expect(await xsdErrors(t.xml())).toEqual([]);
    },
  );
});
