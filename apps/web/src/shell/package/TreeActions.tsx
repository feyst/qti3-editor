import { cp, parseXml, serializeXml } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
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

  return { rename, duplicate, remove, usersOf };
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
