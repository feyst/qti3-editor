import { sharedText } from '@qti3-editor/editor';
import { cp } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useId, useMemo, useState } from 'react';
import { useShell, useShellState } from '../context';
import type { ShellController } from '../controller';
import { modelMessage } from '../package/actions';
import {
  applyToOpenItem,
  insertableTexts,
  packageNow,
  refusalOf,
  selectedBlocks,
  useItemSharedStore,
} from './itemShared';
import { sheetChangeKey } from './state';
import { st } from './texts';

/** *Insert › Shared text…* (Ctrl+Alt+T): checks that it can, then opens the dialog. */
export function openInsertSharedText(controller: ShellController, docId: string | null): void {
  if (!docId) return;
  const refused = refusalOf(controller, docId);
  const pkg = packageNow(controller, docId);
  if (refused || !pkg) {
    controller.announce(st(`item.${refused ?? 'noPackage'}`));
    return;
  }
  if (insertableTexts(pkg, controller.pathOfDoc(docId)).length === 0) {
    const any = cp
      .getResources(pkg.manifest.root)
      .some((r) => cp.canonicalResourceType(r.type) === 'imsqti_stimulus_xmlv3p0');
    controller.announce(st(any ? 'item.usesAll' : 'item.noTexts'));
    return;
  }
  useItemSharedStore.getState().set({ kind: 'insert', docId });
}

const close = (controller: ShellController) => {
  useItemSharedStore.getState().set(null);
  controller.focusDocument();
};

/**
 * *Insert shared text…* (ADR 0050, variant B): the shared texts of the package that this question
 * does not show yet, each with the number of questions that use it. The question gets a
 * `qti-assessment-stimulus-ref` (info§7.6) and its resource the dependency (PKG-03). A question can
 * show several shared texts.
 */
function InsertDialog({ docId }: { docId: string }) {
  const { env, controller } = useShell();
  const ids = useId();
  const title = useShellState((s) => s.docs.find((d) => d.id === docId)?.attrs.title ?? docId);
  const texts = useMemo(() => {
    const pkg = packageNow(controller, docId);
    return pkg ? insertableTexts(pkg, controller.pathOfDoc(docId)) : [];
  }, [controller, docId]);
  const already = useMemo(
    () =>
      controller.page
        .currentItem(docId)
        ?.root.children.filter(
          (c) => c.kind === 'element' && c.name === 'qti-assessment-stimulus-ref',
        ).length ?? 0,
    [controller, docId],
  );
  const [choice, setChoice] = useState(texts[0]?.path ?? '');
  const chosen = texts.find((t) => t.path === choice);

  const ok = () => {
    if (!chosen) return;
    const done = applyToOpenItem(
      controller,
      docId,
      (pkg) => cp.linkSharedText(pkg, controller.pathOfDoc(docId), chosen.path).ok,
      sheetChangeKey('insert'),
    );
    controller.announce(
      done
        ? st('item.inserted', { text: chosen.title, question: title, count: already + 1 })
        : st('linkRefused', { title: chosen.title }),
    );
  };
  const buttons: DialogButton[] = [
    { id: 'ok', label: st('item.insertOk'), role: 'default', disabled: !chosen, onPress: ok },
    { id: 'cancel', label: st('dialog.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={st('item.insertTitle', { question: title })}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close(controller);
      }}
      dialogId="shared-insert"
    >
      <fieldset className="qe-to-add-list">
        <legend>{st('item.insertLegend')}</legend>
        <ul>
          {texts.map((t) => (
            <li key={t.path}>
              <label>
                <input
                  type="radio"
                  name={`${ids}-text`}
                  value={t.path}
                  checked={choice === t.path}
                  data-insert-text={t.path}
                  data-autofocus={choice === t.path ? true : undefined}
                  onChange={() => {
                    setChoice(t.path);
                  }}
                />{' '}
                {t.title}{' '}
                <span className="qe-to-note">· {st('item.usedBy', { count: t.usedBy })}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      {already ? (
        <p className="qe-to-note">{st('item.already', { question: title, count: already })}</p>
      ) : null}
      <p className="qe-to-note">{st('item.insertNote')}</p>
    </ShellDialog>
  );
}

/**
 * *Insert › Make shared text…* (Ctrl+Alt+S): the blocks of the selection (top-level blocks of the
 * page, which are the elements of `qti-item-body`) become a shared text. Refused before the dialog
 * opens when nothing is selected or when the blocks hold what a shared text cannot (ADR 0050 §7).
 */
export function openMakeSharedText(controller: ShellController, docId: string | null): void {
  if (!docId) return;
  const refused = refusalOf(controller, docId);
  const pkg = packageNow(controller, docId);
  if (refused || !pkg) {
    controller.announce(st(`item.${refused ?? 'noPackage'}`));
    return;
  }
  const view = controller.page.editor(docId)?.view;
  const item = controller.page.currentItem(docId);
  const blocks = view ? selectedBlocks(view.state) : [];
  const body = item?.root.children.find((c) => c.kind === 'element' && c.name === 'qti-item-body');
  const elements =
    body?.kind === 'element' ? body.children.filter((c) => c.kind === 'element').length : -1;
  // One block of the page is one element of `qti-item-body`; when they do not line up, refuse.
  if (!view || blocks.length === 0 || elements !== view.state.doc.childCount) {
    controller.announce(st('item.selectFirst'));
    return;
  }
  const doc = view.state.doc;
  const heading = blocks.map((i) => doc.child(i)).find((n) => n.type.name === 'heading');
  const title = heading?.textContent.trim() || st('item.defaultTitle');
  // A dry run on a copy: the refusal of the model is said before the dialog opens.
  const dry = cp.makeSharedText(pkg, controller.pathOfDoc(docId), {
    blocks,
    title,
    path: sharedText.sharedTextPath(pkg, title),
  });
  if (!dry.ok) {
    const first = dry.messages[0];
    controller.announce(first ? modelMessage(first) : st('item.selectFirst'));
    return;
  }
  useItemSharedStore.getState().set({ kind: 'make', docId, blocks, title });
}

/**
 * *Make shared text…* (ADR 0050, variant B): the selected blocks become a document of their own
 * (`qti-assessment-stimulus`, info§4.3) that other questions can use; the question gets a
 * `qti-assessment-stimulus-ref` (info§7.6) and the dependency (PKG-03). The glossary entries the
 * text uses and the style sheet go along (CAT-01 does not arise); questions and scoring stay.
 */
function MakeDialog({
  docId,
  blocks,
  title: start,
}: {
  docId: string;
  blocks: number[];
  title: string;
}) {
  const { env, controller } = useShell();
  const question = useShellState((s) => s.docs.find((d) => d.id === docId)?.attrs.title ?? docId);
  const [title, setTitle] = useState(start);
  const path = useMemo(() => {
    const pkg = packageNow(controller, docId);
    return pkg ? sharedText.sharedTextPath(pkg, title.trim() || start) : '';
  }, [controller, docId, title, start]);

  const ok = () => {
    const name = title.trim() || start;
    let messages: readonly cp.PackageMessage[] = [];
    const done = applyToOpenItem(
      controller,
      docId,
      (pkg) => {
        const result = cp.makeSharedText(pkg, controller.pathOfDoc(docId), {
          blocks,
          title: name,
          path,
        });
        messages = result.messages;
        return result.ok;
      },
      sheetChangeKey('make'),
    );
    const first = messages[0];
    if (done) controller.announce(st('item.made', { text: name, path, question }));
    else if (first) controller.announce(modelMessage(first));
  };
  const buttons: DialogButton[] = [
    { id: 'ok', label: st('item.makeOk'), role: 'default', onPress: ok },
    { id: 'cancel', label: st('dialog.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={st('item.makeTitle')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        close(controller);
      }}
      dialogId="shared-make"
    >
      <p className="qe-to-note">{st('item.makeNote', { count: blocks.length })}</p>
      <label className="qe-sheet-field">
        <span>{st('item.makeTitleLabel')}</span>
        <input
          type="text"
          className="qe-input"
          data-autofocus
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
          }}
        />
        <span className="qe-prop-hint">{st('item.makeFile', { path })}</span>
      </label>
      <ul className="qe-to-note">
        <li>{st('item.makeAlong')}</li>
        <li>{st('item.makeStays', { question })}</li>
        <li>{st('item.makePlace')}</li>
      </ul>
    </ShellDialog>
  );
}

/** The dialogs about shared texts that act on the open question (rendered by the shell). */
export function ItemSharedDialogs() {
  const dialog = useItemSharedStore((s) => s.dialog);
  if (dialog?.kind === 'insert') return <InsertDialog key={dialog.docId} docId={dialog.docId} />;
  if (dialog?.kind === 'make')
    return (
      <MakeDialog
        key={dialog.docId}
        docId={dialog.docId}
        blocks={dialog.blocks}
        title={dialog.title}
      />
    );
  return null;
}
