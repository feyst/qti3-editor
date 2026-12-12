import {
  PLAYER_ATTRS,
  loopMismatch,
  mediaOf,
  setMediaObject,
  playerWarning,
  setMediaAttr,
  setMediaElementAttr,
  setPlayerAttr,
  setPlays,
  setShownAs,
  setSource,
  setTrack,
  setTrackDefault,
  shownAs,
  sourcesOf,
  tracksOf,
  maxPlays,
  minPlays,
  type PlayerAttr,
  type ShownAs,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { PropertySection } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import type { ControlId } from '../controls';
import { editorT } from '../editorTexts';
import { Row, TextRow } from '../propsParts';
import { OwnAttributesOf, XmlAttributes } from '../attributes/SharedAttributes';
import { ObjectParams } from './ObjectParams';
import { ScoringChoice } from './ScoringChoice';
import type { InteractionPropsContext } from '.';

const PLAYER_CONTROL: Record<PlayerAttr, ControlId> = {
  'data-qti-media-player-controls': 'media.playerControls',
  'data-qti-media-player-pause-count': 'media.playerPauseCount',
  'data-qti-media-player-pause-delay': 'media.playerPauseDelay',
  'data-qti-media-player-pause-duration': 'media.playerPauseDuration',
};
const PLAYER_LABEL: Record<PlayerAttr, string> = {
  'data-qti-media-player-controls': 'page.props.media.playerControls',
  'data-qti-media-player-pause-count': 'page.props.media.pauseCount',
  'data-qti-media-player-pause-delay': 'page.props.media.pauseDelay',
  'data-qti-media-player-pause-duration': 'page.props.media.pauseDuration',
};

/** The attributes that differ between an element and its changed copy (`''` for one that was removed). */
function changedAttributes(before: XmlElement, after: XmlElement): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of new Set([
    ...Object.keys(before.attributes),
    ...Object.keys(after.attributes),
  ])) {
    const was = before.attributes[name] ?? '';
    const now = after.attributes[name] ?? '';
    if (was !== now) out[name] = now;
  }
  return out;
}

const TRACK_KINDS = ['subtitles', 'captions', 'descriptions', 'chapters', 'metadata'];

/** Properties of the media question (overige.md 2.2). */
export function MediaProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml, apply } = ctx;
  const media = mediaOf(xml);
  const object = media?.name === 'object' ? media : undefined;
  const as = shownAs(xml);
  const files = sourcesOf(xml);
  const tracks = tracksOf(xml);
  const set = (name: string, value: string) => {
    apply({ xml: setMediaAttr(xml, name, value) });
  };
  const digits = (v: string) => v.replaceAll(/\D/g, '');
  const plays = (which: 'min' | 'max', v: string) => {
    const next = setPlays(xml, which, Number.parseInt(digits(v) || '0', 10));
    if (next.ok) apply({ xml: next.xml });
    else apply({ xml, announce: editorT('editor.ix.media.playsRefused') });
  };
  return (
    <>
      <PropertySection title={editorT('page.props.choice.howAnswer')} count={4}>
        <Row id="media.minPlays" label={editorT('page.props.media.atLeast')}>
          {(f) => (
            <input
              {...f}
              type="number"
              min={0}
              className="qe-input"
              value={minPlays(xml)}
              onChange={(e) => {
                plays('min', e.target.value);
              }}
            />
          )}
        </Row>
        <Row
          id="media.maxPlays"
          label={editorT('page.props.media.atMost')}
          extra={{ hint: editorT('page.props.media.atMostHint') }}
        >
          {(f) => (
            <input
              {...f}
              type="number"
              min={0}
              className="qe-input"
              value={maxPlays(xml)}
              onChange={(e) => {
                plays('max', e.target.value);
              }}
            />
          )}
        </Row>
        <Row id="media.autostart" label={editorT('page.props.media.autostart')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              checked={xml.attributes['autostart'] === 'true'}
              onChange={(e) => {
                apply({
                  xml: setMediaAttr(xml, 'autostart', e.target.checked ? 'true' : 'false'),
                  step: true,
                });
              }}
            />
          )}
        </Row>
        <Row id="media.loop" label={editorT('page.props.media.loop')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              checked={xml.attributes['loop'] === 'true'}
              onChange={(e) => {
                apply({
                  xml: setMediaAttr(xml, 'loop', e.target.checked ? 'true' : ''),
                  step: true,
                });
              }}
            />
          )}
        </Row>
      </PropertySection>
      <PropertySection title={editorT('page.props.choice.correct')} count={1} defaultOpen={false}>
        <p className="qe-hint">{editorT('page.props.media.gives')}</p>
        <ScoringChoice ctx={ctx} />
      </PropertySection>
      <PropertySection title={editorT('page.props.pairs.look')} count={7} defaultOpen={false}>
        <Row id="media.shownAs" label={editorT('page.props.media.shownAs')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={as}
              onChange={(e) => {
                const next = setShownAs(xml, e.target.value as ShownAs);
                apply({
                  xml: next.xml,
                  step: true,
                  ...(next.lost ? { announce: editorT('editor.ix.media.shownAsLost') } : {}),
                });
              }}
            >
              {(['audio', 'video', 'object'] as const).map((v) => (
                <option key={v} value={v}>
                  {editorT(`editor.ix.media.shown.${v}`)}
                </option>
              ))}
            </select>
          )}
        </Row>
        {as === 'video' ? (
          <>
            <TextRow
              id="media.width"
              label={editorT('page.props.media.width')}
              value={media?.attributes['width'] ?? ''}
              onChange={(v) => {
                apply({ xml: setMediaElementAttr(xml, 'width', digits(v)) });
              }}
            />
            <TextRow
              id="media.height"
              label={editorT('page.props.media.height')}
              value={media?.attributes['height'] ?? ''}
              onChange={(v) => {
                apply({ xml: setMediaElementAttr(xml, 'height', digits(v)) });
              }}
            />
          </>
        ) : null}
        {as !== 'object' ? (
          <Row id="media.controls" label={editorT('page.props.media.controls')}>
            {(f) => (
              <input
                {...f}
                type="checkbox"
                checked={media?.attributes['controls'] !== undefined}
                onChange={(e) => {
                  apply({
                    xml: setMediaElementAttr(xml, 'controls', e.target.checked ? 'controls' : ''),
                    step: true,
                  });
                }}
              />
            )}
          </Row>
        ) : null}
        <TextRow
          id="media.coords"
          label={editorT('page.props.media.coords')}
          value={xml.attributes['coords'] ?? ''}
          hint={editorT('page.props.media.coordsHint')}
          onChange={(v) => {
            set('coords', v);
          }}
        />
        <fieldset className="qe-group">
          <legend>{editorT('page.props.media.player')}</legend>
          <p className="qe-hint">{editorT('page.props.media.playerHint')}</p>
          {PLAYER_ATTRS.map((name) => {
            const value = xml.attributes[name] ?? '';
            const warn = playerWarning(name, value);
            return (
              <TextRow
                key={name}
                id={PLAYER_CONTROL[name]}
                label={editorT(PLAYER_LABEL[name])}
                value={value}
                hint={
                  warn
                    ? editorT(`page.props.media.warn.${warn}`)
                    : name === 'data-qti-media-player-controls'
                      ? editorT('page.props.media.controlsHint')
                      : editorT('page.props.media.secondsHint')
                }
                onChange={(v) => {
                  apply({ xml: setPlayerAttr(xml, name, v) });
                }}
              />
            );
          })}
        </fieldset>
        {as !== 'object' ? null : (
          <TextRow
            id="media.objectFile"
            label={editorT('page.props.media.file', { n: 1 })}
            value={media?.attributes['data'] ?? ''}
            onChange={(v) => {
              apply({ xml: setMediaElementAttr(xml, 'data', v) });
            }}
          />
        )}
      </PropertySection>
      {/* ---- ADR 0055 ---- the file element itself: preload, autoplay, loop, muted, poster, ... */}
      {as === 'object' || !media ? null : (
        <PropertySection title={editorT('page.own.mediaFile')} defaultOpen={false}>
          <OwnAttributesOf
            element={media}
            write={(next) => {
              const changed = changedAttributes(media, next);
              apply({
                xml: Object.entries(changed).reduce(
                  (x, [name, value]) => setMediaElementAttr(x, name, value),
                  xml,
                ),
                step: true,
              });
            }}
          />
          {loopMismatch(xml) ? (
            <p className="qe-hint" role="note">
              {editorT('page.props.media.loopMismatch')}{' '}
              <button
                type="button"
                className="qe-btn"
                data-control-id="media.loopFix"
                onClick={() => {
                  apply({ xml: setMediaAttr(xml, 'loop', 'true'), step: true });
                }}
              >
                {editorT('page.props.media.loopFix')}
              </button>
            </p>
          ) : null}
        </PropertySection>
      )}
      {as === 'object' && object ? (
        <ObjectParams
          object={object}
          onChange={(next, step) => {
            apply({ xml: setMediaObject(xml, next), ...(step ? { step: true } : {}) });
          }}
        />
      ) : null}
      {as === 'object' ? null : (
        <PropertySection
          title={editorT('editor.ix.media.filesTitle')}
          count={files.length}
          defaultOpen={false}
        >
          {files.map((file, index) => (
            <fieldset className="qe-group" key={index}>
              <legend>{editorT('page.props.media.file', { n: index + 1 })}</legend>
              <TextRow
                id="media.fileSrc"
                label={editorT('page.props.media.fileSrc')}
                value={file.attributes['src'] ?? ''}
                onChange={(v) => {
                  apply({ xml: setSource(xml, index, { src: v }) });
                }}
              />
              <TextRow
                id="media.fileType"
                label={editorT('page.props.media.fileType')}
                value={file.attributes['type'] ?? ''}
                onChange={(v) => {
                  apply({ xml: setSource(xml, index, { type: v }) });
                }}
              />
              {/* The shared attributes and media, sizes, srcset of the file (ADR 0055) */}
              <XmlAttributes
                element={file}
                apply={(next) => {
                  apply({ xml: setSource(xml, index, changedAttributes(file, next)), step: true });
                }}
              />
            </fieldset>
          ))}
        </PropertySection>
      )}
      {as === 'object' ? null : (
        <PropertySection
          title={editorT('editor.ix.media.tracksTitle')}
          count={tracks.length}
          defaultOpen={false}
        >
          {tracks.length === 0 ? (
            <p className="qe-empty">{editorT('page.props.media.noTracks')}</p>
          ) : null}
          {tracks.map((track, index) => (
            <fieldset className="qe-group" key={index}>
              <legend>
                {track.attributes['label'] || editorT('editor.ix.media.trackN', { n: index + 1 })}
              </legend>
              <TextRow
                id="media.trackLabel"
                label={editorT('page.props.media.trackName')}
                value={track.attributes['label'] ?? ''}
                onChange={(v) => {
                  apply({ xml: setTrack(xml, index, { label: v }) });
                }}
              />
              <Row id="media.trackKind" label={editorT('page.props.media.trackKind')}>
                {(f) => (
                  <select
                    {...f}
                    className="qe-input"
                    value={track.attributes['kind'] ?? 'subtitles'}
                    onChange={(e) => {
                      apply({ xml: setTrack(xml, index, { kind: e.target.value }), step: true });
                    }}
                  >
                    {TRACK_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {editorT(`page.props.media.kind.${k}`)}
                      </option>
                    ))}
                  </select>
                )}
              </Row>
              <TextRow
                id="media.trackLang"
                label={editorT('page.props.media.trackLang')}
                value={track.attributes['srclang'] ?? ''}
                onChange={(v) => {
                  apply({ xml: setTrack(xml, index, { srclang: v }) });
                }}
              />
              <TextRow
                id="media.trackSrc"
                label={editorT('page.props.media.fileSrc')}
                value={track.attributes['src'] ?? ''}
                onChange={(v) => {
                  apply({ xml: setTrack(xml, index, { src: v }) });
                }}
              />
              <Row id="media.trackDefault" label={editorT('page.props.media.trackDefault')}>
                {(f) => (
                  <input
                    {...f}
                    type="checkbox"
                    checked={track.attributes['default'] !== undefined}
                    onChange={(e) => {
                      apply({ xml: setTrackDefault(xml, index, e.target.checked), step: true });
                    }}
                  />
                )}
              </Row>
              {/* The shared attributes of the track; its label has the row above */}
              <XmlAttributes
                element={track}
                covered={(name) => name === 'label'}
                apply={(next) => {
                  apply({ xml: setTrack(xml, index, changedAttributes(track, next)), step: true });
                }}
              />
            </fieldset>
          ))}
        </PropertySection>
      )}
      <PropertySection
        title={editorT('page.props.choice.answerVariable')}
        count={1}
        defaultOpen={false}
      >
        <p className="qe-hint">
          {editorT('page.props.choice.answerName')}: {xml.attributes['response-identifier'] ?? ''}
        </p>
        <p className="qe-hint">{editorT('page.props.media.storage')}</p>
      </PropertySection>
    </>
  );
}
