import { testOutline } from '@qti3-editor/editor';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { focusSoon } from '../focus';
import type { Doc } from '../store';
import { AddQuestionsDialog } from './AddQuestionsDialog';
import { kindText, selectionText, settingLines, sourceText, timeText, valueText } from './format';
import { useTestStore } from './state';
import { tt } from './texts';
import { useTest } from './useTest';
import './test.css';

const { pathFromKey } = testOutline;

/** Focuses the row with this key once it is rendered. */
export function focusRow(key: string): void {
  // After the next render: before it, the old row may still hold the selection.
  requestAnimationFrame(() => {
    focusSoon(
      () => document.querySelector<HTMLElement>(`[data-test-row="${CSS.escape(key)}"]`),
      () => {
        const row = document.querySelector<HTMLElement>('[data-test-row][tabindex="0"]');
        row?.focus();
        return row !== null && document.activeElement === row;
      },
      10,
    );
  });
}

/**
 * The test as an outline (ADR 0046, design step 8 variant A): a WAI-ARIA treegrid of parts,
 * sections and item refs with the columns Selection and order, Attempts, Time and Points.
 * Inherited attempts are grey with their source. Rows are focused one at a time (row focus).
 */
export function TestView({ doc }: { doc: Doc }) {
  const test = useTest(doc);
  const { state, apply, select, patch, controller } = test;
  const [adding, setAdding] = useState(false);
  const gridRef = useRef<HTMLTableElement>(null);

  const collapsed = useMemo(() => new Set(state?.collapsed ?? []), [state?.collapsed]);
  const rows = useMemo(
    () =>
      state
        ? testOutline.outlineRows(state.doc, {
            show: state.show,
            collapsed,
            itemTitle: test.itemTitle,
            itemPoints: test.itemPoints,
          })
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state?.doc, state?.show, collapsed],
  );
  const testDoc = state?.doc;
  const itemsInTest = useMemo(
    () =>
      testDoc
        ? testOutline
            .outlineRows(testDoc, { show: 'all', collapsed: new Set() })
            .filter((r) => r.kind === 'itemRef').length
        : 0,
    [testDoc],
  );

  // The selection always names a row that is shown.
  const selectedKey =
    state && rows.some((r) => r.key === state.selected) ? state.selected : (rows[0]?.key ?? 'root');
  useEffect(() => {
    if (state && state.selected !== selectedKey) select(selectedKey);
  }, [state, selectedKey, select]);

  if (!state) return null;
  const selected = rows.find((r) => r.key === selectedKey) ?? rows[0];
  const at = pathFromKey(selectedKey);

  const run = (result: testOutline.EditResult) => {
    apply(result);
    focusRow(testOutline.pathKey(result.selected));
  };
  const addSection = () => {
    run(testOutline.addSection(state.doc, at));
  };
  const addPart = () => {
    run(testOutline.addPart(state.doc));
  };
  const moveBy = (direction: testOutline.MoveDirection) => {
    run(testOutline.move(state.doc, at, direction));
  };
  const removeSelected = () => {
    run(testOutline.remove(state.doc, at));
  };
  const setShow = (show: 'all' | 'headings') => {
    patch({ show });
    controller.announce(tt(show === 'all' ? 'showNow.all' : 'showNow.headings'));
    focusRow(selectedKey);
  };
  const toggleSettings = () => {
    const on = !state.showSettings;
    patch({ showSettings: on });
    controller.announce(tt(on ? 'settingsOn' : 'settingsOff'));
  };
  const setExpanded = (key: string, open: boolean) => {
    const next = new Set(collapsed);
    if (open) next.delete(key);
    else next.add(key);
    patch({ collapsed: [...next] });
  };

  const goTo = (index: number) => {
    const row = rows[Math.max(0, Math.min(rows.length - 1, index))];
    if (!row) return;
    select(row.key);
    focusRow(row.key);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const index = rows.findIndex((r) => r.key === selectedKey);
    const row = rows[index];
    if (!row) return;
    const key = e.key;
    const handled = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey) {
      const moves: Record<string, testOutline.MoveDirection> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowRight: 'in',
        ArrowLeft: 'out',
      };
      const direction = moves[key];
      if (direction) {
        handled();
        moveBy(direction);
        return;
      }
      if (e.code === 'Digit1') {
        handled();
        setShow('headings');
        return;
      }
      if (e.code === 'KeyA') {
        handled();
        setShow('all');
        return;
      }
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.code === 'Digit8') {
      handled();
      toggleSettings();
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    switch (key) {
      case 'ArrowDown':
        handled();
        goTo(index + 1);
        break;
      case 'ArrowUp':
        handled();
        goTo(index - 1);
        break;
      case 'Home':
        handled();
        goTo(0);
        break;
      case 'End':
        handled();
        goTo(rows.length - 1);
        break;
      case 'ArrowRight':
        handled();
        if (row.hasChildren && !row.expanded) setExpanded(row.key, true);
        else if (row.hasChildren) goTo(index + 1);
        break;
      case 'ArrowLeft': {
        handled();
        if (row.hasChildren && row.expanded) {
          setExpanded(row.key, false);
          break;
        }
        const parent = rows.findLastIndex((r, i) => i < index && r.level < row.level);
        if (parent >= 0) goTo(parent);
        break;
      }
      case 'Insert':
        handled();
        addSection();
        break;
      case 'Delete':
        handled();
        removeSelected();
        break;
      case 'Enter':
        handled();
        controller.openProperties('properties');
        break;
      default:
        break;
    }
  };

  const sel = selected;
  const canMove = sel !== undefined && sel.kind !== 'test';
  const toolButton = (label: string, onPress: () => void, extra: { disabled?: boolean } = {}) => (
    <button
      type="button"
      className="qe-btn qe-to-btn"
      disabled={extra.disabled}
      onClick={onPress}
      data-test-action={label}
    >
      {label}
    </button>
  );

  return (
    <div className="qe-to" data-test-view>
      <div className="qe-to-bar" role="group" aria-label={tt('toolbar')}>
        {toolButton(tt('addPart'), addPart)}
        {toolButton(tt('addSection'), addSection)}
        {toolButton(tt('addQuestions'), () => {
          setAdding(true);
        })}
        <span className="qe-to-sep" aria-hidden="true" />
        {toolButton(
          tt('moveUp'),
          () => {
            moveBy('up');
          },
          { disabled: !canMove },
        )}
        {toolButton(
          tt('moveDown'),
          () => {
            moveBy('down');
          },
          { disabled: !canMove },
        )}
        {toolButton(
          tt('moveIn'),
          () => {
            moveBy('in');
          },
          { disabled: !canMove || sel.kind === 'part' },
        )}
        {toolButton(
          tt('moveOut'),
          () => {
            moveBy('out');
          },
          { disabled: !canMove || sel.kind === 'part' },
        )}
        {toolButton(tt('delete'), removeSelected, { disabled: !canMove })}
        <span className="qe-to-sep" aria-hidden="true" />
        <label className="qe-to-show">
          <span>{tt('show')}</span>
          <select
            className="qe-input"
            value={state.show}
            onChange={(e) => {
              setShow(e.target.value === 'headings' ? 'headings' : 'all');
            }}
          >
            <option value="all">{tt('show.all')}</option>
            <option value="headings">{tt('show.headings')}</option>
          </select>
        </label>
        <button
          type="button"
          className="qe-btn qe-to-btn"
          aria-pressed={state.showSettings}
          aria-keyshortcuts="Control+Shift+8"
          onClick={toggleSettings}
        >
          {tt('showSettings')}
        </button>
      </div>

      <div className="qe-to-scroll">
        <table
          ref={gridRef}
          className="qe-to-grid"
          role="treegrid"
          aria-label={tt('outline')}
          aria-describedby="qe-to-keys"
          onKeyDown={onKeyDown}
        >
          <colgroup>
            <col />
            <col className="qe-to-c-sel" />
            <col className="qe-to-c-att" />
            <col className="qe-to-c-time" />
            <col className="qe-to-c-pts" />
          </colgroup>
          <thead>
            <tr role="row">
              <th role="columnheader" scope="col">
                {tt('col.node')}
              </th>
              <th role="columnheader" scope="col">
                {tt('col.selection')}
              </th>
              <th role="columnheader" scope="col">
                {tt('col.attempts')}
              </th>
              <th role="columnheader" scope="col">
                {tt('col.time')}
              </th>
              <th role="columnheader" scope="col" className="qe-to-num">
                {tt('col.points')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isSel = row.key === selectedKey;
              const selText = selectionText(row, itemsInTest);
              const time = timeText(row.time);
              const att = row.attempts;
              const lines = state.showSettings ? settingLines(row) : [];
              const label = [
                tt('rowLabel', { kind: kindText(row.kind), title: row.title }),
                row.kind === 'itemRef' ? row.identifier : '',
                selText,
                att
                  ? tt('rowAttempts', {
                      value: valueText('max-attempts', att.value),
                      source: sourceText(att),
                    })
                  : '',
                time ? tt('rowTime', { value: time }) : '',
                row.points !== null ? tt('rowPoints', { points: row.points }) : '',
                ...lines,
              ]
                .filter(Boolean)
                .join('. ');
              return (
                <tr
                  key={row.key}
                  role="row"
                  aria-level={row.level}
                  aria-expanded={row.hasChildren ? row.expanded : undefined}
                  aria-selected={isSel}
                  aria-label={label}
                  tabIndex={isSel ? 0 : -1}
                  data-test-row={row.key}
                  data-field-id={`test-row-${row.key}`}
                  data-kind={row.kind}
                  className="qe-to-row"
                  onClick={() => {
                    select(row.key);
                  }}
                  onDoubleClick={() => {
                    controller.openProperties('properties');
                  }}
                >
                  <td role="gridcell">
                    <div
                      className="qe-to-name"
                      style={{ paddingInlineStart: `calc(${String(row.level - 1)} * 1.25rem)` }}
                    >
                      <span
                        className="qe-to-twisty"
                        aria-hidden="true"
                        onClick={(e) => {
                          if (!row.hasChildren) return;
                          e.stopPropagation();
                          setExpanded(row.key, !row.expanded);
                        }}
                      >
                        {row.hasChildren ? (row.expanded ? '▾' : '▸') : ''}
                      </span>
                      <span className="qe-to-kind">{kindText(row.kind)}</span>
                      <span className="qe-to-title">{row.title}</span>
                      {row.kind === 'itemRef' ? (
                        <code className="qe-to-id">{row.identifier}</code>
                      ) : null}
                    </div>
                    {lines.length ? (
                      <ul
                        className="qe-to-settings"
                        style={{
                          paddingInlineStart: `calc(${String(row.level - 1)} * 1.25rem + 2.5rem)`,
                        }}
                      >
                        {lines.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    ) : null}
                  </td>
                  <td role="gridcell">{selText}</td>
                  <td role="gridcell" className={att?.own ? 'qe-to-own' : 'qe-to-inh'}>
                    {att ? (
                      <>
                        <span>{valueText('max-attempts', att.value)}</span>
                        {att.own ? null : <span className="qe-to-src">{sourceText(att)}</span>}
                      </>
                    ) : null}
                  </td>
                  <td role="gridcell">{time}</td>
                  <td role="gridcell" className="qe-to-num">
                    {row.points ?? (row.kind === 'itemRef' ? tt('points.unknown') : '')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="qe-to-keys" id="qe-to-keys">
          {tt('keys')}
        </p>
      </div>
      {adding ? (
        <AddQuestionsDialog
          doc={doc}
          at={at}
          onClose={() => {
            setAdding(false);
            focusRow(useTestStore.getState().docs[doc.id]?.selected ?? selectedKey);
          }}
        />
      ) : null}
    </div>
  );
}
