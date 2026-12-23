import {
  applyLanguage,
  applySsml,
  describeSpoken,
  hasSsmlFunction,
  otherPlaces,
  speechStateOf,
  SSML_ALPHABETS,
  SSML_INTERPRET_AS,
  SSML_RATES,
  SSML_STRENGTHS,
  ssmlField,
  ssmlPauseMs,
  ssmlRateNumber,
  unknownSsmlKeys,
  withSsmlFunction,
  type DialogRequest,
  type SsmlObject,
} from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { speak, speechAvailable, stopSpeaking } from './webSpeech';
import { afterDialogFrame } from '../focus';

type Request = Extract<DialogRequest, { kind: 'speech' }>;

const T = (key: string, params?: Record<string, string | number>) => editorT(key, params);

/** How a pronunciation of the three exclusive kinds is chosen in the dialog. */
type Say = 'normal' | 'sub' | 'phoneme' | (typeof SSML_INTERPRET_AS)[number];
const SAY_OPTIONS: Say[] = [
  'normal',
  'sub',
  'characters',
  'cardinal',
  'ordinal',
  'date',
  'time',
  'telephone',
  'phoneme',
];
const EXCLUSIVE = ['sub', 'say-as', 'phoneme'] as const;

function initialSay(data: SsmlObject): Say {
  if (hasSsmlFunction(data, 'sub')) return 'sub';
  const as = ssmlField(data, 'say-as', 'interpret-as');
  if (as && (SSML_INTERPRET_AS as readonly string[]).includes(as)) return as as Say;
  if (hasSsmlFunction(data, 'phoneme')) return 'phoneme';
  return 'normal';
}

const TIME = /^\+?(\d+(\.\d+)?|\.\d+)(ms|s)$/;
const PERCENT = /^[+-]?\d+(\.\d+)?%$/;

/** Shift+F10 › *How … sounds…* and *Language of …* (ADR 0043): one dialog per range of words. */
export function SpeechDialog({ doc, request }: { doc: Doc; request: Request }) {
  return request.mode === 'language' ? (
    <LanguageDialog doc={doc} request={request} />
  ) : (
    <SoundsDialog doc={doc} request={request} />
  );
}

function useClose(doc: Doc) {
  const { controller } = useShell();
  return () => {
    stopSpeaking();
    controller.page.closeDialog(doc.id);
    afterDialogFrame(() => {
      controller.focusDocument();
    });
  };
}

function SoundsDialog({ doc, request }: { doc: Doc; request: Request }) {
  const { env, controller } = useShell();
  const editor = controller.page.editor(doc.id);
  const close = useClose(doc);
  const range = { from: request.from, to: request.to };
  const state = editor ? speechStateOf(editor.view.state.doc, range) : null;
  const others = editor ? otherPlaces(editor.view.state.doc, request.text, range) : [];
  const base: SsmlObject = state?.ssmlValid ? state.ssml : {};
  const sayAtStart = initialSay(base);

  const [say, setSay] = useState<Say>(sayAtStart);
  const [alias, setAlias] = useState(ssmlField(base, 'sub', 'alias') ?? '');
  const [ph, setPh] = useState(ssmlField(base, 'phoneme', 'ph') ?? '');
  const [alphabet, setAlphabet] = useState(ssmlField(base, 'phoneme', 'alphabet') ?? 'ipa');
  const brkTime = ssmlField(base, 'break', 'time');
  const brkStrength = ssmlField(base, 'break', 'strength');
  const [pause, setPause] = useState<string>(
    brkTime !== undefined
      ? 'time'
      : hasSsmlFunction(base, 'break')
        ? (brkStrength ?? 'medium')
        : 'unset',
  );
  const [pauseTime, setPauseTime] = useState(brkTime ?? '');
  const rate = ssmlField(base, 'prosody', 'rate');
  const rateIsWord = rate !== undefined && (SSML_RATES as readonly string[]).includes(rate);
  const [speed, setSpeed] = useState<string>(
    rate === undefined ? 'unset' : rateIsWord ? rate : 'percent',
  );
  const [speedPercent, setSpeedPercent] = useState(rate !== undefined && !rateIsWord ? rate : '');
  const [same, setSame] = useState(others.length > 0);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const hadAny = Object.keys(base).length > 0 || state?.ssmlValid === false;

  /** The object the form stands for (unknown keys and fields kept), or the reason it is not complete. */
  const build = (): { data: SsmlObject } | { error: string } => {
    let data = base;
    if (say !== sayAtStart) for (const k of EXCLUSIVE) data = withSsmlFunction(data, k, null);
    if (say === 'sub') {
      if (alias.trim() === '') return { error: T('a11y.speech.dialog.needAlias') };
      data = withSsmlFunction(data, 'sub', { alias });
    } else if (say === 'phoneme') {
      if (ph.trim() === '') return { error: T('a11y.speech.dialog.needPh') };
      data = withSsmlFunction(data, 'phoneme', { ph, alphabet });
    } else if (say !== 'normal') {
      data = withSsmlFunction(data, 'say-as', { 'interpret-as': say });
    }
    if (pause === 'unset') data = withSsmlFunction(data, 'break', null);
    else if (pause === 'time') {
      if (!TIME.test(pauseTime.trim())) return { error: T('a11y.speech.dialog.needTime') };
      data = withSsmlFunction(data, 'break', { time: pauseTime.trim(), strength: null });
    } else data = withSsmlFunction(data, 'break', { strength: pause, time: null });
    if (speed === 'unset') data = withSsmlFunction(data, 'prosody', null);
    else if (speed === 'percent') {
      if (!PERCENT.test(speedPercent.trim())) return { error: T('a11y.speech.dialog.needPercent') };
      data = withSsmlFunction(data, 'prosody', { rate: speedPercent.trim() });
    } else data = withSsmlFunction(data, 'prosody', { rate: speed });
    return { data };
  };

  const built = build();
  const preview = 'data' in built ? describeSpoken(request.text, built.data) : null;
  const previewNotes = (preview?.notes ?? []).map((n) =>
    T(`a11y.speech.dialog.note.${n.kind}`, { value: n.value, extra: n.extra ?? '' }),
  );
  const kept = unknownSsmlKeys(base);

  const apply = () => {
    if (!editor) return;
    const b = build();
    if ('error' in b) {
      setError(b.error);
      return;
    }
    const targets = same ? others : [];
    editor.view.dispatch(applySsml(editor.view.state, range, b.data, targets));
    const count = targets.length + 1;
    const empty = Object.keys(b.data).length === 0;
    editor.announce(
      empty
        ? T('editor.speech.done.soundsOff')
        : T(count > 1 ? 'editor.speech.done.soundsMany' : 'editor.speech.done.sounds', {
            text: request.text,
            count,
          }),
    );
    close();
  };
  const remove = () => {
    if (!editor) return;
    const targets = same ? others : [];
    editor.view.dispatch(applySsml(editor.view.state, range, {}, targets));
    editor.announce(T('editor.speech.done.soundsOff'));
    close();
  };
  const listen = () => {
    if (listening) {
      stopSpeaking();
      setListening(false);
      return;
    }
    const b = build();
    if (!('data' in b)) return;
    const spoken = describeSpoken(request.text, b.data);
    setListening(true);
    speak(
      [
        {
          text: spoken.text,
          rate: ssmlRateNumber(ssmlField(b.data, 'prosody', 'rate')),
          pauseBefore: ssmlPauseMs(b.data['break']),
        },
      ],
      doc.attrs['xml:lang'] || null,
      () => {
        setListening(false);
      },
    );
  };

  const buttons: DialogButton[] = [
    {
      id: 'apply',
      label: T('a11y.speech.dialog.apply'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    ...(hadAny
      ? [
          {
            id: 'remove',
            label: T('a11y.speech.dialog.remove'),
            onPress: remove,
            keepOpen: true,
          } as DialogButton,
        ]
      : []),
    { id: 'cancel', label: T('a11y.speech.dialog.cancel'), role: 'cancel' },
  ];
  const voice = speechAvailable();

  return (
    <ShellDialog
      isOpen
      title={T('a11y.speech.dialog.title', { text: request.text })}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="speech-sounds"
    >
      {state && !state.ssmlValid ? (
        <p className="qe-hint">{T('a11y.speech.dialog.invalid')}</p>
      ) : null}
      {kept.length > 0 ? (
        <p className="qe-hint">{T('a11y.speech.dialog.keptOther', { keys: kept.join(', ') })}</p>
      ) : null}
      <label className="qe-field">
        <span className="qe-field-label">{T('a11y.speech.dialog.say')}</span>
        <select
          className="qe-input"
          data-control-id="speech.say"
          data-autofocus
          value={say}
          onChange={(e) => {
            setSay(e.target.value as Say);
            setError(null);
          }}
        >
          {SAY_OPTIONS.map((o) => (
            <option key={o} value={o}>
              {T(`a11y.speech.dialog.say.${o}`)}
            </option>
          ))}
        </select>
      </label>
      {say === 'sub' ? (
        <label className="qe-field">
          <span className="qe-field-label">{T('a11y.speech.dialog.alias')}</span>
          <input
            type="text"
            className="qe-input"
            data-control-id="speech.sub.alias"
            value={alias}
            onChange={(e) => {
              setAlias(e.target.value);
              setError(null);
            }}
          />
        </label>
      ) : null}
      {say === 'phoneme' ? (
        <>
          <label className="qe-field">
            <span className="qe-field-label">{T('a11y.speech.dialog.ph')}</span>
            <input
              type="text"
              className="qe-input"
              data-control-id="speech.phoneme.ph"
              value={ph}
              onChange={(e) => {
                setPh(e.target.value);
                setError(null);
              }}
            />
          </label>
          <label className="qe-field">
            <span className="qe-field-label">{T('a11y.speech.dialog.alphabet')}</span>
            <select
              className="qe-input"
              data-control-id="speech.phoneme.alphabet"
              value={alphabet}
              onChange={(e) => {
                setAlphabet(e.target.value);
              }}
            >
              {SSML_ALPHABETS.map((a) => (
                <option key={a} value={a}>
                  {T(`a11y.speech.dialog.alphabet.${a}`)}
                </option>
              ))}
            </select>
          </label>
          <p className="qe-hint">{T('a11y.speech.dialog.phonemeNote')}</p>
        </>
      ) : null}
      <label className="qe-field">
        <span className="qe-field-label">{T('a11y.speech.dialog.pause')}</span>
        <select
          className="qe-input"
          data-control-id="speech.break.strength"
          value={pause}
          onChange={(e) => {
            setPause(e.target.value);
            setError(null);
          }}
        >
          <option value="unset">{T('a11y.speech.dialog.pause.unset')}</option>
          {SSML_STRENGTHS.map((s) => (
            <option key={s} value={s}>
              {T(`a11y.speech.dialog.pause.${s}`)}
            </option>
          ))}
          <option value="time">{T('a11y.speech.dialog.pause.time')}</option>
        </select>
      </label>
      {pause === 'time' ? (
        <label className="qe-field">
          <span className="qe-field-label">{T('a11y.speech.dialog.pauseTime')}</span>
          <input
            type="text"
            className="qe-input"
            data-control-id="speech.break.time"
            value={pauseTime}
            onChange={(e) => {
              setPauseTime(e.target.value);
              setError(null);
            }}
          />
        </label>
      ) : null}
      <label className="qe-field">
        <span className="qe-field-label">{T('a11y.speech.dialog.speed')}</span>
        <select
          className="qe-input"
          data-control-id="speech.prosody.rate"
          value={speed}
          onChange={(e) => {
            setSpeed(e.target.value);
            setError(null);
          }}
        >
          <option value="unset">{T('a11y.speech.dialog.speed.unset')}</option>
          {SSML_RATES.map((r) => (
            <option key={r} value={r}>
              {T(`a11y.speech.dialog.speed.${r}`)}
            </option>
          ))}
          <option value="percent">{T('a11y.speech.dialog.speed.percent')}</option>
        </select>
      </label>
      {speed === 'percent' ? (
        <label className="qe-field">
          <span className="qe-field-label">{T('a11y.speech.dialog.speedPercent')}</span>
          <input
            type="text"
            className="qe-input"
            data-control-id="speech.prosody.percent"
            value={speedPercent}
            onChange={(e) => {
              setSpeedPercent(e.target.value);
              setError(null);
            }}
          />
        </label>
      ) : null}
      <p className="qe-say" data-speech-willsay>
        <strong>{T('a11y.speech.dialog.willSay', { text: preview?.text ?? request.text })}</strong>
        {previewNotes.length > 0 ? <span> ({previewNotes.join('; ')})</span> : null}
      </p>
      <div className="qe-field">
        <button
          type="button"
          className="qe-btn"
          data-speech-listen
          disabled={!voice || !preview}
          aria-pressed={listening}
          onClick={listen}
        >
          {T(listening ? 'a11y.speech.dialog.stop' : 'a11y.speech.dialog.listen')}
        </button>
        {!voice ? <p className="qe-hint">{T('a11y.speech.dialog.noVoice')}</p> : null}
      </div>
      {others.length > 0 ? (
        <label className="qe-checkrow">
          <input
            type="checkbox"
            className="qe-checkbox"
            data-control-id="speech.same"
            checked={same}
            onChange={(e) => {
              setSame(e.target.checked);
            }}
          />
          <span>{T('a11y.speech.dialog.same', { count: others.length, text: request.text })}</span>
        </label>
      ) : null}
      {error ? (
        <p role="alert" className="qe-error">
          {error}
        </p>
      ) : null}
    </ShellDialog>
  );
}

const LANGUAGES = [
  'ar',
  'de',
  'en',
  'en-GB',
  'en-US',
  'es',
  'fr',
  'fy',
  'it',
  'nl',
  'pl',
  'pt',
  'ru',
  'tr',
  'zh',
];

function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}

function LanguageDialog({ doc, request }: { doc: Doc; request: Request }) {
  const { env, controller } = useShell();
  const editor = controller.page.editor(doc.id);
  const close = useClose(doc);
  const range = { from: request.from, to: request.to };
  const current = editor ? speechStateOf(editor.view.state.doc, range).lang : null;
  const others = editor ? otherPlaces(editor.view.state.doc, request.text, range) : [];
  const known = current === null || LANGUAGES.includes(current);
  // The language is never guessed (ADR 0038): nothing is chosen until the author chooses.
  const [choice, setChoice] = useState(current === null ? 'none' : known ? current : 'other');
  const [code, setCode] = useState(current !== null && !known ? current : '');
  const [same, setSame] = useState(others.length > 0);
  const [error, setError] = useState<string | null>(null);

  const apply = () => {
    if (!editor) return;
    const lang = choice === 'none' ? null : choice === 'other' ? code.trim() : choice;
    if (choice === 'other' && !/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(lang ?? '')) {
      setError(T('a11y.speech.lang.needCode'));
      return;
    }
    const targets = same ? others : [];
    editor.view.dispatch(applyLanguage(editor.view.state, range, lang, targets));
    editor.announce(
      lang === null
        ? T('editor.speech.done.languageOff', { text: request.text })
        : T('editor.speech.done.language', { text: request.text, language: languageName(lang) }),
    );
    close();
  };
  const buttons: DialogButton[] = [
    {
      id: 'apply',
      label: T('a11y.speech.dialog.apply'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: T('a11y.speech.dialog.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={T('a11y.speech.lang.title', { text: request.text })}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="speech-language"
    >
      <label className="qe-field">
        <span className="qe-field-label">{T('a11y.speech.lang.label')}</span>
        <select
          className="qe-input"
          data-control-id="speech.lang"
          data-autofocus
          value={choice}
          onChange={(e) => {
            setChoice(e.target.value);
            setError(null);
          }}
        >
          <option value="none">{T('a11y.speech.lang.none')}</option>
          {LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {languageName(l)} ({l})
            </option>
          ))}
          <option value="other">{T('a11y.speech.lang.other')}</option>
        </select>
      </label>
      {choice === 'other' ? (
        <label className="qe-field">
          <span className="qe-field-label">{T('a11y.speech.lang.code')}</span>
          <input
            type="text"
            className="qe-input"
            data-control-id="speech.lang.code"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError(null);
            }}
          />
        </label>
      ) : null}
      <p className="qe-hint">{T('a11y.speech.lang.hint')}</p>
      {others.length > 0 ? (
        <label className="qe-checkrow">
          <input
            type="checkbox"
            className="qe-checkbox"
            data-control-id="speech.lang.same"
            checked={same}
            onChange={(e) => {
              setSame(e.target.checked);
            }}
          />
          <span>{T('a11y.speech.dialog.same', { count: others.length, text: request.text })}</span>
        </label>
      ) : null}
      {error ? (
        <p role="alert" className="qe-error">
          {error}
        </p>
      ) : null}
    </ShellDialog>
  );
}
