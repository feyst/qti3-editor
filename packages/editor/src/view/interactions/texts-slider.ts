/** English source texts of the slider editor (`editor.ix.slider.*`, overige.md sections 1.2, 2.1). */
export const SLIDER_TEXTS: Record<string, string> = {
  'editor.ix.slider.sentence':
    'A slider from {{lowest}} to {{highest}} in steps of {{step}}. The correct value is {{correct}}, and {{counts}} counts.',
  'editor.ix.slider.sentence.range':
    'A slider from {{lowest}} to {{highest}} in steps of {{step}}. The correct value is {{correct}}, and {{counts}} counts: {{rangeFrom}} to {{rangeTo}}, the green band on the slider.',
  'editor.ix.slider.counts.exact': 'only that value',
  'editor.ix.slider.counts.range': 'a range',
  'editor.ix.slider.field.lowest': 'Lowest value',
  'editor.ix.slider.field.highest': 'Highest value',
  'editor.ix.slider.field.step': 'Step',
  'editor.ix.slider.field.correct': 'Correct value',
  'editor.ix.slider.field.counts': 'What counts as correct',
  'editor.ix.slider.field.rangeFrom': 'Range from',
  'editor.ix.slider.field.rangeTo': 'Range up to',
  'editor.ix.slider.thumb.key': 'Correct value on the slider',
  'editor.ix.slider.thumb.from': 'Range from',
  'editor.ix.slider.thumb.to': 'Range up to',
  'editor.ix.slider.valuetext.none': 'no correct value yet',
  'editor.ix.slider.line': 'Slider line, click to set the correct value',
  'editor.ix.slider.placeholder': 'Question or instruction (optional prompt)',
  'editor.ix.slider.factList.exact':
    'From {{lowest}} to {{highest}}, step {{step}}, correct value {{correct}}. {{scoring}}',

  'editor.ix.slider.factList.range':
    'From {{lowest}} to {{highest}}, step {{step}}, correct from {{from}} to {{to}}. {{scoring}}',

  'editor.ix.slider.factList.none':
    'From {{lowest}} to {{highest}}, step {{step}}, no correct value yet. {{scoring}}',

  'editor.ix.slider.notice.boundInvalid': 'Use a number of 0 or more.',
  'editor.ix.slider.notice.stepInvalid': 'The step must be more than 0.',
  'editor.ix.slider.notice.valueInvalid': 'Use a number.',
  'editor.ix.slider.notice.movedUpper':
    'The highest value moved up to {{value}}, so it is not below the lowest.',
  'editor.ix.slider.notice.movedLower':
    'The lowest value moved down to {{value}}, so it is not above the highest.',
  'editor.ix.slider.notice.keyMoved': 'The correct value moved to {{value}}, inside the slider.',
  'editor.ix.slider.notice.rangeMoved':
    'The range was moved inside the slider: {{from}} to {{to}}.',
  'editor.ix.slider.notice.nowFloat':
    'The answer is now a decimal number (float), because the step or a limit has decimals.',
  'editor.ix.slider.notice.keySet': 'Correct value {{value}}.',
  'editor.ix.slider.notice.keyCleared': 'No correct value.',
  'editor.ix.slider.notice.rangeOn': 'A range counts as correct: {{from}} to {{to}}.',
  'editor.ix.slider.notice.rangeOff': 'Only the correct value counts.',
  'editor.ix.slider.notice.rangeGrew':
    'The range grew to include the correct value: {{from}} to {{to}}.',
  'editor.ix.slider.notice.keyOutside':
    'The correct value {{key}} lies outside the range {{from}} to {{to}}. The range stays; the solution shown for this question is the middle, {{mid}}.',
  'editor.interaction.problem.sliderKey':
    'The correct value of the slider lies outside the range that counts as correct. The range stays as it is; the solution shown uses the middle of the range.',
  'editor.ix.slider.try.label': 'Slider as the student sees it',
  'editor.ix.slider.try.value': 'Value: {{value}}',
  'editor.ix.slider.try.none': 'No value chosen yet',
};
