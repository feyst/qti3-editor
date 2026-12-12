/* eslint-disable @typescript-eslint/restrict-template-expressions -- numbers in generated test XML */
import { describe, expect, it } from 'vitest';
import { parseDocument } from '../../src';
import type { XmlDocument } from '../../src/xml/nodes';
import { loadFactor } from '../helpers/load-factor';
import { createPackageValidator, validatePackage } from '../../src/validation';
import type { PackageInfo } from '../../src/validation';
import { body, choiceInt, correct, item, outc, resp, stimulus, test } from './builders';

const MANIFEST_NS = 'xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"';
const res = (id: string, type: string, href: string, deps = ''): string =>
  `<resource identifier="${id}" type="${type}" href="${href}"><file href="${href}"/>${deps}</resource>`;

const itemXml = (n: number, extra = '', title = `Item ${n}`): string =>
  item(
    resp('RESPONSE', 'single', 'identifier', correct('A')) +
      outc() +
      body(
        `<p>Question ${n}</p><img src="img/${n}.png" alt="picture ${n}"/>` + choiceInt() + extra,
      ),
    `xml:lang="en"`,
  ).replace('title="T"', `title="${title}"`);

interface Files {
  entries: string[];
  xml: Map<string, string>;
}

function makePackage(count: number): Files {
  const entries = ['imsmanifest.xml', 'stim/s1.xml'];
  const xml = new Map<string, string>();
  const resources: string[] = [res('RES-s1', 'imsqti_stimulus_xmlv3p0', 'stim/s1.xml')];
  xml.set(
    'stim/s1.xml',
    stimulus('<p>Shared text</p>').replace(
      '<qti-assessment-stimulus ',
      '<qti-assessment-stimulus xml:lang="en" ',
    ),
  );
  const refs: string[] = [];
  for (let n = 1; n <= count; n++) {
    const path = `items/i${n}.xml`;
    entries.push(path, `img/${n}.png`);
    xml.set(path, itemXml(n));
    resources.push(
      res(`RES-i${n}`, 'imsqti_item_xmlv3p0', path, `<dependency identifierref="RES-img${n}"/>`),
      `<resource identifier="RES-img${n}" type="webcontent" href="img/${n}.png"><file href="img/${n}.png"/></resource>`,
    );
    refs.push(`<qti-assessment-item-ref identifier="r${n}" href="../${path}"/>`);
  }
  entries.push('tests/t1.xml');
  xml.set(
    'tests/t1.xml',
    test(
      `<qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="s1" title="S" visible="true">${refs.join('')}</qti-assessment-section></qti-test-part>`,
    ),
  );
  resources.push(res('RES-t1', 'imsqti_test_xmlv3p0', 'tests/t1.xml'));
  xml.set(
    'imsmanifest.xml',
    `<manifest ${MANIFEST_NS}><resources>${resources.join('')}</resources></manifest>`,
  );
  return { entries, xml };
}

type Parsed = Map<string, { src: string; doc: XmlDocument }>;

/** Builds a package, reusing the parsed object of every document whose XML did not change. */
function toPackage(
  files: Files,
  parsed: Map<string, { src: string; doc: XmlDocument }>,
): PackageInfo {
  const documents = new Map<string, XmlDocument>();
  let manifest: XmlDocument | undefined;
  for (const [path, src] of files.xml) {
    let p = parsed.get(path);
    if (p?.src !== src) {
      p = { src, doc: parseDocument(src) };
      parsed.set(path, p);
    }
    if (path === 'imsmanifest.xml') manifest = p.doc;
    else documents.set(path, p.doc);
  }
  return manifest
    ? { entries: files.entries, manifest, documents }
    : { entries: files.entries, documents };
}

/** Small deterministic generator, so a failing sequence can be replayed. */
function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('incremental package validation equals validatePackage', () => {
  it('[info§7.6] gives the same result on the first run and on an unchanged package', () => {
    const files = makePackage(12);
    const parsed: Parsed = new Map();
    const v = createPackageValidator();
    const pkg = toPackage(files, parsed);
    expect(v.update(pkg)).toEqual(validatePackage(pkg));
    expect(v.lastValidated.length).toBe(15);
    expect(v.update(toPackage(files, parsed))).toEqual(validatePackage(pkg));
    expect(v.lastValidated).toEqual([]);
  });

  it('re-validates only the edited item when nothing else reads it', () => {
    const files = makePackage(12);
    const parsed: Parsed = new Map();
    const v = createPackageValidator();
    v.update(toPackage(files, parsed));
    files.xml.set('items/i3.xml', itemXml(3, '', 'Renamed'));
    const pkg = toPackage(files, parsed);
    expect(v.update(pkg)).toEqual(validatePackage(pkg));
    // The item itself, its test (reads the item) and the manifest (reads all documents).
    expect([...v.lastValidated].sort()).toEqual(
      ['imsmanifest.xml', 'items/i3.xml', 'tests/t1.xml'].sort(),
    );
  });

  it('follows a file that appears or disappears', () => {
    const files = makePackage(6);
    const parsed: Parsed = new Map();
    const v = createPackageValidator();
    v.update(toPackage(files, parsed));
    files.entries = files.entries.filter((e) => e !== 'img/2.png');
    let pkg = toPackage(files, parsed);
    expect(v.update(pkg)).toEqual(validatePackage(pkg));
    expect(v.lastValidated).toContain('imsmanifest.xml');
    files.entries = [...files.entries, 'img/2.png'];
    pkg = toPackage(files, parsed);
    expect(v.update(pkg)).toEqual(validatePackage(pkg));
    expect(v.lastValidated).toContain('imsmanifest.xml');
  });

  it('survives a random sequence of edits to documents, manifest, files and references', () => {
    const rand = rng(20261204);
    const files = makePackage(15);
    const parsed: Parsed = new Map();
    const v = createPackageValidator();
    for (let step = 0; step < 120; step++) {
      const n = 1 + Math.floor(rand() * 15);
      const path = `items/i${n}.xml`;
      const manifest = files.xml.get('imsmanifest.xml') ?? '';
      switch (Math.floor(rand() * 9)) {
        case 0:
          files.xml.set(path, itemXml(n, '', `Title ${step}`));
          break;
        case 1: // breaks the item: no alt text
          files.xml.set(path, itemXml(n).replace(/ alt="[^"]*"/, ''));
          break;
        case 2: // stimulus ref to a present, a missing or a wrong file
          files.xml.set(
            path,
            itemXml(
              n,
              `<qti-assessment-stimulus-ref identifier="st" href="${['../stim/s1.xml', '../stim/gone.xml', `../items/i${(n % 15) + 1}.xml`][Math.floor(rand() * 3)] ?? ''}"/>`,
            ),
          );
          break;
        case 3:
          files.entries = files.entries.filter((e) => e !== `img/${n}.png`);
          break;
        case 4:
          if (!files.entries.includes(`img/${n}.png`)) files.entries.push(`img/${n}.png`);
          break;
        case 5: // resource disappears from the manifest
          files.xml.set(
            'imsmanifest.xml',
            manifest.replace(new RegExp(`<resource identifier="RES-i${n}"[^]*?</resource>`), ''),
          );
          break;
        case 6: // dependency to a resource that is not there
          files.xml.set(
            'imsmanifest.xml',
            manifest.replace(`identifierref="RES-img${n}"`, 'identifierref="RES-nowhere"'),
          );
          break;
        case 7: // the whole manifest is repaired from scratch
          files.xml.set('imsmanifest.xml', makePackage(15).xml.get('imsmanifest.xml') ?? '');
          break;
        default: // a document leaves and returns
          if (files.xml.has(path)) files.xml.delete(path);
          else files.xml.set(path, itemXml(n));
      }
      const pkg = toPackage(files, parsed);
      expect(v.update(pkg), `step ${step}`).toEqual(validatePackage(pkg));
    }
  });
});

describe('incremental package validation speed', () => {
  it('re-validates one item in a package of 200 in under 100 ms (scaled by machine load)', () => {
    const files = makePackage(200);
    const parsed: Parsed = new Map();
    const v = createPackageValidator();
    const first = performance.now();
    v.update(toPackage(files, parsed));
    const cold = performance.now() - first;
    const times: number[] = [];
    for (let i = 0; i < 9; i++) {
      files.xml.set('items/i77.xml', itemXml(77, '', `Edit ${i}`));
      const pkg = toPackage(files, parsed);
      const t = performance.now();
      v.update(pkg);
      times.push(performance.now() - t);
    }
    times.sort((a, b) => a - b);
    const median = times[4] ?? Infinity;
    process.stdout.write(
      `\nincremental: cold ${cold.toFixed(0)} ms, one item of 200: median ${median.toFixed(1)} ms, max ${(times[8] ?? 0).toFixed(1)} ms\n`,
    );
    // The target is 100 ms on an idle machine (the fastest of nine runs; the median is reported
    // above). The budget grows with how loaded the machine is right now (`loadFactor`), measured
    // with a fixed piece of work in the same run; a ratio against the whole validation does not
    // hold, because under load the two do not slow down equally (GC, cache misses).
    const load = loadFactor();
    expect(times[0] ?? Infinity).toBeLessThan(100 * load);
    const pkg = toPackage(files, parsed);
    expect(v.update(pkg)).toEqual(validatePackage(pkg));
  });
});

describe('incremental package validation at the level of the rule', () => {
  it('[info§7.6] an edit to one item re-runs only the rules of the test and manifest that read it', () => {
    const files = makePackage(50);
    const parsed: Parsed = new Map();
    const v = createPackageValidator();
    v.update(toPackage(files, parsed));
    const ruleCount = v.lastRuleRuns.length;
    files.xml.set('items/i3.xml', itemXml(3, '', 'Renamed'));
    const pkg = toPackage(files, parsed);
    // The same problems as a full run, document by document.
    expect(v.update(pkg)).toEqual(validatePackage(pkg));
    const ran = (path: string): string[] =>
      v.lastRuleRuns.filter((r) => r.startsWith(`${path}#`)).map((r) => r.split('#')[1] ?? '');
    const own = ran('items/i3.xml');
    expect(own.length).toBeGreaterThan(0);
    // Most rules of the test and the manifest read nothing from the edited item.
    expect(ran('tests/t1.xml').length).toBeLessThan(own.length);
    expect(ran('imsmanifest.xml').length).toBeLessThan(own.length);
    expect(v.lastRuleRuns.length).toBeLessThan(ruleCount / 10);
    // No rule ran a second time on a document that did not change.
    expect(v.lastRuleRuns.filter((r) => r.startsWith('items/i4.xml#'))).toEqual([]);
  });

  it('a package of 50 items: what one item edit costs', () => {
    const files = makePackage(50);
    const parsed: Parsed = new Map();
    const v = createPackageValidator();
    v.update(toPackage(files, parsed));
    const times: number[] = [];
    let runs = 0;
    for (let i = 0; i < 9; i++) {
      files.xml.set('items/i17.xml', itemXml(17, '', `Edit ${i}`));
      const pkg = toPackage(files, parsed);
      const t = performance.now();
      v.update(pkg);
      times.push(performance.now() - t);
      runs = v.lastRuleRuns.length;
    }
    times.sort((a, b) => a - b);
    process.stdout.write(
      `\nincremental 50 items, one edit: median ${(times[4] ?? 0).toFixed(1)} ms, min ${(times[0] ?? 0).toFixed(1)} ms, rule runs ${runs}\n`,
    );
    expect(runs).toBeGreaterThan(0);
  });
});
