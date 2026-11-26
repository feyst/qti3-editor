import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { validateXsd, schemaOf } from '/home/mark/projects/qti3-editor/packages/qti-model/test/helpers/validate';
import { examplesDir } from '/home/mark/projects/qti3-editor/packages/qti-model/test/helpers/examples';
it('x', async () => {
  const docs: Record<string, string> = {};
  for (const e of readdirSync(examplesDir, { recursive: true })) if (String(e).endsWith('imsmanifest.xml')) docs[String(e)] = readFileSync(join(examplesDir, String(e)), 'utf8');
  const own = await validateXsd(docs);
  const forced = await validateXsd(docs, 'cp-3.0.1');
  for (const k of Object.keys(docs)) console.log(schemaOf(docs[k] ?? ''), own[k]?.valid, forced[k]?.valid, k, (own[k]?.errors[0] ?? '').slice(0, 120), '|', (forced[k]?.errors[0] ?? '').slice(0, 140));
}, 600000);
