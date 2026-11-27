/** "Change question type" texts for the graphic kinds (grafisch.md 4.5). */
type Row = readonly [what: string, after: string, why: string];

const areasStay: Row = [
  'Picture and areas',
  'stay as they are',
  'Only the way students answer changes.',
];

export const GRAPHIC_CONVERT_ROWS: Record<string, readonly Row[]> = {
  'hotspot-graphic-order': [
    areasStay,
    [
      'Correct areas',
      'the current order of the areas becomes the correct order',
      'On the sheet, the order of the rows is the answer. Check it before you save.',
    ],
    [
      'How students answer',
      'they put all areas in order; the areas are written by position',
      'The reading order of the keyboard must not give the answer away.',
    ],
  ],
  'hotspot-graphic-associate': [
    areasStay,
    ['Correct areas', 'none yet: you connect the areas again', 'Pairs are another kind of answer.'],
    [
      'How students answer',
      'every area can be in one pair; students make up to half as many pairs as areas',
      'That is the default for connecting areas.',
    ],
  ],
  'hotspot-select-point': [
    [
      'Correct areas',
      'become scoring areas, with the middle of each area as the correct point',
      'Students now click a point; a point inside a correct area scores.',
    ],
    [
      'Other areas and their names',
      'are dropped',
      'A scoring area has no name, and an area that was not correct scores nothing.',
    ],
    [
      'How students answer',
      'they click a point; the number of points stays',
      'The limits are kept.',
    ],
  ],
  'graphic-order-hotspot': [
    areasStay,
    ['Correct order', 'is dropped', 'A hotspot question has correct areas, not an order.'],
    ['How students answer', 'they click one area', 'That is the default for hotspots.'],
  ],
  'graphic-order-graphic-associate': [
    areasStay,
    ['Correct order', 'is dropped', 'Pairs are another kind of answer.'],
    [
      'How students answer',
      'every area can be in one pair',
      'That is the default for connecting areas.',
    ],
  ],
  'graphic-associate-hotspot': [
    areasStay,
    ['Correct pairs and limits', 'are dropped', 'A hotspot question has correct areas, not pairs.'],
    ['How students answer', 'they click one area', 'That is the default for hotspots.'],
  ],
  'graphic-associate-graphic-order': [
    areasStay,
    [
      'Correct pairs',
      'are dropped; the current order of the areas becomes the correct order',
      'On the sheet, the order of the rows is the answer. Check it before you save.',
    ],
    ['How students answer', 'they put all areas in order', 'The areas are written by position.'],
  ],
};

export const GRAPHIC_CONVERT_TEXTS: Record<string, string> = {
  'editor.convert.keyNote.points':
    'The correct points are in the middle of the areas that were correct.',
  'editor.convert.no.graphic-other':
    'Questions on a picture cannot be changed into questions in a text, or the other way round.',
  'editor.convert.no.graphic-gap-match':
    'Dragging pictures onto a picture has its own pieces and drop areas. It cannot be turned into another kind.',
  'editor.convert.no.graphic-position':
    'Placing an object on a picture has no areas to choose from. It cannot be turned into another kind.',
  'editor.convert.no.graphic-select-point':
    'Its areas are scoring areas for a point, not areas to choose. It cannot be turned into another kind.',
  'editor.convert.kind.hotspot': 'Click areas on a picture',
  'editor.convert.kind.graphic-order': 'Put areas of a picture in order',
  'editor.convert.kind.graphic-associate': 'Connect areas of a picture',
  'editor.convert.kind.graphic-gap-match': 'Drag pictures onto a picture',
  'editor.convert.kind.select-point': 'Click a point on a picture',
  'editor.convert.kind.position-object': 'Place an object on a picture',
};
