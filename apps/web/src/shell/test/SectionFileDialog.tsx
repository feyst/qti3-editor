import { testOutline } from '@qti3-editor/editor';
import { cp, getAttribute } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useId, useMemo, useRef, useState } from 'react';
import { useShell, useShellState } from '../context';
import { fragmentFiles, importFragment } from '../include/ops';
import { freeSectionPath, writeSectionFile } from './sectionFiles';
import type { Doc } from '../store';
import { snapshotFiles } from '../undoJournal';
import { tieFilesToTestStep } from './testFiles';
import { tt } from './texts';
import { useTest } from './useTest';

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_-]*$/;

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

/** What a fragment of a section may start with: a section part (info§2.12, INC-03). */
const SECTION_PARTS = new Set([
  'qti-assessment-item-ref',
  'qti-assessment-section',
  'qti-assessment-section-ref',
]);

export interface FragmentFileInfo {
  readonly path: string;
  /** The root element of the file; the fragment fits a section when it is a section part. */
  readonly root: string;
  readonly fits: boolean;
}

const rootOf = (text: string): string =>
  /<(?:[\w-]+:)?([\w-]+)[\s/>]/.exec(text.replace(/^<\?xml[^>]*\?>|<!--[\s\S]*?-->/g, ''))?.[1] ??
  '';

/** The fragments of the open package (resource type `imsqti_fragment_xmlv3p0`) with their root. */
export function useFragmentFiles(): FragmentFileInfo[] {
  const { controller } = useShell();
  const data = controller.packageData();
  return useMemo(() => {
    const pkg = data ? (cp.openPackageData(data).opened?.package ?? null) : null;
    if (!pkg) return [];
    return fragmentFiles(pkg).map((f) => {
      const root = rootOf(controller.packageText(f.path) ?? '');
      return { path: f.path, root, fits: SECTION_PARTS.has(root) };
    });
  }, [data, controller]);
}

/**
 * Test › *Insert from file…* (ADR 0046 aanvulling 2026-12-05 §2, ADR 0019 aanvulling 2026-12-18) (ADR 0046 aanvulling 2026-12-05 §2): a section file of the
 * package goes into the test as a `qti-assessment-section-ref` (info§7.5), where *Add section*
 * would put a section. The same file may be used more than once; each ref gets its own identifier
 * (TEST-04). *Insert as* chooses between that reference and *Fragment (include)* (`xi:include`,
 * info§2.12): a fragment can only be included; a section file either way. A file from the computer
 * can be imported as a fragment first.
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
  const { controller } = useShell();
  const sections = useSectionFiles(doc);
  const fragments = useFragmentFiles();
  const files = useMemo(
    () => [
      ...sections.map((f) => ({ ...f, fragment: false, fits: true, root: '' })),
      ...fragments
        .filter((f) => !sections.some((x) => x.path === f.path))
        .map((f) => ({
          path: f.path,
          title: f.path,
          identifier: '',
          children: 0,
          fragment: true,
          fits: f.fits,
          root: f.root,
        })),
    ],
    [sections, fragments],
  );
  const firstUsable = files.find((f) => f.fits)?.path ?? '';
  const [chosen, setChosen] = useState(firstUsable);
  const [as, setAs] = useState<'ref' | 'include'>('ref');
  const [identifier, setIdentifier] = useState('');
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  /** The files of the package before this dialog imported a fragment (ADR 0062 §2c, G5). */
  const since = useRef<ReadonlyMap<string, Uint8Array> | null>(null);
  const state = test.state;
  if (!state) return null;
  const inTest = new Set(
    testOutline
      .outlineRows(state.doc, { show: 'all', collapsed: new Set() })
      .filter((r) => r.kind === 'sectionRef' && r.href)
      .map((r) => testOutline.resolveHref(state.filePath, r.href ?? '')),
  );
  const file = files.find((f) => f.path === chosen);
  // A fragment can only be included; Identifier belongs to the reference.
  const mode: 'ref' | 'include' = file?.fragment ? 'include' : as;
  const typed = identifier.trim();
  const problem =
    mode === 'include' || typed === ''
      ? null
      : !IDENTIFIER.test(typed)
        ? tt('props.identifierBad')
        : testOutline.identifiersIn(state.doc).has(typed)
          ? tt('sectionFile.identifierTaken')
          : null;

  /** A file imported here belongs to the step that adds it: Ctrl+Z takes both away. */
  const tie = (changed: boolean) => {
    const then = since.current;
    if (changed && then)
      tieFilesToTestStep(doc.id, then, snapshotFiles(controller.packageData()?.files));
  };
  const add = () => {
    if (!file) return;
    if (mode === 'include') {
      tie(
        test.apply(
          testOutline.addInclude(
            state.doc,
            at,
            testOutline.relativeHref(state.filePath, file.path),
          ),
        ),
      );
      return;
    }
    tie(
      test.apply(
        testOutline.addSectionRef(
          state.doc,
          at,
          testOutline.relativeHref(state.filePath, file.path),
          file.title,
          typed,
        ),
      ),
    );
  };
  const importFile = async (picked: File | undefined) => {
    if (!picked) return;
    const data = controller.packageData();
    const pkg = data ? (cp.openPackageData(data).opened?.package ?? null) : null;
    if (!pkg) return;
    const bytes = new Uint8Array(await picked.arrayBuffer());
    const done = importFragment(pkg, state.filePath, `fragments/${picked.name}`, bytes);
    if (!done.ok || done.path === undefined) {
      setError(tt('sectionFile.importFailed', { name: picked.name }));
      return;
    }
    setError('');
    since.current ??= snapshotFiles(data?.files);
    controller.setPackageFiles(done.files, doc.id, `include-import:${done.path}`);
    setChosen(done.path);
    controller.announce(tt('sectionFile.imported', { path: done.path }));
  };
  const newFile = () => {
    const data = controller.packageData();
    if (!data) return;
    const taken = new Set(data.files.map((f) => f.path));
    const title = tt('sectionFile.newTitle');
    const created = testOutline.newSectionFile(state.doc, at, {
      testPath: state.filePath,
      filePath: freeSectionPath(state.filePath, 'new-section.xml', taken),
      title,
    });
    if (!created.edit.changed) {
      test.apply(created.edit);
      return;
    }
    const written = writeSectionFile(data, state.filePath, created.file);
    if (!written.ok) return;
    const then = snapshotFiles(data.files);
    controller.setPackageFiles(written.files, doc.id, `section-file:${created.file.path}`);
    if (test.apply(created.edit))
      tieFilesToTestStep(doc.id, then, snapshotFiles(controller.packageData()?.files));
  };
  const buttons: DialogButton[] = [
    {
      id: 'add',
      label: tt('sectionFile.ok'),
      role: 'default',
      disabled: !file || problem !== null,
      onPress: add,
    },
    {
      id: 'new',
      label: tt('sectionFile.new'),
      role: 'normal',
      onPress: newFile,
    },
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
                    disabled={!f.fits}
                    data-control-id="test.sectionFile.pick"
                    data-autofocus={i === 0 ? true : undefined}
                    onChange={() => {
                      setChosen(f.path);
                    }}
                  />{' '}
                  <span>{f.title}</span> <code className="qe-to-id">{f.path}</code>
                  <span className="qe-to-intest">
                    {' '}
                    ·{' '}
                    {f.fragment
                      ? f.fits
                        ? tt('sectionFile.fragment')
                        : tt('sectionFile.wrongRoot', { root: f.root })
                      : tt('sectionFile.count', { count: f.children })}
                    {inTest.has(f.path) ? ` · ${tt('sectionFile.inTest')}` : ''}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      {files.length > 0 ? (
        <fieldset className="qe-to-add-list">
          <legend>{tt('sectionFile.as')}</legend>
          <label>
            <input
              type="radio"
              name={`${ids}-as`}
              checked={mode === 'ref'}
              disabled={file?.fragment === true}
              data-control-id="test.sectionFile.as"
              onChange={() => {
                setAs('ref');
              }}
            />{' '}
            {tt('sectionFile.as.ref')}
          </label>{' '}
          <label>
            <input
              type="radio"
              name={`${ids}-as`}
              checked={mode === 'include'}
              data-control-id="test.sectionFile.as"
              onChange={() => {
                setAs('include');
              }}
            />{' '}
            {tt('sectionFile.as.include')}
          </label>
          <p className="qe-to-note">{tt('sectionFile.asHint')}</p>
        </fieldset>
      ) : null}
      {files.length > 0 && mode === 'ref' ? (
        <label className="qe-field">
          <span className="qe-field-label">{tt('sectionFile.identifier')}</span>
          <input
            type="text"
            className="qe-input"
            value={identifier}
            spellCheck={false}
            aria-invalid={problem ? true : undefined}
            data-control-id="test.sectionFile.identifier"
            placeholder={tt('sectionFile.identifierAuto')}
            onChange={(e) => {
              setIdentifier(e.target.value);
            }}
          />
          {problem ? (
            <span role="alert" className="qe-field-error">
              {problem}
            </span>
          ) : null}
        </label>
      ) : null}
      <div className="qe-to-btnrow">
        <button
          type="button"
          className="qe-btn"
          data-control-id="test.sectionFile.import"
          onClick={() => picker.current?.click()}
        >
          {tt('sectionFile.import')}
        </button>
        <input
          ref={picker}
          type="file"
          accept=".xml,text/xml,application/xml"
          hidden
          tabIndex={-1}
          aria-hidden="true"
          data-testid="section-file-input"
          onChange={(e) => {
            void importFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      {error ? (
        <p role="alert" className="qe-field-error">
          {error}
        </p>
      ) : null}
    </ShellDialog>
  );
}
