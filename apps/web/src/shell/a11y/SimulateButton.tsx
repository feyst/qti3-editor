import { useState } from 'react';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { SimulateDialog } from './SimulateDialog';

/** The status bar entry that opens "Simulate PNP" (ADR 0043). */
export function SimulateButton({ doc }: { doc: Doc }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="qe-linkbtn"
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
