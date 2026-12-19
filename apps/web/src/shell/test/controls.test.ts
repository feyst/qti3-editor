// Every control of the test outline and its sheets has a stable id in the registry (`CONTROLS`),
// with the XSD path it sets, so it counts for the UI coverage and the controls checks. The ids are
// read from the sources: a test of the rendered DOM would need every sheet, dialog and selection.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CONTROLS } from '../controls';
import { editorT } from '../editorTexts';
import { TEST_CONTROLS } from './controls';

const here = dirname(fileURLToPath(import.meta.url));
const sources = readdirSync(here)
  .filter((f) => (f.endsWith('.tsx') && !f.endsWith('.test.tsx')) || f === 'outlineToolbar.ts')
  .map((f) => readFileSync(join(here, f), 'utf8'))
  .join('\n');

/** Ids in `data-control-id=`, `controlId=`, `row(` and `check(`; `${…}` parts as patterns. */
function idsInSources(): { literal: Set<string>; patterns: RegExp[] } {
  const literal = new Set<string>();
  const patterns: RegExp[] = [];
  const re =
    /(?:data-control-id=\{?|controlId[=:]\s*\{?|\brow\(|\bcheck\()\s*([`'"])([a-z][\w.${}-]*)\1/g;
  for (const m of sources.matchAll(re)) {
    const id = m[2] ?? '';
    if (id.includes('${')) {
      const body = id
        .split(/\$\{[^}]*\}/)
        .map((p) => p.replaceAll('.', '\\.'))
        .join('[\\w-]+');
      patterns.push(new RegExp(`^${body}$`));
    } else literal.add(id);
  }
  // A sheet shared with other places gets its control ids from a prefix: `idPrefix="test.css"`.
  for (const m of sources.matchAll(/\bidPrefix="([a-z][\w.]*)"/g))
    patterns.push(new RegExp(`^${(m[1] ?? '').replaceAll('.', '\\.')}\\.[\\w-]+$`));
  return { literal, patterns };
}

describe('test controls in the registry', () => {
  const { literal, patterns } = idsInSources();
  const registered = Object.keys(TEST_CONTROLS);

  it('finds the controls in the sources', () => {
    expect(literal.size).toBeGreaterThan(30);
    expect(patterns.length).toBeGreaterThan(5);
  });

  it('every literal control id of the test sheets is registered, under its XSD path', () => {
    for (const id of literal) expect(Object.keys(CONTROLS), id).toContain(id);
  });

  it('every built id (`test.session.${attr}`, …) has registered ids, and every registered id is used', () => {
    for (const p of patterns)
      expect(
        registered.some((id) => p.test(id)),
        String(p),
      ).toBe(true);
    for (const id of registered)
      expect(literal.has(id) || patterns.some((p) => p.test(id)), id).toBe(true);
  });

  it('the Variables fields of `test.var.${id}` are the ones registered', () => {
    const fields = [...sources.matchAll(/\btext\(\s*d,\s*'(\w+)'/g)].map((m) => m[1]);
    expect(fields.length).toBeGreaterThan(5);
    for (const f of fields)
      expect(registered, `test.var.${String(f)}`).toContain(`test.var.${String(f)}`);
  });

  it('labels are texts and paths are QTI elements or attributes', () => {
    for (const [id, info] of Object.entries(TEST_CONTROLS)) {
      expect(info.where, id).toBe('test');
      expect(info.xsdPath, id).toMatch(/^(qti-[a-z-]+|xi:include)(\/@[a-z-]+)?$/);
      expect(editorT(info.labelKey), id).not.toBe(info.labelKey);
    }
  });
});
