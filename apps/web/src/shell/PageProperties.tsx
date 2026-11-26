import {
  ALL_CLASSES,
  blockLabel,
  classesFor,
  hasClass,
  headingShift,
  LIST_NUMBERING_CLASSES,
  searchClasses,
  toggleClass,
  type CuratedClass,
  type PageEditor,
} from '@qti3-editor/editor';
import { PropertyRow, PropertySection, type FieldA11y } from '@qti3-editor/ui';
import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection } from '@tiptap/pm/state';
import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { qtiName, type ControlId } from './controls';
import { useShell, useShellState } from './context';
import { editorT, type AppTextKey } from './editorTexts';
import type { Doc } from './store';

/** Page controls of vlak.md sections 9, 11, 12 and 13 (the selected node on the page). */

const LANGS = [
  ['en-GB', 'props.languageOption.enGB'],
  ['en-US', 'props.languageOption.enUS'],
  ['nl', 'props.languageOption.nl'],
  ['de', 'props.languageOption.de'],
  ['fr', 'props.languageOption.fr'],
] as const;

/** The WAI-ARIA 1.2 roles that can be set on content (abstract roles left out). */
export const ARIA_ROLES: readonly string[] = [
  'alert',
  'alertdialog',
  'application',
  'article',
  'banner',
  'blockquote',
  'button',
  'caption',
  'cell',
  'checkbox',
  'code',
  'columnheader',
  'combobox',
  'complementary',
  'contentinfo',
  'definition',
  'deletion',
  'dialog',
  'directory',
  'document',
  'emphasis',
  'feed',
  'figure',
  'form',
  'generic',
  'grid',
  'gridcell',
  'group',
  'heading',
  'img',
  'insertion',
  'link',
  'list',
  'listbox',
  'listitem',
  'log',
  'main',
  'marquee',
  'math',
  'meter',
  'menu',
  'menubar',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'navigation',
  'none',
  'note',
  'option',
  'paragraph',
  'presentation',
  'progressbar',
  'radio',
  'radiogroup',
  'region',
  'row',
  'rowgroup',
  'rowheader',
  'scrollbar',
  'search',
  'searchbox',
  'separator',
  'slider',
  'spinbutton',
  'status',
  'strong',
  'subscript',
  'superscript',
  'switch',
  'tab',
  'table',
  'tablist',
  'tabpanel',
  'term',
  'textbox',
  'time',
  'timer',
  'toolbar',
  'tooltip',
  'tree',
  'treegrid',
  'treeitem',
];
const HEADING_ROLES = ['heading', 'tab', 'presentation'];

const SUPPRESS_TTS = 'data-qti-suppress-tts';

const GROUP_KEY: Record<CuratedClass['group'], AppTextKey> = {
  Look: 'page.props.group.look',
  Alignment: 'page.props.group.alignment',
  Indent: 'page.props.group.indent',
  Reading: 'page.props.group.reading',
};

interface Selected {
  editor: PageEditor;
  node: PMNode;
  pos: number;
}

/** The node the page selection is on: the node at `pos`, read fresh from the editor state. */
function selectedNode(doc: Doc, editor: PageEditor | null): Selected | null {
  const info = doc.page.selection;
  if (!editor || !info) return null;
  const { state } = editor.view;
  if (info.pos > state.doc.content.size) return null;
  const node = state.doc.nodeAt(info.pos);
  if (!node || node.type.name === 'text') return null;
  return { editor, node, pos: info.pos };
}

const attrString = (node: PMNode, name: string): string =>
  (node.attrs[name] as string | null | undefined) ?? '';

const common = (node: PMNode) => ({
  classes: (node.attrs['classes'] as string[] | undefined) ?? [],
  aria: (node.attrs['aria'] as Record<string, string> | undefined) ?? {},
  data: (node.attrs['data'] as Record<string, string> | undefined) ?? {},
});

/** How many accessibility settings are set on the selected node (the tab shows "(n)"). */
export function accessibilityCount(doc: Doc, editor: PageEditor | null): number {
  const sel = selectedNode(doc, editor);
  if (!sel) return 0;
  const { node } = sel;
  const { aria, data } = common(node);
  let n = 0;
  if (attrString(node, 'role') !== '') n += 1;
  if ((aria['aria-label'] ?? '') !== '') n += 1;
  if ((aria['aria-describedby'] ?? '') !== '') n += 1;
  if (data[SUPPRESS_TTS] === 'true') n += 1;
  if (node.type.name === 'image' && attrString(node, 'alt') !== '') n += 1;
  return n;
}

/**
 * Sets attributes in one transaction. `setNodeMarkup` on a selected atom (a picture) turns the
 * selection into a text selection; the panel would then lose the node, so it is selected again.
 */
function setAttrs(editor: PageEditor, pos: number, attrs: Record<string, unknown>): void {
  const before = editor.view.state.selection;
  if (!editor.setNodeAttrs(pos, attrs)) return;
  const { state } = editor.view;
  if (
    before instanceof NodeSelection &&
    before.from === pos &&
    !(state.selection instanceof NodeSelection)
  ) {
    editor.view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)));
  }
}

function useSelected(doc: Doc): Selected | null {
  const { controller } = useShell();
  // Every change of the page goes through the store, so reading here stays current.
  useShellState((s) => s.docs);
  return selectedNode(doc, controller.page.editor(doc.id));
}

function Row({
  id,
  label,
  extra,
  children,
}: {
  id: ControlId;
  label: string;
  extra?: { hint?: string; error?: string };
  children: (f: FieldA11y) => ReactNode;
}) {
  const show = useShellState((s) => s.showQtiNames);
  return (
    <PropertyRow
      controlId={id}
      label={label}
      qtiName={qtiName(id)}
      showQtiName={show}
      {...(extra?.hint ? { hint: extra.hint } : {})}
      {...(extra?.error ? { error: extra.error } : {})}
    >
      {children}
    </PropertyRow>
  );
}

function TextRow({
  id,
  label,
  value,
  onChange,
  hint,
}: {
  id: ControlId;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
}) {
  return (
    <Row id={id} label={label} {...(hint ? { extra: { hint } } : {})}>
      {(f) => (
        <input
          {...f}
          type="text"
          className="qe-input"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
          }}
        />
      )}
    </Row>
  );
}

/** Node types that have a language, direction and class of their own. */
const PLAIN_NO_COMMON = new Set(['text', 'hard_break', 'table_row', 'table_col']);

function breadcrumb(sel: Selected): string {
  const $pos = sel.editor.view.state.doc.resolve(sel.pos);
  const names: string[] = [];
  for (let d = 1; d <= $pos.depth; d += 1) names.push(label($pos.node(d)));
  names.push(label(sel.node));
  return names.join(' › ');
}

function label(node: PMNode): string {
  const { key, params } = blockLabel(node);
  return editorT(key, params);
}

function ClassPicker({ sel }: { sel: Selected }) {
  const { node, pos, editor } = sel;
  const classes = common(node).classes;
  const [query, setQuery] = useState('');
  const searchId = useId();
  const set = (next: string[]) => {
    setAttrs(editor, pos, { classes: next });
  };
  const curated = classesFor(node.type.name);
  const groups = ['Look', 'Alignment', 'Indent', 'Reading'] as const;
  const known = new Set(ALL_CLASSES.map((c) => c.token));
  const own = classes.filter((c) => !known.has(c));
  const list = isList(node);
  const results = query.trim() === '' ? [] : searchClasses(query).slice(0, 40);
  return (
    <PropertySection title={editorT('page.props.look')} count={classes.length}>
      <div data-control-id="page.classes" role="group" aria-label={editorT('page.props.look')}>
        {groups.map((group) => {
          const items = curated.filter((c) => c.group === group);
          if (items.length === 0) return null;
          return (
            <fieldset key={group} className="qe-page-classes">
              <legend>{editorT(GROUP_KEY[group])}</legend>
              {items.map((c) => (
                <label key={c.token} className="qe-page-class">
                  <input
                    type="checkbox"
                    className="qe-checkbox"
                    data-class-token={c.token}
                    checked={hasClass(classes, c.token)}
                    onChange={() => {
                      set(toggleClass(classes, c.token));
                    }}
                  />
                  <span>{c.name}</span>
                  {c.hint ? <span className="qe-prop-hint">{c.hint}</span> : null}
                </label>
              ))}
            </fieldset>
          );
        })}
        {own.length > 0 ? (
          <p className="qe-prop-hint">
            {editorT('page.props.classOwn')}: {own.join(', ')}
          </p>
        ) : null}
        <details className="qe-details">
          <summary>{editorT('page.props.classesAll')}</summary>
          <label htmlFor={searchId} className="qe-sr">
            {editorT('page.props.classSearch')}
          </label>
          <input
            id={searchId}
            type="search"
            className="qe-input"
            data-class-search
            placeholder={editorT('page.props.classSearch')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
          />
          <ul className="qe-page-classlist">
            {results.map((c) => (
              <li key={c.token}>
                <label className="qe-page-class">
                  <input
                    type="checkbox"
                    className="qe-checkbox"
                    data-class-token={c.token}
                    disabled={c.pattern}
                    checked={hasClass(classes, c.token)}
                    onChange={() => {
                      set(toggleClass(classes, c.token));
                    }}
                  />
                  <span>{c.name}</span>
                  <code className="qe-qtiname">{c.token}</code>
                </label>
                {c.doubt ? (
                  <p className="qe-prop-hint">{editorT('page.props.classDoubt')}</p>
                ) : null}
                {c.pattern ? (
                  <p className="qe-prop-hint">{editorT('page.props.classPattern')}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      </div>
      {list ? (
        <Row id="page.listNumbering" label={editorT('page.props.listNumbering')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={LIST_NUMBERING_CLASSES.find((c) => classes.includes(c.token))?.token ?? ''}
              onChange={(e) => {
                const rest = classes.filter(
                  (c) => !LIST_NUMBERING_CLASSES.some((l) => l.token === c),
                );
                set(e.target.value === '' ? rest : [...rest, e.target.value]);
              }}
            >
              <option value="">{editorT('page.props.listNumberingDefault')}</option>
              {LIST_NUMBERING_CLASSES.map((c) => (
                <option key={c.token} value={c.token}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Row>
      ) : null}
    </PropertySection>
  );
}

const isList = (node: PMNode) =>
  node.type.name === 'bullet_list' || node.type.name === 'ordered_list';

function LanguageRow({ sel }: { sel: Selected }) {
  const { t } = useTranslation();
  const lang = attrString(sel.node, 'lang');
  const known = LANGS.some(([v]) => v === lang);
  return (
    <Row id="page.lang" label={editorT('page.props.language')}>
      {(f) => (
        <select
          {...f}
          className="qe-input"
          value={lang}
          onChange={(e) => {
            // ADR 0016: only `lang` is written; an old `xml:lang` goes when the author sets one.
            setAttrs(sel.editor, sel.pos, {
              lang: e.target.value === '' ? null : e.target.value,
              xmlLang: null,
            });
          }}
        >
          <option value="">{editorT('page.props.languageInherit')}</option>
          {known || lang === '' ? null : <option value={lang}>{lang}</option>}
          {LANGS.map(([v, key]) => (
            <option key={v} value={v}>
              {t(key)}
            </option>
          ))}
        </select>
      )}
    </Row>
  );
}

function HeadingFields({ sel }: { sel: Selected }) {
  const level = Number(sel.node.attrs['level']);
  const shift = headingShift.value;
  const options = [2, 3, 4];
  if (!options.includes(level)) options.push(level);
  options.sort((a, b) => a - b);
  return (
    <Row id="page.heading.level" label={editorT('page.props.headingLevel')}>
      {(f) => (
        <select
          {...f}
          className="qe-input"
          value={String(level)}
          onChange={(e) => {
            setAttrs(sel.editor, sel.pos, { level: Number(e.target.value) });
          }}
        >
          {options.map((l) => (
            <option key={l} value={String(l)}>
              {editorT('page.props.headingWritten', { n: Math.max(1, l - shift), level: l })}
            </option>
          ))}
        </select>
      )}
    </Row>
  );
}

function ImageFields({ sel }: { sel: Selected }) {
  const alt = attrString(sel.node, 'alt');
  const needs = sel.node.attrs['needsDescription'] === true;
  const decorative = alt === '' && !needs;
  return (
    <>
      <Row
        id="page.image.description"
        label={editorT('page.props.description')}
        {...(needs ? { extra: { error: editorT('page.props.altRequired') } } : {})}
      >
        {(f) => (
          <textarea
            {...f}
            className="qe-input"
            rows={3}
            disabled={decorative}
            value={alt}
            onChange={(e) => {
              setAttrs(sel.editor, sel.pos, {
                alt: e.target.value,
                needsDescription: e.target.value.trim() === '',
              });
            }}
          />
        )}
      </Row>
      <Row id="page.image.decorative" label={editorT('page.props.decorative')}>
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={decorative}
            onChange={(e) => {
              setAttrs(
                sel.editor,
                sel.pos,
                e.target.checked
                  ? { alt: '', needsDescription: false }
                  : { alt: '', needsDescription: true },
              );
            }}
          />
        )}
      </Row>
    </>
  );
}

function OwnFields({ sel }: { sel: Selected }) {
  const { node, pos, editor } = sel;
  const set = (attrs: Record<string, unknown>) => {
    setAttrs(editor, pos, attrs);
  };
  switch (node.type.name) {
    case 'heading':
      return <HeadingFields sel={sel} />;
    case 'interaction':
    case 'interaction_inline':
      return <p className="qe-empty">{editorT('page.props.interactionLater')}</p>;
    case 'feedback_block':
    case 'feedback_inline':
      return (
        <>
          <Row id="page.feedback.showHide" label={editorT('page.props.showHide')}>
            {(f) => (
              <select
                {...f}
                className="qe-input"
                value={attrString(node, 'show-hide') || 'show'}
                onChange={(e) => {
                  set({ 'show-hide': e.target.value });
                }}
              >
                <option value="show">{editorT('page.props.showHideShow')}</option>
                <option value="hide">{editorT('page.props.showHideHide')}</option>
              </select>
            )}
          </Row>
          <TextRow
            id="page.feedback.outcome"
            label={editorT('page.props.outcome')}
            value={attrString(node, 'outcome-identifier')}
            onChange={(v) => {
              set({ 'outcome-identifier': v });
            }}
          />
          <TextRow
            id="page.feedback.identifier"
            label={editorT('page.props.condition')}
            value={attrString(node, 'identifier')}
            onChange={(v) => {
              set({ identifier: v });
            }}
          />
        </>
      );
    case 'rubric_block':
      return (
        <>
          <TextRow
            id="page.rubric.view"
            label={editorT('page.props.view')}
            value={attrString(node, 'view')}
            onChange={(v) => {
              set({ view: v });
            }}
          />
          <TextRow
            id="page.rubric.use"
            label={editorT('page.props.use')}
            value={attrString(node, 'use')}
            onChange={(v) => {
              set({ use: v === '' ? null : v });
            }}
          />
        </>
      );
    default:
      return null;
  }
}

const HAS_LANGUAGE = new Set([
  'paragraph',
  'heading',
  'blockquote',
  'bullet_list',
  'ordered_list',
  'table',
  'address',
  'section_block',
  'list_item',
  'table_cell',
  'table_header',
]);

/** Properties of what is selected on the page, in the fixed order of vlak.md section 13. */
export function PageProperties({ doc }: { doc: Doc }) {
  const sel = useSelected(doc);
  if (!sel || PLAIN_NO_COMMON.has(sel.node.type.name)) {
    return <p className="qe-empty">{editorT('page.props.nothing')}</p>;
  }
  const { node, pos, editor } = sel;
  const type = node.type.name;
  const note = attrString(node, 'pasteNote');
  const isHeading = type === 'heading';
  const level = Number(node.attrs['level']);
  return (
    <>
      <p className="qe-breadcrumb" aria-label={editorT('page.props.breadcrumbLabel')}>
        {breadcrumb(sel)}
      </p>
      {isHeading ? (
        <p className="qe-page-title">
          {editorT('page.props.headingWritten', {
            n: Math.max(1, level - headingShift.value),
            level,
          })}
        </p>
      ) : null}
      {note !== '' ? (
        <div className="qe-page-note">
          <p>{editorT('page.props.pasteNote', { note })}</p>
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              setAttrs(editor, pos, { pasteNote: null });
            }}
          >
            {editorT('page.props.looksRight')}
          </button>
        </div>
      ) : null}
      <OwnFields sel={sel} />
      {HAS_LANGUAGE.has(type) ? <LanguageRow sel={sel} /> : null}
      {type !== 'image' && type !== 'interaction' && type !== 'interaction_inline' ? (
        <ClassPicker key={`${String(pos)}-${type}`} sel={sel} />
      ) : null}
      <PropertySection title={editorT('page.props.advanced')} count={3} defaultOpen={false}>
        <TextRow
          id="page.id"
          label={editorT('page.props.id')}
          value={attrString(node, 'id')}
          onChange={(v) => {
            setAttrs(editor, pos, { id: v === '' ? null : v });
          }}
        />
        <TextRow
          id="page.label"
          label={editorT('page.props.label')}
          value={attrString(node, 'label')}
          onChange={(v) => {
            setAttrs(editor, pos, { label: v === '' ? null : v });
          }}
        />
        <Row id="page.dir" label={editorT('page.props.dir')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={attrString(node, 'dir')}
              onChange={(e) => {
                setAttrs(editor, pos, { dir: e.target.value === '' ? null : e.target.value });
              }}
            >
              <option value="">{editorT('page.props.dirNone')}</option>
              <option value="ltr">{editorT('page.props.dirLtr')}</option>
              <option value="rtl">{editorT('page.props.dirRtl')}</option>
              <option value="auto">{editorT('page.props.dirAuto')}</option>
            </select>
          )}
        </Row>
      </PropertySection>
    </>
  );
}

function idsOf(editor: PageEditor, except: number): string[] {
  const ids: string[] = [];
  editor.view.state.doc.descendants((n, p) => {
    const id = n.attrs['id'] as string | null | undefined;
    if (id && p !== except) ids.push(id);
    return true;
  });
  return ids;
}

/** The Accessibility tab for the selected node (vlak.md section 13). */
export function PageAccessibility({ doc }: { doc: Doc }) {
  const sel = useSelected(doc);
  if (!sel || PLAIN_NO_COMMON.has(sel.node.type.name)) {
    return <p className="qe-empty">{editorT('page.props.accessibilityNone')}</p>;
  }
  const { node, pos, editor } = sel;
  const { aria, data } = common(node);
  const role = attrString(node, 'role');
  const heading = node.type.name === 'heading';
  const roles = heading ? HEADING_ROLES : ARIA_ROLES;
  const describedBy = aria['aria-describedby'] ?? '';
  const ids = idsOf(editor, pos);
  const setAria = (name: string, value: string) => {
    const next = Object.fromEntries(Object.entries(aria).filter(([k]) => k !== name));
    if (value !== '') next[name] = value;
    setAttrs(editor, pos, { aria: next });
  };
  return (
    <PropertySection
      title={editorT('page.props.accessibility')}
      count={accessibilityCount(doc, editor)}
    >
      <TextRow
        id="page.ariaLabel"
        label={editorT('page.props.screenReaderLabel')}
        value={aria['aria-label'] ?? ''}
        onChange={(v) => {
          setAria('aria-label', v);
        }}
      />
      <Row
        id="page.role"
        label={editorT('page.props.role')}
        {...(heading ? { extra: { hint: editorT('page.props.noRoleHere') } } : {})}
      >
        {(f) => (
          <select
            {...f}
            className="qe-input"
            value={role}
            onChange={(e) => {
              setAttrs(editor, pos, { role: e.target.value === '' ? null : e.target.value });
            }}
          >
            <option value="">{editorT('page.props.noRole')}</option>
            {role !== '' && !roles.includes(role) ? <option value={role}>{role}</option> : null}
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        )}
      </Row>
      <Row id="page.describedBy" label={editorT('page.props.describedBy')}>
        {(f) => (
          <select
            {...f}
            className="qe-input"
            value={describedBy}
            onChange={(e) => {
              setAria('aria-describedby', e.target.value);
            }}
          >
            <option value="">{editorT('page.props.noRole')}</option>
            {describedBy !== '' && !ids.includes(describedBy) ? (
              <option value={describedBy}>{describedBy}</option>
            ) : null}
            {ids.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        )}
      </Row>
      <Row id="page.suppressTts" label={editorT('page.props.doNotRead')}>
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={data[SUPPRESS_TTS] === 'true'}
            onChange={(e) => {
              const next = Object.fromEntries(
                Object.entries(data).filter(([k]) => k !== SUPPRESS_TTS),
              );
              if (e.target.checked) next[SUPPRESS_TTS] = 'true';
              setAttrs(editor, pos, { data: next });
            }}
          />
        )}
      </Row>
      {node.type.name === 'image' ? <ImageFields sel={sel} /> : null}
    </PropertySection>
  );
}
