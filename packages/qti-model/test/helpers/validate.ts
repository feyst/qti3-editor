import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadSchemaSet, memoryPages, runXmllint } from '@qti3-editor/xmllint-runner';
import { repoRoot } from './examples';

export interface ValidationResult {
  valid: boolean;
  schema: SchemaId;
  errors: string[];
}

/**
 * XSD validation with libxml2/wasm (xmllint-wasm), offline against the schemas that
 * `spec/fetch.sh` put in `spec/xsd`, in batches that do not fall back to one document at a time when
 * a document is invalid (that fallback makes `validate.mjs` 40 times slower on a batch with one
 * invalid file). xmllint runs in a child process through `@qti3-editor/xmllint-runner`, so a crash
 * of xmllint-wasm does not take the test worker down.
 */
const xsdDir = join(repoRoot, 'spec/xsd');

export type SchemaId = 'asi-3.0.0' | 'asi-3.0.1' | 'cp-3.0.0' | 'cp-3.0.1';

/**
 * The schema a document asks for through `xsi:schemaLocation` (its own ASI or CP version); 3.0.1
 * when it names none. Manifests (CP namespace) get a `cp-` schema, everything else `asi-`.
 */
export function schemaOf(xml: string): SchemaId {
  const hint = /schemaLocation\s*=\s*["']([^"']+)["']/.exec(xml)?.[1] ?? '';
  if (
    /<(?:[\w.-]+:)?manifest\b[^>]*imscp_v1p1/.test(
      xml.replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->/g, ''),
    )
  ) {
    return /imsqtiv3p0_imscpv1p2_v1p0\.xsd/.test(hint) ? 'cp-3.0.0' : 'cp-3.0.1';
  }
  return /imsqti_asiv3p0_v1p0\.xsd/.test(hint) ? 'asi-3.0.0' : 'asi-3.0.1';
}

const BATCH = 100;

/**
 * Validates documents (keyed by any name) against the ASI schema named in their own
 * `xsi:schemaLocation`, or `schema` when given. Error texts have the document name masked
 * (`doc.xml`); line numbers are kept.
 */
export async function validateXsd(
  docs: Readonly<Record<string, string>>,
  schema?: SchemaId,
): Promise<Record<string, ValidationResult>> {
  if (!existsSync(join(xsdDir, 'catalog.xml')))
    throw new Error('spec/xsd is missing: run spec/fetch.sh first');
  // Identical documents (the examples contain many copies) are validated once.
  const unique = new Map<string, { id: SchemaId; keys: string[] }>();
  for (const [key, xml] of Object.entries(docs)) {
    const id = schema ?? schemaOf(xml);
    const ident = `${id}\n${xml}`;
    const entry = unique.get(ident);
    if (entry) entry.keys.push(key);
    else unique.set(ident, { id, keys: [key] });
  }
  const result: Record<string, ValidationResult> = {};
  for (const id of ['asi-3.0.0', 'asi-3.0.1', 'cp-3.0.0', 'cp-3.0.1'] as const) {
    const todo = [...unique].filter(([, v]) => v.id === id);
    if (todo.length === 0) continue;
    const { schema: main, preload } = loadSchemaSet(xsdDir, id);
    for (let i = 0; i < todo.length; i += BATCH) {
      const chunk = todo.slice(i, i + BATCH);
      const names = chunk.map((_, n) => `doc${String(n)}.xml`);
      // In a child process that is restarted after a crash (xmllint-wasm's workers crash Node now and then).
      const r = await runXmllint({
        xml: chunk.map(([ident], n) => ({
          fileName: names[n] ?? '',
          contents: ident.slice(ident.indexOf('\n') + 1),
        })),
        schema: main,
        preload,
        initialMemoryPages: 256 * 16,
        maxMemoryPages: 2 * memoryPages.GiB,
      });
      chunk.forEach(([, v], n) => {
        const name = names[n] ?? '';
        const errors = r.errors
          .filter((e) => e.loc?.fileName === name)
          .map((e) => e.rawMessage.replaceAll(name, 'doc.xml'));
        for (const key of v.keys) result[key] = { valid: errors.length === 0, schema: id, errors };
      });
      // An error that names no document would silently pass; refuse that.
      const stray = r.errors.filter((e) => !names.includes(e.loc?.fileName ?? ''));
      if (stray.some((e) => !/fails to validate$/.test(e.rawMessage.trim()))) {
        throw new Error(`unattributed validation error: ${stray.map((e) => e.message).join('; ')}`);
      }
    }
  }
  return result;
}
