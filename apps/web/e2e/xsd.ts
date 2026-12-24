// XSD validation for the e2e tests with both validators of spec/tools (libxml2 and Xerces), the same
// checks as `node spec/tools/validate.mjs` and `validate-xerces.mjs`, without starting them per document:
// a schema is read once per Playwright worker, and Xerces keeps running (`XercesValidate.java --serve`).
// A check runs while the test goes on; the test waits for it at its end (fixtures.ts), so a document
// that is not valid still fails the test that made it.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const TOOLS = join(REPO_ROOT, 'spec/tools');

interface Result {
  file: string;
  valid: boolean | null;
  errors?: string[];
  skipped?: string;
}
interface Lib {
  schemaIdOf: (xml: string) => string | undefined;
  rootXsdOf: (id: string) => string;
  xmllintBatch: (id: string, docs: { file: string; xml: string }[]) => Promise<Result[]>;
}

let lib: Promise<Lib> | null = null;
const libOf = (): Promise<Lib> =>
  (lib ??= import(pathToFileURL(join(TOOLS, 'validate-lib.mjs')).href) as Promise<Lib>);

/** One Xerces process per worker; answers come back in the order of the questions. */
let xerces: { child: ChildProcessWithoutNullStreams; waiting: ((line: string) => void)[] } | null =
  null;
function xercesCheck(rootXsd: string, file: string): Promise<Result> {
  if (!xerces) {
    const child = spawn(
      'java',
      [
        '-Xss8m',
        '-Djdk.xml.maxOccurLimit=0',
        join(TOOLS, 'XercesValidate.java'),
        '--serve',
        join(REPO_ROOT, 'spec/xsd/catalog.xml'),
      ],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    );
    const own = { child, waiting: [] as ((line: string) => void)[] };
    createInterface({ input: child.stdout }).on('line', (line) => own.waiting.shift()?.(line));
    let stderr = '';
    child.stderr.on('data', (d: Buffer) => {
      stderr += d.toString();
    });
    child.on('exit', (code) => {
      for (const w of own.waiting.splice(0))
        w(
          JSON.stringify({
            file: '',
            valid: false,
            errors: [`xerces exited (${String(code)}): ${stderr}`],
          }),
        );
      if (xerces === own) xerces = null;
    });
    child.unref();
    xerces = own;
  }
  const own = xerces;
  return new Promise((done) => {
    own.waiting.push((line) => {
      done(JSON.parse(line) as Result);
    });
    own.child.stdin.write(`${rootXsd}\t${file}\n`);
  });
}

/** The problems both validators find in `xml` (empty when it is valid), as readable lines. */
export async function xsdProblems(xml: string, name = 'item.xml'): Promise<string[]> {
  const { schemaIdOf, rootXsdOf, xmllintBatch } = await libOf();
  const id = schemaIdOf(xml);
  if (!id) return [`${name}: no schema for its root namespace`];
  const file = join(mkdtempSync(join(tmpdir(), 'qe-xsd-')), basename(name));
  writeFileSync(file, xml);
  const [libxml, xerces] = await Promise.all([
    xmllintBatch(id, [{ file, xml }]).then(
      (r) => r[0] as Result,
      (e: unknown) => ({ file, valid: false, errors: [String(e)] }),
    ),
    xercesCheck(rootXsdOf(id), file),
  ]);
  return [
    ...(libxml.valid ? [] : (libxml.errors ?? []).map((e) => `validate.mjs · ${name}: ${e}`)),
    ...(xerces.valid
      ? []
      : (xerces.errors ?? []).map((e) => `validate-xerces.mjs · ${name}: ${e}`)),
  ];
}

/** Checks of the running test that have not been waited for yet. */
const pending: { step: string; problems: Promise<string[]> }[] = [];

/** Starts the check of `xml`; the test waits for it at its end (`settleXsdChecks`). */
export function queueXsdCheck(xml: string, step: string, name?: string): void {
  pending.push({ step, problems: xsdProblems(xml, name) });
}

/** Waits for the checks the test started and returns what they found. */
export async function settleXsdChecks(): Promise<string[]> {
  const all = pending.splice(0);
  const found = await Promise.all(
    all.map(async (c) => (await c.problems).map((p) => `${c.step} · ${p}`)),
  );
  return found.flat();
}
