import {
  defaultDescription,
  materialCount,
  readMaterials,
  type MaterialsData,
} from '@qti3-editor/editor';
import { useRef, useState } from 'react';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { AlternativesDialog } from './AlternativesDialog';
import { MaterialsDialog } from './MaterialsDialog';
import './a11y.css';

/** The names of the tools of an item, in the order they are written. */
export function materialNames(m: MaterialsData): string[] {
  return [
    ...m.calculators.map((c) => c.description.trim() || defaultDescription('calculator', c.kind)),
    ...m.rules.map((r) => r.description.trim() || defaultDescription('rule')),
    ...m.protractors.map((p) => p.description.trim() || defaultDescription('protractor')),
    ...m.digital.map((d) => d.label.trim() || d.href),
    ...m.physical,
  ];
}

/**
 * "With this question the student may use: Basic calculator, Ruler [+ Tool]" on the sheet
 * (ADR 0043, companion materials). The button opens the dialog with every kind of tool.
 */
export function MaterialsLine({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  useShellState((s) => s.docs);
  const [open, setOpen] = useState(false);
  const [table, setTable] = useState(false);
  const tableButton = useRef<HTMLButtonElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const item = controller.page.currentItem(doc.id);
  if (!item) return null;
  const materials = readMaterials(item);
  const names = materialNames(materials);
  return (
    <>
      <p className="qe-a11y-line" data-materials-line>
        <span>{editorT('a11y.materials.line')}</span>
        <span data-materials-list>
          {names.length > 0 ? names.join(', ') : editorT('a11y.materials.none')}
        </span>
        <button
          ref={button}
          type="button"
          className="qe-btn"
          data-materials-open
          onClick={() => {
            setOpen(true);
          }}
        >
          {editorT(materialCount(materials) > 0 ? 'a11y.materials.change' : 'a11y.materials.add')}
        </button>
        <button
          ref={tableButton}
          type="button"
          className="qe-btn"
          data-alternatives-open
          onClick={() => {
            setTable(true);
          }}
        >
          {editorT('a11y.catalog.table.open')}
        </button>
      </p>
      {table ? (
        <AlternativesDialog
          doc={doc}
          onClose={() => {
            setTable(false);
            window.requestAnimationFrame(() => {
              if (document.activeElement === document.body) tableButton.current?.focus();
            });
          }}
        />
      ) : null}
      {open ? (
        <MaterialsDialog
          doc={doc}
          onClose={() => {
            setOpen(false);
            window.requestAnimationFrame(() => {
              button.current?.focus();
            });
          }}
        />
      ) : null}
    </>
  );
}
