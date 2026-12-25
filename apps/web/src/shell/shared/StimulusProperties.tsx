import { sharedText } from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { PropertyRow, PropertySection } from '@qti3-editor/ui';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { XmlAttributes } from '../attributes/SharedAttributes';
import { languageTagName } from '../contentLanguage';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import { StylesheetsSection } from '../stylesheets/StylesheetsSection';
import { LANGUAGE_KEY, LANGUAGES } from '../PropertiesPanel';
import { usePackage, useSheetEdit } from './SharedSheet';
import { sheetChangeKey } from './state';
import { st } from './texts';
import { KindHeader } from '../panel/PanelSections';
import { createSlots, NamedSectionSet, type NamedSections } from '../panel/NamedSections';

type SharedSectionId = 'general' | 'look' | 'more';
const SECTIONS: NamedSections<SharedSectionId> = {
  prefix: 'shared',
  order: ['general', 'look', 'more'],
  title: (id) =>
    id === 'general'
      ? st('props.general')
      : id === 'look'
        ? editorT('props.sec.look')
        : st('props.more'),
  closed: ['more'],
};

const IDENTIFIER = /^[\p{L}_][\p{L}\p{N}_.-]*$/u;

/** What General sets on `qti-assessment-stimulus`; its Attributes section shows the rest (data-*). */
const GENERAL: ReadonlySet<string> = new Set([
  'identifier',
  'title',
  'label',
  'xml:lang',
  'tool-name',
  'tool-version',
]);
/** What a reference has of its own; its Attributes section shows the rest (data-*). */
const REF_OWN: ReadonlySet<string> = new Set(['identifier', 'href', 'title']);

const PLACES = ['player', 'above', 'left', 'right'] as const;

/**
 * A text field that writes on Enter or when it is left (one undo step), and goes back on Esc. An
 * invalid value stays with its reason and writes nothing.
 */
function CommitText({
  controlId,
  label,
  qtiName,
  hint,
  value,
  validate,
  onCommit,
}: {
  controlId: string;
  label: string;
  qtiName: string;
  hint?: string;
  value: string;
  validate?: (v: string) => string | null;
  onCommit: (v: string) => void;
}) {
  const showQti = useShellState((s) => s.showQtiNames);
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? value;
  const error = draft === null ? null : (validate?.(draft) ?? null);
  const commit = () => {
    if (draft === null) return;
    if (validate?.(draft)) return;
    setDraft(null);
    if (draft !== value) onCommit(draft);
  };
  return (
    <PropertyRow
      controlId={controlId}
      label={label}
      qtiName={qtiName}
      showQtiName={showQti}
      {...(error ? { error } : hint ? { hint } : {})}
    >
      {(f) => (
        <input
          {...f}
          type="text"
          className="qe-input"
          value={shown}
          onChange={(e) => {
            setDraft(e.target.value);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
            } else if (e.key === 'Escape' && draft !== null) {
              e.preventDefault();
              e.stopPropagation();
              setDraft(null);
            }
          }}
        />
      )}
    </PropertyRow>
  );
}

/**
 * Properties of a shared text in the package sheet (ADR 0057): its title, identifier, label,
 * language and tool (`qti-assessment-stimulus`, info§4.3), the attributes of the stimulus and of
 * its text (`qti-stimulus-body`, info§5.137). Every change is one undo step of the sheet.
 */
export function StimulusProperties({ path }: { path: string }) {
  const { t } = useTranslation();
  const { controller } = useShell();
  const showQti = useShellState((s) => s.showQtiNames);
  const edit = useSheetEdit();
  const pkg = usePackage();
  if (!pkg) return null;
  const root = sharedText.stimulusElement(pkg, path);
  const body = sharedText.stimulusBodyElement(pkg, path);
  if (!root) return null;
  const attrs = root.attributes;
  const set = (name: string, value: string, label: string) => {
    const next: Record<string, string | undefined> = { ...attrs, [name]: value || undefined };
    // identifier and title are required (info§4.3): empty keeps the old value.
    if ((name === 'identifier' || name === 'title') && value === '') return;
    // Until it is saved, a shared text takes its identifier from its title, as long as nobody
    // gave it one of their own (walkthrough H6).
    if (
      name === 'title' &&
      !controller.isSavedFile(path) &&
      attrs['identifier'] === sharedText.identifierForTitle(pkg, attrs['title'] ?? '', path)
    )
      next['identifier'] = sharedText.identifierForTitle(pkg, value, path);
    const done = edit(
      [],
      (p) => sharedText.setStimulusAttributes(p, path, next),
      sheetChangeKey(name),
    );
    if (done?.length) controller.announce(st('props.changed', { what: label }));
  };
  const text = (
    id: string,
    name: string,
    label: string,
    extra: { hint?: string; validate?: (v: string) => string | null } = {},
  ): ReactNode => (
    <CommitText
      key={`${id}-${path}`}
      controlId={id}
      label={label}
      qtiName={name}
      value={attrs[name] ?? ''}
      onCommit={(v) => {
        set(name, v, label);
      }}
      {...extra}
    />
  );
  const lang = attrs['xml:lang'] ?? '';
  const { put, slots } = createSlots<SharedSectionId>();
  put('general', text('shared.title', 'title', st('props.title'), { hint: st('props.titleHint') }));
  put(
    'general',
    <PropertyRow
      key={`lang-${path}`}
      controlId="shared.language"
      label={st('props.language')}
      qtiName="xml:lang"
      showQtiName={showQti}
    >
      {(f) => (
        <select
          {...f}
          className="qe-input"
          value={lang}
          onChange={(e) => {
            set('xml:lang', e.target.value, st('props.language'));
          }}
        >
          <option value="">{st('props.languageNone')}</option>
          {lang !== '' && !(LANGUAGES as readonly string[]).includes(lang) ? (
            <option value={lang}>{languageTagName(lang)}</option>
          ) : null}
          {LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {t(LANGUAGE_KEY[l])}
            </option>
          ))}
        </select>
      )}
    </PropertyRow>,
  );
  // Names for the XML, the tool and the other attributes: More, Attributes last.
  put(
    'more',
    text('shared.identifier', 'identifier', st('props.identifier'), {
      hint: st('props.identifierHint'),
      validate: (v) => (IDENTIFIER.test(v) ? null : st('props.identifierBad')),
    }),
  );
  const sheets = sharedText.stimulusStylesheets(pkg, path);
  // Style sheets of a shared text: their own section once there are some, else a button in More.
  put(
    sheets.length > 0 ? 'look' : 'more',
    <StylesheetsSection
      key={`css-${path}`}
      owner="stimulus"
      sheets={sheets}
      onSave={(rows) => {
        const done = edit(
          [],
          (p) => sharedText.setStimulusStylesheets(p, path, rows),
          sheetChangeKey('stylesheets'),
        );
        if (done?.length)
          controller.announce(st('props.changed', { what: editorT('props.styles.title') }));
      }}
    />,
  );
  put('more', text('shared.label', 'label', st('props.label')));
  put('more', text('shared.toolName', 'tool-name', st('props.toolName')));
  put('more', text('shared.toolVersion', 'tool-version', st('props.toolVersion')));
  put(
    'more',
    <XmlAttributes
      key={`stimulus-${path}`}
      element={root}
      title={st('props.attributes')}
      covered={(name) => GENERAL.has(name)}
      apply={(next: XmlElement) => {
        edit(
          [],
          (p) => sharedText.setStimulusAttributes(p, path, next.attributes),
          sheetChangeKey('stimulus-attributes'),
        );
      }}
    />,
  );
  if (body)
    put(
      'more',
      <XmlAttributes
        key={`body-${path}`}
        element={body}
        title={st('props.bodyAttributes')}
        apply={(next: XmlElement) => {
          edit(
            [],
            (p) => sharedText.setStimulusBodyAttributes(p, path, next.attributes),
            sheetChangeKey('body-attributes'),
          );
        }}
      />,
    );
  // What the author set; a shared text starts without a label or a tool.
  const changed: Partial<Record<SharedSectionId, boolean>> = {
    more: ['label', 'tool-name', 'tool-version'].some((n) => (attrs[n] ?? '') !== ''),
  };
  return (
    <>
      <KindHeader name={st('props.kind')} path={[]} />
      <NamedSectionSet spec={SECTIONS} slots={slots} changed={changed} />
    </>
  );
}

/**
 * The link of one question to a shared text (ADR 0057): where the question shows it (impl§3.7.7,
 * ADR 0040) and the attributes of its `qti-assessment-stimulus-ref` (info§7.6, data-*).
 */
export function StimulusLinkProperties({
  itemPath,
  question,
  stimulusPath,
  title,
}: {
  itemPath: string;
  question: string;
  stimulusPath: string;
  title: string;
}) {
  const { controller } = useShell();
  const showQti = useShellState((s) => s.showQtiNames);
  const edit = useSheetEdit();
  const pkg = usePackage();
  if (!pkg) return null;
  const ref = sharedText.stimulusRefElement(pkg, itemPath, stimulusPath);
  const item = sharedText.itemAt(pkg, itemPath);
  const refId = ref?.attributes['identifier'];
  if (!ref || !item || refId === undefined) return null;
  const place = sharedText.placeOf(item, refId);
  return (
    <>
      <PropertySection title={st('props.inQuestion', { question })}>
        <PropertyRow
          controlId="shared.place"
          label={st('props.place')}
          qtiName="data-stimulus-idref"
          showQtiName={showQti}
          hint={st('props.placeHint')}
        >
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={place}
              onChange={(e) => {
                const next = e.target.value as (typeof PLACES)[number];
                const done = edit(
                  [itemPath],
                  (p) => sharedText.placeSharedText(p, itemPath, refId, next),
                  sheetChangeKey('place'),
                );
                if (done?.length)
                  controller.announce(
                    st('props.placed', { title, place: st(`props.place.${next}`) }),
                  );
              }}
            >
              {place === 'other' ? <option value="other">{st('props.place.other')}</option> : null}
              {PLACES.map((p) => (
                <option key={p} value={p}>
                  {st(`props.place.${p}`)}
                </option>
              ))}
            </select>
          )}
        </PropertyRow>
      </PropertySection>
      <XmlAttributes
        key={`ref-${itemPath}-${refId}`}
        element={ref}
        title={st('props.linkAttributes')}
        covered={(name) => REF_OWN.has(name)}
        apply={(next: XmlElement) => {
          edit(
            [itemPath],
            (p) => sharedText.setStimulusRefAttributes(p, itemPath, refId, next.attributes),
            sheetChangeKey('ref-attributes'),
          );
        }}
      />
    </>
  );
}
