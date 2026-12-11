import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { cp } from '@qti3-editor/qti-model';
import { useId, useMemo, useState } from 'react';
import { useShell } from '../../context';
import type { LabelOwner, PackageEdit } from '../editApi';
import { Row } from './fields';
import { languageName, offerLanguages } from './languages';
import { contentLanguage, goalCode, recordOf, subjectOf, validGoalUri, writeLom } from './model';
import { lt, valueWord } from './texts';

/**
 * *Label for these n…* (ADR 0051 aanvulling, ADR 0050): language, author, rights, status and a
 * learning goal for the chosen labels at once. It adds and replaces nothing without a choice: a field
 * left empty stays as it is in each label; where the labels already say different things the dialog
 * says so ("Different — keep each") and a value goes only to the labels that say nothing, unless the
 * author ticks that what is there is replaced too (`cp.lomValueGroups`, `cp.setLomForRows`,
 * `cp.setManualMetadataForRows` is for the two values of the QTI metadata, which this dialog does not set).
 * One undo step for all of them.
 */
export interface LabelForManyProps {
  pkg: cp.QtiPackage;
  /** Resource identifiers of the chosen lines. */
  resources: readonly string[];
  edit: PackageEdit;
  onClose: () => void;
}

const STATUS = ['draft', 'final', 'revised'] as const;

const show = (v: unknown): string => {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object') return Object.values(v as Record<string, string>).join(' / ');
  return '';
};

/** What the rows say now for one field: "3 say final, 2 say nothing". */
function groupsLine(
  groups: ReadonlyArray<{ value: unknown; rows: string[] }>,
  word: (v: unknown) => string,
): string[] {
  return groups.map((g) => {
    const text = word(g.value);
    return text === ''
      ? lt('many.groupsNone', { count: g.rows.length })
      : lt('many.groups', { count: g.rows.length, value: text });
  });
}

export function LabelForMany({ pkg, resources, edit, onClose }: LabelForManyProps) {
  const { env, controller } = useShell();
  const uid = useId();
  const owners = useMemo(() => resources.map((r): LabelOwner => ({ resource: r })), [resources]);
  const count = owners.length;
  const [language, setLanguage] = useState('');
  const [author, setAuthor] = useState('');
  const [rights, setRights] = useState('');
  const [status, setStatus] = useState('');
  const [replaceRights, setReplaceRights] = useState(false);
  const [replaceStatus, setReplaceStatus] = useState(false);
  const [goal, setGoal] = useState('');
  const [uri, setUri] = useState('');

  const statusGroups = useMemo(() => cp.lomValueGroups(pkg, owners, 'status'), [pkg, owners]);
  const rightsGroups = useMemo(() => cp.lomValueGroups(pkg, owners, 'rights'), [pkg, owners]);
  const languageChoices = useMemo(() => offerLanguages(pkg, []), [pkg]);
  const statusSaid = statusGroups.groups.some((g) => g.value !== undefined && g.value !== '');
  const rightsSaid = rightsGroups.groups.some((g) => show(g.value) !== '');
  const uriBad = !validGoalUri(uri.trim());
  const goalMissing = (goal.trim() !== '' || uri.trim() !== '') && uri.trim() === '';
  const anything =
    language !== '' ||
    author.trim() !== '' ||
    rights.trim() !== '' ||
    status !== '' ||
    goal.trim() !== '' ||
    uri.trim() !== '';
  const invalid = uriBad || goalMissing;

  const apply = () => {
    let changed = new Set<string>();
    let kept = new Set<string>();
    let failed = new Set<string>();
    const ok = edit((p) => {
      changed = new Set();
      kept = new Set();
      failed = new Set();
      const ours = owners.filter((o) => subjectOf(p, o));
      // a label that is not written yet is made first, with what the editor knows of its document
      for (const o of ours) if (recordOf(p, o).source === undefined) writeLom(p, o, {});
      const note = (messages: cp.PackageMessage[], o: LabelOwner): void => {
        if (messages.some((m) => m.severity === 'error'))
          failed.add((o as { resource: string }).resource);
      };
      for (const o of ours) {
        const rid = (o as { resource: string }).resource;
        const info = recordOf(p, o);
        const patch: cp.LomPatch = {};
        if (language !== '') {
          const subject = subjectOf(p, o);
          const used = cp.resourceLanguagesUsed(p, rid);
          patch.languages = cp.languageList({
            declared: info.fields.languages,
            used: [language, ...used],
            ...(info.fields.languages.length === 0 && subject
              ? { content: contentLanguage(subject, info.fields) }
              : {}),
          });
        }
        if (author.trim() !== '') {
          const name = author.trim();
          if (!info.fields.authors.includes(name)) patch.authors = [...info.fields.authors, name];
        }
        if (Object.keys(patch).length > 0) {
          const before = JSON.stringify(info.fields);
          note(writeLom(p, o, patch), o);
          if (JSON.stringify(recordOf(p, o).fields) !== before) changed.add(rid);
        }
      }
      const bulk = (r: cp.BulkResult): void => {
        for (const x of r.changed) changed.add(x);
        for (const x of r.kept) kept.add(x.row);
        for (const x of r.failed) failed.add(x.row);
      };
      const bulkOwners = ours.filter((o) => recordOf(p, o).source === 'manifest');
      for (const o of ours)
        if (!bulkOwners.includes(o) && (status !== '' || rights.trim() !== ''))
          failed.add((o as { resource: string }).resource);
      if (status !== '')
        bulk(cp.setLomForRows(p, bulkOwners, { status }, { overwrite: replaceStatus }));
      if (rights.trim() !== '') {
        // the text goes in the language of each label
        const byLang = new Map<string, LabelOwner[]>();
        for (const o of bulkOwners) {
          const subject = subjectOf(p, o);
          const lang = subject ? contentLanguage(subject, recordOf(p, o).fields) : '';
          byLang.set(lang, [...(byLang.get(lang) ?? []), o]);
        }
        for (const [lang, group] of byLang)
          bulk(
            cp.setLomForRows(
              p,
              group,
              { rights: { [lang]: rights.trim() } },
              { overwrite: replaceRights },
            ),
          );
      }
      if (uri.trim() !== '') {
        for (const o of ours) {
          const rid = (o as { resource: string }).resource;
          const cs = cp.readCurriculumStandards(p, o);
          const guid = goalCode({ guid: '', uri: uri.trim() });
          if ((cs?.goals ?? []).some((g) => g.guid === guid && (g.uri ?? '') === uri.trim()))
            continue;
          const next: cp.CurriculumStandards = {
            ...(cs?.resourceLabel === undefined ? {} : { resourceLabel: cs.resourceLabel }),
            ...(cs?.resourcePartId === undefined ? {} : { resourcePartId: cs.resourcePartId }),
            goals: [
              ...(cs?.goals ?? []),
              { guid, uri: uri.trim(), ...(goal.trim() === '' ? {} : { label: goal.trim() }) },
            ],
          };
          const errs = cp.setCurriculumStandards(p, o, next).filter((m) => m.severity === 'error');
          if (errs.length > 0) failed.add(rid);
          else changed.add(rid);
        }
      }
    }, 'label.many');
    const parts: string[] = [];
    if (ok && changed.size > 0) parts.push(lt('many.done', { count: changed.size }));
    else parts.push(lt('many.unchanged'));
    if (kept.size > 0) parts.push(lt('many.kept', { count: kept.size }));
    if (failed.size > 0) parts.push(lt('many.failed', { count: failed.size }));
    controller.announce(parts.join(' '));
  };

  const buttons: DialogButton[] = [
    {
      id: 'ok',
      label: lt('many.ok', { count }),
      role: 'default',
      disabled: !anything || invalid,
      onPress: apply,
    },
    { id: 'cancel', label: lt('many.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={lt('many.title', { count })}
      os={env.os}
      buttons={buttons}
      onClose={onClose}
      dialogId="label-many"
    >
      <div className="qe-label-many">
        <p className="qe-label-muted">{lt('many.note')}</p>
        <Row id="label.many.language" label={lt('many.language')} hint={lt('many.languageHint')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
              }}
            >
              <option value="">{lt('many.leave')}</option>
              {languageChoices.map((l) => (
                <option key={l} value={l}>
                  {languageName(l)}
                </option>
              ))}
            </select>
          )}
        </Row>
        <Row id="label.many.author" label={lt('many.author')} hint={lt('many.authorHint')}>
          {(f) => (
            <input
              {...f}
              type="text"
              className="qe-input"
              value={author}
              autoComplete="off"
              onChange={(e) => {
                setAuthor(e.target.value);
              }}
            />
          )}
        </Row>
        <Row id="label.many.rights" label={lt('many.rights')}>
          {(f) => (
            <>
              <input
                {...f}
                type="text"
                className="qe-input"
                value={rights}
                autoComplete="off"
                placeholder={rightsSaid && !rightsGroups.same ? lt('many.differs') : ''}
                onChange={(e) => {
                  setRights(e.target.value);
                }}
              />
              <SaidBy lines={groupsLine(rightsGroups.groups, show)} said={rightsSaid} />
              {rightsSaid ? (
                <Replace id={`${uid}-rr`} checked={replaceRights} onChange={setReplaceRights} />
              ) : null}
            </>
          )}
        </Row>
        <Row id="label.many.status" label={lt('many.status')}>
          {(f) => (
            <>
              <select
                {...f}
                className="qe-input"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                }}
              >
                <option value="">{lt('many.leave')}</option>
                {STATUS.map((v) => (
                  <option key={v} value={v}>
                    {valueWord(v)}
                  </option>
                ))}
              </select>
              <SaidBy
                lines={groupsLine(statusGroups.groups, (v) =>
                  typeof v === 'string' && v !== '' ? valueWord(v) : '',
                )}
                said={statusSaid}
              />
              {statusSaid ? (
                <Replace id={`${uid}-rs`} checked={replaceStatus} onChange={setReplaceStatus} />
              ) : null}
            </>
          )}
        </Row>
        <Row id="label.many.goal" label={lt('many.goal')}>
          {(f) => (
            <input
              {...f}
              type="text"
              className="qe-input"
              value={goal}
              autoComplete="off"
              placeholder={lt('many.goalPlaceholder')}
              onChange={(e) => {
                setGoal(e.target.value);
              }}
            />
          )}
        </Row>
        <Row
          id="label.many.goalUri"
          label={lt('many.goalUri')}
          {...(uriBad
            ? { error: lt('many.uriBad') }
            : goalMissing
              ? { error: lt('many.goalNeeds') }
              : {})}
        >
          {(f) => (
            <input
              {...f}
              type="text"
              className="qe-input"
              value={uri}
              autoComplete="off"
              placeholder="https://"
              onChange={(e) => {
                setUri(e.target.value);
              }}
            />
          )}
        </Row>
      </div>
    </ShellDialog>
  );
}

function SaidBy({ lines, said }: { lines: string[]; said: boolean }) {
  if (!said || lines.length < 2) return null;
  return (
    <ul className="qe-label-muted" aria-label={lt('many.differs')}>
      {lines.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ul>
  );
}

function Replace({
  id,
  checked,
  onChange,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div>
      <label>
        <input
          type="checkbox"
          id={id}
          checked={checked}
          aria-describedby={`${id}-h`}
          onChange={(e) => {
            onChange(e.target.checked);
          }}
        />{' '}
        {lt('many.replace')}
      </label>
      <p className="qe-label-muted" id={`${id}-h`}>
        {lt('many.replaceHint')}
      </p>
    </div>
  );
}
