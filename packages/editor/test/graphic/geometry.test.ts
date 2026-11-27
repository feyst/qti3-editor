import { describe, expect, it } from 'vitest';
import {
  areaFromPoints,
  bounds,
  circleArea,
  convertShape,
  defaultPlaceholder,
  describeShape,
  ellipseArea,
  first,
  firstIndex,
  hit,
  interior,
  movePoint,
  parseCoords,
  pointsOf,
  polyArea,
  rectArea,
  scaleAll,
  serializeCoords,
  snapToPercent,
  sortByPosition,
  translate,
} from '../../src/view/interactions/graphic/geometry';

const W = 600;
const H = 380;

describe('hit', () => {
  it('rect: edges count', () => {
    const a = rectArea({ x: 10, y: 20 }, { x: 110, y: 70 });
    expect(hit(a, 10, 20)).toBe(true);
    expect(hit(a, 110, 70)).toBe(true);
    expect(hit(a, 9, 20)).toBe(false);
    expect(hit(a, 60, 71)).toBe(false);
  });
  it('circle and ellipse', () => {
    const c = circleArea({ x: 100, y: 100 }, 30);
    expect(hit(c, 130, 100)).toBe(true);
    expect(hit(c, 131, 100)).toBe(false);
    expect(hit(c, 121, 121)).toBe(true);
    expect(hit(c, 122, 122)).toBe(false);
    const e = ellipseArea({ x: 100, y: 100 }, 40, 20);
    expect(hit(e, 140, 100)).toBe(true);
    expect(hit(e, 100, 121)).toBe(false);
    expect(hit(e, 128, 114)).toBe(true);
  });
  it('poly by the even-odd rule, concave included', () => {
    // a "U" shape: the notch is outside
    const u = polyArea([
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 60 },
      { x: 60, y: 60 },
      { x: 60, y: 0 },
      { x: 90, y: 0 },
      { x: 90, y: 90 },
      { x: 0, y: 90 },
    ]);
    expect(hit(u, 15, 30)).toBe(true);
    expect(hit(u, 45, 30)).toBe(false);
    expect(hit(u, 45, 75)).toBe(true);
    expect(hit(u, 100, 30)).toBe(false);
  });
  it('default is always true; first wins on overlap', () => {
    const whole = { shape: 'default' as const, unit: 'pct' as const, points: [] };
    expect(hit(whole, 1, 1)).toBe(true);
    const a = rectArea({ x: 0, y: 0 }, { x: 100, y: 100 });
    const b = rectArea({ x: 50, y: 50 }, { x: 150, y: 150 });
    expect(firstIndex([a, b], 75, 75)).toBe(0);
    expect(first([a, b], 120, 120)).toBe(b);
    expect(first([a, b], 300, 300)).toBeUndefined();
  });
});

describe('interior', () => {
  it('is the middle when that lies inside', () => {
    expect(interior(rectArea({ x: 0, y: 0 }, { x: 100, y: 50 }))).toEqual({ x: 50, y: 25 });
  });
  it('finds a point inside a concave shape whose middle is outside', () => {
    const u = polyArea([
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 60 },
      { x: 60, y: 60 },
      { x: 60, y: 0 },
      { x: 90, y: 0 },
      { x: 90, y: 90 },
      { x: 0, y: 90 },
    ]);
    // the middle (45, 45) lies in the notch
    expect(hit(u, 45, 45)).toBe(false);
    const p = interior(u);
    expect(hit(u, p.x, p.y)).toBe(true);
  });
});

describe('coords', () => {
  it('parses and serialises every shape in pixels', () => {
    for (const [shape, coords] of [
      ['rect', '190,140,412,216'],
      ['circle', '300,104,34'],
      ['ellipse', '300,104,40,20'],
      ['poly', '530,260,600,260,600,320,530,260'],
    ] as const) {
      const a = parseCoords(shape, coords, W, H);
      expect(a, shape).not.toBeNull();
      expect(serializeCoords(a as NonNullable<typeof a>, W, H)).toBe(coords);
    }
  });
  it('a closed polygon is opened and closed again', () => {
    const a = parseCoords('poly', '10,10,50,10,50,40,10,10', W, H);
    expect(a?.points).toHaveLength(3);
    expect(serializeCoords(a as NonNullable<typeof a>, W, H)).toBe('10,10,50,10,50,40,10,10');
    // an open polygon (not closed by the item) gets closed on writing
    const open = parseCoords('poly', '10,10,50,10,50,40', W, H);
    expect(serializeCoords(open as NonNullable<typeof open>, W, H)).toBe('10,10,50,10,50,40,10,10');
  });
  it('percent: x and width against the width, y against the height, the radius against the short side', () => {
    const rect = parseCoords('rect', '32%,37%,69%,57%', W, H);
    expect(rect?.unit).toBe('pct');
    expect(rect?.points[0]).toEqual({ x: 192, y: 140.6 });
    expect(serializeCoords(rect as NonNullable<typeof rect>, W, H)).toBe('32%,37%,69%,57%');
    const circle = parseCoords('circle', '51%,47%,10%', W, H);
    expect(circle?.r).toBeCloseTo(38);
    expect(serializeCoords(circle as NonNullable<typeof circle>, W, H)).toBe('51%,47%,10%');
  });
  it('rounds to whole pixels and whole percent', () => {
    expect(serializeCoords(rectArea({ x: 10.4, y: 20.6 }, { x: 99.5, y: 70 }), W, H)).toBe(
      '10,21,100,70',
    );
    const a = rectArea({ x: 100, y: 100 }, { x: 250, y: 200 }, 'pct');
    expect(serializeCoords(a, W, H)).toBe('17%,26%,42%,53%');
    const snapped = snapToPercent(rectArea({ x: 100, y: 100 }, { x: 250, y: 200 }), W, H);
    expect(snapped.unit).toBe('pct');
    expect(serializeCoords(snapped, W, H)).toBe('17%,26%,42%,53%');
  });
  it('default is always 0,0,100%,100%', () => {
    expect(serializeCoords({ shape: 'default', unit: 'px', points: [] }, W, H)).toBe(
      '0,0,100%,100%',
    );
    expect(parseCoords('default', '0,0,100%,100%', W, H)?.shape).toBe('default');
  });
  it('refuses coords that do not fit the shape (COORDS-01)', () => {
    expect(parseCoords('rect', '1,2,3', W, H)).toBeNull();
    expect(parseCoords('circle', '1,2', W, H)).toBeNull();
    expect(parseCoords('poly', '1,2,3,4', W, H)).toBeNull();
    expect(parseCoords('rect', '1,2,a,4', W, H)).toBeNull();
    expect(parseCoords('triangle', '1,2,3', W, H)).toBeNull();
  });
});

describe('shapes from points, points of a shape', () => {
  it('the number of points decides the shape', () => {
    expect(areaFromPoints([])).toBeNull();
    expect(areaFromPoints([{ x: 5, y: 6 }])).toMatchObject({ shape: 'circle', r: 30 });
    expect(
      areaFromPoints([
        { x: 50, y: 6 },
        { x: 5, y: 60 },
      ]),
    ).toMatchObject({ shape: 'rect' });
    expect(
      areaFromPoints([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ]),
    ).toMatchObject({ shape: 'poly' });
  });
  it('pointsOf: rect 2, circle 2, ellipse 3, poly n', () => {
    expect(pointsOf(rectArea({ x: 0, y: 0 }, { x: 5, y: 5 }))).toHaveLength(2);
    expect(pointsOf(circleArea({ x: 10, y: 10 }, 4))).toEqual([
      { x: 10, y: 10 },
      { x: 14, y: 10 },
    ]);
    expect(pointsOf(ellipseArea({ x: 10, y: 10 }, 4, 3))).toEqual([
      { x: 10, y: 10 },
      { x: 14, y: 10 },
      { x: 10, y: 13 },
    ]);
    expect(
      pointsOf(
        polyArea([
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 1, y: 1 },
          { x: 0, y: 1 },
        ]),
      ),
    ).toHaveLength(4);
  });
  it('movePoint moves a corner, the radius, an axis', () => {
    const r = movePoint(rectArea({ x: 0, y: 0 }, { x: 10, y: 10 }), 1, { x: 20, y: 30 });
    expect(bounds(r)).toMatchObject({ right: 20, bottom: 30 });
    expect(movePoint(circleArea({ x: 0, y: 0 }, 5), 1, { x: 0, y: 12 }).r).toBe(12);
    expect(movePoint(ellipseArea({ x: 0, y: 0 }, 5, 6), 2, { x: 0, y: 9 }).ry).toBe(9);
  });
  it('translate stays inside the picture', () => {
    const a = rectArea({ x: 10, y: 10 }, { x: 50, y: 50 });
    const moved = translate(a, 1000, -1000, { width: W, height: H });
    expect(bounds(moved)).toEqual({ left: 560, top: 0, right: 600, bottom: 40 });
  });
  it('the placeholder is a rectangle around the middle', () => {
    const p = defaultPlaceholder(600, 380);
    const b = bounds(p);
    expect((b.left + b.right) / 2).toBe(300);
    expect((b.top + b.bottom) / 2).toBe(190);
  });
});

describe('convertShape', () => {
  const rect = rectArea({ x: 100, y: 100 }, { x: 200, y: 160 });
  it('rect to poly: four corners', () => {
    const p = convertShape(rect, 'poly');
    expect(p.points).toHaveLength(4);
    expect(bounds(p)).toEqual(bounds(rect));
  });
  it('rect to circle: the middle with half the short side', () => {
    const c = convertShape(rect, 'circle');
    expect(c).toMatchObject({ shape: 'circle', r: 30 });
    expect(c.points[0]).toEqual({ x: 150, y: 130 });
  });
  it('circle and oval to poly: eight points', () => {
    expect(convertShape(circleArea({ x: 50, y: 50 }, 20), 'poly').points).toHaveLength(8);
    expect(convertShape(ellipseArea({ x: 50, y: 50 }, 20, 10), 'poly').points).toHaveLength(8);
  });
  it('to rect: the bounding rectangle; to default: the whole picture', () => {
    const r = convertShape(circleArea({ x: 50, y: 50 }, 20), 'rect');
    expect(bounds(r)).toEqual({ left: 30, top: 30, right: 70, bottom: 70 });
    expect(convertShape(rect, 'default').shape).toBe('default');
  });
  it('keeps the unit', () => {
    expect(convertShape(rectArea({ x: 1, y: 1 }, { x: 9, y: 9 }, 'pct'), 'circle').unit).toBe(
      'pct',
    );
  });
});

describe('scaleAll', () => {
  it('scales points to whole pixels and the radius with the smaller factor', () => {
    const { areas, points, circlesToPoly } = scaleAll(
      [rectArea({ x: 10, y: 10 }, { x: 55, y: 25 }), circleArea({ x: 100, y: 100 }, 30)],
      2,
      2,
      [{ x: 101, y: 51 }],
    );
    expect(areas[0]?.points).toEqual([
      { x: 20, y: 20 },
      { x: 110, y: 50 },
    ]);
    expect(areas[1]).toMatchObject({ shape: 'circle', r: 60 });
    expect(points).toEqual([{ x: 202, y: 102 }]);
    expect(circlesToPoly).toBe(0);
  });
  it('with kx ≠ ky a circle first becomes a polygon of eight points, never an oval', () => {
    const { areas, circlesToPoly } = scaleAll(
      [circleArea({ x: 100, y: 100 }, 30), ellipseArea({ x: 10, y: 10 }, 4, 2)],
      2,
      1,
    );
    expect(areas[0]?.shape).toBe('poly');
    expect(areas[0]?.points).toHaveLength(8);
    expect(circlesToPoly).toBe(1);
    expect(areas[1]).toMatchObject({ shape: 'ellipse', rx: 8, ry: 2 });
  });
  it('the whole picture stays', () => {
    const whole = { shape: 'default' as const, unit: 'pct' as const, points: [] };
    expect(scaleAll([whole], 2, 3).areas[0]).toBe(whole);
  });
  it('percent areas go with the picture, so the written percent stays the same', () => {
    const a = parseCoords('rect', '32%,37%,69%,57%', 600, 380) as NonNullable<
      ReturnType<typeof parseCoords>
    >;
    const { areas } = scaleAll([a], 2, 2);
    expect(serializeCoords(areas[0] as typeof a, 1200, 760)).toBe('32%,37%,69%,57%');
  });
});

describe('sortByPosition', () => {
  const box = (x: number, y: number, w = 40, h = 40) => rectArea({ x, y }, { x: x + w, y: y + h });
  it('sorts rows of the picture top to bottom, each row left to right', () => {
    const items = [
      { id: 'D', area: box(300, 210) }, // lower row, right
      { id: 'B', area: box(200, 14) }, // upper row, slightly higher
      { id: 'A', area: box(20, 20) }, // upper row, left
      { id: 'C', area: box(40, 200) }, // lower row, left
    ];
    expect(sortByPosition(items).map((i) => i.id)).toEqual(['A', 'B', 'C', 'D']);
  });
  it('is stable: equal positions keep the row number', () => {
    const items = [
      { id: 'x', area: box(10, 10) },
      { id: 'y', area: box(10, 10) },
    ];
    expect(sortByPosition(items).map((i) => i.id)).toEqual(['x', 'y']);
    expect(sortByPosition([...items].reverse()).map((i) => i.id)).toEqual(['y', 'x']);
  });
  it('a free shape counts at the mean of its points; the whole picture goes last (HOT-01)', () => {
    const items = [
      { id: 'whole', area: { shape: 'default' as const, unit: 'pct' as const, points: [] } },
      {
        id: 'tri',
        area: polyArea([
          { x: 200, y: 10 },
          { x: 260, y: 10 },
          { x: 230, y: 50 },
        ]),
      },
      { id: 'sq', area: box(20, 10) },
    ];
    expect(sortByPosition(items).map((i) => i.id)).toEqual(['sq', 'tri', 'whole']);
  });
  it('the tolerance is half the mean height, at least 10 px', () => {
    // heights 100: tol 50; y centres 50 and 90 share a row, 140 starts the next
    const items = [
      { id: 'a', area: box(300, 0, 40, 100) },
      { id: 'b', area: box(100, 40, 40, 100) },
      { id: 'c', area: box(10, 90, 40, 100) },
    ];
    expect(sortByPosition(items).map((i) => i.id)).toEqual(['b', 'a', 'c']);
  });
});

describe('describeShape', () => {
  it('gives a key with parameters, never a sentence', () => {
    expect(describeShape(circleArea({ x: 520, y: 60 }, 30))).toEqual({
      key: 'editor.graphic.shape.circle',
      params: { x: 520, y: 60, r: 30 },
    });
    expect(
      describeShape(
        polyArea([
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 1, y: 1 },
        ]),
      ).params,
    ).toEqual({
      count: 3,
    });
  });
});
