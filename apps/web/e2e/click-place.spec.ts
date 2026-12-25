// WCAG 2.2 SC 2.5.7 (audit F8): in Try it the graphic kinds are answered with single clicks. Gap
// match and the graphic one go through click-place.ts; graphic associate is the player's own.
import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { expect, test, type Page } from './fixtures';
import { openApp, openItemXml, press } from './helpers';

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

const ITEMS = new URL(
  '../../../spec/examples/qti-examples/qtiv3-examples/packaging/items/',
  import.meta.url,
);

/** The example item, with a picture of its own size in place of every file it names. */
function example(file: string): string {
  return readFileSync(new URL(file, ITEMS), 'utf8').replace(
    /data="images\/[^"]*"([^>]*?)width="(\d+)" height="(\d+)"/g,
    (_, between: string, w: string, h: string) =>
      `data="data:image/png;base64,${png(Number(w), Number(h), []).toString('base64')}"${between}width="${w}" height="${h}"`,
  );
}

async function tryIt(page: Page, file: string): Promise<void> {
  await openApp(page);
  await openItemXml(page, example(file));
  await press(page, 'Control+F2');
}

const response = (page: Page, interaction: string) =>
  page
    .locator(`.qe-player-host ${interaction}`)
    .evaluate((el) => String((el as unknown as { value: unknown }).value));

test('graphic gap match: click a label, then the place; click it there to take it back', async ({
  page,
}) => {
  await tryIt(page, 'graphic_gap_match.xml');
  const host = page.locator('.qe-player-host');
  const label = host.locator('qti-gap-img[identifier="GLA"]').first();
  const place = host.locator('qti-associable-hotspot[identifier="A"]');
  const held = host.locator('[data-qe-held]');
  await label.click();
  await expect(held).toHaveCount(1);
  await place.click();
  await expect.poll(() => response(page, 'qti-graphic-gap-match-interaction')).toContain('GLA A');
  await place.locator('qti-gap-img').click();
  await expect(held).toHaveCount(1);
  await expect
    .poll(() => response(page, 'qti-graphic-gap-match-interaction'))
    .not.toContain('GLA A');
  await host.locator('qti-associable-hotspot[identifier="B"]').click();
  await expect.poll(() => response(page, 'qti-graphic-gap-match-interaction')).toContain('GLA B');
});

test('graphic associate: click two areas', async ({ page }) => {
  await tryIt(page, 'graphic_associate.xml');
  const host = page.locator('.qe-player-host');
  await host.locator('qti-associable-hotspot[identifier="C"]').click();
  await host.locator('qti-associable-hotspot[identifier="B"]').click();
  await expect.poll(() => response(page, 'qti-graphic-associate-interaction')).toMatch(/C B|B C/);
});
