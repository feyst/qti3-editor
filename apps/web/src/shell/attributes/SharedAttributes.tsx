import {
  allowedRoles,
  attributeSection,
  blockLabel,
  editAttribute,
  elementNameOf,
  groupedRows,
  ownAttributes,
  ownDescriptions,
  type AttributeHolder,
  type PageEditor,
  type SharedAttributeRow,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { PropertySection } from '@qti3-editor/ui';
import type { Node as PMNode } from '@tiptap/pm/model';
import { useState, type ReactNode } from 'react';
import type { ControlId } from '../controls';
import { editorT } from '../editorTexts';
import { Row, setAttrs, type Selected } from '../propsParts';
import { AddButton, DeleteButton, List, ListRow } from '../panel/lists';
import { CONTROLS } from '../controls';
import { attributeControlId } from './names';
import { ownControlId, ownLabelKey, ownValueLabel } from './own';

/**
 * The shared attributes of the selected object (`id`, `class`, `lang`, `dir`, `role`, `aria-*`,
 * `data-ssml`, free `data-*`, ...) as one Properties section for any element: text blocks, list
 * items, table cells, interactions, audio and video. The rows come from the XSD through the model
 * (`attributeSection`); nothing here is a table of attributes. A value is checked with
 * `checkAttributeValue` before it is written; a refused value stays in the field with its reason
 * and the document is not changed. An empty value removes the attribute.
 *
 * ADR 0011: `aria-keyshortcuts` on an empty element is written as `data-qti-aria-keyshortcuts`
 * (the row says so); `aria-keyshorts` (the XSD typo) is shown only when it was read, never offered.
 */

const t = (key: string, params?: Record<string, string | number>): string => editorT(key, params);
const idOf = (name: string): ControlId => attributeControlId(name) as ControlId;

type Commit = (name: string, value: string) => string | undefined;

/** A field whose value is written when it is left or on Enter; an invalid value stays and is explained. */
function TextControl({
  row,
  commit,
  f,
}: {
  row: SharedAttributeRow;
  commit: Commit;
  f: Record<string, unknown>;
}) {
  const [draft, setDraft] = useState(row.value);
  const [shown, setShown] = useState(row.value);
  if (shown !== row.value) {
    // undo or another view changed the value: the draft follows
    setShown(row.value);
    setDraft(row.value);
  }
  const apply = () => {
    if (draft !== row.value) commit(row.name, draft.trim());
  };
  return (
    <input
      {...f}
      type="text"
      className="qe-input"
      value={draft}
      readOnly={!row.offered}
      onChange={(e) => {
        setDraft(e.target.value);
      }}
      onBlur={apply}
      onKeyDown={(e) => {
        if (e.key === 'Enter') apply();
      }}
    />
  );
}

function WordsControl({
  row,
  words,
  commit,
  f,
}: {
  row: SharedAttributeRow;
  words: readonly string[];
  commit: Commit;
  f: Record<string, unknown>;
}) {
  const have = new Set(row.value.split(/\s+/).filter(Boolean));
  return (
    <div role="group" aria-label={t(`page.attr.label.${row.name}`)} {...pick(f)}>
      {words.map((w) => (
        <label key={w} className="qe-page-class">
          <input
            type="checkbox"
            className="qe-checkbox"
            data-value={w}
            checked={have.has(w)}
            onChange={(e) => {
              const next = new Set(have);
              if (e.target.checked) next.add(w);
              else next.delete(w);
              commit(row.name, words.filter((x) => next.has(x)).join(' '));
            }}
          />
          <span>{w}</span>
        </label>
      ))}
    </div>
  );
}

/**
 * `headers` of a table cell (info§5.172): the header cells of the same table, to tick. A header
 * cell without an `id` gets one (`h1`, `h2`, ...) in the same transaction, so one Ctrl+Z takes both
 * back. An id in the list that no header cell has stays, with the reason.
 */
function HeadersControl({
  editor,
  target,
  row,
  f,
}: {
  editor: PageEditor;
  target: Target;
  row: SharedAttributeRow;
  f: Record<string, unknown>;
}) {
  const { doc } = editor.view.state;
  const $pos = doc.resolve(target.pos);
  let table: { node: PMNode; pos: number } | undefined;
  for (let d = $pos.depth; d >= 0 && !table; d -= 1)
    if ($pos.node(d).type.name === 'table')
      table = { node: $pos.node(d), pos: d === 0 ? 0 : $pos.before(d) };
  const cells: Array<{ pos: number; node: PMNode }> = [];
  const base = (table?.pos ?? 0) + 1;
  table?.node.descendants((n, p) => {
    if (n.type.name === 'table_header') cells.push({ node: n, pos: base + p });
    return true;
  });
  const have = new Set(row.value.split(/\s+/).filter(Boolean));
  const known = new Set(cells.map((c) => (c.node.attrs['id'] as string | null) ?? ''));
  const dangling = [...have].filter((id) => !known.has(id));
  const toggle = (cell: { pos: number; node: PMNode }, on: boolean) => {
    const { view } = editor;
    let tr = view.state.tr;
    let id = (cell.node.attrs['id'] as string | null) ?? '';
    if (id === '') {
      const used = new Set<string>();
      view.state.doc.descendants((n) => {
        if (typeof n.attrs['id'] === 'string') used.add(n.attrs['id']);
        return true;
      });
      let n = 1;
      while (used.has(`h${String(n)}`)) n += 1;
      id = `h${String(n)}`;
      tr = tr.setNodeMarkup(cell.pos, undefined, { ...cell.node.attrs, id });
    }
    const next = new Set(have);
    if (on) next.add(id);
    else next.delete(id);
    const here = view.state.doc.nodeAt(target.pos);
    if (!here) return;
    tr = tr.setNodeMarkup(target.pos, undefined, {
      ...here.attrs,
      headers: next.size === 0 ? null : [...next].join(' '),
    });
    view.dispatch(tr);
  };
  if (cells.length === 0) return <p {...pick(f)}>{t('page.own.headers.none')}</p>;
  return (
    <div role="group" aria-label={t('page.own.label.td.headers')} {...pick(f)}>
      {cells.map((c) => {
        const id = (c.node.attrs['id'] as string | null) ?? '';
        return (
          <label key={c.pos} className="qe-page-class">
            <input
              type="checkbox"
              className="qe-checkbox"
              checked={id !== '' && have.has(id)}
              disabled={c.pos === target.pos}
              onChange={(e) => {
                toggle(c, e.target.checked);
              }}
            />
            <span>{c.node.textContent.trim() || id || t('page.own.headers.empty')}</span>
          </label>
        );
      })}
      {dangling.map((id) => (
        <p key={id} className="qe-hint">
          {id}: {t('page.own.noHeaderCell')}
        </p>
      ))}
    </div>
  );
}

const pick = (f: Record<string, unknown>) => ({
  'data-control-id': f['data-control-id'] as string,
});

function ChoiceControl({
  row,
  options,
  commit,
  f,
}: {
  row: SharedAttributeRow;
  options: ReadonlyArray<{ value: string; label: string }>;
  commit: Commit;
  f: Record<string, unknown>;
}) {
  const known = options.some((o) => o.value === row.value);
  return (
    <select
      {...f}
      className="qe-input"
      value={row.value}
      onChange={(e) => {
        commit(row.name, e.target.value);
      }}
    >
      <option value="">{t('page.attr.notSet')}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
      {row.value !== '' && !known ? <option value={row.value}>{row.value}</option> : null}
    </select>
  );
}

function AttributeRow({
  typeName,
  row,
  commit,
  error,
  element,
  hint: more,
  headers,
}: {
  typeName: string;
  row: SharedAttributeRow;
  commit: Commit;
  error: string | undefined;
  /** Set for a row of "Specific to this element": the element, which names the control and the label. */
  element?: string;
  hint?: string | undefined;
  /** For `headers` of a table cell: the editor and the cell. */
  headers?: { editor: PageEditor; target: Target };
}) {
  const hint =
    more !== undefined
      ? more
      : row.storedAs !== row.name
        ? t('page.attr.storedAs', { name: row.storedAs })
        : row.offered
          ? undefined
          : t('page.attr.notOffered');
  const extra = {
    ...(hint === undefined ? {} : { hint }),
    ...(error ? { error: t(`page.attr.error.${error}`) } : {}),
  };
  const label =
    element === undefined ? t(`page.attr.label.${row.name}`) : t(ownLabelKey(element, row.name));
  const id =
    element === undefined ? idOf(row.name) : (ownControlId(element, row.name) as ControlId);
  const word = (v: string) => (element === undefined ? v : ownValueLabel(row.name, v));
  return (
    <Row id={id} label={label} extra={extra}>
      {(f) => {
        if (headers && row.name === 'headers')
          return (
            <HeadersControl
              editor={headers.editor}
              target={headers.target}
              row={row}
              f={f as unknown as Record<string, unknown>}
            />
          );
        // A flag: a box that writes `true` (the XSD also knows the HTML form, `autoplay`, `muted`, ...).
        if (
          element !== undefined &&
          (row.kind === 'boolean' ||
            (row.kind === 'enum' && row.values?.includes('true') && row.values.includes('false')))
        )
          return (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={row.value !== '' && row.value !== 'false'}
              onChange={(e) => {
                commit(row.name, e.target.checked ? 'true' : '');
              }}
            />
          );
        if (row.kind === 'enum' && row.values) {
          const values = row.name === 'role' ? allowedRoles(typeName, row.values) : row.values;
          return (
            <ChoiceControl
              row={row}
              commit={commit}
              f={f as unknown as Record<string, unknown>}
              options={values.map((v) => ({ value: v, label: word(v) }))}
            />
          );
        }
        if (row.kind === 'boolean')
          return (
            <ChoiceControl
              row={row}
              commit={commit}
              f={f as unknown as Record<string, unknown>}
              options={[
                { value: 'true', label: t('page.attr.yes') },
                { value: 'false', label: t('page.attr.no') },
              ]}
            />
          );
        if (row.kind === 'list' && row.itemKind === 'enum' && row.itemValues)
          return (
            <WordsControl
              row={row}
              commit={commit}
              f={f as unknown as Record<string, unknown>}
              words={[...new Set(row.itemValues.flatMap((v) => v.split(/\s+/)))]}
            />
          );
        return (
          <TextControl row={row} commit={commit} f={f as unknown as Record<string, unknown>} />
        );
      }}
    </Row>
  );
}

/** The free `data-*` attributes: the ones the object has, with Remove, and a pair of fields to add one. */
function DataAttributes({
  data,
  commit,
}: {
  data: ReadonlyArray<{ name: string; value: string }>;
  commit: Commit;
}) {
  const [name, setName] = useState('');
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | undefined>();
  const add = (): boolean => {
    const problem = commit(name.trim(), value);
    setError(problem);
    if (problem === undefined) {
      setName('');
      setValue('');
    }
    return problem === undefined;
  };
  return (
    <List label={t('page.attr.dataTitle')} className="qe-attr-data">
      <h4 className="qe-prop-group">{t('page.attr.dataTitle')}</h4>
      {data.map((d) => (
        <ListRow key={d.name} className="qe-attr-data-row">
          <code>{d.name}</code>
          <Row id={idOf('data-value')} label={d.name}>
            {(f) => (
              <TextControl
                row={asRow(d)}
                commit={commit}
                f={f as unknown as Record<string, unknown>}
              />
            )}
          </Row>
          <DeleteButton
            name={d.name}
            controlId="page.attr.data-remove"
            onDelete={() => {
              commit(d.name, '');
            }}
          />
        </ListRow>
      ))}
      <Row
        id={idOf('data-name')}
        label={t('page.attr.dataName')}
        extra={error ? { error: t(`page.attr.error.${error}`) } : {}}
      >
        {(f) => (
          <input
            {...f}
            type="text"
            className="qe-input"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
            }}
          />
        )}
      </Row>
      <Row id={idOf('data-value')} label={t('page.attr.dataValue')}>
        {(f) => (
          <input
            {...f}
            type="text"
            className="qe-input"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter')
                e.currentTarget
                  .closest('[data-list]')
                  ?.querySelector<HTMLButtonElement>('[data-list-add]')
                  ?.click();
            }}
          />
        )}
      </Row>
      <AddButton thing={t('page.attr.dataThing')} controlId="page.attr.data-add" onAdd={add} />
    </List>
  );
}

const asRow = (d: { name: string; value: string }): SharedAttributeRow => ({
  name: d.name,
  value: d.value,
  storedAs: d.name,
  kind: 'string',
  group: 'accessibility',
  offered: true,
});

interface Target {
  readonly node: PMNode;
  readonly pos: number;
}

/** The selected node and its ancestors that are elements with attributes (a cell, a list item, a row, ...). */
function targetsOf(sel: Selected): Target[] {
  const out: Target[] = [{ node: sel.node, pos: sel.pos }];
  const $pos = sel.editor.view.state.doc.resolve(sel.pos);
  for (let d = $pos.depth; d >= 1; d -= 1) {
    const node = $pos.node(d);
    if (attributeSection(node)) out.push({ node, pos: $pos.before(d) });
  }
  return out;
}

/**
 * A note beside a column span that leaves the rows of the table with unequal widths (a note, not a
 * block: the XSD and the editor allow it). Not worked out when a row span is in the table.
 */
function spanHint(editor: PageEditor, target: Target, name: string): string | undefined {
  if (name !== 'colspan') return undefined;
  const $pos = editor.view.state.doc.resolve(target.pos);
  for (let d = $pos.depth; d >= 0; d -= 1) {
    const node = $pos.node(d);
    if (node.type.name !== 'table') continue;
    const widths: number[] = [];
    const seen = { rowspan: false };
    node.descendants((n) => {
      if (n.type.name === 'table_row') {
        let w = 0;
        n.forEach((cell) => {
          w += Math.max(
            1,
            Number.parseInt((cell.attrs['colspan'] as string | null) ?? '1', 10) || 1,
          );
          if (cell.attrs['rowspan']) seen.rowspan = true;
        });
        widths.push(w);
        return false;
      }
      return true;
    });
    return !seen.rowspan && new Set(widths).size > 1 ? t('page.own.span.uneven') : undefined;
  }
  return undefined;
}

/** What the object is called in the list of containers (the page labels every container "Block"). */
const CONTAINER_LABELS: ReadonlySet<string> = new Set([
  'list_item',
  'table_cell',
  'table_header',
  'table_row',
  'table_head',
  'table_body',
  'table_foot',
  'table',
]);

const labelOfNode = (node: PMNode): string => {
  if (CONTAINER_LABELS.has(node.type.name)) return t(`page.attr.scope.${node.type.name}`);
  const { key, params } = blockLabel(node);
  return editorT(key, params);
};

/** The rows of one object; a new object (another `key`) starts with no errors. */
function AttributeRows({
  object,
  write,
  covered,
  at,
  ownOnly,
  only,
}: {
  object: AttributeHolder;
  /** Writes the patch of an edit to the object. */
  write: (patch: Record<string, unknown>) => void;
  covered?: ((name: string) => boolean) | undefined;
  /** The editor and the place of the object on the page (for the headers row and the span note). */
  at?: { editor: PageEditor; target: Target } | undefined;
  /** Only "Specific to this element" (the element is a part of an object, not the object). */
  ownOnly?: boolean;
  /** Only the rows this says yes to (the Screen reader section): no own rows, no free data-*. */
  only?: (name: string) => boolean;
}) {
  const section = ownOnly ? null : attributeSection(object);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const element = elementNameOf(object);
  // The own attributes no other control sets (the control exists only for those, see attributes/controls.ts).
  const own =
    element === undefined || only
      ? []
      : ownAttributes(object).filter((r) => ownControlId(element, r.name) in CONTROLS);
  if (!section && own.length === 0) return null;
  const commit: Commit = (name, value) => {
    const edit = editAttribute(object, name, value);
    setErrors((e) => ({
      ...Object.fromEntries(Object.entries(e).filter(([k]) => k !== name)),
      ...(edit.ok ? {} : { [name]: edit.error }),
    }));
    if (!edit.ok) return edit.error;
    write(edit.patch);
    return undefined;
  };
  return (
    <>
      {own.length > 0 && element !== undefined ? (
        <div role="group" aria-label={t('page.own.section')}>
          <h4 className="qe-prop-group">{t('page.own.section')}</h4>
          {own.map((row) => (
            <AttributeRow
              key={row.name}
              typeName={object.type.name}
              row={row}
              commit={commit}
              error={errors[row.name]}
              element={element}
              hint={at ? spanHint(at.editor, at.target, row.name) : undefined}
              {...(at ? { headers: at } : {})}
            />
          ))}
        </div>
      ) : null}
      {groupedRows(
        (section?.rows ?? []).filter((r) => !covered?.(r.name) && (!only || only(r.name))),
      ).map((g) => (
        <div key={g.group} role="group" aria-label={t(`page.attr.group.${g.group}`)}>
          <h4 className="qe-prop-group">{t(`page.attr.group.${g.group}`)}</h4>
          {g.rows.map((row) => (
            <AttributeRow
              key={row.name}
              typeName={object.type.name}
              row={row}
              commit={commit}
              error={errors[row.name]}
            />
          ))}
        </div>
      ))}
      {!only && section?.dataAttributes === true && covered?.('data-*') !== true ? (
        <DataAttributes data={section.data} commit={commit} />
      ) : null}
    </>
  );
}

const isScreenReaderName = (name: string): boolean =>
  name === 'role' || name.startsWith('aria-') || name === 'data-qti-aria-keyshortcuts';

/**
 * The role and ARIA rows of an object that keeps its attributes in its XML (an interaction, audio,
 * video): the content of the section Screen reader of the tab Accessibility. Same rows as
 * Attributes, no other.
 */
export function ScreenReaderAttributes({ sel }: { sel: Selected }) {
  if (!attributeSection(sel.node)) return null;
  return (
    <AttributeRows
      key={`${String(sel.pos)}-${sel.node.type.name}`}
      object={sel.node}
      write={(patch) => {
        setAttrs(sel.editor, sel.pos, patch);
      }}
      only={isScreenReaderName}
    />
  );
}

/**
 * The row "Style names" (`class`) of an object that keeps its attributes in its XML or is a
 * picture: the content of the section Look. Same row as in Attributes, no other.
 */
export function ClassAttribute({ sel }: { sel: Selected }) {
  if (!attributeSection(sel.node)) return null;
  return (
    <AttributeRows
      key={`${String(sel.pos)}-${sel.node.type.name}`}
      object={sel.node}
      write={(patch) => {
        setAttrs(sel.editor, sel.pos, patch);
      }}
      only={(name) => name === 'class'}
    />
  );
}

/**
 * Properties › Attributes for the selected object. A list item, table cell or other container can
 * not be selected on its own with the caret, so when the caret is inside one the section offers
 * "Set attributes of" with the object and its containers. `holder` is an object other than a node
 * (a mark); `covered` names what other rows of Properties already set for the selected object (the
 * dedicated rows of text blocks and pictures), so no attribute has two rows.
 */
export function SharedAttributes({
  sel,
  holder,
  covered,
}: {
  sel: Selected;
  holder?: AttributeHolder;
  covered?: (name: string) => boolean;
}) {
  const targets = holder ? [{ node: sel.node, pos: sel.pos }] : targetsOf(sel);
  const [which, setWhich] = useState(0);
  const index = which < targets.length ? which : 0;
  const target = targets[index];
  if (!target || (!holder && !attributeSection(target.node))) return null;
  return (
    <PropertySection title={t('page.attr.section')} defaultOpen={false}>
      {targets.length > 1 ? (
        <Row id={'page.attr.scope' as ControlId} label={t('page.attr.scope')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={index}
              onChange={(e) => {
                setWhich(Number(e.target.value));
              }}
            >
              {targets.map((x, i) => (
                <option key={x.pos} value={i}>
                  {labelOfNode(x.node)}
                </option>
              ))}
            </select>
          )}
        </Row>
      ) : null}
      <AttributeRows
        key={`${String(target.pos)}-${target.node.type.name}`}
        object={holder ?? target.node}
        write={(patch) => {
          setAttrs(sel.editor, target.pos, patch);
        }}
        covered={index === 0 ? covered : undefined}
        at={{ editor: sel.editor, target }}
      />
    </PropertySection>
  );
}

/**
 * Attributes of an element that is not an object of the page but a part of an interaction (an
 * object of Position object, a list of Match): the same rows as `SharedAttributes`, written back as
 * a new element through `apply`.
 */
export function XmlAttributes({
  element,
  apply,
  title,
  covered,
  only,
  children,
}: {
  /** `data-*`: only the free data attributes, no other row (an element that has no other row of its own). */
  only?: 'data-*';
  children?: ReactNode;
  element: XmlElement;
  apply: (next: XmlElement) => void;
  title?: string;
  covered?: (name: string) => boolean;
}) {
  const holder: AttributeHolder = { type: { name: element.name }, attrs: { xml: element } };
  if (!attributeSection(holder)) return null;
  return (
    <div className="qe-contents" data-attributes-of={element.name}>
      <PropertySection title={title ?? t('page.attr.section')} defaultOpen={false}>
        {children}
        <AttributeRows
          key={element.name}
          object={holder}
          write={(patch) => {
            const next = patch['xml'] as XmlElement | undefined;
            if (next) apply(next);
          }}
          covered={only === 'data-*' ? (name) => name !== 'data-*' : covered}
        />
      </PropertySection>
    </div>
  );
}

/**
 * "Specific to this element" for an element kept inside the XML of the selected object: the audio,
 * video or source of a media interaction. `write` gets the changed element (ADR 0055).
 */
export function OwnAttributesOf({
  element,
  write,
}: {
  element: XmlElement;
  write: (next: XmlElement) => void;
}) {
  const holder: AttributeHolder = { type: { name: element.name }, attrs: { xml: element } };
  return (
    <AttributeRows
      key={element.name}
      object={holder}
      ownOnly
      write={(patch) => {
        const next = patch['xml'] as XmlElement | undefined;
        if (next) write(next);
      }}
    />
  );
}

const DIRECTION_MARKS: ReadonlySet<string> = new Set(['bdi', 'bdo']);

/**
 * "Specific to this element" for the text mark at the caret or selection (`abbr`, `q`, `bdo`, ...), so the
 * value of `title`, `cite` or `dir` can be changed after the dialog (ADR 0055 point 3). A change is written
 * on the whole stretch of text that has the mark.
 */
export function MarkAttributes({ editor }: { editor: PageEditor }) {
  const { state } = editor.view;
  const { $from } = state.selection;
  const mark = $from
    .marks()
    .find(
      (m) =>
        DIRECTION_MARKS.has(m.type.name) ||
        ownDescriptions(elementNameOf({ type: m.type, attrs: m.attrs, isMark: true }) ?? 'qti-')
          .length > 0,
    );
  if (!mark) return null;
  // The direction of an isolated or overridden stretch is its own, not the paragraph's (`page.attr.dir`).
  const withDirection = DIRECTION_MARKS.has(mark.type.name);
  const holder: AttributeHolder = { type: mark.type, attrs: mark.attrs, isMark: true };
  return (
    <PropertySection title={t('page.own.section')} defaultOpen>
      <AttributeRows
        key={`${mark.type.name}-${String($from.pos)}`}
        object={holder}
        ownOnly={!withDirection}
        covered={(name) => name !== 'dir'}
        write={(patch) => {
          const here = editor.view.state.selection.$from;
          const parent = here.parent;
          const start = here.start();
          // The stretch of the paragraph that has this mark, around the caret.
          let from = here.pos;
          let to = here.pos;
          parent.forEach((child, offset) => {
            const a = start + offset;
            const b = a + child.nodeSize;
            if (mark.isInSet(child.marks) && a <= here.pos && b >= here.pos) {
              from = a;
              to = b;
            }
          });
          const tr = editor.view.state.tr.removeMark(from, to, mark.type);
          tr.addMark(from, to, mark.type.create({ ...mark.attrs, ...patch }));
          editor.view.dispatch(tr);
        }}
      />
    </PropertySection>
  );
}
