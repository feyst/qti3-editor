// Walkthrough of the graphic questions as a teacher (ontwerper-b, 2026-12-24;
// docs/team/walkthrough-graphic-2026-12-24.md), and the only e2e for them: each of the six kinds
// built with a picture of its own chosen as a file, the areas drawn by mouse and by keyboard, the
// correct answer and the points set, the item exported XSD-valid, and played in Try it on the page
// and in the Citolab column, where the margin compares the editor's engine with the player. Two
// kinds per test. What is XML, scoring or a Properties field is tested in vitest
// (packages/editor/test/graphic/*, apps/web/src/shell/interactionProps/graphic*.test.tsx).
import { deflateSync } from 'node:zlib';
import { expect, test, type Page } from './fixtures';
import {
  active,
  expectFocusNotBody,
  expectXsdValid,
  newItem,
  openApp,
  press,
  runCommand,
} from './helpers';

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

/** A new item (the first opens the app) with its question text, then Insert question › `menu`, the picture as a file. */
async function start(
  page: Page,
  question: string,
  menu: string,
  file: { name: string; bytes: Buffer; alt: string; width: number; height: number },
  first = true,
): Promise<void> {
  if (first) {
    await openApp(page);
    await newItem(page);
  } else {
    await runCommand(page, 'New item');
    await expect.poll(async () => (await active(page)).role).toBe('document');
  }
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
async function points(page: Page, n: number, row = 0): Promise<void> {
  await runCommand(page, 'Scoring');
  const field = page.locator('[data-control-id="scoringview.points.n"]').nth(row);
  await field.fill(String(n));
  await press(page, 'Enter');
  await expect(page.locator('[data-scoring-row-highest]').nth(row)).toContainText(String(n));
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

/** The pen from the keyboard: Space, arrows, Space, Enter makes a rectangle in the first row not drawn. */
async function penRect(page: Page, right: number, down: number): Promise<void> {
  await frame(page).getByRole('application').first().focus();
  await press(page, 'Space');
  for (let i = 0; i < right; i += 1) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < down; i += 1) await page.keyboard.press('ArrowDown');
  await press(page, 'Space');
  await press(page, 'Enter');
}

const keyValues = (xml: string): string[] =>
  [...xml.matchAll(/<qti-value>(A\d+(?: A\d+)?)<\/qti-value>/g)].map((m) => m[1] ?? '');

test.describe('walkthrough of the graphic questions (ontwerper-b)', () => {
  test.slow();

  test(
    '[info§5.68 | info§5.61] hotspot and graphic order: areas by keyboard and mouse, the key by keyboard, played in Try it and Citolab',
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
        await expect(page.locator('[data-announcer]')).toContainText('added as area 2');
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

      await test.step('hotspot: points, export, Try it and Citolab', async () => {
        await points(page, 2);
        const xml = await xmlOf(page);
        expect(xml).toContain('<qti-hotspot-interaction');
        expect(xml).toMatch(/<qti-correct-response>\s*<qti-value>A2<\/qti-value>/);
        expect(xml).toContain('hotspot-label="Roots"');
        expect(xml).not.toContain('data-qte-not-drawn');
        expectXsdValid(xml);

        await press(page, 'Control+Shift+F2');
        // The student sees outlines, never the names.
        await expect(frame(page).locator('.qe-try-areas')).not.toContainText('Roots');
        await frame(page).getByRole('button', { name: 'Roots' }).click();
        await frame(page).getByRole('button', { name: 'Submit' }).click();
        await expect(frame(page).getByRole('status')).toContainText('2');
        await press(page, 'Escape');
        await expect(frame(page)).toBeFocused();

        await inPlayer(page);
        await host(page).locator('qti-hotspot-choice').nth(1).click();
        await submitted(page, 1, 2);
        await again(page);
        await host(page).locator('qti-hotspot-choice').nth(0).click();
        await submitted(page, 1, 0);
      });

      await test.step('graphic order: the rows are the answer, Alt+Shift+Down moves the key', async () => {
        await start(
          page,
          'Put the stages of a plant in order.',
          'Put areas of a picture in order',
          {
            name: 'plant-stages.png',
            bytes: png(600, 380, [
              [40, 120, 120, 120, BROWN],
              [240, 120, 120, 120, YELLOW],
              [440, 120, 120, 120, GREEN],
            ]),
            alt: 'Three stages of a plant from left to right',
            width: 600,
            height: 380,
          },
          false,
        );
        await areas(page, [
          ['Seed', 40, 120, 160, 240],
          ['Seedling', 240, 120, 360, 240],
          ['Plant', 440, 120, 560, 240],
        ]);
        // Seed one place down: the key is now Seedling, Seed, Plant.
        await name(page, 0).focus();
        await press(page, 'Alt+Shift+ArrowDown');
        await expectFocusNotBody(page, 'row moved');
        await expect(name(page, 1)).toHaveValue('Seed');
        await expect(name(page, 1)).toBeFocused();
        await expect(page.locator('[data-announcer]')).toContainText('position 2 of 3');
        await shot(page, 'order-1-built');
      });

      await test.step('graphic order: points, export, Try it and Citolab', async () => {
        await points(page, 2);
        const xml = await xmlOf(page);
        expect(xml).toContain('<qti-graphic-order-interaction');
        expect(keyValues(xml)).toEqual(['A2', 'A1', 'A3']);
        // The areas stay written by position.
        expect(xml.indexOf('identifier="A1"')).toBeLessThan(xml.indexOf('identifier="A2"'));
        expectXsdValid(xml);
        await tryOnPage(page, 2);

        await inPlayer(page);
        for (const x of [300, 100, 500])
          await clickPicture(page, 'qti-graphic-order-interaction', x, 180);
        await shot(page, 'order-2-played');
        await submitted(page, 1, 2);
      });
    },
  );

  test('[info§5.60 | info§5.59] graphic gap match and graphic associate: the pairs with the keyboard, played in Try it and Citolab', async ({
    page,
  }) => {
    await test.step('graphic gap match: labels by Enter, pairs by arrows and Space', async () => {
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
      await expect(label).toHaveCount(2);
      await page.keyboard.type('Water');
      // The grid of pairs: a row per label, a column per area; arrows move, Space ticks.
      const sunSky = frame(page).getByRole('checkbox', { name: '“Sunlight” goes on “Sky”' });
      await sunSky.focus();
      await press(page, 'Space');
      await expect(sunSky).toBeChecked();
      await expect(page.locator('[data-announcer]')).toContainText('Pair added');
      await press(page, 'ArrowDown');
      await press(page, 'ArrowRight');
      const waterLeaf = frame(page).getByRole('checkbox', { name: '“Water” goes on “Leaf”' });
      await expect(waterLeaf).toBeFocused();
      await press(page, 'Space');
      await expect(waterLeaf).toBeChecked();
      await expectFocusNotBody(page, 'grid');
      await shot(page, 'gap-2-built');
    });

    await test.step('graphic gap match: points, export, Try it and Citolab', async () => {
      await points(page, 2);
      const xml = await xmlOf(page);
      expect(xml).toContain('<qti-graphic-gap-match-interaction');
      expect(xml).toContain('base-type="directedPair"');
      expect(xml).toContain('max-associations="2"');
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

    await test.step('graphic associate: four areas, two pairs ticked with Space', async () => {
      await start(
        page,
        'Connect the things that belong together.',
        'Connect areas of a picture',
        {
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
        },
        false,
      );
      await areas(page, [
        ['Sun', 30, 40, 140, 150],
        ['Leaf', 180, 40, 290, 150],
        ['Seed', 330, 220, 440, 330],
        ['Root', 470, 220, 580, 330],
      ]);
      // The triangle: three rows, six boxes, native checkboxes (no role=grid).
      await expect(frame(page).locator('.qe-gx-grid input')).toHaveCount(6);
      for (const pair of ['Sun connects with Leaf', 'Seed connects with Root']) {
        const box = frame(page).getByRole('checkbox', { name: pair });
        await box.focus();
        await press(page, 'Space');
        await expect(box).toBeChecked();
      }
      await expect(page.locator('[data-announcer]')).toContainText('Seed');
      await press(page, 'Escape');
      await expect(frame(page)).toBeFocused();
      await shot(page, 'associate-1-built');
    });

    await test.step('graphic associate: points, export, Try it and Citolab', async () => {
      await points(page, 2);
      const xml = await xmlOf(page);
      expect(xml).toContain('<qti-graphic-associate-interaction');
      expect(keyValues(xml)).toEqual(['A1 A2', 'A3 A4']);
      expect(xml).toContain('max-associations="2"');
      expectXsdValid(xml);
      await tryOnPage(page, 2);

      await inPlayer(page);
      const kind = 'qti-graphic-associate-interaction';
      // Citolab puts an associable hotspot at its first two coords (concept C9): a click on the
      // element itself hits it.
      for (const id of ['A1', 'A2', 'A3', 'A4'])
        await host(page).locator(`${kind} qti-associable-hotspot[identifier="${id}"]`).click();
      await shot(page, 'associate-2-played');
      await submitted(page, 1, 2);
    });
  });

  test('[info§5.128 | info§5.107] select point and position object: a point by double click and T, points per object, Try scoring on the picture, played in Citolab', async ({
    page,
  }) => {
    await test.step('select point: a double click puts the correct point; 2 points', async () => {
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
      await expect(rows(page)).toHaveCount(0);
      await frame(page).locator('svg').first().scrollIntoViewIfNeeded();
      const box = await frame(page).locator('svg').first().boundingBox();
      if (!box) throw new Error('no picture');
      await page.mouse.dblclick(box.x + 470, box.y + 90);
      await expect(rows(page)).toHaveCount(1);
      await expect(rows(page).first()).toContainText('correct point');
      await expectFocusNotBody(page, 'double click');
      await shot(page, 'point-1-built');
      // H1: the points of a question scored by an area are set on the Scoring sheet like the
      // others and count: the rule multiplies the area mapping (info§2.11.3.16).
      await points(page, 2);
      await rows(page).first().locator('[data-gx="pen"]').focus();
      await expect(page.getByRole('spinbutton', { name: 'Points for a right answer' })).toHaveValue(
        '2',
      );
    });

    await test.step('select point: export, Try it and Citolab', async () => {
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

    const placed: { right?: RegExpExecArray | null } = {};
    await test.step('position object: the pot by Properties, the lamp by T', async () => {
      await start(
        page,
        'Put the plant on the table and the lamp on the floor.',
        'Place an object on a picture',
        {
          name: 'room.png',
          bytes: png(600, 400, [
            [300, 220, 220, 30, BROWN],
            [0, 360, 600, 40, BROWN],
          ]),
          alt: 'A room with a table on the right',
          width: 600,
          height: 400,
        },
        false,
      );
      await shot(page, 'position-1-inserted');
      // K2: the row says once that the object is not placed yet; K3: the hint speaks of objects.
      await expect(rows(page).first()).toContainText('not placed yet');
      await expect(rows(page).first()).not.toContainText('not drawn yet');
      // H2: the first object gets its picture as a file in Properties (Choose file…).
      await rows(page).first().locator('[data-gx="pen"]').focus();
      await expect(frame(page).locator('.qe-canvas-hint')).toContainText(
        'Object 1 is not placed yet',
      );
      await page.locator('[data-ix="position-object-file"]').setInputFiles({
        name: 'pot.png',
        mimeType: 'image/png',
        buffer: png(80, 100, [[10, 10, 60, 80, GREEN]]),
      });
      await expect(page.locator('[data-control-id="graphic.position.objectSrc"]')).toHaveValue(
        /^images\/pot/,
      );
      await page.locator('[data-control-id="graphic.position.objectAlt"]').fill('A plant in a pot');
      await press(page, 'Tab');
      // The correct place of the pot: on the table, typed in Properties.
      await page.locator('[data-control-id="graphic.position.placeX"]').fill('410');
      await page.locator('[data-control-id="graphic.position.placeY"]').fill('230');
      await press(page, 'Tab');
      await expect(rows(page).first()).toContainText('within');
      await rows(page).first().locator('[data-gx="pen"]').focus();
      await expect(frame(page).locator('.qe-canvas-hint')).toContainText(
        'Object 1: its correct place is chosen',
      );
      // A second object with its own picture; T on the pen puts its place.
      await frame(page).getByRole('button', { name: 'Add object…' }).click();
      const dialog = page.getByRole('dialog');
      await page.locator('[data-control-id="graphic.dialog.file"]').setInputFiles({
        name: 'lamp.png',
        mimeType: 'image/png',
        buffer: png(40, 80, [[10, 0, 20, 80, YELLOW]]),
      });
      await page.locator('[data-control-id="graphic.dialog.alt"]').fill('A lamp');
      await dialog.getByRole('button', { name: 'Insert' }).click();
      await expect(dialog).toBeHidden();
      await expect(rows(page)).toHaveCount(2);
      await rows(page).nth(1).locator('[data-gx="pen"]').focus();
      await frame(page).getByRole('application').first().focus();
      for (let i = 0; i < 3; i += 1) await page.keyboard.press('Shift+ArrowDown');
      await press(page, 't');
      await expectFocusNotBody(page, 'placed with T');
      await expect(rows(page).nth(1)).toContainText('within');
      await shot(page, 'position-3-placed');
    });

    await test.step('position object: points per object, export, Try it', async () => {
      // K5: each object has its own points; the picture shows the sum.
      await points(page, 2, 0);
      await points(page, 3, 1);
      await rows(page).first().locator('[data-gx="pen"]').focus();
      await expect(page.getByRole('spinbutton', { name: 'Points for a right answer' })).toHaveValue(
        '2',
      );
      await expect(page.locator('[data-hint="position.total"]')).toContainText(
        'Points for this picture: 5, the sum over its 2 objects',
      );
      const xml = await xmlOf(page);
      expect(xml).toContain('<qti-position-object-stage');
      const potImg = /<img[^>]*src="images\/pot[^"]*"[^>]*>/.exec(xml)?.[0] ?? '';
      expect(potImg).toContain('width="80"');
      expect(potImg).toContain('height="100"');
      expect(xml).toMatch(
        /<qti-base-value base-type="float">2<\/qti-base-value>\s*<qti-map-response-point identifier="RESPONSE"\/>/,
      );
      expect(xml).toMatch(
        /<qti-base-value base-type="float">3<\/qti-base-value>\s*<qti-map-response-point identifier="RESPONSE_2"\/>/,
      );
      expect(xml).toMatch(/identifier="MAXSCORE"[\s\S]*?<qti-value>5<\/qti-value>/);
      expectXsdValid(xml);
      placed.right = /<qti-correct-response>\s*<qti-value>(\d+) (\d+)<\/qti-value>/.exec(xml);
      await tryOnPage(page, 5);
    });

    await test.step('position object: Try scoring takes the place by a click on the picture (K4)', async () => {
      await runCommand(page, 'Scoring');
      const pot = page.locator('[data-try-picture="RESPONSE"]');
      await expect(pot).toBeVisible();
      const area = await pot.boundingBox();
      if (!area) throw new Error('no picture in Try scoring');
      const shown = area.width / 600;
      await pot.click({ position: { x: 412 * shown, y: 231 * shown } });
      await expect(page.getByRole('textbox', { name: 'Question 1', exact: true })).toHaveValue(
        /^4\d\d 2\d\d$/,
      );
      await page.locator('[data-scoring-check]').click();
      await expect(page.locator('[data-scoring-results] .qe-sc-score')).toHaveText(/^2(\.0)?$/);
      await shot(page, 'position-3c-try-scoring');
      await page.getByRole('button', { name: 'Go to the page' }).click();
    });

    await test.step('position object: Citolab 9.6.2 gives no response (P1)', async () => {
      const right = placed.right;
      if (!right) throw new Error('no correct place');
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
      await page.mouse.move(box.x + Number(right[1]) * k, box.y + Number(right[2]) * k, {
        steps: 8,
      });
      await page.mouse.up();
      await shot(page, 'position-5-played');
      await submitted(page, 1, 0);
      await expect(attempt(page, 1)).toContainText('Nothing was answered.');
    });
  });
});
