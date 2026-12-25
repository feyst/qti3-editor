// Step 28 of the desktop walkthrough (2026-12-25, H): an item opened as one .xml shows the pictures
// next to it. The dialog allows only the .xml; read_beside reads the pictures it names below its
// folder (ADR 0004, addendum 2026-12-25). Without that the page showed empty pictures and Problems
// said they were "not next to this file", while they were.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assert, step } from './harness.mjs';
import { bodyText, pollPage } from './app.mjs';

// A 1×1 PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="loose" title="Loose leaf" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <p><img src="images/leaf.png" alt="A leaf" width="20" height="20"/></p>
    <p>Which colour is the leaf?</p>
  </qti-item-body>
</qti-assessment-item>
`;

/** The pictures on the page: alt, whether it loaded, and the start of its address. */
const pictures = `
  return [...document.querySelectorAll('[role="document"] img')].map((img) => ({
    alt: img.getAttribute('alt'),
    loaded: img.complete && img.naturalWidth > 0,
    src: (img.getAttribute('src') ?? '').slice(0, 30),
  }));
`;

export const loosePicturesScenarios = {
  async 'loose-pictures'(h) {
    const folder = join(h.docs, 'Loose items');
    mkdirSync(join(folder, 'images'), { recursive: true });
    writeFileSync(join(folder, 'leaf.xml'), ITEM);
    writeFileSync(join(folder, 'images/leaf.png'), PNG);
    const session = await h.session();
    await h.chooseFile(() => session.chord(['Ctrl'], 'o'), join(folder, 'leaf.xml'));
    let seen = [];
    await pollPage(session, 'the picture next to the file on the page', 20_000, async () => {
      seen = await session.script(pictures);
      return seen.some((p) => p.loaded && p.src.startsWith('blob:'));
    }).catch((error) => {
      throw new Error(`${error.message}\nPictures: ${JSON.stringify(seen)}`);
    });
    step('the page shows the picture that is next to the loose file');
    const text = (await bodyText(session)).replace(/\s+/g, ' ');
    assert(
      !/not next to this file|cannot look next to/.test(text),
      `the page says: ${text.slice(-300)}`,
    );
    step('no note says the picture is missing');
    await session.close();
  },
};
