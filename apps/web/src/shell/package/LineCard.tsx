import { IconDocument } from '@qti3-editor/ui';
import { useEffect, useMemo, useState } from 'react';
import { focusSoon } from '../focus';
import { useShellState } from '../context';
import { Label } from './label';
import type { cp } from '@qti3-editor/qti-model';
import { baseName, extOf, isPictureFile, type Line, type PackageIndex } from './lines';
import type { PackageEdit } from './editApi';
import { usePackageStore } from './state';
import { pk, type PackageTextKey } from './texts';
import type { usePackageActions } from './actions';

const MIME: Readonly<Record<string, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  bmp: 'image/bmp',
  avif: 'image/avif',
};

function Preview({ path, bytes }: { path: string; bytes: Uint8Array }) {
  const url = useMemo(
    () => URL.createObjectURL(new Blob([bytes as BlobPart], { type: MIME[extOf(path)] ?? '' })),
    [bytes, path],
  );
  useEffect(
    () => () => {
      URL.revokeObjectURL(url);
    },
    [url],
  );
  return (
    <img className="qe-pkg-preview" src={url} alt={pk('card.preview', { file: baseName(path) })} />
  );
}

type Actions = ReturnType<typeof usePackageActions>;

/** A list of names with buttons that open the documents, and plain text for the rest. */
function Users({
  paths,
  index,
  actions,
}: {
  paths: readonly string[];
  index: PackageIndex;
  actions: Actions;
}) {
  return (
    <>
      {paths.map((u, i) => {
        const l = index.byPath.get(u);
        const openable = l?.kind === 'item' || l?.kind === 'test';
        return (
          <span key={u}>
            {i > 0 ? ', ' : ''}
            {openable ? (
              <button
                type="button"
                className="qe-pkg-link"
                data-open-doc={u}
                onClick={() => {
                  actions.openDoc(u);
                }}
              >
                {l.title}
              </button>
            ) : (
              (l?.title ?? baseName(u))
            )}
          </span>
        );
      })}
    </>
  );
}

/**
 * The opened line (ADR 0051): actions on the file, the answer to "what happens if I rename or remove
 * this" before it is done, who uses it, and the label.
 */
export function LineCard({
  line,
  pkg,
  index,
  edit,
  actions,
}: {
  line: Line;
  pkg: cp.QtiPackage;
  index: PackageIndex;
  edit: PackageEdit;
  actions: Actions;
}) {
  const confirm = usePackageStore((s) => s.list.confirm === line.path);
  const moving = usePackageStore((s) => s.list.moving === line.path);
  const patch = usePackageStore((s) => s.patch);
  const qn = useShellState((s) => s.showQtiNames);
  const language = usePackageStore((s) => s.list.labelLanguage[line.path] ?? null);
  const [folder, setFolder] = useState(line.folder);
  const [moveError, setMoveError] = useState('');
  const isDoc = line.kind === 'item' || line.kind === 'test' || line.kind === 'stimulus';
  const openable = isDoc;
  const direct = line.users.filter((u) => index.byPath.get(u)?.uses.includes(line.path));
  const docUsers = direct.filter((u) => index.docs.has(u));
  const bytes = pkg.files.get(line.path);
  const id = `qe-card-${line.path.replace(/[^A-Za-z0-9_-]/g, '_')}`;

  const startRemove = () => {
    if (docUsers.length > 0) patch({ confirm: line.path });
    else {
      actions.remove(line);
      patch({
        confirm: null,
        open: { ...usePackageStore.getState().list.open, [line.path]: false },
      });
    }
  };

  return (
    <div
      className="qe-pkg-card"
      id={id}
      role="group"
      aria-label={pk('card.label', { title: line.title })}
      data-line-card={line.path}
    >
      <div className="qe-pkg-cardbar">
        {openable ? (
          <button
            type="button"
            className="qe-btn"
            data-action="open"
            onClick={() => {
              actions.openDoc(line.path);
            }}
          >
            {pk(`card.open.${line.kind}` as PackageTextKey)} <kbd>{'Ctrl+Enter'}</kbd>
          </button>
        ) : null}
        <button
          type="button"
          className="qe-btn"
          data-action="rename"
          data-control-id="package.file.rename"
          onClick={() => {
            patch({ rename: line.path });
          }}
        >
          {pk('card.rename')} <kbd>{'F2'}</kbd>
        </button>
        <button
          type="button"
          className="qe-btn"
          data-action="move"
          data-control-id="package.file.move"
          onClick={() => {
            setFolder(line.folder);
            setMoveError('');
            patch({ moving: line.path });
            // Into the field, as Rename does: typing goes there at once (walkthrough 2026-12-25c, M7).
            focusSoon(() => document.getElementById(`${id}-folder`));
          }}
        >
          {pk('card.move')}
        </button>
        {isDoc ? null : (
          <button
            type="button"
            className="qe-btn"
            data-action="replace"
            onClick={() => {
              void actions.replace(line);
            }}
          >
            {pk('card.replace')}
          </button>
        )}
        <span className="qe-pkg-sp" />
        <button
          type="button"
          className="qe-btn qe-pkg-danger"
          data-action="remove"
          data-control-id="package.file.remove"
          onClick={startRemove}
        >
          {pk('card.remove')} <kbd>{'Del'}</kbd>
        </button>
      </div>
      {confirm ? (
        <div
          className="qe-pkg-confirm"
          role="group"
          aria-label={pk('card.remove.label')}
          data-confirm
        >
          <p>
            {pk(`card.confirm.${line.kind}` as PackageTextKey, {
              count: docUsers.length,
              names: docUsers
                .map((u) => index.byPath.get(u)?.title ?? baseName(u))
                .slice(0, 6)
                .join(', '),
            })}
          </p>
          <button
            type="button"
            className="qe-btn"
            data-action="remove-cancel"
            data-autofocus
            onClick={() => {
              patch({ confirm: null });
            }}
          >
            {pk('card.keep')}
          </button>{' '}
          <button
            type="button"
            className="qe-btn qe-pkg-danger"
            data-action="remove-go"
            onClick={() => {
              actions.remove(line);
              patch({ confirm: null });
            }}
          >
            {pk('card.removeGo', { count: docUsers.length })}
          </button>
        </div>
      ) : null}
      {moving ? (
        <div className="qe-pkg-moverow" data-move>
          <label htmlFor={`${id}-folder`}>{pk('card.folder')}</label>{' '}
          <input
            id={`${id}-folder`}
            className="qe-input"
            list={`${id}-folders`}
            value={folder}
            spellCheck={false}
            autoComplete="off"
            aria-invalid={moveError ? true : undefined}
            aria-describedby={`${id}-move-help`}
            data-control-id="package.file.folder"
            data-autofocus
            onFocus={(e) => {
              e.currentTarget.select();
            }}
            onChange={(e) => {
              setFolder(e.target.value);
              setMoveError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                const error = actions.move(line.path, folder);
                setMoveError(error);
                if (!error) patch({ moving: null });
              } else if (e.key === 'Escape') {
                e.stopPropagation();
                patch({ moving: null });
              }
            }}
          />
          <datalist id={`${id}-folders`}>
            {index.folders.map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>{' '}
          <button
            type="button"
            className="qe-btn"
            data-action="move-go"
            onClick={() => {
              const error = actions.move(line.path, folder);
              setMoveError(error);
              if (!error) patch({ moving: null });
            }}
          >
            {pk('card.moveGo')}
          </button>{' '}
          <button
            type="button"
            className="qe-btn"
            data-action="move-cancel"
            onClick={() => {
              patch({ moving: null });
            }}
          >
            {pk('card.cancel')}
          </button>
          <span
            className={moveError ? 'qe-pkg-err' : 'qe-prop-hint'}
            id={`${id}-move-help`}
            role={moveError ? 'alert' : undefined}
          >
            {moveError || pk('card.folderHelp')}
          </span>
        </div>
      ) : null}
      {isPictureFile(line.path) && bytes ? <Preview path={line.path} bytes={bytes} /> : null}
      <p className="qe-pkg-usedby">
        <code>{line.path}</code>
        {line.users.length ? (
          <>
            {' · '}
            {isDoc ? pk('card.inDocs') : pk('card.usedBy')}{' '}
            <Users paths={line.users} index={index} actions={actions} />
          </>
        ) : line.variantOf ? (
          <>
            {' · '}
            {pk('card.variantOf', { file: baseName(line.variantOf.path) })}
          </>
        ) : isDoc ? null : (
          <>
            {' · '}
            {pk('card.nothingUses')}
          </>
        )}
      </p>
      {line.variantOf ? (
        <p className="qe-pkg-afa" data-afa>
          {pk('card.afa', {
            file: baseName(line.variantOf.path),
            afa: line.variantOf.afa.length ? line.variantOf.afa.join('; ') : pk('card.afa.none'),
          })}
        </p>
      ) : null}
      {line.variants.length ? (
        <p className="qe-pkg-afa" data-afa>
          {pk('card.variants', {
            files: line.variants.map((v) => baseName(v.path)).join(', '),
          })}
        </p>
      ) : null}
      {qn && line.resource ? (
        <p className="qe-pkg-qn">
          {`imscp:resource identifier="${line.resource}" type="${line.resourceType ?? ''}"`}
        </p>
      ) : null}
      {line.resource ? (
        <Label
          pkg={pkg}
          owner={{ resource: line.resource }}
          edit={edit}
          language={language}
          onLanguage={(l) => {
            const s = usePackageStore.getState();
            s.patch({ labelLanguage: { ...s.list.labelLanguage, [line.path]: l } });
          }}
        />
      ) : (
        <p className="qe-to-note" data-no-label>
          <IconDocument /> {pk('card.noLabel')}
        </p>
      )}
    </div>
  );
}
