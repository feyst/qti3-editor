import type { EditorView } from '@tiptap/pm/view';
import type { CommandEnv } from '../view/commands';
import type { MenuEntry } from '../view/interactions/kind';
import {
  applyKeywordEmphasis,
  applySuppress,
  otherPlaces,
  speechRange,
  speechStateOf,
  type TextRange,
} from './speechEdit';
import { inheritedSuppress, contradicts, suppressedFor, toggleTools } from './speechSuppress';

/**
 * Shift+F10 entries of the accessibility step (ADR 0043) for speech: *How … sounds…*, *Don’t read
 * … aloud*, *Emphasise … for key-word emphasis* and *Language of …* on the selected words (or the
 * word under the caret, as in Word); on a formula only *Don’t read the formula aloud* (the spoken
 * text of a formula is a card `spoken`, built with the catalog). `pos` is the block or object position.
 */

const SHORT = 28;
const shorten = (text: string): string =>
  text.length > SHORT ? `${text.slice(0, SHORT - 1).trimEnd()}…` : text;

const entry = (
  id: string,
  labelKey: string,
  run: () => void,
  more: Partial<Omit<MenuEntry, 'id' | 'labelKey' | 'run'>> = {},
): MenuEntry => ({ id, labelKey, run, ...more });

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- the entries follow the selection, not `pos`
export function speechEntries(view: EditorView, env: CommandEnv, _pos: number): MenuEntry[] {
  const range = speechRange(view.state);
  if (!range) return [];
  const { from, to } = range;
  const own: TextRange = { from, to };
  const state = speechStateOf(view.state.doc, own);
  const out: MenuEntry[] = [];

  if (range.formula) {
    const parent = inheritedSuppress(view.state.doc, from);
    const off = suppressedFor(state.suppress, 'tool');
    const blocked = off && contradicts(parent, '');
    out.push(
      entry(
        'speech.dontRead',
        off ? 'editor.speech.formula.readAgain' : 'editor.speech.formula.dontRead',
        () => {
          view.dispatch(applySuppress(view.state, own, toggleTools(state.suppress, !off)));
          env.callbacks.announce(
            env.t(off ? 'editor.speech.done.readAgain' : 'editor.speech.done.dontReadFormula'),
          );
        },
        blocked ? { disabled: true, reasonKey: 'editor.speech.formula.reason.parent' } : {},
      ),
    );
    return out;
  }

  const text = shorten(range.text);
  const others = otherPlaces(view.state.doc, range.text, own);
  const params = { text };
  out.push(
    entry(
      'speech.sounds',
      'editor.speech.sounds',
      () => {
        env.callbacks.requestDialog({
          kind: 'speech',
          mode: 'sounds',
          from,
          to,
          text: range.text,
        });
      },
      { params },
    ),
  );

  const off = suppressedFor(state.suppress, 'tool');
  const parent = inheritedSuppress(view.state.doc, from);
  out.push(
    entry(
      'speech.dontRead',
      off ? 'editor.speech.readAgain' : 'editor.speech.dontRead',
      () => {
        view.dispatch(applySuppress(view.state, own, toggleTools(state.suppress, !off)));
        env.callbacks.announce(
          env.t(off ? 'editor.speech.done.readAgain' : 'editor.speech.done.dontRead', params),
        );
      },
      off && contradicts(parent, '')
        ? { disabled: true, params, reasonKey: 'editor.speech.formula.reason.parent' }
        : { params },
    ),
  );
  if (!off && others.length > 0) {
    const count = others.length + 1;
    out.push(
      entry(
        'speech.dontRead.all',
        'editor.speech.dontRead.all',
        () => {
          view.dispatch(applySuppress(view.state, own, toggleTools(state.suppress, true), others));
          env.callbacks.announce(env.t('editor.speech.done.dontReadMany', { text, count }));
        },
        { params: { text, count } },
      ),
    );
  }

  out.push(
    entry(
      'speech.emphasise',
      state.keyword ? 'editor.speech.emphasiseOff' : 'editor.speech.emphasise',
      () => {
        view.dispatch(applyKeywordEmphasis(view.state, own, !state.keyword));
        env.callbacks.announce(
          env.t(
            state.keyword ? 'editor.speech.done.emphasiseOff' : 'editor.speech.done.emphasise',
            params,
          ),
        );
      },
      { params },
    ),
  );
  if (!state.keyword && others.length > 0) {
    const count = others.length + 1;
    out.push(
      entry(
        'speech.emphasise.all',
        'editor.speech.emphasise.all',
        () => {
          view.dispatch(applyKeywordEmphasis(view.state, own, true, others));
          env.callbacks.announce(env.t('editor.speech.done.emphasiseMany', { text, count }));
        },
        { params: { text, count } },
      ),
    );
  }

  out.push(
    entry(
      'speech.language',
      'editor.speech.language',
      () => {
        env.callbacks.requestDialog({
          kind: 'speech',
          mode: 'language',
          from,
          to,
          text: range.text,
        });
      },
      { params },
    ),
  );
  return out;
}
