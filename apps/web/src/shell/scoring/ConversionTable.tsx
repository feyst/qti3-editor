import type { DeclTable, TableEntry } from '@qti3-editor/editor';
import { useId } from 'react';
import { CommitInput } from './CommitInput';
import { s } from './useScoring';
import { parseXsBoolean } from '@qti3-editor/qti-model';

const isNumber = (t: string): boolean => t.trim() !== '' && Number.isFinite(Number(t.trim()));

/** Rows from the highest source down: the order in which an interpolation table is read. */
const sorted = (entries: readonly TableEntry[]): TableEntry[] =>
  [...entries].sort((a, b) => Number(b.source) - Number(a.source));

/**
 * The conversion table of an outcome (scoring.md section 4): `qti-interpolation-table` with
 * `qti-interpolation-table-entry` (source-value, include-boundary, target-value; info§5.78,
 * info§7.18). A row is read from the top: the first row whose number is at most the value wins,
 * so *Sort high to low* is offered and a row that can never be used is warned about (the
 * problems of the variable). `include-boundary` is only written when it is `false`. A match table
 * is read and kept as it is (ADR 0014, ADR 0029 section 2.3), not changed here.
 */
export function ConversionTable({
  name,
  table,
  onChange,
}: {
  name: string;
  table: DeclTable | undefined;
  /** The new table; `undefined` removes it. */
  onChange: (next: DeclTable | undefined) => void;
}) {
  const ids = useId();
  const heading = `${ids}-h`;
  if (!table)
    return (
      <section className="qe-sc-convert" aria-labelledby={heading} data-scoring-table>
        <h4 className="qe-sc-h" id={heading}>
          {s('vars.table.title')}
        </h4>
        <p className="qe-sc-help">{s('vars.table.none')}</p>
        <button
          type="button"
          className="qe-btn"
          data-control-id="scoringview.variable.table.add"
          onClick={() => {
            onChange({ kind: 'interpolation', entries: [{ source: '0', target: '0' }] });
          }}
        >
          {s('vars.table.add')}
        </button>
      </section>
    );
  if (table.kind === 'match')
    return (
      <section className="qe-sc-convert" aria-labelledby={heading} data-scoring-table="match">
        <h4 className="qe-sc-h" id={heading}>
          {s('vars.table.matchTitle')}
        </h4>
        <p className="qe-sc-help">{s('vars.table.matchKept')}</p>
        <table className="qe-sc-table" aria-label={s('vars.table.of', { name })}>
          <thead>
            <tr>
              <th scope="col">{s('vars.table.colExactly')}</th>
              <th scope="col">{s('vars.table.colTo')}</th>
            </tr>
          </thead>
          <tbody>
            {table.entries.map((e, i) => (
              <tr key={`${String(i)}-${e.source}`}>
                <td>{e.source}</td>
                <td>{e.target}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {table.defaultValue !== undefined ? (
          <p>{s('vars.table.otherwiseIs', { value: table.defaultValue })}</p>
        ) : null}
      </section>
    );

  const put = (entries: TableEntry[]) => {
    onChange({ ...table, entries });
  };
  const rowChange = (i: number, patch: Partial<TableEntry>) => {
    put(
      table.entries.map((e, j) => {
        if (j !== i) return e;
        const next: TableEntry = { ...e, ...patch };
        if (parseXsBoolean(next.includeBoundary) !== false) delete next.includeBoundary;
        return next;
      }),
    );
  };
  const inOrder = table.entries.every(
    (e, i) => i === 0 || Number(table.entries[i - 1]?.source) >= Number(e.source),
  );
  return (
    <section className="qe-sc-convert" aria-labelledby={heading} data-scoring-table="interpolation">
      <h4 className="qe-sc-h" id={heading}>
        {s('vars.table.title')}
      </h4>
      <p className="qe-sc-help" id={`${ids}-help`}>
        {s('vars.table.help')}
      </p>
      <table
        className="qe-sc-table"
        aria-label={s('vars.table.of', { name })}
        aria-describedby={`${ids}-help`}
      >
        <thead>
          <tr>
            <th scope="col">{s('vars.table.colFrom')}</th>
            <th scope="col">{s('vars.table.colIncl')}</th>
            <th scope="col">{s('vars.table.colTo')}</th>
            <th scope="col">
              <span className="qe-sr">{s('vars.table.colActions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {table.entries.map((e, i) => {
            const n = i + 1;
            return (
              <tr key={i}>
                <td>
                  <CommitInput
                    inputMode="decimal"
                    className="qe-input qe-sc-value"
                    data-control-id="scoringview.variable.table.from"
                    aria-label={s('vars.table.fromOf', { n })}
                    value={e.source}
                    problem={(t) => (isNumber(t) ? null : s('vars.table.notNumber'))}
                    onCommit={(v) => {
                      rowChange(i, { source: v });
                    }}
                  />
                </td>
                <td>
                  <input
                    type="checkbox"
                    className="qe-checkbox"
                    data-control-id="scoringview.variable.table.boundary"
                    aria-label={s('vars.table.inclOf', { n })}
                    checked={parseXsBoolean(e.includeBoundary) !== false}
                    onChange={(ev) => {
                      rowChange(i, { includeBoundary: ev.target.checked ? 'true' : 'false' });
                    }}
                  />
                </td>
                <td>
                  <CommitInput
                    className="qe-input qe-sc-value"
                    data-control-id="scoringview.variable.table.to"
                    aria-label={s('vars.table.toOf', { n })}
                    value={e.target}
                    onCommit={(v) => {
                      rowChange(i, { target: v });
                    }}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="qe-btn"
                    disabled={table.entries.length === 1}
                    onClick={() => {
                      put(table.entries.filter((_, j) => j !== i));
                    }}
                  >
                    {s('vars.table.removeRow', { n })}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="qe-sc-btnrow">
        <button
          type="button"
          className="qe-btn"
          data-control-id="scoringview.variable.table.addRow"
          onClick={() => {
            const last = table.entries[table.entries.length - 1];
            const below = last ? Number(last.source) - 1 : 0;
            put([...table.entries, { source: String(below), target: last?.target ?? '0' }]);
          }}
        >
          {s('vars.table.addRow')}
        </button>
        <button
          type="button"
          className="qe-btn"
          disabled={inOrder}
          onClick={() => {
            put(sorted(table.entries));
          }}
        >
          {s('vars.table.sort')}
        </button>
        <button
          type="button"
          className="qe-btn"
          onClick={() => {
            onChange(undefined);
          }}
        >
          {s('vars.table.remove')}
        </button>
      </div>
      <label className="qe-field">
        <span className="qe-field-label">{s('vars.table.otherwise')}</span>
        <CommitInput
          className="qe-input qe-sc-value"
          data-control-id="scoringview.variable.table.default"
          aria-describedby={`${ids}-otherwise`}
          value={table.defaultValue ?? ''}
          onCommit={(v) => {
            const next: DeclTable = { ...table };
            if (v === '') delete next.defaultValue;
            else next.defaultValue = v;
            onChange(next);
          }}
        />
        <span className="qe-prop-hint" id={`${ids}-otherwise`}>
          {s('vars.table.otherwiseHint')}
        </span>
      </label>
    </section>
  );
}
