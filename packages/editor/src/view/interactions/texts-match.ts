/** English source texts of Match and Associate (i18n keys `editor.interaction.match.*` and `.associate.*`). */
export const MATCH_TEXTS = {
  'editor.interaction.match.pairSummary_one':
    '{{count}} correct pair · pairs per student: up to {{max}} (one per row)',
  'editor.interaction.match.pairSummary':
    '{{count}} correct pairs · pairs per student: up to {{max}} (one per row)',

  'editor.interaction.match.pairSummaryFree_one':
    '{{count}} correct pair · pairs per student: no limit',
  'editor.interaction.match.pairSummaryFree':
    '{{count}} correct pairs · pairs per student: no limit',

  'editor.interaction.match.leftHeading': 'Left options (students start here)',
  'editor.interaction.match.rightHeading': 'Right options',
  'editor.interaction.match.leftName': 'left option {{n}}',
  'editor.interaction.match.rightName': 'right option {{letter}}',
  'editor.interaction.match.leftLabel': 'Left option {{n}}',
  'editor.interaction.match.rightLabel': 'Right option {{letter}}',
  'editor.interaction.match.addLeft': 'Add left option',
  'editor.interaction.match.addRight': 'Add right option',
  'editor.interaction.match.pairsCaption': 'Correct pairs',
  'editor.interaction.match.cornerHeader': 'Left option',
  'editor.interaction.match.cellName': '{{row}} matches {{col}}',
  'editor.interaction.match.pairAdded_one': 'Pair added: {{row}} matches {{col}}. {{count}} pair.',
  'editor.interaction.match.pairAdded': 'Pair added: {{row}} matches {{col}}. {{count}} pairs.',
  'editor.interaction.match.pairRemoved_one':
    'Pair deleted: {{row}} matches {{col}}. {{count}} pair.',
  'editor.interaction.match.pairRemoved': 'Pair deleted: {{row}} matches {{col}}. {{count}} pairs.',
  'editor.interaction.match.newLeftLimit': 'New left option {{n}}. Pairs allowed: {{max}}.',
  'editor.interaction.match.newLeftFree': 'New left option {{n}}. Pairs allowed: no limit.',

  'editor.interaction.match.newRight': 'New right option {{letter}}.',
  'editor.interaction.associate.pairSummary_one':
    '{{count}} correct pair · pairs per student: up to {{max}}',
  'editor.interaction.associate.pairSummary':
    '{{count}} correct pairs · pairs per student: up to {{max}}',
  'editor.interaction.associate.pairSummaryFree_one':
    '{{count}} correct pair · pairs per student: no limit',
  'editor.interaction.associate.pairSummaryFree':
    '{{count}} correct pairs · pairs per student: no limit',

  'editor.interaction.associate.heading': 'Options',
  'editor.interaction.associate.itemName': 'option {{n}}',
  'editor.interaction.associate.itemLabel': 'Option {{n}}',
  'editor.interaction.associate.add': 'Add option',
  'editor.interaction.associate.pairsCaption': 'Correct pairs',
  'editor.interaction.associate.cellName': '{{row}} and {{col}} are a pair',
  'editor.interaction.associate.pairAdded_one':
    'Pair added: {{row}} and {{col}} are a pair. {{count}} pair.',
  'editor.interaction.associate.pairAdded':
    'Pair added: {{row}} and {{col}} are a pair. {{count}} pairs.',
  'editor.interaction.associate.pairRemoved_one':
    'Pair deleted: {{row}} and {{col}} are a pair. {{count}} pair.',
  'editor.interaction.associate.pairRemoved':
    'Pair deleted: {{row}} and {{col}} are a pair. {{count}} pairs.',
  'editor.interaction.associate.newItem': 'New option {{n}}.',
  'editor.interaction.pair.matchMaxRaised_one': '{{name}} can now be used {{count}} time.',
  'editor.interaction.pair.matchMaxRaised': '{{name}} can now be used {{count}} times.',
  'editor.interaction.pair.overMax': 'More than students can make ({{max}}).',
  'editor.interaction.row.removed': 'Empty item deleted. {{count}} left.',
  'editor.interaction.row.moved': '{{name}} moved to position {{i}} of {{n}}.',
  'editor.interaction.grid.lastRow': 'Last row.',
  'editor.interaction.grid.firstRow': 'First row.',
  'editor.interaction.grid.lastColumn': 'Last column.',
  'editor.interaction.grid.firstColumn': 'First column.',

  'editor.interaction.itemPlaceholder': 'Item',
} as const;
