import { testOutline } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useMemo, useState } from 'react';
import { useShell, useShellState } from '../context';
import type { Doc } from '../store';
import { plainTitle } from './format';
import { tt } from './texts';
import { useTest } from './useTest';

/**
 * Add questions from the open package to a section (ADR 0046; kaart.md section 1, item ref
 * `@href`). The section is the selected one, or the one of the selected question.
 */
export function AddQuestionsDialog({
  doc,
  at,
  onClose,
}: {
  doc: Doc;
  at: testOutline.NodePath;
  onClose: () => void;
}) {
  const { env, controller } = useShell();
  const test = useTest(doc);
  const pkg = useShellState((s) => s.pkg);
  const showQtiNames = useShellState((s) => s.showQtiNames);
  const [filter, setFilter] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const state = test.state;

  const target = state ? testOutline.targetSection(state.doc, at) : null;
  const targetEl = state && target ? testOutline.elementAt(state.doc, target.section) : undefined;
  const targetTitle = state && targetEl ? plainTitle(state.doc, targetEl) : '';

  const inTest = useMemo(() => {
    const hrefs = new Set<string>();
    if (!state) return hrefs;
    for (const row of testOutline.outlineRows(state.doc, { show: 'all', collapsed: new Set() })) {
      if (row.href) hrefs.add(testOutline.resolveHref(state.filePath, row.href));
    }
    return hrefs;
  }, [state]);

  const candidates = useMemo(() => {
    const out: { path: string; title: string; identifier: string }[] = [];
    // Without a package the unsaved questions are the package.
    for (const item of pkg?.items ?? controller.looseItems()) {
      if (item.id === state?.filePath) continue;
      const info = test.items(item.id);
      if (!info) continue; // not an item (a test, a stimulus, a manifest)
      out.push({ path: item.id, title: info.title || item.title, identifier: info.identifier });
    }
    // Like the tree: by title, numbers by value and without regard for case.
    const byTitle = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    return out.sort((a, b) => byTitle.compare(a.title, b.title));
  }, [pkg, state?.filePath, test, controller]);
  const words = filter.trim().toLowerCase();
  const shown = candidates.filter(
    (c) => !words || c.title.toLowerCase().includes(words) || c.path.toLowerCase().includes(words),
  );

  const add = () => {
    if (!state) return;
    // In the order the author ticked them, not the order of the package.
    const items = chosen
      .flatMap((path) => candidates.filter((c) => c.path === path))
      .map((c) => ({
        identifier: c.identifier || c.path.replace(/^.*\/|\.xml$/g, ''),
        href: testOutline.relativeHref(state.filePath, c.path),
      }));
    const result = testOutline.addItems(state.doc, at, items);
    test.apply(result);
  };

  const buttons: DialogButton[] = [
    {
      id: 'add',
      label: tt('add.ok'),
      role: 'default',
      disabled: chosen.length === 0,
      onPress: add,
    },
    { id: 'cancel', label: tt('add.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={tt('add.title')}
      os={env.os}
      buttons={buttons}
      onClose={onClose}
      dialogId="test-add-questions"
    >
      <p className="qe-to-add-to">{tt('add.to', { title: targetTitle })}</p>
      {candidates.length === 0 ? (
        <p>{tt('add.none')}</p>
      ) : (
        <>
          <label className="qe-field">
            <span className="qe-field-label">{tt('add.filter')}</span>
            <input
              type="text"
              className="qe-input"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
              }}
            />
          </label>
          <fieldset className="qe-to-add-list">
            <legend>{tt('add.list')}</legend>
            {shown.length === 0 ? <p>{tt('add.noMatch')}</p> : null}
            <ul>
              {shown.map((c) => (
                <li key={c.path}>
                  <label>
                    <input
                      type="checkbox"
                      checked={chosen.includes(c.path)}
                      data-control-id="test.add.item"
                      onChange={(e) => {
                        setChosen(
                          e.target.checked
                            ? [...chosen, c.path]
                            : chosen.filter((p) => p !== c.path),
                        );
                      }}
                    />{' '}
                    <span>{c.title}</span>
                    {inTest.has(c.path) ? (
                      <span className="qe-to-intest"> · {tt('add.inTest')}</span>
                    ) : null}
                    {showQtiNames ? <code className="qe-to-id qe-to-path">{c.path}</code> : null}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        </>
      )}
    </ShellDialog>
  );
}
