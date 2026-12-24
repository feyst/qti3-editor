// Walkthrough of the graphic questions as a teacher (ontwerper-b, 2026-12-24;
// docs/team/walkthrough-graphic-2026-12-24.md): each of the six kinds built with a picture of its
// own chosen as a file, the correct answer and the points set, the item exported XSD-valid, and
// played in Try it on the page and in the Citolab column, where the margin compares the editor's
// engine with the player. info§5.68 (hotspot), info§5.60 (graphic gap match), info§5.61 (graphic
// order), info§5.59 (graphic associate), info§5.128 (select point), info§5.107 (position object).
import { deflateSync } from 'node:zlib';
import { expect, test, type Page } from './fixtures';
import { expectXsdValid, newItem, openApp, press, runCommand } from './helpers';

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
const BLUE = [60, 90, 200];
const RED = [200, 60, 60];
const YELLOW = [230, 200, 40];

// ---- the page ----

const frame = (page: Page) => page.locator('#qe-doc-panel [data-qe-object="interaction"]');
const rows = (page: Page) => frame(page).locator('.qe-gx-row');
const name = (page: Page, i: number) => rows(page).nth(i).locator('[data-gx="name"]');
const sheet = (page: Page) => page.locator('#qe-doc-panel [contenteditable="true"]').first();

async function xmlOf(page: Page): Promise<string> {
  await press(page, 'Control+Shift+3');
  const text = await page.locator('[data-xml-view]').inputValue();
  await press(page, 'Control+Shift+1');
  return text;
}

/** A new item with its question text, then Insert question › `menu`, the picture as a file. */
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
  const width = page.locator('[data-control-id="graphic.dialog.width"]');
  const height = page.locator('[data-control-id="graphic.dialog.height"]');
  await width.fill(String(file.width));
  await height.fill(String(file.height));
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

/** Areas drawn by dragging, each named as the teacher types it. */
async function areas(
  page: Page,
  list: readonly (readonly [string, number, number, number, number])[],
) {
  for (const [i, [label, x0, y0, x1, y1]] of list.entries()) {
    await drag(page, x0, y0, x1, y1);
    await expect(name(page, i)).toBeFocused();
    await page.keyboard.type(label);
    if (i < list.length - 1) await press(page, 'Enter');
  }
  await expect(rows(page)).toHaveCount(list.length);
}

/** Scoring › Points: the question is worth `points`; back to the page. */
async function points(page: Page, n: number): Promise<void> {
  await runCommand(page, 'Scoring');
  const field = page.locator('[data-control-id="scoringview.points.n"]').first();
  await field.fill(String(n));
  await press(page, 'Enter');
  await expect(page.locator('[data-scoring-row-highest]').first()).toContainText(String(n));
  await page.getByRole('button', { name: 'Go to the page' }).click();
  await expect(frame(page)).toBeVisible();
}

/** A picture of the window for the walkthrough document (only with WALK_SHOTS set). */
async function shot(page: Page, file: string): Promise<void> {
  const dir = process.env['WALK_SHOTS'];
  if (dir) await page.screenshot({ path: `${dir}/${file}.png`, fullPage: false });
}

/** Try it on the page: Fill in the correct answer, Submit; the engine gives `score`. */
async function tryOnPage(page: Page, score: number): Promise<void> {
  await press(page, 'Control+Shift+F2');
  await page.locator('[data-try="fill"]').click();
  await page.locator('[data-try="check"]').click();
  await expect(page.locator('[data-try="result"]')).toContainText(String(score));
  await press(page, 'Escape');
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
async function again(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Start again' }).click();
  await expect(page.locator('[data-player-state="ready"]')).toBeVisible();
}
/** A click at picture pixels on the picture of the interaction in the player. */
async function clickPicture(page: Page, kind: string, x: number, y: number): Promise<void> {
  const img = host(page).locator(`${kind} img`).first();
  await expect(img).toBeVisible();
  const box = await img.boundingBox();
  if (!box) throw new Error('no picture in the player');
  const natural = await img.evaluate((el) => (el as HTMLImageElement).width);
  const k = box.width / natural;
  await page.mouse.click(box.x + x * k, box.y + y * k);
}

test.describe('walkthrough of the graphic questions (ontwerper-b)', () => {
  test.slow();

  test('hotspot: click the roots', async ({ page }) => {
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
    await areas(page, [
      ['Leaves', 60, 40, 280, 180],
      ['Roots', 320, 220, 540, 350],
    ]);
    await frame(page)
      .getByRole('button', { name: /Mark correct, “Roots”/ })
      .click();
    await points(page, 2);
    const xml = await xmlOf(page);
    expect(xml).toContain('<qti-hotspot-interaction');
    expect(xml).toMatch(/<qti-correct-response>\s*<qti-value>A2<\/qti-value>/);
    expectXsdValid(xml);

    await press(page, 'Control+Shift+F2');
    await frame(page).getByRole('button', { name: 'Roots' }).click();
    await frame(page).getByRole('button', { name: 'Submit' }).click();
    await expect(frame(page).getByRole('status')).toContainText('2');
    await press(page, 'Escape');

    await inPlayer(page);
    await host(page).locator('qti-hotspot-choice').nth(1).click();
    await submitted(page, 1, 2);
    await again(page);
    await host(page).locator('qti-hotspot-choice').nth(0).click();
    await submitted(page, 1, 0);
  });

  test('graphic gap match: sunlight on the sky, water on the leaf', async ({ page }) => {
    await start(page, 'Put each thing where the plant gets it.', 'Drag pictures onto a picture', {
      name: 'plant-needs.png',
      bytes: png(600, 380, [
        [40, 30, 240, 120, BLUE],
        [320, 200, 240, 150, GREEN],
      ]),
      alt: 'Sky at the top left, a leaf at the bottom right',
      width: 600,
      height: 380,
    });
    await shot(page, 'gap-1-inserted');
    await areas(page, [
      ['Sky', 40, 30, 280, 150],
      ['Leaf', 320, 200, 560, 350],
    ]);
    const label = frame(page).locator('.qe-gg-piece [data-gg="text"]');
    await label.first().fill('Sunlight');
    await label.first().press('Enter');
    await page.keyboard.type('Water');
    await frame(page).getByRole('checkbox', { name: '“Sunlight” goes on “Sky”' }).check();
    await frame(page).getByRole('checkbox', { name: '“Water” goes on “Leaf”' }).check();
    await shot(page, 'gap-2-built');
    await points(page, 2);
    const xml = await xmlOf(page);
    expect(xml).toContain('<qti-graphic-gap-match-interaction');
    expectXsdValid(xml);
    await tryOnPage(page, 2);

    await inPlayer(page);
    await shot(page, 'gap-3-player');
    const spots = host(page).locator('qti-associable-hotspot');
    await host(page).locator('qti-gap-text', { hasText: 'Sunlight' }).dragTo(spots.nth(0));
    await host(page).locator('qti-gap-text', { hasText: 'Water' }).dragTo(spots.nth(1));
    await shot(page, 'gap-4-played');
    await submitted(page, 1, 2);
  });

  test('graphic order: seed, seedling, plant', async ({ page }) => {
    await start(page, 'Put the stages of a plant in order.', 'Put areas of a picture in order', {
      name: 'plant-stages.png',
      bytes: png(600, 380, [
        [40, 120, 120, 120, BROWN],
        [240, 120, 120, 120, YELLOW],
        [440, 120, 120, 120, GREEN],
      ]),
      alt: 'Three stages of a plant from left to right',
      width: 600,
      height: 380,
    });
    // Drawn from right to left, so that the order of the rows is not the order on the picture.
    await areas(page, [
      ['Seed', 40, 120, 160, 240],
      ['Seedling', 240, 120, 360, 240],
      ['Plant', 440, 120, 560, 240],
    ]);
    await shot(page, 'order-1-built');
    await points(page, 2);
    const xml = await xmlOf(page);
    expect(xml).toContain('<qti-graphic-order-interaction');
    expectXsdValid(xml);
    await tryOnPage(page, 2);

    await inPlayer(page);
    for (const x of [100, 300, 500])
      await clickPicture(page, 'qti-graphic-order-interaction', x, 180);
    await shot(page, 'order-2-played');
    await submitted(page, 1, 2);
  });

  test('graphic associate: sun with leaf, seed with root', async ({ page }) => {
    await start(page, 'Connect the things that belong together.', 'Connect areas of a picture', {
      name: 'plant-pairs.png',
      bytes: png(600, 380, [
        [30, 40, 110, 110, YELLOW],
        [180, 40, 110, 110, GREEN],
        [330, 220, 110, 110, BROWN],
        [470, 220, 110, 110, RED],
      ]),
      alt: 'Sun, leaf, seed and root',
      width: 600,
      height: 380,
    });
    await areas(page, [
      ['Sun', 30, 40, 140, 150],
      ['Leaf', 180, 40, 290, 150],
      ['Seed', 330, 220, 440, 330],
      ['Root', 470, 220, 580, 330],
    ]);
    await frame(page).getByRole('checkbox', { name: 'Sun connects with Leaf' }).check();
    await frame(page).getByRole('checkbox', { name: 'Seed connects with Root' }).check();
    await shot(page, 'associate-1-built');
    await points(page, 2);
    const xml = await xmlOf(page);
    expect(xml).toContain('<qti-graphic-associate-interaction');
    expectXsdValid(xml);
    await tryOnPage(page, 2);

    await inPlayer(page);
    const kind = 'qti-graphic-associate-interaction';
    // Citolab puts an associable hotspot at the first two coords: a rectangle is clicked at its corner.
    for (const id of ['A1', 'A2', 'A3', 'A4'])
      await host(page).locator(`${kind} qti-associable-hotspot[identifier="${id}"]`).click();
    await shot(page, 'associate-2-played');
    await submitted(page, 1, 2);
  });

  test('select point: click the sun', async ({ page }) => {
    await start(page, 'Click on the sun.', 'Click a point on a picture', {
      name: 'sun-field.png',
      bytes: png(600, 400, [
        [420, 40, 100, 100, YELLOW],
        [0, 300, 600, 100, GREEN],
      ]),
      alt: 'A field with the sun at the top right',
      width: 600,
      height: 400,
    });
    await frame(page).locator('svg').first().scrollIntoViewIfNeeded();
    const box = await frame(page).locator('svg').first().boundingBox();
    if (!box) throw new Error('no picture');
    await page.mouse.dblclick(box.x + 470, box.y + 90);
    await expect(rows(page)).toHaveCount(1);
    await shot(page, 'point-1-built');
    // H1: the points of a question scored by an area are set on the Scoring sheet like the others
    // and count: the rule multiplies the area mapping (info§2.11.3.16).
    await points(page, 2);
    await rows(page).first().locator('[data-gx="pen"]').focus();
    await expect(page.getByRole('spinbutton', { name: 'Points for a right answer' })).toHaveValue(
      '2',
    );
    const xml = await xmlOf(page);
    expect(xml).toContain('<qti-select-point-interaction');
    expect(xml).toMatch(/<qti-product>\s*<qti-base-value base-type="float">2<\/qti-base-value>/);
    expectXsdValid(xml);
    await tryOnPage(page, 2);

    await inPlayer(page);
    await clickPicture(page, 'qti-select-point-interaction', 470, 90);
    await shot(page, 'point-2-played');
    await submitted(page, 1, 2);
    await again(page);
    await clickPicture(page, 'qti-select-point-interaction', 100, 350);
    await submitted(page, 1, 0);
  });

  test('position object: put the pot on the table', async ({ page }) => {
    await start(page, 'Put the plant on the table.', 'Place an object on a picture', {
      name: 'room.png',
      bytes: png(600, 400, [
        [300, 220, 220, 30, BROWN],
        [0, 360, 600, 40, BROWN],
      ]),
      alt: 'A room with a table on the right',
      width: 600,
      height: 400,
    });
    await shot(page, 'position-1-inserted');
    // K2: the row says once that the object is not placed yet.
    await expect(rows(page).first()).toContainText('not placed yet');
    await expect(rows(page).first()).not.toContainText('not drawn yet');
    // H2: the first object gets its picture as a file in Properties (Choose file…).
    await rows(page).first().locator('[data-gx="pen"]').focus();
    await page.locator('[data-ix="position-object-file"]').setInputFiles({
      name: 'pot.png',
      mimeType: 'image/png',
      buffer: png(80, 100, [[10, 10, 60, 80, GREEN]]),
    });
    const src = page.locator('[data-control-id="graphic.position.objectSrc"]');
    await expect(src).toHaveValue(/^images\/pot/);
    const alt = page.locator('[data-control-id="graphic.position.objectAlt"]');
    await alt.fill('A plant in a pot');
    await press(page, 'Tab');
    await shot(page, 'position-2-object-picture');
    // The correct place: on the table, typed in Properties (the picture has the pen as well).
    await page.locator('[data-control-id="graphic.position.placeX"]').fill('410');
    await page.locator('[data-control-id="graphic.position.placeY"]').fill('230');
    await press(page, 'Tab');
    await expect(rows(page).first()).toContainText('within');
    await expect(page.getByText('No problems')).toBeVisible();
    await shot(page, 'position-3-placed');
    await points(page, 2);
    const xml = await xmlOf(page);
    expect(xml).toContain('<qti-position-object-stage');
    expect(xml).toMatch(
      /<img[^>]*src="images\/pot[^"]*"[^>]*width="80"[^>]*height="100"|<img[^>]*height="100"[^>]*src="images\/pot/,
    );
    expect(xml).toMatch(/<qti-product>\s*<qti-base-value base-type="float">2<\/qti-base-value>/);
    expectXsdValid(xml);
    const right = /<qti-correct-response>\s*<qti-value>(\d+) (\d+)<\/qti-value>/.exec(xml);
    if (!right) throw new Error('no correct place');
    await tryOnPage(page, 2);

    await inPlayer(page);
    await shot(page, 'position-4-player');
    // Citolab 9.6.2 moves the picture of the object but gives it no response (the stage only
    // listens to mousemove and sets no value): the student cannot answer, both players say 0.
    // 10.0.0-next.106 answers with pointer events (externe-meldingen, "opgelost in next.106");
    // with that version the drag below scores 2.
    test.info().annotations.push({
      type: 'player',
      description: 'Citolab 9.6.2: position object gives no response',
    });
    const object = host(page).locator('qti-position-object-interaction img').first();
    await expect(object).toBeVisible();
    const backdrop = host(page).locator('qti-position-object-stage > img').first();
    const box = await backdrop.boundingBox();
    const from = await object.boundingBox();
    if (!box || !from) throw new Error('no stage in the player');
    const k = box.width / 600;
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + Number(right[1]) * k, box.y + Number(right[2]) * k, { steps: 8 });
    await page.mouse.up();
    await shot(page, 'position-5-played');
    await submitted(page, 1, 0);
    await expect(attempt(page, 1)).toContainText('Nothing was answered.');
  });
});
