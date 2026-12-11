import {
  cp,
  createElement,
  createItem,
  text,
  writePackage,
  type ItemDocument,
} from '@qti3-editor/qti-model';
import { act, render, type RenderResult } from '@testing-library/react';
import { useRef, useState, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { i18n } from '../../../i18n';
import { ShellContextProvider, type ShellContextValue } from '../../context';
import { createShellStore } from '../../store';
import type { PackageEdit } from '../editApi';

/** Test helpers of the label: a package with questions, an `edit` like the host's, and the XSD check of what is written. */

export function item(
  identifier: string,
  title: string,
  lang: string | undefined,
  withChoice = true,
): ItemDocument {
  const doc = createItem({ identifier, title, ...(lang === undefined ? {} : { lang }) });
  doc.root.children.push(
    createElement('qti-item-body', {}, [
      createElement('p', {}, [text('Question')]),
      ...(withChoice
        ? [
            createElement(
              'qti-choice-interaction',
              { 'response-identifier': 'RESPONSE', 'max-choices': '1' },
              [
                createElement('qti-simple-choice', { identifier: 'A' }, [text('a')]),
                createElement('qti-simple-choice', { identifier: 'B' }, [text('b')]),
              ],
            ),
          ]
        : []),
    ]),
  );
  return doc;
}

export function buildPackage(): cp.QtiPackage {
  const pkg = cp.createPackage({ identifier: 'PKG' });
  cp.addItem(pkg, item('q1', 'Spring tide', 'en'), { path: 'items/q1.xml' });
  cp.addItem(pkg, item('q2', 'Springtij', 'nl'), { path: 'items/q2.xml' });
  cp.addItem(pkg, item('q3', 'Neap tide', 'en'), { path: 'items/q3.xml' });
  cp.finalizePackage(pkg);
  return pkg;
}

export const resourceOf = (pkg: cp.QtiPackage, path: string): string =>
  cp.getResources(pkg.manifest.root).find((r) => r.href === path)?.identifier ?? '';

/** The host's `edit`: a fresh copy, `run` on it, kept when something changed. */
export function makeEdit(
  get: () => cp.QtiPackage,
  set: (p: cp.QtiPackage) => void,
  keys: string[] = [],
): PackageEdit {
  return (run, key) => {
    const copy: cp.QtiPackage = {
      manifest: structuredClone(get().manifest),
      files: new Map(get().files),
    };
    const before =
      JSON.stringify(copy.manifest) +
      [...copy.files].map(([k, v]) => k + cp.bytesToText(v)).join('');
    run(copy);
    const after =
      JSON.stringify(copy.manifest) +
      [...copy.files].map(([k, v]) => k + cp.bytesToText(v)).join('');
    if (before === after) return false;
    keys.push(key);
    set(copy);
    return true;
  };
}

export interface Harness {
  result: RenderResult;
  pkg: () => cp.QtiPackage;
  keys: string[];
  /** What the label announced to the screen reader. */
  announced: string[];
}

/** Renders `children(pkg, edit)` in the shell context with a package that `edit` changes. */
export function mount(
  start: cp.QtiPackage,
  children: (pkg: cp.QtiPackage, edit: PackageEdit) => ReactNode,
): Harness {
  const announced: string[] = [];
  // Only what the label asks of the shell: the store (QTI names), the announcer and the operating system.
  const value = {
    store: createShellStore(),
    controller: {
      announce: (t: string) => {
        announced.push(t);
      },
    },
    env: { os: 'windows' },
  } as unknown as ShellContextValue;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <I18nextProvider i18n={i18n}>
      <ShellContextProvider value={value}>{children}</ShellContextProvider>
    </I18nextProvider>
  );
  const keys: string[] = [];
  const current = { pkg: start };
  function Host() {
    const [pkg, setPkg] = useState(start);
    const ref = useRef(pkg);
    ref.current = pkg;
    current.pkg = pkg;
    const edit = makeEdit(
      () => ref.current,
      (p) => {
        current.pkg = p;
        ref.current = p;
        setPkg(p);
      },
      keys,
    );
    return <>{children(pkg, edit)}</>;
  }
  const result = render(<Host />, { wrapper });
  return { result, pkg: () => current.pkg, keys, announced };
}

export const flush = async (): Promise<void> => {
  await act(async () => {
    await Promise.resolve();
  });
};

export function manifestXml(pkg: cp.QtiPackage): string {
  const out = writePackage(pkg);
  return cp.bytesToText(out.files.get('imsmanifest.xml') as Uint8Array);
}
