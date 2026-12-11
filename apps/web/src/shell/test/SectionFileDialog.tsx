import { testOutline } from '@qti3-editor/editor';
import { getAttribute } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useId, useMemo, useState } from 'react';
import { useShell, useShellState } from '../context';
import type { Doc } from '../store';
import { tt } from './texts';
import { useTest } from './useTest';

export interface SectionFileInfo {
  readonly path: string;
  readonly title: string;
  readonly identifier: string;
  /** Number of sections and questions in it. */
  readonly children: number;
}

/** The section files of the open package (a `qti-assessment-section` as root, impl§6.2.8). */
export function useSectionFiles(doc: Doc): SectionFileInfo[] {
  const test = useTest(doc);
  const pkg = useShellState((s) => s.pkg);
  const filePath = test.state?.filePath;
  return useMemo(() => {
    const out: SectionFileInfo[] = [];
    for (const item of pkg?.items ?? []) {
      if (item.id === filePath) continue;
      const text = test.controller.packageText(item.id);
      const section = text === null ? null : testOutline.readSectionFile(text);
      if (!section) continue;
      out.push({
        path: item.id,
        title: getAttribute(section, 'title') ?? item.title,
        identifier: getAttribute(section, 'identifier') ?? '',
        children: testOutline.outlineChildren(section).length,
      });
    }
    return out;
  }, [pkg, filePath, test.controller]);
}

/**
 * Test › *Insert section from file…* (ADR 0046 aanvulling 2026-12-05 §2): a section file of the
 * package goes into the test as a `qti-assessment-section-ref` (info§7.5), where *Add section*
 * would put a section. The same file may be used more than once; each ref gets its own identifier
 * (TEST-04).
 */
export function SectionFileDialog({
  doc,
  at,
  onClose,
}: {
  doc: Doc;
  at: testOutline.NodePath;
  onClose: () => void;
}) {
  const { env } = useShell();
  const test = useTest(doc);
  const ids = useId();
  const files = useSectionFiles(doc);
  const [chosen, setChosen] = useState(files[0]?.path ?? '');
  const state = test.state;
  if (!state) return null;
  const inTest = new Set(
    testOutline
      .outlineRows(state.doc, { show: 'all', collapsed: new Set() })
      .filter((r) => r.kind === 'sectionRef' && r.href)
      .map((r) => testOutline.resolveHref(state.filePath, r.href ?? '')),
  );
  const file = files.find((f) => f.path === chosen);

  const add = () => {
    if (!file) return;
    test.apply(
      testOutline.addSectionRef(
        state.doc,
        at,
        testOutline.relativeHref(state.filePath, file.path),
        file.title,
      ),
    );
  };
  const buttons: DialogButton[] = [
    { id: 'add', label: tt('sectionFile.ok'), role: 'default', disabled: !file, onPress: add },
    { id: 'cancel', label: tt('add.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={tt('sectionFile.title')}
      os={env.os}
      buttons={buttons}
      onClose={onClose}
      dialogId="test-section-file"
    >
      <p className="qe-to-note">{tt('sectionFile.intro')}</p>
      {files.length === 0 ? (
        <p>{tt('sectionFile.none')}</p>
      ) : (
        <fieldset className="qe-to-add-list">
          <legend>{tt('sectionFile.list')}</legend>
          <ul>
            {files.map((f, i) => (
              <li key={f.path}>
                <label>
                  <input
                    type="radio"
                    name={`${ids}-file`}
                    value={f.path}
                    checked={chosen === f.path}
                    data-control-id="test.sectionFile.pick"
                    data-autofocus={i === 0 ? true : undefined}
                    onChange={() => {
                      setChosen(f.path);
                    }}
                  />{' '}
                  <span>{f.title}</span> <code className="qe-to-id">{f.path}</code>
                  <span className="qe-to-intest">
                    {' '}
                    · {tt('sectionFile.count', { count: f.children })}
                    {inTest.has(f.path) ? ` · ${tt('sectionFile.inTest')}` : ''}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
    </ShellDialog>
  );
}
