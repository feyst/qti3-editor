import {
  inheritedSuppress,
  readSuppress,
  speechRange,
  speechStateOf,
  SUPPRESS_ATTR,
  SUPPRESS_CHOICES,
  contradicts,
  applySuppress,
  applyKeywordEmphasis,
  applySsml,
  type PageEditor,
  type SuppressChoice,
} from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import type { Node as PMNode } from '@tiptap/pm/model';
import { editorT } from '../editorTexts';
import { inSentence } from '../plainNames';
import { Row, setAttrs, type Selected } from '../propsParts';
import type { ControlId } from '../controls';
import { DeleteButton, List, ListRow } from '../panel/lists';

const T = (key: string, params?: Record<string, string | number>) => editorT(key, params);

/** The name of one pronunciation (a key of `data-ssml`); a key this editor does not know is shown as it is. */
const pronunciationName = (key: string): string => {
  const known = ['break', 'phoneme', 'prosody', 'say-as', 'sub'].includes(key);
  return known ? T(`a11y.speech.pronunciation.${key}`) : key;
};

const choiceKey = (c: SuppressChoice) => (c === '' ? 'none' : c);

/**
 * The four ways to read it aloud as a select (`data-qti-suppress-tts`, info§5.20.9). A choice that
 * would contradict what the text around it says is off, with the reason (never a silent change).
 */
export function SuppressSelect({
  id,
  raw,
  parent,
  onChange,
}: {
  id: ControlId;
  /** The attribute as it stands in the document. */
  raw: string | undefined;
  /** What the surrounding text suppresses. */
  parent: SuppressChoice;
  onChange: (choice: SuppressChoice) => void;
}) {
  const read = readSuppress(raw);
  const blocked =
    parent !== ''
      ? T(`a11y.speech.reading.parent`, { say: T(`a11y.speech.reading.say.${parent}`) })
      : '';
  const hints = [
    read.invalid !== null ? T('a11y.speech.reading.invalidNote', { value: read.invalid }) : '',
    blocked,
  ].filter(Boolean);
  return (
    <Row
      id={id}
      label={T('a11y.speech.reading')}
      {...(hints.length > 0 ? { extra: { hint: hints.join(' ') } } : {})}
    >
      {(f) => (
        <select
          {...f}
          className="qe-input"
          value={read.invalid !== null ? '__invalid' : read.choice}
          onChange={(e) => {
            onChange(e.target.value as SuppressChoice);
          }}
        >
          {read.invalid !== null ? (
            <option value="__invalid" disabled>
              {T('a11y.speech.reading.invalid', { value: read.invalid })}
            </option>
          ) : null}
          {SUPPRESS_CHOICES.map((c) => (
            <option key={c} value={c} disabled={contradicts(parent, c)}>
              {T(`a11y.speech.reading.${choiceKey(c)}`)}
            </option>
          ))}
        </select>
      )}
    </Row>
  );
}

/** The "Reading aloud" row of a block (Properties › Accessibility): `data-qti-suppress-tts` on the block. */
export function BlockSuppressRow({ sel }: { sel: Selected }) {
  const { editor, node, pos } = sel;
  const data = (node.attrs['data'] as Record<string, string> | undefined) ?? {};
  return (
    <SuppressSelect
      id="page.suppressTts"
      raw={data[SUPPRESS_ATTR]}
      parent={inheritedSuppress(editor.view.state.doc, pos)}
      onChange={(choice) => {
        const next = Object.fromEntries(Object.entries(data).filter(([k]) => k !== SUPPRESS_ATTR));
        if (choice !== '') next[SUPPRESS_ATTR] = choice;
        setAttrs(editor, pos, { data: next });
        editor.announce(
          T('a11y.speech.reading.changed', {
            choice: T(`a11y.speech.reading.${choiceKey(choice)}`),
          }),
        );
      }}
    />
  );
}

/** Suppress-tts count for the tab ("Accessibility (n)"): a value, or one that QTI does not know. */
export function suppressCount(node: PMNode): number {
  const data = (node.attrs['data'] as Record<string, string> | undefined) ?? {};
  const read = readSuppress(data[SUPPRESS_ATTR]);
  return read.choice !== '' || read.invalid !== null ? 1 : 0;
}

function fire(editor: PageEditor, tr: ReturnType<typeof applySuppress>) {
  editor.view.dispatch(tr);
}

/**
 * Properties › Accessibility for the words or the formula under the caret (ADR 0043): reading
 * aloud, how it sounds, language and key-word emphasis. The block itself is in `BlockSuppressRow`.
 */
export function SpeechBody({ sel }: { sel: Selected }) {
  const { editor } = sel;
  const range = speechRange(editor.view.state);
  if (!range) return null;
  const own = { from: range.from, to: range.to };
  const state = speechStateOf(editor.view.state.doc, own);
  const parent = inheritedSuppress(editor.view.state.doc, range.from);
  const raw = state.suppressInvalid ?? (state.suppress === '' ? undefined : state.suppress);

  const reading = (
    <SuppressSelect
      id={range.formula ? 'speech.formula.reading' : 'speech.words.reading'}
      raw={raw}
      parent={parent}
      onChange={(choice) => {
        fire(editor, applySuppress(editor.view.state, own, choice));
        editor.announce(
          T('a11y.speech.reading.changed', {
            choice: T(`a11y.speech.reading.${choiceKey(choice)}`),
          }),
        );
      }}
    />
  );
  if (range.formula) {
    return (
      <>
        {reading}
        <p className="qe-hint">{T('a11y.speech.formulaNote')}</p>
      </>
    );
  }
  const functions = Object.keys(state.ssml);
  return (
    <>
      <p className="qe-hint">{T('a11y.speech.words', { text: range.text })}</p>
      {reading}
      <List label={T('a11y.speech.pronunciations')} className="qe-speech-list">
        {functions.map((key) => (
          <ListRow key={key} className="qe-speech-row">
            <span>{pronunciationName(key)}</span>
            <DeleteButton
              name={inSentence(pronunciationName(key))}
              thing={pronunciationName(key)}
              controlId="speech.words.pronunciationDelete"
              onDelete={() => {
                const next = Object.fromEntries(
                  Object.entries(state.ssml).filter(([k]) => k !== key),
                );
                fire(editor, applySsml(editor.view.state, own, next));
              }}
            />
          </ListRow>
        ))}
        <button
          type="button"
          className="qe-btn"
          data-control-id="speech.words.sounds"
          data-list-add
          onClick={() => {
            openSounds(editor, range, 'sounds');
          }}
        >
          {T('a11y.speech.pronunciationAdd')}
        </button>
      </List>
      <Row id="speech.words.language" label={T('a11y.speech.language')}>
        {(f) => (
          <button
            {...f}
            type="button"
            className="qe-btn"
            onClick={() => {
              openSounds(editor, range, 'language');
            }}
          >
            {state.lang !== null
              ? T('a11y.speech.langSet', { language: state.lang })
              : T('a11y.speech.language')}
          </button>
        )}
      </Row>
      <Row id="speech.words.keyword" label={T('a11y.speech.keyword')}>
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={state.keyword}
            onChange={(e) => {
              fire(editor, applyKeywordEmphasis(editor.view.state, own, e.target.checked));
            }}
          />
        )}
      </Row>
    </>
  );
}

/** The words under the caret as one section of their own (the old shape). */
export function SpeechSection({ sel }: { sel: Selected }) {
  if (!speechRange(sel.editor.view.state)) return null;
  return (
    <PropertySection title={T('a11y.speech.section')}>
      <SpeechBody sel={sel} />
    </PropertySection>
  );
}

/** Opens the speech dialog through the page's own request (same path as Shift+F10). */
function openSounds(
  editor: PageEditor,
  range: { from: number; to: number; text: string },
  mode: 'sounds' | 'language',
) {
  const entry = editor
    .menuFor(range.from, null)
    .find((e) => e.id === (mode === 'sounds' ? 'speech.sounds' : 'speech.language'));
  entry?.run();
}
