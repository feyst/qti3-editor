import { cp } from '@qti3-editor/qti-model';
import { useEffect, useMemo, useState } from 'react';
import { useShell, useShellState } from '../context';
import { focusSoon } from '../focus';
import { ArrivalReport } from './ArrivalReport';
import { attentionOf } from './attention';
import { Contents } from './Contents';
import { Label, LabelForMany } from './label';
import { NotRightYet } from './NotRightYet';
import { usePackageActions } from './actions';
import { setWalkList } from './stepProblem';
import { usePackageStore } from './state';
import { AddToTestDialog, usePackageTreeActions } from './TreeActions';
import { pk } from './texts';
import { useLivePackage, usePackageEdit } from './usePackageEdit';
import { UnsavedPackage } from '../shared/UnsavedPackage';
import './package.css';

/**
 * The packing list (ADR 0051, variant C "De paklijst"): the page of the open package, as its own
 * document tab. From the top: the arrival report that stays until it is put away, the label of the
 * package, "Not right yet" with the solution next to each report, "Contents" with a line per file,
 * and "Send it". Edits go through the model on a fresh copy of the package, one undo step each.
 */
export function PackageList() {
  const { controller } = useShell();
  // A test open in a tab counts as its tab has it (walkthrough 23 Dec, H4).
  const loaded = useLivePackage();
  const edit = usePackageEdit();
  const hasPkg = useShellState((s) => s.pkg !== null);
  const packageSummary = useShellState((s) => s.pkg);
  const labelOpen = usePackageStore((s) => s.list.packageLabelOpen);
  const bulk = usePackageStore((s) => s.list.bulk);
  const ticks = usePackageStore((s) => s.list.ticks);
  const language = usePackageStore((s) => s.list.labelLanguage['manifest'] ?? null);
  const patch = usePackageStore((s) => s.patch);
  const actions = usePackageActions(loaded?.index ?? null, loaded?.pkg ?? null);
  const tree = usePackageTreeActions();
  /** The item whose section is being asked ("Add to the test…"). */
  const [adding, setAdding] = useState<string | null>(null);

  const showQtiNames = useShellState((s) => s.showQtiNames);
  const attention = useMemo(
    () => (loaded ? attentionOf(loaded.pkg, loaded.index, showQtiNames) : null),
    [loaded, showQtiNames],
  );
  useEffect(() => {
    setWalkList(attention?.flat ?? []);
    return () => {
      setWalkList([]);
    };
  }, [attention]);

  if (!loaded && !hasPkg)
    return (
      <UnsavedPackage
        heading={`${pk('title')} · ${pk('untitled')}`}
        intro={pk('unsaved')}
        data-package-list
      />
    );
  if (!loaded || !attention) {
    return (
      <div className="qe-pkg" data-package-list>
        <p className="qe-to-note">{pk(hasPkg ? 'unreadable' : 'noPackage')}</p>
      </div>
    );
  }
  const { pkg, index } = loaded;
  const manifestLom = cp.readLomRecords(pkg, 'manifest')[0]?.fields;
  const title =
    Object.values(manifestLom?.title ?? {})[0] ||
    (packageSummary?.name ?? '').replace(/\.zip$/i, '') ||
    pk('untitled');
  const author = manifestLom?.authors[0];
  const language1 = manifestLom?.languages[0];
  const goals = cp.readCurriculumStandards(pkg, 'manifest')?.goals.length ?? 0;
  const groupCounts = (
    [
      ['questions', 'kind.item'],
      ['tests', 'kind.test'],
      ['shared', 'kind.stimulus'],
      ['media', 'kind.media'],
      ['other', 'kind.file'],
    ] as const
  ).flatMap(([g, key]) => {
    const n = index.lines.filter((l) => l.group === g).length;
    return n ? [pk(`count.${g}`, { count: n, kind: pk(key) })] : [];
  });
  const gotoAttention = () => {
    focusSoon(() => document.getElementById('qe-attention-h'));
  };
  const summaryOf = (path: string) => {
    const line = index.byPath.get(path);
    return line && { id: path, title: line.title, folder: line.folder, draft: line.draft };
  };
  const addingItem = adding === null ? undefined : summaryOf(adding);
  const tickedResources = Object.keys(ticks).flatMap((p) => {
    const r = index.byPath.get(p)?.resource;
    return r ? [r] : [];
  });

  return (
    <div className="qe-pkg" data-package-list>
      <h2 className="qe-pkg-title" id="qe-pkg-h">
        <small>{pk('title')}</small>
        {title}
      </h2>
      <p className="qe-to-note">
        {groupCounts.length > 0 ? `${groupCounts.join(' · ')}. ` : ''}
        {pk('intro')}
      </p>
      <ArrivalReport attention={attention.flat.length} onGotoAttention={gotoAttention} />
      <section data-package-label aria-labelledby="qe-label-h">
        <h3 className="qe-to-h" id="qe-label-h">
          {pk('label.title')}
        </h3>
        <p>
          {title} · {language1 ?? pk('label.noLanguage')} ·{' '}
          {author ? pk('label.by', { name: author }) : pk('label.noAuthor')} ·{' '}
          {pk('label.goals', { count: goals })}{' '}
          <button
            type="button"
            className="qe-btn"
            data-package-label-toggle
            aria-expanded={labelOpen}
            aria-controls="qe-package-label"
            onClick={() => {
              patch({ packageLabelOpen: !labelOpen });
            }}
          >
            {pk(labelOpen ? 'label.close' : 'label.edit')}
          </button>
        </p>
        {labelOpen ? (
          <div
            className="qe-pkg-card qe-pkg-card-top"
            id="qe-package-label"
            role="group"
            aria-label={pk('label.title')}
          >
            <Label
              pkg={pkg}
              owner="manifest"
              edit={edit}
              language={language}
              onLanguage={(l) => {
                const s = usePackageStore.getState();
                s.patch({ labelLanguage: { ...s.list.labelLanguage, manifest: l } });
              }}
            />
          </div>
        ) : null}
      </section>
      <NotRightYet
        list={attention}
        pkg={pkg}
        index={index}
        onFix={(f) => {
          if (f.id === 'addToTest') setAdding(f.path);
          else void actions.fix(f);
        }}
        onUseFile={(f, target) => {
          actions.useFile(f, target);
        }}
        onSetLanguages={(f, chosen) => {
          actions.setLanguages(f, chosen);
        }}
        onOpen={actions.openDoc}
        onShowInXml={actions.showInXml}
      />
      <Contents pkg={pkg} index={index} attention={attention} edit={edit} actions={actions} />
      <section data-send aria-labelledby="qe-send-h">
        <h3 className="qe-to-h" id="qe-send-h">
          {pk('send.title')}
        </h3>
        <p>
          <button
            type="button"
            className="qe-btn"
            data-send-it
            onClick={() => {
              void controller.exportDelivery();
            }}
          >
            {pk('send.button')}
          </button>
        </p>
      </section>
      <p className="qe-to-keys" id="qe-pkg-keys">
        {pk('keys')}
      </p>
      {addingItem ? (
        <AddToTestDialog
          item={addingItem}
          tests={index.lines.flatMap((t) => (t.kind === 'test' ? (summaryOf(t.path) ?? []) : []))}
          sectionsOf={tree.sectionsOf}
          onAdd={(test, at) => {
            tree.addToTest(addingItem.id, addingItem.title, test.id, test.title, at);
          }}
          onClose={() => {
            setAdding(null);
            gotoAttention();
          }}
        />
      ) : null}
      {bulk && tickedResources.length > 0 ? (
        <LabelForMany
          pkg={pkg}
          resources={tickedResources}
          edit={edit}
          onClose={() => {
            patch({ bulk: false });
          }}
        />
      ) : null}
    </div>
  );
}
