import { useEffect, useId, useRef } from 'react';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import './find.css';

/** Ctrl+Z, or ⌘Z on the Mac. */
export const isUndoKey = (e: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}): boolean => (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z';

/** The `focus` count the bar answered last; the bar is mounted again when the view changes. */
let focusAsked: number | null = null;

/**
 * Find and Replace: a bar above the page, not a window over it, so a result is never covered
 * (docs/ontwerpen/find-replace/rationale.md §2). A dialog that is not modal: the author can type
 * in the page and go on with F3. Esc closes it and gives the focus back to the page.
 */
export function FindBar({ doc }: { doc: Doc | null }) {
  const { controller } = useShell();
  const find = useShellState((s) => s.find);
  // The results follow every change of the document.
  useShellState((s) => s.docs);
  const pkg = useShellState((s) => s.pkg);
  const uid = useId();
  const whatRef = useRef<HTMLInputElement>(null);
  const actions = controller.find;

  const { open, focus } = find;
  useEffect(() => {
    if (!open) {
      focusAsked = null;
      return;
    }
    // The bar moves with the view (above the page or above the packing list); a view that shows it
    // again does not take the focus, only a command that asked for it does.
    if (focusAsked === focus) return;
    focusAsked = focus;
    whatRef.current?.focus();
    whatRef.current?.select();
  }, [open, focus]);

  useEffect(() => {
    if (open) actions.follow();
  });

  const inPackage = find.scope === 'package';
  if (!open || (doc?.view !== 'page' && doc?.view !== 'structure' && !inPackage)) return null;
  const found = inPackage ? null : actions.results();
  const count = inPackage ? (find.pkg?.length ?? 0) : (found?.matches.length ?? 0);
  const at = Math.min(inPackage ? find.pkgAt : find.at, Math.max(count - 1, 0));
  const none = count === 0;
  const current = inPackage ? find.pkg?.[at] : found?.matches[at];
  const cannotReplace = none || current?.match.kind === 'readonly';
  const hasPackage = pkg !== null;

  return (
    <div
      className="qe-findbar"
      role="dialog"
      aria-modal="false"
      aria-labelledby={`${uid}-title`}
      data-find-bar
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          actions.close();
        }
        // Ctrl+Z right after Replace takes it back, with the focus still here (as in Word).
        if (isUndoKey(e)) {
          if (actions.undoLast()) {
            e.preventDefault();
            e.stopPropagation();
          } else if (e.target instanceof HTMLInputElement && e.target.type === 'text') {
            // In a text field of the bar Ctrl+Z is the field's own, not an undo of the page.
            e.stopPropagation();
          }
        }
      }}
    >
      <label className="qe-find-label" id={`${uid}-title`} htmlFor={`${uid}-what`}>
        {editorT('find.what')}
      </label>
      <input
        ref={whatRef}
        id={`${uid}-what`}
        className="qe-input"
        type="text"
        autoComplete="off"
        spellCheck={false}
        data-control-id="find.what"
        aria-describedby={`${uid}-count`}
        value={find.query}
        onChange={(e) => {
          actions.change({ query: e.target.value });
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            actions.step(e.shiftKey ? -1 : 1);
          }
          // Ctrl+F in this field is left to the browser: its own find stays one key away.
          if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'f')
            e.stopPropagation();
        }}
      />
      {/* Right after Find, so Tab goes there next, as in Word; the grid puts it on the second row. */}
      {find.replaceOpen ? (
        <>
          <label className="qe-find-label qe-find-withlabel" htmlFor={`${uid}-with`}>
            {editorT('find.with')}
          </label>
          <input
            id={`${uid}-with`}
            className="qe-input qe-find-withfield"
            type="text"
            autoComplete="off"
            spellCheck={false}
            data-control-id="find.with"
            placeholder={editorT('find.with.empty')}
            value={find.replacement}
            onChange={(e) => {
              actions.setReplacement(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                actions.replace(false);
              }
            }}
          />
        </>
      ) : null}
      <span className="qe-find-row">
        <button
          type="button"
          className="qe-btn qe-find-step"
          data-control-id="find.previous"
          aria-label={editorT('find.previous')}
          title={editorT('find.previous')}
          aria-keyshortcuts="Control+Shift+G"
          disabled={none}
          onClick={() => {
            actions.step(-1);
          }}
        >
          <span aria-hidden="true">↑</span>
        </button>
        <button
          type="button"
          className="qe-btn qe-find-step"
          data-control-id="find.next"
          aria-label={editorT('find.next')}
          title={editorT('find.next')}
          aria-keyshortcuts="F3"
          disabled={none}
          onClick={() => {
            actions.step(1);
          }}
        >
          <span aria-hidden="true">↓</span>
        </button>
        <span
          id={`${uid}-count`}
          className={
            none && find.query !== '' && !find.replacedAll
              ? 'qe-find-count qe-find-none'
              : 'qe-find-count'
          }
          data-find-count
        >
          {find.query === ''
            ? ''
            : none
              ? editorT(find.replacedAll ? 'find.left' : 'find.none')
              : editorT('find.count', { n: at + 1, count })}
        </span>
      </span>
      <span className="qe-find-row qe-find-end">
        <button
          type="button"
          className="qe-btn"
          data-control-id="find.showReplace"
          onClick={() => {
            actions.set({ replaceOpen: !find.replaceOpen });
          }}
        >
          {/* The name says what a press does (desktop walkthrough 2026-12-25, L2). */}
          {editorT(find.replaceOpen ? 'find.hideReplace' : 'find.showReplace')}
        </button>
        <button
          type="button"
          className="qe-btn qe-find-step"
          data-control-id="find.close"
          aria-label={editorT('find.close')}
          title={editorT('find.close')}
          onClick={() => {
            actions.close();
          }}
        >
          <span aria-hidden="true" className="qe-find-x" />
        </button>
      </span>
      {find.replaceOpen ? (
        <>
          <span className="qe-find-row qe-find-wide">
            <button
              type="button"
              className="qe-btn"
              data-control-id="find.replace"
              disabled={cannotReplace}
              onClick={() => {
                actions.replace(false);
              }}
            >
              {editorT('find.replace')}
            </button>
            <button
              type="button"
              className="qe-btn"
              data-control-id="find.replaceAll"
              disabled={none}
              onClick={() => {
                actions.replace(true);
              }}
            >
              {editorT('find.replaceAll')}
            </button>
          </span>
        </>
      ) : null}
      <span className="qe-find-options">
        {hasPackage ? (
          <label className="qe-find-look">
            {editorT('find.lookIn')}{' '}
            <select
              className="qe-input qe-find-scope"
              data-control-id="find.lookIn"
              value={find.scope}
              onChange={(e) => {
                actions.change({ scope: e.target.value === 'package' ? 'package' : 'item' });
              }}
            >
              <option value="item">{editorT('find.scope.item')}</option>
              <option value="package">{editorT('find.scope.package')}</option>
            </select>
          </label>
        ) : null}
        <label className="qe-check">
          <input
            type="checkbox"
            className="qe-checkbox"
            data-control-id="find.matchCase"
            checked={find.matchCase}
            onChange={(e) => {
              actions.change({ matchCase: e.target.checked });
            }}
          />{' '}
          {editorT('find.matchCase')}
        </label>
        <label className="qe-check">
          <input
            type="checkbox"
            className="qe-checkbox"
            data-control-id="find.wholeWord"
            checked={find.wholeWord}
            onChange={(e) => {
              actions.change({ wholeWord: e.target.checked });
            }}
          />{' '}
          {editorT('find.wholeWord')}
        </label>
      </span>
      {/* The same words the status region says, for who reads the screen. */}
      <p className="qe-find-said" data-find-said>
        {find.said}
      </p>
    </div>
  );
}
