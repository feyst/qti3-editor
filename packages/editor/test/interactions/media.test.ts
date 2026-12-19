import { createItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { nodeType } from '../../src/page/schemaAccess';
import {
  addSource,
  addTrack,
  createMedia,
  maxPlays,
  minPlays,
  playerWarning,
  removeSource,
  removeTrack,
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
} from '../../src/view/interactions/media';
import { writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';

function write(xml: XmlElement, state: Record<string, unknown> = {}): string {
  const item = createItem({ identifier: 'i', title: 't', lang: 'en' });
  const doc = nodeType('doc').create(null, [
    nodeType('interaction').create({ xml, key: [], editor: state }),
  ]);
  return serializeItem(writeItem(item, doc));
}

const base = () => createMedia('RESPONSE', { src: 'media/rain.mp4' }).xml;

describe('media editor: every setting is XML and XSD-valid (info§5.92; overige.md 7.2)', () => {
  it('a fresh media interaction: video, one source, autostart written, integer answer', async () => {
    const out = write(base());
    expect(out).toContain('<qti-media-interaction');
    expect(out).toContain('autostart="false"');
    expect(out).toContain('<source src="media/rain.mp4" type="video/mp4"');
    expect(out).toContain('base-type="integer"');
    expect(out).toContain('cardinality="single"');
    const r = await validateXsd({ fresh: out });
    expect(r['fresh']?.valid, r['fresh']?.errors.join()).toBe(true);
  });

  it('plays: 0 is left out, min and max move together (MINMAX-04)', () => {
    let xml = base();
    const a = setPlays(xml, 'max', 2);
    xml = a.xml;
    expect(maxPlays(xml)).toBe(2);
    const b = setPlays(xml, 'min', 3);
    expect(b.ok).toBe(false);
    xml = setPlays(xml, 'min', 1).xml;
    expect(xml.attributes['min-plays']).toBe('1');
    expect(setPlays(xml, 'max', 0).xml.attributes['max-plays']).toBeUndefined();
    expect(minPlays(setPlays(xml, 'min', 0).xml)).toBe(0);
    expect(setPlays(xml, 'min', 0).xml.attributes['min-plays']).toBeUndefined();
  });

  it('all settings together are written and valid', async () => {
    let xml = base();
    xml = setPlays(setPlays(xml, 'max', 2).xml, 'min', 1).xml;
    xml = setMediaAttr(xml, 'autostart', 'true');
    xml = setMediaAttr(xml, 'loop', 'true');
    xml = setMediaAttr(xml, 'coords', '10,10,200,120');
    xml = setPlayerAttr(xml, 'data-qti-media-player-controls', 'play  rewind');
    xml = setPlayerAttr(xml, 'data-qti-media-player-pause-count', '2');
    xml = setPlayerAttr(xml, 'data-qti-media-player-pause-delay', '5');
    xml = setPlayerAttr(xml, 'data-qti-media-player-pause-duration', '30');
    xml = setMediaElementAttr(setMediaElementAttr(xml, 'width', '320'), 'height', '180');
    xml = addSource(xml);
    xml = setSource(xml, 1, { src: 'media/rain.webm', type: 'video/webm' });
    xml = addTrack(xml);
    xml = setTrack(xml, 0, { label: 'English', srclang: 'en', src: 'media/rain.en.vtt' });
    xml = setTrackDefault(xml, 0, true);
    const out = write(xml);
    for (const part of [
      'autostart="true"',
      'min-plays="1"',
      'max-plays="2"',
      'loop="true"',
      'coords="10,10,200,120"',
      'data-qti-media-player-controls="play rewind"',
      'data-qti-media-player-pause-count="2"',
      'data-qti-media-player-pause-delay="5"',
      'data-qti-media-player-pause-duration="30"',
      'width="320"',
      '<source src="media/rain.webm"',
      'kind="subtitles"',
      'label="English"',
      'default="default"',
    ])
      expect(out, part).toContain(part);
    const r = await validateXsd({ all: out });
    expect(r['all']?.valid, r['all']?.errors.join()).toBe(true);
    // An empty player field leaves the attribute out.
    const cleared = setPlayerAttr(xml, 'data-qti-media-player-pause-delay', '');
    expect(write(cleared)).not.toContain('pause-delay');
  });

  it('one default track per kind; the last file cannot go', () => {
    let xml = addTrack(addTrack(base()));
    xml = setTrackDefault(setTrackDefault(xml, 0, true), 1, true);
    expect(tracksOf(xml)[0]?.attributes['default']).toBeUndefined();
    expect(tracksOf(xml)[1]?.attributes['default']).toBe('default');
    expect(sourcesOf(removeSource(xml, 0))).toHaveLength(1);
    expect(tracksOf(removeTrack(xml, 0))).toHaveLength(1);
  });

  it('audio, video and object', async () => {
    const audio = setShownAs(base(), 'audio').xml;
    expect(shownAs(audio)).toBe('audio');
    const obj = setShownAs(addTrack(base()), 'object');
    expect(obj.lost).toBe(true);
    const out = { audio: write(audio), object: write(obj.xml) };
    expect(out.object).toContain('<object data="media/rain.mp4"');
    const r = await validateXsd(out);
    for (const [n, v] of Object.entries(r)) expect(v.valid, `${n}: ${v.errors.join()}`).toBe(true);
    expect(shownAs(setShownAs(obj.xml, 'video').xml)).toBe('video');
  });
});

describe('player attributes (VOCAB-01)', () => {
  it('knows the vocabulary and warns about the rest', () => {
    const c = 'data-qti-media-player-controls';
    expect(playerWarning(c, 'play rewind')).toBeNull();
    expect(playerWarning(c, 'none')).toBeNull();
    expect(playerWarning(c, 'none play')).toBe('controls');
    expect(playerWarning(c, 'Play')).toBe('controls');
    expect(playerWarning('data-qti-media-player-pause-count', '0')).toBe('number');
    expect(playerWarning('data-qti-media-player-pause-count', '2')).toBeNull();
    expect(playerWarning('data-qti-media-player-pause-delay', '0')).toBeNull();
    expect(playerWarning('data-qti-media-player-pause-duration', '0')).toBe('number');
    expect(playerWarning('data-qti-media-player-pause-duration', '')).toBeNull();
  });
  it('keeps an unknown value as typed', () => {
    const xml = setPlayerAttr(base(), 'data-qti-media-player-controls', 'fancy');
    expect(write(xml)).toContain('data-qti-media-player-controls="fancy"');
  });
});
