import type { ControlId } from '../controls';
import { editorT } from '../editorTexts';
import { AddButton, DeleteButton, List, ListRow } from '../panel/lists';

/** One `data-*` attribute as the person edits it. */
export interface DataPair {
  name: string;
  value: string;
}

export const pairsOf = (data: Record<string, string>): DataPair[] =>
  Object.entries(data).map(([name, value]) => ({ name, value }));

const NAME = /^data-[A-Za-z0-9_.-]+$/;

/** The attributes of the pairs, or the first problem: a name that is not `data-…`, or twice. */
export function dataOfPairs(
  pairs: readonly DataPair[],
): { data: Record<string, string> } | { error: 'name' | 'twice' } {
  const data: Record<string, string> = {};
  for (const p of pairs) {
    const name = p.name.trim();
    if (name === '' && p.value === '') continue;
    if (!NAME.test(name)) return { error: 'name' };
    if (name in data) return { error: 'twice' };
    data[name] = p.value;
  }
  return { data };
}

type Which = 'data' | 'contentData';

/**
 * A free list of `data-*` attributes (ADR 0014 nr. 7): the name and the value of each, one row
 * per attribute. `data` is on the language version (`qti-card-entry`), `contentData` on its text
 * (`qti-html-content`); the editor does not know what they mean and writes them as given.
 */
export function DataList({
  which,
  pairs,
  onChange,
  n,
}: {
  which: Which;
  pairs: readonly DataPair[];
  onChange: (next: DataPair[]) => void;
  /** The number of the language row, for the accessible names. */
  n: number;
}) {
  const id = (part: 'Name' | 'Value' | 'Add' | 'Remove') =>
    `catalog.translate.${which}${part}` as ControlId;
  const key = which === 'data' ? 'entry' : 'text';
  return (
    <fieldset className="qe-a11y-dgroup">
      <legend>{editorT(`a11y.catalog.data.${key}.legend`, { n })}</legend>
      <List label={editorT(`a11y.catalog.data.${key}.legend`, { n })}>
        {pairs.map((p, i) => (
          <ListRow className="qe-a11y-drow" key={i}>
            <input
              type="text"
              className="qe-input"
              data-control-id={id('Name')}
              aria-label={editorT('a11y.catalog.data.name', { n: i + 1 })}
              value={p.name}
              placeholder="data-"
              onChange={(e) => {
                onChange(pairs.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)));
              }}
            />
            <input
              type="text"
              className="qe-input"
              data-control-id={id('Value')}
              aria-label={editorT('a11y.catalog.data.value', { n: i + 1 })}
              value={p.value}
              onChange={(e) => {
                onChange(pairs.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)));
              }}
            />
            <DeleteButton
              name={editorT('props.list.delete.dataSetting', { n: i + 1 })}
              label={editorT('props.list.delete.dataSetting', { n: i + 1 })}
              deleted={editorT('props.list.deleted.dataSetting', { n: i + 1 })}
              controlId={id('Remove')}
              className="qe-btn qe-a11y-btn"
              onDelete={() => {
                onChange(pairs.filter((_, k) => k !== i));
              }}
            />
          </ListRow>
        ))}
        <AddButton
          label={editorT('props.list.add.dataSetting')}
          added={editorT('props.list.added.dataSetting')}
          controlId={id('Add')}
          onAdd={() => {
            onChange([...pairs, { name: 'data-', value: '' }]);
            return true;
          }}
        />
      </List>
    </fieldset>
  );
}
