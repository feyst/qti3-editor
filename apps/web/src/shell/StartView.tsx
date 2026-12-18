import { IconDocument } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from './context';
import { formatTime } from './controller';

const TILES = [
  'item',
  'multipleChoice',
  'shortAnswer',
  'test',
  'stimulus',
  'emptyPackage',
] as const;
const BUILT = new Set(['item', 'multipleChoice', 'shortAnswer', 'test']); // ---- 8 test: 'test' ----

/** Start tab: New tiles and Open on the left; recovery, kept work, recent on the right. */
export function StartView() {
  const { t } = useTranslation();
  const { controller, env } = useShell();
  const recovered = useShellState((s) => s.recovered);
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
                const built = BUILT.has(tile);
                return (
                  <li key={tile}>
                    <button
                      type="button"
                      className="qe-tile"
                      data-start-tile={tile}
                      disabled={!built}
                      onClick={() => {
                        // ---- 8 test ----
                        if (tile === 'test') controller.newTest();
                        else if (tile === 'shortAnswer')
                          controller.newItem({ insert: 'insert.shortAnswer' }); // user test #19
                        else controller.newItem({ withChoice: tile === 'multipleChoice' });
                      }}
                    >
                      <IconDocument className="qe-icon qe-tile-icon" />
                      <span>{t(`start.tiles.${tile}`)}</span>
                      {built ? null : <span className="qe-sr"> {t('common.notBuilt')}</span>}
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
          {recovered.map((entry) =>
            keptMode ? null : (
              <section
                key={entry.id}
                className="qe-start-block"
                aria-labelledby={`qe-rec-${entry.id}`}
              >
                <h2 id={`qe-rec-${entry.id}`} className="qe-start-h">
                  {t('start.recoveredTitle', { title: entry.title })}
                </h2>
                <p>{t('start.recoveredText')}</p>
                <div className="qe-row">
                  <button
                    type="button"
                    className="qe-btn"
                    data-open-recovered
                    onClick={() => void controller.openRecovered(entry)}
                  >
                    {t('start.openRecovered')}
                  </button>
                  <button
                    type="button"
                    className="qe-btn"
                    onClick={() => void controller.discardRecovered(entry)}
                  >
                    {t('start.discard')}
                  </button>
                </div>
              </section>
            ),
          )}
          {keptMode ? (
            <section className="qe-start-block" aria-labelledby="qe-kept">
              <h2 id="qe-kept" className="qe-start-h">
                {t('start.kept')}
              </h2>
              <p className="qe-muted">{t('start.keptHelp')}</p>
              {recovered.length > 0 ? (
                <ul className="qe-kept-list">
                  {recovered.map((entry) => (
                    <li key={entry.id}>
                      <button
                        type="button"
                        className="qe-linkbtn"
                        data-open-recovered
                        onClick={() => void controller.openRecovered(entry)}
                      >
                        {entry.title}
                      </button>
                      <span className="qe-muted">
                        {' '}
                        {t('start.keptLastChange', { time: formatTime(entry.lastChangeAt) })}
                      </span>
                    </li>
                  ))}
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
                      onClick={() => void controller.openRecent(entry.id)}
                    >
                      {entry.name}
                    </button>
                    <span className="qe-muted"> {entry.location}</span>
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
