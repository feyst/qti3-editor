import type { testOutline } from '@qti3-editor/editor';
import { tt, type TestTextKey } from './texts';

type Row = testOutline.OutlineRow;

export const kindText = (kind: testOutline.TestNodeKind): string =>
  tt(`kind.${kind}` as TestTextKey);

/** "from section Section A", or "default". */
export function sourceText(setting: testOutline.EffectiveSetting): string {
  if (!setting.source) return tt('fromDefault');
  if (setting.own) return tt('setHere');
  return tt('from', {
    kind: kindText(setting.source.kind).toLowerCase(),
    title: setting.source.title,
  });
}

export function valueText(attr: testOutline.SessionAttr, value: string): string {
  if (attr === 'max-attempts') return value === '0' ? tt('attempts.unlimited') : value;
  return value === 'true' ? tt('value.true') : tt('value.false');
}

/** Seconds as minutes, without trailing zeros. */
export const minutes = (seconds: string): string =>
  String(Math.round((Number(seconds) / 60) * 100) / 100);

/** The Selection and order column. */
export function selectionText(row: Row, itemsInTest: number): string {
  if (row.kind === 'test') return tt('sel.items', { count: itemsInTest });
  if (row.part) {
    return [
      tt(row.part.navigation === 'nonlinear' ? 'sel.nonlinear' : 'sel.linear'),
      tt(row.part.submission === 'simultaneous' ? 'sel.simultaneous' : 'sel.individual'),
    ].join(', ');
  }
  if (row.section) {
    const s = row.section;
    return [
      s.select !== null
        ? tt('sel.choose', { select: s.select, count: s.children })
        : tt('sel.children', { count: s.children }),
      s.withReplacement ? tt('sel.withReplacement') : '',
      s.shuffle ? tt('sel.shuffled') : '',
      s.visible ? '' : tt('sel.invisible'),
    ]
      .filter(Boolean)
      .join(', ');
  }
  if (row.itemRef) {
    return [
      row.itemRef.required ? tt('sel.required') : '',
      row.itemRef.fixed ? tt('sel.fixed') : '',
      row.itemRef.category,
    ]
      .filter(Boolean)
      .join(', ');
  }
  return '';
}

export function timeText(time: Row['time']): string {
  return [
    time['max-time'] !== undefined ? tt('time.max', { minutes: minutes(time['max-time']) }) : '',
    time['min-time'] !== undefined ? tt('time.min', { minutes: minutes(time['min-time']) }) : '',
    time['allow-late-submission'] === 'true' ? tt('time.late') : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** One line per setting for *Show settings*: "Attempts: 2 (from section Section A)". */
export function settingLines(row: Row): string[] {
  return row.settings.map((s) =>
    tt('settingLine', {
      name: tt(`setting.${s.attr}` as TestTextKey),
      value: valueText(s.attr, s.value),
      source: sourceText(s),
    }),
  );
}
