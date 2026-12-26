// Writes latest.json, the file in which the installed app sees that there is a newer version
// (docs/release.md, ADR 0075).
//
//   node updater/latest-json.mjs --assets <folder> --version <x.y.z> --url <folder of the downloads> --out <file>
//
// The folder has the installers and their .sig files, named as in the release. tauri-action can make
// this file too, but there every build job adds its part to the same file, and its links go through
// api.github.com, which takes 60 requests an hour from one address: too few for a school.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ARCH = {
  x64: 'x86_64',
  amd64: 'x86_64',
  x86_64: 'x86_64',
  arm64: 'aarch64',
  aarch64: 'aarch64',
};
/** The updater looks for `{os}-{arch}-{installer}`: an app is updated with the installer it came from. */
const KINDS = [
  [/_(x64|arm64)-setup\.exe$/, 'windows', 'nsis'],
  [/_(x64|arm64)_[\w-]+\.msi$/, 'windows', 'msi'],
  [/_(amd64|arm64)\.deb$/, 'linux', 'deb'],
  [/\.(x86_64|aarch64)\.rpm$/, 'linux', 'rpm'],
  [/_(amd64|aarch64)\.AppImage$/, 'linux', 'appimage'],
];
/** What every release has to offer; without one of these, some users would stay behind unnoticed. */
export const REQUIRED = [
  ...['x86_64', 'aarch64'].flatMap((arch) => [
    `windows-${arch}-nsis`,
    `windows-${arch}-msi`,
    `linux-${arch}-deb`,
    `linux-${arch}-rpm`,
    `darwin-${arch}`,
  ]),
];

/** The updater targets that a release file serves; none for a file that is not an installer. */
export function targetsOf(name) {
  // One file for both kinds of Mac.
  if (name.endsWith('_universal.app.tar.gz')) return ['darwin-x86_64', 'darwin-aarch64'];
  for (const [pattern, os, installer] of KINDS) {
    const arch = pattern.exec(name)?.[1];
    if (arch) return [`${os}-${ARCH[arch]}-${installer}`];
  }
  return [];
}

/** `signatures`: file name to the content of its .sig file. */
export function latestJson({ version, url, signatures, date, required = REQUIRED }) {
  const platforms = {};
  for (const [name, signature] of Object.entries(signatures)) {
    for (const target of targetsOf(name)) {
      platforms[target] = { signature, url: `${url}/${encodeURIComponent(name)}` };
    }
  }
  const missing = required.filter((target) => !platforms[target]);
  if (missing.length) throw new Error(`No signed update for ${missing.join(', ')}`);
  return { version, notes: '', pub_date: date, platforms };
}

function main() {
  const { values: args } = parseArgs({
    options: {
      assets: { type: 'string' },
      version: { type: 'string' },
      url: { type: 'string' },
      out: { type: 'string' },
      // The trial makes one installer only.
      partial: { type: 'boolean', default: false },
    },
  });
  if (!args.assets || !args.version || !args.url || !args.out) {
    throw new Error('--assets, --version, --url and --out are needed');
  }
  const signatures = Object.fromEntries(
    readdirSync(args.assets)
      .filter((name) => name.endsWith('.sig'))
      .map((name) => [name.slice(0, -4), readFileSync(join(args.assets, name), 'utf8').trim()]),
  );
  const json = latestJson({
    version: args.version,
    url: args.url,
    signatures,
    date: new Date().toISOString(),
    ...(args.partial ? { required: [] } : {}),
  });
  if (!Object.keys(json.platforms).length) throw new Error(`No signed updates in ${args.assets}`);
  writeFileSync(args.out, `${JSON.stringify(json, null, 2)}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
