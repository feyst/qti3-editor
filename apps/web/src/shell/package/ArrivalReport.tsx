import { useState } from 'react';
import { IconChevronRight, IconCheck } from '@qti3-editor/ui';
import { useShellState } from '../context';
import type { ReportEntry } from './report';
import { usePackageStore, type ReportPart } from './state';
import { pk, type PackageTextKey } from './texts';

const PARTS: ReadonlyArray<{ part: ReportPart; title: PackageTextKey; none: PackageTextKey }> = [
  { part: 'adapted', title: 'report.adapted', none: 'report.adapted.none' },
  { part: 'kept', title: 'report.kept', none: 'report.kept.none' },
  { part: 'skipped', title: 'report.skipped', none: 'report.skipped.none' },
];

/**
 * The arrival report (ADR 0051): what the editor did and what it left alone when the package was
 * opened. It stays on the page until it is put away, and can be brought back. Lists with nothing in
 * them fold; "Could not be taken in" only shows when something could not.
 */
export function ArrivalReport({
  attention,
  onGotoAttention,
}: {
  /** Reports that are not right yet (errors and warnings), counted live. */
  attention: number;
  onGotoAttention: () => void;
}) {
  const arrival = usePackageStore((s) => s.list.arrival);
  const open = usePackageStore((s) => s.list.reportOpen);
  const parts = usePackageStore((s) => s.list.reportParts);
  const patch = usePackageStore((s) => s.patch);
  const qn = useShellState((s) => s.showQtiNames);
  // A list with nothing in it stays folded until the reader asks (ADR 0051: lists with nothing fold).
  const [openEmpty, setOpenEmpty] = useState<Partial<Record<ReportPart, boolean>>>({});
  // A converted file has its own report, the bar above the page: two reports would contradict.
  if (!arrival || arrival.convertedFrom !== undefined) return null;
  // Nothing was adapted, kept or refused (a package this editor wrote): a report would only say so
  // (desktop walkthrough 2026-12-25, M2). "Not right yet" stands below it anyway.
  if (arrival.adapted.length + arrival.kept.length + arrival.skipped.length === 0) return null;
  if (!open)
    return (
      <section className="qe-pkg-slip" data-arrival aria-label={pk('report.title')}>
        <p>
          <strong>{pk('report.title')}</strong> {pk('report.of', { name: arrival.name })}{' '}
          <button
            type="button"
            className="qe-btn"
            data-arrival-show
            onClick={() => {
              patch({ reportOpen: true });
            }}
          >
            {pk('report.show')}
          </button>
        </p>
      </section>
    );
  const lists: Record<ReportPart, readonly ReportEntry[]> = {
    adapted: arrival.adapted,
    kept: arrival.kept,
    skipped: arrival.skipped,
  };
  return (
    <section className="qe-pkg-slip" data-arrival aria-labelledby="qe-arrival-h">
      <p>
        <strong id="qe-arrival-h">{pk('report.title')}</strong> ·{' '}
        {arrival.version
          ? pk('report.intro', { name: arrival.name, version: arrival.version })
          : pk('report.introNoVersion', { name: arrival.name })}
      </p>
      {PARTS.filter((p) => p.part !== 'skipped' || arrival.skipped.length > 0).map(
        ({ part, title, none }) => {
          const list = lists[part];
          const isOpen = list.length > 0 ? parts[part] : openEmpty[part] === true;
          return (
            <div key={part} data-report-part={part}>
              <h3 className="qe-pkg-fold">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`qe-report-${part}`}
                  onClick={() => {
                    if (list.length > 0) patch({ reportParts: { ...parts, [part]: !isOpen } });
                    else setOpenEmpty({ ...openEmpty, [part]: !isOpen });
                  }}
                >
                  <IconChevronRight />
                  {pk(title)} <span className="qe-pkg-n">({list.length})</span>
                </button>
              </h3>
              {isOpen ? (
                list.length ? (
                  <ul id={`qe-report-${part}`}>
                    {list.map((e, i) => (
                      <li key={`${e.key}-${String(i)}`}>
                        {pk(e.key as PackageTextKey, e.params)}
                        {qn ? <span className="qe-pkg-qn"> {e.qn}</span> : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="qe-to-note" id={`qe-report-${part}`}>
                    {pk(none)}
                  </p>
                )
              ) : null}
            </div>
          );
        },
      )}
      <h3 className="qe-pkg-fold">
        {attention > 0 ? (
          <button type="button" data-arrival-goto onClick={onGotoAttention}>
            <IconChevronRight />
            {pk('attention.title')} <span className="qe-pkg-n">({attention})</span> ·{' '}
            {pk('report.eachSolved')}
          </button>
        ) : (
          <span className="qe-pkg-allgood">
            <IconCheck />
            {pk('report.allGood')}
          </span>
        )}
      </h3>
      <p>
        <button
          type="button"
          className="qe-btn"
          data-arrival-hide
          onClick={() => {
            patch({ reportOpen: false });
          }}
        >
          {pk('report.hide')}
        </button>
      </p>
    </section>
  );
}
