import { sharedText } from '@qti3-editor/editor';
import { cp } from '@qti3-editor/qti-model';
import { PropertyRow, PropertySection } from '@qti3-editor/ui';
import { useShell, useShellState } from '../context';
import type { ShellController } from '../controller';
import { focusSoon } from '../focus';
import { tryParseItem } from '../itemModel';
import type { Doc } from '../store';
import { useHeadStore } from './headState';
import { packageNow } from './itemShared';
import { sheetChangeKey, useSheetStore } from './state';
import { st } from './texts';

const PLACES = ['player', 'above', 'left', 'right'] as const;

/** "q1, q2": the file names of the questions. */
const names = (paths: readonly string[]): string =>
  paths.map((p) => (p.split('/').pop() ?? p).replace(/\.xml$/, '')).join(', ');

/**
 * *Use in other questions…* from the question (ADR 0050 herstelpunt 5): the package sheet opens on
 * the column of the text with its dialog, as Enter on that column does.
 */
function openUseIn(controller: ShellController, path: string): void {
  controller.openSharedSheet();
  const data = controller.packageData();
  const pkg = data ? cp.openPackageData(data).opened?.package : undefined;
  const col = pkg
    ? sharedText.readSheet(pkg).columns.findIndex((c) => c.kind === 'stimulus' && c.path === path)
    : -1;
  const store = useSheetStore.getState();
  store.patch({
    ...(col >= 0 ? { active: { row: store.sheet.active.row, col }, anchor: null } : {}),
    dialog: { kind: 'useIn', path, items: [] },
  });
}

/**
 * Properties of a shared text in the question (ADR 0050 step 3b), when its grey head has the
 * focus: which questions use it, where this question shows it (impl§3.7.7, ADR 0040; one step of
 * the page, Ctrl+Z takes it back), and the actions *Edit the text*, *Use in other questions…* and
 * *Remove from this question*.
 */
export function HeadProperties({ doc, refIdentifier }: { doc: Doc; refIdentifier: string }) {
  const { controller } = useShell();
  const showQti = useShellState((s) => s.showQtiNames);
  const item = controller.page.currentItem(doc.id);
  const pkg = packageNow(controller, doc.id);
  const head =
    pkg && item
      ? sharedText
          .sharedTextsIn(pkg, controller.pathOfDoc(doc.id), item)
          .find((h) => h.refIdentifier === refIdentifier)
      : undefined;
  if (!item || !head) return null;
  const place = sharedText.placeOf(item, refIdentifier);
  const others = head.usedBy.filter((p) => p !== controller.pathOfDoc(doc.id));

  const focusHead = () => {
    focusSoon(() =>
      document.querySelector<HTMLElement>(`[data-shared-head="${CSS.escape(refIdentifier)}"]`),
    );
  };
  const setPlace = (next: (typeof PLACES)[number]) => {
    const done = controller.page.replaceItem(
      doc.id,
      (now) => sharedText.placeInItem(now, refIdentifier, next),
      sheetChangeKey(`head-place-${refIdentifier}`),
    );
    if (done)
      controller.announce(
        st('head.props.placed', { title: head.title, place: st(`head.place.${next}`) }),
      );
  };
  /**
   * *Place at the cursor* (ADR 0050 step 3b): before the block of the page with the cursor (one
   * block is one element of `qti-item-body`), one step of the page. Not while the text stands
   * beside the item: then the row is one block.
   */
  const placeHere = () => {
    const view = controller.page.editor(doc.id)?.view;
    const body = item.root.children.find((c) => c.kind === 'element' && c.name === 'qti-item-body');
    const blocks =
      body?.kind === 'element' ? body.children.filter((c) => c.kind === 'element').length : -1;
    if (place === 'left' || place === 'right') {
      controller.announce(st('head.props.placeHereRow'));
      return;
    }
    if (!view || blocks !== view.state.doc.childCount) return;
    const index = view.state.selection.$from.index(0);
    const done = controller.page.replaceItem(
      doc.id,
      (now) => sharedText.placeAtBlock(now, refIdentifier, index),
      sheetChangeKey(`head-here-${refIdentifier}`),
    );
    controller.announce(
      st(done ? 'head.props.placedHere' : 'head.props.placeHereNone', { title: head.title }),
    );
  };
  const remove = () => {
    const p = packageNow(controller, doc.id);
    if (!p) return;
    const r = cp.unlinkSharedText(p, controller.pathOfDoc(doc.id), refIdentifier);
    const next = r.ok
      ? tryParseItem(cp.bytesToText(p.files.get(controller.pathOfDoc(doc.id)) ?? new Uint8Array()))
      : null;
    if (!next) return;
    if (
      !controller.page.replaceItem(
        doc.id,
        () => next,
        sheetChangeKey(`head-remove-${refIdentifier}`),
      )
    )
      return;
    useHeadStore.getState().select(null);
    controller.announce(st('head.props.removed', { title: head.title }));
    focusSoon(() => controller.page.editor(doc.id)?.view.dom ?? null);
  };

  return (
    <div data-head-properties={refIdentifier}>
      <p className="qe-breadcrumb">{st('head.props.crumb', { title: head.title })}</p>
      <PropertySection title={st('head.props.title')}>
        {head.missing ? (
          <p className="qe-to-note">{st('head.props.missing')}</p>
        ) : (
          <>
            <p className="qe-to-line" data-head-used-by>
              {others.length === 0
                ? st('head.props.usedByOne')
                : `${st('head.props.usedBy')}: ${names(head.usedBy)}`}
            </p>
            <PropertyRow
              controlId="shared.place"
              label={st('props.place')}
              qtiName="data-stimulus-idref"
              showQtiName={showQti}
              hint={st('props.placeHint')}
            >
              {(f) => (
                <select
                  {...f}
                  className="qe-input"
                  value={place}
                  onChange={(e) => {
                    setPlace(e.target.value as (typeof PLACES)[number]);
                  }}
                >
                  {place === 'other' ? (
                    <option value="other">{st('props.place.other')}</option>
                  ) : null}
                  {PLACES.map((p) => (
                    <option key={p} value={p}>
                      {st(`props.place.${p}`)}
                    </option>
                  ))}
                </select>
              )}
            </PropertyRow>
            <p className="qe-to-line">
              <button type="button" className="qe-btn" data-head-place-here onClick={placeHere}>
                {st('head.props.placeHere')}
              </button>{' '}
              <span className="qe-prop-hint">{st('head.props.placeHereHint')}</span>
            </p>
          </>
        )}
        <p className="qe-to-line">
          {head.missing ? null : (
            <button
              type="button"
              className="qe-btn"
              data-head-edit
              onClick={() => {
                if (!head.path) return;
                useHeadStore.getState().open({ docId: doc.id, path: head.path, refIdentifier });
                focusHead();
              }}
            >
              {st('head.props.edit')}
            </button>
          )}{' '}
          {head.missing || !head.path ? null : (
            <button
              type="button"
              className="qe-btn"
              data-head-use-in
              onClick={() => {
                if (head.path) openUseIn(controller, head.path);
              }}
            >
              {st('head.props.useIn')}
            </button>
          )}{' '}
          <button type="button" className="qe-btn" data-head-remove onClick={remove}>
            {st('head.props.remove')}
          </button>
        </p>
      </PropertySection>
    </div>
  );
}
