/* eslint-disable @typescript-eslint/restrict-template-expressions -- numbers in generated test XML */
import { describe, expect, it } from 'vitest';
import { parseDocument } from '../src';
import { createCheckupValidator, groupPackageProblems } from '../src';
import { loadFactor } from './helpers/load-factor';
import type { PackageInfo } from '../src/validation';
import type { XmlDocument } from '../src/xml/nodes';

const ITEMS = 500;
const STIMULI = 25;
const MEDIA = 400;
const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const MANIFEST_NS = 'xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"';

const itemXml = (n: number, broken = false): string =>
  `<qti-assessment-item ${NS} identifier="q${n}" title="Question ${n}" adaptive="false" time-dependent="false" xml:lang="nl">` +
  `<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>` +
  `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>` +
  `<qti-assessment-stimulus-ref identifier="s${n % STIMULI}" href="../stimuli/s${n % STIMULI}.xml"/>` +
  `<qti-item-body><p>Question ${n} <img src="../media/m${n % MEDIA}.png" alt="${broken ? '' : 'figure'}"/> <img src="../media/m${(n * 7) % MEDIA}.png" alt="other"/></p>` +
  `<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Pick one</qti-prompt>` +
  `<qti-simple-choice identifier="A">One</qti-simple-choice><qti-simple-choice identifier="B">Two</qti-simple-choice><qti-simple-choice identifier="C">Three</qti-simple-choice>` +
  `</qti-choice-interaction></qti-item-body>` +
  `<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/></qti-assessment-item>`;

const stimulusXml = (n: number): string =>
  `<qti-assessment-stimulus ${NS} identifier="s${n}" title="Text ${n}" xml:lang="nl"><qti-stimulus-body><p>${'Lorem ipsum dolor sit amet. '.repeat(50)}</p></qti-stimulus-body></qti-assessment-stimulus>`;

const res = (id: string, type: string, href: string, deps = ''): string =>
  `<resource identifier="${id}" type="${type}" href="${href}"><file href="${href}"/>${deps}</resource>`;

interface Source {
  entries: string[];
  xml: Map<string, string>;
}

/** 500 items that share 25 stimuli and 400 media files, a test that refers to all of them, a manifest. */
function makeSource(): Source {
  const entries = ['imsmanifest.xml'];
  const xml = new Map<string, string>();
  const resources: string[] = [];
  for (let i = 0; i < MEDIA; i++) {
    entries.push(`media/m${i}.png`);
    resources.push(
      `<resource identifier="RES-m${i}" type="webcontent" href="media/m${i}.png"><file href="media/m${i}.png"/></resource>`,
    );
  }
  for (let i = 0; i < STIMULI; i++) {
    const path = `stimuli/s${i}.xml`;
    entries.push(path);
    xml.set(path, stimulusXml(i));
    resources.push(res(`RES-s${i}`, 'imsqti_stimulus_xmlv3p0', path));
  }
  const refs: string[] = [];
  for (let n = 0; n < ITEMS; n++) {
    const path = `items/q${n}.xml`;
    entries.push(path);
    // one item in fifty has a picture that is not described yet
    xml.set(path, itemXml(n, n % 50 === 7));
    const deps = [`RES-s${n % STIMULI}`, `RES-m${n % MEDIA}`, `RES-m${(n * 7) % MEDIA}`]
      .map((d) => `<dependency identifierref="${d}"/>`)
      .join('');
    resources.push(res(`RES-q${n}`, 'imsqti_item_xmlv3p0', path, deps));
    refs.push(`<qti-assessment-item-ref identifier="r${n}" href="../${path}"/>`);
  }
  entries.push('tests/t1.xml');
  xml.set(
    'tests/t1.xml',
    `<qti-assessment-test ${NS} identifier="t1" title="T"><qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="s1" title="S" visible="true">${refs.join('')}</qti-assessment-section></qti-test-part></qti-assessment-test>`,
  );
  resources.push(res('RES-t1', 'imsqti_test_xmlv3p0', 'tests/t1.xml'));
  xml.set(
    'imsmanifest.xml',
    `<manifest ${MANIFEST_NS}><resources>${resources.join('')}</resources></manifest>`,
  );
  return { entries, xml };
}

const time = <T>(fn: () => T): [T, number] => {
  const t = performance.now();
  const r = fn();
  return [r, performance.now() - t];
};

function toPackage(
  src: Source,
  parsed: Map<string, { src: string; doc: XmlDocument }>,
): PackageInfo {
  const documents = new Map<string, XmlDocument>();
  let manifest: XmlDocument | undefined;
  for (const [path, text] of src.xml) {
    let p = parsed.get(path);
    if (p?.src !== text) {
      p = { src: text, doc: parseDocument(text) };
      parsed.set(path, p);
    }
    if (path === 'imsmanifest.xml') manifest = p.doc;
    else documents.set(path, p.doc);
  }
  return manifest
    ? { entries: src.entries, manifest, documents }
    : { entries: src.entries, documents };
}

/** Small deterministic generator, so a failing sequence can be replayed. */
function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('the Checkup of a package that is edited (ADR 0005)', () => {
  it('[info§7.6] the incremental Checkup equals a full run after every kind of edit', () => {
    // A small package, so that 40 edits stay quick; the same builders as the large one.
    const src = makeSource();
    const keep = (p: string): boolean => {
      const m = /^items\/q(\d+)\.xml$/.exec(p);
      return !m || Number(m[1]) < 30;
    };
    for (const p of [...src.xml.keys()]) if (!keep(p)) src.xml.delete(p);
    src.entries = src.entries.filter(keep);
    const parsed = new Map<string, { src: string; doc: XmlDocument }>();
    const v = createCheckupValidator();
    const next = rng(7);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)] as T;
    const edits: Array<() => void> = [
      () => {
        const n = Math.floor(next() * 30);
        src.xml.set(`items/q${n}.xml`, itemXml(n, next() < 0.5));
      },
      () => {
        const n = Math.floor(next() * STIMULI);
        src.xml.set(
          `stimuli/s${n}.xml`,
          stimulusXml(n).replace('xml:lang="nl"', next() < 0.5 ? '' : 'xml:lang="nl"'),
        );
      },
      () => {
        const path = `media/m${Math.floor(next() * MEDIA)}.png`;
        src.entries = src.entries.includes(path)
          ? src.entries.filter((e) => e !== path)
          : [...src.entries, path];
      },
      () => {
        const t = src.xml.get('tests/t1.xml') ?? '';
        src.xml.set(
          'tests/t1.xml',
          t.includes('allow-skipping')
            ? t.replace('<qti-item-session-control allow-skipping="true"/>', '')
            : t.replace(
                '<qti-assessment-section',
                '<qti-item-session-control allow-skipping="true"/><qti-assessment-section',
              ),
        );
      },
      () => {
        const m = src.xml.get('imsmanifest.xml') ?? '';
        src.xml.set(
          'imsmanifest.xml',
          m.includes('<!--x-->')
            ? m.replace('<!--x-->', '')
            : m.replace('<resources>', '<resources><!--x-->'),
        );
      },
      () => {
        const path = `items/q${Math.floor(next() * 30)}.xml`;
        if (src.xml.has(path)) {
          src.xml.delete(path);
          src.entries = src.entries.filter((e) => e !== path);
        } else {
          const n = Number(/\d+/.exec(path)?.[0]);
          src.xml.set(path, itemXml(n));
          src.entries = [...src.entries, path];
        }
      },
    ];
    expect(v.update(toPackage(src, parsed))).toEqual(
      groupPackageProblems({ package: toPackage(src, parsed) }),
    );
    for (let i = 0; i < 40; i++) {
      pick(edits)();
      const pkg = toPackage(src, parsed);
      expect(v.update(pkg), `after edit ${i}`).toEqual(groupPackageProblems({ package: pkg }));
    }
    // an unchanged package: nothing runs again
    v.update(toPackage(src, parsed));
    expect(v.lastValidated).toEqual([]);
    expect(v.lastChecked).toEqual([]);
  }, 180_000);

  it('[info§7.6] 500 items with shared stimuli and media: one edit checks the item and what reads it, not the package', () => {
    const src = makeSource();
    const parsed = new Map<string, { src: string; doc: XmlDocument }>();
    const pkg = toPackage(src, parsed);
    const [full, tFull] = time(() => groupPackageProblems({ package: pkg }));
    const v = createCheckupValidator();
    const [cold, tCold] = time(() => v.update(pkg));
    expect(cold).toEqual(full);
    expect(cold.totals.warning).toBeGreaterThan(0);
    const [, tUnchanged] = time(() => v.update(toPackage(src, parsed)));
    expect(v.lastValidated).toEqual([]);

    // One edit in one item, three times (the best of them: the machine is shared).
    const times: number[] = [];
    for (const n of [250, 251, 252]) {
      src.xml.set(`items/q${n}.xml`, itemXml(n, true));
      const edited = toPackage(src, parsed);
      const [after, t] = time(() => v.update(edited));
      times.push(t);
      // Only the item and the files that read it ran again (the test that refers to it, the manifest).
      expect(v.lastValidated).toContain(`items/q${n}.xml`);
      expect(v.lastValidated.length).toBeLessThanOrEqual(3);
      expect(v.lastChecked).toEqual([`items/q${n}.xml`]);
      expect(after).toEqual(groupPackageProblems({ package: edited }));
    }
    const tEdit = Math.min(...times);
    console.info(
      `checkup perf (500 items): full ${tFull.toFixed(0)} ms, cold incremental ${tCold.toFixed(0)} ms, unchanged ${tUnchanged.toFixed(0)} ms, one edit ${tEdit.toFixed(0)} ms`,
    );
    // The edit is a fraction of the full run in the same breath (no fixed clock: the machine is
    // shared), and the unchanged package costs next to nothing.
    const load = loadFactor();
    expect(tEdit).toBeLessThan(tFull / 3);
    expect(tUnchanged).toBeLessThan(tFull / 20);
    expect(tFull).toBeLessThan(15000 * load);
  }, 180_000);
});
