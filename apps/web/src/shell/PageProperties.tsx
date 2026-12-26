import { FieldGeneral, FieldMore } from './template/FieldProperties';
import { EquationFields, PictureFields } from './PictureFields';
import { TemplateTextProperties } from './template/TemplateTextProperties';
import {
  allowedRoles,
  ALL_CLASSES,
  CONTENT_ROLE_ATTRIBUTE,
  classesFor,
  hasClass,
  headingShift,
  isObjectElement,
  LIST_NUMBERING_CLASSES,
  searchClasses,
  toggleClass,
  speechRange,
  tableHere,
  type CuratedClass,
  type PageEditor,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import type { Node as PMNode } from '@tiptap/pm/model';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from './context';
import { flowPlane, usePopupPlane } from './flowPlane';
import { editorT, type AppTextKey } from './editorTexts';
import { Row, setAttrs, TextRow, type Selected } from './propsParts';
import { RubricRows } from './RubricProperties';
import { ShownWhen } from './feedback/ShownWhen';
import { AltTextPanel } from './a11y/AltTextPanel';
import { AllAriaAttributes, AriaStateRows } from './a11y/AriaRows';
import { AlternativesBody, GlossaryBody } from './a11y/CatalogSection';
import { BlockSuppressRow, SpeechBody, suppressCount } from './a11y/SpeechSection';
import { ScreenReaderAttributes } from './attributes/SharedAttributes';
import { PartAttributes } from './attributes/PartAttributes';
import { MarkSharedAttributes } from './attributes/MarkShared';
import { A11ySectionSet, KindHeader, SectionSet, type PathStep } from './panel/PanelSections';
import { kindName, pathName } from './panel/kind';
import { mergeSections, type PanelSections } from './panel/sections';
import {
  hasOwnAccessibility,
  InteractionAccessibility,
  interactionPanel,
} from './interactionProps';
import { coveredByHost, keepsXml, LOOK_CLASS_TYPES } from './attributes/covered';
import { ClassAttribute, MarkAttributes, SharedAttributes } from './attributes/SharedAttributes';
import { ObjectMore, ObjectProperties } from './interactionProps/ObjectProperties';
import { TableProperties } from './format/TableProperties';
import { IncludeProperties } from './include/IncludeProperties'; // ---- 5 include (ADR 0019) ----
import type { Doc } from './store';
import { useIsIncludedFile } from './shared/includedFile';
import { languageTagName } from './contentLanguage';
import { LANGUAGES } from './languages';
import { ROLE_NAME_TEXTS } from './a11y/roleTexts';

/** Page controls of vlak.md sections 9, 11, 12 and 13 (the selected node on the page). */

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
  'gap_img',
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
  // A shared text is a page of its own, the open flow plane, not a page of the controller.
  const editor =
    controller.page.editor(doc.id) ??
    (doc.view === 'sharedText' ? (flowPlane.current()?.editor ?? null) : null);
  return selectedNode(doc, editor);
}

/** The node the cursor of a pop-up is in: a picture or formula itself, else its text block. */
function caretNode(editor: PageEditor): Selected | null {
  const { selection } = editor.view.state;
  if (selection instanceof NodeSelection)
    return { editor, node: selection.node, pos: selection.from };
  const { $from } = selection;
  return $from.depth > 0 ? { editor, node: $from.parent, pos: $from.before() } : null;
}

/** Node types that have a language, direction and class of their own. */
const PLAIN_NO_COMMON = new Set(['text', 'hard_break', 'table_row', 'table_col']);

/**
 * The first step of the path: the text the page is (walkthrough 2026-12-25c, L3). An item, a shared
 * text or an included file.
 */
function useRootLabel(doc: Doc): string {
  const { t } = useTranslation();
  const included = useIsIncludedFile(doc);
  if (doc.view !== 'sharedText') return editorT('page.label');
  return included ? editorT('include.props.title') : t('props.tabs.sharedText');
}

/** The parents of the selection, top first; the page's own text stays plain, the others select themselves. */
function pathOf(sel: Selected, root: string): PathStep[] {
  const { editor } = sel;
  const $pos = editor.view.state.doc.resolve(sel.pos);
  const steps: PathStep[] = [{ label: root }];
  for (let d = 1; d <= $pos.depth; d += 1) {
    const ancestor = $pos.node(d);
    const at = $pos.before(d);
    steps.push({
      label: pathName(
        Array.from({ length: d }, (_, i) => $pos.node(i + 1)),
        $pos.index(d - 1),
      ),
      onSelect: () => {
        const { view } = editor;
        const doc = view.state.doc;
        const selection =
          ancestor.type.spec.selectable === false || !ancestor.isBlock
            ? TextSelection.near(doc.resolve(at + 1))
            : NodeSelection.create(doc, at);
        view.dispatch(view.state.tr.setSelection(selection).scrollIntoView());
        view.focus();
      },
    });
  }
  return steps;
}

/** Groups of which a node has at most one class: drawn as one choice from a row (properties-opbouw.md section 2). */
const EXCLUSIVE_GROUPS = new Set<CuratedClass['group']>(['Alignment', 'Indent']);

/** The contents of the section Look of a text block: classes, list numbering, all styles. */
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
    <>
      <div data-control-id="page.classes" role="group" aria-label={editorT('page.props.look')}>
        {groups.map((group) => {
          const items = curated.filter((c) => c.group === group);
          if (items.length === 0) return null;
          if (EXCLUSIVE_GROUPS.has(group)) {
            const held = items.find((c) => hasClass(classes, c.token));
            const none = group === 'Alignment' ? 'props.alignment.default' : 'props.indent.default';
            return (
              <fieldset key={group} className="qe-page-classes" data-class-group={group}>
                <legend>{editorT(GROUP_KEY[group])}</legend>
                <label className="qe-page-class">
                  <input
                    type="radio"
                    name={`${group}-${String(pos)}`}
                    checked={!held}
                    onChange={() => {
                      set(classes.filter((c) => !items.some((i) => i.token === c)));
                    }}
                  />
                  <span>{editorT(none)}</span>
                </label>
                {items.map((c) => (
                  <label key={c.token} className="qe-page-class">
                    <input
                      type="radio"
                      name={`${group}-${String(pos)}`}
                      data-class-token={c.token}
                      checked={held?.token === c.token}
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
          }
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
    </>
  );
}

const isList = (node: PMNode) =>
  node.type.name === 'bullet_list' || node.type.name === 'ordered_list';

/**
 * What a text without a language of its own takes it from: the item, the shared text (its
 * `xml:lang`, info§4.3) or, for an included file, the text it is included in (walkthrough 2026-12-26c, L4).
 */
function useLanguageInherit(doc: Doc): string {
  const included = useIsIncludedFile(doc);
  if (doc.view !== 'sharedText') return editorT('page.props.languageInherit');
  return editorT(
    included ? 'page.props.languageInheritIncluded' : 'page.props.languageInheritShared',
  );
}

function LanguageRow({ sel, inherit }: { sel: Selected; inherit: string }) {
  const lang = attrString(sel.node, 'lang');
  const known = (LANGUAGES as readonly string[]).includes(lang);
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
          <option value="">{inherit}</option>
          {known || lang === '' ? null : <option value={lang}>{languageTagName(lang)}</option>}
          {LANGUAGES.map((v) => (
            <option key={v} value={v}>
              {languageTagName(v)}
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
          <ShownWhen
            editor={editor}
            outcome={attrString(node, 'outcome-identifier')}
            identifier={attrString(node, 'identifier')}
            showHide={attrString(node, 'show-hide') || 'show'}
            onChange={(next) => {
              set({ 'outcome-identifier': next.outcome, identifier: next.identifier });
            }}
          >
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
          </ShownWhen>
        </>
      );
    // ---- more: embedded object (ADR 0049 section 1) ----
    case 'opaque_inline': {
      const el = node.attrs['xml'] as XmlElement | undefined;
      return isObjectElement(el) ? <ObjectProperties sel={sel} xml={el} /> : null;
    }
    // ---- 6 template (ADR 0045) ----
    case 'printed_variable':
      return <FieldGeneral sel={sel} />;
    case 'image':
      return <PictureFields sel={sel} />;
    case 'math':
      return <EquationFields sel={sel} />;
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
        <RubricRows
          view={attrString(node, 'view')}
          use={attrString(node, 'use')}
          onView={(v) => {
            set({ view: v });
          }}
          onUse={(v) => {
            set({ use: v });
          }}
        />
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

const isInteraction = (type: string) =>
  type === 'interaction' ||
  type === 'interaction_inline' ||
  type === 'gap_match_interaction' ||
  type === 'hottext_interaction';

/** Nothing selected: say so and offer the item's own properties. */
function NothingSelected() {
  const { t } = useTranslation();
  const { store } = useShell();
  return (
    <>
      <p className="qe-empty">{editorT('page.props.nothing')}</p>
      <p className="qe-contents">
        <button
          type="button"
          className="qe-btn"
          data-control-id="props.itemProperties"
          onClick={() => {
            store.getState().set({ propsTab: 'item' });
          }}
        >
          {t('props.itemProperties')}
        </button>
      </p>
    </>
  );
}

/**
 * Properties of what is selected on the page, in the fixed sections of properties-opbouw.md
 * section 2: General, How students answer, Correct answer and points, Selected part, Look, More.
 */
export function PageProperties({ doc }: { doc: Doc }) {
  const sel = useSelected(doc);
  const root = useRootLabel(doc);
  const inherit = useLanguageInherit(doc);
  if (!sel || PLAIN_NO_COMMON.has(sel.node.type.name)) return <NothingSelected />;
  const { node, pos, editor } = sel;
  const type = node.type.name;
  const note = attrString(node, 'pasteNote');
  const isHeading = type === 'heading';
  const level = Number(node.attrs['level']);
  const interaction = isInteraction(type);
  const { classes } = common(node);
  const shared = !keepsXml(node) && !interaction;

  const general: PanelSections = {
    sections: {
      general: (
        <>
          {isHeading ? (
            <p className="qe-page-title">
              {editorT('page.props.headingWritten', {
                n: Math.max(1, level - headingShift.value),
                level,
              })}
            </p>
          ) : null}
          <OwnFields sel={sel} />
          {type === 'xinclude_block' || type === 'xinclude_inline' ? (
            <IncludeProperties editor={editor} node={node} pos={pos} docId={doc.id} />
          ) : null}
          {HAS_LANGUAGE.has(type) ? <LanguageRow sel={sel} inherit={inherit} /> : null}
        </>
      ),
    },
  };
  const look: PanelSections =
    shared && type !== 'image'
      ? {
          sections: { look: <ClassPicker key={`${String(pos)}-${type}`} sel={sel} /> },
          changed: { look: classes.length > 0 },
        }
      : LOOK_CLASS_TYPES.has(type)
        ? { sections: { look: <ClassAttribute sel={sel} /> } }
        : { sections: {} };
  // The extra attributes of a field and of an embedded object: blocks of More, above Attributes.
  const objectXml = node.attrs['xml'] as XmlElement | undefined;
  const ownMore: PanelSections = {
    sections: {
      more:
        type === 'printed_variable' ? (
          <FieldMore sel={sel} />
        ) : type === 'opaque_inline' && isObjectElement(objectXml) ? (
          <ObjectMore sel={sel} xml={objectXml} />
        ) : null,
    },
  };
  const advanced: PanelSections = shared
    ? {
        sections: {
          more: (
            <>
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
                      setAttrs(editor, pos, {
                        dir: e.target.value === '' ? null : e.target.value,
                      });
                    }}
                  >
                    <option value="">{editorT('page.props.dirNone')}</option>
                    <option value="ltr">{editorT('page.props.dirLtr')}</option>
                    <option value="rtl">{editorT('page.props.dirRtl')}</option>
                    <option value="auto">{editorT('page.props.dirAuto')}</option>
                  </select>
                )}
              </Row>
            </>
          ),
        },
        changed: {
          more:
            attrString(node, 'id') !== '' ||
            attrString(node, 'label') !== '' ||
            attrString(node, 'dir') !== '',
        },
      }
    : { sections: {} };
  // Attributes: always the last block of More.
  const attributes: PanelSections = {
    // Text marks (direction, own attributes of a mark) keep their own block until their owner moves them.
    legacy: (
      <>
        <MarkAttributes editor={editor} />
        <MarkSharedAttributes editor={editor} />
      </>
    ),
    sections: {
      more: (
        <SharedAttributes
          sel={sel}
          covered={coveredByHost({
            type,
            hasLanguage: HAS_LANGUAGE.has(type),
            textKind: TEXT_KIND.has(type),
            ownAccessibility: type === 'interaction' && hasOwnAccessibility(node),
            keepsXml: keepsXml(node),
            holdsText: node.isTextblock,
          })}
        />
      ),
    },
  };
  // A selection inside a table also gets the table's own block in General.
  const table: PanelSections = tableHere(editor.view.state)
    ? { sections: { general: <TableProperties sel={sel} /> } }
    : { sections: {} };
  const panel = mergeSections(
    interaction ? interactionPanel(sel) : general,
    table,
    look,
    advanced,
    ownMore,
    attributes,
  );
  return (
    <>
      <KindHeader name={kindName(node)} path={pathOf(sel, root)} />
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
      <SectionSet panel={panel} />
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

/**
 * The tab Accessibility of the selected object (properties-opbouw.md T1): Description,
 * Alternatives, Speech, Glossary and Screen reader, the same five for every object.
 */
export function PageAccessibility({ doc }: { doc: Doc }) {
  const page = useSelected(doc);
  // With the cursor in a pop-up the tab is about its paragraph, not about one of the item.
  const plane = usePopupPlane();
  const popup = plane && doc.view === 'page' ? plane : null;
  const sel = popup ? caretNode(popup.editor) : page;
  const root = useRootLabel(doc);
  if (!sel || PLAIN_NO_COMMON.has(sel.node.type.name)) {
    return (
      <A11ySectionSet
        sections={{
          description: <p className="qe-hint">{editorT('a11y.tab.descriptionNone')}</p>,
          alternatives: <p className="qe-hint">{editorT('a11y.tab.alternativesNone')}</p>,
          speech: <p className="qe-hint">{editorT('a11y.tab.speechNone')}</p>,
          glossary: <p className="qe-hint">{editorT('a11y.tab.glossaryNone')}</p>,
          screenReader: <p className="qe-hint">{editorT('a11y.tab.screenReaderNone')}</p>,
        }}
      />
    );
  }
  const { node, pos, editor } = sel;
  const kept = keepsXml(node);
  const own = node.type.name === 'interaction' ? InteractionAccessibility({ sel }) : null;
  // How words sound is set in a dialog of the item page, which a pop-up does not have.
  const words = !popup && speechRange(editor.view.state) !== null;
  const speech = (
    <>
      {kept ? null : <BlockSuppressRow sel={sel} />}
      {own}
      {words ? <SpeechBody sel={sel} /> : null}
      {!kept || own || words ? null : <p className="qe-hint">{editorT('a11y.tab.speechNone')}</p>}
    </>
  );
  // What the tab set on the text of a pop-up goes into the item, the focus is not there.
  const write = popup
    ? () => {
        queueMicrotask(() => popup.popup?.write());
      }
    : undefined;
  return (
    <div
      className="qe-a11y-tab"
      {...(write ? { onChange: write, onClick: write, onBlur: write, onKeyUp: write } : {})}
    >
      <KindHeader name={kindName(node)} path={pathOf(sel, root)} />
      <A11ySectionSet
        sections={{
          description:
            node.type.name === 'image' ? (
              <AltTextPanel sel={sel} doc={doc} inPopup={popup !== null} />
            ) : (
              <p className="qe-hint">{editorT('a11y.tab.descriptionNone')}</p>
            ),
          alternatives: <AlternativesBody sel={sel} doc={doc} />,
          speech,
          glossary: <GlossaryBody sel={sel} doc={doc} />,
          screenReader: kept ? (
            <>
              <ScreenReaderAttributes sel={sel} />
              {isInteraction(node.type.name) ? (
                <PartAttributes key={String(pos)} sel={sel} />
              ) : null}
            </>
          ) : (
            <ScreenReaderRows sel={sel} pos={pos} />
          ),
        }}
      />
    </div>
  );
}

/** Label, role, described by, live and hidden, and the other ARIA attributes of a text block or picture. */
function ScreenReaderRows({ sel, pos }: { sel: Selected; pos: number }) {
  const { node, editor } = sel;
  const { aria } = common(node);
  const role = attrString(node, 'role');
  const heading = node.type.name === 'heading';
  // ARIA-01 / ARIA-02: only the roles this element may have.
  const roles = allowedRoles(node.type.name, ARIA_ROLES);
  // Woordenlijst W1: a role in words; its ARIA name in brackets only with Show QTI names.
  const showQti = useShellState((s) => s.showQtiNames);
  const roleText = (r: string): string => {
    const key = `page.props.roleName.${r}`;
    if (!(key in ROLE_NAME_TEXTS)) return r;
    const name = editorT(key);
    return showQti ? `${name} (${r})` : name;
  };
  const describedBy = aria['aria-describedby'] ?? '';
  const ids = idsOf(editor, pos);
  const setAria = (name: string, value: string) => {
    const next = Object.fromEntries(Object.entries(aria).filter(([k]) => k !== name));
    if (value !== '') next[name] = value;
    setAttrs(editor, pos, { aria: next });
  };
  return (
    <>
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
            {role !== '' && !roles.includes(role) ? (
              <option value={role}>{roleText(role)}</option>
            ) : null}
            {roles.map((r) => (
              <option key={r} value={r}>
                {roleText(r)}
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
      <AllAriaAttributes sel={sel} />
    </>
  );
}
