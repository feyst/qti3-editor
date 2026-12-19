import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from '../context';
import { isPackageView } from '../store';
import { st } from './texts';

/**
 * A package that is not saved yet, as the package sheet and the packing list show it (ux P1-2): the
 * open items and tests that will go into it, by their names and without file paths, and Save as. A
 * shared text needs the files of a package, so the page itself comes once the package is saved
 * (ADR 0057, aanvulling 2026-12-19).
 */
export function UnsavedPackage({
  heading,
  intro,
  ...data
}: {
  heading: string;
  intro: string;
  'data-shared-sheet'?: boolean;
  'data-package-list'?: boolean;
}) {
  const { controller, env } = useShell();
  const { t } = useTranslation();
  const docs = useShellState((s) => s.docs);
  const own = docs.filter((d) => !isPackageView(d.view));
  const items = own.filter((d) => d.view !== 'test');
  const tests = own.filter((d) => d.view === 'test');
  const nameOf = (d: (typeof own)[number]): string =>
    (d.view === 'test' ? null : controller.itemNameOf(d.id)) ??
    (d.attrs.title.trim() || t('doc.untitledItem'));
  const part = (id: string, title: string, list: typeof own, empty: string) => (
    <section aria-labelledby={id}>
      <h3 className="qe-to-h" id={id}>
        {title}
      </h3>
      {list.length > 0 ? (
        <ul className="qe-kept-list">
          {list.map((d) => (
            <li key={d.id}>{nameOf(d)}</li>
          ))}
        </ul>
      ) : (
        <p className="qe-to-note">{empty}</p>
      )}
    </section>
  );
  return (
    <div
      className={data['data-package-list'] ? 'qe-pkg' : 'qe-pkgsheet'}
      data-unsaved-package
      {...data}
    >
      <h2 className="qe-to-h">{heading}</h2>
      <p className="qe-to-note">{intro}</p>
      {items.length > 0 ? (
        <p>
          <button
            type="button"
            className="qe-btn qe-btn-default"
            data-unsaved-save
            onClick={() => {
              controller.saveUnsavedPackage();
            }}
          >
            {st(env.canSaveInPlace ? 'unsaved.saveAs' : 'unsaved.download')}
          </button>
        </p>
      ) : null}
      {part(
        'qe-unsaved-items',
        st('unsaved.items', { count: items.length }),
        items,
        st('unsaved.none'),
      )}
      {part('qe-unsaved-shared', st('unsaved.shared', { count: 0 }), [], st('unsaved.sharedNone'))}
      {part(
        'qe-unsaved-tests',
        st('unsaved.tests', { count: tests.length }),
        tests,
        st('unsaved.none'),
      )}
      {tests.length > 0 ? <p className="qe-to-note">{st('unsaved.testsApart')}</p> : null}
    </div>
  );
}
