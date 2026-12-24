/** English source texts of the drawing component and the shape descriptions (i18n keys `editor.graphic.*`). */
export const GRAPHIC_CANVAS_TEXTS = {
  'editor.graphic.shape.default': 'Whole picture',
  'editor.graphic.shape.rect': 'Rectangle from {{left}}, {{top}} to {{right}}, {{bottom}}',
  'editor.graphic.shape.circle': 'Circle around {{x}}, {{y}} · radius {{r}}',
  'editor.graphic.shape.ellipse':
    'Oval around {{x}}, {{y}} · half width {{rx}}, half height {{ry}}',
  'editor.graphic.shape.poly_one': 'Free shape with {{count}} point',
  'editor.graphic.shape.poly': 'Free shape with {{count}} points',
  'editor.graphic.canvas.roledescription': 'picture with a pen',
  'editor.graphic.canvas.label': 'Picture: {{alt}}. Pen.',
  'editor.graphic.canvas.pen': 'Pen at {{x}}, {{y}}',
  'editor.graphic.canvas.penLine': 'Pen controls',
  'editor.graphic.canvas.step': 'Step',
  'editor.graphic.canvas.snap': 'Snap to step',
  'editor.graphic.canvas.grid': 'Grid',
  'editor.graphic.canvas.zoom': 'Zoom',
  'editor.graphic.canvas.notDrawn': 'not drawn yet: draw it anywhere',
  'editor.graphic.canvas.hint.free':
    'Arrow keys move the pen {{step}} px. Space sets a point: two points make a rectangle, three or more a free shape. Enter finishes. Keys 1 to 9 choose an area.',
  'editor.graphic.canvas.hint.draw_one':
    '{{count}} point set. Space sets another. Enter finishes the shape, Backspace takes the last point back, Esc cancels.',
  'editor.graphic.canvas.hint.draw':
    '{{count}} points set. Space sets another. Enter finishes the shape, Backspace takes the last point back, Esc cancels.',
  'editor.graphic.canvas.hint.area':
    'Area {{n}} selected. Arrows move it, Shift and arrows resize it, Page Down goes to its points, Delete removes it, Esc goes back to its row.',
  'editor.graphic.canvas.hint.free.object':
    'Arrow keys move the pen {{step}} px. T puts the correct place of the chosen object at the pen. Keys 1 to 9 choose an object.',
  'editor.graphic.canvas.hint.area.object':
    'Object {{n}}: its correct place is chosen. Arrows move it, Shift and arrows change how close is close enough, Esc goes back to its row.',
  'editor.graphic.canvas.hint.objectNotPlaced':
    'Object {{n}} is not placed yet. Move the pen with the arrow keys and press T, or click where it goes.',
  'editor.graphic.canvas.hint.point':
    'Point {{i}} of {{n}} of area {{area}}. Arrows move it, Page Down and Page Up go to the next and previous point, Home goes back to the area.',
  'editor.graphic.canvas.said.pointSet': 'Point {{n}} set at {{x}}, {{y}}.',
  'editor.graphic.canvas.said.cancelled': 'Drawing cancelled.',
  'editor.graphic.canvas.said.needPoint': 'Set a point first with Space.',
  'editor.graphic.canvas.said.drawing': 'Drawing area {{n}}. Use the arrow keys and Space.',
  'editor.graphic.canvas.said.areaSelected': 'Area {{n}} selected.',
  'editor.graphic.canvas.said.areaSelected.object': 'Object {{n}} chosen.',
  'editor.graphic.canvas.said.drawing.object':
    'Object {{n}} is not placed yet: press T where it goes.',
  'editor.graphic.canvas.said.pointSelected': 'Point {{i}} of {{n}} selected.',
  'editor.graphic.canvas.said.resizedPointByPoint':
    'This free shape is resized point by point: use Page Down to go to a point.',
  'editor.graphic.canvas.said.pointRemoved': 'Point deleted. Ctrl+Z restores it. {{count}} left.',
  'editor.graphic.canvas.said.pointInserted_one': 'Point added halfway. {{count}} point.',
  'editor.graphic.canvas.said.pointInserted': 'Point added halfway. {{count}} points.',
  'editor.graphic.canvas.said.minPoints': 'A free shape needs at least three points.',
  'editor.graphic.canvas.said.noArea': 'There is no area {{n}}.',
  'editor.graphic.canvas.said.edge': 'The picture ends here.',
} as const;
