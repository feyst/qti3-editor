import { cp } from '@qti3-editor/qti-model';
import { useId, useMemo } from 'react';
import { focusSoon } from '../../focus';
import type { LabelOwner, PackageEdit } from '../editApi';
import { bringIn, canBringIn, listKept, ownerId, removeKept, type RecordInfo } from './model';
import { lt } from './texts';
import { editorT } from '../../editorTexts';
import { quoted } from '@qti3-editor/editor';

const baseName = (p: string): string => p.slice(p.lastIndexOf('/') + 1);

/** *In a file of its own* (impl§6.3): the label lives in `resourcemetadata/xml`; *Bring it into this label* moves it. */
export function ExternalSection({
  pkg,
  owner,
  info,
  edit,
  announce,
  headingLevel,
}: {
  pkg: cp.QtiPackage;
  owner: LabelOwner;
  info: RecordInfo;
  edit: PackageEdit;
  announce: (text: string) => void;
  headingLevel: 4 | 5;
}) {
  const uid = useId();
  if (info.external.length === 0) return null;
  const H = `h${String(headingLevel)}` as 'h4' | 'h5';
  const movable = canBringIn(pkg, owner, info);
  return (
    <section className="qe-label-sect" aria-labelledby={`${uid}-h`}>
      <H id={`${uid}-h`}>{lt('external.heading')}</H>
      {info.external.map((r) => {
        const f = r.fields;
        const lines = [
          ...Object.values(f.title),
          ...Object.values(f.description),
          ...f.authors,
          ...(f.status ? [f.status] : []),
        ].filter((x) => x !== '');
        return (
          <p key={r.source}>
            {lt('external.holds', {
              file: baseName(r.source),
              lines:
                lines.length > 0
                  ? lines.map((x) => quoted(editorT, x)).join('; ')
                  : lt('external.nothing'),
            })}{' '}
            {info.source === r.source ? lt('external.edits') : ''}
          </p>
        );
      })}
      <div className="qe-label-bar">
        <button
          type="button"
          className="qe-btn"
          data-control-id="label.bringIn"
          disabled={!movable}
          aria-describedby={`${uid}-hint`}
          onClick={() => {
            const file = info.source ?? '';
            let reason: string | undefined;
            const changed = edit(
              (p) => {
                reason = bringIn(p, owner);
              },
              `label.bringIn:${ownerId(owner)}`,
            );
            if (changed && reason === undefined)
              announce(lt('external.brought', { file: baseName(file) }));
            focusSoon(() =>
              document.querySelector<HTMLElement>(
                `[data-label-owner="${CSS.escape(ownerId(owner))}"]  .qe-label-fill input, [data-label-owner="${CSS.escape(ownerId(owner))}"] .qe-label-fill select`,
              ),
            );
          }}
        >
          {lt('external.bring')}
        </button>
        <span className="qe-label-muted" id={`${uid}-hint`}>
          {movable ? lt('external.bringHint') : lt('external.cannot')}
        </span>
      </div>
    </section>
  );
}

/** *Kept as it arrived*: foreign elements, LOM lines the editor shows only as they are, and what came in `file/metadata`. */
export function KeptSection({
  pkg,
  owner,
  edit,
  announce,
  headingLevel,
  returnFocus,
}: {
  pkg: cp.QtiPackage;
  owner: LabelOwner;
  edit: PackageEdit;
  announce: (text: string) => void;
  headingLevel: 4 | 5;
  returnFocus: () => HTMLElement | null;
}) {
  const uid = useId();
  const kept = useMemo(() => listKept(pkg, owner), [pkg, owner]);
  if (kept.length === 0) return null;
  const H = `h${String(headingLevel)}` as 'h4' | 'h5';
  return (
    <section className="qe-label-sect" aria-labelledby={`${uid}-h`}>
      <H id={`${uid}-h`}>{lt('kept.heading')}</H>
      <ul className="qe-label-kept">
        {kept.map((k) => {
          const name = k.line ? lt(k.line.label) : k.name;
          const shown = k.text === '' ? name : `${name} = ${k.text}`;
          return (
            <li key={k.id}>
              <span>
                {k.file !== undefined
                  ? lt('kept.file', { name: shown, file: baseName(k.file) })
                  : k.advised
                    ? lt('kept.lineAdvised', { name: shown })
                    : lt('kept.line', { name: shown })}
              </span>{' '}
              <button
                type="button"
                className="qe-btn qe-label-quiet"
                data-control-id="label.kept.remove"
                aria-label={lt('kept.removeThis', { name })}
                onClick={() => {
                  edit(
                    (p) => {
                      removeKept(p, owner, k.id);
                    },
                    `label.kept:${ownerId(owner)}`,
                  );
                  announce(lt('kept.removed'));
                  focusSoon(returnFocus);
                }}
              >
                {lt('kept.remove')}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
