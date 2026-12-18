import { useState } from 'react';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { SimulateDialog } from './SimulateDialog';

/** The button in the preview settings that opens "Simulate PNP" (ADR 0043). */
export function SimulateButton({ doc }: { doc: Doc }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="qe-btn"
        data-simulate-open
        onClick={() => {
          setOpen(true);
        }}
      >
        {editorT('a11y.simulate.open')}
      </button>
      {open ? (
        <SimulateDialog
          doc={doc}
          onClose={() => {
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
