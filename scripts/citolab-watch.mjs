#!/usr/bin/env node
/**
 * Watch the Citolab player (`@citolab/qti-components`): which versions exist, and how a newer one
 * scores the official examples compared with our engine (the engine-diff of
 * `packages/preview-citolab/src/engine-diff`), next to the version we pin now.
 *
 *   node scripts/citolab-watch.mjs                 versions only
 *   node scripts/citolab-watch.mjs --try next      try the `next` tag (or `latest`, or a version)
 *   node scripts/citolab-watch.mjs --try 10.0.0-next.97 --e2e
 *
 * With --try it never touches this checkout: it makes a detached git worktree (default
 * `../qti3-citolab-watch`, or --dir), copies the spec folders the engine-diff reads, installs, runs
 * the engine-diff on the pinned version, installs the tried version there and runs it again. The
 * report (markdown) is printed and written to `<dir>/citolab-watch-report.md`. --e2e also runs the
 * player e2e specs in Chromium and WebKit (set E2E_PORT and E2E_OUT as for any e2e run).
 * --clean removes the worktree afterwards. --local takes the uncommitted changes of this checkout
 * along (tracked and new files), to try an adapter change against the new version before it is
 * committed.
 *
 * Needs network for `npm view` and the install of the tried version. Installing a version younger
 * than pnpm's minimumReleaseAge makes pnpm add an exclusion to pnpm-workspace.yaml: in the watch
 * worktree only, never on main.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const PKG = '@citolab/qti-components';
const ADAPTER = 'packages/preview-citolab';
const SPEC_DIRS = ['xsd', 'docs', 'examples', 'rptemplates', 'tools/node_modules'];
const E2E_SPECS = [
  'e2e/citolab-preview.spec.ts',
  'e2e/citolab-preview-shared.spec.ts',
  'e2e/test-preview.spec.ts',
  'e2e/test-preview-time-up.spec.ts',
  'e2e/try-it.spec.ts',
];
/** The Citolab issues (docs/ontwerpen/11-preview-validatie/citolab-issues.md) per known difference. */
const ISSUE_OF = {
  'unknown-cc2-template': '13',
  'null-inside-multiple': '14',
  'container-in-container': '15',
  'boolean-false-counts-as-true': '16',
  'player-throws-on-null-operand': '17, 18',
  'not-of-null-is-true': '19',
};

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const out = [];
const say = (line = '') => {
  out.push(line);
  console.log(line);
};

function sh(cmd, argv, opts = {}) {
  const r = spawnSync(cmd, argv, { encoding: 'utf8', stdio: 'pipe', maxBuffer: 1 << 28, ...opts });
  if (r.status !== 0 && !opts.allowFail)
    throw new Error(`${cmd} ${argv.join(' ')} failed:\n${r.stdout}\n${r.stderr}`);
  return r;
}

/** The version pinned in the committed adapter (HEAD), not in a working copy that may be trying one. */
function pinned() {
  const text = execFileSync('git', ['show', `HEAD:${ADAPTER}/package.json`], {
    cwd: root,
    encoding: 'utf8',
  });
  return JSON.parse(text).dependencies[PKG];
}

// ---- versions ----
const view = JSON.parse(sh('npm', ['view', PKG, 'dist-tags', 'time', '--json']).stdout);
const tags = view['dist-tags'];
const times = view.time;
const versions = Object.keys(times).filter((v) => v !== 'created' && v !== 'modified');
const now = pinned();
const since = versions.filter((v) => times[v] > (times[now] ?? ''));
say(`# Citolab watch, ${new Date().toISOString().slice(0, 10)}`);
say();
say(`- Pinned in ${ADAPTER}: **${now}** (${(times[now] ?? '?').slice(0, 10)})`);
say(
  `- Tags: ${Object.entries(tags)
    .map(([t, v]) => `${t} = ${v} (${(times[v] ?? '').slice(0, 10)})`)
    .join(', ')}`,
);
say(
  `- Published after the pinned version: ${since.length} (newest: ${since.slice(-3).join(', ') || 'none'})`,
);

const tried = option('--try');
if (!tried) {
  say();
  say('No --try: versions only.');
  process.exit(0);
}
const version = tags[tried] ?? tried;
if (!times[version]) throw new Error(`Unknown version ${tried}`);

// ---- a worktree of its own ----
const dir = resolve(option('--dir') ?? join(dirname(root), 'qti3-citolab-watch'));
if (existsSync(dir)) throw new Error(`${dir} exists; remove it or pass another --dir`);
sh('git', ['worktree', 'add', '--detach', dir, 'HEAD'], { cwd: root });
if (flag('--local')) {
  const diff = sh('git', ['diff', '--binary', 'HEAD'], { cwd: root }).stdout;
  if (diff.trim()) sh('git', ['apply', '--whitespace=nowarn'], { cwd: dir, input: diff });
  const untracked = sh('git', ['ls-files', '--others', '--exclude-standard'], { cwd: root })
    .stdout.split('\n')
    .filter((p) => p && !p.startsWith('spec/'));
  for (const p of untracked) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    cpSync(join(root, p), join(dir, p));
  }
}
for (const d of SPEC_DIRS) {
  const from = join(root, 'spec', d);
  if (!existsSync(from)) continue;
  mkdirSync(dirname(join(dir, 'spec', d)), { recursive: true });
  cpSync(from, join(dir, 'spec', d), { recursive: true });
}
sh('pnpm', ['install', '--frozen-lockfile', '--offline'], { cwd: dir });

function engineDiff(label) {
  const report = join(dir, `engine-diff-${label}.json`);
  sh('pnpm', ['exec', 'vitest', 'run', 'src/engine-diff'], {
    cwd: join(dir, ADAPTER),
    env: { ...process.env, ENGINE_DIFF_REPORT: report },
    allowFail: true,
  });
  return JSON.parse(readFileSync(report, 'utf8'));
}

const known = JSON.parse(
  readFileSync(join(dir, ADAPTER, 'src/engine-diff/known-differences.json'), 'utf8'),
);
const matches = (k, d) =>
  ['item', 'outcome', 'ours', 'theirs'].every(
    (f) => k[f] === undefined || new RegExp(k[f]).test(d[f]),
  );
function summary(runs) {
  const all = runs.flatMap((r) => r.differences ?? []);
  return {
    compared: runs.filter((r) => r.skipped === undefined).length,
    total: all.length,
    perKnown: Object.fromEntries(known.map((k) => [k.id, all.filter((d) => matches(k, d)).length])),
    unexplained: all.filter((d) => !known.some((k) => matches(k, d))),
  };
}

const before = summary(engineDiff(now));
sh('pnpm', ['add', `${PKG}@${version}`, '--save-exact'], { cwd: join(dir, ADAPTER) });
const after = summary(engineDiff(version));

say();
say(`## Engine-diff: ${now} against ${version}`);
say();
say(
  `Items compared: ${before.compared} / ${after.compared}. Differences: ${before.total} / ${after.total}.`,
);
say();
say(`| Known difference | Citolab issue | ${now} | ${version} | |`);
say('|---|---|---|---|---|');
for (const k of known) {
  const a = before.perKnown[k.id];
  const b = after.perKnown[k.id];
  const verdict = b === 0 && a > 0 ? 'gone' : b < a ? 'fewer' : b > a ? 'more' : '';
  say(`| ${k.id} | ${ISSUE_OF[k.id] ?? ''} | ${a} | ${b} | ${verdict} |`);
}
say();
say(`Differences without a verdict with ${version} (new, or hidden before by another one):`);
say();
if (after.unexplained.length === 0) say('- none');
for (const d of after.unexplained)
  say(`- ${d.item} · ${d.scenario} · ${d.outcome}: ours ${d.ours} / theirs ${d.theirs}`);

// ---- player e2e ----
if (flag('--e2e')) {
  const r = sh(
    'pnpm',
    [
      'exec',
      'playwright',
      'test',
      ...E2E_SPECS,
      '--workers=1',
      '--project=chromium',
      '--project=webkit',
      '--reporter=list',
    ],
    { cwd: join(dir, 'apps/web'), allowFail: true },
  );
  const lines = `${r.stdout}\n${r.stderr}`.split('\n');
  say();
  say(`## Player e2e with ${version}`);
  say();
  for (const l of lines.filter((l) => /✘|\d+ (passed|failed|flaky)/.test(l))) say(`- ${l.trim()}`);
}

writeFileSync(join(dir, 'citolab-watch-report.md'), `${out.join('\n')}\n`);
if (flag('--clean')) sh('git', ['worktree', 'remove', '--force', dir], { cwd: root });
else say(`\nWorktree kept: ${dir} (git worktree remove --force ${dir})`);
