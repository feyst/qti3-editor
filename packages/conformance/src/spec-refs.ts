import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { loadMatrix } from './coverage';
import { REPO_ROOT, SPEC_DIR } from './paths';

/**
 * The project rule "every spec behaviour test names its spec paragraph" (CLAUDE.md,
 * 06-teststrategie "Afspraken"), checked over every Vitest and Playwright test:
 *
 * - a reference in a test name must exist: the document, the section number, the anchor, and the
 *   anchor must lie in that section (`info§5.88#Data_Img` is wrong: Img is §5.69);
 * - a test that is about QTI (its name names a `qti-` element or claims XSD validity) must carry
 *   a reference in its own name or in a `describe` around it.
 *
 * A reference is `doc§section`, `doc§section#anchor` (doc: see DOCS), a section that continues a
 * list (`info§7.19.3, §7.19.4`), a matrix row id (`asi-3.0.1:qti-gap/@match-group`, `vocab:…`,
 * `cp-3.0.1:…`, `md-3.0:…`, `external:…`), a row of the QTI 2.x import matrix
 * (`import:at:sliderInteraction:@lowerBound`, spec/mapping/qti2-to-qti3.json), a standard template (`rptemplates:match_correct`) or,
 * for a test whose claim is validity against a schema, the schema itself (`asi-3.0.1`,
 * `cp-3.0.1`, `md-3.0`, as in `generatedFrom` of spec/coverage/index.json): the XSD is the
 * normative text there and has no paragraph numbers.
 */

/** Reference prefix → file in spec/docs. */
export const DOCS: Readonly<Record<string, string>> = {
  info: 'info',
  impl: 'impl',
  vocab: 'vocab',
  md: 'md-bind',
  conf: 'conf',
  guide: 'guide',
  migr: 'migr',
  oview: 'oview',
  bind: 'bind-asi-3.0.1',
  'bind-3.0.1': 'bind-asi-3.0.1',
};

export interface FoundTest {
  /** Path from the repository root. */
  readonly file: string;
  readonly line: number;
  /** The describe titles around the test, then the test title (and specTest refs). */
  readonly names: readonly string[];
}

const TEST_FILE = /\.(test|spec)\.(ts|tsx|mts)$/;
const SKIP_DIRS = new Set(['node_modules', 'dist', 'dist-tauri', 'coverage', '.turbo', 'target']);

function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (TEST_FILE.test(entry.name)) yield full;
  }
}

/** Top-level `const NAME = <string or array of strings>` of the file being read. */
let consts = new Map<string, ts.Expression>();

function readConsts(source: ts.SourceFile): Map<string, ts.Expression> {
  const found = new Map<string, ts.Expression>();
  for (const st of source.statements) {
    if (!ts.isVariableStatement(st)) continue;
    if (!(st.declarationList.flags & ts.NodeFlags.Const)) continue;
    for (const d of st.declarationList.declarations) {
      let init = d.initializer;
      while (init && (ts.isAsExpression(init) || ts.isSatisfiesExpression(init)))
        init = init.expression;
      if (ts.isIdentifier(d.name) && init) found.set(d.name.text, init);
    }
  }
  return found;
}

/**
 * The text of a title argument; a top-level constant of the file is read through (`REFS` in
 * `specTest(REFS, …)`), any other substitution shows as `${…}`.
 */
function text(node: ts.Node | undefined, seen: ReadonlySet<string> = new Set()): string {
  if (!node) return '';
  if (ts.isIdentifier(node) && consts.has(node.text) && !seen.has(node.text))
    return text(consts.get(node.text), new Set([...seen, node.text]));
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node))
    return (
      node.head.text +
      node.templateSpans
        .map((s) => {
          const e = s.expression;
          const own = ts.isIdentifier(e) && consts.has(e.text) ? text(e, seen) : '${…}';
          return own + s.literal.text;
        })
        .join('')
    );
  if (ts.isArrayLiteralExpression(node)) return node.elements.map((e) => text(e, seen)).join(' | ');
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken)
    return text(node.left, seen) + text(node.right, seen);
  return '${…}';
}

/** `describe.each(...)` → ['describe', 'each', '()']. */
function callee(call: ts.CallExpression): string[] | null {
  const parts: string[] = [];
  let e: ts.Expression = call.expression;
  for (;;) {
    if (ts.isIdentifier(e)) return [e.text, ...parts];
    if (ts.isPropertyAccessExpression(e)) {
      parts.unshift(e.name.text);
      e = e.expression;
    } else if (ts.isCallExpression(e)) {
      parts.unshift('()');
      e = e.expression;
    } else return null;
  }
}

const NOT_A_TEST = new Set(['skip', 'todo', 'fixme', 'step', 'use', 'extend', 'info', 'slow']);
const HOOKS = new Set(['beforeEach', 'afterEach', 'beforeAll', 'afterAll', 'setTimeout']);

/** Every test (it, test, specTest; not skipped or todo) under `roots`, with its describe chain. */
export function collectTests(roots: readonly string[] = ['apps', 'packages']): FoundTest[] {
  const out: FoundTest[] = [];
  for (const root of roots) {
    const abs = resolve(REPO_ROOT, root);
    if (!existsSync(abs)) continue;
    for (const file of walk(abs)) {
      const source = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
        file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
      );
      const rel = relative(REPO_ROOT, file).split('\\').join('/');
      consts = readConsts(source);
      const visit = (node: ts.Node, chain: readonly string[]): void => {
        if (ts.isCallExpression(node)) {
          const name = callee(node);
          const base = name?.[0];
          const mods = name?.slice(1) ?? [];
          if (base === 'describe' || (base === 'test' && mods.includes('describe'))) {
            const title = text(node.arguments[0]);
            for (const a of node.arguments.slice(1)) visit(a, [...chain, title]);
            return;
          }
          if (
            (base === 'it' || base === 'test' || base === 'specTest') &&
            !mods.some((m) => NOT_A_TEST.has(m) || HOOKS.has(m)) &&
            // A test has a body; a call with only a title is a todo or a helper of the same name.
            node.arguments.length >= (base === 'specTest' ? 3 : 2)
          ) {
            const own =
              base === 'specTest'
                ? `[${text(node.arguments[0])}] ${text(node.arguments[1])}`
                : text(node.arguments[0]);
            const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
            out.push({ file: rel, line, names: [...chain, own] });
            return;
          }
        }
        ts.forEachChild(node, (c) => {
          visit(c, chain);
        });
      };
      visit(source, []);
    }
  }
  return out;
}

interface DocIndex {
  /** anchor → number of the section it is in. */
  readonly anchors: ReadonlyMap<string, string>;
  readonly sections: ReadonlySet<string>;
}

const docCache = new Map<string, DocIndex | null>();
const plain = (s: string): string =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Section numbers and anchors of `spec/docs/<file>.html`. An anchor belongs to the heading it is
 * in or to the last heading before it; the id of a `<section>` belongs to the heading after it.
 */
export function docIndex(prefix: string): DocIndex | null {
  if (docCache.has(prefix)) return docCache.get(prefix) ?? null;
  const name = DOCS[prefix];
  const file = name === undefined ? '' : join(SPEC_DIR, 'docs', `${name}.html`);
  let index: DocIndex | null = null;
  if (name !== undefined && existsSync(file)) {
    const html = readFileSync(file, 'utf8');
    const anchors = new Map<string, string>();
    const sections = new Set<string>();
    const pending: string[] = [];
    let current = '';
    const re =
      /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>|<section\b[^>]*\bid\s*=\s*["']([^"']+)["']|\b(?:name|id)\s*=\s*["']([^"']+)["']/g;
    for (const m of html.matchAll(re)) {
      if (m[3]) {
        pending.push(m[3]);
        continue;
      }
      if (m[1]) {
        const num = /^((?:[A-Z]\d*|\d+)(?:\.\d+)*)\.?(?:\s|$)/.exec(plain(m[2] ?? ''));
        if (num?.[1]) {
          current = num[1];
          sections.add(current);
        }
        for (const a of pending.splice(0)) if (!anchors.has(a)) anchors.set(a, current);
        for (const a of m[0].matchAll(/\b(?:name|id)\s*=\s*["']([^"']+)["']/g))
          if (a[1] && !anchors.has(a[1])) anchors.set(a[1], current);
      } else if (m[4] && !anchors.has(m[4])) anchors.set(m[4], current);
    }
    index = { anchors, sections };
  }
  docCache.set(prefix, index);
  return index;
}

/** True when spec/fetch.sh has downloaded the spec documents. */
export function specDocsAvailable(): boolean {
  return existsSync(join(SPEC_DIR, 'docs', 'info.html'));
}

const DOC_REF =
  /(?<![\w§.])([a-z][a-z0-9.-]*)§((?:[A-Z]\d*|\d+)(?:\.\d+)*)?(?:#([^\s\]|),;'"`]+?))?(?=[\s\]|),;'"`]|[.:](?:\s|$)|$)/g;
/** A section without document, continuing a list: `info§7.19.3, §7.19.4`. */
const BARE_SECTION = /(?<![\w§])§ ?(\d+(?:\.\d+)*)/g;
/**
 * Sections of other documents or of our own (ADR 0033 §1, XML 1.0 §2.1, RFC 5646 §2.1, schil.md
 * §7), also as a list (`data-ssml 1.0 §4.1, §2`), and `info §5.1`, which INFORMAL reports.
 */
const OTHER_SECTION =
  /(?:ADR[- ]?\d{3,4}|\b0\d{3}|brief|stap|section|XML 1\.0|RFC \d+|data-ssml 1\.0|SSML 1\.\d|\.md|WCAG[^§]*|\b(?:info|impl|vocab) )(?:[^§\w]{0,3}§ ?\d+(?:\.\d+)*)*[^§\w]{0,3}$/i;
/** A spec paragraph written apart: `info 5.150` or `info §5.150` (write `info§5.150`). */
const INFORMAL = /\b(info|impl|vocab) (?:§ ?(\d+(?:\.\d+)*)|(\d+\.\d+(?:\.\d+)*))/g;
const ROW_ID =
  /\b((?:(?:asi|cp|md)-\d+(?:\.\d+)*|vocab|external|impl):(?:[^\s[\]|,;'"`]|\[[^\]]*\])+)/g;
const RP_TEMPLATE = /\brptemplates:([\w-]+)/g;
/** A row of the QTI 2.x import matrix (ADR 0063): `[import:at:sliderInteraction:@lowerBound]`. */
const IMPORT_ID = /\bimport:([^\s|\],;'"`]+)/g;
const IMPORT_SECTIONS = [
  'elements',
  'attributes',
  'structure',
  'required',
  'resourceTypes',
  'metadata',
  'constructs',
];

let importIds: ReadonlySet<string> | null | undefined;
/** The ids of spec/mapping/qti2-to-qti3.json, `null` when there is no import matrix. */
function importRows(): ReadonlySet<string> | null {
  if (importIds !== undefined) return importIds;
  const file = join(SPEC_DIR, 'mapping', 'qti2-to-qti3.json');
  if (!existsSync(file)) return (importIds = null);
  const json = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  importIds = new Set(
    IMPORT_SECTIONS.flatMap((s) => {
      const rows = json[s];
      return Array.isArray(rows) ? rows.map((r) => String((r as { id?: unknown }).id)) : [];
    }),
  );
  return importIds;
}

/** A schema on its own (not the start of a row id): `[asi-3.0.1]`. */
const SCHEMA = /(?<![\w.-])((?:asi|cp|md)-\d+(?:\.\d+)*)(?![\w.:-]|\.\w)/g;

let schemaIds: ReadonlySet<string> | undefined;
function schemaExists(id: string): boolean {
  schemaIds ??= new Set(
    Object.keys(
      (
        JSON.parse(readFileSync(join(SPEC_DIR, 'coverage', 'index.json'), 'utf8')) as {
          generatedFrom?: Record<string, unknown>;
        }
      ).generatedFrom ?? {},
    ),
  );
  return schemaIds.has(id);
}

let matrixIds: ReadonlySet<string> | undefined;
function rowExists(id: string): boolean {
  matrixIds ??= new Set(loadMatrix().rows.map((r) => r.id));
  return matrixIds.has(id);
}

export interface RefCheck {
  /** The references found in the names. */
  readonly refs: readonly string[];
  readonly problems: readonly string[];
}

/** The spec references in the names of a test, and what is wrong with them. */
export function checkRefs(names: readonly string[]): RefCheck {
  const full = names.join(' > ');
  const refs: string[] = [];
  const problems: string[] = [];
  const checkSection = (doc: string, sec: string | undefined, anchor: string | undefined) => {
    const ref = `${doc}§${sec ?? ''}${anchor ? `#${anchor}` : ''}`;
    refs.push(ref);
    if (DOCS[doc] === undefined) {
      problems.push(`${ref}: no spec document "${doc}"`);
      return;
    }
    const ix = docIndex(doc);
    if (!ix) return; // documents not fetched: checked where they are
    if (sec && !ix.sections.has(sec)) problems.push(`${ref}: ${doc} has no section ${sec}`);
    if (anchor && !anchor.endsWith('*')) {
      const at = ix.anchors.get(anchor);
      if (at === undefined) problems.push(`${ref}: ${doc} has no anchor ${anchor}`);
      else if (sec && at !== sec && !at.startsWith(`${sec}.`))
        problems.push(`${ref}: the anchor is in ${doc}§${at}`);
    }
    if (!sec && !anchor) problems.push(`${ref}: no section`);
  };
  for (const m of full.matchAll(DOC_REF)) checkSection(m[1] ?? '', m[2], m[3]);
  for (const m of full.matchAll(BARE_SECTION)) {
    const before = full.slice(0, m.index);
    if (OTHER_SECTION.test(before)) continue;
    const doc = [...before.matchAll(/(?<![\w.])([a-z][a-z0-9-]*)§/g)].pop()?.[1];
    if (doc === undefined) problems.push(`§${m[1] ?? ''}: no document (write info§…)`);
    else checkSection(doc, m[1], undefined);
  }
  for (const m of full.matchAll(INFORMAL))
    problems.push(`"${m[0]}": write ${m[1] ?? ''}§${m[2] ?? m[3] ?? ''}`);
  for (const m of full.matchAll(ROW_ID)) {
    const id = (m[1] ?? '').replace(/[:.]$/, '');
    if (/\$\{|%[sdi]|\*/.test(id)) {
      refs.push(id);
      continue;
    }
    refs.push(id);
    if (!rowExists(id)) problems.push(`${id}: no row in the matrix`);
  }
  for (const m of full.matchAll(IMPORT_ID)) {
    const id = (m[1] ?? '').replace(/[:.]$/, '');
    refs.push(`import:${id}`);
    const ids = importRows();
    if (ids && !/\$\{|%[sdi]/.test(id) && !ids.has(id))
      problems.push(`import:${id}: no row in spec/mapping/qti2-to-qti3.json`);
  }
  for (const m of full.matchAll(SCHEMA)) {
    const id = m[1] ?? '';
    refs.push(id);
    if (!schemaExists(id)) problems.push(`${id}: no such schema in spec/coverage/index.json`);
  }
  for (const m of full.matchAll(RP_TEMPLATE)) {
    refs.push(m[0]);
    if (!existsSync(join(SPEC_DIR, 'rptemplates', `${m[1] ?? ''}.xml`)))
      problems.push(`${m[0]}: no such standard template in spec/rptemplates`);
  }
  return { refs, problems };
}

/**
 * Is the test about QTI behaviour? Its names name a QTI element or attribute (`qti-…`) or claim
 * validity against the XSD. A heuristic: it finds the tests the rule is certainly about, not all.
 */
export function isAboutQti(names: readonly string[]): boolean {
  return /\bqti-(?!model\b|components\b)[a-z]|\bXSD\b/.test(names.join(' > '));
}

/** Key of a test in the baseline: file and the names, without line number. */
export const testKey = (t: FoundTest): string => `${t.file}::${t.names.join(' > ')}`;
