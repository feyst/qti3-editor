import { cp } from '@qti3-editor/qti-model';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Line, PackageIndex } from './lines';
import { baseName } from './lines';
import { applyFix, addFiles, moveFile, removeWithReferences, type NewFile } from './fixes';
import type { Attention, Fix } from './attention';
import { packageChangeKey, usePackageStore } from './state';
import { pk, type PackageTextKey } from './texts';
import { usePackageEdit } from './usePackageEdit';

/** Asks the person for files (the system dialog); `[]` when they cancel. */
export function pickFiles(multiple: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = multiple;
    input.onchange = () => {
      resolve([...(input.files ?? [])]);
    };
    input.addEventListener('cancel', () => {
      resolve([]);
    });
    input.click();
  });
}

const read = async (f: File): Promise<NewFile> => ({
  name: f.name,
  bytes: new Uint8Array(await f.arrayBuffer()),
});

/** The text of a message of the package layer with its values filled in. */
export function modelMessage(m: cp.PackageMessage): string {
  const params = m.params ?? {};
  // The kind of a file is a word of its own in every language: a sentence per kind.
  const key = 'kind' in params ? `${m.code}.${String(params['kind'])}` : m.code;
  return editorT(key, params);
}

/**
 * What the page does to the package: the buttons of "Not right yet", the actions of a line and *Add
 * files…*. Each goes through `usePackageEdit`, so it is one undo step; each says what happened in the
 * status line.
 */
export function usePackageActions(index: PackageIndex | null, pkg: cp.QtiPackage | null) {
  const { controller } = useShell();
  const edit = usePackageEdit();
  const say = (key: PackageTextKey, params: Record<string, string | number> = {}): void => {
    controller.announce(pk(key, params));
  };

  const fix = async (f: Fix): Promise<boolean> => {
    if (!index) return false;
    if (f.id === 'openDoc') {
      openDoc(f.path);
      return true;
    }
    let bytes: Uint8Array | undefined;
    if (f.id === 'addFile') {
      const [file] = await pickFiles(false);
      if (!file) return false;
      bytes = (await read(file)).bytes;
    }
    let outcome: ReturnType<typeof applyFix> | undefined;
    const changed = edit((p) => {
      outcome = applyFix(p, index, f, bytes ? { bytes } : {});
    }, packageChangeKey(f.id));
    if (outcome) say(outcome.say.key as PackageTextKey, outcome.say.params);
    return changed;
  };

  /** "Use a file from the package…": the chosen file is the target. */
  const useFile = (f: Extract<Fix, { id: 'useFile' }>, target: string): boolean => {
    if (!index || !target) return false;
    let outcome: ReturnType<typeof applyFix> | undefined;
    const changed = edit((p) => {
      outcome = applyFix(p, index, f, { target });
    }, packageChangeKey('useFile'));
    if (outcome) say(outcome.say.key as PackageTextKey, outcome.say.params);
    return changed;
  };

  /** One language for every file that has none, as one step. */
  const setLanguages = (f: Extract<Fix, { id: 'setLanguages' }>, language: string): boolean => {
    if (!index) return false;
    let outcome: ReturnType<typeof applyFix> | undefined;
    const changed = edit((p) => {
      outcome = applyFix(p, index, f, { language });
    }, packageChangeKey(f.id));
    if (outcome) say(outcome.say.key as PackageTextKey, outcome.say.params);
    return changed;
  };

  const openDoc = (path: string): void => {
    const line = index?.byPath.get(path);
    if (!line || (line.kind !== 'item' && line.kind !== 'test' && line.kind !== 'stimulus')) return;
    controller.openItem({
      id: path,
      title: line.title,
      folder: line.folder,
      draft: line.draft,
      ...(line.kind === 'stimulus' ? { kind: 'stimulus' as const } : {}),
    });
  };

  /**
   * *Show in XML view* of a report in "Not right yet": the file it sits in opens, with its XML and
   * the caret on the element (ADR 0059).
   */
  const showInXml = (entry: Attention): void => {
    if (!entry.source || entry.inXmlOf === undefined) return;
    openDoc(entry.inXmlOf);
    controller.showInXml(entry.source);
  };

  /** A line that was open stays open under its new path. */
  const followOpen = (from: string, to: string): Record<string, boolean> => {
    const open = { ...usePackageStore.getState().list.open };
    if (open[from]) {
      Reflect.deleteProperty(open, from);
      open[to] = true;
    }
    return open;
  };

  /** Renames the file `from` to `name`; returns the refusal text (or `''` when it was renamed). */
  const rename = (from: string, name: string): string => {
    if (!pkg) return '';
    const check = cp.checkFileName(pkg, from, name);
    const refusal = check.messages.find((m) => m.severity === 'error');
    if (refusal) return modelMessage(refusal);
    if (check.to === from) return '';
    const changed = edit((p) => {
      cp.renameFileChecked(p, from, name);
    }, packageChangeKey('rename'));
    if (changed) {
      usePackageStore.getState().patch({ row: check.to, open: followOpen(from, check.to) });
      say('renamed', { from: baseName(from), to: baseName(check.to) });
    }
    return '';
  };

  const move = (path: string, folder: string): string => {
    if (!pkg) return '';
    let result: ReturnType<typeof moveFile> | undefined;
    const changed = edit((p) => {
      result = moveFile(p, path, folder);
    }, packageChangeKey('move'));
    if (result && !result.ok) return modelMessage(result.message);
    if (changed && result?.ok) {
      usePackageStore.getState().patch({ row: result.to, open: followOpen(path, result.to) });
      say('moved', { file: baseName(path), folder: folder.trim() || pk('topOfPackage') });
    }
    return '';
  };

  const remove = (line: Line): boolean => {
    if (!index) return false;
    const users = line.users.filter((u) => index.byPath.get(u)?.uses.includes(line.path));
    const changed = edit((p) => {
      removeWithReferences(p, index, line.path);
    }, packageChangeKey('remove'));
    if (changed)
      say(users.length ? 'removedFrom' : 'removedFile', {
        file: line.title,
        count: users.length,
      });
    return changed;
  };

  const add = async (): Promise<string[]> => {
    const picked = await pickFiles(true);
    if (picked.length === 0) return [];
    const files = await Promise.all(picked.map(read));
    let result: ReturnType<typeof addFiles> | undefined;
    edit((p) => {
      result = addFiles(p, files, '', controller.chosenFiles());
    }, packageChangeKey('add'));
    if (!result) return [];
    const store = usePackageStore.getState();
    store.patch({
      added: {
        ...store.list.added,
        ...Object.fromEntries(result.added.map((a) => [a, true as const])),
      },
    });
    if (result.refused.length)
      say('addRefused', {
        file: result.refused[0]?.name ?? '',
        reason: result.refused[0] ? modelMessage(result.refused[0].message) : '',
      });
    else say('added', { count: result.added.length, file: baseName(result.added[0] ?? '') });
    return [...result.added];
  };

  const replace = async (line: Line): Promise<boolean> => {
    const [picked] = await pickFiles(false);
    if (!picked) return false;
    const file = await read(picked);
    const changed = edit((p) => {
      p.files.set(line.path, file.bytes);
    }, packageChangeKey('replace'));
    if (changed) say('replaced', { file: line.name });
    return changed;
  };

  return {
    fix,
    useFile,
    setLanguages,
    openDoc,
    showInXml,
    rename,
    move,
    remove,
    add,
    replace,
    say,
  };
}
