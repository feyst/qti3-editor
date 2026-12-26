// Lays out the folder that makeappx packs into the MSIX for the Microsoft Store (ADR 0074):
// the program, the license files, the logos and AppxManifest.xml.
//
//   node store/msix-layout.mjs --exe <file> --icons <folder> --out <folder> --arch <x64|arm64> [--trial]
//
// The identity comes from Partner Center (Product identity) through the environment:
// MSSTORE_IDENTITY_NAME, MSSTORE_PUBLISHER and MSSTORE_PUBLISHER_DISPLAY_NAME. `--trial` uses a
// made-up identity and version, for a package that is only installed on a build machine.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const tauriDir = fileURLToPath(new URL('../src-tauri/', import.meta.url));
const LOGOS = ['StoreLogo.png', 'Square44x44Logo.png', 'Square150x150Logo.png'];
export const TRIAL = {
  name: 'QTI3Editor.Trial',
  publisher: 'CN=QTI3 Editor Trial',
  publisherDisplayName: 'QTI 3 Editor trial build',
};

/** The Store wants four numbers: the first not 0, the last always 0 (the Store sets that one). */
export function storeVersion(version) {
  const match = /^([1-9]\d*)\.(\d+)\.(\d+)$/.exec(version);
  if (!match || match.slice(1).some((part) => Number(part) > 65535)) {
    throw new Error(
      `Version ${version} cannot go to the Microsoft Store: it takes x.y.z, from 1.0.0 on, without a suffix`,
    );
  }
  return `${version}.0`;
}

const escapeXml = (text) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  );

/** The manifest template with its values; an empty or unknown value is an error. */
export function fillManifest(template, values) {
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => {
    if (!values[key]) throw new Error(`No value for ${key} in AppxManifest.xml`);
    return escapeXml(values[key]);
  });
}

function main() {
  const { values: args } = parseArgs({
    options: {
      exe: { type: 'string' },
      icons: { type: 'string' },
      out: { type: 'string' },
      arch: { type: 'string' },
      trial: { type: 'boolean', default: false },
    },
  });
  if (!args.exe || !args.icons || !args.out || !args.arch) {
    throw new Error('--exe, --icons, --out and --arch are needed');
  }

  const config = JSON.parse(readFileSync(join(tauriDir, 'tauri.conf.json'), 'utf8'));
  const identity = args.trial
    ? TRIAL
    : {
        name: process.env.MSSTORE_IDENTITY_NAME,
        publisher: process.env.MSSTORE_PUBLISHER,
        publisherDisplayName: process.env.MSSTORE_PUBLISHER_DISPLAY_NAME,
      };
  const template = readFileSync(new URL('./AppxManifest.xml', import.meta.url), 'utf8');
  const manifest = fillManifest(template.replace(/<!--[^]*?-->\n?/, ''), {
    NAME: identity.name,
    PUBLISHER: identity.publisher,
    ARCH: args.arch,
    PUBLISHER_DISPLAY_NAME: identity.publisherDisplayName,
    VERSION: args.trial ? '1.0.0.0' : storeVersion(config.version),
    DISPLAY_NAME: config.productName,
    DESCRIPTION: config.bundle.shortDescription,
  });

  const copy = (from, to) => {
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  };
  copy(args.exe, join(args.out, basename(args.exe)));
  // The same license files as in the other installers (LICENSING.md).
  for (const [from, to] of Object.entries(config.bundle.resources)) {
    copy(resolve(tauriDir, from), join(args.out, to));
  }
  for (const logo of LOGOS) copy(join(args.icons, logo), join(args.out, 'Assets', logo));
  writeFileSync(join(args.out, 'AppxManifest.xml'), manifest);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
