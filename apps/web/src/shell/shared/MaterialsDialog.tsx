import { CALCULATOR_KINDS, sharedText } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useId, useState } from 'react';
import { useShell } from '../context';
import { columnName, useSheetEdit, valueName } from './SharedSheet';
import { closeSheetDialog, sheetChangeKey, useSheetStore } from './state';
import { st } from './texts';

const DIFFERENT = '\u0000different';
type Column = sharedText.MaterialColumn;
const key = (m: Column) => `material:${m}`;

/** The values a material offers ("None" first); other material is a text field. */
export function choicesOf(column: Column): readonly string[] {
  if (column === 'calculator') return ['', ...CALCULATOR_KINDS];
  if (column === 'rule') return ['', 'si', 'us'];
  if (column === 'protractor') return ['', 'us', 'si'];
  return [];
}

/** The value all these rows have for a material, or DIFFERENT. */
const shared = (rows: readonly sharedText.SheetRow[], m: Column): string => {
  const values = new Set(rows.map((r) => r.cells[key(m)] ?? ''));
  return values.size === 1 ? ([...values][0] ?? '') : DIFFERENT;
};

/**
 * *Materials for n questions…* (ADR 0050, variant B): every companion material for a selection of
 * questions, like a font on a selection in Word. Where the questions differ a box says "Different
 * — keep each" and nothing is written for it; the table below names the question that differs and
 * *Make the same* gives it the materials most of them have (with their settings). QTI keeps
 * materials per question (info§5.33, ADR 0015 point 3): one press writes each of them, one undo
 * step.
 */
export function MaterialsDialog({ sheet }: { sheet: sharedText.Sheet }) {
  const { env, controller } = useShell();
  const ids = useId();
  const open = useSheetStore((s) => s.sheet.dialog);
  const dialog = open?.kind === 'materials' ? open : null;
  const edit = useSheetEdit();
  const start = sheet.rows.filter((r) => dialog?.items.includes(r.path));
  const [draft, setDraft] = useState(start);
  /** The materials chosen in a box (they go to every question). */
  const [touched, setTouched] = useState<ReadonlySet<Column>>(new Set());
  /** Rows that take the materials of another row (*Make the same*): row → from. */
  const [same, setSame] = useState<ReadonlyMap<string, string>>(new Map());
  if (!dialog) return null;
  const count = draft.length;
  const most = sharedText.majorityRow(draft);

  const setColumn = (m: Column, value: string) => {
    setDraft((rows) => rows.map((r) => ({ ...r, cells: { ...r.cells, [key(m)]: value } })));
    setTouched((t) => new Set([...t, m]));
  };
  const makeSame = (row: sharedText.SheetRow) => {
    if (!most) return;
    setDraft((rows) => rows.map((r) => (r.path === row.path ? { ...r, cells: most.cells } : r)));
    setSame((s) => new Map([...s, [row.path, most.path]]));
    controller.announce(st('materials.madeSame', { title: row.title }));
    // The focus stays in the table: the next button, else the first box.
    window.setTimeout(() => {
      const next =
        document.querySelector<HTMLElement>('[data-materials-same]') ??
        document.getElementById(`${ids}-calculator`);
      next?.focus();
    }, 0);
  };

  const ok = () => {
    const items = draft.map((r) => r.path);
    const changed = edit(
      items,
      (p) => {
        const out = new Set<string>();
        for (const [to, from] of same)
          for (const path of sharedText.copyMaterials(p, from, [to]).changed) out.add(path);
        for (const m of touched) {
          const value = shared(draft, m);
          if (value === DIFFERENT) continue;
          for (const path of sharedText.setMaterial(p, items, m, value).changed) out.add(path);
        }
        return { changed: [...out] };
      },
      sheetChangeKey('materials'),
    );
    if (changed?.length) {
      const differ = sharedText.MATERIAL_COLUMNS.some((m) => shared(draft, m) === DIFFERENT);
      controller.announce(st(differ ? 'materials.doneDiffer' : 'materials.done', { count }));
    }
  };
  const buttons: DialogButton[] = [
    {
      id: 'ok',
      label: st('materials.ok', { count }),
      role: 'default',
      disabled: touched.size === 0 && same.size === 0,
      onPress: ok,
    },
    { id: 'cancel', label: st('dialog.cancel'), role: 'cancel' },
  ];
  const nameOf = (m: Column) => {
    const c = sheet.columns.find((x) => x.key === key(m));
    return c ? columnName(c) : m;
  };
  const summary = (r: sharedText.SheetRow) =>
    sharedText.MATERIAL_COLUMNS.map((m) => valueName(m, r.cells[key(m)] ?? '')).join(', ');

  return (
    <ShellDialog
      isOpen
      title={st('materials.title', { count })}
      os={env.os}
      buttons={buttons}
      onClose={closeSheetDialog}
      dialogId="shared-materials"
    >
      <p className="qe-to-note">{st('materials.note')}</p>
      <div className="qe-sheet-fields">
        {sharedText.MATERIAL_COLUMNS.map((m) => {
          const value = shared(draft, m);
          const id = `${ids}-${m}`;
          return m === 'other' ? (
            <label className="qe-sheet-field" key={m}>
              <span>{nameOf(m)}</span>
              <input
                id={id}
                type="text"
                className="qe-input"
                value={value === DIFFERENT ? '' : value}
                placeholder={value === DIFFERENT ? st('dialog.differs') : undefined}
                aria-describedby={`${ids}-hint`}
                onChange={(e) => {
                  setColumn(m, e.target.value);
                }}
              />
              <span className="qe-prop-hint" id={`${ids}-hint`}>
                {st('dialog.otherHint')}
              </span>
            </label>
          ) : (
            <label className="qe-sheet-field" key={m}>
              <span>{nameOf(m)}</span>
              <select
                id={id}
                className="qe-input"
                value={value}
                data-autofocus={m === 'calculator' ? true : undefined}
                onChange={(e) => {
                  if (e.target.value !== DIFFERENT) setColumn(m, e.target.value);
                }}
              >
                {value === DIFFERENT ? (
                  <option value={DIFFERENT}>{st('dialog.differs')}</option>
                ) : null}
                {choicesOf(m).map((v) => (
                  <option key={v || 'none'} value={v}>
                    {valueName(m, v)}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </div>
      <table className="qe-sheet-mini" data-materials-table>
        <caption>{st('materials.perQuestion')}</caption>
        <thead>
          <tr>
            <th scope="col">{st('question')}</th>
            {sharedText.MATERIAL_COLUMNS.map((m) => (
              <th scope="col" key={m}>
                {nameOf(m)}
              </th>
            ))}
            <th scope="col">
              <span className="qe-sr">{st('materials.action')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {draft.map((r) => {
            const odd =
              most !== undefined &&
              sharedText.materialSignature(r) !== sharedText.materialSignature(most);
            return (
              <tr key={r.path} className={odd ? 'qe-sheet-odd' : undefined}>
                <th scope="row">{r.title}</th>
                {sharedText.MATERIAL_COLUMNS.map((m) => (
                  <td key={m}>{valueName(m, r.cells[key(m)] ?? '')}</td>
                ))}
                <td>
                  {odd ? (
                    <button
                      type="button"
                      className="qe-btn"
                      data-materials-same={r.path}
                      aria-label={st('materials.sameLabel', {
                        title: r.title,
                        materials: summary(most),
                      })}
                      onClick={() => {
                        makeSame(r);
                      }}
                    >
                      {st('materials.same')}
                    </button>
                  ) : (
                    <span className="qe-to-note">
                      {most ? st('materials.isSame') : st('materials.noMost')}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="qe-to-note">{st('materials.files')}</p>
    </ShellDialog>
  );
}
