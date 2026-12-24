import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import './editorTexts';
import { OWN_ATTRIBUTES, ownControlId } from './attributes/own';
import { xsdPathsOf } from './controlPaths';
import { CONTROLS, type ControlId } from './controls';

/**
 * A control that sets the same XSD path as a "Specific to this element" row takes that row's place:
 * `ownAttributeControls` leaves the row out ("no attribute has two controls"). That is meant for
 * the attributes below, which have a control of their own. For any other attribute it is how a row
 * silently disappears from Properties (a/@href, th/@scope), so a new case fails here and must be
 * decided: give the new control another path, use the `page.own.*` id itself, or list it here.
 */
const TAKEN_ON_PURPOSE: Readonly<Record<string, string>> = {
  'page.own.img.src': 'the picture controls (page.image.src, graphic.picture.src, ...)',
  'page.own.img.alt': 'the description of a picture (page.image.description, ...)',
  'page.own.img.width': 'the size of a picture (page.image.width, graphic.picture.width, ...)',
  'page.own.img.height': 'the size of a picture (page.image.height, graphic.picture.height, ...)',
  'page.own.td.colspan':
    'the cell spans (page.table.td.colspan, merge and split keep the grid right)',
  'page.own.td.rowspan':
    'the cell spans (page.table.td.rowspan, merge and split keep the grid right)',
  'page.own.th.colspan':
    'the cell spans (page.table.th.colspan, merge and split keep the grid right)',
  'page.own.th.rowspan':
    'the cell spans (page.table.th.rowspan, merge and split keep the grid right)',
  'page.own.video.controls': 'media.controls',
  'page.own.video.width': 'media.width',
  'page.own.video.height': 'media.height',
  'page.own.source.src': 'media.fileSrc',
  'page.own.source.type': 'media.fileType',
};

describe('Control registry: one path, one row', () => {
  it('[asi-3.0.1:a/@href | asi-3.0.1:th/@scope] no own-attribute row disappears because another control has its XSD path, unless listed', () => {
    const ids = Object.keys(CONTROLS) as ControlId[];
    const lost = OWN_ATTRIBUTES.filter(
      ({ element, name }) => !(ownControlId(element, name) in CONTROLS),
    )
      .map(({ element, name }) => {
        const path = `${element}/@${name}`;
        const others = ids.filter((id) => CONTROLS[id].xsdPath === path);
        return { own: ownControlId(element, name), path, others };
      })
      .filter(({ own }) => !(own in TAKEN_ON_PURPOSE));
    expect(
      lost.map(
        ({ own, path, others }) =>
          `${own} is gone because ${others.join(' and ')} already set ${path}`,
      ),
    ).toEqual([]);
  });

  it('every entry of the list is still in use (no stale entries)', () => {
    const live = new Set<string>(
      OWN_ATTRIBUTES.filter(({ element, name }) => !(ownControlId(element, name) in CONTROLS)).map(
        ({ element, name }) => ownControlId(element, name),
      ),
    );
    expect(Object.keys(TAKEN_ON_PURPOSE).filter((id) => !live.has(id))).toEqual([]);
  });
});

const COVERAGE = join(__dirname, '../../../../spec/coverage');
const IN_MATRIX = new Set(
  readdirSync(COVERAGE)
    .filter((file) => file.endsWith('.json'))
    .flatMap((file) => {
      const { entries = [] } = JSON.parse(readFileSync(join(COVERAGE, file), 'utf8')) as {
        entries?: { xsdPath?: string }[];
      };
      return entries.map((e) => e.xsdPath ?? '');
    }),
);

describe('Every path a control sets (walkthrough Properties K8)', () => {
  it('[asi-3.0.1:qti-associable-hotspot/@shape | asi-3.0.1:qti-order-interaction/@orientation] the shared controls name both kinds', () => {
    expect(xsdPathsOf('graphic.area.shape')).toEqual([
      'qti-hotspot-choice/@shape',
      'qti-associable-hotspot/@shape',
    ]);
    expect(xsdPathsOf('ixclass.orientation')).toEqual(
      expect.arrayContaining([
        'qti-choice-interaction/@orientation',
        'qti-order-interaction/@orientation',
      ]),
    );
  });

  it('a path beyond the first one is a row of the coverage matrix', () => {
    const unknown = (Object.keys(CONTROLS) as ControlId[]).flatMap((id) =>
      xsdPathsOf(id)
        .slice(1)
        .filter((path) => !IN_MATRIX.has(path))
        .map((path) => `${id}: ${path}`),
    );
    expect(unknown).toEqual([]);
  });
});
