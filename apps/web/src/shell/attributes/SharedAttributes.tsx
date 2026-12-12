import {
  allowedRoles,
  attributeSection,
  blockLabel,
  editAttribute,
  groupedRows,
  type AttributeHolder,
  type SharedAttributeRow,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { PropertySection } from '@qti3-editor/ui';
import type { Node as PMNode } from '@tiptap/pm/model';
import { useState, type ReactNode } from 'react';
import type { ControlId } from '../controls';
import { editorT } from '../editorTexts';
import { Row, setAttrs, type Selected } from '../propsParts';
import { attributeControlId } from './names';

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
}: {
  typeName: string;
  row: SharedAttributeRow;
  commit: Commit;
  error: string | undefined;
}) {
  const hint =
    row.storedAs !== row.name
      ? t('page.attr.storedAs', { name: row.storedAs })
      : row.offered
        ? undefined
        : t('page.attr.notOffered');
  const extra = {
    ...(hint === undefined ? {} : { hint }),
    ...(error ? { error: t(`page.attr.error.${error}`) } : {}),
  };
  const label = t(`page.attr.label.${row.name}`);
  return (
    <Row id={idOf(row.name)} label={label} extra={extra}>
      {(f) => {
        if (row.kind === 'enum' && row.values) {
          const values = row.name === 'role' ? allowedRoles(typeName, row.values) : row.values;
          return (
            <ChoiceControl
              row={row}
              commit={commit}
              f={f as unknown as Record<string, unknown>}
              options={values.map((v) => ({ value: v, label: v }))}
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
  const add = () => {
    const problem = commit(name.trim(), value);
    setError(problem);
    if (problem === undefined) {
      setName('');
      setValue('');
    }
  };
  return (
    <div role="group" aria-label={t('page.attr.dataTitle')} className="qe-attr-data">
      <h4 className="qe-prop-group">{t('page.attr.dataTitle')}</h4>
      {data.map((d) => (
        <div key={d.name} className="qe-attr-data-row">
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
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              commit(d.name, '');
            }}
          >
            {t('page.attr.dataRemove', { name: d.name })}
          </button>
        </div>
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
              if (e.key === 'Enter') add();
            }}
          />
        )}
      </Row>
      <button type="button" className="qe-btn" disabled={name.trim() === ''} onClick={add}>
        {t('page.attr.dataAdd')}
      </button>
    </div>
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
}: {
  object: AttributeHolder;
  /** Writes the patch of an edit to the object. */
  write: (patch: Record<string, unknown>) => void;
  covered?: ((name: string) => boolean) | undefined;
}) {
  const section = attributeSection(object);
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (!section) return null;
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
      {groupedRows(section.rows.filter((r) => !covered?.(r.name))).map((g) => (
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
      {section.dataAttributes && covered?.('data-*') !== true ? (
        <DataAttributes data={section.data} commit={commit} />
      ) : null}
    </>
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
  children,
}: {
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
          covered={covered}
        />
      </PropertySection>
    </div>
  );
}
