import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  COMPLEX_TYPES,
  ELEMENTS,
  INTERACTION_ELEMENTS,
  PARTICLES,
  QTI_ASI_NAMESPACE,
  typeChain,
} from '../src';
import { repoRoot } from './helpers/examples';

const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('generated schema tables (imsqti_asiv3p0p1_v1p0.xsd)', () => {
  it('is up to date with the XSD', () => {
    expect(() =>
      execFileSync('node', [join(pkgRoot, 'scripts/generate.ts'), '--check'], {
        encoding: 'utf8',
        stdio: 'pipe',
      }),
    ).not.toThrow();
  });

  it('[info§2.3.3] has MathML tables that are up to date with the MathML 3 XSD', () => {
    expect(() =>
      execFileSync('node', [join(pkgRoot, 'scripts/generate-mathml.ts'), '--check'], {
        encoding: 'utf8',
        stdio: 'pipe',
      }),
    ).not.toThrow();
  });

  it('knows the 22 interactions (info§5 interactions)', () => {
    expect(INTERACTION_ELEMENTS).toHaveLength(22);
    for (const name of INTERACTION_ELEMENTS) expect(ELEMENTS[name].types.length).toBeGreaterThan(0);
  });

  it('knows required attributes through the type chain', () => {
    const required = (el: keyof typeof ELEMENTS): string[] =>
      ELEMENTS[el].types.flatMap((t) =>
        typeChain(t).flatMap((c) =>
          Object.entries(c.attributes)
            .filter(([, a]) => a.required)
            .map(([n]) => n),
        ),
      );
    expect(required('qti-choice-interaction')).toEqual(['response-identifier']);
    expect(required('qti-assessment-item').sort()).toEqual([
      'identifier',
      'time-dependent',
      'title',
    ]);
    expect(COMPLEX_TYPES['ResponseDeclarationDType']?.attributes['cardinality']?.values).toEqual([
      'multiple',
      'ordered',
      'record',
      'single',
    ]);
  });

  it('keeps every content-model particle reachable', () => {
    for (const t of Object.values(COMPLEX_TYPES))
      if (t.content) expect(PARTICLES[t.content]).toBeDefined();
    for (const p of Object.values(PARTICLES)) {
      if (p[0] === 'seq' || p[0] === 'choice' || p[0] === 'all')
        for (const id of p[3]) expect(PARTICLES[id]).toBeDefined();
    }
  });

  it('agrees with the coverage matrix of the spec analyst (elements, required attributes)', () => {
    const dir = join(repoRoot, 'spec/coverage');
    const { files: list } = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')) as {
      files: { file: string }[];
    };
    const files = list.map((f) => f.file);
    interface Row {
      kind: string;
      schema?: string;
      namespace?: string;
      xsdPath?: string;
      element?: string;
      attribute?: string;
      required?: boolean;
      mixed?: boolean;
      xsdType?: string;
    }
    const rows = files.flatMap(
      (f) => (JSON.parse(readFileSync(join(dir, f), 'utf8')) as { entries?: Row[] }).entries ?? [],
    );
    const elements = rows.filter(
      (r) => r.kind === 'element' && r.schema === 'asi-3.0.1' && r.namespace === QTI_ASI_NAMESPACE,
    );
    expect(elements.length).toBeGreaterThan(250);
    const names = new Set(elements.map((r) => r.xsdPath?.split('[')[0]));
    expect([...names].filter((n) => n !== undefined && !(n in ELEMENTS))).toEqual([]);
    expect(Object.keys(ELEMENTS).filter((n) => !names.has(n))).toEqual([]);

    // A required attribute in the matrix is required in the model (merged over same-named types).
    const requiredInMatrix = rows.filter(
      (r) =>
        r.kind === 'attribute' &&
        r.schema === 'asi-3.0.1' &&
        r.required === true &&
        r.element &&
        r.attribute &&
        r.element in ELEMENTS,
    );
    const missing = requiredInMatrix.filter((r) => {
      const el = r.element as keyof typeof ELEMENTS;
      return !ELEMENTS[el].types.some((t) =>
        typeChain(t).some((c) => c.attributes[r.attribute as string]?.required === true),
      );
    });
    expect(missing.map((r) => `${r.element ?? ''}@${r.attribute ?? ''}`)).toEqual([]);
  });
});

describe('platform independence of src (ADR 0002)', () => {
  const srcDir = join(pkgRoot, 'src');
  const files = readdirSync(srcDir, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));

  it.each(files)('%s uses no Node or DOM API', (file) => {
    const code = readFileSync(join(srcDir, file), 'utf8');
    expect(code).not.toMatch(
      /from 'node:|require\(|\bprocess\.|\bBuffer\b|\bDOMParser\b|\bdocument\.|\bwindow\b|XMLSerializer/,
    );
  });

  it('sees the source files', () => {
    expect(files.length).toBeGreaterThan(5);
    expect(existsSync(join(srcDir, 'generated/schema.ts'))).toBe(true);
  });
});
