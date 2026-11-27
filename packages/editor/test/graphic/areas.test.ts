import type { XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import {
  addRow,
  duplicateRow,
  moveRow,
  placeDrawing,
  readModel,
  removeRow,
  resizePicture,
  setArea,
  setName,
  setShape,
  setUnit,
  writeModel,
} from '../../src/view/interactions/graphic/areas';
import { circleArea, rectArea } from '../../src/view/interactions/graphic/geometry';
import { createHotspot } from '../../src/view/interactions/graphic/hotspot';

const CHOICE = 'qti-hotspot-choice';
const picture = { src: 'images/plant.png', alt: 'A plant', width: 600, height: 380 };

const fresh = () => readModel(createHotspot('RESPONSE', picture).xml, CHOICE);

const only = <T>(value: T | undefined): T => {
  if (value === undefined) throw new Error('expected a value');
  return value;
};

const xmlOfRows = (xml: XmlElement) =>
  xml.children.filter((c): c is XmlElement => c.kind === 'element' && c.name === CHOICE);

describe('a new hotspot', () => {
  it('has the picture and one area that is not drawn yet', () => {
    const m = fresh();
    expect(m.image).toMatchObject({ ...picture, form: 'img', sizeKnown: true });
    expect(m.rows).toHaveLength(1);
    expect(m.rows[0]).toMatchObject({ id: 'A1', placed: false, name: '' });
    const el = xmlOfRows(m.xml)[0];
    expect(el?.attributes['data-qte-not-drawn']).toBe('true');
    expect(el?.attributes['shape']).toBe('rect');
  });
});

describe('drawing goes where grafisch.md 2.5 says', () => {
  it('into the chosen row, else the first not drawn, else a new row before the whole picture', () => {
    let m = fresh();
    const first = placeDrawing(m, rectArea({ x: 10, y: 10 }, { x: 50, y: 40 }), null);
    expect(first.how).toBe('first');
    m = first.model;
    expect(m.rows[0]).toMatchObject({ placed: true });
    expect(xmlOfRows(m.xml)[0]?.attributes['coords']).toBe('10,10,50,40');
    expect(xmlOfRows(m.xml)[0]?.attributes['data-qte-not-drawn']).toBeUndefined();
    // Whole picture, then another drawing: the new row goes before it.
    m = setShape(addRow(m).model, 'A2', 'default').model;
    expect(m.rows.at(-1)?.area.shape).toBe('default');
    const more = placeDrawing(m, circleArea({ x: 100, y: 100 }), null);
    expect(more.how).toBe('new');
    expect(more.model.rows.map((r) => r.area.shape)).toEqual(['rect', 'circle', 'default']);
    // The numbers of existing rows do not change.
    expect(more.model.rows.map((r) => r.id)).toEqual(['A1', 'A3', 'A2']);
  });
});

describe('rows', () => {
  it('names are hotspot-label; empty means no attribute', () => {
    let m = fresh();
    m = setName(m, 'A1', 'Roots');
    expect(xmlOfRows(m.xml)[0]?.attributes['hotspot-label']).toBe('Roots');
    m = setName(m, 'A1', '');
    expect(xmlOfRows(m.xml)[0]?.attributes['hotspot-label']).toBeUndefined();
  });

  it('the last area cannot be removed', () => {
    const m = fresh();
    expect(removeRow(m, 'A1')).toBeNull();
    const two = addRow(m).model;
    expect(removeRow(two, 'A1')?.model.rows.map((r) => r.id)).toEqual(['A2']);
  });

  it('whole picture is always last and cannot move up; only one', () => {
    let m = addRow(addRow(fresh()).model).model;
    m = setShape(m, 'A2', 'default').model;
    expect(m.rows.map((r) => r.id)).toEqual(['A1', 'A3', 'A2']);
    expect(moveRow(m, 'A2', -1).moved).toBe(false);
    expect(moveRow(m, 'A3', 1).moved).toBe(false);
    expect(setShape(m, 'A3', 'default').reasonKey).toBe('editor.graphic.row.oneWhole');
    const xml = xmlOfRows(writeModel(m, 'listed'));
    expect(xml.at(-1)?.attributes['coords']).toBe('0,0,100%,100%');
  });

  it('moves and duplicates, keeping other attributes', () => {
    let m = addRow(fresh()).model;
    const withAttr: XmlElement = {
      ...only(xmlOfRows(m.xml)[0]),
      attributes: {
        ...only(xmlOfRows(m.xml)[0]).attributes,
        'template-identifier': 'X',
        'show-hide': 'show',
      },
    };
    m = readModel(
      { ...m.xml, children: m.xml.children.map((c) => (c === xmlOfRows(m.xml)[0] ? withAttr : c)) },
      CHOICE,
    );
    const copy = duplicateRow(m, 'A1');
    expect(copy?.model.rows.map((r) => r.id)).toEqual(['A1', 'A3', 'A2']);
    expect(xmlOfRows(only(copy ?? undefined).model.xml)[1]?.attributes['template-identifier']).toBe(
      'X',
    );
    const moved = moveRow(m, 'A1', 1);
    expect(moved.model.rows.map((r) => r.id)).toEqual(['A2', 'A1']);
  });
});

describe('coordinates', () => {
  it('rect, circle, poly and percent are written per shape and unit', () => {
    let m = fresh();
    m = setArea(m, 'A1', rectArea({ x: 190, y: 140 }, { x: 412, y: 216 }));
    expect(xmlOfRows(m.xml)[0]?.attributes['coords']).toBe('190,140,412,216');
    m = setShape(m, 'A1', 'circle').model;
    expect(xmlOfRows(m.xml)[0]?.attributes['shape']).toBe('circle');
    m = setUnit(setArea(m, 'A1', circleArea({ x: 300, y: 190 }, 38)), 'A1', 'pct');
    expect(xmlOfRows(m.xml)[0]?.attributes['coords']).toBe('50%,50%,10%');
    // Read back: percent stays percent.
    expect(readModel(m.xml, CHOICE).rows[0]?.area.unit).toBe('pct');
  });

  it('coordinates that do not fit their shape are kept until the area is drawn again', () => {
    const base = fresh().xml;
    const bad = {
      ...base,
      children: base.children.map((c) =>
        c.kind === 'element' && c.name === CHOICE
          ? { ...c, attributes: { ...c.attributes, shape: 'circle', coords: '1,2' } }
          : c,
      ),
    } as XmlElement;
    const m = readModel(bad, CHOICE);
    expect(m.rows[0]?.raw).toEqual({ shape: 'circle', coords: '1,2' });
    const same = xmlOfRows(writeModel(m))[0];
    expect(same?.attributes['coords']).toBe('1,2');
  });
});

describe('scaling the picture (2.8)', () => {
  it('areas scale with the picture; without, they are counted when outside', () => {
    let m = setArea(fresh(), 'A1', rectArea({ x: 100, y: 100 }, { x: 300, y: 200 }));
    const big = resizePicture(m, 1200, 760, true);
    expect(xmlOfRows(big.model.xml)[0]?.attributes['coords']).toBe('200,200,600,400');
    expect(big.model.image).toMatchObject({ width: 1200, height: 760 });
    m = setArea(m, 'A1', rectArea({ x: 500, y: 100 }, { x: 590, y: 200 }));
    const small = resizePicture(m, 300, 190, false);
    expect(small.outside).toBe(1);
    expect(xmlOfRows(small.model.xml)[0]?.attributes['coords']).toBe('500,100,590,200');
  });

  it('free proportions turn a circle into a free shape and say how many', () => {
    const m = setArea(fresh(), 'A1', circleArea({ x: 100, y: 100 }, 30));
    const out = resizePicture(m, 1200, 380, true);
    expect(out.circlesToPoly).toBe(1);
    expect(xmlOfRows(out.model.xml)[0]?.attributes['shape']).toBe('poly');
  });
});
