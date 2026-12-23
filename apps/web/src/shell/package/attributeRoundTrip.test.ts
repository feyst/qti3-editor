// @vitest-environment jsdom
import { createPackageData, textFile } from '@qti3-editor/platform';
import {
  attributeRoundTripCases,
  runAttributeRoundTrip,
} from '../../../../../packages/conformance/src/attribute-roundtrip';
import { createTestRuntime } from '../testing';

/**
 * Layer 2 of 06-teststrategie through the editor, for content packaging and metadata: the manifest
 * is opened by the package controller (`showPackage`, as Open does after reading the file), the
 * author changes nothing, and the files a save of the package writes (`deliveryData`: the open tabs
 * written into the package, the labels following the titles) are read back. Every attribute the XSD
 * allows on a manifest element must come back with its value.
 *
 * Files the manifest names are made empty, so the package check has nothing to prune for want of a
 * file. Rows whose document is not a manifest are not read here (the matrix shows them apart).
 */
function savePackage(xml: string): string {
  const { runtime } = createTestRuntime();
  const hrefs = [...xml.matchAll(/\bhref="([^"#?]+)"/g)].map((m) => m[1] ?? '');
  const files = [
    textFile('imsmanifest.xml', xml),
    ...[...new Set(hrefs)]
      .filter((h) => h !== '' && !/^[a-z]+:/i.test(h) && h !== 'imsmanifest.xml')
      .map((h) => textFile(decodeURI(h), '')),
  ];
  const document = runtime.context.platform.storage.create('round-trip.zip');
  runtime.controller.showPackage({ document, data: createPackageData(files) }, { list: true });
  runtime.controller.openPackageList();
  const saved = runtime.controller.deliveryData();
  const manifest = saved?.files.find((f) => f.path === 'imsmanifest.xml');
  return new TextDecoder().decode(manifest?.bytes ?? new Uint8Array());
}

runAttributeRoundTrip(attributeRoundTripCases('packaging-metadata'), {
  via: 'editor-package',
  roundTrip: savePackage,
});
