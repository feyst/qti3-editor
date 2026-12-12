import { FieldProperties } from './template/FieldProperties';
import { TemplateTextProperties } from './template/TemplateTextProperties';
import {
  allowedRoles,
  ALL_CLASSES,
  CONTENT_ROLE_ATTRIBUTE,
  blockLabel,
  classesFor,
  hasClass,
  headingShift,
  isObjectElement,
  LIST_NUMBERING_CLASSES,
  searchClasses,
  toggleClass,
  type CuratedClass,
  type PageEditor,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { PropertySection } from '@qti3-editor/ui';
import type { Node as PMNode } from '@tiptap/pm/model';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from './context';
import { editorT, type AppTextKey } from './editorTexts';
import { Row, setAttrs, TextRow, type Selected } from './propsParts';
import { AltTextPanel } from './a11y/AltTextPanel';
import { AllAriaAttributes, AriaStateRows } from './a11y/AriaRows';
import { CatalogSection } from './a11y/CatalogSection';
import { BlockSuppressRow, SpeechSection, suppressCount } from './a11y/SpeechSection';
import {
  hasOwnAccessibility,
  InteractionAccessibility,
  InteractionProperties,
} from './interactionProps';
import { coveredByHost, keepsXml } from './attributes/covered';
import { MarkAttributes, SharedAttributes } from './attributes/SharedAttributes';
import { ObjectProperties } from './interactionProps/ObjectProperties';
import { IncludeProperties } from './include/IncludeProperties'; // ---- 5 include (ADR 0019) ----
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

const GROUP_KEY: Record<CuratedClass['group'], AppTextKey> = {
  Look: 'page.props.group.look',
  Alignment: 'page.props.group.alignment',
  Indent: 'page.props.group.indent',
  Reading: 'page.props.group.reading',
};

/** The node the page selection is on: the node at `pos`, read fresh from the editor state. */
const TEXT_KIND = new Set(['gap_match_interaction', 'hottext_interaction']);
const INSIDE_TEXT_KIND = new Set([
  'gap_text',
  'gm_paragraph',
  'ht_paragraph',
  'qti_prompt',
  'gap',
  'hottext',
]);

function selectedNode(doc: Doc, editor: PageEditor | null): Selected | null {
  const info = doc.page.selection;
  if (!editor || !info) return null;
  const { state } = editor.view;
  if (info.pos > state.doc.content.size) return null;
  const node = state.doc.nodeAt(info.pos);
  if (!node || node.type.name === 'text') return null;
  // The caret in the text of a gap match or hottext: Properties show that object.
  if (INSIDE_TEXT_KIND.has(node.type.name)) {
    const $pos = state.doc.resolve(info.pos);
    for (let d = $pos.depth; d >= 1; d -= 1) {
      const up = $pos.node(d);
      if (TEXT_KIND.has(up.type.name)) return { editor, node: up, pos: $pos.before(d) };
    }
  }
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
  if ((aria['aria-live'] ?? '') !== '' || (aria['aria-hidden'] ?? '') !== '') n += 1;
  if ((data[CONTENT_ROLE_ATTRIBUTE] ?? '') !== '') n += 1;
  n += suppressCount(node);
  if (node.type.name === 'image' && attrString(node, 'alt') !== '') n += 1;
  return n;
}

function useSelected(doc: Doc): Selected | null {
  const { controller } = useShell();
  // Every change of the page goes through the store, so reading here stays current.
  useShellState((s) => s.docs);
  return selectedNode(doc, controller.page.editor(doc.id));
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
  const options = [1, 2, 3].map((n) => n + shift);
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
    case 'gap_match_interaction':
    case 'hottext_interaction':
      return <InteractionProperties sel={sel} />;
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
    // ---- more: embedded object (ADR 0049 section 1) ----
    case 'opaque_inline': {
      const el = node.attrs['xml'] as XmlElement | undefined;
      return isObjectElement(el) ? <ObjectProperties sel={sel} xml={el} /> : null;
    }
    // ---- 6 template (ADR 0045) ----
    case 'printed_variable':
      return <FieldProperties sel={sel} />;
    case 'template_block':
    case 'template_inline':
      return <TemplateTextProperties sel={sel} />;
    // ---- ADR 0055 ---- the ruby annotation opens its dialog again
    case 'ruby':
      return (
        <button
          type="button"
          className="qe-btn"
          data-control-id="format.ruby.edit"
          onClick={() => {
            editor.run('insert.ruby', { pos });
          }}
        >
          {editorT('page.more.dialog.ruby.edit')}
        </button>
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
      {type === 'xinclude_block' || type === 'xinclude_inline' ? (
        <IncludeProperties editor={editor} node={node} pos={pos} docId={doc.id} />
      ) : null}
      {HAS_LANGUAGE.has(type) ? <LanguageRow sel={sel} /> : null}
      {!keepsXml(node) &&
      type !== 'image' &&
      type !== 'interaction' &&
      type !== 'interaction_inline' &&
      !TEXT_KIND.has(type) ? (
        <ClassPicker key={`${String(pos)}-${type}`} sel={sel} />
      ) : null}
      {type === 'interaction' ||
      type === 'interaction_inline' ||
      TEXT_KIND.has(type) ||
      keepsXml(node) ? null : (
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
      )}
      <MarkAttributes editor={editor} />
      <SharedAttributes
        sel={sel}
        covered={coveredByHost({
          type,
          hasLanguage: HAS_LANGUAGE.has(type),
          textKind: TEXT_KIND.has(type),
          ownAccessibility: type === 'interaction' && hasOwnAccessibility(node),
          keepsXml: keepsXml(node),
        })}
      />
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
  if (node.type.name === 'interaction') {
    const own = InteractionAccessibility({ sel });
    if (own) return own;
  }
  // Interactions, audio and video keep their attributes in their XML: the rows below would write
  // into node attributes they do not have. Their ARIA attributes are in Properties › Attributes.
  if (keepsXml(node)) {
    return (
      <>
        <p className="qe-empty">{editorT('page.attr.seeProperties')}</p>
        <CatalogSection sel={sel} />
        <SpeechSection sel={sel} />
      </>
    );
  }
  const { aria } = common(node);
  const role = attrString(node, 'role');
  const heading = node.type.name === 'heading';
  // ARIA-01 / ARIA-02: only the roles this element may have.
  const roles = allowedRoles(node.type.name, ARIA_ROLES);
  const describedBy = aria['aria-describedby'] ?? '';
  const ids = idsOf(editor, pos);
  const setAria = (name: string, value: string) => {
    const next = Object.fromEntries(Object.entries(aria).filter(([k]) => k !== name));
    if (value !== '') next[name] = value;
    setAttrs(editor, pos, { aria: next });
  };
  return (
    <>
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
        <AriaStateRows sel={sel} />
        <BlockSuppressRow sel={sel} />
        {node.type.name === 'image' ? <AltTextPanel sel={sel} doc={doc} /> : null}
      </PropertySection>
      <AllAriaAttributes sel={sel} />
      <CatalogSection sel={sel} />
      <SpeechSection sel={sel} />
    </>
  );
}
