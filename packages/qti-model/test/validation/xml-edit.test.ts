/**
 * ADR 0059 step 2: `checkXmlEdit`, the check of the XML text before Apply (vraag 3), with the
 * line and column of each problem (vraag 5).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  inScopeNamespaces,
  parseDocument,
  prettyXml,
  prettyXmlNodes,
  serializeXml,
} from '../../src';
import {
  checkXmlEdit,
  formatXmlEditProblem,
  invalidQtiBaseline,
  parsePath,
  resolvePath,
  validationMessagesEn,
  xmlEditMessagesEn,
  type ModelPath,
} from '../../src/validation';
import { body, choiceInt, correct, item, resp } from './builders';

const messages = { ...validationMessagesEn, ...xmlEditMessagesEn };
const L = 'xml:lang="en"';
const base = (bodyInner: string): string =>
  item(resp('RESPONSE', 'single', 'identifier', correct('A')) + body(bodyInner), L);
const current = parseDocument(base(`<p>Question</p>${choiceInt('max-choices="1"')}`));
const text = prettyXml(current);
const path = (s: string): ModelPath => parsePath(s) as ModelPath;
const INTERACTION = path('/qti-assessment-item[1]/qti-item-body[1]/qti-choice-interaction[1]');
const PARAGRAPH = path('/qti-assessment-item[1]/qti-item-body[1]/p[1]');

/** Line (1-based) of the first occurrence of `needle` in `t`. */
const lineOf = (t: string, needle: string): number =>
  t.slice(0, t.indexOf(needle)).split('\n').length;

describe('checkXmlEdit on the whole document', () => {
  it('[ADR 0059 | cp-3.0.1:imscp:dependency] finds a place it reports nothing about, for Show in XML view of a package rule', () => {
    const r = checkXmlEdit(current, text, { locate: { ...INTERACTION, attribute: 'max-choices' } });
    expect(r.located).toBeDefined();
    expect(text.slice(r.located?.from, r.located?.to)).toBe('max-choices="1"');
    const tag = checkXmlEdit(current, text, { locate: PARAGRAPH });
    expect(text.slice(tag.located?.from, tag.located?.to)).toBe('<p');
    const gone = checkXmlEdit(current, text, {
      locate: path('/qti-assessment-item[1]/qti-item-body[1]/p[9]'),
    });
    expect(gone.located).toBeUndefined();
  });
  it('[ADR 0059] applies nothing when nothing changed', () => {
    const r = checkXmlEdit(current, text);
    expect(r.unchanged).toBe(true);
    expect(r.doc).toBe(current);
    expect(r.canApply).toBe(true);
    expect(r.problems.filter((p) => p.blocking)).toEqual([]);
  });

  it('[ADR 0059 | XML 1.0 §2.1] blocks text that is not well-formed, at its line and column', () => {
    const broken = text.replace('<p>Question</p>', '<p>Question</b>');
    const r = checkXmlEdit(current, broken);
    expect(r.canApply).toBe(false);
    expect(r.doc).toBeUndefined();
    const [p] = r.problems;
    expect(p).toMatchObject({
      blocking: true,
      messageKey: 'xmlEdit.parse.mismatched-end-tag',
      line: lineOf(broken, '</b>'),
    });
    expect(p && formatXmlEditProblem(p, messages)).toMatch(
      /^Line \d+, column \d+: The end tag <\/b> does not match <p>\.$/,
    );
    expect(p && broken.slice(p.from, p.to)).toBe('<');
  });

  it('[ADR 0059 | info§5.30] blocks a new XSD error and points at the attribute', () => {
    const bad = text.replace('max-choices="1"', 'max-choices="many"');
    expect(bad).not.toBe(text);
    const r = checkXmlEdit(current, bad);
    expect(r.canApply).toBe(false);
    const xsd = r.problems.find((p) => p.problem?.ruleId === 'XSD');
    expect(xsd).toMatchObject({ blocking: true, line: lineOf(bad, 'max-choices="many"') });
    expect(xsd && bad.slice(xsd.from, xsd.to)).toBe('max-choices="many"');
  });

  it('[ADR 0059 | info§4.1] blocks another root element', () => {
    const other = text.replaceAll('qti-assessment-item', 'qti-assessment-stimulus');
    const r = checkXmlEdit(current, other);
    expect(r.canApply).toBe(false);
    expect(r.problems[0]).toMatchObject({
      messageKey: 'xmlEdit.root-changed',
      blocking: true,
      line: lineOf(other, '<qti-assessment-stimulus'),
      column: 1,
    });
  });

  it('[ADR 0059 | ADR 0022 | info§5.35] allows a rule problem: it is an ordinary problem', () => {
    // Without a correct response: AUTH-01 (warning), XSD-valid.
    const noKey = text.replace(/\s*<qti-correct-response>[\s\S]*?<\/qti-correct-response>/, '');
    const r = checkXmlEdit(current, noKey);
    expect(r.canApply).toBe(true);
    expect(r.unchanged).toBe(false);
    expect(r.problems.some((p) => p.problem?.ruleId === 'AUTH-01' && !p.blocking)).toBe(true);
  });

  it('[ADR 0059 | info§5.115] allows a rule error that is XSD-valid, such as an undeclared response', () => {
    const undeclared = text.replace(
      'response-identifier="RESPONSE"',
      'response-identifier="OTHER"',
    );
    const r = checkXmlEdit(current, undeclared);
    expect(r.canApply).toBe(true);
    const p = r.problems.find((x) => x.problem?.ruleId === 'BIND-01');
    expect(p).toMatchObject({
      blocking: false,
      line: lineOf(undeclared, 'response-identifier="OTHER"'),
    });
  });

  it('[ADR 0059 | info§5.2.6] blocks a dangling reference: XSD-invalid, said by the rule IDREF-01', () => {
    const dangling = text.replace('<p>Question</p>', '<p aria-labelledby="nowhere">Question</p>');
    const r = checkXmlEdit(current, dangling);
    expect(r.canApply).toBe(false);
    expect(r.problems[0]).toMatchObject({
      messageKey: 'validation.IDREF-01.dangling',
      blocking: true,
      line: lineOf(dangling, 'aria-labelledby'),
    });
  });

  it('[ADR 0059 | ADR 0013] does not block on what was already invalid when the item arrived', () => {
    const arrived = parseDocument(base(`<p zz-unknown="1">Question</p>${choiceInt()}`));
    const baseline = invalidQtiBaseline(arrived);
    const edited = prettyXml(arrived).replace('Question', 'Changed question');
    const r = checkXmlEdit(arrived, edited, { baseline });
    expect(r.canApply).toBe(true);
    // The unknown attribute (XSD-invalid, said by EXT-01) came in with the file.
    const inherited = r.problems.find((p) => p.problem?.ruleId === 'EXT-01');
    expect(inherited).toMatchObject({ blocking: false, line: lineOf(edited, 'zz-unknown') });
    // And the invalid part keeps its original form.
    const out = serializeXml(r.doc ?? arrived);
    expect(out).toContain('zz-unknown="1"');
  });

  it('[ADR 0059 | info§5.115] renames a response identifier everywhere in one edit', () => {
    const renamed = text.replaceAll('RESPONSE', 'ANSWER');
    const r = checkXmlEdit(current, renamed);
    expect(r.canApply).toBe(true);
    expect(r.problems.filter((p) => p.severity === 'error')).toEqual([]);
    expect(serializeXml(r.doc ?? current)).toContain('response-identifier="ANSWER"');
  });
});

describe('checkXmlEdit for Edit XML of selection', () => {
  const interaction = resolvePath(current, INTERACTION);
  const bodyEl = resolvePath(current, path('/qti-assessment-item[1]/qti-item-body[1]'));
  if (!interaction || !bodyEl) throw new Error('fixture');
  const scope = inScopeNamespaces(current.root, interaction);
  const shown = prettyXmlNodes([interaction], { parent: bodyEl, ...(scope ? { scope } : {}) });

  it('[ADR 0059] applies nothing when the fragment did not change', () => {
    const r = checkXmlEdit(current, shown, { target: INTERACTION });
    expect(r.doc).toBe(current);
    expect(r.unchanged).toBe(true);
  });

  it('[ADR 0059 | info§5.30] gives lines counted in the fragment', () => {
    const bad = shown.replace('max-choices="1"', 'max-choices="-x"');
    const r = checkXmlEdit(current, bad, { target: INTERACTION });
    expect(r.canApply).toBe(false);
    expect(r.problems[0]).toMatchObject({ blocking: true, line: 1 });
    expect(bad.slice(r.problems[0]?.from, r.problems[0]?.to)).toBe('max-choices="-x"');
  });

  it('[ADR 0059 | info§5.30] changes the element and keeps the rest of the document', () => {
    const r = checkXmlEdit(current, shown.replace('max-choices="1"', 'max-choices="2"'), {
      target: INTERACTION,
    });
    expect(r.canApply).toBe(true);
    const doc = r.doc ?? current;
    expect(doc.root.children[0]).toBe(current.root.children[0]);
    expect(resolvePath(doc, INTERACTION)?.attributes['max-choices']).toBe('2');
  });

  it('[ADR 0059 | info§5.79] blocks a fragment that does not fit in its parent, at its start', () => {
    const r = checkXmlEdit(current, '<qti-value>x</qti-value>', { target: PARAGRAPH });
    expect(r.canApply).toBe(false);
    const p = r.problems.find((x) => x.blocking);
    expect(p).toMatchObject({ line: 1, column: 1 });
  });

  it('[ADR 0059] removes the element when the text is empty', () => {
    const r = checkXmlEdit(current, '', { target: PARAGRAPH });
    expect(r.canApply).toBe(true);
    expect(resolvePath(r.doc ?? current, PARAGRAPH)).toBeUndefined();
  });

  it('[ADR 0059] does not list problems elsewhere that the edit did not make', () => {
    const arrived = parseDocument(base(`<p zz-unknown="1">Question</p>${choiceInt()}`));
    const el = resolvePath(arrived, INTERACTION) ?? interaction;
    const frag = prettyXmlNodes([el], {
      parent: resolvePath(arrived, path('/qti-assessment-item[1]/qti-item-body[1]')) ?? bodyEl,
      scope: inScopeNamespaces(arrived.root, el) ?? new Map(),
    });
    const r = checkXmlEdit(arrived, frag, { target: INTERACTION });
    expect(r.problems).toEqual([]);
  });

  it('[ADR 0059] says so when the target is gone or is the root', () => {
    expect(
      checkXmlEdit(current, '<p/>', {
        target: path('/qti-assessment-item[1]/qti-item-body[1]/p[9]'),
      }).problems[0]?.messageKey,
    ).toBe('xmlEdit.target-gone');
    expect(
      checkXmlEdit(current, '<p/>', { target: path('/qti-assessment-item[1]') }).problems[0]
        ?.messageKey,
    ).toBe('xmlEdit.target-root');
  });
});

describe('xmlEditMessagesEn', () => {
  it('[ADR 0059] has a text for every code of the parser', () => {
    const src = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '../../src/xml/parse.ts'),
      'utf8',
    );
    const codes = [...new Set([...src.matchAll(/'xml\.([a-z-]+)'/g)].map((m) => m[1] ?? ''))];
    expect(codes.length).toBeGreaterThan(20);
    for (const c of codes) expect(xmlEditMessagesEn, c).toHaveProperty([`xmlEdit.parse.${c}`]);
  });
});
