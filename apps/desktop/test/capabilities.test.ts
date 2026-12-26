import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

interface Capability {
  windows: string[];
  remote?: unknown;
  permissions: (string | { identifier: string; allow?: { path: string }[] })[];
}
const capability = JSON.parse(read('../src-tauri/capabilities/default.json')) as Capability;
const identifiers = capability.permissions.map((p) => (typeof p === 'string' ? p : p.identifier));

describe('capabilities (ADR 0004: minimal permissions, user-chosen paths only)', () => {
  // Every permission, and every path a permission names: a new one is a decision (ADR 0004) and changes this list.
  const leftovers = ['**/.qti-editor-old-*', '**/.qti-editor-journal.json'];
  const appData = [
    '$APPDATA/recent.json',
    ...['recovery', 'recovery-live', 'recovery-drafts'].flatMap((folder) => [
      `$APPDATA/${folder}`,
      `$APPDATA/${folder}/**`,
    ]),
  ];
  const allowed: Record<string, string[] | null> = {
    'core:default': null,
    'core:window:allow-set-title': null,
    'core:window:allow-destroy': null,
    'core:webview:allow-create-webview-window': null,
    // Exit: the asked window comes to the front, the asking one needs the others' labels.
    'core:window:allow-set-focus': null,
    'core:window:allow-get-all-windows': null,
    'allow-exit-app': null,
    // The updater's own commands; without the Cargo feature `updater` they find nothing (docs/release.md).
    'allow-update-check': null,
    'allow-update-download': null,
    'allow-update-install': null,
    'allow-release-granted-path': null,
    'allow-write-file-atomic': null,
    'allow-open-external': null,
    'allow-show-in-folder': null,
    'allow-allow-with-extension': null,
    // Media next to a loose item: checked in Rust, no scope of its own (read_beside.rs, ADR 0004).
    'allow-read-beside': null,
    'dialog:allow-open': null,
    'dialog:allow-save': null,
    'dialog:allow-message': null,
    'dialog:allow-ask': null,
    'fs:allow-read-file': leftovers,
    'fs:allow-write-file': null,
    'fs:allow-read-dir': null,
    'fs:allow-mkdir': null,
    'fs:allow-remove': leftovers,
    'fs:allow-exists': leftovers,
    'fs:scope': appData,
  };

  it('grants exactly the permissions the app uses, each with exactly its own paths', () => {
    const granted = Object.fromEntries(
      capability.permissions.map((p) =>
        typeof p === 'string' ? [p, null] : [p.identifier, (p.allow ?? []).map((a) => a.path)],
      ),
    );
    expect(identifiers).toHaveLength(new Set(identifiers).size);
    expect(granted).toEqual(allowed);
    for (const p of capability.permissions) {
      if (typeof p !== 'string') expect(Object.keys(p).sort()).toEqual(['allow', 'identifier']);
    }
  });

  it('opens up only named parts of the app-data folder in advance, never a broad scope', () => {
    const forbidden = identifiers.filter((id) =>
      /(^|:)allow-all($|-)|^fs:default$|scope-|fs:allow-rename|fs:allow-copy|^(shell|opener|http|process):/.test(
        id,
      ),
    );
    expect(forbidden).toEqual([]);
    expect(capability.remote).toBeUndefined();
    // Not the folder itself: granted-paths.json is in it.
    expect(appData.filter((path) => /^\$APPDATA(\/\*.*)?$|granted/.test(path))).toEqual([]);
  });

  it('applies to the main window and windows opened through "New window"', () => {
    expect(capability.windows).toEqual(['main', 'window-*']);
  });

  it('registers fs and dialog, and our own granted_paths instead of the persisted-scope plugin', () => {
    const main = read('../src-tauri/src/main.rs');
    const cargo = read('../src-tauri/Cargo.toml');
    for (const plugin of ['tauri_plugin_fs', 'tauri_plugin_dialog']) {
      expect(main).toContain(`${plugin}::init()`);
    }
    for (const crate of ['tauri-plugin-fs', 'tauri-plugin-dialog']) {
      expect(cargo).toContain(crate);
    }
    // ADR 0004: the persisted-scope plugin cannot revoke paths and grows without limit.
    expect(main).not.toContain('persisted_scope');
    expect(cargo).not.toContain('persisted-scope');
    // fs must be registered before granted_paths::init (it needs the fs scope).
    expect(main.indexOf('tauri_plugin_fs::init')).toBeLessThan(main.indexOf('granted_paths::init'));
    expect(main).toContain('granted_paths::release_granted_path');
  });

  it('only registers a command that removes paths, and keeps the list away from the webview', () => {
    const rust = read('../src-tauri/src/granted_paths.rs');
    const build = read('../src-tauri/build.rs');
    expect(build).toContain('release_granted_path');
    expect(rust).toContain('forbid_file');
    expect(rust).toContain('Event::PathAllowed');
    // The command must not be able to grant: no allow_* call outside the start-up restore.
    const command = rust.slice(rust.indexOf('pub fn release_granted_path'));
    expect(command).not.toMatch(/allow_(file|directory)/);
  });
});
