#!/usr/bin/env node
// Mutation test of the response-processing engine against the RP case files (rp-cases/*.json).
//
// A mutant is the engine source with one small change (a comparison flipped, && and || swapped, an
// arithmetic operator swapped, a condition negated, a boolean literal flipped). The cases must fail on it.
// A mutant that no case fails is a survivor: a behaviour of the engine that no case pins down, or an
// equivalent mutant (same behaviour). Survivors are listed per operator with the source line, so a case
// can be added. Nothing is written to the source: the change is applied while Vite transforms the file.
//
//   node packages/conformance/tools/mutation-rp.mjs [--ops qti-gcd,qti-sum] [--files operators,rounding]
//        [--max 80] [--json out.json]
//
// Mutants run in a child process that is killed after 30 s (a mutant can loop for ever); that counts as killed.
import { fork } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const conformance = resolve(here, '..');
const rpDir = resolve(conformance, '../qti-model/src/rp');
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? def : (process.argv[i + 1] ?? def);
};
const FILES = arg('files', 'operators,rounding,value,mapping,geometry').split(',');
const ONLY = arg('ops', '') === '' ? null : new Set(arg('ops', '').split(','));
const MAX = Number(arg('max', '80'));
const OUT = arg('json', '');
const TIMEOUT_MS = 30_000;

/** True when `i` in `line` sits inside a string literal or after a line comment. */
function inStringOrComment(line, i) {
  let q = null;
  for (let k = 0; k < i; k++) {
    const c = line[k];
    if (q) {
      if (c === '\\') k++;
      else if (c === q) q = null;
    } else if (c === "'" || c === '"' || c === '`') q = c;
    else if (c === '/' && line[k + 1] === '/') return true;
  }
  return q !== null;
}

const REPLACE = [
  [/ === /g, ' !== '],
  [/ !== /g, ' === '],
  [/ <= /g, ' < '],
  [/ >= /g, ' > '],
  [/ < /g, ' <= '],
  [/ > /g, ' >= '],
  [/ && /g, ' || '],
  [/ \|\| /g, ' && '],
  [/ \+ /g, ' - '],
  [/ - /g, ' + '],
  [/ \* /g, ' / '],
  [/ \/ /g, ' * '],
  [/\btrue\b/g, 'false'],
  [/\bfalse\b/g, 'true'],
];

function mutantsOf(file, text) {
  const out = [];
  const lines = text.split('\n');
  let offset = 0;
  lines.forEach((line, n) => {
    const trimmed = line.trim();
    const skip =
      trimmed.startsWith('//') ||
      trimmed.startsWith('*') ||
      trimmed.startsWith('/*') ||
      /^(export )?(type|interface) /.test(trimmed) ||
      trimmed.startsWith('import ') ||
      trimmed.startsWith('specRef:');
    if (!skip) {
      for (const [re, to] of REPLACE) {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(line))) {
          if (inStringOrComment(line, m.index)) continue;
          // generics and arrows are not comparisons
          const around = line.slice(Math.max(0, m.index - 1), m.index + m[0].length + 1);
          if (/=>|->|<\w+>|\w<\w/.test(around) && /[<>]/.test(m[0])) continue;
          if (/(true|false)/.test(m[0]) && /^\s*(readonly|[a-z]+\??:\s*boolean)/.test(trimmed))
            continue;
          out.push({
            file,
            line: n + 1,
            start: offset + m.index,
            end: offset + m.index + m[0].length,
            to,
            what: `${m[0].trim()} -> ${to.trim()}`,
            code: trimmed.slice(0, 110),
          });
        }
      }
      // negate the condition of an if
      const im = /\bif \(/.exec(line);
      if (im && !inStringOrComment(line, im.index)) {
        const open = im.index + im[0].length - 1;
        let depth = 0;
        let close = -1;
        for (let k = open; k < line.length; k++) {
          if (line[k] === '(') depth++;
          else if (line[k] === ')' && --depth === 0) {
            close = k;
            break;
          }
        }
        if (close > 0)
          out.push({
            file,
            line: n + 1,
            start: offset + open + 1,
            end: offset + close,
            to: `!(${line.slice(open + 1, close)})`,
            what: 'negate the condition',
            code: trimmed.slice(0, 110),
          });
      }
    }
    offset += line.length + 1;
  });
  return out;
}

/** Operator regions of operators.ts: `[ 'qti-x', {` entries, plus the lines of helper code between. */
function regionsOf(text) {
  const lines = text.split('\n');
  const starts = [];
  lines.forEach((l, i) => {
    const m = /^ {4}'(qti-[a-z-]+)',$/.exec(l) ?? /^ {2}\['(qti-[a-z-]+)', /.exec(l);
    if (m) starts.push({ op: m[1], line: i + 1 });
  });
  return (line) => {
    let cur = null;
    for (const s of starts) if (s.line <= line) cur = s.op;
    return cur;
  };
}

if (process.argv[2] === '--worker') {
  // vite is not a dependency of this package; vitest brings it.
  const fromVitest = createRequire(createRequire(import.meta.url).resolve('vitest/package.json'));
  const { createServer } = await import(pathToFileURL(fromVitest.resolve('vite')).href);
  let current = null;
  const server = await createServer({
    root: resolve(conformance, '../..'),
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
    plugins: [
      {
        name: 'mutant',
        enforce: 'pre',
        transform(code, id) {
          if (!current || !id.split('?')[0].endsWith(`/rp/${current.file}.ts`)) return null;
          return code.slice(0, current.start) + current.to + code.slice(current.end);
        },
      },
    ],
  });
  const load = async (p) => server.ssrLoadModule(p);
  const loader = await load('/packages/conformance/src/rp/load.ts');
  const build = await load('/packages/conformance/src/rp/build.ts');
  const compare = await load('/packages/conformance/src/rp/compare.ts');
  const files = loader.loadRpCaseFiles();
  const templateDir = resolve(conformance, '../../spec/rptemplates');
  const resolveTemplate = (uri) =>
    readFileSync(join(templateDir, `${uri.slice(build.RPTEMPLATE_BASE.length)}.xml`), 'utf8');
  const cases = files.flatMap((f) =>
    f.cases
      .filter((c) => !c.skip && !(c.ambiguity && !c.ambiguity.decision))
      .map((c) => ({ subject: f.subject, c })),
  );
  // outcome-processing cases (qti-test-variables, qti-weight, item variables with weights, ...)
  const extraBuild = await load('/packages/conformance/src/rp/extra-build.ts');
  const extraLoad = await load('/packages/conformance/src/rp/extra-load.ts');
  const outcomeCases = extraLoad
    .loadOutcomeCaseFiles()
    .flatMap((f) =>
      f.cases
        .filter((c) => !c.skip && !(c.ambiguity && !c.ambiguity.decision))
        .map((c) => ({ subject: f.subject, c, outcome: true })),
    );
  process.on('message', async (m) => {
    current = m.mutant ?? null;
    server.moduleGraph.invalidateAll();
    const model = await load('/packages/qti-model/src/index.ts');
    const engine = model.rp.rpEngine;
    const all = [...cases, ...outcomeCases];
    const order = [
      ...all.filter((x) => x.subject === m.subject),
      ...all.filter((x) => x.subject !== m.subject),
    ];
    let killedBy = null;
    const failures = [];
    for (const { subject, c, outcome } of order) {
      let ok = false;
      let got;
      try {
        const result = outcome
          ? await model.rp.outcomeEngine.runOutcomeProcessing({
              testXml: extraBuild.buildTestXml(c),
              items: extraBuild.buildOutcomeItems(c),
              seed: 1,
            })
          : await engine.runResponseProcessing({
              itemXml: build.buildItemXml(c),
              responses: c.responses ?? {},
              templateValues: c.templateValues ?? {},
              resolveTemplate,
              seed: 1,
            });
        got = result.outcomes;
        ok = Object.entries(c.expected).every(([id, want]) =>
          compare.rpValueEquals(result.outcomes[id] ?? null, want, c.epsilon),
        );
      } catch {
        ok = false;
      }
      if (!ok) {
        killedBy = `${subject}/${c.id}`;
        failures.push(m.all ? `${killedBy} (got ${JSON.stringify(got)})` : killedBy);
        if (!m.all) break;
      }
    }
    process.send({ killedBy, failures });
  });
  process.send({ ready: true });
} else {
  const sources = {};
  for (const f of FILES) sources[f] = readFileSync(join(rpDir, `${f}.ts`), 'utf8');
  const opOf = regionsOf(sources['operators'] ?? '');
  let mutants = FILES.flatMap((f) =>
    mutantsOf(f, sources[f]).map((m) => ({
      ...m,
      op: f === 'operators' ? (opOf(m.line) ?? 'helpers') : `(${f}.ts)`,
    })),
  );
  if (ONLY) mutants = mutants.filter((m) => ONLY.has(m.op));
  // at most MAX per operator, spread over its lines
  const byOp = new Map();
  for (const m of mutants) byOp.set(m.op, [...(byOp.get(m.op) ?? []), m]);
  mutants = [...byOp.values()].flatMap((list) => {
    if (list.length <= MAX) return list;
    const step = list.length / MAX;
    return Array.from({ length: MAX }, (_, i) => list[Math.floor(i * step)]);
  });
  if (process.argv.includes('--baseline')) {
    // the cases against the engine as it is: every failure is a case that is wrong or an engine bug
    mutants = [];
  }
  console.error(`${mutants.length} mutants`);
  let child = null;
  const start = () =>
    new Promise((res) => {
      child = fork(fileURLToPath(import.meta.url), ['--worker'], {
        stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
      });
      let ready = false;
      child.once('message', () => {
        ready = true;
        res();
      });
      child.once('exit', () => {
        if (ready) return;
        console.error('the worker stopped before it was ready');
        process.exit(1);
      });
    });
  await start();
  if (process.argv.includes('--baseline')) {
    const r = await new Promise((res) => {
      child.once('message', res);
      child.send({ subject: '', all: true, mutant: null });
    });
    console.error(
      `${r.failures.length} failing cases${r.failures.length ? `: ${r.failures.join(', ')}` : ''}`,
    );
    child.kill();
    process.exit(r.failures.length ? 1 : 0);
  }
  const survivors = [];
  let killed = 0;
  let i = 0;
  for (const m of mutants) {
    i++;
    const subject = m.op.startsWith('qti-') ? m.op : '';
    const result = await new Promise((res) => {
      const timer = setTimeout(() => {
        child.kill('SIGKILL');
        res({ killedBy: 'timeout', restart: true });
      }, TIMEOUT_MS);
      child.once('message', (r) => {
        clearTimeout(timer);
        res(r);
      });
      child.send({ subject, mutant: { file: m.file, start: m.start, end: m.end, to: m.to } });
    });
    if (result.restart) await start();
    if (result.killedBy) killed++;
    else {
      survivors.push(m);
      console.error(`survivor ${m.op} ${m.file}.ts:${m.line} ${m.what}   ${m.code}`);
    }
    if (i % 25 === 0) console.error(`${i}/${mutants.length}, ${survivors.length} survivors`);
  }
  child.kill();
  console.error(`${mutants.length} mutants, ${killed} killed, ${survivors.length} survived`);
  const report = Object.fromEntries(
    [...new Set(survivors.map((s) => s.op))]
      .sort()
      .map((op) => [
        op,
        survivors
          .filter((s) => s.op === op)
          .map((s) => ({ at: `${s.file}.ts:${s.line}`, change: s.what, code: s.code })),
      ]),
  );
  if (OUT)
    writeFileSync(
      OUT,
      `${JSON.stringify({ mutants: mutants.length, killed, survivors: report }, null, 2)}\n`,
    );
}
