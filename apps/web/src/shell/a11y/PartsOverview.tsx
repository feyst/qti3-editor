import { useMemo } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { attentionOf } from '../package/attention';
import { useDraftPaths } from '../package/problemCounts';
import { usePackage } from '../package/usePackageEdit';
import { KindHeader } from '../panel/PanelSections';
import './a11y.css';
import { partsOf, type PartRow } from './partsOverview';

const KIND_TEXT = {
  item: 'a11y.parts.question',
  stimulus: 'a11y.parts.sharedText',
  test: 'a11y.parts.test',
  section: 'a11y.parts.section',
} as const;

/**
 * The tab Accessibility of a test and of a package: one row per question and shared text with the
 * number of its accessibility problems and a button that opens it on its own Accessibility tab.
 * There is nothing to set at this level in QTI, so there is no empty "add" state here.
 */
export function PartsOverview({
  scope,
  kindName,
  label,
}: {
  /** The test whose parts are shown; `null` for the whole package. */
  scope: string | null;
  kindName: string;
  label?: string;
}) {
  const { controller } = useShell();
  const loaded = usePackage();
  const drafts = useDraftPaths();
  const rows = useMemo<PartRow[]>(() => {
    if (!loaded) return [];
    return partsOf(loaded.index, attentionOf(loaded.pkg, loaded.index, false, drafts), scope);
  }, [loaded, scope, drafts]);
  const open = (row: PartRow): void => {
    controller.openItem({
      id: row.path,
      title: row.title,
      folder: row.folder,
      draft: row.draft,
      kind: row.kind === 'section' ? 'test' : row.kind,
    });
    controller.openProperties('accessibility');
  };
  return (
    <div data-parts-overview>
      <KindHeader name={kindName} path={label ? [{ label }] : []} />
      <p className="qe-hint">{editorT('a11y.parts.intro')}</p>
      {rows.length === 0 ? (
        <p className="qe-to-note">{editorT('a11y.parts.empty')}</p>
      ) : (
        <ul className="qe-parts" aria-label={editorT('a11y.parts.list')}>
          {rows.map((row) => (
            <li key={row.path} className="qe-parts-row" data-part={row.path}>
              <span className="qe-parts-name">{row.title}</span>
              <span className="qe-parts-kind">{editorT(KIND_TEXT[row.kind])}</span>
              <span className="qe-parts-count" data-problems={row.problems}>
                {row.problems === 0
                  ? editorT('a11y.parts.none')
                  : editorT('a11y.parts.count', { count: row.problems })}
              </span>
              <button
                type="button"
                className="qe-btn"
                data-part-open
                aria-label={editorT('a11y.parts.open', { name: row.title })}
                onClick={() => {
                  open(row);
                }}
              >
                {editorT('a11y.parts.openShort')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
