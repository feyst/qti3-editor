import { cp } from '@qti3-editor/qti-model';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { focusSoon } from '../../focus';
import type { LabelOwner, PackageEdit } from '../editApi';
import { TextField } from './fields';
import {
  goalCode,
  goalSuggestions,
  goalsFromStandards,
  guidFromUri,
  ownerId,
  partChoices,
  toStandards,
  validGoalUri,
  type GoalDraft,
  type Subject,
} from './model';
import { lt } from './texts';
import { kindWord } from './words';

/**
 * *Learning goals* (CSM, impl§6.4, ADR 0051 aanvulling): one `csm:curriculumStandardsMetadataSet`
 * per label, with `labelledGUID` per goal. The goals are kept in a buffer while the author works,
 * because a goal without an address and a code is not written (the schema needs a `GUID`) and has to
 * stay on screen until it is complete. Every change writes the buffer through
 * `cp.setCurriculumStandards`; what was read stays as it was until then.
 */
let seq = 0;
const nextId = (): string => `g${String((seq += 1))}`;

export function Goals({
  pkg,
  owner,
  subject,
  edit,
  announce,
  headingLevel,
}: {
  pkg: cp.QtiPackage;
  owner: LabelOwner;
  subject: Subject;
  edit: PackageEdit;
  announce: (text: string) => void;
  headingLevel: 4 | 5;
}) {
  const uid = useId();
  const id = ownerId(owner);
  const cs = useMemo(() => cp.readCurriculumStandards(pkg, owner), [pkg, owner]);
  const csJson = JSON.stringify(cs ?? null);
  const [goals, setGoals] = useState<GoalDraft[]>(() => goalsFromStandards(cs, nextId));
  const [about, setAbout] = useState(cs?.resourceLabel ?? '');
  const [part, setPart] = useState(cs?.resourcePartId ?? '');
  const [forPart, setForPart] = useState(false);
  const [more, setMore] = useState<ReadonlySet<string>>(new Set());
  const seen = useRef(csJson);
  const mine = useRef(false);
  const root = useRef<HTMLElement | null>(null);

  // Undo, redo or another view changed the standards: the buffer follows. Our own write does not.
  useEffect(() => {
    if (csJson === seen.current) return;
    seen.current = csJson;
    if (mine.current) {
      mine.current = false;
      return;
    }
    setGoals(goalsFromStandards(cs, nextId));
    setAbout(cs?.resourceLabel ?? '');
    setPart(cs?.resourcePartId ?? '');
  }, [csJson, cs]);

  const suggestions = useMemo(() => goalSuggestions(pkg), [pkg]);
  const parts = useMemo(() => partChoices(pkg, subject), [pkg, subject]);
  const kind = kindWord(subject.kind);

  const write = (next: GoalDraft[], nextAbout = about, nextPart = part) => {
    setGoals(next);
    setAbout(nextAbout);
    setPart(nextPart);
    const std = toStandards(next, nextAbout, nextPart);
    mine.current = true;
    const changed = edit((p) => {
      cp.setCurriculumStandards(p, owner, std);
    }, `label.goal:${id}`);
    if (!changed) mine.current = false;
  };
  const field = <K extends keyof GoalDraft>(g: GoalDraft, key: K, value: GoalDraft[K]) => {
    write(goals.map((x) => (x.id === g.id ? { ...x, [key]: value } : x)));
  };

  const addGoal = () => {
    const g: GoalDraft = {
      id: nextId(),
      label: '',
      uri: '',
      guid: '',
      provider: '',
      region: '',
      version: '',
    };
    setGoals([...goals, g]);
    announce(lt('goals.added'));
    focusSoon(() => document.querySelector<HTMLElement>(`[data-field-key="${uid}-${g.id}-label"]`));
  };
  const removeGoal = (g: GoalDraft) => {
    write(goals.filter((x) => x.id !== g.id));
    announce(lt('goals.removed'));
    focusSoon(
      () => document.getElementById(`${uid}-add`),
      () => root.current?.focus() ?? false,
    );
  };

  const H = `h${String(headingLevel)}` as 'h4' | 'h5';
  const aboutOpen = forPart || about !== '' || part !== '';
  return (
    <section className="qe-label-sect" ref={root} tabIndex={-1} aria-labelledby={`${uid}-h`}>
      <H id={`${uid}-h`}>{lt('goals.heading')}</H>
      {goals.length === 0 ? <p className="qe-label-muted">{lt('goals.none', { kind })}</p> : null}
      {goals.map((g, i) => {
        const gid = `${uid}-${g.id}`;
        const code = goalCode(g);
        const showMore = more.has(g.id) || g.provider !== '' || g.region !== '' || g.version !== '';
        return (
          <fieldset className="qe-label-goal" key={g.id}>
            <legend>{lt('goals.item', { n: i + 1 })}</legend>
            <TextField
              id="label.goal.label"
              domId={`${gid}-label`}
              label={lt('goals.label')}
              value={g.label}
              placeholder={lt('goals.labelHint')}
              commit={(v) => {
                field(g, 'label', v);
                return undefined;
              }}
            />
            <TextField
              id="label.goal.uri"
              domId={`${gid}-uri`}
              label={lt('goals.uri')}
              value={g.uri}
              placeholder="https://"
              hint={lt('goals.uriHint')}
              commit={(v) => {
                const t = v.trim();
                if (!validGoalUri(t)) return lt('goals.uriBad');
                field(g, 'uri', t);
                return undefined;
              }}
            />
            <TextField
              id="label.goal.guid"
              domId={`${gid}-guid`}
              label={lt('goals.guid')}
              value={g.guid}
              {...(g.guid === '' && g.uri !== ''
                ? { placeholder: lt('goals.guidFromUriShort', { code: guidFromUri(g.uri) }) }
                : {})}
              hint={
                g.guid === '' && g.uri !== ''
                  ? lt('goals.guidFromUri', { code: guidFromUri(g.uri) })
                  : g.guid === ''
                    ? lt('goals.guidHint')
                    : ''
              }
              commit={(v) => {
                field(g, 'guid', v.trim());
                return undefined;
              }}
            />
            {code === '' ? (
              <p className="qe-label-warn" role="status">
                {lt('goals.notWritten')}
              </p>
            ) : null}
            {showMore ? (
              <>
                <TextField
                  id="label.goal.provider"
                  domId={`${gid}-provider`}
                  label={lt('goals.provider')}
                  value={g.provider}
                  list={`${uid}-provider`}
                  commit={(v) => {
                    field(g, 'provider', v);
                    return undefined;
                  }}
                />
                <TextField
                  id="label.goal.region"
                  domId={`${gid}-region`}
                  label={lt('goals.region')}
                  value={g.region}
                  list={`${uid}-region`}
                  commit={(v) => {
                    field(g, 'region', v);
                    return undefined;
                  }}
                />
                <TextField
                  id="label.goal.version"
                  domId={`${gid}-version`}
                  label={lt('goals.version')}
                  value={g.version}
                  list={`${uid}-version`}
                  hint={lt('goals.moreHint')}
                  commit={(v) => {
                    field(g, 'version', v);
                    return undefined;
                  }}
                />
              </>
            ) : null}
            <div className="qe-label-bar">
              {showMore ? null : (
                <button
                  type="button"
                  className="qe-btn qe-label-quiet"
                  onClick={() => {
                    setMore(new Set([...more, g.id]));
                    focusSoon(() =>
                      document.querySelector<HTMLElement>(`[data-field-key="${gid}-provider"]`),
                    );
                  }}
                >
                  {lt('goals.more')}
                </button>
              )}
              <button
                type="button"
                className="qe-btn qe-label-quiet"
                data-control-id="label.goal.remove"
                onClick={() => {
                  removeGoal(g);
                }}
              >
                {lt('goals.remove')}
              </button>
            </div>
          </fieldset>
        );
      })}
      {aboutOpen && goals.length > 0 ? (
        <fieldset className="qe-label-goal">
          <legend>{lt('goals.forPart')}</legend>
          <TextField
            id="label.goal.about"
            domId={`${uid}-about`}
            label={lt('goals.about')}
            value={about}
            placeholder={lt('goals.aboutPlaceholder', { kind })}
            commit={(v) => {
              write(goals, v.trim(), part);
              return undefined;
            }}
          />
          <TextField
            id="label.goal.part"
            domId={`${uid}-part`}
            label={lt('goals.part')}
            value={part}
            list={`${uid}-parts`}
            hint={lt('goals.partHint', { kind })}
            commit={(v) => {
              write(goals, about, v.trim());
              return undefined;
            }}
          />
        </fieldset>
      ) : null}
      <div className="qe-label-bar">
        <button
          type="button"
          className="qe-btn"
          id={`${uid}-add`}
          data-control-id="label.goal.add"
          onClick={addGoal}
        >
          {lt('goals.add')}
        </button>
        {goals.length > 0 && !aboutOpen ? (
          <button
            type="button"
            className="qe-btn qe-label-quiet"
            onClick={() => {
              setForPart(true);
              focusSoon(() =>
                document.querySelector<HTMLElement>(`[data-field-key="${uid}-about"]`),
              );
            }}
          >
            {lt('goals.forPart')}
          </button>
        ) : null}
      </div>
      <datalist id={`${uid}-provider`}>
        {suggestions.provider.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
      <datalist id={`${uid}-region`}>
        {suggestions.region.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
      <datalist id={`${uid}-version`}>
        {suggestions.version.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
      <datalist id={`${uid}-parts`}>
        {parts.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
    </section>
  );
}
