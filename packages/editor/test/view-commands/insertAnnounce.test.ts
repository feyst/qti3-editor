// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { runCommand } from '../../src/view/commands';
import { COMMAND_TEXTS } from '../../src/view/commandTexts';
import { POINT_TEXTS } from '../../src/view/interactions/graphic/texts-point';
import { VIEW_TEXTS } from '../../src/view/texts';
import '../../src/view/interactions';
import { harness } from './harness';

const TEXTS: Record<string, string> = { ...VIEW_TEXTS, ...COMMAND_TEXTS, ...POINT_TEXTS };
const t = (key: string, params: Record<string, string | number> = {}) =>
  (TEXTS[key] ?? key).replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(params[name] ?? ''));

/** What the dialog of a question hands back to the insert command. */
const PICTURE = { src: 'media/map.png', alt: 'A map', width: 400, height: 300 };

const insert = (args: Record<string, unknown>) => {
  const h = harness();
  expect(runCommand(h.view, 'insert.interaction', { ...h.env, t }, args)).toEqual({ ok: true });
  return h.announced.at(-1);
};

describe('the announcement of an inserted question names that question', () => {
  it.each([
    ['hotspot', PICTURE, 'Click areas on a picture'],
    ['select-point', PICTURE, 'Click a point on a picture'],
    ['position-object', PICTURE, 'Place an object on a picture'],
    ['graphic-order', PICTURE, 'Put areas of a picture in order'],
    ['graphic-associate', PICTURE, 'Connect areas of a picture'],
    ['graphic-gap-match', PICTURE, 'Drag pictures onto a picture'],
    ['media', { src: 'media/a.mp3' }, 'Media'],
    ['drawing', PICTURE, 'Drawing on a picture'],
    ['pci', { type: 'urn:test', module: 'm' }, 'Custom question'],
    ['custom', { source: '<x/>' }, 'Custom question'],
    ['extended-text', {}, 'Long answer'],
    ['slider', {}, 'Slider'],
    ['upload', {}, 'File upload'],
  ])('%s', (kind, args, name) => {
    expect(insert({ kind, ...args })).toBe(`Inserted: ${name}.`);
  });

  it.each([
    ['choice', 'Multiple choice'],
    ['order', 'Put in order'],
    ['match', 'Match pairs'],
    ['associate', 'Connect pairs'],
  ])('%s says where Enter goes', (kind, name) => {
    expect(insert({ kind })).toBe(
      `Inserted: ${name}. Type the question, Enter goes to the first answer.`,
    );
  });

  it('[WCAG 4.1.3] with the question typed above, it says the cursor is in the first answer (walkthrough 2026-12-26, L)', () => {
    const h = harness();
    h.view.dispatch(h.view.state.tr.insertText('Which river is the longest?', 1));
    expect(runCommand(h.view, 'insert.interaction', { ...h.env, t }, { kind: 'choice' })).toEqual({
      ok: true,
    });
    expect(h.announced.at(-1)).toBe(
      'Inserted: Multiple choice. The text above is the question; type the first answer.',
    );
  });
});
