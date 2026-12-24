// H1 of the desktop walkthrough: Try the test plays the test in the real app. qti-test fetches its
// items from blob: addresses (connect-src blob:), a picture comes as a blob: address (img-src) and a
// picture as `object` is shown as an img (object-src 'none'); see ADR 0071, the policy of the app window. The web
// e2e `desktop-csp.spec.ts` runs the same policy in the browsers; this is the real webview.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assert, poll, step } from './harness.mjs';
import { pollPage, runCommand } from './app.mjs';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
// A 1×1 PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const item = (id, picture) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="Question ${id.toUpperCase()}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <p>${picture}</p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Which colour is the leaf ${id.toUpperCase()}?</qti-prompt>
      <qti-simple-choice identifier="A">Green</qti-simple-choice>
      <qti-simple-choice identifier="B">Blue</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="leaves" title="Leaves">
  <qti-test-part identifier="p1" navigation-mode="nonlinear" submission-mode="simultaneous">
    <qti-assessment-section identifier="S1" title="Leaves" visible="true">
      <qti-assessment-item-ref identifier="a" href="../items/a.xml"/>
      <qti-assessment-item-ref identifier="b" href="../items/b.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>
`;
const MANIFEST = `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion></metadata><organizations/><resources>
<resource identifier="R-test" type="imsqti_test_xmlv3p0" href="tests/leaves.xml"><file href="tests/leaves.xml"/><dependency identifierref="R-a"/><dependency identifierref="R-b"/></resource>
<resource identifier="R-a" type="imsqti_item_xmlv3p0" href="items/a.xml"><file href="items/a.xml"/><file href="media/leaf.png"/></resource>
<resource identifier="R-b" type="imsqti_item_xmlv3p0" href="items/b.xml"><file href="items/b.xml"/><file href="media/leaf.png"/></resource>
</resources></manifest>`;

/** Text and the picture with alt `alt` of the player, also in shadow roots (the Citolab elements use them). */
const player = (alt) => `
  const deep = (root, out) => {
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) deep(el.shadowRoot, out);
      out.push(el);
    }
    return out;
  };
  const player = document.querySelector('[data-test-player]');
  const all = player ? deep(player, []) : [];
  const text = all.map((el) => (el.childElementCount === 0 ? el.textContent : '')).join(' ');
  const img = all.find((el) => el.tagName === 'IMG' && el.getAttribute('alt') === ${JSON.stringify(alt)});
  return { text, img: img ? img.complete && img.naturalWidth > 0 : null, csp: window.__csp };
`;

export const testPreviewScenarios = {
  async 'test-preview'(h) {
    const pack = join(h.docs, 'Leaves');
    mkdirSync(join(pack, 'tests'), { recursive: true });
    mkdirSync(join(pack, 'items'), { recursive: true });
    mkdirSync(join(pack, 'media'), { recursive: true });
    writeFileSync(join(pack, 'imsmanifest.xml'), MANIFEST);
    writeFileSync(join(pack, 'tests/leaves.xml'), TEST);
    writeFileSync(
      join(pack, 'items/a.xml'),
      item('a', '<img src="../media/leaf.png" alt="A leaf" width="20"/>'),
    );
    writeFileSync(
      join(pack, 'items/b.xml'),
      item('b', '<object data="../media/leaf.png" type="image/png">Leaf B</object>'),
    );
    writeFileSync(join(pack, 'media/leaf.png'), PNG);

    const session = await h.session();
    await h.chooseFile(() => runCommand(session, 'Open package folder'), pack, { folder: true });
    const test = await poll('the test in the package tree', 30_000, () =>
      session.findByText('[role="treeitem"]', '^Leaves$'),
    );
    await session.click(test);
    await session.press('Enter');
    await session.waitFor('[role="treegrid"]', 30_000);
    step('opened a package folder with a test of two questions');

    await session.chord(['Ctrl'], '\uE032'); // Ctrl+F2: Try the test
    const where = await pollPage(session, 'Question 1 of 2', 60_000, async () => {
      const el = await session.findByText('[data-test-where]', 'Question 1 of 2');
      return el ? session.text(el) : null;
    });
    step(`Try the test plays: ${where.replace(/\s+/g, ' ')}`);
    let seen = null;
    try {
      await poll('the question and its picture', 30_000, async () => {
        seen = await session.script(player('A leaf'));
        return seen.text.includes('Which colour is the leaf A?') && seen.img === true;
      });
    } catch (error) {
      throw new Error(`${error.message}; the player showed ${JSON.stringify(seen)}`);
    }
    step('question 1 shows its text and its picture (img from a blob: address)');

    const next = await session.waitForText('nav button', '^Question 2$');
    await session.click(next);
    await pollPage(session, 'Question 2 of 2', 30_000, () =>
      session.findByText('[data-test-where]', 'Question 2 of 2'),
    );
    try {
      await poll('the text of question 2', 30_000, async () => {
        seen = await session.script(player('Leaf B'));
        return seen.text.includes('Which colour is the leaf B?') && seen.img === true;
      });
    } catch (error) {
      throw new Error(`${error.message}; the player showed ${JSON.stringify(seen)}`);
    }
    step('question 2 shows its picture as object, as an img (object-src stays none)');

    const violations = await session.script('return window.__csp');
    assert(
      violations.length === 0,
      `CSP violations or errors in the page: ${violations.join(' | ')}`,
    );
    step('no Content-Security-Policy violation in the page');
    await session.close();
  },
};
