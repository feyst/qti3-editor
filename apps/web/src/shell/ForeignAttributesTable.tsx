import type { ExtraSetting } from '@qti3-editor/editor';

/** The words of one table of settings from another namespace; the owner brings its own texts. */
export interface ForeignAttributesTexts {
  caption: string;
  ns: string;
  name: string;
  value: string;
  actions: string;
  remove: string;
  add: string;
  nsOf: (n: number) => string;
  nameOf: (n: number) => string;
  valueOf: (n: number) => string;
  removeOf: (n: number) => string;
}

/**
 * Settings from another namespace (`@{##other}*`) as a table: Namespace, Name, Value per row, with
 * Remove and Add. One component for the custom operator dialog and for Properties of a custom
 * interaction; each keeps its own control ids and texts. A new namespace gets its prefix from the
 * writer, so the row has no prefix to type.
 */
export function ForeignAttributesTable({
  rows,
  onChange,
  texts,
  controlIds,
  tableProps,
  rowProp,
  problem,
  problemId,
  firstNsId,
  className = 'qe-sc-table',
  problemClass = 'qe-sc-problem',
  srClass = 'qe-sc-sr',
}: {
  rows: readonly ExtraSetting[];
  onChange: (rows: ExtraSetting[]) => void;
  texts: ForeignAttributesTexts;
  controlIds: { ns: string; name: string; value: string; add: string; remove?: string };
  /** Extra attributes of the `table` (a data attribute the owner's tests look for). */
  tableProps?: Record<string, string | true>;
  /** Name of the data attribute holding the 1-based row number. */
  rowProp?: string;
  problem?: string | undefined;
  problemId?: string;
  /** Id for the namespace input of the first row (the owner focuses it on an error). */
  firstNsId?: (i: number) => string;
  className?: string;
  problemClass?: string;
  srClass?: string;
}) {
  const change = (i: number, patch: Partial<ExtraSetting>) => {
    onChange(rows.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  };
  return (
    <>
      <table className={className} {...tableProps}>
        <caption>{texts.caption}</caption>
        <thead>
          <tr>
            <th scope="col">{texts.ns}</th>
            <th scope="col">{texts.name}</th>
            <th scope="col">{texts.value}</th>
            <th scope="col">
              <span className={srClass}>{texts.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e, i) => {
            const n = i + 1;
            return (
              <tr key={i} {...(rowProp ? { [rowProp]: String(n) } : {})}>
                <td>
                  <input
                    {...(firstNsId ? { id: firstNsId(i) } : {})}
                    className="qe-input"
                    type="text"
                    spellCheck={false}
                    value={e.ns}
                    placeholder={e.ns === '' && e.prefix ? `${e.prefix}:` : undefined}
                    data-control-id={controlIds.ns}
                    aria-label={texts.nsOf(n)}
                    aria-invalid={problem ? true : undefined}
                    aria-describedby={problem && problemId ? problemId : undefined}
                    onChange={(ev) => {
                      // Another namespace needs its own prefix: the writer picks one.
                      change(i, { ns: ev.target.value, prefix: '' });
                    }}
                  />
                </td>
                <td>
                  <input
                    className="qe-input"
                    type="text"
                    spellCheck={false}
                    value={e.name}
                    data-control-id={controlIds.name}
                    aria-label={texts.nameOf(n)}
                    onChange={(ev) => {
                      change(i, { name: ev.target.value });
                    }}
                  />
                </td>
                <td>
                  <input
                    className="qe-input"
                    type="text"
                    spellCheck={false}
                    value={e.value}
                    data-control-id={controlIds.value}
                    aria-label={texts.valueOf(n)}
                    onChange={(ev) => {
                      change(i, { value: ev.target.value });
                    }}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="qe-btn"
                    aria-label={texts.removeOf(n)}
                    {...(controlIds.remove ? { 'data-control-id': controlIds.remove } : {})}
                    onClick={() => {
                      onChange(rows.filter((_, j) => j !== i));
                    }}
                  >
                    {texts.remove}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {problem ? (
        <p id={problemId} className={problemClass}>
          {problem}
        </p>
      ) : null}
      <button
        type="button"
        className="qe-btn"
        data-control-id={controlIds.add}
        onClick={() => {
          onChange([...rows, { ns: '', prefix: '', name: '', value: '' }]);
        }}
      >
        {texts.add}
      </button>
    </>
  );
}
