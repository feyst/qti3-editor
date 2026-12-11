import { useEffect, useRef, useState } from 'react';
import { cp } from '@qti3-editor/qti-model';
import type { ControlId } from '../../controls';
import type { LabelOwner, PackageEdit } from '../editApi';
import { SelectField, TextField } from './fields';
import { LIST, type ListField, type ListSpec } from './listSpecs';
import { ownerId, writeLom } from './model';
import { lt, valueWord, type LabelTextKey } from './texts';

/**
 * A line of *More lines* that is a list of structures (`listSpecs.ts`): each row is one structure
 * (one contributor, one remark…) with its parts as fields, *Remove this one* takes it away and *Add
 * another* adds an empty row. An empty row is not written; a row whose fields are all cleared stays
 * on the screen as an empty row until the line is removed. What the model keeps beyond what a row
 * shows is not touched (ADR 0013).
 */
export function ListLine({
  lineKey,
  label,
  owner,
  fields,
  content,
  view,
  other,
  edit,
  uid,
  onRemoved,
  onChanged,
}: {
  lineKey: string;
  /** The name of the line, as a text key. */
  label: LabelTextKey;
  owner: LabelOwner;
  fields: cp.LomFields;
  content: string;
  view: string;
  other: boolean;
  edit: PackageEdit;
  uid: string;
  /** The last row was removed: the line goes. */
  onRemoved: () => void;
  onChanged: (announcement: string) => void;
}) {
  const spec = LIST[lineKey] as ListSpec;
  const items = spec.items(fields);
  // The rows on the screen, drafts included: a row that cannot be written yet (an identifier
  // without a number) stays here until it can. The model holds what can be written.
  const [rows, setRows] = useState<readonly object[]>(() =>
    items.length > 0 ? items : [spec.blank()],
  );
  const itemsJson = JSON.stringify(items);
  const seen = useRef(itemsJson);
  const mine = useRef(false);
  useEffect(() => {
    if (itemsJson === seen.current) return;
    seen.current = itemsJson;
    if (mine.current) {
      mine.current = false;
      return;
    }
    // changed from elsewhere (undo, another view): follow it
    setRows(items.length > 0 ? items : [spec.blank()]);
  }, [itemsJson, items, spec]);
  const id = ownerId(owner);
  const name = lt(label);

  const write = (next: readonly object[]) => {
    setRows(next);
    const patch = {
      [spec.field]: next.flatMap((i) => spec.ready(i) ?? []),
    } as cp.LomPatch;
    mine.current = true;
    const changed = edit((p) => {
      writeLom(p, owner, patch, view);
    }, `label.line.${lineKey}:${id}`);
    if (!changed) mine.current = false;
  };

  const commit = (row: number, field: string, value: string) => {
    const base = rows[row] as object;
    const key = spec.keyOf(base, content, view, other);
    write(rows.map((it, i) => (i === row ? spec.set(it, field, value, key) : it)));
  };

  const changeRow = (row: number, change: (item: object) => object) => {
    write(rows.map((it, i) => (i === row ? change(it) : it)));
  };

  const remove = (row: number) => {
    const next = rows.filter((_, i) => i !== row);
    write(next);
    if (next.length === 0) onRemoved();
    else onChanged(lt('more.removed'));
  };

  return (
    <div className="qe-label-line">
      <div className="qe-label-linehead">
        <b>{name}</b>
        <button
          type="button"
          className="qe-btn qe-label-quiet"
          data-control-id={`label.line.${lineKey}.remove`}
          aria-label={lt('more.removeLine', { line: name })}
          onClick={() => {
            write([]);
            onRemoved();
          }}
        >
          {lt('more.remove')}
        </button>
      </div>
      {rows.map((_, row) => (
        <fieldset className="qe-label-goal" key={row}>
          <legend>{lt('list.rowOf', { line: name, n: row + 1 })}</legend>
          {spec.parts
            ? Array.from({ length: spec.parts.count(rows[row] as object) }, (_, part) => (
                <fieldset className="qe-label-part" key={part}>
                  <legend>{lt('list.partOf', { n: part + 1 })}</legend>
                  {spec.fields.map((f) => (
                    <FieldOf
                      key={f.name}
                      lineKey={lineKey}
                      field={f}
                      value={(spec.parts as NonNullable<ListSpec['parts']>).get(
                        rows[row] as object,
                        part,
                        f.name,
                      )}
                      domId={`${uid}-${lineKey}-${String(row)}-${String(part)}-${f.name}`}
                      commit={(v) => {
                        changeRow(row, (it) =>
                          (spec.parts as NonNullable<ListSpec['parts']>).set(it, part, f.name, v),
                        );
                      }}
                    />
                  ))}
                  {spec.parts && spec.parts.count(rows[row] as object) > 1 ? (
                    <div className="qe-label-bar">
                      <button
                        type="button"
                        className="qe-btn qe-label-quiet"
                        data-control-id={`label.line.${lineKey}.removePart`}
                        aria-label={lt('list.removePartOf', {
                          part: lt('list.partOf', { n: part + 1 }),
                        })}
                        onClick={() => {
                          changeRow(row, (it) =>
                            (spec.parts as NonNullable<ListSpec['parts']>).remove(it, part),
                          );
                          onChanged(lt('more.removed'));
                        }}
                      >
                        {lt('list.removePart')}
                      </button>
                    </div>
                  ) : null}
                </fieldset>
              ))
            : spec.fields.map((f) => (
                <FieldOf
                  key={f.name}
                  lineKey={lineKey}
                  field={f}
                  value={spec.get(
                    rows[row] as object,
                    f.name,
                    spec.keyOf(rows[row] as object, content, view, other),
                  )}
                  domId={`${uid}-${lineKey}-${String(row)}-${f.name}`}
                  commit={(v) => {
                    commit(row, f.name, v);
                  }}
                />
              ))}
          {spec.parts ? (
            <div className="qe-label-bar">
              <button
                type="button"
                className="qe-btn"
                data-control-id={`label.line.${lineKey}.addPart`}
                onClick={() => {
                  changeRow(row, (it) => (spec.parts as NonNullable<ListSpec['parts']>).add(it));
                  onChanged(lt('list.partAdded'));
                }}
              >
                {lt('list.addPart')}
              </button>
            </div>
          ) : null}
          <div className="qe-label-bar">
            <button
              type="button"
              className="qe-btn qe-label-quiet"
              data-control-id={`label.line.${lineKey}.remove`}
              aria-label={lt('list.removeRow', {
                row: lt('list.rowOf', { line: name, n: row + 1 }),
              })}
              onClick={() => {
                remove(row);
              }}
            >
              {lt('list.remove')}
            </button>
          </div>
        </fieldset>
      ))}
      <div className="qe-label-bar">
        <button
          type="button"
          className="qe-btn"
          data-control-id={`label.line.${lineKey}.add`}
          onClick={() => {
            setRows([...rows, spec.blank()]);
            onChanged(lt('more.added', { line: name }));
          }}
        >
          {lt('list.add')}
        </button>
      </div>
    </div>
  );
}

function FieldOf({
  lineKey,
  field,
  value,
  domId,
  commit,
}: {
  lineKey: string;
  field: ListField;
  value: string;
  domId: string;
  commit: (value: string) => void;
}) {
  const id = `label.line.${lineKey}.${field.name}` as ControlId;
  const label = lt(`line.${lineKey}.${field.name}` as LabelTextKey);
  if (field.kind === 'vocab' && field.vocab) {
    const words = cp.LOM_VOCABULARIES[field.vocab] as readonly string[];
    return (
      <SelectField
        id={id}
        label={label}
        value={value}
        options={[
          ['', lt('more.choose')],
          ...(value !== '' && !words.includes(value) ? ([[value, value]] as const) : []),
          ...words.map((v): readonly [string, string] => [v, valueWord(v)]),
        ]}
        commit={commit}
      />
    );
  }
  return (
    <TextField
      id={id}
      domId={domId}
      label={label}
      value={value}
      {...(field.hint ? { hint: lt(field.hint) } : {})}
      commit={(v) => {
        commit(v);
        return undefined;
      }}
    />
  );
}
