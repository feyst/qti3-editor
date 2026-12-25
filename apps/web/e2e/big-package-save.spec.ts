/* eslint-disable @typescript-eslint/restrict-template-expressions -- numbers in generated test XML and messages */
// A package of 200 questions and 20 pictures: Save, Save all (Ctrl+S with several tabs) and Export for
// delivery each answer within a second on an idle machine (the limit here is 2 s, WebKit on a busy one is slower; a package is the file, so every save writes all of it).
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { cp, parseDocument } from '@qti3-editor/qti-model';
import { expect, test, type Page } from './fixtures';
import { openApp, press, runCommand } from './helpers';

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const PKG = '/Documents/Big.zip';
const OUT = '/Documents/Big-delivery.zip';
// Wall-clock time depends on the machine and on what else it runs. The budget of 2 s is checked in the
// slow run (E2E_SLOW=1, on a machine of its own); otherwise only that nothing got out of hand.
const LIMIT = Number(process.env.QE_BIG_LIMIT_MS ?? (process.env.E2E_SLOW ? 2000 : 15_000));

const itemXml = (n: number): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item ${NS} identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="nl"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration><qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration><qti-item-body><p>Question ${String(n)} <img src="../media/m${String(n % 20)}.png" alt="figure"/></p><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Pick one</qti-prompt><qti-simple-choice identifier="A">One</qti-simple-choice><qti-simple-choice identifier="B">Two</qti-simple-choice></qti-choice-interaction></qti-item-body><qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/></qti-assessment-item>`;

/** Bytes that do not compress, like a png or a jpg. */
function noise(n: number, seed: number): Uint8Array {
  const out = new Uint8Array(n);
  let x = seed * 2654435761 + 1;
  for (let i = 0; i < n; i++) {
    x = (x * 1664525 + 1013904223) >>> 0;
    out[i] = x >>> 24;
  }
  return out;
}

/** The package as base64: an array of millions of numbers takes ten seconds to reach the page. */
function build(): string {
  const p = cp.createPackage({ identifier: 'BIG' });
  for (let n = 0; n < 200; n++)
    cp.addItem(p, parseDocument(itemXml(n)) as never, { path: `items/q${String(n)}.xml` });
  for (let m = 0; m < 20; m++) cp.addFile(p, `media/m${String(m)}.png`, noise(200_000, m));
  cp.finalizePackage(p);
  return Buffer.from(zipPackage(createPackageData(cp.toPackageData(p).data.files))).toString(
    'base64',
  );
}

const tab = (page: Page, name: RegExp | string) => page.getByRole('tab', { name });
const pane = (page: Page) => page.locator('#qe-doc-panel .ProseMirror');

async function typeInto(page: Page, text: string): Promise<void> {
  await pane(page).click();
  await press(page, 'Control+End');
  await page.keyboard.type(text);
}

test.describe.configure({ timeout: 180_000 });

test('[impl§6.2] Save, Save all and Export for delivery of 200 questions and 20 pictures take under two seconds', async ({
  page,
}) => {
  await openApp(page);
  await page.evaluate(
    ([path, data]) => {
      const hooks = window.__qti3;
      if (!hooks) throw new Error('no hooks');
      hooks.controller.disk.set(
        path,
        Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
      );
      hooks.controller.nextPick(path);
    },
    [PKG, build()] as const,
  );
  const opened = Date.now();
  await runCommand(page, 'Open…');
  await expect(page.getByRole('treeitem').first()).toBeVisible();
  const open = Date.now() - opened;

  const names = ['Question 3', 'Question 4', 'Question 5'];
  for (const n of names)
    await page
      .getByRole('treeitem', { name: new RegExp(`${n}\\b`) })
      .first()
      .click();

  // Save: one tab has work.
  await tab(page, /Question 3\b/).click();
  await typeInto(page, ' one');
  await expect(tab(page, /Question 3.*Unsaved changes/)).toBeVisible();
  let t = Date.now();
  await press(page, 'Control+s');
  await expect(tab(page, /Question 3.*Unsaved changes/)).toHaveCount(0);
  const save = Date.now() - t;

  // Save all: three tabs have work.
  for (const n of names) {
    await tab(page, new RegExp(`${n}\\b`)).click();
    await typeInto(page, ' more');
  }
  t = Date.now();
  await press(page, 'Control+s');
  await expect(tab(page, /Unsaved changes/)).toHaveCount(0);
  const saveAll = Date.now() - t;

  // Export for delivery: the check, then the zip.
  await page.evaluate((path) => {
    window.__qti3?.controller.nextPick(path);
  }, OUT);
  t = Date.now();
  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Export for delivery…' }).click();
  await page.waitForFunction((path) => !!window.__qti3?.controller.disk.get(path), OUT, {
    polling: 'raf',
  });
  const exported = Date.now() - t;

  console.log(`MEASURE e2e open=${open} save=${save} saveAll=${saveAll} export=${exported} (ms)`);
  expect(save).toBeLessThan(LIMIT);
  expect(saveAll).toBeLessThan(LIMIT);
  expect(exported).toBeLessThan(LIMIT);
});
