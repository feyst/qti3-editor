import { IconCheck, IconError, IconNote, IconWarning } from '@qti3-editor/ui';
import { cp } from '@qti3-editor/qti-model';
import { useMemo, useState } from 'react';
import { useShellState } from '../context';
import { editorT } from '../editorTexts';
import type { Attention, AttentionGroup, AttentionList, Fix } from './attention';
import { baseName, extOf, isMediaFile, isPictureFile, type PackageIndex } from './lines';
import { usePackageStore } from './state';
import { pk, type PackageTextKey } from './texts';

const LABEL: Readonly<Record<Fix['id'], PackageTextKey>> = {
  addToTest: 'fix.addToTest',
  deleteItem: 'fix.deleteItem',
  removeStray: 'fix.removeStray',
  keepStray: 'fix.keepStray',
  addFile: 'fix.addFile',
  useFile: 'fix.useFile',
  takeOut: 'fix.takeOut.item',
  setLanguages: 'fix.setLanguages',
  unlist: 'fix.unlist',
  finalize: 'fix.finalize',
  languages: 'fix.languages.button',
  openDoc: 'fix.openDoc.item',
  rule: 'fix.rule',
  removeForeign: 'fix.removeForeign',
};

const SEVERITY_KEY: Readonly<Record<Attention['severity'], PackageTextKey>> = {
  error: 'attention.error',
  warning: 'attention.warning',
  note: 'attention.note',
};

/** The files a reference could point at instead: the best guesses first (same name in other capitals first), then the rest of its kind. */
function candidatesFor(
  pkg: cp.QtiPackage,
  index: PackageIndex,
  broken: string,
): Array<{ path: string; reason: 'same-name-other-capitals' | 'similar' | null }> {
  const xml = extOf(broken) === 'xml';
  const kindOk = (p: string): boolean =>
    xml
      ? extOf(p) === 'xml' &&
        ['item', 'test', 'stimulus', 'section'].includes(index.byPath.get(p)?.kind ?? '')
      : isPictureFile(broken)
        ? isPictureFile(p)
        : isMediaFile(broken)
          ? isMediaFile(p)
          : extOf(p) !== 'xml' && !isPictureFile(p) && !isMediaFile(p);
  const guesses = cp
    .suggestReplacement(pkg, broken, { kind: xml ? 'any' : 'file', limit: 8 })
    .filter((s) => kindOk(s.path));
  const out: Array<{ path: string; reason: 'same-name-other-capitals' | 'similar' | null }> =
    guesses.map((g) => ({
      path: g.path,
      reason: g.reason === 'same-name-other-capitals' ? 'same-name-other-capitals' : 'similar',
    }));
  for (const l of index.lines)
    if (l.path !== broken && kindOk(l.path) && !out.some((o) => o.path === l.path))
      out.push({ path: l.path, reason: null });
  return out;
}

function UseFile({
  fix,
  pkg,
  index,
  onUse,
  idBase,
}: {
  fix: Extract<Fix, { id: 'useFile' }>;
  pkg: cp.QtiPackage;
  index: PackageIndex;
  onUse: (target: string) => void;
  idBase: string;
}) {
  const options = useMemo(() => candidatesFor(pkg, index, fix.path), [pkg, index, fix.path]);
  const first = options[0];
  // Pointing at "the same name in other capitals" is the likely repair, so it is chosen; it only
  // happens when the author presses Enter or the button (an arrow key must not change anything).
  const [value, setValue] = useState(
    first?.reason === 'same-name-other-capitals' ? first.path : '',
  );
  return (
    <span className="qe-pkg-use">
      <select
        className="qe-select"
        id={`${idBase}-use`}
        aria-label={pk('fix.useFile.label', { file: baseName(fix.path) })}
        data-control-id="package.fix.useFile"
        value={value}
        disabled={options.length === 0}
        onChange={(e) => {
          setValue(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && value) {
            e.preventDefault();
            onUse(value);
          }
        }}
      >
        <option value="">{pk('fix.useFile')}</option>
        {options.map((o) => (
          <option key={o.path} value={o.path}>
            {baseName(o.path)}
            {o.reason === 'same-name-other-capitals' ? ` — ${pk('fix.sameNameOtherCapitals')}` : ''}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="qe-btn"
        data-fix="useFileGo"
        disabled={!value}
        onClick={() => {
          if (value) onUse(value);
        }}
      >
        {pk('fix.useFile.go')}
      </button>
    </span>
  );
}

type SetLanguagesFix = Extract<Fix, { id: 'setLanguages' }>;

function SetLanguages({ fix, onSet }: { fix: SetLanguagesFix; onSet: (language: string) => void }) {
  const [value, setValue] = useState(fix.suggested);
  return (
    <span className="qe-pkg-use">
      <label>
        {pk('fix.setLanguages.label')}{' '}
        <input
          type="text"
          className="qe-input"
          data-control-id="package.fix.setLanguage"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && value.trim()) {
              e.preventDefault();
              onSet(value);
            }
          }}
        />
      </label>
      <button
        type="button"
        className="qe-btn"
        data-fix="setLanguages"
        disabled={!value.trim()}
        onClick={() => {
          onSet(value);
        }}
      >
        {pk('fix.setLanguages')}
      </button>
    </span>
  );
}

const SeverityIcon = ({ severity }: { severity: Attention['severity'] }) =>
  severity === 'error' ? <IconError /> : severity === 'warning' ? <IconWarning /> : <IconNote />;

function Entry({
  entry,
  pkg,
  index,
  idBase,
  onFix,
  onUseFile,
  onSetLanguages,
  onShowInXml,
}: {
  entry: Attention;
  pkg: cp.QtiPackage;
  index: PackageIndex;
  idBase: string;
  onFix: (fix: Fix) => void;
  onUseFile: (fix: Extract<Fix, { id: 'useFile' }>, target: string) => void;
  onSetLanguages: (fix: SetLanguagesFix, language: string) => void;
  onShowInXml?: ((entry: Attention) => void) | undefined;
}) {
  const current = usePackageStore((s) => s.list.cursor === entry.key);
  const qn = useShellState((s) => s.showQtiNames);
  return (
    <li
      id={idBase}
      tabIndex={-1}
      data-attn={entry.key}
      data-rule={entry.rule}
      data-severity={entry.severity}
      data-current={current ? '' : undefined}
    >
      <span className={`qe-pkg-sev qe-pkg-${entry.severity}`}>
        <SeverityIcon severity={entry.severity} />
      </span>
      <span className="qe-pkg-attn-text">
        <span className="qe-sr">
          {pk(entry.todo ? 'attention.todo' : SEVERITY_KEY[entry.severity])}:{' '}
        </span>
        {entry.text}
        {entry.place ? <span className="qe-pkg-place"> ({entry.place})</span> : null}
        {qn ? <span className="qe-pkg-qn"> {entry.qn}</span> : null}
      </span>
      <span className="qe-pkg-fixes">
        {entry.fixes.map((f, i) => {
          if (f.id === 'setLanguages')
            return (
              <SetLanguages
                key={f.id}
                fix={f}
                onSet={(language) => {
                  onSetLanguages(f, language);
                }}
              />
            );
          if (f.id === 'useFile')
            return (
              <UseFile
                key={f.id}
                fix={f}
                pkg={pkg}
                index={index}
                idBase={`${idBase}-${String(i)}`}
                onUse={(target) => {
                  onUseFile(f, target);
                }}
              />
            );
          const kindOf = (path: string) => index.byPath.get(path)?.kind;
          const label =
            f.id === 'takeOut'
              ? pk(
                  kindOf(f.document) === 'test'
                    ? 'fix.takeOut.test'
                    : kindOf(f.document) === 'stimulus'
                      ? 'fix.takeOut.stimulus'
                      : 'fix.takeOut.item',
                )
              : f.id === 'addToTest' && index.lines.filter((l) => l.kind === 'test').length > 1
                ? pk('fix.addToSomeTest')
                : f.id === 'openDoc'
                  ? pk(kindOf(f.path) === 'test' ? 'fix.openDoc.test' : 'fix.openDoc.item')
                  : pk(LABEL[f.id]);
          if (f.id === 'rule')
            return (
              <span className="qe-note-fix" key={`${f.fixId}-${String(i)}`}>
                <button
                  type="button"
                  className="qe-btn"
                  data-fix={f.fixId}
                  {...(f.blocked !== undefined
                    ? {
                        'aria-disabled': true,
                        'aria-describedby': `${idBase}-${String(i)}-why`,
                      }
                    : {})}
                  onClick={() => {
                    if (f.blocked === undefined) onFix(f);
                  }}
                >
                  {f.label}
                </button>
                {f.blocked !== undefined ? (
                  <span className="qe-note-why" id={`${idBase}-${String(i)}-why`} data-fix-blocked>
                    {f.blocked}
                  </span>
                ) : null}
              </span>
            );
          return (
            <button
              key={`${f.id}-${String(i)}`}
              type="button"
              className="qe-btn"
              data-fix={f.id}
              data-control-id={controlOf(f)}
              onClick={() => {
                onFix(f);
              }}
            >
              {label}
            </button>
          );
        })}
        {entry.fixes.some((f) => f.id === 'languages') ? (
          <span className="qe-to-note">{languageNote(pkg, entry)}</span>
        ) : null}
        {entry.fixes.some((f) => f.id === 'keepStray') ? (
          <span className="qe-to-note">{pk('fix.keepStray.note')}</span>
        ) : null}
        {onShowInXml && showsInXml(entry, index) ? (
          <button
            type="button"
            className="qe-btn"
            data-show-xml={entry.rule}
            onClick={() => {
              onShowInXml(entry);
            }}
          >
            {editorT('marginView.showInXml')}
          </button>
        ) : null}
      </span>
    </li>
  );
}

/** The control id of a fix button that sets a QTI element or attribute (the coverage matrix names them). */
export function controlOf(f: Fix): string | undefined {
  switch (f.id) {
    case 'addToTest':
      return 'package.tree.addToTest.menu';
    case 'deleteItem':
      return 'package.fix.remove';
    case 'keepStray':
      return 'package.fix.keep';
    case 'removeStray':
      return 'package.fix.remove';
    case 'addFile':
      return 'package.fix.addFile';
    case 'takeOut':
      return 'package.fix.takeOut';
    case 'unlist':
      return 'package.fix.unlist';
    case 'finalize':
      return 'package.fix.dependencies';
    case 'languages':
      return 'package.fix.languages';
    case 'removeForeign':
      return 'package.fix.foreign';
    default:
      return undefined;
  }
}

function languageNote(pkg: cp.QtiPackage, entry: Attention): string {
  const fix = entry.fixes.find((f) => f.id === 'languages');
  if (fix?.id !== 'languages') return '';
  const used =
    fix.owner === 'manifest'
      ? cp.packageLanguagesUsed(pkg)
      : cp.resourceLanguagesUsed(pkg, fix.owner.resource);
  const declared = cp.readLomRecords(pkg, fix.owner)[0]?.fields.languages ?? [];
  return pk('fix.languages.note', {
    languages: cp.languageGap(declared, used).join(', ') || used.join(', '),
  });
}

/**
 * Whether a report has *Show in XML view*: it sits in a question, a test or a shared text, the files
 * that open from this list with an XML view (ADR 0059). A report in the manifest has none.
 */
export function showsInXml(entry: Attention, index: PackageIndex): boolean {
  if (!entry.source || entry.inXmlOf === undefined) return false;
  const kind = index.byPath.get(entry.inXmlOf)?.kind;
  return kind === 'item' || kind === 'test' || kind === 'stimulus';
}

function Group({
  group,
  pkg,
  index,
  onFix,
  onUseFile,
  onSetLanguages,
  onOpen,
  onShowInXml,
}: {
  group: AttentionGroup;
  pkg: cp.QtiPackage;
  index: PackageIndex;
  onFix: (fix: Fix) => void;
  onUseFile: (fix: Extract<Fix, { id: 'useFile' }>, target: string) => void;
  onSetLanguages: (fix: SetLanguagesFix, language: string) => void;
  onOpen: (path: string) => void;
  onShowInXml?: ((entry: Attention) => void) | undefined;
}) {
  const doc = group.path ? index.byPath.get(group.path) : undefined;
  const openable = doc?.kind === 'item' || doc?.kind === 'test';
  const headingId = `qe-attn-${group.key.replace(/[^A-Za-z0-9_-]/g, '_')}`;
  return (
    <li className="qe-pkg-attn-group" data-attn-group={group.key} aria-labelledby={headingId}>
      <h4 id={headingId} className="qe-pkg-attn-head">
        {group.scope === 'package' ? (
          pk('attention.kind.package')
        ) : (
          <>
            <span className="qe-pkg-kind">{pk(group.kind as PackageTextKey)}</span>{' '}
            {openable && group.path ? (
              <button
                type="button"
                className="qe-pkg-link"
                onClick={() => {
                  onOpen(group.path ?? '');
                }}
              >
                {group.name}
              </button>
            ) : (
              group.name
            )}
          </>
        )}
      </h4>
      <ul className="qe-pkg-attn-list">
        {group.entries.map((e, i) => (
          <Entry
            key={e.key}
            entry={e}
            pkg={pkg}
            index={index}
            idBase={`${headingId}-${String(i)}`}
            onFix={onFix}
            onUseFile={onUseFile}
            onSetLanguages={onSetLanguages}
            onShowInXml={onShowInXml}
          />
        ))}
      </ul>
    </li>
  );
}

/**
 * "Not right yet" (ADR 0051): every report of the validation layer in plain words, grouped by the
 * package, a test, a question or a file, with its solution next to it. F8 and Shift+F8 walk the list.
 */
export function NotRightYet({
  list,
  pkg,
  index,
  onFix,
  onUseFile,
  onSetLanguages,
  onOpen,
  onShowInXml,
}: {
  list: AttentionList;
  pkg: cp.QtiPackage;
  index: PackageIndex;
  onFix: (fix: Fix) => void;
  onUseFile: (fix: Extract<Fix, { id: 'useFile' }>, target: string) => void;
  onSetLanguages: (fix: SetLanguagesFix, language: string) => void;
  onOpen: (path: string) => void;
  /** *Show in XML view* of a report in a question, test or shared text. */
  onShowInXml?: (entry: Attention) => void;
}) {
  // Every line of the list below counts, a note and a to-do too.
  const n = list.flat.length;
  return (
    <section data-attention aria-labelledby="qe-attention-h">
      <h3 className="qe-to-h" id="qe-attention-h" tabIndex={-1}>
        {pk('attention.title')} <span className="qe-pkg-n">({n})</span>
      </h3>
      {list.groups.length === 0 ? (
        <p className="qe-pkg-allgood" data-attention-none>
          <IconCheck />
          {pk('attention.none')}
        </p>
      ) : (
        <>
          {list.blocksExport ? <p className="qe-to-note">{pk('attention.blocksExport')}</p> : null}
          {list.todo > 0 ? (
            <p className="qe-to-note" data-attention-todo>
              {pk('attention.todoNote', { count: list.todo })}
            </p>
          ) : null}
          <ul className="qe-pkg-attn" data-attention-list>
            {list.groups.map((g) => (
              <Group
                key={g.key}
                group={g}
                pkg={pkg}
                index={index}
                onFix={onFix}
                onUseFile={onUseFile}
                onSetLanguages={onSetLanguages}
                onOpen={onOpen}
                onShowInXml={onShowInXml}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
