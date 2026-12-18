import {
  readMaterials,
  writeMaterials,
  defaultDescription,
  type MaterialsData,
} from '@qti3-editor/editor';
import { useRef, useState } from 'react';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import { DeleteButton, List, ListRow } from '../panel/lists';
import type { Doc } from '../store';
import { AlternativesDialog } from './AlternativesDialog';
import { MaterialsDialog } from './MaterialsDialog';
import './a11y.css';

/** One tool of the item, by where it is kept in `MaterialsData`. */
interface ToolRow {
  key: string;
  name: string;
  remove: (d: MaterialsData) => MaterialsData;
}

const drop = <T,>(list: T[], i: number): T[] => list.filter((_, k) => k !== i);

/** The tools of the item, one row each, in the order they are written. */
export function toolRows(m: MaterialsData): ToolRow[] {
  return [
    ...m.calculators.map((c, i) => ({
      key: `calculator-${String(i)}`,
      name: c.description.trim() || defaultDescription('calculator', c.kind),
      remove: (d: MaterialsData) => ({ ...d, calculators: drop(d.calculators, i) }),
    })),
    ...m.rules.map((r, i) => ({
      key: `rule-${String(i)}`,
      name: r.description.trim() || defaultDescription('rule'),
      remove: (d: MaterialsData) => ({ ...d, rules: drop(d.rules, i) }),
    })),
    ...m.protractors.map((p, i) => ({
      key: `protractor-${String(i)}`,
      name: p.description.trim() || defaultDescription('protractor'),
      remove: (d: MaterialsData) => ({ ...d, protractors: drop(d.protractors, i) }),
    })),
    ...m.digital.map((f, i) => ({
      key: `digital-${String(i)}`,
      name: f.label.trim() || f.href,
      remove: (d: MaterialsData) => ({ ...d, digital: drop(d.digital, i) }),
    })),
    ...m.physical.map((name, i) => ({
      key: `physical-${String(i)}`,
      name,
      remove: (d: MaterialsData) => ({ ...d, physical: drop(d.physical, i) }),
    })),
  ];
}

/**
 * The section "Accessibility and tools" of the Item tab (properties-opbouw.md T2): the tools for
 * students as a list (Add a tool… opens the dialog, Delete takes one away) and the overview of all
 * alternatives of the item. This replaces the line "With this question the student may use" above
 * the sheet.
 */
export function ToolsSection({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  useShellState((s) => s.docs);
  const [tools, setTools] = useState(false);
  const [table, setTable] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const tableButton = useRef<HTMLButtonElement>(null);
  const item = controller.page.currentItem(doc.id);
  if (!item) return null;
  const rows = toolRows(readMaterials(item));
  const restore = (button: React.RefObject<HTMLButtonElement | null>) => {
    window.requestAnimationFrame(() => {
      if (document.activeElement === document.body) button.current?.focus();
    });
  };
  return (
    <>
      <p className="qe-field-label">{editorT('props.tools.heading')}</p>
      {rows.length === 0 ? <p className="qe-hint">{editorT('props.tools.none')}</p> : null}
      <List
        label={editorT('props.tools.heading')}
        className="qe-a11y-list"
        attrs={{ 'data-materials-list': '' }}
      >
        {rows.map((row) => (
          <ListRow key={row.key} className="qe-a11y-item">
            <span className="qe-a11y-grow">{row.name}</span>
            <button
              type="button"
              className="qe-btn qe-a11y-btn"
              data-control-id="item.tools.edit"
              aria-label={editorT('props.tools.editNamed', { name: row.name })}
              onClick={() => {
                setTools(true);
              }}
            >
              {editorT('props.tools.edit')}
            </button>
            <DeleteButton
              name={row.name}
              controlId="item.tools.delete"
              className="qe-btn qe-a11y-btn"
              onDelete={() => {
                controller.page.editItem(
                  doc.id,
                  (it) => writeMaterials(it, row.remove(readMaterials(it))),
                  `materials-${String(Date.now())}`,
                );
              }}
            />
          </ListRow>
        ))}
        <div>
          <button
            ref={addButton}
            type="button"
            className="qe-btn"
            data-control-id="item.tools.add"
            data-materials-open
            data-list-add
            onClick={() => {
              setTools(true);
            }}
          >
            {editorT('props.tools.add')}
          </button>
        </div>
      </List>
      <div>
        <button
          ref={tableButton}
          type="button"
          className="qe-btn"
          data-control-id="item.alternatives.open"
          data-alternatives-open
          onClick={() => {
            setTable(true);
          }}
        >
          {editorT('props.tools.alternatives')}
        </button>
        <p className="qe-prop-hint">{editorT('props.tools.alternativesHint')}</p>
      </div>
      {table ? (
        <AlternativesDialog
          doc={doc}
          onClose={() => {
            setTable(false);
            restore(tableButton);
          }}
        />
      ) : null}
      {tools ? (
        <MaterialsDialog
          doc={doc}
          onClose={() => {
            setTools(false);
            restore(addButton);
          }}
        />
      ) : null}
    </>
  );
}
