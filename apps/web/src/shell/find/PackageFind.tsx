import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useEffect, useId, useState } from 'react';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import { isUndoKey } from './FindBar';
import { placeOf, type PackageHit } from './model';
import { countPerDocument } from './package';
import './find.css';

/**
 * Found in the package: the results of Find in the whole package, under the tree (rationale §6).
 * Per document a heading with the count, under it each result with where it is and the text
 * around it. Choosing one opens its document and shows the result there.
 */
export function PackageFind() {
  const { controller } = useShell();
  const find = useShellState((s) => s.find);
  // The results follow the package and every open tab.
  useShellState((s) => s.docs);
  useShellState((s) => s.pkg);
  const uid = useId();
  // One tab stop for the whole list; the arrows go from result to result (K10).
  const [rove, setRove] = useState<number | null>(null);
  const actions = controller.find;
  const shown = find.open && find.scope === 'package';

  useEffect(() => {
    if (shown) actions.follow();
  });

  if (!shown) return null;
  const hits = find.pkg ?? [];
  const groups: { path: string; title: string; hits: { hit: PackageHit; n: number }[] }[] = [];
  hits.forEach((hit, n) => {
    const last = groups[groups.length - 1];
    if (last && last.path === hit.path) last.hits.push({ hit, n });
    else groups.push({ path: hit.path, title: hit.title, hits: [{ hit, n }] });
  });

  return (
    <section
      className="qe-found"
      aria-labelledby={`${uid}-title`}
      data-find-found
      onKeyDown={(e) => {
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target instanceof HTMLElement) {
          const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-find-hit]')];
          const at = all.indexOf(e.target);
          const next = all[at + (e.key === 'ArrowDown' ? 1 : -1)];
          if (at >= 0 && next) {
            e.preventDefault();
            next.focus();
          }
        }
        if (isUndoKey(e) && actions.undoLast()) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <h3 id={`${uid}-title`} className="qe-found-title">
        {editorT('find.found.title')}
      </h3>
      {find.query !== '' && hits.length === 0 ? (
        <p className="qe-empty">{editorT('find.found.none')}</p>
      ) : null}
      {groups.map((group) => (
        <div key={group.path} className="qe-found-doc" data-find-doc={group.path}>
          <h4 className="qe-found-doc-title">
            {editorT('find.found.document', { title: group.title, count: group.hits.length })}
          </h4>
          <ul className="qe-found-list">
            {group.hits.map(({ hit, n }) => (
              <li key={n}>
                <button
                  type="button"
                  className="qe-found-hit"
                  data-find-hit={n}
                  aria-current={n === find.pkgAt ? 'true' : undefined}
                  tabIndex={n === Math.min(rove ?? find.pkgAt, hits.length - 1) ? 0 : -1}
                  onFocus={() => {
                    setRove(n);
                  }}
                  onBlur={(e) => {
                    // Out of the list: Tab lands on the current result again.
                    if (!e.currentTarget.closest('[data-find-found]')?.contains(e.relatedTarget))
                      setRove(null);
                  }}
                  onClick={() => {
                    actions.choose(n);
                  }}
                >
                  <span className="qe-found-place">
                    {editorT(`find.place.${placeOf(hit.match)}`)}
                  </span>
                  <span className="qe-found-text">
                    {hit.match.before}
                    <mark>{hit.match.text}</mark>
                    {hit.match.after}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {find.confirm ? <ConfirmReplaceAll hits={hits} /> : null}
    </section>
  );
}

/**
 * Replace all in the package asks first (rationale §6): per document a tick and its count. The
 * focus starts on Cancel, the safe choice (properties-opbouw.md §3.2).
 */
function ConfirmReplaceAll({ hits }: { hits: readonly PackageHit[] }) {
  const { controller, env } = useShell();
  const find = useShellState((s) => s.find);
  const rows = countPerDocument(hits).filter((r) => r.replaceable > 0);
  const kept = hits.filter((h) => h.match.kind === 'readonly').length;
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const chosen = rows.filter((r) => !off.has(r.path));
  const count = chosen.reduce((sum, r) => sum + r.replaceable, 0);

  useEffect(() => {
    document
      .querySelector<HTMLElement>(
        '[data-dialog-id="find-replace-package"] [data-button-id="cancel"]',
      )
      ?.focus();
  }, []);

  const buttons: DialogButton[] = [
    {
      id: 'replace',
      label: editorT('find.confirm.go', { count, docs: chosen.length }),
      role: 'normal',
      disabled: count === 0,
      controlId: 'find.confirm.replace',
      onPress: () => {
        controller.find.confirmReplaceAll(new Set(chosen.map((r) => r.path)));
      },
    },
    {
      id: 'cancel',
      label: editorT('find.confirm.cancel'),
      role: 'cancel',
      controlId: 'find.confirm.cancel',
    },
  ];
  return (
    <ShellDialog
      isOpen
      title={editorT('find.confirm.title')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        if (controller.find.confirming()) controller.find.confirmReplaceAll(null);
      }}
      dialogId="find-replace-package"
    >
      <p>
        {find.replacement === ''
          ? editorT('find.confirm.bodyEmpty', { query: find.query })
          : editorT('find.confirm.body', { query: find.query, replacement: find.replacement })}
      </p>
      <ul className="qe-found-confirm">
        {rows.map((row) => (
          <li key={row.path}>
            <label className="qe-check">
              <input
                type="checkbox"
                className="qe-checkbox"
                data-find-confirm-doc={row.path}
                checked={!off.has(row.path)}
                onChange={(e) => {
                  setOff((prev) => {
                    const next = new Set(prev);
                    if (e.target.checked) next.delete(row.path);
                    else next.add(row.path);
                    return next;
                  });
                }}
              />{' '}
              {editorT('find.confirm.document', { title: row.title, count: row.replaceable })}
            </label>
          </li>
        ))}
      </ul>
      {kept > 0 ? <p>{editorT('find.confirm.kept', { count: kept })}</p> : null}
      <p>{editorT('find.confirm.undo')}</p>
    </ShellDialog>
  );
}
