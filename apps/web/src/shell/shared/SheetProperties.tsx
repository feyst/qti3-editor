import { sharedText } from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import { useMemo } from 'react';
import { columnName, rowName, usePackage, valueName } from './SharedSheet';
import { useSheetStore } from './state';
import { StimulusLinkProperties, StimulusProperties } from './StimulusProperties';
import { st } from './texts';

/**
 * Properties of the active cell of the package sheet: which question, which shared text or
 * material, its value, and whether it differs from most (ADR 0050, variant D); for a shared text
 * also its properties and, when the question shows it, those of the link (ADR 0057).
 */
export function SheetProperties() {
  const pkg = usePackage();
  const active = useSheetStore((s) => s.sheet.active);
  const sheet = useMemo(() => (pkg ? sharedText.readSheet(pkg) : null), [pkg]);
  const row = sheet?.rows[active.row];
  const col = sheet?.columns[active.col];
  // Before the package is saved there is no cell to describe (ux P1-2).
  if (!pkg) return <p className="qe-to-note">{st('unsaved.properties')}</p>;
  if (!sheet || !row || !col) return <p className="qe-to-note">{st('noItems')}</p>;
  const value = row.cells[col.key] ?? '';
  const odd = sharedText.differs(sheet, row, col.key);
  const foot = sheet.feet[col.key];
  const text =
    col.kind === 'stimulus' ? st(value ? 'uses' : 'usesNot') : valueName(col.material, value);
  return (
    <div data-sheet-properties>
      <p className="qe-breadcrumb">
        {rowName(row)} · {columnName(col)}
      </p>
      <PropertySection title={columnName(col)}>
        <p>{st('cell', { question: rowName(row), column: columnName(col), value: text })}</p>
        {odd ? (
          <p className="qe-to-warn">
            {st('differs')}: {st('differsWhy')}
          </p>
        ) : null}
        {foot ? (
          <p className="qe-to-note">
            {col.kind === 'stimulus'
              ? st('foot.uses', { count: foot.filled, total: sheet.rows.length })
              : foot.counts.length
                ? foot.counts
                    .map((x) =>
                      st('foot.count', { count: x.count, value: valueName(col.material, x.value) }),
                    )
                    .join(', ')
                : st('foot.none')}
          </p>
        ) : null}
      </PropertySection>
      {col.kind === 'stimulus' && !col.missing ? (
        <>
          {value ? (
            <StimulusLinkProperties
              itemPath={row.path}
              question={rowName(row)}
              stimulusPath={col.path}
              title={col.title}
            />
          ) : null}
          <StimulusProperties path={col.path} />
        </>
      ) : null}
    </div>
  );
}
