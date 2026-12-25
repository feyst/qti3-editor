// @vitest-environment jsdom
// A new item or shared text is written in the language of the app (`xml:lang`, ASI 3.0.1
// qti-assessment-item and qti-assessment-stimulus; which language is the app's choice).
// qti-assessment-test has no xml:lang in the XSD.
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { cp, parseItem, serializeItem, type ItemDocument } from '@qti3-editor/qti-model';
import { afterEach, describe, expect, it } from 'vitest';
import { i18n } from '../i18n';
import { contentLanguage } from './contentLanguage';
import { newSharedText } from './shared/newSharedText';
import { createTestRuntime } from './testing';

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('[asi-3.0.1:qti-assessment-item/@xml:lang] the language of new content', () => {
  it.each([
    ['en', 'en-GB'],
    ['nl', 'nl-NL'],
    ['de', 'de-DE'],
    ['fr', 'fr-FR'],
    ['es', 'es-ES'],
    ['pt-BR', 'pt-BR'],
    ['zh-Hant', 'zh-Hant-TW'],
  ])('%s gives %s', (app, content) => {
    expect(contentLanguage(app)).toBe(content);
  });

  it('a new item of a Dutch teacher is nl-NL', async () => {
    await i18n.changeLanguage('nl');
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const host = document.body.appendChild(document.createElement('div'));
    runtime.controller.page.mount(id, host);
    const xml = serializeItem(runtime.controller.page.currentItem(id) as ItemDocument);
    expect(xml).toContain('xml:lang="nl-NL"');
    expect(xml).not.toContain('en-GB');
  });

  it('[info§4.3] a new shared text too, also in a package of English questions', async () => {
    await i18n.changeLanguage('de');
    const made = createTestRuntime();
    const p = cp.createPackage({ identifier: 'PKG' });
    cp.addItem(
      p,
      parseItem(
        '<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q1" title="Q" adaptive="false" time-dependent="false" xml:lang="en-GB"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>',
      ),
      { path: 'items/q1.xml' },
    );
    made.controller.disk.set(
      '/Documents/L.zip',
      zipPackage(createPackageData(cp.toPackageData(p).data.files)),
    );
    made.controller.nextPick('/Documents/L.zip');
    await made.runtime.controller.openPackage('file');
    newSharedText(made.runtime.controller);
    const files = made.runtime.controller.packageData()?.files ?? [];
    const text = files.find((f) => f.path.startsWith('stimuli/'));
    expect(text && cp.bytesToText(text.bytes)).toContain('xml:lang="de-DE"');
  });
});
