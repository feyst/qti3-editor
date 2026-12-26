import { inlineKey, startX } from '@qti3-editor/ui';
import { quoted, testOutline } from '@qti3-editor/editor';
import { useViewHandler, type OutlineCommand } from '../viewHandlers';
import { isElement, type XmlElement } from '@qti3-editor/qti-model';
import { OverflowToolbar, PointMenu, useRegion, type PointMenuItem } from '@qti3-editor/ui';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { focusSoon } from '../focus';
import { editorT } from '../editorTexts';
import { canPasteIntoList, pasteIntoPackage } from '../package/listClipboard';
import { TestPasteRegistration } from './pasteInTest';
import { useShell, useShellState } from '../context';
import type { Doc } from '../store';
import { AddQuestionsDialog } from './AddQuestionsDialog';
import {
  decisionOf,
  decisionText,
  kindText,
  namedText,
  linksSummaryOf,
  plainTitle,
  ruleSentence,
  selectionText,
  settingLines,
  skipsText,
  sourceText,
  timeText,
  valueText,
} from './format';
import { OwnRuleDialog } from './OwnRuleDialog';
import { outlineToolbarEntries, reasonFor } from './outlineToolbar';
import { RuleDialog } from './RuleDialog';
import { focusOwnRow, RulesSheet } from './RulesSheet';
import { ScoreSheet } from './ScoreSheet';
import { SectionFileDialog } from './SectionFileDialog';
import { ItemLinksDialog } from './ItemLinksDialog';
import { StylesheetsDialog } from './StylesheetsDialog';
import { TestNotes } from './TestNotes';
import { TextPlane } from './TextPlane';
import { openTextPlane, type TestSheet } from './state';
import { useTestStore } from './state';
import { openTestPreview } from './previewState';
import { tt, type TestTextKey } from './texts';
import { useTest } from './useTest';
import './test.css';

const { pathFromKey } = testOutline;
const SHEETS: readonly TestSheet[] = ['outline', 'score', 'rules'];

/**
 * Focuses the row with this key once it is rendered. A closing dialog gives the focus back to
 * its opener a few frames later (React Aria), so the row keeps it for a few frames more.
 */
export function focusRow(key: string, afterDialog = false): void {
  const find = () =>
    document.querySelector<HTMLElement>(`[data-test-row="${CSS.escape(key)}"]`) ?? null;
  let hold = afterDialog ? 8 : 0;
  const keep = () => {
    const row = find();
    // Only take the focus back from the dialog's opener (or nowhere), never from where the user went.
    const active = document.activeElement;
    const stolen = !active || active === document.body || active.closest('[data-test-action]');
    if (row && active !== row && stolen) row.focus();
    if (hold-- > 0) requestAnimationFrame(keep);
  };
  requestAnimationFrame(() => {
    focusSoon(
      () => {
        const row = find();
        if (row && hold > 0) requestAnimationFrame(keep);
        // The author may have moved on in the frames since (Enter on a row goes to Properties): a
        // late focus on the row would take them back. It only takes the focus from nowhere, from the
        // test view itself or from a dialog that is closing.
        const active = document.activeElement;
        const mine =
          !active ||
          active === document.body ||
          active.closest('[data-test-view], [role="dialog"], [role="alertdialog"]') !== null;
        return row && !mine && active instanceof HTMLElement ? active : row;
      },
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
  const docs = useShellState((st) => st.docs);
  /** The item ref of an Outline row: in the test, or in its section file (`key` is `ref:sub`). */
  const itemRefOfRow = (row: testOutline.OutlineRow): XmlElement | undefined => {
    if (row.inFile === null)
      return test.state ? testOutline.elementAt(test.state.doc, row.path) : undefined;
    let at: XmlElement | undefined = test.sectionFile(row.inFile);
    const sub = row.key.slice(row.key.indexOf(':') + 1);
    for (const i of sub ? sub.split('.').map(Number) : []) {
      const next = at?.children[i];
      at = next && isElement(next) ? next : undefined;
    }
    return at;
  };
  const { state, apply, select, patch, controller } = test;
  const showQtiNames = useShellState((s) => s.showQtiNames);
  /** The title of a row; without a title of its own a plain word and number, not the identifier. */
  /** The total of a row as it is read out, with the items it leaves out. */
  const pointsText = (row: testOutline.OutlineRow): string => {
    if (row.unscored) {
      const without = tt('unscored', { count: row.unscored });
      return row.points
        ? tt('score.partialMaximum', { total: tt('rowPoints', { count: row.points }), without })
        : without;
    }
    return row.points !== null ? tt('rowPoints', { count: row.points }) : '';
  };
  const shownTitle = (row: testOutline.OutlineRow): string => {
    if (
      showQtiNames ||
      !state ||
      row.inFile !== null ||
      !row.identifier ||
      row.title !== row.identifier
    )
      return row.title;
    const el = testOutline.elementAt(state.doc, row.path);
    return el ? plainTitle(state.doc, el, test.itemTitle) : row.title;
  };
  const [adding, setAdding] = useState(false);
  const [addingFile, setAddingFile] = useState(false);
  /** The file of the last refused edit in a section file: the note offers to open it. */
  const [refused, setRefused] = useState<string | null>(null);
  /** The row menu (right click, Shift+F10, the ⋯ of a row): the row it is for and where it opens. */
  const [rowMenu, setRowMenu] = useState<{ key: string; x: number; y: number } | null>(null);
  const gridRef = useRef<HTMLTableElement>(null);
  // F6 stops once at the toolbar of the test, between the bars above the page and the outline (M6).
  const toolbarRef = useRef<HTMLDivElement>(null);
  useRegion({ id: 'test-toolbar', order: 3.9 }, toolbarRef);

  const collapsed = useMemo(() => new Set(state?.collapsed ?? []), [state?.collapsed]);
  // A section file open as a tab: a test of one section, without its test and part rows (ontwerpvraag 12.2).
  const asFile = state ? testOutline.isSectionFileDocument(state.doc) : false;
  // A save of a section file changes what the section refs of this test show (the package summary changes).
  const packageRev = useShellState((s) => s.pkg);
  const rows = useMemo(
    () =>
      state
        ? testOutline
            .outlineRows(state.doc, {
              show: state.show,
              collapsed,
              itemTitle: test.itemTitle,
              itemPoints: test.itemPoints,
              sectionFile: test.sectionFile,
            })
            .filter((r) => !asFile || (r.kind !== 'test' && r.kind !== 'part'))
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state?.doc, state?.show, collapsed, packageRev, asFile, test.items],
  );
  const testDoc = state?.doc;
  // The items of section files count too (their rows are read-only, info§7.5).
  const itemsInTest = useMemo(
    () =>
      testDoc
        ? testOutline
            .outlineRows(testDoc, {
              show: 'all',
              collapsed: new Set(),
              sectionFile: test.sectionFile,
            })
            .filter((r) => r.kind === 'itemRef').length
        : 0,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [testDoc],
  );

  // The selection always names a row that is shown.
  const selectedKey =
    state && rows.some((r) => r.key === state.selected) ? state.selected : (rows[0]?.key ?? 'root');
  useEffect(() => {
    if (state && state.selected !== selectedKey) select(selectedKey);
  }, [state, selectedKey, select]);

  if (!state) return null;
  // The text of instructions or test feedback replaces the sheet (ADR 0046 aanvulling 2026-12-05).
  if (state.textPlane)
    return (
      <div className="qe-to" data-test-view>
        <TextPlane doc={doc} />
      </div>
    );
  const selected = rows.find((r) => r.key === selectedKey) ?? rows[0];
  const at = selected?.path ?? pathFromKey(selectedKey);
  /** A row inside a section file is read-only (info§7.5): say so instead of editing. */
  const inFile = selected?.inFile ?? null;
  const refuseInFile = (): boolean => {
    if (inFile === null) return false;
    controller.announce(tt('edit.inSectionFile', { file: inFile }));
    setRefused(testOutline.resolveHref(state.filePath, inFile));
    return true;
  };

  const run = (result: testOutline.EditResult) => {
    apply(result);
    focusRow(testOutline.pathKey(result.selected));
  };
  /**
   * Paste: the copied questions are written into the package when they are not there (a question that
   * is there, unchanged, is used as it is) and become item refs at the end of the chosen section.
   */
  const pasteQuestions = () => {
    if (refuseInFile()) return;
    // The questions are written into the package in front: that must be the package of this test.
    if (!controller.inOpenPackage(doc.id)) {
      controller.announce(tt('pasteOtherPackage'));
      return;
    }
    const out = pasteIntoPackage(controller, docs, true);
    if (!out) return;
    const items = out.made.map((path) => ({
      identifier:
        /<qti-assessment-item\b[^>]*\sidentifier\s*=\s*"([^"]*)"/.exec(
          controller.packageText(path) ?? '',
        )?.[1] ?? path.replace(/^.*\/|\.xml$/g, ''),
      href: testOutline.relativeHref(state.filePath, path),
    }));
    run(testOutline.addItems(state.doc, at, items));
  };

  const addSection = () => {
    if (refuseInFile()) return;
    run(testOutline.addSection(state.doc, at));
  };
  /** *Add instructions*: a rubric block on the selected level (ADR 0046 aanvulling §3). */
  const addInstructions = () => {
    if (refuseInFile()) return;
    const owner = testOutline.instructionsOwner(state.doc, at);
    const result = testOutline.addInstructions(state.doc, at);
    const title = testOutline.titleOf(testOutline.elementAt(state.doc, owner) ?? state.doc.root);
    if (!result.changed) return;
    // Expanded, so the new row is shown.
    patch({ collapsed: state.collapsed.filter((k) => k !== testOutline.pathKey(owner)) });
    run({ ...result, params: { title } });
  };
  /** Enter on instructions: their text in place of the sheet. */
  const openText = (path: testOutline.NodePath) => {
    if (refuseInFile()) return;
    openTextPlane(doc.id, { kind: 'instructions', path: testOutline.pathKey(path) });
  };
  /** Enter on "Feedback (n)": the Test score sheet, at its feedback table. */
  const toFeedback = () => {
    patch({ sheet: 'score' });
    focusSoon(
      () =>
        document.querySelector<HTMLElement>('[data-score-feedback] input') ??
        document.querySelector<HTMLElement>('[data-score-add-feedback]'),
    );
  };
  const addPart = () => {
    run(testOutline.addPart(state.doc));
  };
  const moveBy = (direction: testOutline.MoveDirection) => {
    if (refuseInFile()) return;
    if (selected?.kind === 'instructions' || selected?.kind === 'feedback') {
      controller.announce(
        tt(selected.kind === 'feedback' ? 'edit.feedbackOnScore' : 'edit.instructionsStay'),
      );
      return;
    }
    run(testOutline.move(state.doc, at, direction));
  };
  const removeSelected = () => {
    if (refuseInFile()) return;
    const rule = selected?.rule;
    if (selected?.kind === 'feedback') controller.announce(tt('edit.feedbackOnScore'));
    else if (selected?.kind === 'instructions') run(testOutline.removeInstructions(state.doc, at));
    else if (rule) run(testOutline.setRule(state.doc, rule.owner, rule.index, null));
    else run(testOutline.remove(state.doc, at));
  };
  /** The part, section or item ref a new rule belongs to: the selected one, or the owner of a rule. */
  const ruleOwner = selected?.rule ? selected.rule.owner : at;
  const openRule = (kind: testOutline.RuleKind, index?: number) => {
    if (refuseInFile()) return;
    const count = testOutline.rulesOf(state.doc, ruleOwner).length;
    patch({
      ruleDialog: { owner: testOutline.pathKey(ruleOwner), index: index ?? count, kind },
    });
  };
  const editRule = () => {
    const rule = selected?.rule;
    if (rule)
      patch({
        ruleDialog: { owner: testOutline.pathKey(rule.owner), index: rule.index, kind: rule.kind },
      });
  };
  /**
   * Enter: to Properties. The shell moves the focus into the panel; when the panel renders
   * later than that (a busy machine), the side tab takes it, so it never stays on the row.
   */
  const goToProperties = () => {
    controller.openProperties('properties');
    focusSoon(() => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && !gridRef.current?.contains(active)) return active;
      return document.querySelector<HTMLElement>(
        '[data-test-props] :is(input, select, textarea, button):not([disabled])',
      );
    });
  };
  const setSheet = (sheet: TestSheet) => {
    patch({ sheet });
    focusSoon(() => document.querySelector<HTMLElement>(`[data-test-sheet="${sheet}"]`));
  };
  // F5: the preview of the test, as Try it for an item (ADR 0052 aanvulling 2026-12-19).
  const openTry = () => {
    openTestPreview(doc.id);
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
    const key = inlineKey(e);
    const handled = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey) {
      if (row.kind === 'rule' && key.startsWith('Arrow')) {
        handled();
        return;
      }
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
      // Alt+Shift+S, not Ctrl+Shift+8: that one is View › Show hidden on the page (ADR 0052).
      if (e.code === 'KeyS') {
        handled();
        toggleSettings();
        return;
      }
    }
    if ((key === 'F10' && e.shiftKey && !e.ctrlKey && !e.altKey) || key === 'ContextMenu') {
      handled();
      const line = document.querySelector<HTMLElement>(`[data-test-row="${CSS.escape(row.key)}"]`);
      const box = line?.getBoundingClientRect();
      openRowMenu(row.key, startX(line, 24), (box?.top ?? 0) + (box?.height ?? 0) / 2);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && key.toLowerCase() === 'v') {
      handled();
      pasteQuestions();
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
        if (row.kind === 'rule') run(testOutline.addSection(state.doc, row.rule?.owner ?? at));
        else if (row.instructions) run(testOutline.addSection(state.doc, row.instructions.owner));
        else addSection();
        break;
      case 'Delete':
        handled();
        removeSelected();
        break;
      case 'Enter':
        handled();
        if (row.kind === 'rule') editRule();
        else if (row.kind === 'feedback') toFeedback();
        else if (row.kind === 'instructions') openText(row.path);
        else goToProperties();
        break;
      case 'F5':
        handled();
        openTry();
        break;
      default:
        break;
    }
  };

  const sel = selected;
  const extra = sel?.kind === 'instructions' || sel?.kind === 'feedback';
  const canMove =
    sel !== undefined && sel.kind !== 'test' && sel.kind !== 'rule' && !inFile && !extra;
  const canRule =
    sel !== undefined &&
    sel.kind !== 'test' &&
    sel.kind !== 'sectionRef' &&
    sel.kind !== 'include' &&
    !inFile &&
    !extra;
  const lastRun = state.tryRun && state.tryRun.doc === state.doc ? state.tryRun.run : null;
  const toolbarState = {
    canMove,
    canRule,
    canDelete: canMove || sel?.kind === 'rule' || sel?.kind === 'instructions',
    partSelected: sel?.kind === 'part',
    inFile: inFile !== null,
    asFile,
    show: state.show,
    showSettings: state.showSettings,
  } as const;
  const toolbarActions = {
    addPart,
    addSection,
    addItems: () => {
      if (!refuseInFile()) setAdding(true);
    },
    fromFile: () => {
      if (!refuseInFile()) setAddingFile(true);
    },
    moveUp: () => {
      moveBy('up');
    },
    moveDown: () => {
      moveBy('down');
    },
    moveIn: () => {
      moveBy('in');
    },
    moveOut: () => {
      moveBy('out');
    },
    delete: removeSelected,
    jump: () => {
      openRule('branch-rule');
    },
    condition: () => {
      openRule('pre-condition');
    },
    instructions: addInstructions,
    styleSheets: () => {
      patch({ stylesheetsOpen: true });
    },
    showSettings: toggleSettings,
    setShow,
  };

  /** The menu of a row: Edit or Open, what belongs to the kind, Move, Delete, Properties, Accessibility. */
  const rowMenuItems = (row: testOutline.OutlineRow): PointMenuItem[] => {
    const items: PointMenuItem[] = [];
    const reason = (id: string) => reasonFor(id, toolbarState);
    const add = (
      id: string,
      label: string,
      onAction: () => void,
      extra: Partial<PointMenuItem> = {},
    ) => {
      items.push({ id, label, onAction, ...extra });
    };
    const off = (id: string) => {
      const why = reason(id);
      return why ? { disabled: true, reason: why } : {};
    };
    if (row.kind === 'rule') add('edit', tt('rowMenu.edit'), editRule);
    else if (row.kind === 'instructions')
      add('open', tt('rowMenu.open'), () => {
        openText(row.path);
      });
    else if (row.kind === 'feedback') add('open', tt('rowMenu.open'), toFeedback);
    if (row.kind !== 'rule' && row.kind !== 'feedback') {
      if (row.kind !== 'instructions') {
        add('jump', tt('addJump'), toolbarActions.jump, off('jump'));
        add('condition', tt('addCondition'), toolbarActions.condition, off('condition'));
      }
      add('instructions', tt('instructions.add'), addInstructions);
    }
    add('moveUp', tt('moveUp'), toolbarActions.moveUp, {
      separatorBefore: true,
      shortcut: 'Alt+Shift+Up',
      ...off('moveUp'),
    });
    add('moveDown', tt('moveDown'), toolbarActions.moveDown, {
      shortcut: 'Alt+Shift+Down',
      ...off('moveDown'),
    });
    add('delete', tt('delete'), removeSelected, { shortcut: 'Delete', ...off('delete') });
    add('paste', tt('rowMenu.paste'), pasteQuestions, {
      separatorBefore: true,
      shortcut: 'Ctrl+V',
      controlId: 'test.row.paste',
      ...(canPasteIntoList() ? {} : { disabled: true, reason: tt('rowMenu.pasteNothing') }),
    });
    add('properties', tt('rowMenu.properties'), goToProperties);
    add('accessibility', tt('rowMenu.accessibility'), () => {
      controller.openProperties('accessibility');
    });
    return items;
  };
  const openRowMenu = (key: string, x: number, y: number) => {
    select(key);
    setRowMenu({ key, x, y });
  };
  /** The ⋯ of a row: not a tab stop (the row menu has Shift+F10), but a target for the pointer. */
  const rowMenuButton = (row: testOutline.OutlineRow) => (
    <button
      type="button"
      className="qe-to-rowmenu"
      tabIndex={-1}
      aria-label={tt('toolbar.rowMenu')}
      aria-haspopup="menu"
      onClick={(e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        const box = e.currentTarget.getBoundingClientRect();
        openRowMenu(row.key, startX(e.currentTarget), box.bottom);
      }}
    >
      <span aria-hidden="true">{'⋯'}</span>
    </button>
  );

  const sheetKeys = (e: KeyboardEvent) => {
    const i = SHEETS.indexOf(state.sheet);
    const key = inlineKey(e);
    const step = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = SHEETS[(i + step + SHEETS.length) % SHEETS.length] ?? 'outline';
    patch({ sheet: next });
    focusSoon(() => document.querySelector<HTMLElement>(`[data-sheet-tab="${next}"]`));
  };
  /** Ctrl+PageDown and Ctrl+PageUp switch sheets anywhere in the view (kaart.md, keyboard). */
  const viewKeys = (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
    if (e.key !== 'PageDown' && e.key !== 'PageUp') return;
    e.preventDefault();
    e.stopPropagation();
    const i = SHEETS.indexOf(state.sheet);
    const next =
      SHEETS[(i + (e.key === 'PageDown' ? 1 : -1) + SHEETS.length) % SHEETS.length] ?? 'outline';
    setSheet(next);
    if (next === 'outline') focusRow(selectedKey);
  };

  return (
    <div className="qe-to" data-test-view onKeyDown={viewKeys}>
      <MoveRowHandler move={moveBy} />
      {asFile ? <SectionFileBar path={state.filePath} /> : null}
      {refused !== null && !asFile ? (
        <p className="qe-to-filebar" role="status" data-in-file-refusal>
          {tt('edit.inSectionFile', { file: refused.slice(refused.lastIndexOf('/') + 1) })}{' '}
          <button
            type="button"
            className="qe-btn"
            data-control-id="test.openFile"
            onClick={() => {
              controller.openSectionFile(refused);
              setRefused(null);
            }}
          >
            {tt('props.openFile')}
          </button>
        </p>
      ) : null}
      <div ref={toolbarRef} data-test-toolbar>
        <OverflowToolbar
          label={tt('toolbar')}
          moreLabel={tt('toolbar.more')}
          entries={outlineToolbarEntries(toolbarState, toolbarActions)}
        />
      </div>
      <OutlineViewHandler
        show={state.show}
        showSettings={state.showSettings}
        run={(command) => {
          if (command === 'showAll') setShow('all');
          else if (command === 'showHeadings') setShow('headings');
          else toggleSettings();
        }}
      />

      {state.sheet === 'outline' || asFile ? (
        <div className="qe-to-scroll" data-test-sheet="outline" tabIndex={-1}>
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
                if (row.rule) {
                  const rule = row.rule;
                  const sentence = ruleSentence(state.doc, rule, test.itemTitle);
                  const skips =
                    rule.kind === 'branch-rule' && rule.target
                      ? skipsText(
                          testOutline.ruleSkips(state.doc, rule.owner, rule.target, test.itemTitle),
                        )
                      : '';
                  const tried = lastRun
                    ? tt('rule.lastTry', {
                        result: decisionText(rule.kind, decisionOf(lastRun, rule)),
                      })
                    : '';
                  const ruleKind = tt(rule.kind === 'branch-rule' ? 'rule.jump' : 'rule.condition');
                  return (
                    <tr
                      key={row.key}
                      role="row"
                      aria-level={row.level}
                      aria-selected={isSel}
                      aria-label={[ruleKind, sentence, skips, tried].filter(Boolean).join('. ')}
                      tabIndex={isSel ? 0 : -1}
                      data-test-row={row.key}
                      data-field-id={`test-row-${row.key}`}
                      data-kind="rule"
                      data-rule-kind={rule.kind}
                      className="qe-to-row qe-to-rule"
                      onContextMenu={(e) => {
                        e.preventDefault();
                        openRowMenu(row.key, e.clientX, e.clientY);
                      }}
                      onClick={() => {
                        select(row.key);
                      }}
                      onDoubleClick={() => {
                        select(row.key);
                        patch({
                          ruleDialog: {
                            owner: testOutline.pathKey(rule.owner),
                            index: rule.index,
                            kind: rule.kind,
                          },
                        });
                      }}
                    >
                      <td role="gridcell" colSpan={2}>
                        <div
                          className="qe-to-name"
                          style={{ paddingInlineStart: `calc(${String(row.level - 1)} * 1.25rem)` }}
                        >
                          <span className="qe-to-twisty" aria-hidden="true">
                            {rule.kind === 'branch-rule' ? '↳' : '?'}
                          </span>
                          <span className="qe-to-kind">{ruleKind}</span>
                          <span className="qe-to-title">{sentence}</span>
                          {rowMenuButton(row)}
                        </div>
                        {skips || tried ? (
                          <p
                            className="qe-to-rule-sub"
                            style={{
                              paddingInlineStart: `calc(${String(row.level - 1)} * 1.25rem + 2.5rem)`,
                            }}
                          >
                            {[skips, tried].filter(Boolean).join(' · ')}
                          </p>
                        ) : null}
                      </td>
                      <td role="gridcell" />
                      <td role="gridcell" />
                      <td role="gridcell" />
                    </tr>
                  );
                }
                if (row.kind === 'instructions' || row.kind === 'feedback') {
                  const info = row.instructions;
                  const owner = testOutline.titleOf(
                    testOutline.elementAt(state.doc, info?.owner ?? row.path) ?? state.doc.root,
                  );
                  const title = info
                    ? info.firstLine || tt('instructions.empty')
                    : tt('feedbackRow', { count: row.feedback ?? 0 });
                  const sub = info
                    ? tt('instructions.for', {
                        views: info.views.map((v) => tt(`view.${v}` as TestTextKey)).join(', '),
                      })
                    : '';
                  return (
                    <tr
                      key={row.key}
                      role="row"
                      aria-level={row.level}
                      aria-selected={isSel}
                      aria-label={
                        info
                          ? [namedText(row.kind, title), sub].join('. ')
                          : tt('feedbackRowLabel', { count: row.feedback ?? 0, owner })
                      }
                      tabIndex={isSel ? 0 : -1}
                      data-test-row={row.key}
                      data-field-id={`test-row-${row.key}`}
                      data-kind={row.kind}
                      className="qe-to-row qe-to-extra"
                      onContextMenu={(e) => {
                        e.preventDefault();
                        openRowMenu(row.key, e.clientX, e.clientY);
                      }}
                      onClick={() => {
                        select(row.key);
                      }}
                      onDoubleClick={() => {
                        select(row.key);
                        if (row.kind === 'feedback') toFeedback();
                        else controller.openProperties('properties');
                      }}
                    >
                      <td role="gridcell" colSpan={2}>
                        <div
                          className="qe-to-name"
                          style={{ paddingInlineStart: `calc(${String(row.level - 1)} * 1.25rem)` }}
                        >
                          <span className="qe-to-twisty" aria-hidden="true" />
                          {info ? <span className="qe-to-kind">{kindText(row.kind)}</span> : null}
                          <span
                            className={info?.firstLine ? 'qe-to-title' : 'qe-to-title qe-to-inh'}
                          >
                            {title}
                          </span>
                          {sub ? <span className="qe-to-src">{sub}</span> : null}
                          {rowMenuButton(row)}
                        </div>
                      </td>
                      <td role="gridcell" />
                      <td role="gridcell" />
                      <td role="gridcell" />
                    </tr>
                  );
                }
                const lines = state.showSettings ? settingLines(row) : [];
                // ⇄: the item has links to the test (ADR 0054 section 2).
                const links =
                  row.kind === 'itemRef'
                    ? Object.values(linksSummaryOf(itemRefOfRow(row)))
                        .filter(Boolean)
                        .join('; ')
                    : '';
                // ¶: the item has a shared text above it (walkthrough 23 Dec, K5).
                const stimuli =
                  row.kind === 'itemRef' && row.href
                    ? (test.items(testOutline.resolveHref(state.filePath, row.href))?.stimuli ?? [])
                    : [];
                const stimulusText = stimuli.length
                  ? tt('rowStimulus', { titles: stimuli.map((t) => quoted(editorT, t)).join(', ') })
                  : '';
                const label = [
                  namedText(row.kind, shownTitle(row)),
                  row.kind === 'itemRef' && showQtiNames ? row.identifier : '',
                  selText,
                  att
                    ? tt('rowAttempts', {
                        value: valueText('max-attempts', att.value),
                        source: sourceText(att),
                      })
                    : '',
                  time ? tt('rowTime', { value: time }) : '',
                  links ? tt('rowLinks', { links }) : '',
                  stimulusText,
                  pointsText(row),
                  row.inFile ? tt('inFileRow', { file: row.inFile }) : '',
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
                    data-in-file={row.inFile ?? undefined}
                    className={row.inFile ? 'qe-to-row qe-to-infile' : 'qe-to-row'}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      openRowMenu(row.key, e.clientX, e.clientY);
                    }}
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
                        <span
                          className={
                            row.identifier && shownTitle(row) === row.identifier
                              ? 'qe-to-title qe-to-nobreak'
                              : 'qe-to-title'
                          }
                        >
                          {shownTitle(row)}
                        </span>
                        {row.kind === 'itemRef' && showQtiNames ? (
                          <code className="qe-to-id">{row.identifier}</code>
                        ) : null}
                        {stimulusText ? (
                          <span
                            className="qe-to-links"
                            aria-hidden="true"
                            title={stimulusText}
                            data-row-stimulus
                          >
                            {'¶'}
                          </span>
                        ) : null}
                        {links ? (
                          <span
                            className="qe-to-links"
                            aria-hidden="true"
                            title={tt('rowLinks', { links })}
                            data-row-links
                          >
                            {'⇄'}
                          </span>
                        ) : null}
                        {rowMenuButton(row)}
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
                      {row.unscored ? (
                        <>
                          {/* Without any known item there is no total to show. */}
                          {row.points ? <span>{row.points}</span> : null}
                          <span className="qe-to-src">
                            {tt('unscored', { count: row.unscored })}
                          </span>
                        </>
                      ) : (
                        (row.points ??
                        (row.kind === 'itemRef'
                          ? tt('points.unknown')
                          : row.section?.adaptive
                            ? tt('points.adaptive')
                            : ''))
                      )}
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
      ) : state.sheet === 'score' ? (
        <ScoreSheet doc={doc} />
      ) : (
        <RulesSheet doc={doc} />
      )}
      <TestNotes doc={doc} />
      <div
        className="qe-to-sheets"
        role="tablist"
        aria-label={tt('sheets')}
        onKeyDown={sheetKeys}
        hidden={asFile}
      >
        {SHEETS.map((sheet) => (
          <button
            key={sheet}
            type="button"
            role="tab"
            className="qe-to-sheet"
            aria-selected={state.sheet === sheet}
            tabIndex={state.sheet === sheet ? 0 : -1}
            data-sheet-tab={sheet}
            aria-keyshortcuts="Control+PageDown Control+PageUp"
            onClick={() => {
              setSheet(sheet);
            }}
          >
            {tt(`sheet.${sheet}`)}
          </button>
        ))}
      </div>
      {state.ruleDialog ? (
        <RuleDialog
          doc={doc}
          onClose={(key) => {
            focusRow(key ?? selectedKey, true);
          }}
        />
      ) : null}
      {state.ownRuleDialog ? (
        <OwnRuleDialog
          doc={doc}
          onClose={(pos) => {
            focusOwnRow(pos ?? useTestStore.getState().docs[doc.id]?.ruleSelected ?? '');
          }}
        />
      ) : null}
      {state.stylesheetsOpen ? <StylesheetsDialog doc={doc} onClose={() => undefined} /> : null}
      {state.itemLinks ? <ItemLinksDialog doc={doc} mode={state.itemLinks} /> : null}
      {addingFile ? (
        <SectionFileDialog
          doc={doc}
          at={at}
          onClose={() => {
            setAddingFile(false);
            focusRow(useTestStore.getState().docs[doc.id]?.selected ?? selectedKey, true);
          }}
        />
      ) : null}
      <TestPasteRegistration run={pasteQuestions} />
      {rowMenu && rows.some((r) => r.key === rowMenu.key) ? (
        <PointMenu
          label={tt('toolbar.rowMenu')}
          x={rowMenu.x}
          y={rowMenu.y}
          // Only builds closures; the ref (gridRef) is read when an item is chosen, not now.
          // eslint-disable-next-line react-hooks/refs
          items={rowMenuItems(rows.find((r) => r.key === rowMenu.key) ?? rows[0] ?? ({} as never))}
          onClose={(chosen) => {
            setRowMenu(null);
            if (!chosen) focusRow(rowMenu.key);
          }}
        />
      ) : null}
      {adding ? (
        <AddQuestionsDialog
          doc={doc}
          at={at}
          onClose={() => {
            setAdding(false);
            focusRow(useTestStore.getState().docs[doc.id]?.selected ?? selectedKey, true);
          }}
        />
      ) : null}
    </div>
  );
}

/** View › Test outline (Alt+Shift+A, 1, S): what the outline shows, in the menu as well as on the keys. */
function OutlineViewHandler({
  show,
  showSettings,
  run,
}: {
  show: 'all' | 'headings';
  showSettings: boolean;
  run: (command: OutlineCommand) => void;
}) {
  useViewHandler('outline', {
    run,
    checked: (command) =>
      command === 'showAll'
        ? show === 'all'
        : command === 'showHeadings'
          ? show === 'headings'
          : showSettings,
  });
  return null;
}

/** Edit › Move up / Move down (Alt+Shift+arrows) move the selected row of the outline. */
function MoveRowHandler({ move }: { move: (direction: 'up' | 'down') => void }) {
  useViewHandler('move', { can: () => true, run: move });
  return null;
}

/**
 * The bar of a section file that is open as a tab: which file it is and who uses it (ontwerpvraag 12.2). A change
 * here changes every test that uses the file.
 */
function SectionFileBar({ path }: { path: string }) {
  const { controller } = useShell();
  const pkg = useShellState((s) => s.pkg);
  const users = useMemo(
    () => controller.sectionFileUsers(path),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [controller, path, pkg],
  );
  const name = path.slice(path.lastIndexOf('/') + 1);
  return (
    <p className="qe-to-filebar" data-section-file-bar role="note">
      <strong>{tt('sectionFile.bar', { file: name })}</strong>{' '}
      {users.length === 0 ? (
        tt('sectionFile.usedByNone')
      ) : (
        <>
          {tt('sectionFile.usedBy', { count: users.length, tests: '' }).replace(/:\s*\.$/, ':')}{' '}
          {users.map((u, i) => (
            <span key={u.path}>
              <button
                type="button"
                className="qe-linkbtn"
                data-used-by={u.path}
                onClick={() => {
                  controller.openTestAtSectionFile(u.path, path);
                }}
              >
                {u.title}
              </button>
              {i < users.length - 1 ? ', ' : '.'}
            </span>
          ))}
        </>
      )}{' '}
      {tt('sectionFile.barWarning')}
    </p>
  );
}
