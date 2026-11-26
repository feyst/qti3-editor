import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

interface Capability {
  windows: string[];
  permissions: (string | { identifier: string })[];
}
const capability = JSON.parse(read('../src-tauri/capabilities/default.json')) as Capability;
const identifiers = capability.permissions.map((p) => (typeof p === 'string' ? p : p.identifier));

describe('capabilities (ADR 0004: minimal permissions, user-chosen paths only)', () => {
  it('grants what the platform storage uses', () => {
    expect(identifiers).toEqual(
      expect.arrayContaining([
        'allow-release-granted-path',
        'dialog:allow-open',
        'dialog:allow-save',
        'dialog:allow-ask',
        'dialog:allow-message',
        'fs:allow-read-file',
        'fs:allow-write-file',
        'fs:allow-read-dir',
        'fs:allow-mkdir',
        'fs:allow-remove',
        'fs:allow-exists',
        'core:window:allow-set-title',
        'core:window:allow-destroy',
        'core:webview:allow-create-webview-window',
      ]),
    );
  });

  it('opens up only the app-data folder in advance, never a broad scope', () => {
    expect(identifiers).toContain('fs:scope-appdata-recursive');
    expect(identifiers).not.toContain('fs:default');
    const forbidden = identifiers.filter((id) =>
      /scope-(home|desktop|document|download|\*)|allow-all|fs:allow-rename|fs:allow-copy/.test(id),
    );
    expect(forbidden).toEqual([]);
    expect(capability.permissions.every((p) => typeof p === 'string')).toBe(true);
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
