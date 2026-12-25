/** English source texts of graphic order and graphic associate (keys `editor.graphic.order.*`, `editor.graphic.associate.*`). */
export const GRAPHIC_ORDER_TEXTS = {
  // ---- graphic order
  'editor.graphic.order.rows': 'Areas, in the correct order',
  'editor.graphic.order.summary':
    'Graphic order. {{picture}} Areas: {{areas}}, in the correct answer: {{correct}} ({{which}})',
  'editor.graphic.order.all': 'all areas',
  'editor.graphic.order.onlySome': 'only the first {{count}}',
  'editor.graphic.order.moved':
    '{{name}} moved to position {{i}} of {{n}}. This is also its place in the correct order.',
  'editor.graphic.order.auth10Live':
    'Warning: students who use the keyboard or a screen reader now meet the areas in the correct order. Open Accessibility and choose Mix the order.',
  'editor.graphic.order.giveaway': 'the keyboard order gives the answer away',
  'editor.graphic.order.mixed': 'The reading order is now mixed. The correct order did not change.',
  'editor.graphic.order.kept':
    'Kept: the reading order stays as it is and the warning is off for this item.',
  'editor.graphic.order.warnAgain': 'The warning is on again for this item.',
  'editor.graphic.try.orderLabel':
    'Click the areas in the correct order. Click again to take one out.',
  // ---- Properties of graphic order
  'editor.graphic.order.props.howOrder': 'How students order',
  'editor.graphic.order.props.students': 'Students order',
  'editor.graphic.order.props.all': 'All areas',
  'editor.graphic.order.props.some': 'Only some…',
  'editor.graphic.order.props.from': 'From',
  'editor.graphic.order.props.to': 'To',
  'editor.graphic.order.props.help_one':
    'The first {{count}} row of the list is the correct order.',
  'editor.graphic.order.props.help': 'The first {{count}} rows of the list are the correct order.',
  'editor.graphic.order.props.mix': 'Mix the order',
  'editor.graphic.order.props.keep': 'Keep this order, stop the warning',
  'editor.graphic.order.props.warnAgain': 'Warn me again',
  'editor.graphic.order.props.giveawayHelp':
    'Students who use the keyboard or a screen reader meet the areas in the correct order.',
  'editor.graphic.order.props.keptHelp': 'You chose to keep this order; the warning is off.',
  // ---- graphic associate
  'editor.graphic.associate.rows': 'Areas',
  'editor.graphic.associate.pictureSummary':
    'Graphic associate. {{picture}} Areas: {{areas}}, correct pairs: {{pairs}} · per student: {{max}}{{follow}}',

  'editor.graphic.associate.noLimit': 'any number of pairs',
  'editor.graphic.associate.upTo_one': 'up to {{count}} pair',
  'editor.graphic.associate.upTo': 'up to {{count}} pairs',
  'editor.graphic.associate.set': '(set by you)',
  'editor.graphic.associate.pairsCaption': 'Correct pairs',
  'editor.graphic.associate.cellName': '{{a}} connects with {{b}}',
  'editor.graphic.pair.added_one': '{{a}} and {{b}} are a pair. {{count}} pair.',
  'editor.graphic.pair.added': '{{a}} and {{b}} are a pair. {{count}} pairs.',
  'editor.graphic.pair.removed_one': 'Pair deleted: {{a}} and {{b}}. {{count}} pair.',
  'editor.graphic.pair.removed': 'Pair deleted: {{a}} and {{b}}. {{count}} pairs.',
  'editor.graphic.pair.matchMaxRaised_one': '{{name}} can now be used {{count}} time.',
  'editor.graphic.pair.matchMaxRaised': '{{name}} can now be used {{count}} times.',
  'editor.graphic.pair.overMax': 'More than students can make ({{max}}).',
  'editor.graphic.try.associateLabel':
    'Click two areas to connect them. Click a pair again to take it out.',
  'editor.graphic.try.pairs': 'Pairs made',
  'editor.graphic.try.orderNumber': 'number {{n}}',
  'editor.graphic.try.pair': '{{a}} and {{b}}',
  // ---- Properties of graphic associate
  'editor.graphic.associate.props.howPair': 'How students connect',
  'editor.graphic.associate.props.atMost': 'Pairs students may make: at most (0 = no limit)',
  'editor.graphic.associate.props.atLeast': 'Pairs students may make: at least',
  'editor.graphic.associate.props.followHelp_one':
    'Students make up to {{count}} pair. Follows the areas until you change it.',
  'editor.graphic.associate.props.followHelp':
    'Students make up to {{count}} pairs. Follows the areas until you change it.',
  'editor.graphic.associate.props.setHelp': 'You set this number; it no longer follows the areas.',
  'editor.graphic.associate.props.follow': 'Follow the areas again',
  'editor.graphic.associate.props.thisArea': 'This area in pairs',
  'editor.graphic.associate.props.useAtMost': 'Can be used: at most (0 = no limit)',
  'editor.graphic.associate.props.useAtLeast': 'Must be used: at least',
  'editor.graphic.associate.props.onlyWith': 'Only pairs with',
  'editor.graphic.associate.props.onlyWithHelp': 'Nothing ticked: every pair is allowed.',
  'editor.graphic.associate.props.chooseArea': 'Choose an area on the page to set how it is used.',
  'editor.graphic.associate.props.correct': 'Correct pairs',
  'editor.graphic.associate.props.correctHelp': 'Same as the grid on the page',
  'editor.graphic.associate.props.noPairs': 'No pairs yet.',
} as const;
