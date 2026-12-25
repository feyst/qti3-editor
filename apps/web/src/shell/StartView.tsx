import {
  IconChoice,
  IconFolder,
  IconDocument,
  IconPackage,
  IconSharedText,
  IconShortAnswer,
  IconTest,
} from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from './context';
import { formatTime } from './controller';
import { newSharedText } from './shared/newSharedText';
import { groupRecovered } from './recoveredGroups';

const TILE_ICON = {
  item: IconDocument,
  multipleChoice: IconChoice,
  shortAnswer: IconShortAnswer,
  test: IconTest,
  stimulus: IconSharedText,
  emptyPackage: IconPackage,
} as const;

const TILES = [
  'item',
  'multipleChoice',
  'shortAnswer',
  'test',
  'stimulus',
  'emptyPackage',
] as const;

/** The longest place of a recent file shown in full, in characters; a longer one is cut in the middle. */
export const PLACE_MAX = 48;

/**
 * A long place cut in the middle, so the start (the drive or folder) and the end (where the file
 * is) stay readable: "C:\Users\…\Biology\Term 2" (Tauri smoke test). A short place stays as it is.
 */
export function middleEllipsis(text: string, max = PLACE_MAX): string {
  if (text.length <= max) return text;
  const keep = max - 1;
  const head = Math.ceil(keep / 2);
  return `${text.slice(0, head)}…${text.slice(text.length - (keep - head))}`;
}

/** Start tab: New tiles and Open on the left; recovery, kept work, recent on the right. */
export function StartView() {
  const { t } = useTranslation();
  const { controller, env } = useShell();
  const recovered = useShellState((s) => s.recovered);
  const pending = useShellState((s) => s.recoveryPending);
  const recent = useShellState((s) => s.recent);
  const keptMode = !env.canSaveInPlace;

  return (
    <div className="qe-start">
      <h1 className="qe-start-title">{t('start.title')}</h1>
      <div className="qe-start-cols">
        <div className="qe-start-left">
          <section aria-labelledby="qe-start-new">
            <h2 id="qe-start-new" className="qe-start-h">
              {t('start.new')}
            </h2>
            <ul className="qe-tiles">
              {TILES.map((tile) => {
                const TileIcon = TILE_ICON[tile];
                return (
                  <li key={tile}>
                    <button
                      type="button"
                      className="qe-tile"
                      data-start-tile={tile}
                      onClick={() => {
                        // ---- 8 test ----
                        if (tile === 'test') controller.newTest();
                        // A question tile names its item as New in this package does.
                        else if (tile === 'shortAnswer' || tile === 'multipleChoice')
                          controller.newQuestion(tile); // user test #19
                        else if (tile === 'stimulus') newSharedText(controller);
                        else if (tile === 'emptyPackage') controller.newPackage();
                        else controller.newItem();
                      }}
                    >
                      <TileIcon className="qe-icon qe-tile-icon" />
                      <span>{t(`start.tiles.${tile}`)}</span>
                      {tile === 'item' ? (
                        <span className="qe-tile-hint">{t('start.tiles.itemHint')}</span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          <section aria-labelledby="qe-start-open">
            <h2 id="qe-start-open" className="qe-start-h">
              {t('start.open')}
            </h2>
            <button
              type="button"
              className="qe-btn"
              onClick={() => void controller.openPackage('file')}
            >
              {t('start.openButton')}
            </button>
          </section>
        </div>
        <div className="qe-start-right">
          {pending.length > 0 ? (
            <p className="qe-start-block" role="status">
              {t('start.recoveryPending', { names: pending.join(', ') })}
            </p>
          ) : null}
          {(keptMode ? [] : groupRecovered(recovered)).map((group) => {
            const [entry] = group;
            return (
              <section
                key={entry.id}
                className="qe-start-block"
                aria-labelledby={`qe-rec-${entry.id}`}
              >
                <h2 id={`qe-rec-${entry.id}`} className="qe-start-h">
                  {t('start.recoveredTitle', { title: group.map((e) => e.title).join(', ') })}
                </h2>
                <p>{t('start.recoveredText')}</p>
                <div className="qe-row">
                  <button
                    type="button"
                    className="qe-btn"
                    data-open-recovered
                    onClick={() => void controller.openRecoveredGroup(group)}
                  >
                    {t('start.openRecovered')}
                  </button>
                  <button
                    type="button"
                    className="qe-btn"
                    onClick={() => {
                      for (const e of group) void controller.discardRecovered(e);
                    }}
                  >
                    {t('start.discard')}
                  </button>
                </div>
              </section>
            );
          })}
          {keptMode ? (
            <section className="qe-start-block" aria-labelledby="qe-kept">
              <h2 id="qe-kept" className="qe-start-h">
                {t('start.kept')}
              </h2>
              <p className="qe-muted">{t('start.keptHelp')}</p>
              {recovered.length > 0 ? (
                <ul className="qe-kept-list">
                  {groupRecovered(recovered).map((group) => {
                    const [entry] = group;
                    return (
                      <li key={entry.id}>
                        <button
                          type="button"
                          className="qe-linkbtn"
                          data-open-recovered
                          onClick={() => void controller.openRecoveredGroup(group)}
                        >
                          {group.map((e) => e.title).join(', ')}
                        </button>
                        <span className="qe-muted">
                          {' '}
                          {t(
                            entry.lastDownloadAt
                              ? 'start.keptLastChange'
                              : 'start.keptNotDownloaded',
                            {
                              time: formatTime(entry.lastChangeAt),
                            },
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </section>
          ) : null}
          <section className="qe-start-block" aria-labelledby="qe-recent">
            <h2 id="qe-recent" className="qe-start-h">
              {t('start.recent')}
            </h2>
            {recent.length === 0 ? (
              <p className="qe-muted">{t('start.noRecent')}</p>
            ) : (
              <ul className="qe-kept-list">
                {recent.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className="qe-linkbtn"
                      data-open-recent={entry.id}
                      aria-label={t('start.recentEntryKind', {
                        name: entry.name,
                        kind: t(`start.recentKind.${entry.format}`),
                        location: entry.location,
                      })}
                      onClick={() => void controller.openRecent(entry.id)}
                    >
                      {entry.format === 'folder' ? (
                        <IconFolder className="qe-icon qe-recent-icon" />
                      ) : (
                        <IconDocument className="qe-icon qe-recent-icon" />
                      )}{' '}
                      {entry.name}
                    </button>
                    <span className="qe-muted qe-recent-kind" aria-hidden="true">
                      {' '}
                      {t(`start.recentKind.${entry.format}`)}
                    </span>
                    {entry.location ? (
                      <span
                        className="qe-muted qe-start-place"
                        title={entry.location}
                        aria-hidden="true"
                      >
                        {' '}
                        <span aria-hidden="true">{middleEllipsis(entry.location)}</span>
                        <span className="qe-sr">{entry.location}</span>
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="qe-start-block" aria-labelledby="qe-know">
            <h2 id="qe-know" className="qe-start-h">
              {t('start.goodToKnow')}
            </h2>
            <p>{t('start.goodToKnowText')}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
