import type { ItemDocument, XmlElement } from '@qti3-editor/qti-model';
import { setPrompt } from './choice';
import { h, setAttr, setText, setValue, setReadOnly } from './dom';
import type { RenderContext } from './kind';
import { elementsOf, isPlainText, textOf } from './model';
import { makeInput, makeSelect, sentenceField, setOptions } from './sentence';
import {
  scoringChange,
  scoringOf,
  scoringOptions,
  pointsOf,
  type ScoringMode,
} from './scoringModel';

/**
 * Shared pieces of the media, drawing and upload editors (overige.md section 2): the frame with
 * prompt, body, sentence and footer, the prompt row and the scoring field of the sentence.
 */

export interface Frame {
  root: HTMLElement;
  prompt: HTMLInputElement;
  body: HTMLElement;
  sentence: HTMLElement;
  foot: HTMLElement;
  summary: HTMLElement;
}

const live = new WeakMap<HTMLElement, RenderContext>();

/** The context of the last render of the object whose frame is `root`. */
export const ctxOf = (root: HTMLElement): RenderContext | undefined => live.get(root);

/** Builds the frame once; the same elements are reused by every later render. */
export function frameIn(host: HTMLElement, extra?: (frame: Frame) => void): Frame {
  const existing = host.querySelector<HTMLElement>(':scope > .qe-ix');
  if (existing) return frameOf(existing);
  const root = h('div', 'qe-ix qe-ix-other');
  const prompt = h('input', 'qe-ix-prompt', { type: 'text', 'data-ix': 'prompt' });
  const body = h('div', 'qe-ix-stage');
  const sentence = h('div', '');
  const foot = h('div', 'qe-ix-foot');
  const summary = h('span', 'qe-ix-summary', { 'aria-hidden': 'true' });
  foot.append(summary);
  root.append(prompt, body, sentence, foot);
  host.replaceChildren(root);
  prompt.addEventListener('input', () => {
    const c = live.get(root);
    if (c) c.edit({ xml: setPrompt(c.xml, prompt.value) });
  });
  root.addEventListener('keydown', (e) => {
    const c = live.get(root);
    if (!c) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      c.selectObject();
    } else if (e.key === 'F10' && e.shiftKey && e.target instanceof HTMLElement) {
      e.preventDefault();
      c.openMenu(e.target);
    } else if (e.key === 'Enter' && e.target === prompt) {
      e.preventDefault();
      c.leaveAfter();
    }
  });
  const frame = { root, prompt, body, sentence, foot, summary };
  extra?.(frame);
  return frame;
}

function frameOf(root: HTMLElement): Frame {
  const q = (s: string) => root.querySelector(s) as HTMLElement;
  return {
    root,
    prompt: q(':scope > .qe-ix-prompt') as HTMLInputElement,
    body: q(':scope > .qe-ix-stage'),
    sentence: q(':scope > div:not(.qe-ix-stage):not(.qe-ix-foot)'),
    foot: q(':scope > .qe-ix-foot'),
    summary: q('.qe-ix-summary'),
  };
}

/**
 * The prompt (`qti-prompt`, info§5.109) of a media, drawing or upload question as Properties shows
 * it: its text, and whether it is plain text. A prompt with markup is changed on the page only.
 */
export function framePrompt(xml: XmlElement): { text: string; plain: boolean } {
  const el = elementsOf(xml, 'qti-prompt')[0];
  return { text: el ? textOf(el) : '', plain: el === undefined || isPlainText(el) };
}

/** Writes the prompt text, the same edit as the prompt row on the page; markup is left alone. */
export const withFramePrompt = (xml: XmlElement, value: string): XmlElement =>
  setPrompt(xml, value);

/** Draws the prompt row and remembers the context for the event handlers. */
export function paintFrame(frame: Frame, ctx: RenderContext, summary: string): void {
  live.set(frame.root, ctx);
  const { t, xml } = ctx;
  const promptEl = elementsOf(xml, 'qti-prompt')[0];
  setValue(frame.prompt, promptEl ? textOf(promptEl) : '');
  setReadOnly(frame.prompt, promptEl !== undefined && !isPlainText(promptEl), t);
  setAttr(frame.prompt, 'aria-label', t('editor.interaction.promptLabel'));
  setAttr(frame.prompt, 'placeholder', t('editor.interaction.promptPlaceholder'));
  setText(frame.summary, summary);
}

/**
 * `item()` reaches the editor, which does not exist yet while the first render of an opened item
 * runs (it draws during construction); the name then falls back to `SCORE` until the next draw.
 */
function safely(item: (() => ItemDocument) | undefined): ItemDocument | undefined {
  try {
    return item?.();
  } catch {
    return undefined;
  }
}

/** The outcome that holds the score of this question, as the item would be written now. */
export function scoreNameOf(item: (() => ItemDocument) | undefined, rid: string): string {
  const doc = safely(item);
  if (!doc) return 'SCORE';
  const names = elementsOf(doc.root, 'qti-outcome-declaration').map(
    (d) => d.attributes['identifier'] ?? '',
  );
  return names.find((n) => n === `SCORE_${rid}` || n.startsWith(`SCORE_${rid}_`)) ?? 'SCORE';
}

/** The scoring choice of the sentence: four words, impossible ones visible and disabled. */
export function scoringSelect(
  frame: Frame,
  ctx: RenderContext,
  element: string,
): HTMLSelectElement {
  const select = sentenceField(frame.sentence, 'scoring', () =>
    makeSelect('scoring', (value) => {
      const c = live.get(frame.root);
      if (!c) return;
      const mode = value as ScoringMode;
      const state = c.state;
      c.edit({
        ...scoringChange(
          mode,
          mode === 'human' || mode === 'externalMachine' ? pointsOf(state) : undefined,
        ),
        announce: c.t('editor.ix.scoring.chosen', { how: c.t(`editor.ix.scoring.${mode}`) }),
      });
    }),
  );
  setAttr(select, 'aria-label', ctx.t('editor.ix.scoring.label'));
  setOptions(
    select,
    scoringOptions(element).map((o) => ({
      value: o.mode,
      label: ctx.t(`editor.ix.scoring.${o.mode}`),
      disabled: o.disabled,
    })),
    scoringOf(ctx.xml, ctx.state),
  );
  return select;
}

/** The points field of the sentence ("for at most [n] points"). */
export function pointsInput(frame: Frame, ctx: RenderContext): HTMLInputElement {
  const input = sentenceField(frame.sentence, 'points', () =>
    makeInput({
      name: 'points',
      kind: 'number',
      step: '0.5',
      min: '0',
      commit(value) {
        const c = live.get(frame.root);
        const n = Number(value);
        if (!c || value.trim() === '' || !Number.isFinite(n) || n < 0) return false;
        c.edit({ state: { points: n } });
        return true;
      },
    }),
  );
  setAttr(input, 'aria-label', ctx.t('editor.ix.scoring.pointsLabel'));
  setValue(input, String(pointsOf(ctx.state)));
  return input;
}

export const attrOf = (xml: XmlElement, name: string): string => xml.attributes[name] ?? '';
