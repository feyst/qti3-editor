import { cp } from '@qti3-editor/qti-model';
import { useId, useRef, useState } from 'react';
import { useShell } from '../../context';
import type { LabelOwner, PackageEdit } from '../editApi';
import { AutoColumn } from './AutoColumn';
import { addPackageLanguages } from './addPackageLanguages';
import { Goals } from './Goals';
import { ExternalSection, KeptSection } from './KeptSections';
import { MoreLines } from './MoreLines';
import { Row, SelectField, TextField } from './fields';
import { languageName, offerLanguages } from './languages';
import {
  addLabelLanguage,
  contentLanguage,
  identifierProblem,
  isDocument,
  languagesOfRecord,
  manualOf,
  ownerId,
  primaryKey,
  recordOf,
  SCHEMAS,
  schemaOf,
  setLanguage,
  setManual,
  setSchema,
  setTitle,
  subjectOf,
  titleOf,
  withText,
  writeLom,
  type Subject,
} from './model';
import { lt, valueWord, type LabelTextKey } from './texts';
import { kindWord } from './words';
import './label.css';

/**
 * One label: *You fill in* | *Filled in automatically*, *Learning goals*, *More lines*, *In a file
 * of its own*, *Kept as it arrived* (ADR 0051, variant C "Etiket"). The label reads `pkg` on every
 * render and changes the package only through `edit` (one undo step per change); it keeps no copy.
 */
export interface LabelProps {
  /** The open package as it is now. */
  pkg: cp.QtiPackage;
  owner: LabelOwner;
  edit: PackageEdit;
  /** Language of the texts shown (the "Texts of this label in" choice); `null` = the content language. */
  language?: string | null;
  onLanguage?: (language: string | null) => void;
}

export function Label(props: LabelProps) {
  const subject = subjectOf(props.pkg, props.owner);
  if (!subject) return null;
  return <LabelBody {...props} subject={subject} />;
}

const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

const withCurrent = (
  options: ReadonlyArray<readonly [string, string]>,
  value: string | undefined,
): ReadonlyArray<readonly [string, string]> =>
  value === undefined || value === '' || options.some(([v]) => v === value)
    ? options
    : [...options, [value, value]];

function LabelBody({
  pkg,
  owner,
  edit,
  language,
  onLanguage,
  subject,
}: LabelProps & { subject: Subject }) {
  const uid = useId();
  const { controller } = useShell();
  const announce = (text: string) => {
    controller.announce(text);
  };
  const id = ownerId(owner);
  const base = recordOf(pkg, owner);
  const content = contentLanguage(subject, base.fields);
  const [inner, setInner] = useState<string | null>(language ?? null);
  const chosen = language === undefined ? inner : language;
  const langs = languagesOfRecord(base.fields, content, base.external);
  const view = chosen === null ? content : (langs.find((l) => same(l, chosen)) ?? chosen);
  const info = recordOf(pkg, owner, view);
  const fields = info.fields;
  const other = !same(view, content);
  const isPkg = subject.kind === 'package';
  const isDoc = isDocument(subject);
  const kind = kindWord(subject.kind);
  const headingLevel = isPkg ? 4 : 5;
  const H = `h${String(headingLevel)}` as 'h4' | 'h5';
  const [refusal, setRefusal] = useState<string | null>(null);
  const root = useRef<HTMLElement | null>(null);

  const run = (key: string, fn: (p: cp.QtiPackage) => unknown) => {
    let messages: cp.PackageMessage[] = [];
    edit((p) => {
      const out = fn(p);
      messages = Array.isArray(out) ? (out as cp.PackageMessage[]) : [];
    }, `label.${key}:${id}`);
    const err = messages.find((m) => m.severity === 'error');
    if (err) {
      const template = cp.packageMessagesEn[err.code] ?? err.code;
      const reason = template.replaceAll(/\{(\w+)\}/g, (_m, k: string) =>
        String(err.params?.[k] ?? ''),
      );
      setRefusal(lt('refused', { reason }));
    } else setRefusal(null);
  };
  const patch = (key: string, p: cp.LomPatch) => {
    run(key, (pk) => writeLom(pk, owner, p, view));
  };

  const select = (lang: string) => {
    if (lang.startsWith('+')) {
      const added = lang.slice(1);
      run('lang', (p) => addLabelLanguage(p, owner, added));
      setInner(added);
      onLanguage?.(added);
      announce(lt('lang.added', { language: languageName(added), primary: languageName(content) }));
    } else {
      const next = same(lang, content) ? null : lang;
      setInner(next);
      onLanguage?.(next);
      announce(lt('lang.shown', { language: languageName(lang) }));
    }
  };

  const viewOptions: Array<readonly [string, string]> = [
    ...langs.map((l): readonly [string, string] => [l, languageName(l)]),
    ...offerLanguages(pkg, langs).map((l): readonly [string, string] => [
      `+${l}`,
      lt('lang.add', { language: languageName(l) }),
    ]),
  ];

  const loc = (value: cp.Localised): { key: string; text: string } => {
    const key = other ? view : primaryKey(value, content);
    return { key, text: value[key] ?? '' };
  };
  const primaryTitle = titleOf(subject, fields, content);

  // the language gap (md§2.7.1.3, PKG-06): shown for a label that is written
  const used = isPkg
    ? cp.packageLanguagesUsed(pkg)
    : subject.resource
      ? cp.resourceLanguagesUsed(pkg, subject.resource.identifier)
      : [];
  const gap = info.source === undefined ? [] : cp.languageGap(fields.languages, used);

  const description = loc(fields.description);
  const rights = loc(fields.rights);
  const keywordKey = other ? view : primaryKey(fields.keywords, content);
  const keywords = fields.keywords[keywordKey] ?? [];
  const manual = manualOf(subject);
  const languageChoices: Array<readonly [string, string]> = [
    ...(content === '' ? ([['', languageName('')]] as const) : []),
    ...(content === '' ? [] : ([[content, languageName(content)]] as const)),
    ...offerLanguages(pkg, content === '' ? [] : [content]).map((l): readonly [string, string] => [
      l,
      languageName(l),
    ]),
  ];

  return (
    <section
      className="qe-label"
      ref={root}
      tabIndex={-1}
      data-label-owner={id}
      aria-label={isPkg ? lt('regionPackage') : lt('region', { name: primaryTitle || id })}
    >
      <div className="qe-label-two">
        <div className="qe-label-fill">
          <H>{lt('youFill')}</H>
          <div className="qe-label-langbar">
            <Row id="label.view" label={lt('lang.view')}>
              {(f) => (
                <select
                  {...f}
                  className="qe-input"
                  value={view}
                  onChange={(e) => {
                    select(e.target.value);
                  }}
                >
                  {viewOptions.map(([v, text]) => (
                    <option key={v} value={v}>
                      {text}
                    </option>
                  ))}
                </select>
              )}
            </Row>
            {other ? (
              <p className="qe-label-muted">
                {lt('lang.fallback', { language: languageName(content) })}
              </p>
            ) : null}
          </div>
          {gap.length > 0 && !other ? (
            <p className="qe-label-warn" role="status">
              {lt('lang.gap', { languages: gap.join(', ') })}{' '}
              <button
                type="button"
                className="qe-btn qe-label-quiet"
                data-control-id={isPkg ? 'label.addPackageLanguages' : 'label.nameLanguages'}
                onClick={() => {
                  if (isPkg) {
                    let n = 0;
                    edit((p) => {
                      n = addPackageLanguages(p).length;
                    }, 'label.languages');
                    announce(lt(n > 0 ? 'lang.addedAll' : 'lang.addedNone'));
                  } else
                    patch('languages', {
                      languages: cp.languageList({ declared: fields.languages, used }),
                    });
                }}
              >
                {isPkg ? lt('lang.addAll') : lt('lang.gapAction')}
              </button>
            </p>
          ) : null}

          {isDoc || isPkg ? (
            other ? (
              <TextField
                id="label.title"
                label={lt('title')}
                value={fields.title[view] ?? ''}
                placeholder={primaryTitle}
                hint={lt('title.hintOther')}
                commit={(v) => {
                  patch('title', { title: withText(fields.title, view, v) });
                  return undefined;
                }}
              />
            ) : (
              <TextField
                id="label.title"
                label={lt('title')}
                value={primaryTitle}
                {...(isDoc ? { hint: lt('title.hintDocument', { kind }) } : {})}
                commit={(v) => {
                  if (isDoc && v.trim() === '') return lt('title.empty');
                  run('title', (p) => setTitle(p, owner, v.trim()));
                  return undefined;
                }}
              />
            )
          ) : null}
          {(isDoc || isPkg) && !other ? (
            <SelectField
              id="label.language"
              label={lt('language')}
              value={content}
              options={withCurrent(languageChoices, content)}
              hint={lt('language.hint', { kind })}
              commit={(v) => {
                run('language', (p) => setLanguage(p, owner, v));
                announce(
                  lt('lang.set', {
                    kind: isPkg ? kindWord('package') : kind,
                    language: languageName(v),
                  }),
                );
              }}
            />
          ) : null}

          <TextField
            id="label.description"
            label={lt('description')}
            value={description.text}
            multiline
            commit={(v) => {
              patch('description', {
                description: withText(fields.description, description.key, v),
              });
              return undefined;
            }}
          />
          <TextField
            id="label.keywords"
            label={lt('keywords')}
            value={keywords.join(', ')}
            hint={lt('keywords.hint')}
            commit={(v) => {
              patch('keywords', {
                keywords: {
                  ...fields.keywords,
                  [keywordKey]: v
                    .split(',')
                    .map((k) => k.trim())
                    .filter((k) => k !== ''),
                },
              });
              return undefined;
            }}
          />
          {!other ? (
            <>
              <TextField
                id="label.author"
                label={lt('author')}
                value={fields.authors.join('; ')}
                hint={lt('author.hint')}
                commit={(v) => {
                  patch('author', {
                    authors: v
                      .split(';')
                      .map((a) => a.trim())
                      .filter((a) => a !== ''),
                  });
                  return undefined;
                }}
              />
              <SelectField
                id="label.status"
                label={lt('status')}
                value={fields.status ?? ''}
                options={withCurrent(
                  [
                    ['', lt('notStated')],
                    ...(['draft', 'final', 'revised', 'unavailable'] as const).map(
                      (v): readonly [string, string] => [v, valueWord(v)],
                    ),
                  ],
                  fields.status,
                )}
                hint={lt('status.hint')}
                commit={(v) => {
                  patch('status', { status: v === '' ? undefined : v });
                }}
              />
              {subject.kind !== 'stimulus' && subject.kind !== 'file' ? (
                <SelectField
                  id="label.kind"
                  label={lt('kind')}
                  value={fields.learningResourceType ?? ''}
                  options={withCurrent(
                    [
                      ['', lt('notStated')],
                      ['exercise', valueWord('exercise')],
                      ['questionnaire', valueWord('questionnaire')],
                    ],
                    fields.learningResourceType,
                  )}
                  hint={lt('kind.hint')}
                  commit={(v) => {
                    patch('kind', { learningResourceType: v === '' ? undefined : v });
                  }}
                />
              ) : null}
              <SelectField
                id="label.copyright"
                label={lt('copyright')}
                value={fields.copyright === undefined ? '' : fields.copyright ? 'yes' : 'no'}
                options={[
                  ['', lt('notStated')],
                  ['yes', valueWord('yes')],
                  ['no', valueWord('no')],
                ]}
                commit={(v) => {
                  patch('copyright', { copyright: v === '' ? undefined : v === 'yes' });
                }}
              />
            </>
          ) : null}
          <TextField
            id="label.rights"
            label={lt('rights')}
            value={rights.text}
            multiline
            commit={(v) => {
              patch('rights', { rights: withText(fields.rights, rights.key, v) });
              return undefined;
            }}
          />

          {subject.kind === 'item' && !other ? (
            <>
              <div className="qe-prop">
                <div className="qe-prop-label">
                  <span id={`${uid}-sc`}>{lt('scoredBy')}</span>
                </div>
                <div className="qe-prop-control">
                  <span
                    role="group"
                    aria-labelledby={`${uid}-sc`}
                    className="qe-label-checks"
                    aria-describedby={`${uid}-sc-h`}
                  >
                    <label>
                      <input
                        type="checkbox"
                        data-control-id="label.scoredByPerson"
                        checked={manual.human}
                        onChange={(e) => {
                          const v = e.target.checked;
                          run('scored', (p) => {
                            if (subject.resource)
                              setManual(p, subject.resource.identifier, { human: v });
                          });
                          if (v) announce(lt('scoredBy.announced'));
                        }}
                      />{' '}
                      {lt('scoredBy.person')}
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        data-control-id="label.scoredByMachine"
                        checked={manual.machine}
                        onChange={(e) => {
                          const v = e.target.checked;
                          run('scored', (p) => {
                            if (subject.resource)
                              setManual(p, subject.resource.identifier, { machine: v });
                          });
                        }}
                      />{' '}
                      {lt('scoredBy.machine')}
                    </label>
                  </span>
                  <p className="qe-prop-hint" id={`${uid}-sc-h`}>
                    {lt('scoredBy.hint')}
                  </p>
                </div>
              </div>
              <TextField
                id="label.vendor"
                label={lt('vendor')}
                value={manual.vendor}
                commit={(v) => {
                  if (v.length > 256) return lt('vendor.tooLong');
                  run('vendor', (p) => {
                    if (subject.resource) setManual(p, subject.resource.identifier, { vendor: v });
                  });
                  return undefined;
                }}
              />
              <TextField
                id="label.interactionKind"
                label={lt('interactionKind')}
                hint={lt('interactionKind.hint')}
                value={manual.interactionKind}
                commit={(v) => {
                  if (v.length > 256) return lt('interactionKind.tooLong');
                  run('interactionKind', (p) => {
                    if (subject.resource)
                      setManual(p, subject.resource.identifier, { interactionKind: v });
                  });
                  return undefined;
                }}
              />
            </>
          ) : null}

          {isPkg && !other ? (
            <>
              <SelectField
                id="label.schema"
                label={lt('schema')}
                value={schemaOf(pkg)}
                options={withCurrent(
                  SCHEMAS.map(([v, k]): readonly [string, string] => [
                    v,
                    lt(`schema.${k}` as LabelTextKey),
                  ]),
                  schemaOf(pkg),
                )}
                commit={(v) => {
                  run('schema', (p) => {
                    setSchema(p, v);
                  });
                }}
              />
              <TextField
                id="label.identifier"
                label={lt('identifier')}
                value={pkg.manifest.root.attributes['identifier'] ?? ''}
                hint={lt('identifier.hint')}
                commit={(v) => {
                  const t = v.trim();
                  const problem = identifierProblem(pkg, t);
                  if (problem === 'bad') return lt('identifier.bad');
                  if (problem === 'taken' && t !== pkg.manifest.root.attributes['identifier'])
                    return lt('identifier.taken');
                  run('identifier', (p) => {
                    p.manifest.root.attributes['identifier'] = t;
                  });
                  return undefined;
                }}
              />
            </>
          ) : null}
          {info.source === undefined && (isDoc || isPkg) ? (
            <p className="qe-label-muted">{lt('noRecord', { kind })}</p>
          ) : null}
          {refusal ? (
            <p className="qe-label-warn" role="alert">
              {refusal}
            </p>
          ) : null}
        </div>
        <AutoColumn pkg={pkg} subject={subject} headingLevel={headingLevel} />
      </div>
      <Goals
        pkg={pkg}
        owner={owner}
        subject={subject}
        edit={edit}
        announce={announce}
        headingLevel={headingLevel}
      />
      <MoreLines
        owner={owner}
        subject={subject}
        info={info}
        content={content}
        view={view}
        edit={edit}
        announce={announce}
        headingLevel={headingLevel}
      />
      <ExternalSection
        pkg={pkg}
        owner={owner}
        info={info}
        edit={edit}
        announce={announce}
        headingLevel={headingLevel}
      />
      <KeptSection
        pkg={pkg}
        owner={owner}
        edit={edit}
        announce={announce}
        headingLevel={headingLevel}
        returnFocus={() => root.current}
      />
    </section>
  );
}
