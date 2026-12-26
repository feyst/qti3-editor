import type { OverflowEntry } from '@qti3-editor/ui';
import { tt, type TestTextKey } from './texts';

/**
 * The toolbar of the test outline (ADR 0046 aanvulling 2026-12-19): the groups, their order, what
 * goes into the overflow menu first and which buttons never do. The commands, shortcuts and
 * `data-test-action` names are the ones the buttons always had.
 */
export type OutlineGroup = 'add' | 'move' | 'rules' | 'view';

export interface OutlineButtonSpec {
  readonly id: string;
  readonly group: OutlineGroup;
  /**
   * 0: never into the overflow menu; higher goes first (Show 3, Rules 2, Move, Delete, Insert from
   * file…, Add instructions and Jump after this… 1). Add and Show settings stay, on one line, on a
   * laptop of 1100 to 1280 px with both panels open (walkthrough 2026-12-25c, M5).
   */
  readonly rank: 0 | 1 | 2 | 3;
  readonly label: TestTextKey;
  readonly shortcut?: string;
  /** Control id, only for a button that makes a QTI element (the coverage matrix). */
  readonly controlId?: string;
}

export const OUTLINE_BUTTONS: readonly OutlineButtonSpec[] = [
  { id: 'addPart', group: 'add', rank: 0, label: 'addPart', controlId: 'test.toolbar.addPart' },
  {
    id: 'addSection',
    group: 'add',
    rank: 0,
    label: 'addSection',
    controlId: 'test.toolbar.addSection',
  },
  {
    id: 'addItems',
    group: 'add',
    rank: 0,
    label: 'addQuestions',
    controlId: 'test.toolbar.addItems',
  },
  {
    id: 'fromFile',
    group: 'add',
    rank: 1,
    label: 'sectionFile.open',
    controlId: 'test.toolbar.fromFile',
  },
  {
    id: 'instructions',
    group: 'add',
    rank: 1,
    label: 'instructions.add',
    controlId: 'test.toolbar.instructions',
  },
  { id: 'moveUp', group: 'move', rank: 1, label: 'moveUp', shortcut: 'Alt+Shift+Up' },
  { id: 'moveDown', group: 'move', rank: 1, label: 'moveDown', shortcut: 'Alt+Shift+Down' },
  { id: 'moveIn', group: 'move', rank: 1, label: 'moveIn', shortcut: 'Alt+Shift+Right' },
  { id: 'moveOut', group: 'move', rank: 1, label: 'moveOut', shortcut: 'Alt+Shift+Left' },
  { id: 'delete', group: 'move', rank: 1, label: 'delete', shortcut: 'Delete' },
  { id: 'jump', group: 'rules', rank: 1, label: 'addJump', controlId: 'test.toolbar.jump' },
  {
    id: 'condition',
    group: 'rules',
    rank: 2,
    label: 'addCondition',
    controlId: 'test.toolbar.condition',
  },
  {
    id: 'styleSheets',
    group: 'rules',
    rank: 2,
    label: 'css.open',
    controlId: 'test.toolbar.styleSheets',
  },
];

/** The labels of the whole bar in order, View included: what the unit test and the e2e compare. */
export const OUTLINE_ORDER: readonly string[] = [
  ...OUTLINE_BUTTONS.map((b) => b.id),
  'show',
  'showSettings',
];

export interface OutlineToolbarState {
  /** The selected row can be moved (not a test, rule, extra row, or a row in a section file). */
  readonly canMove: boolean;
  readonly canRule: boolean;
  readonly canDelete: boolean;
  readonly partSelected: boolean;
  readonly inFile: boolean;
  /** The document is a section file: it has no test part to add. */
  readonly asFile: boolean;
  readonly show: 'all' | 'headings';
  readonly showSettings: boolean;
}

type ActionId = Exclude<keyof OutlineActions, 'setShow' | 'showSettings'>;

export interface OutlineActions {
  readonly addPart: () => void;
  readonly addSection: () => void;
  readonly addItems: () => void;
  readonly fromFile: () => void;
  readonly moveUp: () => void;
  readonly moveDown: () => void;
  readonly moveIn: () => void;
  readonly moveOut: () => void;
  readonly delete: () => void;
  readonly jump: () => void;
  readonly condition: () => void;
  readonly instructions: () => void;
  readonly styleSheets: () => void;
  readonly showSettings: () => void;
  readonly setShow: (show: 'all' | 'headings') => void;
}

/** Why a button does nothing now, or undefined when it works. */
/** From right to left the arrows that move in and out change places (inlineKey): name the real key. */
const inReadingDirection = (shortcut: string): string =>
  typeof document !== 'undefined' && document.documentElement.dir === 'rtl'
    ? shortcut.replace(/Left|Right/, (k) => (k === 'Left' ? 'Right' : 'Left'))
    : shortcut;

export function reasonFor(id: string, s: OutlineToolbarState): string | undefined {
  const row = s.inFile ? tt('toolbar.reason.inFile') : tt('toolbar.reason.select');
  switch (id) {
    case 'moveUp':
    case 'moveDown':
      return s.canMove ? undefined : row;
    case 'moveIn':
    case 'moveOut':
      if (!s.canMove) return row;
      return s.partSelected ? tt('toolbar.reason.part') : undefined;
    case 'delete':
      return s.canDelete
        ? undefined
        : s.inFile
          ? tt('toolbar.reason.inFile')
          : tt('toolbar.reason.delete');
    case 'jump':
    case 'condition':
      return s.canRule
        ? undefined
        : s.inFile
          ? tt('toolbar.reason.inFile')
          : tt('toolbar.reason.rule');
    default:
      return undefined;
  }
}

export function outlineToolbarEntries(s: OutlineToolbarState, a: OutlineActions): OverflowEntry[] {
  const buttons: OverflowEntry[] = OUTLINE_BUTTONS.filter(
    (b) => !(s.asFile && b.id === 'addPart'),
  ).map((b) => {
    const reason = reasonFor(b.id, s);
    const label = tt(b.label);
    return {
      type: 'button',
      id: b.id,
      group: b.group,
      rank: b.rank,
      button: {
        label,
        text: label,
        testAction: label,
        ...(b.shortcut
          ? {
              shortcut: inReadingDirection(b.shortcut),
              ariaKeyShortcuts: inReadingDirection(b.shortcut),
            }
          : {}),
        ...(b.controlId ? { controlId: b.controlId } : {}),
        ...(reason ? { disabledReason: reason } : {}),
        onPress: a[b.id as ActionId],
      },
    };
  });
  return [
    ...buttons,
    {
      type: 'choice',
      id: 'show',
      group: 'view',
      rank: 3,
      label: tt('show'),
      text: tt('show'),
      testAction: tt('show'),
      choices: [
        { id: 'all', label: tt('show.all'), shortcut: 'Alt+Shift+A', checked: s.show === 'all' },
        {
          id: 'headings',
          label: tt('show.headings'),
          shortcut: 'Alt+Shift+1',
          checked: s.show === 'headings',
        },
      ],
      onChoose: (id) => {
        a.setShow(id === 'headings' ? 'headings' : 'all');
      },
    },
    {
      type: 'button',
      id: 'showSettings',
      group: 'view',
      rank: 0,
      button: {
        label: tt('showSettings'),
        text: tt('showSettings'),
        testAction: tt('showSettings'),
        shortcut: 'Alt+Shift+S',
        ariaKeyShortcuts: 'Alt+Shift+S',
        pressed: s.showSettings,
        onPress: a.showSettings,
      },
    },
  ];
}
