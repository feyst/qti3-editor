// The graphic questions in a real browser (walkthrough ontwerper-b, 2026-12-24;
// docs/team/walkthrough-graphic-2026-12-24.md), the two things only a browser shows: areas drawn by mouse
// and by keyboard on a picture, and the Citolab player that draws and takes an answer on each kind.
// Building the other kinds, the key, XML, XSD validity, points, Try it and the Properties fields are
// vitest (packages/editor/test/graphic/*, apps/web/src/shell/interactionProps/graphic*.test.tsx,
// apps/web/src/shell/scoring/ScoringView.test.tsx).
import { deflateSync } from 'node:zlib';
import { expect, test, type Page } from './fixtures';
import { expectFocusNotBody, newItem, openApp, openItemXml, press } from './helpers';

// ---- pictures: a PNG of its own per question, with coloured blocks where the areas go ----

type Block = readonly [x: number, y: number, w: number, h: number, rgb: readonly number[]];

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (b: Buffer): number => {
  let c = 0xffffffff;
  for (const x of b) c = (CRC[(c ^ x) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type: string, data: Buffer): Buffer => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
/** A w×h PNG, light grey, with the blocks painted on it. */
function png(w: number, h: number, blocks: readonly Block[]): Buffer {
  const raw = Buffer.alloc((w * 3 + 1) * h, 0xee);
  for (let y = 0; y < h; y += 1) raw[y * (w * 3 + 1)] = 0;
  for (const [bx, by, bw, bh, rgb] of blocks)
    for (let y = by; y < by + bh; y += 1)
      for (let x = bx; x < bx + bw; x += 1) {
        const at = y * (w * 3 + 1) + 1 + x * 3;
        raw[at] = rgb[0] ?? 0;
        raw[at + 1] = rgb[1] ?? 0;
        raw[at + 2] = rgb[2] ?? 0;
      }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
const GREEN = [60, 150, 60];
const BROWN = [140, 90, 40];

// ---- the page ----

const frame = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');
const rows = (page: Page) => frame(page).locator('.qe-gx-row');
const name = (page: Page, i: number) => rows(page).nth(i).locator('[data-gx="name"]');
const sheet = (page: Page) => page.locator('#qe-doc-panel [contenteditable="true"]').first();

/** A new item (the first opens the app) with its question text, then Insert question › `menu`, the picture as a file. */
async function start(
  page: Page,
  question: string,
  menu: string,
  file: { name: string; bytes: Buffer; alt: string; width: number; height: number },
): Promise<void> {
  await openApp(page);
  await newItem(page);
  await sheet(page).focus();
  await page.keyboard.type(question);
  await press(page, 'Enter');
  await page.getByRole('button', { name: 'Insert question' }).click();
  await page.getByRole('menuitem', { name: menu }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page
    .locator('[data-control-id="graphic.dialog.file"]')
    .setInputFiles({ name: file.name, mimeType: 'image/png', buffer: file.bytes });
  await expect(page.locator('[data-control-id="graphic.dialog.src"]')).toHaveValue(/^images\//);
  await page.locator('[data-control-id="graphic.dialog.alt"]').fill(file.alt);
  await page.locator('[data-control-id="graphic.dialog.width"]').fill(String(file.width));
  await page.locator('[data-control-id="graphic.dialog.height"]').fill(String(file.height));
  await dialog.getByRole('button', { name: 'Insert' }).click();
  await expect(dialog).toBeHidden();
  await expect(frame(page)).toHaveCount(1);
}

/** A drag on the picture in picture pixels (the picture is shown at 100%). */
async function drag(page: Page, x0: number, y0: number, x1: number, y1: number): Promise<void> {
  await frame(page).locator('svg').first().scrollIntoViewIfNeeded();
  const box = await frame(page).locator('svg').first().boundingBox();
  if (!box) throw new Error('no picture');
  await page.mouse.move(box.x + x0, box.y + y0);
  await page.mouse.down();
  await page.mouse.move(box.x + x1, box.y + y1, { steps: 6 });
  await page.mouse.up();
}

// ---- the Citolab column ----

const margin = (page: Page) => page.getByRole('complementary', { name: 'What happened' });
const attempt = (page: Page, n: number) => margin(page).locator(`[data-attempt="${String(n)}"]`);
const host = (page: Page) => page.locator('.qe-player-host');

async function inPlayer(page: Page): Promise<void> {
  await press(page, 'Control+F2');
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
}
/** Submit, then attempt `n` has this score and the margin finds no difference between players. */
async function submitted(page: Page, n: number, score: number): Promise<void> {
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(attempt(page, n)).toContainText(`Score: ${String(score)}.`);
  for (const what of [
    'data-players-differ',
    'data-players-differ-feedback',
    'data-players-differ-done',
  ])
    await expect
      .soft(attempt(page, n).locator(`[${what}]`), `attempt ${String(n)}: ${what}`)
      .toHaveCount(0);
}
/** A click at picture pixels on the picture of the interaction in the player. */
async function clickPicture(page: Page, kind: string, x: number, y: number): Promise<void> {
  const img = host(page).locator(`${kind} img`).first();
  await expect(img).toBeVisible();
  await img.scrollIntoViewIfNeeded();
  const box = await img.boundingBox();
  if (!box) throw new Error('no picture in the player');
  const natural = await img.evaluate((el) => (el as HTMLImageElement).width);
  const k = box.width / natural;
  await page.mouse.click(box.x + x * k, box.y + y * k);
}

/** The pen from the keyboard: Space, arrows, Space, Enter makes a rectangle in the first row not drawn. */
async function penRect(page: Page, right: number, down: number): Promise<void> {
  await frame(page).getByRole('application').first().focus();
  await press(page, 'Space');
  for (let i = 0; i < right; i += 1) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < down; i += 1) await page.keyboard.press('ArrowDown');
  await press(page, 'Space');
  await press(page, 'Enter');
}

// ---- a question of every kind, ready to be played ----

const picture = (w: number, h: number, alt: string) =>
  `<img src="data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${String(w)}" height="${String(h)}"><rect width="${String(w)}" height="${String(h)}" fill="#dec"/></svg>`)}" alt="${alt}" width="${String(w)}" height="${String(h)}"/>`;
const spot = (tag: string, id: string, coords: string, more = '') =>
  `<${tag} identifier="${id}" shape="rect" coords="${coords}"${more}/>`;
const declare = (
  id: string,
  cardinality: string,
  type: string,
  key: readonly string[],
  more = '',
) =>
  `<qti-response-declaration identifier="${id}" cardinality="${cardinality}" base-type="${type}"><qti-correct-response>${key.map((v) => `<qti-value>${v}</qti-value>`).join('')}</qti-correct-response>${more}</qti-response-declaration>`;
const point = (test: string) =>
  `<qti-response-condition><qti-response-if>${test}<qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-sum></qti-set-outcome-value></qti-response-if></qti-response-condition>`;
const match = (id: string) =>
  point(
    `<qti-match><qti-variable identifier="${id}"/><qti-correct identifier="${id}"/></qti-match>`,
  );

const GRAPHIC = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="graphic" title="Graphic" adaptive="false" time-dependent="false" xml:lang="en">
  ${declare('GAP', 'multiple', 'directedPair', ['G1 S', 'G2 L'])}
  ${declare('PAIRS', 'multiple', 'pair', ['A1 A2', 'A3 A4'])}
  ${declare('ORDER', 'ordered', 'identifier', ['O2', 'O1', 'O3'])}
  ${declare('POINT', 'single', 'point', ['470 90'], '<qti-area-mapping default-value="0"><qti-area-map-entry shape="circle" coords="470,90,30" mapped-value="1"/></qti-area-mapping>')}
  ${declare('POT', 'single', 'point', ['410 230'])}
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body>
    <qti-graphic-gap-match-interaction response-identifier="GAP" max-associations="2">
      ${picture(600, 380, 'Sky and leaf')}
      <qti-gap-text identifier="G1" match-max="1">Sunlight</qti-gap-text>
      <qti-gap-text identifier="G2" match-max="1">Water</qti-gap-text>
      ${spot('qti-associable-hotspot', 'S', '40,30,280,150', ' match-max="1" hotspot-label="Sky"')}
      ${spot('qti-associable-hotspot', 'L', '320,200,560,350', ' match-max="1" hotspot-label="Leaf"')}
    </qti-graphic-gap-match-interaction>
    <qti-graphic-associate-interaction response-identifier="PAIRS" max-associations="2">
      ${picture(600, 380, 'Sun, leaf, seed and root')}
      ${spot('qti-associable-hotspot', 'A1', '30,40,140,150', ' match-max="1"')}
      ${spot('qti-associable-hotspot', 'A2', '180,40,290,150', ' match-max="1"')}
      ${spot('qti-associable-hotspot', 'A3', '330,220,440,330', ' match-max="1"')}
      ${spot('qti-associable-hotspot', 'A4', '470,220,580,330', ' match-max="1"')}
    </qti-graphic-associate-interaction>
    <qti-graphic-order-interaction response-identifier="ORDER">
      ${picture(600, 380, 'Three stages of a plant')}
      ${spot('qti-hotspot-choice', 'O1', '40,120,160,240')}
      ${spot('qti-hotspot-choice', 'O2', '240,120,360,240')}
      ${spot('qti-hotspot-choice', 'O3', '440,120,560,240')}
    </qti-graphic-order-interaction>
    <qti-select-point-interaction response-identifier="POINT" max-choices="1">
      ${picture(600, 400, 'A field')}
    </qti-select-point-interaction>
    <qti-position-object-stage>
      ${picture(600, 400, 'A room')}
      <qti-position-object-interaction response-identifier="POT" max-choices="1">${picture(80, 100, 'A plant in a pot')}</qti-position-object-interaction>
    </qti-position-object-stage>
  </qti-item-body>
  <qti-response-processing>
    ${match('GAP')}
    ${match('PAIRS')}
    ${match('ORDER')}
    ${point('<qti-gt><qti-map-response-point identifier="POINT"/><qti-base-value base-type="float">0</qti-base-value></qti-gt>')}
  </qti-response-processing>
</qti-assessment-item>
`;

test.describe('walkthrough of the graphic questions (ontwerper-b)', () => {
  test.slow();

  test(
    '[info§5.68 | info§5.61] hotspot: areas by keyboard and mouse, the key by keyboard, played in Citolab',
    { tag: '@webkit' },
    async ({ page, browserName }) => {
      await test.step('hotspot: a drag draws the leaves, the pen the roots', async () => {
        await start(page, 'Which part of the plant takes in water?', 'Click areas on a picture', {
          name: 'plant-parts.png',
          bytes: png(600, 380, [
            [60, 40, 220, 140, GREEN],
            [320, 220, 220, 130, BROWN],
          ]),
          alt: 'A plant: leaves at the top left, roots at the bottom right',
          width: 600,
          height: 380,
        });
        // Inserted with one area that is not drawn yet; a drag draws into it.
        await expect(rows(page).first()).toContainText('not drawn yet');
        await drag(page, 60, 40, 280, 180);
        await expect(name(page, 0)).toBeFocused();
        await page.keyboard.type('Leaves');
        await press(page, 'Enter');
        // Enter made a second row; the pen draws into it from the keyboard.
        await penRect(page, 8, 4);
        await expectFocusNotBody(page, 'after drawing');
        await expect(name(page, 1)).toBeFocused();
        await expect(page.locator('[data-announcer]')).toContainText('Area 2 added');
        await page.keyboard.type('Roots');
        // Ctrl+Enter on the name marks the area correct; the focus stays in the name.
        await press(page, 'Control+Enter');
        await expect(
          frame(page).getByRole('button', { name: /Mark correct, “Roots”/ }),
        ).toHaveAttribute('aria-pressed', 'true');
        await expect(name(page, 1)).toBeFocused();
        // Esc goes back one level: from the field to the object, selected.
        await press(page, 'Escape');
        await expect(frame(page)).toBeFocused();
        await expect(frame(page)).toHaveClass(/qe-selected/);
      });
      // WebKit differs in dragging on an SVG and in where the focus goes, which is the step above.
      // Points, XML, Try it and the player are the same code, run in Chromium (the player in WebKit
      // by citolab-preview.spec.ts).
      if (browserName === 'webkit') return;

      await test.step('hotspot: Citolab', async () => {
        await inPlayer(page);
        await host(page).locator('qti-hotspot-choice').nth(1).click();
        await submitted(page, 1, 1);
      });
    },
  );

  test('[info§5.60 | info§5.59 | info§5.128 | info§5.107] graphic gap match, graphic associate, graphic order, select point and position object, played in Citolab', async ({
    page,
  }) => {
    await openApp(page);
    await openItemXml(page, GRAPHIC);
    await inPlayer(page);
    const gap = host(page).locator('qti-graphic-gap-match-interaction');
    const spots = gap.locator('qti-associable-hotspot');
    await gap.locator('qti-gap-text', { hasText: 'Sunlight' }).dragTo(spots.nth(0));
    await gap.locator('qti-gap-text', { hasText: 'Water' }).dragTo(spots.nth(1));
    // Citolab puts an associable hotspot at its first two coords (concept C9): a click on the element
    // itself hits it.
    for (const id of ['A1', 'A2', 'A3', 'A4'])
      await host(page)
        .locator(`qti-graphic-associate-interaction qti-associable-hotspot[identifier="${id}"]`)
        .click();
    for (const x of [300, 100, 500])
      await clickPicture(page, 'qti-graphic-order-interaction', x, 180);
    await clickPicture(page, 'qti-select-point-interaction', 470, 90);
    // Position object: only that it is drawn. Citolab 9.6.2 gives no response for it (P1 in
    // docs/externe-meldingen; next.106 does, watched by conformance/citolab-watch). An object lying
    // where Submit is does not keep the student from clicking it: the player hangs the objects under
    // the picture without taking room for them.
    const pot = host(page).locator('qti-position-object-interaction img').first();
    await expect(pot).toBeVisible();
    const to = await page.getByRole('button', { name: 'Submit' }).boundingBox();
    if (!to) throw new Error('no Submit');
    await pot.evaluate((el: HTMLElement, at) => {
      const now = el.getBoundingClientRect();
      el.style.left = `${String(el.offsetLeft + at.x - now.x)}px`;
      el.style.top = `${String(el.offsetTop + at.y - now.y)}px`;
    }, to);
    // The click on Submit gets through with the object lying there.
    await submitted(page, 1, 4);
  });
});
