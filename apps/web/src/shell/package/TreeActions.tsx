import { testOutline } from '@qti3-editor/editor';
import { cp, parseXml, serializeXml } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useMemo, useState } from 'react';
import { useShell } from '../context';
import type { PackageItemSummary } from '../store';
import { duplicateItem } from './duplicate';
import { removeWithReferences } from './fixes';
import { indexPackage } from './lines';
import { packageChangeKey } from './state';
import { pk } from './texts';
import { usePackageEdit } from './usePackageEdit';

/**
 * What the menu of a file in the package tree does (ux-jury P2-5). Each change goes through
 * `usePackageEdit`, so it is written into the open package like the same change in the packing list
 * (references follow a rename, a delete takes the references out). A file that is open in a tab is
 * not changed from here: the edit says so.
 */

export function usePackageTreeActions() {
  const { controller } = useShell();
  const edit = usePackageEdit();
  const say = (text: string) => {
    controller.announce(text);
  };
  const open = () => {
    const data = controller.packageData();
    return data ? cp.openPackageData(data).opened?.package : undefined;
  };

  /**
   * Gives the document another title: the `title` of its root element, which is what the tree and the
   * packing list show. The file keeps its name, so nothing that points at it changes. Returns the
   * refusal text, or `''` when it was changed. A question that is open in a tab takes the title in
   * its tab (`openTitle`) and writes it with its next save.
   */
  const rename = (path: string, title: string, openTitle?: (title: string) => void): string => {
    if (title.trim() === '') return pk('tree.emptyTitle');
    if (openTitle) {
      openTitle(title);
      say(pk('tree.renamed', { to: title }));
      return '';
    }
    const changed = edit((p) => {
      const bytes = p.files.get(path);
      if (!bytes) return;
      const doc = parseXml(cp.bytesToText(bytes));
      doc.root.attributes['title'] = title;
      p.files.set(path, cp.textToBytes(serializeXml(doc)));
    }, packageChangeKey('retitle'));
    if (changed) say(pk('tree.renamed', { to: title }));
    return '';
  };

  const duplicate = (path: string, title: string): string | null => {
    let result: ReturnType<typeof duplicateItem> | undefined;
    const changed = edit((p) => {
      result = duplicateItem(p, path, pk('tree.copySuffix'));
    }, packageChangeKey('duplicate'));
    if (result?.ok && changed) {
      say(pk('tree.duplicated', { name: title, copy: `${title} ${pk('tree.copySuffix')}` }));
      return result.to;
    }
    if (result && !result.ok) say(pk('tree.cannotDuplicate', { name: title }));
    return null;
  };

  /** How many other documents point at the file (they lose the reference when it is deleted). */
  const usersOf = (path: string): number => {
    const pkg = open();
    if (!pkg) return 0;
    const index = indexPackage(pkg);
    const line = index.byPath.get(path);
    return (line?.users ?? []).filter((u) => index.byPath.get(u)?.uses.includes(path)).length;
  };

  const remove = (path: string, title: string): boolean => {
    const pkg = open();
    if (!pkg) return false;
    const index = indexPackage(pkg);
    const changed = edit((p) => {
      removeWithReferences(p, index, path);
    }, packageChangeKey('remove'));
    if (changed) say(pk('tree.deleted', { name: title }));
    return changed;
  };

  /** The sections of a test of the package, in order: where a question can be added. */
  const sectionsOf = (testPath: string): { path: testOutline.NodePath; title: string }[] => {
    const bytes = open()?.files.get(testPath);
    if (!bytes) return [];
    try {
      const doc = testOutline.readTestDocument(cp.bytesToText(bytes));
      return testOutline
        .outlineRows(doc, { show: 'headings', collapsed: new Set() })
        .filter((r) => r.kind === 'section')
        .map((r) => ({ path: r.path, title: r.title }));
    } catch {
      return [];
    }
  };

  /** Adds the question as the last item of a section of a test: an item ref with its identifier and a relative `href`. */
  const addToTest = (
    questionPath: string,
    title: string,
    testPath: string,
    testTitle: string,
    section: { path: testOutline.NodePath; title: string },
  ): boolean => {
    const outcome = { again: false };
    const changed = edit((p) => {
      const question = p.files.get(questionPath);
      const target = p.files.get(testPath);
      if (!question || !target) return;
      const doc = testOutline.readTestDocument(cp.bytesToText(target));
      const identifier =
        /<qti-assessment-item\b[^>]*\sidentifier\s*=\s*"([^"]*)"/.exec(
          cp.bytesToText(question),
        )?.[1] ?? '';
      const result = testOutline.addItems(doc, section.path, [
        {
          identifier: identifier || questionPath.replace(/^.*\/|\.xml$/g, ''),
          href: testOutline.relativeHref(testPath, questionPath),
        },
      ]);
      if (!result.changed) return;
      outcome.again = result.message === 'itemAddedAgain';
      p.files.set(testPath, cp.textToBytes(testOutline.writeTestDocument(result.doc)));
    }, packageChangeKey('addToTest'));
    if (changed)
      say(
        pk('tree.added', { name: title, section: section.title, test: testTitle }) +
          (outcome.again ? ` ${pk('tree.addAgain', { name: title })}` : ''),
      );
    return changed;
  };

  return { rename, duplicate, remove, usersOf, sectionsOf, addToTest };
}

/** The Rename… dialog: the name of the file without its extension; a refused name keeps it open. */
export function RenameDialog({
  item,
  initial,
  onRename,
  onClose,
}: {
  item: PackageItemSummary;
  initial: string;
  onRename: (name: string) => string;
  onClose: (renamed: boolean) => void;
}) {
  const { env } = useShell();
  const [name, setName] = useState(initial);
  const [refusal, setRefusal] = useState('');
  const apply = () => {
    const reason = onRename(name.trim());
    if (reason) {
      setRefusal(reason);
      return;
    }
    onClose(true);
  };
  const buttons: DialogButton[] = [
    { id: 'rename', label: pk('tree.renameOk'), role: 'default', onPress: apply, keepOpen: true },
    { id: 'cancel', label: pk('tree.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={pk('tree.renameTitle', { name: item.title })}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        onClose(false);
      }}
      dialogId="package-tree-rename"
    >
      <label className="qe-field">
        <span className="qe-field-label">{pk('tree.renameLabel')}</span>
        <input
          type="text"
          className="qe-input"
          aria-invalid={refusal ? true : undefined}
          aria-describedby={refusal ? 'qe-tree-rename-why' : undefined}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setRefusal('');
          }}
        />
      </label>
      {refusal ? (
        <p id="qe-tree-rename-why" role="alert" className="qe-error">
          {refusal}
        </p>
      ) : null}
    </ShellDialog>
  );
}

/** The Delete dialog: says what goes, and asks (a file in a package is not given back by Ctrl+Z here). */
export function DeleteDialog({
  item,
  users,
  onDelete,
  onClose,
}: {
  item: PackageItemSummary;
  users: number;
  onDelete: () => void;
  onClose: (deleted: boolean) => void;
}) {
  const { env } = useShell();
  const buttons: DialogButton[] = [
    {
      id: 'delete',
      label: pk('tree.deleteOk'),
      role: 'default',
      onPress: () => {
        onDelete();
        onClose(true);
      },
      keepOpen: true,
    },
    { id: 'cancel', label: pk('tree.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={pk('tree.deleteTitle', { name: item.title })}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        onClose(false);
      }}
      dialogId="package-tree-delete"
    >
      <p>
        {users > 0
          ? pk('tree.deleteBodyUsed', { name: item.title, count: users })
          : pk('tree.deleteBody', { name: item.title })}
      </p>
    </ShellDialog>
  );
}

/** The Add to test… dialog: the test (when the package has more than one) and the section. */
export function AddToTestDialog({
  item,
  tests,
  sectionsOf,
  onAdd,
  onClose,
}: {
  item: PackageItemSummary;
  tests: readonly PackageItemSummary[];
  sectionsOf: (testPath: string) => { path: testOutline.NodePath; title: string }[];
  onAdd: (test: PackageItemSummary, section: { path: testOutline.NodePath; title: string }) => void;
  onClose: (added: boolean) => void;
}) {
  const { env } = useShell();
  const [testId, setTestId] = useState(tests[0]?.id ?? '');
  const [sectionKey, setSectionKey] = useState('');
  const sections = useMemo(() => sectionsOf(testId), [sectionsOf, testId]);
  const section = sections.find((s) => s.path.join('.') === sectionKey) ?? sections[0];
  const test = tests.find((t) => t.id === testId);
  const buttons: DialogButton[] = [
    {
      id: 'add',
      controlId: 'package.tree.addToTest',
      label: pk('tree.addOk'),
      role: 'default',
      disabled: !section || !test,
      onPress: () => {
        if (!section || !test) return;
        onAdd(test, section);
        onClose(true);
      },
      keepOpen: true,
    },
    { id: 'cancel', label: pk('tree.cancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={pk('tree.addTitle', { name: item.title })}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        onClose(false);
      }}
      dialogId="package-tree-add-to-test"
    >
      {tests.length > 1 ? (
        <label className="qe-field">
          <span className="qe-field-label">{pk('tree.addTest')}</span>
          <select
            className="qe-input"
            value={testId}
            data-control-id="package.tree.addToTest.test"
            onChange={(e) => {
              setTestId(e.target.value);
              setSectionKey('');
            }}
          >
            {tests.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="qe-field">
        <span className="qe-field-label">{pk('tree.addSection')}</span>
        <select
          className="qe-input"
          value={section?.path.join('.') ?? ''}
          data-control-id="package.tree.addToTest.section"
          onChange={(e) => {
            setSectionKey(e.target.value);
          }}
        >
          {sections.map((s) => (
            <option key={s.path.join('.')} value={s.path.join('.')}>
              {s.title}
            </option>
          ))}
        </select>
      </label>
      {sections.length === 0 ? <p role="alert">{pk('tree.addNoSection')}</p> : null}
    </ShellDialog>
  );
}
