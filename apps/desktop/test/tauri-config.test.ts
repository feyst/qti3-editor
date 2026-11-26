import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string): unknown =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

interface TauriConfig {
  version: string;
  build: { frontendDist: string; beforeBuildCommand: string };
  bundle: { license: string; macOS: { signingIdentity: string } };
}

const config = read('../src-tauri/tauri.conf.json') as TauriConfig;
const pkg = read('../package.json') as { version: string };

describe('tauri.conf.json', () => {
  it('uses the Tauri build of the web app as frontend (ADR 0004)', () => {
    expect(config.build.frontendDist).toBe('../../web/dist-tauri');
    expect(config.build.beforeBuildCommand).toContain('build:tauri');
  });

  it('keeps the app version in sync with package.json', () => {
    expect(config.version).toBe(pkg.version);
  });

  it('declares GPL-3.0-only for installers and ad-hoc signs on macOS (ADR 0003, 0004)', () => {
    expect(config.bundle.license).toBe('GPL-3.0-only');
    expect(config.bundle.macOS.signingIdentity).toBe('-');
  });
});
