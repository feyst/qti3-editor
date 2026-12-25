import { describe, expect, it } from 'vitest';
import { loadFactor } from './helpers/load-factor';
import {
  cp,
  parseDocument,
  parseItem,
  parseStimulus,
  checkPackageSerializable,
  validatePackage,
  type QtiPackage,
  type XmlDocument,
  writePackage,
} from '../src';

/**
 * Brief stap 10, eis 6: a package of 200 items, 10 stimuli and 150 media files opens, validates and
 * saves fast enough for interactive use. Targets on the development machine: open + validate under
 * 2 s, save under 3 s. The limits asserted here are several times looser, so that the test only
 * fails at a gross regression (an accidental O(n^2), a parse per lookup) and not on a busy CI.
 */
const ITEMS = 200;
const STIMULI = 10;
const MEDIA = 150;

const itemXml = (
  n: number,
): string => `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="nl">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-assessment-stimulus-ref identifier="s${String(n % STIMULI)}" href="../stimuli/s${String(n % STIMULI)}.xml"/>
  <qti-item-body>
    <p>Question ${String(n)} <img src="../media/m${String(n % MEDIA)}.png" alt="figure"/> and <img src="../media/m${String((n * 7) % MEDIA)}.png" alt="other"/></p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-prompt>Pick one</qti-prompt>
      <qti-simple-choice identifier="A">One</qti-simple-choice>
      <qti-simple-choice identifier="B">Two</qti-simple-choice>
      <qti-simple-choice identifier="C">Three</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`;

const stimulusXml = (n: number): string =>
  `<qti-assessment-stimulus xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="s${String(n)}" title="Text ${String(n)}" xml:lang="nl"><qti-stimulus-body><p>${'Lorem ipsum dolor sit amet. '.repeat(100)}</p></qti-stimulus-body></qti-assessment-stimulus>`;

function generate(): QtiPackage {
  const pkg = cp.createPackage({ identifier: 'BIG' });
  for (let i = 0; i < MEDIA; i++) cp.addFile(pkg, `media/m${String(i)}.png`, new Uint8Array(2000));
  for (let i = 0; i < STIMULI; i++)
    cp.addStimulus(pkg, parseStimulus(stimulusXml(i)), { path: `stimuli/s${String(i)}.xml` });
  for (let i = 0; i < ITEMS; i++)
    cp.addItem(pkg, parseItem(itemXml(i)), { path: `items/q${String(i)}.xml` });
  cp.finalizePackage(pkg);
  return pkg;
}

const time = <T>(fn: () => T): [T, number] => {
  const t = performance.now();
  const r = fn();
  return [r, performance.now() - t];
};

describe('a package of 200 items, 10 stimuli and 150 media (brief stap 10, eis 6)', () => {
  it('opens, validates and saves in interactive time', () => {
    const [pkg, tBuild] = time(generate);
    const [written, tSave] = time(() => writePackage(pkg));
    const input = written.files;
    const heap0 = process.memoryUsage().heapUsed;
    const [read, tRead] = time(() => cp.readPackage(input));
    const opened = read.package as QtiPackage;
    expect(read.messages.filter((m) => m.severity !== 'info')).toEqual([]);
    const [info, tParse] = time(() => {
      const documents = new Map<string, XmlDocument>();
      for (const [path, bytes] of opened.files)
        if (path.endsWith('.xml')) documents.set(path, parseDocument(cp.bytesToText(bytes)));
      return { entries: [...opened.files.keys()], manifest: opened.manifest, documents };
    });
    const [problems, tValidate] = time(() => validatePackage(info));
    const [, tSerializable] = time(() => checkPackageSerializable(info));
    const [, tFinalize] = time(() => cp.finalizePackage(opened));
    const [, tSave2] = time(() => writePackage(opened, { pretty: true }));
    const heapMb = (process.memoryUsage().heapUsed - heap0) / 1e6;
    console.info(
      `package perf: build ${tBuild.toFixed(0)} ms, save ${tSave.toFixed(0)} ms, read ${tRead.toFixed(0)} ms, ` +
        `parse documents ${tParse.toFixed(0)} ms, validate ${tValidate.toFixed(0)} ms, serializable ${tSerializable.toFixed(0)} ms, finalize ${tFinalize.toFixed(0)} ms, ` +
        `save pretty ${tSave2.toFixed(0)} ms, heap +${heapMb.toFixed(0)} MB`,
    );
    expect(problems.size).toBe(ITEMS + STIMULI + 1);
    // Targets: open + validate < 2 s, save < 3 s. Asserted at 3x, scaled by how loaded the machine is.
    const load = loadFactor();
    expect(tRead + tParse + tValidate + tSerializable).toBeLessThan(6000 * load);
    expect(Math.max(tSave, tSave2, tFinalize)).toBeLessThan(9000 * load);
  }, 120_000);
});

describe('[impl§6.2] the metadata of every resource of a big manifest (the packing list reads it)', () => {
  it('is found without listing all resources again for each one', () => {
    const pkg = cp.createPackage({ identifier: 'BIG' });
    const count = 50;
    for (let i = 0; i < count; i++)
      cp.addItem(pkg, parseItem(itemXml(i)), { path: `items/q${String(i)}.xml` });
    const resources = cp.getResources(pkg.manifest.root);

    // Counted, not timed: how often the content of a resource is read. Listing all resources for
    // every lookup reads count × count of them.
    let reads = 0;
    for (const { element } of resources) {
      const { children } = element;
      Object.defineProperty(element, 'children', {
        get: () => {
          reads++;
          return children;
        },
      });
    }
    for (const r of resources) cp.readLomRecords(pkg, { resource: r.identifier });

    expect(reads).toBeGreaterThan(0);
    expect(reads).toBeLessThan(10 * count);
  });
});
