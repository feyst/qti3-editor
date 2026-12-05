import { scoreItem, type ItemScore } from '@qti3-editor/editor';
import {
  mountPreviewItem,
  type PlayerResult,
  type PreviewAdjustment,
  type PreviewItem,
} from '@qti3-editor/preview-citolab';
import { serializeItem } from '@qti3-editor/qti-model';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ReadAloudButton } from './a11y/ReadAloud';
import { useShell } from './context';
import { logPlayerDifference, playerDifferences } from './playerLog';
import type { Doc } from './store';

interface Attempt {
  responses: Record<string, string[]>;
  invalid: string[];
  player: PlayerResult;
  engine: ItemScore;
  /** The two scores can be compared: the item has response processing and draws no values. */
  comparable: boolean;
  same: boolean;
}

const lexical = (v: string | string[] | null | undefined): string =>
  v === null || v === undefined ? '' : Array.isArray(v) ? v.join(' ') : v;

const asNumber = (v: string | string[] | null | undefined): number | null => {
  const s = lexical(v).trim();
  return s === '' || Number.isNaN(Number(s)) ? null : Number(s);
};

/**
 * The preview (ADR 0001): the item rendered by Citolab qti-components, with the score of the
 * editor's own engine next to the score the player reports. See
 * `docs/ontwerpen/11-preview-validatie/citolab-spike.md`.
 */
export function CitolabPreview({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { store, controller } = useShell();
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<PreviewItem | null>(null);
  const [round, setRound] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [adjustments, setAdjustments] = useState<readonly PreviewAdjustment[]>([]);
  const [logged, setLogged] = useState(playerDifferences().length);

  const item = useMemo(() => controller.page.currentItem(doc.id), [controller, doc.id]);
  const xml = useMemo(() => (item ? serializeItem(item) : null), [item]);

  useEffect(() => {
    const el = host.current;
    if (!el || xml === null) return;
    let gone = false;
    setState('loading');
    setAttempt(null);
    setAdjustments([]);
    mountPreviewItem(el, xml).then(
      (handle) => {
        if (gone) handle.dispose();
        else {
          player.current = handle;
          // Ctrl+F2 lands on Back to editing while the player loads; go on to the question.
          if (document.activeElement?.hasAttribute('data-back-to-editing'))
            el.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
          setAdjustments(handle.adjustments);
          setState('ready');
        }
      },
      () => {
        if (!gone) setState('failed');
      },
    );
    return () => {
      gone = true;
      player.current?.dispose();
      player.current = null;
    };
  }, [xml, round]);

  const handIn = () => {
    const handle = player.current;
    if (!handle || !item) return;
    const responses = handle.responses();
    const invalid = handle.invalid();
    const result = handle.endAttempt();
    const engine = scoreItem(item, responses);
    const drawsValues = xml !== null && xml.includes('<qti-template-processing');
    const comparable = !engine.messages.includes('no-response-processing') && !drawsValues;
    const playerScore = asNumber(result.outcomes['SCORE']);
    const same = result.ok && playerScore === engine.score;
    if (comparable && !same) {
      logPlayerDifference({
        at: new Date().toISOString(),
        item: item.root.attributes['identifier'] ?? '',
        responses,
        kind: result.ok ? 'score' : 'failed',
        player: result.outcomes['SCORE'] === undefined ? null : lexical(result.outcomes['SCORE']),
        engine: engine.score,
        ...(result.error === undefined ? {} : { error: result.error }),
      });
      setLogged(playerDifferences().length);
    }
    store.getState().update(doc.id, (d) => {
      d.preview = { given: responses };
    });
    setAttempt({ responses, invalid, player: result, engine, comparable, same });
  };

  const named = (list: readonly PreviewAdjustment[]): string =>
    list
      .map((a) =>
        a.value.length > 0
          ? t('preview.player.adjustedValue', { name: a.identifier, value: a.value.join(' ') })
          : t('preview.player.adjustedNoValue', { name: a.identifier }),
      )
      .join(', ');
  const fromOutside = adjustments.filter((a) => a.kind !== 'undeclared-variable');
  const undeclared = adjustments.filter((a) => a.kind === 'undeclared-variable');

  const outcomeIds = attempt
    ? Array.from(
        new Set([...Object.keys(attempt.engine.outcomes), ...Object.keys(attempt.player.outcomes)]),
      )
        // The session state is not an outcome of the scoring rules; Result shows it once.
        .filter((id) => id !== 'completionStatus')
    : [];

  return (
    <div className="qe-preview" data-citolab-preview>
      <div className="qe-previewbar" role="group" aria-label={t('preview.bar')}>
        <button
          type="button"
          className="qe-btn"
          onClick={() => {
            store.getState().update(doc.id, (d) => {
              d.preview = { given: null };
            });
            setRound((n) => n + 1);
          }}
        >
          {t('preview.startAgain')}
        </button>
        <button
          type="button"
          className="qe-btn"
          data-back-to-editing
          onClick={() => {
            controller.backToEditing();
          }}
        >
          {t('preview.backToEditing')}
        </button>
        <ReadAloudButton doc={doc} />
      </div>
      <article className="qe-page qe-page-preview">
        <p className="qe-muted">{t('preview.player.onePlayer')}</p>
        {xml === null ? <p className="qe-muted">{t('preview.noQuestion')}</p> : null}
        {state === 'failed' ? <p role="alert">{t('preview.player.notRendered')}</p> : null}
        {adjustments.length > 0 ? (
          <p role="note" data-player-adjusted={adjustments.length}>
            {fromOutside.length > 0
              ? `${t('preview.player.adjustedContext', { list: named(fromOutside) })} `
              : null}
            {undeclared.length > 0
              ? `${t('preview.player.adjustedUndeclared', {
                  list: undeclared.map((a) => a.identifier).join(', '),
                })} `
              : null}
            {t('preview.player.adjustedUnchanged')}
          </p>
        ) : null}
        <div ref={host} className="qe-player-host" data-player-state={state} />
        <button
          type="button"
          className="qe-btn qe-submit"
          disabled={state !== 'ready'}
          onClick={handIn}
        >
          {t('preview.submit')}
        </button>
      </article>
      {attempt ? (
        <section className="qe-player-compare" aria-label={t('preview.player.compareTitle')}>
          <p role="status" data-player-verdict={attempt.comparable ? String(attempt.same) : 'none'}>
            {!attempt.comparable
              ? t('preview.player.notCompared')
              : !attempt.player.ok
                ? t('preview.player.failed', { error: attempt.player.error ?? '' })
                : attempt.same
                  ? t('preview.player.same', { score: attempt.engine.score })
                  : t('preview.player.differs', {
                      player: lexical(attempt.player.outcomes['SCORE']) || '–',
                      engine: attempt.engine.score,
                    })}
          </p>
          {attempt.invalid.length > 0 ? (
            <p>{t('preview.player.invalid', { list: attempt.invalid.join(', ') })}</p>
          ) : null}
          <table>
            <caption>{t('preview.player.compareTitle')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('preview.player.variable')}</th>
                <th scope="col">{t('preview.player.thisPlayer')}</th>
                <th scope="col">{t('preview.player.engine')}</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(attempt.responses).map(([id, value]) => (
                <tr key={`r-${id}`}>
                  <th scope="row">
                    <code className="qe-qtiname">{id}</code>
                  </th>
                  <td>{value.join(' ') || '–'}</td>
                  <td>{value.join(' ') || '–'}</td>
                </tr>
              ))}
              {outcomeIds.map((id) => (
                <tr key={`o-${id}`}>
                  <th scope="row">
                    <code className="qe-qtiname">{id}</code>
                  </th>
                  <td>{lexical(attempt.player.outcomes[id]) || '–'}</td>
                  <td>{attempt.engine.outcomes[id] || '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {attempt.player.feedback.length > 0 ? (
            <p>
              {t('preview.player.feedback', {
                shown:
                  attempt.player.feedback
                    .filter((f) => f.shown)
                    .map((f) => f.identifier)
                    .join(', ') || '–',
                hidden:
                  attempt.player.feedback
                    .filter((f) => !f.shown)
                    .map((f) => f.identifier)
                    .join(', ') || '–',
              })}
            </p>
          ) : null}
        </section>
      ) : null}
      <p className="qe-muted" data-player-log={logged}>
        {t('preview.player.logged', { count: logged })}
      </p>
    </div>
  );
}
