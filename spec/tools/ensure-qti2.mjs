#!/usr/bin/env node
// Puts the QTI 2.x example corpus (spec/examples-qti2 and spec/examples-qti21, ADR 0063) in this
// checkout when it is not there, so that a test that needs it never skips and a fresh worktree is
// not red. From the main checkout when that has it at the pinned commit (a copy, not a link:
// spec/.gitignore only ignores directories), else with fetch-qti2.mjs (network). Fails loudly.
// Test workers call this side by side: one does the work, the others wait for it.
//
// Usage: node ensure-qti2.mjs

import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS = dirname(fileURLToPath(import.meta.url));
const SPEC = join(TOOLS, '..');
const sources = JSON.parse(readFileSync(join(SPEC, 'sources-qti2.json'), 'utf8'));
const SETS = [
  ['examples-qti2', sources.examples.commit],
  ['examples-qti21', sources.examples21.commit],
];

const holds = (dir, commit) => {
  const stamp = join(dir, '.commit');
  return existsSync(stamp) && readFileSync(stamp, 'utf8').trim() === commit;
};

/** The spec directory of the main checkout, when this is a git worktree of it. */
function mainSpec() {
  try {
    const common = execFileSync('git', ['rev-parse', '--git-common-dir'], {
      cwd: SPEC,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const main = join(dirname(resolve(SPEC, common)), 'spec');
    return main === resolve(SPEC) ? null : main;
  } catch {
    return null;
  }
}

const lacking = () => SETS.filter(([name, commit]) => !holds(join(SPEC, name), commit));

const LOCK_DIR = join(SPEC, '.ensure-qti2.lock');
/** A lock this old is of a run that was killed. */
const STALE_MS = 15 * 60_000;
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function lock() {
  for (;;) {
    try {
      mkdirSync(LOCK_DIR);
      return;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
    try {
      if (Date.now() - statSync(LOCK_DIR).mtimeMs > STALE_MS) rmSync(LOCK_DIR, { recursive: true });
      else sleep(250);
    } catch {
      // Released between the two calls.
    }
  }
}

function fetchCorpus() {
  let missing = lacking();
  const from = missing.length ? mainSpec() : null;
  if (from) {
    for (const [name, commit] of missing) {
      if (!holds(join(from, name), commit)) continue;
      // Appears in one step: a half copy already holds the stamp that says it is complete.
      const half = join(LOCK_DIR, name);
      cpSync(join(from, name), half, { recursive: true });
      rmSync(join(SPEC, name), { recursive: true, force: true });
      renameSync(half, join(SPEC, name));
      console.log(`${name}: copied from ${from}`);
    }
    missing = lacking();
  }
  if (!missing.length) return;
  // The fetch rewrites the committed lock file; a test run must leave the checkout as it was.
  const lockFile = join(SPEC, 'sources-qti2.lock.json');
  const committed = readFileSync(lockFile);
  try {
    execFileSync(process.execPath, [join(TOOLS, 'fetch-qti2.mjs')], { stdio: 'inherit' });
  } finally {
    writeFileSync(lockFile, committed);
  }
}

if (lacking().length) {
  lock();
  try {
    fetchCorpus();
  } finally {
    rmSync(LOCK_DIR, { recursive: true, force: true });
  }
}
