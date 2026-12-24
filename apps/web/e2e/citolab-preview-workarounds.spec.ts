import { expect, test } from './fixtures';
import { openApp, openItemXml, press } from './helpers';

/**
 * What the adapter does for the Citolab player that the player does not do itself
 * (`docs/team/citolab-10-overstap.md`, rows 8, 12 and 13). Each test fails without its workaround.
 */

/** A glossary entry: support content, shown only on request (impl§3.7.10), never as item text. */
const GLOSSARY = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="glossary1" title="Glossary" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <p>The <span data-catalog-idref="speed">average speed</span> is not the top speed.</p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Is that true?</qti-prompt>
      <qti-simple-choice identifier="A">Yes</qti-simple-choice>
      <qti-simple-choice identifier="B">No</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-catalog-info>
    <qti-catalog id="speed">
      <qti-card support="glossary-on-screen">
        <qti-html-content><p>How far you go in one hour.</p></qti-html-content>
      </qti-card>
    </qti-catalog>
  </qti-catalog-info>
</qti-assessment-item>`;

/** A text entry named by its author, a long answer and a slider named by their prompt. */
const INPUTS = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="inputs1" title="Inputs" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="T" cardinality="single" base-type="string"/>
  <qti-response-declaration identifier="E" cardinality="single" base-type="string"/>
  <qti-response-declaration identifier="S" cardinality="single" base-type="integer"/>
  <qti-item-body>
    <p>The capital of France is <qti-text-entry-interaction response-identifier="T" aria-label="Capital of France"/>.</p>
    <qti-extended-text-interaction response-identifier="E">
      <qti-prompt>Explain why.</qti-prompt>
    </qti-extended-text-interaction>
    <qti-slider-interaction response-identifier="S" lower-bound="0" upper-bound="10" step="1">
      <qti-prompt>How sure are you?</qti-prompt>
    </qti-slider-interaction>
  </qti-item-body>
</qti-assessment-item>`;

test('[info§5.29 | impl§3.7.10] Try it does not show a glossary entry as text of the question', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(page, GLOSSARY);
  await press(page, 'Control+F2');
  const player = page.locator('[data-player-state="ready"]');
  await expect(player).toBeVisible();
  await expect(player.getByText('is not the top speed')).toBeVisible();
  await expect(player).not.toContainText('How far you go in one hour.');
  await expect(player.locator('qti-catalog-info')).toHaveCount(0);
});

test('[info§7.1.5 | impl§5.1.1] Try it gives every field and the slider a name: the author’s label or the prompt', async ({
  page,
}) => {
  await openApp(page);
  await openItemXml(page, INPUTS);
  await press(page, 'Control+F2');
  const player = page.locator('[data-player-state="ready"]');
  await expect(player).toBeVisible();
  await expect(player.getByRole('textbox', { name: 'Capital of France' })).toHaveCount(1);
  await expect(player.getByRole('textbox', { name: 'Explain why.' })).toHaveCount(1);
  // The player gives the slider its role through ElementInternals; the name and the value it
  // requires are written on the element (WAI-ARIA: aria-valuenow is required for a slider).
  const slider = player.locator('qti-slider-interaction');
  await expect(slider).toHaveAttribute('aria-label', 'How sure are you?');
  await expect(slider).toHaveAttribute('aria-valuenow', '0');
  await expect(slider).toHaveAttribute('aria-valuetext', 'No value');
});
