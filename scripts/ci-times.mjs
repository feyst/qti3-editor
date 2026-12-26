#!/usr/bin/env node
// The job times of a CI run next to the estimate made before the first run of this workflow.
// Usage: node scripts/ci-times.mjs [run id]   (default: the last finished CI run on main; needs `gh`)
import { spawnSync } from 'node:child_process';

/**
 * Whole job in seconds, setup included: the steps from local runs on 4 cores (66da0455, load 6 to 14),
 * the setup from earlier runs on GitHub. A new or renamed job shows "-".
 */
const ESTIMATE = {
  Typecheck: 100,
  Lint: 190,
  'Format, licenses, generated files': 70,
  'Unit tests (web)': 180,
  'Unit tests (editor)': 170,
  'Unit tests (other packages)': 130,
  Build: 30,
  'E2E budget': 30,
  'E2E chromium 1/2': 170,
  'E2E chromium 2/2': 185,
  'E2E webkit 1/1': 170,
  'E2E platform (Chromium)': 45,
  'E2E web platform (Chromium, WebKit)': 220,
  'Conformance (XSD corpus, coverage)': 130,
  'Conformance (second validator, Xerces)': 25,
  'Desktop smoke test (Linux, 1/3)': 370,
  'Desktop smoke test (Linux, 2/3)': 360,
  'Desktop smoke test (Linux, 3/3)': 300,
  'Rust licenses (cargo-deny)': 80,
  'Tauri / Tauri build and test (ubuntu-22.04)': 110,
};
/** The whole run must stay under this. */
const LIMIT = 600;

function gh(...args) {
  const run = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (run.status !== 0) throw new Error(run.stderr || `gh ${args.join(' ')} failed`);
  return JSON.parse(run.stdout);
}

const id =
  process.argv[2] ??
  gh(
    'run',
    'list',
    '--workflow',
    'CI',
    '--branch',
    'main',
    '--status',
    'completed',
    '--limit',
    '1',
    '--json',
    'databaseId',
  )[0]?.databaseId;
if (!id) throw new Error('no finished CI run on main');

const view = gh('run', 'view', String(id), '--json', 'createdAt,conclusion,headSha');
// `gh run view` gives no step times; the API does.
const all = gh('api', `repos/{owner}/{repo}/actions/runs/${id}/jobs?per_page=100`).jobs;
const at = (time) => (time ? Date.parse(time) / 1000 : 0);
const start = at(view.createdAt);
const jobs = all.filter((job) => job.conclusion !== 'skipped' && at(job.completed_at) > 0);

console.log(`run ${id} (${view.headSha.slice(0, 8)}): ${view.conclusion}`);
console.log('| job | s | estimate | waited for a runner | result | longest step |');
console.log('| --- | ---: | ---: | ---: | --- | --- |');
const duration = (x) => at(x.completed_at) - at(x.started_at);
for (const job of [...jobs].sort((a, b) => duration(b) - duration(a))) {
  const step = [...(job.steps ?? [])]
    .filter((s) => at(s.completed_at) > 0)
    .sort((a, b) => duration(b) - duration(a))[0];
  console.log(
    `| ${job.name} | ${Math.round(duration(job))} | ${ESTIMATE[job.name] ?? '-'} | ${Math.round(at(job.started_at) - start)} | ${job.conclusion} | ${step ? `${step.name} (${Math.round(duration(step))} s)` : '-'} |`,
  );
}
const wall = Math.round(Math.max(...jobs.map((job) => at(job.completed_at))) - start);
const longest = Math.round(Math.max(...jobs.map(duration)));
console.log(`\nwall clock ${wall} s (limit ${LIMIT} s), longest job ${longest} s`);
process.exitCode = wall > LIMIT ? 1 : 0;
