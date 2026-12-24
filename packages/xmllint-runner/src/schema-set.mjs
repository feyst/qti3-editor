import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

/**
 * A root XSD of spec/xsd (roots.json) plus everything it imports, as the job of xmllint wants it.
 * Remote schemaLocations are rewritten to flat in-memory file names (basenames are unique in the
 * set); the files on disk are never changed. Loaded once per process.
 */
const loaded = new Map();

function readXsd(path) {
  const buf = readFileSync(path);
  let text;
  if (buf[0] === 0xff && buf[1] === 0xfe) text = buf.subarray(2).toString('utf16le');
  else if (buf[0] === 0xfe && buf[1] === 0xff)
    text = Buffer.from(buf.subarray(2)).swap16().toString('utf16le');
  else text = buf.toString('utf8').replace(/^\uFEFF/, '');
  return text.replace(/^(<\?xml[^>]*encoding\s*=\s*["'])UTF-16(["'])/i, '$1UTF-8$2');
}

export function loadSchemaSet(xsdDir, id) {
  const cacheKey = `${xsdDir}\0${id}`;
  const cached = loaded.get(cacheKey);
  if (cached) return cached;
  const roots = JSON.parse(readFileSync(join(xsdDir, 'roots.json'), 'utf8'));
  const catalog = new Map(
    [
      ...readFileSync(join(xsdDir, 'catalog.xml'), 'utf8').matchAll(
        /<uri name="([^"]+)" uri="([^"]+)"/g,
      ),
    ].map((m) => [m[1], m[2]]),
  );
  const rootRel = roots[id];
  if (!rootRel) throw new Error(`spec/xsd/roots.json has no ${id}: run spec/fetch.sh`);
  const files = new Map();
  const queue = [rootRel];
  for (let rel = queue.shift(); rel !== undefined; rel = queue.shift()) {
    const name = basename(rel);
    if (files.has(name)) continue;
    const remote = [...catalog].find(([, v]) => v === rel)?.[0];
    const text = readXsd(join(xsdDir, rel)).replace(
      /(<xs(?:d)?:(?:import|include|redefine)\b[^>]*?schemaLocation\s*=\s*["'])([^"']+)(["'])/g,
      (_all, a, loc, z) => {
        const abs = remote ? new URL(loc, remote).href : loc;
        const target = catalog.get(abs);
        if (!target) throw new Error(`no local copy for ${abs} (imported from ${rel})`);
        queue.push(target);
        return a + basename(target) + z;
      },
    );
    files.set(name, text);
  }
  const [first, ...rest] = [...files].map(([fileName, contents]) => ({ fileName, contents }));
  if (!first) throw new Error(`empty schema set for ${id}`);
  const set = { schema: [first], preload: rest };
  loaded.set(cacheKey, set);
  return set;
}
