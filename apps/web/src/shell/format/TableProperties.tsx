import {
  COLUMN_WIDTHS,
  TABLE_SCOPES,
  captionIsPlain,
  captionOf,
  hasBorders,
  colgroupsOf,
  gridOf,
  hasHeaderColumn,
  hasFooterRow,
  hasHeaderRow,
  tableHere,
  withColumnWidth,
  type ColGroupModel,
} from '@qti3-editor/editor';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { ControlId } from '../controls';
import { editorT } from '../editorTexts';
import { CommitTextRow, Row, type Selected } from '../propsParts';

type Editor = Selected['editor'];

/** The scope row is the one control of `th/@scope`: the id of the own-attribute row of a header cell. */
const SCOPE_ID = 'page.own.th.scope' as ControlId;

/**
 * Properties › Table (`table`, `caption`, `thead`, `th/@scope`; info§5.142.2, §5.142.5, §5.140.2, §5.32, vocab§2.8): the header row on or
 * off, the caption, and the `scope` of the header cell the cursor is in. Rows and columns are
 * changed in Format › Table and the block menu. Shown for any selection inside a table.
 */
export function TableProperties({ sel }: { sel: Selected }) {
  const { editor } = sel;
  const here = tableHere(editor.view.state);
  if (!here) return null;
  const headerCheck = editor.can('table.setHeader');
  const cell = here.cell?.node;
  const isHeaderCell = cell?.type.name === 'table_header';
  const scope = isHeaderCell ? ((cell.attrs['scope'] as string | null) ?? '') : '';
  return (
    <div role="group" aria-label={editorT('page.props.table.title')} data-table-properties>
      <h4 className="qe-prop-group">{editorT('page.props.table.title')}</h4>
      <Row
        id="page.table.header"
        label={editorT('page.props.table.header')}
        extra={headerCheck.ok ? { hint: editorT('page.props.table.headerHint') } : {}}
      >
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={hasHeaderRow(here.table)}
            aria-disabled={headerCheck.ok ? undefined : true}
            onChange={(e) => {
              if (!headerCheck.ok) return;
              editor.run('table.setHeader', { on: e.target.checked });
            }}
          />
        )}
      </Row>
      {headerCheck.ok ? null : (
        <p className="qe-hint" role="note">
          {editorT(headerCheck.reasonKey)}
        </p>
      )}
      <Row
        id="page.table.footer"
        label={editorT('page.props.table.footer')}
        extra={{ hint: editorT('page.props.table.footerHint') }}
      >
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={hasFooterRow(here.table)}
            onChange={(e) => {
              editor.run('table.setFooter', { on: e.target.checked });
            }}
          />
        )}
      </Row>
      <Row
        id="page.table.bordered"
        label={editorT('page.props.table.bordered')}
        extra={{ hint: editorT('page.props.table.borderedHint') }}
      >
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={hasBorders(here.table)}
            onChange={(e) => {
              editor.run('table.setBorders', { on: e.target.checked });
            }}
          />
        )}
      </Row>
      {captionIsPlain(here.table) ? (
        <CommitTextRow
          key={`caption-${String(here.pos)}-${captionOf(here.table)}`}
          id="page.table.caption"
          label={editorT('page.props.table.caption')}
          value={captionOf(here.table)}
          onChange={(v) => {
            editor.run('table.setCaption', { text: v });
          }}
          hint={editorT('page.props.table.captionHint')}
        />
      ) : (
        <Row
          id="page.table.caption"
          label={editorT('page.props.table.caption')}
          extra={{ hint: editorT('page.props.table.captionRich') }}
        >
          {(f) => (
            <input
              {...f}
              type="text"
              className="qe-input"
              readOnly
              aria-readonly="true"
              value={captionOf(here.table)}
            />
          )}
        </Row>
      )}
      {isHeaderCell ? (
        <Row id={SCOPE_ID} label={editorT('page.props.table.scope')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={scope}
              onChange={(e) => {
                editor.run('table.setScope', { scope: e.target.value });
              }}
            >
              <option value="">{editorT('page.props.table.scope.none')}</option>
              {TABLE_SCOPES.map((s) => (
                <option key={s} value={s}>
                  {editorT(`page.props.table.scope.${s}`)}
                </option>
              ))}
            </select>
          )}
        </Row>
      ) : null}
      {here.cell ? <CellProperties editor={editor} /> : null}
      <ColumnGroups editor={editor} table={here.table} />
    </div>
  );
}

const asId = (id: string) => id as ControlId;

/** Merge, split and the spans of the cell the cursor is in, and the header column. */
function CellProperties({ editor }: { editor: Editor }) {
  const here = tableHere(editor.view.state);
  if (!here?.cell) return null;
  const grid = gridOf(here.table, here.pos);
  const origin = grid.cells.find((c) => c.pos === here.cell?.pos);
  if (!origin) return null;
  const kind = here.cell.node.type.name === 'table_header' ? 'th' : 'td';
  const action = (
    id: string,
    command: 'table.merge' | 'table.mergeRight' | 'table.mergeBelow' | 'table.split',
  ) => {
    const check = editor.can(command);
    return (
      <div className="qe-prop-row">
        <button
          type="button"
          className="qe-btn"
          data-control-id={id}
          aria-disabled={check.ok ? undefined : true}
          onClick={() => {
            editor.run(command);
          }}
        >
          {editorT(`page.props.table.${id.slice('page.table.'.length)}`)}
        </button>
        {check.ok ? null : (
          <p className="qe-hint" role="note">
            {editorT(check.reasonKey)}
          </p>
        )}
      </div>
    );
  };
  const spanRow = (name: 'colspan' | 'rowspan') => (
    <CommitTextRow
      key={`${name}-${String(origin.pos)}-${String(origin[name])}`}
      id={asId(`page.table.${kind}.${name}`)}
      label={editorT(`page.props.table.${name}`)}
      value={String(origin[name])}
      onChange={(v) => {
        editor.run('table.setSpan', { [name]: v });
      }}
    />
  );
  const headerColumn = editor.can('table.setHeaderColumn');
  return (
    <div role="group" aria-label={editorT('page.props.table.cell')} data-table-cell-properties>
      <h4 className="qe-prop-group">{editorT('page.props.table.cell')}</h4>
      {spanRow('colspan')}
      {spanRow('rowspan')}
      <p className="qe-hint" role="note">
        {editorT('page.props.table.spanHint')}
      </p>
      {action('page.table.merge', 'table.merge')}
      {action('page.table.mergeRight', 'table.mergeRight')}
      {action('page.table.mergeBelow', 'table.mergeBelow')}
      {action('page.table.split', 'table.split')}
      <Row
        id="page.table.headerColumn"
        label={editorT('page.props.table.headerColumn')}
        extra={{ hint: editorT('page.props.table.headerColumnHint') }}
      >
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={hasHeaderColumn(here.table, here.pos)}
            aria-disabled={headerColumn.ok ? undefined : true}
            onChange={(e) => {
              if (headerColumn.ok) editor.run('table.setHeaderColumn', { on: e.target.checked });
            }}
          />
        )}
      </Row>
    </div>
  );
}

const toArgs = (groups: readonly ColGroupModel[]) =>
  groups.map((g) => ({
    span: g.span,
    cols: [...g.cols],
    classes: [...g.classes],
    colClasses: g.colClasses.map((c) => [...c]),
  }));

const widthOf = (classes: readonly string[]) =>
  classes.find((c) => COLUMN_WIDTHS.some((w) => w.token === c)) ?? '';

function WidthRow({
  id,
  label,
  classes,
  onPick,
}: {
  id: ControlId;
  label: string;
  classes: readonly string[];
  onPick: (token: string) => void;
}) {
  return (
    <Row id={id} label={label}>
      {(f) => (
        <select
          {...f}
          className="qe-input"
          value={widthOf(classes)}
          onChange={(e) => {
            onPick(e.target.value);
          }}
        >
          <option value="">{editorT('page.props.table.width.none')}</option>
          {COLUMN_WIDTHS.map((w) => (
            <option key={w.token} value={w.token}>
              {w.name}
            </option>
          ))}
        </select>
      )}
    </Row>
  );
}

/** `colgroup` and `col` with their `span` (the standard has no width for a column). */
function ColumnGroups({ editor, table }: { editor: Editor; table: PMNode }) {
  const groups = colgroupsOf(table);
  const set = (next: readonly ColGroupModel[]) => {
    editor.run('table.setColgroups', { groups: toArgs(next) });
  };
  const change = (i: number, g: ColGroupModel) => {
    set(groups.map((x, j) => (j === i ? g : x)));
  };
  const small = (v: string) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 ? n : 1;
  };
  return (
    <div role="group" aria-label={editorT('page.props.table.columns')} data-table-colgroups>
      <h4 className="qe-prop-group">{editorT('page.props.table.columns')}</h4>
      <p className="qe-hint" role="note">
        {editorT('page.props.table.colgroupHint')}
      </p>
      {groups.map((g, i) => (
        <div
          key={i}
          role="group"
          aria-label={editorT('page.props.table.colgroup', { n: i + 1 })}
          data-colgroup={i + 1}
        >
          <h5 className="qe-prop-group">{editorT('page.props.table.colgroup', { n: i + 1 })}</h5>
          {g.cols.length === 0 ? (
            <>
              <CommitTextRow
                key={`span-${String(i)}-${String(g.span)}`}
                id="page.table.colgroup.span"
                label={editorT('page.props.table.colgroupSpan')}
                value={String(g.span)}
                onChange={(v) => {
                  change(i, { ...g, span: small(v), cols: [], colClasses: [] });
                }}
              />
              <WidthRow
                id={asId('page.table.colgroup.width')}
                label={editorT('page.props.table.width')}
                classes={g.classes}
                onPick={(token) => {
                  change(i, { ...g, classes: withColumnWidth(g.classes, token) });
                }}
              />
              <button
                type="button"
                className="qe-btn"
                data-control-id="page.table.col.add"
                onClick={() => {
                  change(i, {
                    ...g,
                    cols: Array.from({ length: g.span }, () => 1),
                    colClasses: Array.from({ length: g.span }, () => []),
                  });
                }}
              >
                {editorT('page.props.table.colAdd')}
              </button>
            </>
          ) : (
            <>
              {g.cols.map((n, k) => (
                <div key={k} data-col={k + 1}>
                  <CommitTextRow
                    key={`col-${String(i)}-${String(k)}-${String(n)}`}
                    id="page.table.col.span"
                    label={editorT('page.props.table.colSpan', { n: k + 1 })}
                    value={String(n)}
                    onChange={(v) => {
                      change(i, {
                        ...g,
                        cols: g.cols.map((x, j) => (j === k ? small(v) : x)),
                      });
                    }}
                  />
                  <WidthRow
                    id={asId('page.table.col.width')}
                    label={editorT('page.props.table.colWidth', { n: k + 1 })}
                    classes={g.colClasses[k] ?? []}
                    onPick={(token) => {
                      change(i, {
                        ...g,
                        colClasses: g.cols.map((_, j) =>
                          j === k
                            ? withColumnWidth(g.colClasses[j] ?? [], token)
                            : (g.colClasses[j] ?? []),
                        ),
                      });
                    }}
                  />
                  <button
                    type="button"
                    className="qe-btn"
                    data-control-id="page.table.col.remove"
                    onClick={() => {
                      change(i, {
                        ...g,
                        cols: g.cols.filter((_, j) => j !== k),
                        colClasses: g.colClasses.filter((_, j) => j !== k),
                      });
                    }}
                  >
                    {editorT('page.props.table.colRemove', { n: k + 1 })}
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="qe-btn"
                data-control-id="page.table.col.add"
                onClick={() => {
                  change(i, { ...g, cols: [...g.cols, 1], colClasses: [...g.colClasses, []] });
                }}
              >
                {editorT('page.props.table.colAddMore')}
              </button>
            </>
          )}
          <button
            type="button"
            className="qe-btn"
            data-control-id="page.table.colgroup.remove"
            onClick={() => {
              set(groups.filter((_, j) => j !== i));
            }}
          >
            {editorT('page.props.table.colgroupRemove')}
          </button>
        </div>
      ))}
      <button
        type="button"
        className="qe-btn"
        data-control-id="page.table.colgroup.add"
        onClick={() => {
          set([...groups, { span: 1, cols: [], classes: [], colClasses: [] }]);
        }}
      >
        {editorT('page.props.table.colgroupAdd')}
      </button>
    </div>
  );
}
