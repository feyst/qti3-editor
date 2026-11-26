import { describe, expect, it, vi } from 'vitest';
import { CommandRegistry } from './registry';
import { scoreHit, SearchIndex, type SearchHit } from './search';

describe('CommandRegistry', () => {
  const make = () => {
    const registry = new CommandRegistry();
    registry.register(
      { id: 'a', labelKey: 'menu.file.save' },
      { id: 'b', labelKey: 'menu.file.open' },
    );
    return registry;
  };

  it('a command without handler is planned and does nothing', () => {
    const registry = make();
    expect(registry.state('a')).toBe('planned');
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

  it('unbinding returns to planned and notifies subscribers', () => {
    const registry = make();
    const listener = vi.fn();
    registry.subscribe(listener);
    const unbind = registry.bind('b', { run: () => undefined });
    unbind();
    expect(registry.state('b')).toBe('planned');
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

  it('matches by words in any order and in the detail line', () => {
    expect(scoreHit('answers maximum', hit('p', 'Maximum answers'))).toBeGreaterThan(0);
    expect(
      scoreHit('export', hit('p', 'Package as .zip…', { detail: 'File › Export' })),
    ).toBeGreaterThan(0);
    expect(scoreHit('nothing', hit('p', 'Save'))).toBe(0);
  });
});
