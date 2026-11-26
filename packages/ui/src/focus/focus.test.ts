import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CursorMemory } from './cursorMemory';
import { captureFocus, installFocusGuard, setFocusFallback } from './restore';
import { RegionManager } from './regions';

beforeEach(() => {
  document.body.innerHTML = '';
});
afterEach(() => {
  setFocusFallback(() => false);
});

const html = (markup: string) => {
  document.body.innerHTML = markup;
};
const $ = (sel: string): HTMLElement => {
  const el = document.querySelector<HTMLElement>(sel);
  if (!el) throw new Error(sel);
  return el;
};

function ring(manager: RegionManager, ids: string[]) {
  ids.forEach((id, order) => {
    manager.register({ id, order, getElement: () => document.getElementById(id) });
  });
}

describe('RegionManager (F6)', () => {
  beforeEach(() => {
    html(
      `<div id="a"><button id="a1">a1</button></div><div id="b"><button id="b1">b1</button><button id="b2">b2</button></div><div id="c"></div>`,
    );
  });

  it('F6 goes forward and wraps, Shift+F6 goes back', () => {
    const m = new RegionManager();
    ring(m, ['a', 'b', 'c']);
    m.attach();
    $('#a1').focus();
    m.focusNext();
    expect(document.activeElement?.id).toBe('b1');
    m.focusNext();
    expect(document.activeElement?.id).toBe('c'); // empty region takes focus itself
    m.focusNext();
    expect(document.activeElement?.id).toBe('a1');
    m.focusPrevious();
    expect(document.activeElement?.id).toBe('c');
  });

  it('restores the last focused element of a region on entry', () => {
    const m = new RegionManager();
    ring(m, ['a', 'b']);
    m.attach();
    $('#b2').focus();
    $('#a1').focus();
    m.focusNext();
    expect(document.activeElement?.id).toBe('b2');
  });

  it('skips inactive regions and starts at the first from body', () => {
    const m = new RegionManager();
    m.register({
      id: 'a',
      order: 1,
      getElement: () => document.getElementById('a'),
      isActive: () => false,
    });
    m.register({ id: 'b', order: 2, getElement: () => document.getElementById('b') });
    m.focusNext();
    expect(document.activeElement?.id).toBe('b1');
  });

  it('a region may take over entry (the document puts the caret back)', () => {
    const m = new RegionManager();
    m.register({
      id: 'b',
      order: 1,
      getElement: () => document.getElementById('b'),
      enter: () => {
        $('#b2').focus();
        return true;
      },
    });
    m.focusNext();
    expect(document.activeElement?.id).toBe('b2');
  });
});

describe('focus never falls to body', () => {
  it('captureFocus restores the element, or uses the fallback when it is gone', () => {
    html('<button id="opener">open</button><button id="other">other</button>');
    setFocusFallback(() => {
      $('#other').focus();
      return true;
    });
    $('#opener').focus();
    const restore = captureFocus();
    $('#other').focus();
    restore();
    expect(document.activeElement?.id).toBe('opener');
    const restore2 = captureFocus();
    $('#opener').remove();
    restore2();
    expect(document.activeElement?.id).toBe('other');
  });

  it('the guard moves focus to the fallback when the focused element is removed', async () => {
    html('<button id="x">x</button><button id="fallback">f</button>');
    setFocusFallback(() => {
      $('#fallback').focus();
      return true;
    });
    const stop = installFocusGuard();
    $('#x').focus();
    $('#x').remove();
    expect(document.activeElement).toBe(document.body);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(document.activeElement?.id).toBe('fallback');
    stop();
  });

  it('the guard leaves focus alone when it moved elsewhere on its own', async () => {
    html('<button id="x">x</button><button id="y">y</button>');
    setFocusFallback(() => {
      throw new Error('fallback must not run');
    });
    const stop = installFocusGuard();
    $('#x').focus();
    $('#y').focus();
    $('#x').remove();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(document.activeElement?.id).toBe('y');
    stop();
  });
});

describe('CursorMemory', () => {
  it('remembers field and offset per document and puts the caret back', () => {
    html(
      '<div id="doc"><input data-field-id="title" value="hello world" /><input data-field-id="other" value="zzz" /></div>',
    );
    const memory = new CursorMemory();
    const root = $('#doc');
    let active = 'doc-1';
    memory.attach(root, () => active);
    const title = $('[data-field-id="title"]') as HTMLInputElement;
    title.focus();
    title.setSelectionRange(5, 5);
    title.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true }));
    expect(memory.get('doc-1')).toEqual({ fieldId: 'title', offset: 5 });

    active = 'doc-2';
    $('[data-field-id="other"]').focus();
    expect(memory.get('doc-2')?.fieldId).toBe('other');

    $('[data-field-id="other"]').blur();
    expect(memory.restore('doc-1')).toBe(true);
    expect(document.activeElement).toBe(title);
    expect(title.selectionStart).toBe(5);
  });

  it('restore reports false when the field is gone', () => {
    html('<div id="doc"><input data-field-id="a" /></div>');
    const memory = new CursorMemory();
    memory.attach($('#doc'), () => 'd');
    memory.set('d', { fieldId: 'gone', offset: 0 });
    expect(memory.restore('d')).toBe(false);
  });
});
