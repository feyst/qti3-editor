import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { focusSoon } from '../../focus';
import type { LabelOwner, PackageEdit } from '../editApi';
import { CATEGORIES, OFFERED, type LineDef } from './catalog';
import { cp } from '@qti3-editor/qti-model';
import { SelectField, TextField } from './fields';
import {
  otherIdentifiers,
  ownerId,
  primaryKey,
  withText,
  writeLom,
  type RecordInfo,
  type Subject,
} from './model';
import { ListLine } from './listLines';
import { LIST } from './listSpecs';
import {
  isLocalised,
  readSimple,
  SIMPLE,
  simpleKey,
  writeSimple,
  type SimpleSpec,
} from './simpleLines';
import { lt, valueWord, type LabelTextKey } from './texts';

let seq = 0;
const nextId = (): string => `i${String((seq += 1))}`;

interface IdRow {
  id: string;
  catalog: string;
  entry: string;
}

/**
 * *More lines*: the lines a label can have besides the fixed ones, added with *Add a line…* (a
 * menu per rubric, the QTI-advised lines first and the ones the profile advises against last).
 * Only the lines the model can write are offered (`catalog.ts`); one that arrives and the model
 * cannot show goes under *Kept as it arrived*.
 */
export function MoreLines({
  owner,
  subject,
  info,
  content,
  view,
  edit,
  announce,
  headingLevel,
}: {
  owner: LabelOwner;
  subject: Subject;
  info: RecordInfo;
  content: string;
  /** The language shown. */
  view: string;
  edit: PackageEdit;
  announce: (text: string) => void;
  headingLevel: 4 | 5;
}) {
  const uid = useId();
  const id = ownerId(owner);
  const fields = info.fields;
  const other = view.toLowerCase() !== content.toLowerCase();
  const ownIdentifier = subject.doc?.root.attributes['identifier'] ?? '';
  const extras = useMemo(
    () => otherIdentifiers(fields.identifiers, ownIdentifier),
    [fields.identifiers, ownIdentifier],
  );
  const extrasJson = JSON.stringify(extras);
  const [rows, setRows] = useState<IdRow[]>(() =>
    extras.map((x) => ({ id: nextId(), catalog: x.catalog ?? '', entry: x.entry })),
  );
  const [versionAdded, setVersionAdded] = useState(false);
  const [addedSimple, setAddedSimple] = useState<string[]>([]);
  const [addedList, setAddedList] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const seen = useRef(extrasJson);
  const mine = useRef(false);
  const addButton = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (extrasJson === seen.current) return;
    seen.current = extrasJson;
    if (mine.current) {
      mine.current = false;
      return;
    }
    setRows(extras.map((x) => ({ id: nextId(), catalog: x.catalog ?? '', entry: x.entry })));
  }, [extrasJson, extras]);

  const versionKey = other ? view : primaryKey(fields.version, content);
  const versionText = fields.version[versionKey] ?? '';
  const showVersion = versionText !== '' || versionAdded;

  // One-value lines (`simpleLines.ts`): shown when the record has a value or the author added the line.
  const simpleShown = OFFERED.filter((d) => {
    const spec = d.supported === 'simple' ? SIMPLE[d.key] : undefined;
    if (!spec || (other && !isLocalised(spec))) return false;
    return (
      addedSimple.includes(d.key) ||
      readSimple(fields, spec, simpleKey(fields, spec, content, view, other)) !== ''
    );
  });
  // Lists of structures (`listLines.tsx`): shown when the record has one or the author added the line.
  const listShown = OFFERED.filter((d) => {
    const spec = d.supported === 'list' ? LIST[d.key] : undefined;
    return !!spec && !other && (addedList.includes(d.key) || spec.items(fields).length > 0);
  });
  const writeSimpleLine = (def: LineDef, spec: SimpleSpec, value: string) => {
    const key = simpleKey(fields, spec, content, view, other);
    if (!addedSimple.includes(def.key)) setAddedSimple([...addedSimple, def.key]);
    edit((p) => {
      writeLom(p, owner, writeSimple(fields, spec, key, value), view);
    }, `label.line.${def.key}:${id}`);
  };

  const writeIds = (next: IdRow[]) => {
    setRows(next);
    const autos = fields.identifiers.filter((i) => !extras.includes(i));
    const identifiers = [
      ...autos,
      ...next
        .filter((r) => r.entry !== '')
        .map((r) => ({ ...(r.catalog === '' ? {} : { catalog: r.catalog }), entry: r.entry })),
    ];
    mine.current = true;
    const changed = edit((p) => {
      writeLom(p, owner, { identifiers });
    }, `label.otherId:${id}`);
    if (!changed) mine.current = false;
  };
  const writeVersion = (v: string) => {
    edit((p) => {
      writeLom(p, owner, { version: withText(fields.version, versionKey, v) }, view);
    }, `label.version:${id}`);
  };

  const add = (def: LineDef) => {
    setOpen(false);
    const name = lt(def.label);
    if (def.supported === 'version') {
      setVersionAdded(true);
      focusSoon(() => document.querySelector<HTMLElement>(`[data-field-key="${uid}-version"]`));
    } else if (def.supported === 'simple') {
      const spec = SIMPLE[def.key];
      if (spec && !addedSimple.includes(def.key)) setAddedSimple([...addedSimple, def.key]);
      if (spec)
        focusSoon(() => document.querySelector<HTMLElement>(`[data-control-id="${spec.control}"]`));
    } else if (def.supported === 'list') {
      if (!addedList.includes(def.key)) setAddedList([...addedList, def.key]);
      focusSoon(() =>
        document.querySelector<HTMLElement>(`[data-control-id^="label.line.${def.key}."]`),
      );
    } else {
      const row: IdRow = { id: nextId(), catalog: '', entry: '' };
      setRows([...rows, row]);
      focusSoon(() =>
        document.querySelector<HTMLElement>(`[data-field-key="${uid}-${row.id}-catalog"]`),
      );
    }
    announce(lt('more.added', { line: name }));
  };
  const afterRemove = () => {
    announce(lt('more.removed'));
    focusSoon(() => addButton.current);
  };

  const H = `h${String(headingLevel)}` as 'h4' | 'h5';
  const count = (showVersion ? 1 : 0) + rows.length + simpleShown.length + listShown.length;
  const offered = OFFERED.filter((d) => {
    if (d.supported === 'simple') {
      const spec = SIMPLE[d.key];
      return spec !== undefined && (!other || isLocalised(spec)) && !simpleShown.includes(d);
    }
    if (d.supported === 'list') return !other && !listShown.includes(d);
    return !(other && d.supported === 'identifiers');
  });
  return (
    <section className="qe-label-sect" aria-labelledby={`${uid}-h`}>
      <H id={`${uid}-h`}>
        {lt('more.heading')} <span className="qe-label-muted">({count})</span>
      </H>
      {showVersion ? (
        <div className="qe-label-line">
          <div className="qe-label-linehead">
            <b>{lt('more.version')}</b>
            <button
              type="button"
              className="qe-btn qe-label-quiet"
              aria-label={lt('more.removeLine', { line: lt('more.version') })}
              onClick={() => {
                writeVersion('');
                setVersionAdded(false);
                afterRemove();
              }}
            >
              {lt('more.remove')}
            </button>
          </div>
          <TextField
            id="label.version"
            domId={`${uid}-version`}
            label={lt('more.value')}
            value={versionText}
            commit={(v) => {
              writeVersion(v);
              return undefined;
            }}
          />
        </div>
      ) : null}
      {simpleShown.map((d) => {
        const spec = SIMPLE[d.key];
        if (!spec) return null;
        const key = simpleKey(fields, spec, content, view, other);
        const value = readSimple(fields, spec, key);
        return (
          <div className="qe-label-line" key={d.key}>
            <div className="qe-label-linehead">
              <b>{lt(d.label)}</b>
              <button
                type="button"
                className="qe-btn qe-label-quiet"
                aria-label={lt('more.removeLine', { line: lt(d.label) })}
                onClick={() => {
                  writeSimpleLine(d, spec, '');
                  setAddedSimple(addedSimple.filter((k) => k !== d.key));
                  afterRemove();
                }}
              >
                {lt('more.remove')}
              </button>
            </div>
            {spec.vocab ? (
              <SelectField
                id={spec.control}
                label={lt('more.value')}
                value={value}
                options={[
                  ['', lt('more.choose')],
                  ...(value !== '' && !cp.LOM_VOCABULARIES[spec.vocab].some((v) => v === value)
                    ? ([[value, value]] as const)
                    : []),
                  ...cp.LOM_VOCABULARIES[spec.vocab].map((v): readonly [string, string] => [
                    v,
                    valueWord(v),
                  ]),
                ]}
                commit={(v) => {
                  writeSimpleLine(d, spec, v);
                }}
              />
            ) : (
              <TextField
                id={spec.control}
                label={lt('more.value')}
                value={value}
                {...(spec.hint ? { hint: lt(spec.hint) } : {})}
                multiline={spec.shape === 'loc' && d.key !== 'coverage'}
                commit={(v) => {
                  writeSimpleLine(d, spec, v);
                  return undefined;
                }}
              />
            )}
          </div>
        );
      })}
      {listShown.map((d) => (
        <ListLine
          key={d.key}
          lineKey={d.key}
          label={d.label}
          owner={owner}
          fields={fields}
          content={content}
          view={view}
          other={other}
          edit={edit}
          uid={uid}
          onRemoved={() => {
            setAddedList(addedList.filter((k) => k !== d.key));
            afterRemove();
          }}
          onChanged={announce}
        />
      ))}
      {!other
        ? rows.map((r) => (
            <div className="qe-label-line" key={r.id}>
              <div className="qe-label-linehead">
                <b>{lt('more.otherId')}</b>
                <button
                  type="button"
                  className="qe-btn qe-label-quiet"
                  aria-label={lt('more.removeLine', { line: lt('more.otherId') })}
                  onClick={() => {
                    writeIds(rows.filter((x) => x.id !== r.id));
                    afterRemove();
                  }}
                >
                  {lt('more.remove')}
                </button>
              </div>
              <TextField
                id="label.otherId.catalog"
                domId={`${uid}-${r.id}-catalog`}
                label={lt('more.system')}
                value={r.catalog}
                commit={(v) => {
                  writeIds(rows.map((x) => (x.id === r.id ? { ...x, catalog: v } : x)));
                  return undefined;
                }}
              />
              <TextField
                id="label.otherId.entry"
                domId={`${uid}-${r.id}-entry`}
                label={lt('more.number')}
                value={r.entry}
                commit={(v) => {
                  writeIds(rows.map((x) => (x.id === r.id ? { ...x, entry: v } : x)));
                  return undefined;
                }}
              />
            </div>
          ))
        : null}
      <div className="qe-label-bar">
        <LineMenu
          open={open}
          setOpen={setOpen}
          lines={offered}
          buttonRef={addButton}
          buttonId={`${uid}-add`}
          onPick={add}
        />
        <span className="qe-label-muted">{lt('more.hint')}</span>
      </div>
    </section>
  );
}

function LineMenu({
  open,
  setOpen,
  lines,
  buttonRef,
  buttonId,
  onPick,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  lines: readonly LineDef[];
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  buttonId: string;
  onPick: (d: LineDef) => void;
}) {
  const menu = useRef<HTMLDivElement | null>(null);
  const groups = [
    ...CATEGORIES.map((c) => ({
      key: c,
      head: lt(`more.cat.${c}` as LabelTextKey),
      items: lines.filter((d) => d.cat === c && !d.na),
    })),
    { key: 'na', head: lt('more.cat.notAdvised'), items: lines.filter((d) => d.na) },
  ].filter((g) => g.items.length > 0);

  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [open]);

  const key = (e: KeyboardEvent) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next =
        e.key === 'ArrowDown' ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
      items[next]?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      items[e.key === 'Home' ? 0 : items.length - 1]?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div className="qe-label-menuwrap">
      <button
        type="button"
        className="qe-btn"
        id={buttonId}
        ref={buttonRef}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        {lt('more.add')}
      </button>
      {open ? (
        <div
          className="qe-label-menu"
          role="menu"
          aria-label={lt('more.menu')}
          ref={menu}
          onKeyDown={key}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget) && e.relatedTarget !== buttonRef.current)
              setOpen(false);
          }}
        >
          {groups.map((g) => (
            <div role="group" aria-label={g.head} key={g.key}>
              <div className="qe-label-menuhead" role="presentation">
                {g.head}
              </div>
              {g.items.map((d) => (
                <button
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  key={d.key}
                  onClick={() => {
                    onPick(d);
                  }}
                >
                  <span>{lt(d.label)}</span>
                  {d.na ? <span className="qe-label-muted">{lt('more.notAdvised')}</span> : null}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
