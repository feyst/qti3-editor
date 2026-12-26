// Try it by keyboard and screen reader, one question per interaction the player does not expose by
// itself: order, match, associate, gap match, graphic gap match, hotspot, graphic order, slider,
// select point, position object, graphic associate and media (info§2, §5; WCAG 2.2 SC 2.1.1,
// 4.1.2). The names and keys without a browser are in packages/preview-citolab/src/access.test.ts.
import { expect, test } from './fixtures';
import { axeOn, openApp, openItemXml, press } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const picture = `<img src="${PNG}" alt="A map" width="300" height="200"/>`;
const response = (id: string, cardinality: string, base: string) =>
  `<qti-response-declaration identifier="${id}" cardinality="${cardinality}" base-type="${base}"/>`;
const simple = (id: string, text: string, extra = '') =>
  `<qti-simple-associable-choice identifier="${id}" match-max="1"${extra}>${text}</qti-simple-associable-choice>`;

const TRYIT_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="tryit" title="Try it" adaptive="false" time-dependent="false" xml:lang="en">
  ${response('ORDER', 'ordered', 'identifier')}
  ${response('MATCH', 'multiple', 'directedPair')}
  ${response('ASSOC', 'multiple', 'pair')}
  ${response('GAP', 'multiple', 'directedPair')}
  ${response('GGAP', 'multiple', 'directedPair')}
  ${response('HOT', 'single', 'identifier')}
  ${response('GORDER', 'ordered', 'identifier')}
  ${response('SLIDER', 'single', 'integer')}
  ${response('POINT', 'multiple', 'point')}
  ${response('PLACE', 'multiple', 'point')}
  ${response('GASSOC', 'multiple', 'pair')}
  ${response('MEDIA', 'single', 'integer')}
  <qti-item-body>
    <qti-order-interaction response-identifier="ORDER"><qti-prompt>Order the sizes.</qti-prompt>
      <qti-simple-choice identifier="A">Small</qti-simple-choice><qti-simple-choice identifier="B">Large</qti-simple-choice>
    </qti-order-interaction>
    <qti-match-interaction response-identifier="MATCH" max-associations="2"><qti-prompt>Match the animals.</qti-prompt>
      <qti-simple-match-set>${simple('C', 'Cat')}${simple('D', 'Duck')}</qti-simple-match-set>
      <qti-simple-match-set>${simple('L', 'Land')}${simple('W', 'Water')}</qti-simple-match-set>
    </qti-match-interaction>
    <qti-associate-interaction response-identifier="ASSOC" max-associations="1"><qti-prompt>Pair the words.</qti-prompt>
      ${simple('E', 'Sun')}${simple('F', 'Day')}
    </qti-associate-interaction>
    <qti-gap-match-interaction response-identifier="GAP"><qti-prompt>Fill the gaps.</qti-prompt>
      <qti-gap-text identifier="G1" match-max="1">winter</qti-gap-text><qti-gap-text identifier="G2" match-max="1">summer</qti-gap-text>
      <p>Snow falls in <qti-gap identifier="X"/> and not in <qti-gap identifier="Y"/>.</p>
    </qti-gap-match-interaction>
    <qti-graphic-gap-match-interaction response-identifier="GGAP"><qti-prompt>Put the names on the map.</qti-prompt>
      ${picture}
      <qti-gap-img identifier="N" match-max="1"><img src="${PNG}" alt="North" width="40" height="20"/></qti-gap-img>
      <qti-gap-text identifier="S" match-max="1">South</qti-gap-text>
      <qti-associable-hotspot identifier="H1" shape="rect" coords="10,10,90,50" match-max="1"/>
      <qti-associable-hotspot identifier="H2" shape="rect" coords="10,100,90,140" match-max="1"/>
    </qti-graphic-gap-match-interaction>
    <qti-hotspot-interaction response-identifier="HOT" max-choices="1"><qti-prompt>Where is the city?</qti-prompt>
      ${picture}
      <qti-hotspot-choice identifier="P" shape="circle" coords="50,50,20"/><qti-hotspot-choice identifier="Q" shape="circle" coords="200,150,20" aria-label="Harbour"/>
    </qti-hotspot-interaction>
    <qti-graphic-order-interaction response-identifier="GORDER"><qti-prompt>Order the stops.</qti-prompt>
      ${picture}
      <qti-hotspot-choice identifier="R" shape="circle" coords="50,50,20"/><qti-hotspot-choice identifier="T" shape="circle" coords="200,150,20"/>
    </qti-graphic-order-interaction>
    <qti-slider-interaction response-identifier="SLIDER" lower-bound="0" upper-bound="100" step="5"><qti-prompt>How sure are you?</qti-prompt></qti-slider-interaction>
    <qti-select-point-interaction response-identifier="POINT" max-choices="2"><qti-prompt>Mark the spring.</qti-prompt>
      ${picture}
    </qti-select-point-interaction>
    <qti-position-object-stage>
      <img src="${PNG}" alt="A floor plan" width="300" height="200"/>
      <qti-position-object-interaction response-identifier="PLACE" max-choices="1"><img src="${PNG}" alt="A chair" width="20" height="20"/></qti-position-object-interaction>
    </qti-position-object-stage>
    <qti-graphic-associate-interaction response-identifier="GASSOC" max-associations="2"><qti-prompt>Join the towns.</qti-prompt>
      ${picture}
      <qti-associable-hotspot identifier="U" shape="circle" coords="50,50,20" match-max="1"/><qti-associable-hotspot identifier="V" shape="circle" coords="200,150,20" match-max="1"/>
    </qti-graphic-associate-interaction>
    <qti-media-interaction response-identifier="MEDIA" autostart="false" max-plays="2"><qti-prompt>Listen.</qti-prompt>
      <audio><source src="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=" type="audio/wav"/></audio>
    </qti-media-interaction>
  </qti-item-body>
</qti-assessment-item>
`;

test('[asi-3.0.1:qti-slider-interaction | asi-3.0.1:qti-gap-match-interaction] every interaction has a name and is answered by keyboard', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(page, TRYIT_ITEM);
  await press(page, 'Control+F2');
  const player = page.locator('[data-player-state="ready"]');
  await player.waitFor();
  const status = player.locator('.qe-player-status');

  await test.step('order, match and gap match: named choices and places, dragged by keyboard', async () => {
    for (const [choice, name, place, held] of [
      ['qti-order-interaction [identifier="A"]', 'Small', 'Position 1', 'Position 1: Small'],
      ['qti-match-interaction [identifier="C"]', 'Cat', 'Land', 'Land: Cat'],
      [
        'qti-associate-interaction [identifier="E"]',
        'Sun',
        'Pair 1, place 1',
        'Pair 1, place 1: Sun',
      ],
      ['qti-gap-match-interaction [identifier="G1"]', 'winter', 'Gap 1', 'Gap 1: winter'],
      ['qti-graphic-gap-match-interaction [identifier="N"]', 'North', 'Area 1', 'Area 1: North'],
    ] as const) {
      const chip = player.getByRole('button', { name, exact: true }).first();
      await expect(chip).toBeAttached();
      await player.locator(choice).first().focus();
      await press(page, 'Space');
      await expect(status).toHaveText(`Picked up ${name}.`);
      await page.keyboard.press('Space');
      await expect(status).toHaveText(`${name} put in ${place}.`);
      await expect(player.getByRole('group', { name: held, exact: true })).toBeAttached();
    }
  });

  await test.step('hotspot and graphic order: every area has a name', async () => {
    // Their roles are in ElementInternals, which getByRole does not see: the name is checked.
    const areas = player.locator('qti-hotspot-interaction qti-hotspot-choice');
    await expect(areas.first()).toHaveAttribute('aria-label', 'Area 1');
    await expect(areas.last()).toHaveAttribute('aria-label', 'Harbour');
    const first = player.locator('qti-graphic-order-interaction [identifier="R"]');
    await first.focus();
    await press(page, 'Space');
    await expect(first).toHaveAccessibleName('Area 1, number 1 in your order');
  });

  await test.step('slider: the keys of the slider pattern', async () => {
    const slider = player.locator('qti-slider-interaction');
    await slider.focus();
    await press(page, 'ArrowRight', 'ArrowRight', 'PageUp');
    await expect(slider).toHaveAttribute('aria-valuenow', '20');
    await press(page, 'End');
    await expect(slider).toHaveAttribute('aria-valuenow', '100');
    await press(page, 'Home');
    await expect(slider).toHaveAttribute('aria-valuenow', '0');
  });

  await test.step('select point: arrows move the point, Enter places it, Delete removes it', async () => {
    const point = player.getByRole('application', { name: /^Point on the picture/ });
    await point.focus();
    await press(page, 'ArrowRight', 'ArrowDown', 'Shift+ArrowDown', 'Enter');
    await expect(status).toHaveText('Point placed at 160 across, 111 down.');
    await expect(player.getByRole('button', { name: /^Remove the point at 160/ })).toBeAttached();
    await press(page, 'Delete');
    await expect(status).toHaveText('Point removed.');
  });

  await test.step('position object and graphic associate', async () => {
    // The player's own keys: Enter places a copy on the picture, the arrows move it, Delete takes it.
    await player.getByRole('button', { name: 'Place A chair' }).focus();
    await press(page, 'Enter');
    const placed = player.getByRole('button', { name: /^A chair at / });
    await expect(placed).toBeFocused();
    const before = await placed.getAttribute('alt');
    await press(page, 'Shift+ArrowRight');
    await expect(placed).not.toHaveAttribute('alt', before ?? '');
    await press(page, 'Delete');
    await expect(placed).toHaveCount(0);
    const u = player.locator('qti-associable-hotspot[identifier="U"]');
    await u.focus();
    await press(page, 'Enter');
    await expect(u).toHaveAttribute('aria-pressed', 'true');
    await player.locator('qti-associable-hotspot[identifier="V"]').focus();
    await press(page, 'Enter');
    await expect(u).toHaveAccessibleName('Area 1, joined to Area 2');
    await press(page, 'Delete');
    await expect(u).toHaveAccessibleName('Area 1');
  });

  await test.step('media can be played; every control is named', async () => {
    await expect(player.locator('audio')).toHaveAttribute('controls', '');
    const results = await axeOn(page).analyze();
    expect(
      results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`),
    ).toEqual([]);
  });
});

const MATRIX_ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="grid" title="Grid" adaptive="false" time-dependent="false" xml:lang="en">
  ${response('MATRIX', 'multiple', 'directedPair')}
  ${response('TEXT', 'single', 'string')}
  <qti-item-body>
    <qti-match-interaction response-identifier="MATRIX" max-associations="0" class="qti-match-tabular"><qti-prompt>Tick the matrix.</qti-prompt>
      <qti-simple-match-set>${simple('C', 'Cat')}${simple('D', 'Duck')}</qti-simple-match-set>
      <qti-simple-match-set>${simple('L', 'Land')}${simple('W', 'Water')}</qti-simple-match-set>
    </qti-match-interaction>
    <p>Water boils at <qti-text-entry-interaction response-identifier="TEXT"/> degrees.</p>
  </qti-item-body>
</qti-assessment-item>
`;

test('[asi-3.0.1:qti-match-interaction | asi-3.0.1:qti-text-entry-interaction] a matrix names its cells and a text field shows the focus', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(page, MATRIX_ITEM);
  await press(page, 'Control+F2');
  const player = page.locator('[data-player-state="ready"]');
  await player.waitFor();

  await test.step('one named control for each cell', async () => {
    await expect(player.getByRole('radio')).toHaveCount(4);
    const cell = player.getByRole('radio', { name: 'Duck, Water' });
    await cell.focus();
    await press(page, 'Space');
    await expect(cell).toBeChecked();
  });

  await test.step('the focus shows on the text field (WCAG 2.2 SC 2.4.7)', async () => {
    const field = player.getByRole('textbox');
    await field.focus();
    await expect(field).toHaveCSS('outline-color', 'rgb(0, 0, 0)');
  });
});
