import {
  cardProblem,
  cardOf,
  catalogBlockName,
  catalogRowName,
  extSupportName,
  isExtSupport,
  mimeTypeOfPath,
  SUPPORT_GROUPS,
  SUPPORTS,
  supportInfo,
  supportLabelKey,
  type CardData,
  type CardInput,
  type CatalogTarget,
  type DialogRequest,
  type EntryInput,
} from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import {
  commitCard,
  dropCard,
  targetCatalog,
  unlinkedPlaces,
  type CatalogHost,
} from './catalogActions';
import { DataList, dataOfPairs, pairsOf, type DataPair } from './CatalogData';
import { LangPicker, languageName } from './LangPicker';
import { useCatalogHost } from './useCatalogHost';
import './a11y.css';

type Request = Extract<DialogRequest, { kind: 'catalog' }>;

const kindName = (support: string): string => {
  const { key, params } = supportLabelKey(support);
  return editorT(key, params);
};

/** Name of what the target is: `paragraph 2`, or the quoted word. */
export function targetName(target: CatalogTarget): string {
  if (target.kind === 'word') return `“${target.text}”`;
  if (target.kind === 'row') return catalogRowName(editorT, target);
  return catalogBlockName(editorT, target);
}

/** The catalog dialog: alternatives of a block or word, glossary entry, translations (ADR 0043). */
export function CatalogDialog({
  doc,
  request,
  via,
}: {
  doc: Doc;
  request: Request;
  /** A text with a page of its own (a pop-up): the dialog is not one of the document's page. */
  via?: DialogVia;
}) {
  const own = useCatalogHost(doc);
  const host = via?.host ?? own;
  if (!host) return null;
  if (request.mode === 'glossary' && request.target.kind === 'word')
    return (
      <GlossaryDialog doc={doc} host={host} target={request.target} {...(via ? { via } : {})} />
    );
  if (request.mode === 'translate' && request.target.kind === 'word')
    return (
      <TranslateDialog doc={doc} host={host} target={request.target} {...(via ? { via } : {})} />
    );
  return (
    <AlternativeDialog
      key={request.support ?? 'new'}
      doc={doc}
      host={host}
      target={request.target}
      {...(request.support ? { support: request.support } : {})}
      {...(via ? { via } : {})}
    />
  );
}

export interface DialogVia {
  host: CatalogHost;
  /** Shows another card of the same target. */
  show(request: Request): void;
  close(): void;
}

/** Closes the dialog and puts the focus back in the page (the word or block that was changed). */
function useFinish(doc: Doc, host: CatalogHost, via?: DialogVia) {
  const { controller } = useShell();
  return (announce?: string) => {
    if (via) via.close();
    else controller.page.closeDialog(doc.id);
    if (announce) controller.announce(announce);
    window.requestAnimationFrame(() => {
      // The editor may be gone by now (a pop-up that closed, or a test that ended).
      (host.editor as { focus(): void } | null | undefined)?.focus();
    });
  };
}

/** The language of the text itself, folded away as in Translate (info§5.63.1; ADR 0057 §5). */
function TextLanguages({
  controlId,
  values,
  onChange,
}: {
  controlId: 'catalog.alt.contentLang' | 'catalog.glossary.contentLang';
  values: string[];
  onChange: (values: string[]) => void;
}) {
  return (
    <details open={values.some((v) => v !== '') || undefined}>
      <summary>{editorT('a11y.catalog.otherSettings')}</summary>
      {values.map((value, i) => (
        <LangPicker
          key={i}
          controlId={controlId}
          label={
            values.length > 1
              ? editorT('a11y.catalog.textLangOf', { n: i + 1 })
              : editorT('a11y.catalog.textLang')
          }
          value={value}
          allowNone
          onChange={(code) => {
            onChange(values.map((v, k) => (k === i ? code : v)));
          }}
        />
      ))}
    </details>
  );
}

// ---- alternative -----------------------------------------------------------------------------

type FieldKind = 'file' | 'text';

function AlternativeDialog({
  doc,
  host,
  target,
  support: editing,
  via,
}: {
  doc: Doc;
  host: CatalogHost;
  target: CatalogTarget;
  support?: string;
  via?: DialogVia;
}) {
  const { env, store } = useShell();
  const finish = useFinish(doc, host, via);
  const { catalog } = targetCatalog(host, target);
  const have = new Set(catalog?.cards.map((c) => c.support) ?? []);
  const card: CardData | null = editing ? cardOf(catalog, editing) : null;
  const firstFree = SUPPORTS.find((s) => !have.has(s.id))?.id ?? 'ext:';
  const [support, setSupport] = useState(editing ?? firstFree);
  const [ownName, setOwnName] = useState('');
  const [text, setText] = useState(card?.text ?? '');
  // A card may hold more files (`qti-file-href`, info§5.26): the same thing in other formats.
  const [files, setFiles] = useState(
    card && card.files.length > 0
      ? card.files.map((f) => ({ href: f.href, mimeType: f.mimeType }))
      : [{ href: '', mimeType: '' }],
  );
  const setFile = (i: number, next: { href: string; mimeType: string }) => {
    setFiles(files.map((f, k) => (k === i ? next : f)));
    setError(null);
  };
  const [lang, setLang] = useState(card?.lang ?? '');
  // Who reads the card `spoken` (impl§5.2.7.6): the one entry's `data-reading-type`; with several
  // entries (one per reader) the card is kept as it is and the choice is not offered.
  const [readBy, setReadBy] = useState(
    card?.entries.length === 1 ? (card.entries[0]?.readingType ?? '') : '',
  );
  const readByOffered = card === null || card.entries.length <= 1;
  // `xml:lang` of the text (`qti-html-content`), one per version when the card has several.
  const [contentLangs, setContentLangs] = useState(
    card && card.entries.length > 0
      ? card.entries.map((e) => e.contentLang)
      : [card?.contentLang ?? ''],
  );
  const [error, setError] = useState<string | null>(null);

  const own = support === 'ext:';
  const resolved = own ? extSupportName(ownName) : support;
  const kind: FieldKind = supportInfo(own ? 'ext:x' : support).kind;
  // A file card writes a text only when it came with one.
  const writesText = (card?.entries.length ?? 0) > 0 || kind === 'text' || Boolean(card?.text);
  const name = targetName(target);
  const quoted =
    target.kind === 'word' ? target.text : target.kind === 'row' ? target.text : target.excerpt;

  const textLang = contentLangs[0] ?? '';

  const buildInput = (): CardInput | null => {
    if (resolved === '') {
      setError(editorT('a11y.catalog.alt.ownHint'));
      return null;
    }
    const base: CardInput = { support: resolved, ...(lang.trim() ? { lang: lang.trim() } : {}) };
    let input: CardInput;
    if (card && card.entries.length > 0) {
      // Language versions are kept as they are; only the language of the card can change here.
      const single = card.entries.length === 1 && resolved === 'spoken';
      const entries: EntryInput[] = card.entries.map((e, i) => ({
        from: i,
        lang: e.lang,
        isDefault: e.isDefault,
        readingType: single ? readBy : e.readingType,
        contentLang: contentLangs[i] ?? '',
      }));
      const only = card.entries[0];
      // Both readers and no language: the entry has nothing left to say, the card is plain again.
      input =
        single && readBy === '' && only?.lang === '' && !only.rich
          ? { ...base, text: only.text, contentLang: textLang }
          : { ...base, entries };
    } else if (resolved === 'spoken' && readBy !== '') {
      // One entry for one reader; the language, when given, goes on the entry.
      input = {
        support: resolved,
        entries: [
          {
            lang: lang.trim(),
            isDefault: false,
            text,
            readingType: readBy,
            contentLang: textLang,
          },
        ],
      };
    } else if (kind === 'file') {
      input = {
        ...base,
        files: files
          .filter((f) => f.href.trim() !== '')
          .map((f) => ({
            href: f.href.trim(),
            mimeType: f.mimeType.trim() || mimeTypeOfPath(f.href),
          })),
      };
      if (text.trim() !== '' || card?.text) input = { ...input, text, contentLang: textLang };
    } else {
      input = { ...base, text, contentLang: textLang };
    }
    const problem = cardProblem(input);
    if (problem) {
      setError(editorT(`editor.catalog.problem.${problem}`));
      return null;
    }
    return input;
  };

  const apply = () => {
    const input = buildInput();
    if (!input) return;
    const result = commitCard(host, target, input);
    if (!result.ok) {
      setError(editorT('editor.catalog.problem.empty'));
      return;
    }
    finish(
      editorT(card ? 'a11y.catalog.alt.saved' : 'a11y.catalog.alt.added', {
        kind: kindName(resolved),
        name,
      }),
    );
  };

  const remove = () => {
    if (!card) return;
    const r = dropCard(host, target, card.support);
    if (!r.ok) return;
    finish(
      editorT(r.catalogGone ? 'a11y.catalog.alt.removedAll' : 'a11y.catalog.alt.removed', {
        kind: kindName(card.support),
        name,
      }),
    );
  };

  const buttons: DialogButton[] = [
    {
      id: 'ok',
      label: editorT(card ? 'a11y.catalog.alt.save' : 'a11y.catalog.alt.add'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('page.cancel'), role: 'cancel' },
    ...(card
      ? [
          {
            id: 'remove',
            label: editorT('a11y.catalog.alt.remove'),
            role: 'destructive' as const,
            onPress: remove,
            keepOpen: true,
          },
        ]
      : []),
  ];

  const edit = (s: string) => {
    const next: Request = { kind: 'catalog', mode: 'alternative', target, support: s };
    if (via) via.show(next);
    else
      store.getState().update(doc.id, (d) => {
        d.page.dialog = next;
      });
  };

  return (
    <ShellDialog
      isOpen
      title={editorT('a11y.catalog.alt.title', { name })}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        finish();
      }}
      dialogId="catalog-alternative"
    >
      <div className="qe-a11y-stack">
        <p className="qe-a11y-hint">
          {editorT(
            target.kind === 'word' ? 'a11y.catalog.alt.introWord' : 'a11y.catalog.alt.intro',
            {
              text: quoted,
            },
          )}
        </p>
        {!editing && have.size > 0 ? (
          <div role="group" aria-label={editorT('a11y.catalog.alt.here')}>
            <span className="qe-field-label">{editorT('a11y.catalog.alt.here')}</span>
            <ul className="qe-a11y-list">
              {[...have].map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    className="qe-btn qe-a11y-btn"
                    onClick={() => {
                      edit(s);
                    }}
                  >
                    {editorT('a11y.catalog.alt.edit', { kind: kindName(s) })}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <label className="qe-field">
          <span className="qe-field-label">{editorT('a11y.catalog.alt.kind')}</span>
          <select
            className="qe-input"
            data-control-id="catalog.alt.support"
            data-autofocus={!card || undefined}
            disabled={card !== null}
            value={support}
            onChange={(e) => {
              setSupport(e.target.value);
              setError(null);
            }}
          >
            {SUPPORT_GROUPS.map((g) => (
              <optgroup key={g} label={editorT(`editor.catalog.group.${g}`)}>
                {SUPPORTS.filter((s) => s.group === g).map((s) => (
                  <option key={s.id} value={s.id} disabled={have.has(s.id) && s.id !== support}>
                    {have.has(s.id) && s.id !== support
                      ? editorT('a11y.catalog.alt.already', { kind: kindName(s.id) })
                      : kindName(s.id)}
                  </option>
                ))}
              </optgroup>
            ))}
            <optgroup label={editorT('editor.catalog.group.own')}>
              <option value="ext:">{editorT('a11y.catalog.alt.own')}</option>
              {editing && isExtSupport(editing) ? (
                <option value={editing}>{kindName(editing)}</option>
              ) : null}
            </optgroup>
          </select>
        </label>
        {own ? (
          <label className="qe-field">
            <span className="qe-field-label">{editorT('a11y.catalog.alt.ownName')}</span>
            <input
              type="text"
              className="qe-input"
              data-control-id="catalog.alt.ownName"
              aria-describedby="qe-alt-own-hint"
              value={ownName}
              onChange={(e) => {
                setOwnName(e.target.value);
                setError(null);
              }}
            />
            <span id="qe-alt-own-hint" className="qe-a11y-hint">
              {editorT('a11y.catalog.alt.ownHint')}
            </span>
          </label>
        ) : null}
        {resolved === 'spoken' && readByOffered ? (
          <label className="qe-field">
            <span className="qe-field-label">{editorT('a11y.catalog.alt.readBy')}</span>
            <select
              className="qe-input"
              data-control-id="catalog.alt.readBy"
              value={readBy}
              onChange={(e) => {
                setReadBy(e.target.value);
                setError(null);
              }}
            >
              <option value="">{editorT('a11y.catalog.alt.readBy.both')}</option>
              <option value="computer-read-aloud">
                {editorT('a11y.catalog.alt.readBy.computer')}
              </option>
              <option value="screen-reader">
                {editorT('a11y.catalog.alt.readBy.screenReader')}
              </option>
            </select>
          </label>
        ) : null}
        {card && card.entries.length > 0 ? (
          <ul className="qe-a11y-list">
            {card.entries.map((e) => (
              <li key={e.lang + e.readingType + e.text}>
                {languageName(e.lang) || e.lang}
                {e.readingType
                  ? `${e.lang ? ' ' : ''}(${editorT(
                      e.readingType === 'screen-reader'
                        ? 'a11y.catalog.alt.readBy.screenReader'
                        : 'a11y.catalog.alt.readBy.computer',
                    )})`
                  : ''}
                : {e.text}
              </li>
            ))}
          </ul>
        ) : kind === 'file' ? (
          <>
            {files.map((file, i) => (
              <div key={i} className="qe-a11y-stack" data-file-row>
                <label className="qe-field">
                  <span className="qe-field-label">
                    {files.length > 1
                      ? editorT('a11y.catalog.alt.fileOf', { n: i + 1 })
                      : editorT('a11y.catalog.alt.file')}
                  </span>
                  <input
                    type="text"
                    className="qe-input"
                    data-control-id="catalog.alt.file"
                    aria-describedby="qe-alt-file-hint"
                    value={file.href}
                    onChange={(e) => {
                      setFile(i, {
                        href: e.target.value,
                        mimeType: mimeTypeOfPath(e.target.value),
                      });
                    }}
                  />
                </label>
                <label className="qe-field">
                  <span className="qe-field-label">
                    {files.length > 1
                      ? editorT('a11y.catalog.alt.mimeTypeOf', { n: i + 1 })
                      : editorT('a11y.catalog.alt.mimeType')}
                  </span>
                  <input
                    type="text"
                    className="qe-input"
                    data-control-id="catalog.alt.mimeType"
                    aria-describedby="qe-alt-mime-hint"
                    value={file.mimeType}
                    onChange={(e) => {
                      setFile(i, { href: file.href, mimeType: e.target.value });
                    }}
                  />
                </label>
                {files.length > 1 ? (
                  <div>
                    <button
                      type="button"
                      className="qe-btn qe-a11y-btn"
                      data-control-id="catalog.alt.removeFile"
                      onClick={() => {
                        setFiles(files.filter((_, k) => k !== i));
                        setError(null);
                      }}
                    >
                      {editorT('a11y.catalog.alt.removeFile', { n: i + 1 })}
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
            <span id="qe-alt-file-hint" className="qe-a11y-hint">
              {editorT('a11y.catalog.alt.fileHint')}
            </span>
            <span id="qe-alt-mime-hint" className="qe-a11y-hint">
              {editorT('a11y.catalog.alt.mimeHint')}
            </span>
            <div>
              <button
                type="button"
                className="qe-btn qe-a11y-btn"
                data-control-id="catalog.alt.addFile"
                onClick={() => {
                  setFiles([...files, { href: '', mimeType: '' }]);
                }}
              >
                {editorT('a11y.catalog.alt.addFile')}
              </button>
            </div>
          </>
        ) : (
          <label className="qe-field">
            <span className="qe-field-label">{editorT('a11y.catalog.alt.text')}</span>
            <textarea
              className="qe-input"
              rows={4}
              data-control-id="catalog.alt.text"
              data-autofocus={card !== null || undefined}
              aria-describedby={card?.rich ? 'qe-alt-rich' : undefined}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError(null);
              }}
            />
            {card?.rich ? (
              <span id="qe-alt-rich" className="qe-a11y-hint">
                {editorT('a11y.catalog.alt.richNote')}
              </span>
            ) : null}
          </label>
        )}
        <LangPicker
          controlId="catalog.alt.lang"
          label={editorT('a11y.catalog.alt.language')}
          value={lang}
          onChange={setLang}
          allowNone
        />
        {writesText ? (
          <TextLanguages
            controlId="catalog.alt.contentLang"
            values={contentLangs}
            onChange={setContentLangs}
          />
        ) : null}
        {error ? (
          <p role="alert" className="qe-error">
            {error}
          </p>
        ) : null}
      </div>
    </ShellDialog>
  );
}

// ---- glossary --------------------------------------------------------------------------------

function GlossaryDialog({
  doc,
  host,
  target,
  via,
}: {
  doc: Doc;
  host: CatalogHost;
  target: Extract<CatalogTarget, { kind: 'word' }>;
  via?: DialogVia;
}) {
  const { env } = useShell();
  const finish = useFinish(doc, host, via);
  const { catalog } = targetCatalog(host, target);
  const card = cardOf(catalog, 'glossary-on-screen');
  const others = unlinkedPlaces(host, target);
  const [definition, setDefinition] = useState(card?.text ?? '');
  const [also, setAlso] = useState(true);
  const [contentLang, setContentLang] = useState(card?.contentLang ?? '');
  const [error, setError] = useState<string | null>(null);

  const apply = () => {
    const input: CardInput = { support: 'glossary-on-screen', text: definition, contentLang };
    const problem = cardProblem(input);
    if (problem) {
      setError(
        editorT('a11y.catalog.glossary.definition') +
          ': ' +
          editorT(`editor.catalog.problem.${problem}`),
      );
      return;
    }
    const r = commitCard(host, target, input, { alsoLink: also && others > 0 });
    if (!r.ok) return;
    const places = r.linked;
    finish(
      card
        ? editorT('a11y.catalog.glossary.saved', { word: target.text })
        : places > 1
          ? editorT('a11y.catalog.glossary.added', { word: target.text, count: places })
          : editorT('a11y.catalog.glossary.addedOne', { word: target.text }),
    );
  };
  const remove = () => {
    if (!dropCard(host, target, 'glossary-on-screen').ok) return;
    finish(editorT('a11y.catalog.glossary.removed', { word: target.text }));
  };
  const buttons: DialogButton[] = [
    {
      id: 'ok',
      label: editorT(card ? 'a11y.catalog.glossary.save' : 'a11y.catalog.glossary.add'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('page.cancel'), role: 'cancel' },
    ...(card
      ? [
          {
            id: 'remove',
            label: editorT('a11y.catalog.glossary.remove'),
            role: 'destructive' as const,
            onPress: remove,
            keepOpen: true,
          },
        ]
      : []),
  ];
  return (
    <ShellDialog
      isOpen
      title={editorT(card ? 'a11y.catalog.glossary.titleEdit' : 'a11y.catalog.glossary.title', {
        word: target.text,
      })}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        finish();
      }}
      dialogId="catalog-glossary"
    >
      <div className="qe-a11y-stack">
        <label className="qe-field">
          <span className="qe-field-label">{editorT('a11y.catalog.glossary.definition')}</span>
          <textarea
            className="qe-input"
            rows={3}
            data-control-id="catalog.glossary.definition"
            data-autofocus
            aria-invalid={error ? true : undefined}
            value={definition}
            onChange={(e) => {
              setDefinition(e.target.value);
              setError(null);
            }}
          />
        </label>
        <TextLanguages
          controlId="catalog.glossary.contentLang"
          values={[contentLang]}
          onChange={([code]) => {
            setContentLang(code ?? '');
          }}
        />
        {others > 0 ? (
          <label className="qe-a11y-check">
            <input
              type="checkbox"
              className="qe-checkbox"
              data-control-id="catalog.glossary.also"
              checked={also}
              onChange={(e) => {
                setAlso(e.target.checked);
              }}
            />
            <span>
              {editorT(
                others === 1 ? 'a11y.catalog.glossary.alsoOne' : 'a11y.catalog.glossary.also',
                {
                  count: others,
                  word: target.text,
                },
              )}
            </span>
          </label>
        ) : null}
        {error ? (
          <p role="alert" className="qe-error">
            {error}
          </p>
        ) : null}
      </div>
    </ShellDialog>
  );
}

// ---- translations ----------------------------------------------------------------------------

interface Row {
  from: number | undefined;
  lang: string;
  text: string;
  isDefault: boolean;
  data: DataPair[];
  contentData: DataPair[];
  /** `xml:lang` of the text (`qti-html-content`), '' when not set. */
  contentLang: string;
}

function TranslateDialog({
  doc,
  host,
  target,
  via,
}: {
  doc: Doc;
  host: CatalogHost;
  target: Extract<CatalogTarget, { kind: 'word' }>;
  via?: DialogVia;
}) {
  const { env } = useShell();
  const finish = useFinish(doc, host, via);
  const { catalog } = targetCatalog(host, target);
  const card = cardOf(catalog, 'keyword-translation');
  const [rows, setRows] = useState<Row[]>(
    card && card.entries.length > 0
      ? card.entries.map((e, i) => ({
          from: i,
          lang: e.lang,
          text: e.text,
          isDefault: e.isDefault,
          data: pairsOf(e.data),
          contentData: pairsOf(e.contentData),
          contentLang: e.contentLang,
        }))
      : [
          {
            from: undefined,
            lang: 'es',
            text: '',
            isDefault: true,
            data: [],
            contentData: [],
            contentLang: '',
          },
        ],
  );
  const [error, setError] = useState<string | null>(null);
  const patch = (i: number, change: Partial<Row>) => {
    setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...change } : r)));
    setError(null);
  };

  const apply = () => {
    const filled = rows.filter((r) => r.text.trim() !== '');
    const entries: EntryInput[] = [];
    for (const r of filled) {
      const data = dataOfPairs(r.data);
      const contentData = dataOfPairs(r.contentData);
      const bad = 'error' in data ? data : 'error' in contentData ? contentData : null;
      if (bad) {
        setError(editorT(`a11y.catalog.data.problem.${bad.error}`));
        return;
      }
      if ('error' in data || 'error' in contentData) return;
      entries.push({
        ...(r.from === undefined ? {} : { from: r.from }),
        lang: r.lang,
        isDefault: r.isDefault,
        text: r.text,
        data: data.data,
        contentData: contentData.data,
        contentLang: r.contentLang,
      });
    }
    if (entries.length === 0) {
      setError(editorT('editor.catalog.problem.empty'));
      return;
    }
    const input: CardInput = { support: 'keyword-translation', entries };
    const problem = cardProblem(input);
    if (problem) {
      setError(editorT(`editor.catalog.problem.${problem}`));
      return;
    }
    if (!commitCard(host, target, input).ok) return;
    const languages = entries.map((e) => languageName(e.lang) || e.lang).join(', ');
    finish(
      entries.length === 1
        ? editorT('a11y.catalog.translate.doneOne', { word: target.text, languages })
        : editorT('a11y.catalog.translate.done', {
            word: target.text,
            count: entries.length,
            languages,
          }),
    );
  };
  const removeAll = () => {
    if (!dropCard(host, target, 'keyword-translation').ok) return;
    finish(editorT('a11y.catalog.translate.removed', { word: target.text }));
  };
  const buttons: DialogButton[] = [
    {
      id: 'ok',
      label: editorT('a11y.catalog.translate.save'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('page.cancel'), role: 'cancel' },
    ...(card
      ? [
          {
            id: 'remove',
            label: editorT('a11y.catalog.translate.removeAll'),
            role: 'destructive' as const,
            onPress: removeAll,
            keepOpen: true,
          },
        ]
      : []),
  ];
  return (
    <ShellDialog
      isOpen
      title={editorT('a11y.catalog.translate.title', { word: target.text })}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        finish();
      }}
      dialogId="catalog-translate"
    >
      <div className="qe-a11y-stack">
        <p className="qe-a11y-hint">{editorT('a11y.catalog.translate.intro')}</p>
        <fieldset
          className="qe-a11y-group"
          aria-label={editorT('a11y.catalog.translate.title', { word: target.text })}
        >
          {rows.map((r, i) => (
            <div key={r.from ?? `new-${String(i)}`}>
              <div className="qe-a11y-trow">
                <LangPicker
                  controlId="catalog.translate.lang"
                  label={editorT('a11y.catalog.translate.language', { n: i + 1 })}
                  value={r.lang}
                  onChange={(code) => {
                    patch(i, { lang: code });
                  }}
                  hideLabel
                />
                <input
                  type="text"
                  className="qe-input"
                  data-control-id="catalog.translate.text"
                  data-autofocus={i === 0 || undefined}
                  aria-label={editorT('a11y.catalog.translate.text', { n: i + 1 })}
                  value={r.text}
                  onChange={(e) => {
                    patch(i, { text: e.target.value });
                  }}
                />
                <label className="qe-a11y-check">
                  <input
                    type="radio"
                    name="qe-translate-default"
                    data-control-id="catalog.translate.default"
                    checked={r.isDefault}
                    onChange={() => {
                      setRows((rs) => rs.map((x, k) => ({ ...x, isDefault: k === i })));
                    }}
                  />
                  <span>{editorT('a11y.catalog.translate.default')}</span>
                </label>
                {rows.length > 1 ? (
                  <button
                    type="button"
                    className="qe-btn qe-a11y-btn"
                    aria-label={editorT('a11y.catalog.translate.removeRow', { n: i + 1 })}
                    onClick={() => {
                      setRows((rs) => rs.filter((_, k) => k !== i));
                    }}
                  >
                    ×
                  </button>
                ) : null}
              </div>
              <details
                open={r.data.length + r.contentData.length > 0 || r.contentLang !== '' || undefined}
              >
                <summary>{editorT('a11y.catalog.data.more', { n: i + 1 })}</summary>
                <LangPicker
                  controlId="catalog.translate.contentLang"
                  label={editorT('a11y.catalog.translate.contentLang', { n: i + 1 })}
                  value={r.contentLang}
                  allowNone
                  onChange={(code) => {
                    patch(i, { contentLang: code });
                  }}
                />
                <DataList
                  which="data"
                  n={i + 1}
                  pairs={r.data}
                  onChange={(next) => {
                    patch(i, { data: next });
                  }}
                />
                <DataList
                  which="contentData"
                  n={i + 1}
                  pairs={r.contentData}
                  onChange={(next) => {
                    patch(i, { contentData: next });
                  }}
                />
              </details>
            </div>
          ))}
        </fieldset>
        <div>
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              setRows((rs) => [
                ...rs,
                {
                  from: undefined,
                  lang: '',
                  text: '',
                  isDefault: false,
                  data: [],
                  contentData: [],
                  contentLang: '',
                },
              ]);
            }}
          >
            {editorT('a11y.catalog.translate.another')}
          </button>
        </div>
        {error ? (
          <p role="alert" className="qe-error">
            {error}
          </p>
        ) : null}
      </div>
    </ShellDialog>
  );
}
