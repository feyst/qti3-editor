import type { ItemDocument, ReadAsBlock } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import type { CommandEnv } from '../view/commands';
import { pageViewKey } from '../view/decorations';
import type { MenuEntry } from '../view/interactions/kind';
import type { Translate } from '../view/types';
import type { ReadMode } from './speechRead';
import { speak, speechAvailable, utterancesOfSegments, voiceBlocks } from './speechVoice';

/**
 * "The voice reads …" in the margin per block, with *Listen as written*, and *Read aloud* per
 * block in the student view of the page (ADR 0043). Both are widget decorations: the document
 * never changes. The text comes from `readAs` (qti-model) on the item as Save would write it.
 * The notes of the author are for the eye (`aria-hidden`, out of the Tab order like the rest of
 * the margin): the keyboard has *Listen as written*, and in the student view *Read aloud*, in the
 * Shift+F10 menu of the block ({@link voiceEntries}, WCAG 2.1.1). The Read aloud bar lists the
 * same text for everybody.
 */

export interface SpeechMarginState {
  /** The margin of "the voice reads" is on, for this kind of reader; `null`: off. */
  mode: ReadMode | null;
}

export const speechMarginKey = new PluginKey<SpeechMarginState>('qe-speech-margin');

/** Switches the margin on for a kind of reader, or off (`null`). One transaction, no document change. */
export function setSpeechMargin(view: EditorView, mode: ReadMode | null): void {
  view.dispatch(view.state.tr.setMeta(speechMarginKey, { mode }));
}

const cache = new WeakMap<PMNode, Map<ReadMode, readonly ReadAsBlock[]>>();

/** The blocks per top-level block of the page; empty when the two do not line up one to one. */
function blocksFor(
  doc: PMNode,
  mode: ReadMode,
  itemFor: ((doc: PMNode) => ItemDocument) | undefined,
): readonly ReadAsBlock[] {
  let byMode = cache.get(doc);
  if (!byMode) {
    byMode = new Map<ReadMode, readonly ReadAsBlock[]>();
    cache.set(doc, byMode);
  }
  const hit = byMode.get(mode);
  if (hit) return hit;
  let blocks: readonly ReadAsBlock[];
  try {
    const all = itemFor ? voiceBlocks(itemFor(doc), mode) : [];
    blocks = all.length === doc.childCount ? all : [];
  } catch {
    blocks = [];
  }
  byMode.set(mode, blocks);
  return blocks;
}

function make(tag: 'aside' | 'button', className: string): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  el.contentEditable = 'false';
  if (el instanceof HTMLButtonElement) el.type = 'button';
  return el;
}

function listenButton(label: string, play: () => void): HTMLButtonElement {
  const b = make('button', 'qe-voice-listen') as HTMLButtonElement;
  b.textContent = label;
  b.tabIndex = -1;
  b.addEventListener('mousedown', (e) => {
    e.preventDefault();
  });
  b.addEventListener('click', play);
  return b;
}

/**
 * The button of the margin for the block at `pos` as a menu entry: *Listen as written* while the
 * margin is on, *Read aloud* in the student view. The keyboard way to those buttons.
 */
export function voiceEntries(view: EditorView, env: CommandEnv, pos: number): MenuEntry[] {
  const { doc } = view.state;
  const situation = pageViewKey.getState(view.state)?.situation;
  const student = situation !== undefined && situation.kind !== 'author';
  const mode = speechMarginKey.getState(view.state)?.mode ?? (student ? 'tool' : null);
  const { item } = env;
  if (!mode || !item || !speechAvailable() || pos >= doc.content.size) return [];
  const block = blocksFor(doc, mode, () => item())[doc.resolve(pos).index(0)];
  const say = block?.spoken.trim();
  if (!block || block.quietBlock || !say) return [];
  return [
    {
      id: 'speech.listen',
      labelKey: student ? 'editor.speech.voice.readBlock' : 'editor.speech.voice.listen',
      run: () => {
        speak(
          student ? utterancesOfSegments(block.segments) : [{ text: say, rate: 1, pauseBefore: 0 }],
          view.dom.getAttribute('lang'),
          () => undefined,
        );
      },
    },
  ];
}

export function createSpeechMarginPlugin(env: {
  t: Translate;
  /** The item as Save would write it for this document. */
  itemFor?: (doc: PMNode) => ItemDocument;
}): Plugin<SpeechMarginState> {
  const { t } = env;
  const decorationsFor = (state: EditorState): DecorationSet | null => {
    const mine = speechMarginKey.getState(state);
    const situation = pageViewKey.getState(state)?.situation;
    const student = situation !== undefined && situation.kind !== 'author';
    const mode = mine?.mode ?? (student ? 'tool' : null);
    if (!mode) return null;
    const blocks = blocksFor(state.doc, mode, env.itemFor);
    if (blocks.length === 0) return null;
    const langOf = (view: EditorView) => view.dom.getAttribute('lang');
    const decorations: Decoration[] = [];
    state.doc.forEach((_node, offset, index) => {
      const block = blocks[index];
      if (!block) return;
      const say = block.spoken.trim();
      if (mine?.mode && !student) {
        decorations.push(
          Decoration.widget(
            offset,
            (view) => {
              const el = make('aside', 'qe-voice');
              el.setAttribute('aria-hidden', 'true');
              el.dataset['qeVoice'] = String(index);
              const text = document.createElement('span');
              text.className = 'qe-voice-text';
              text.textContent =
                block.quietBlock || say === ''
                  ? t('editor.speech.voice.quiet')
                  : t('editor.speech.voice.reads', { text: say });
              el.append(text);
              if (!block.quietBlock && say !== '' && speechAvailable()) {
                el.append(
                  listenButton(t('editor.speech.voice.listen'), () => {
                    speak([{ text: say, rate: 1, pauseBefore: 0 }], langOf(view), () => undefined);
                  }),
                );
              }
              return el;
            },
            {
              side: -2,
              key: `voice-${String(offset)}-${say}-${String(block.quietBlock)}`,
              stopEvent: () => true,
            },
          ),
        );
      } else if (student && !block.quietBlock && say !== '' && speechAvailable()) {
        decorations.push(
          Decoration.widget(
            offset,
            (view) => {
              const b = make('button', 'qe-readblock') as HTMLButtonElement;
              b.textContent = t('editor.speech.voice.readBlock');
              b.setAttribute(
                'aria-label',
                t('editor.speech.voice.readBlockOf', { text: say.slice(0, 60) }),
              );
              b.dataset['qeReadBlock'] = String(index);
              b.tabIndex = -1;
              b.addEventListener('mousedown', (e) => {
                e.preventDefault();
              });
              b.addEventListener('click', () => {
                speak(utterancesOfSegments(block.segments), langOf(view), () => undefined);
              });
              return b;
            },
            { side: -2, key: `read-${String(offset)}-${say}`, stopEvent: () => true },
          ),
        );
      }
    });
    return DecorationSet.create(state.doc, decorations);
  };
  return new Plugin<SpeechMarginState>({
    key: speechMarginKey,
    state: {
      init: () => ({ mode: null }),
      apply(tr, value) {
        const meta = tr.getMeta(speechMarginKey) as SpeechMarginState | undefined;
        return meta ?? value;
      },
    },
    props: {
      decorations: (state) => decorationsFor(state),
    },
  });
}
