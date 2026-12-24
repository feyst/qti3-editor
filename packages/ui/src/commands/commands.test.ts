import { describe, expect, it, vi } from 'vitest';
import { CommandRegistry } from './registry';
import { scoreHit, type SearchHit, SearchIndex } from './search';

describe('CommandRegistry', () => {
  const make = () => {
    const registry = new CommandRegistry();
    registry.register(
      { id: 'a', labelKey: 'menu.file.save' },
      { id: 'b', labelKey: 'menu.file.open' },
    );
    return registry;
  };

  it('a command without handler is disabled, not bound and does nothing', () => {
    const registry = make();
    expect(registry.state('a')).toBe('disabled');
    expect(registry.execute('a')).toBe(false);
  });

  it('runs a bound, enabled command; a disabled one does not run', () => {
    const registry = make();
    const run = vi.fn();
    let enabled = true;
    registry.bind('a', { run, isEnabled: () => enabled });
    expect(registry.state('a')).toBe('ready');
    expect(registry.execute('a')).toBe(true);
    enabled = false;
    expect(registry.state('a')).toBe('disabled');
    expect(registry.execute('a')).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('unbinding disables the command again and notifies subscribers', () => {
    const registry = make();
    const listener = vi.fn();
    registry.subscribe(listener);
    const unbind = registry.bind('b', { run: () => undefined });
    unbind();
    expect(registry.state('b')).toBe('disabled');
    expect(listener).toHaveBeenCalled();
  });

  it('rejects duplicate and unknown ids', () => {
    const registry = make();
    expect(() => {
      registry.register({ id: 'a', labelKey: 'menu.file.save' });
    }).toThrow();
    expect(() => registry.bind('zzz', { run: () => undefined })).toThrow();
  });
});

describe('SearchIndex', () => {
  const hit = (id: string, label: string, extra: Partial<SearchHit> = {}): SearchHit => ({
    id,
    kind: 'property',
    label,
    perform: () => undefined,
    ...extra,
  });

  it('ranks a QTI name match above everything else', () => {
    const index = new SearchIndex();
    index.register({
      id: 's',
      hits: () => [
        hit('cmd', 'max-choices help'),
        hit('prop', 'Maximum answers', { qtiNames: ['max-choices'] }),
      ],
    });
    expect(index.search('max-choices')[0]?.id).toBe('prop');
  });

  it('a query that is exactly the name of a command ranks it above a setting of that name', () => {
    const index = new SearchIndex();
    // Settings are registered before commands here, so the order alone would put the setting first.
    index.register({ id: 'props', hits: () => [hit('prop', 'Picture', { kind: 'property' })] });
    index.register({ id: 'cmds', hits: () => [hit('cmd', 'Picture…', { kind: 'command' })] });
    expect(index.search('Picture').map((h) => h.id)).toEqual(['cmd', 'prop']);
    expect(index.search('picture').map((h) => h.id)).toEqual(['cmd', 'prop']);
    // Otherwise the order stays: a setting that is an exact match beats a command that only starts so.
    index.register({
      id: 'more',
      hits: () => [
        hit('p2', 'Picture size', { kind: 'property' }),
        hit('c2', 'Picture size options…', { kind: 'command' }),
      ],
    });
    expect(index.search('picture size').map((h) => h.id)).toEqual(['p2', 'c2']);
    expect(index.search('pict').map((h) => h.id)).toEqual(['prop', 'cmd', 'p2', 'c2']);
  });

  it('later steps register their own source; unregistering removes it', () => {
    const index = new SearchIndex();
    const unregister = index.register({
      id: 'later',
      hits: () => [hit('x', 'Shuffle answers', { qtiNames: ['shuffle'] })],
    });
    expect(index.search('shuffle')).toHaveLength(1);
    unregister();
    expect(index.search('shuffle')).toHaveLength(0);
  });

  it('usable hits rank above disabled ones that match about as well', () => {
    const usable = hit('u', 'Template processing');
    const disabled = hit('d', 'Template processing', { disabled: true });
    expect(scoreHit('template processing', usable)).toBeGreaterThan(
      scoreHit('template processing', disabled),
    );
  });

  it('a setting of another kind of question ranks below any hit here, even an exact name', () => {
    const here = hit('h', 'Keep in place', { detail: 'Selection' });
    const other = hit('o', 'Other', { disabled: true, elsewhere: true, qtiNames: ['fixed'] });
    expect(scoreHit('fixed', other)).toBeGreaterThan(0);
    expect(scoreHit('keep in place', here)).toBeGreaterThan(scoreHit('fixed', other));
  });

  it('matches by words in any order and in the detail line', () => {
    expect(scoreHit('answers maximum', hit('p', 'Maximum answers'))).toBeGreaterThan(0);
    expect(
      scoreHit('export', hit('p', 'Package as .zip…', { detail: 'File › Export' })),
    ).toBeGreaterThan(0);
    expect(scoreHit('nothing', hit('p', 'Save'))).toBe(0);
  });
});

describe('a command named as the query', () => {
  const hit = (over: Partial<SearchHit>): SearchHit => ({
    id: 'x',
    kind: 'command',
    label: 'Picture…',
    perform: () => undefined,
    ...over,
  });
  const setting = hit({ kind: 'property', label: 'Stored as', qtiNames: ['picture'] });

  it('goes before a setting that goes by that word (lead 2026-12-12, P2-2)', () => {
    expect(scoreHit('picture', hit({}))).toBeGreaterThan(scoreHit('picture', setting));
  });

  it('does not when it cannot be performed now', () => {
    const off = scoreHit('picture', hit({ disabled: true }));
    expect(off).toBeLessThan(scoreHit('picture', setting));
    expect(off).toBeLessThan(scoreHit('picture', hit({ kind: 'structure' })));
  });
});
