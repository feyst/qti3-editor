import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string): unknown =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

interface TauriConfig {
  version: string;
  build: { frontendDist: string; beforeBuildCommand: string };
  bundle: {
    license: string;
    macOS: { signingIdentity: string; minimumSystemVersion: string };
    resources: Record<string, string>;
    linux: Record<
      'deb' | 'rpm' | 'appimage',
      { files: Record<string, string>; depends?: string[]; recommends?: string[] }
    >;
  };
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

  it('asks macOS 13.3 or later: the WebKit (Safari 16.4) the build and the player need (ADR 0004)', () => {
    expect(config.bundle.macOS.minimumSystemVersion).toBe('13.3');
  });

  it('ships the GPL text and the notices as files in every installer (ADR 0003)', () => {
    const names = ['LICENSE.txt', 'LICENSE-MIT.txt', 'NOTICE.txt', 'THIRD-PARTY-NOTICES-RUST.txt'];
    const target = (files: Record<string, string>): string[] =>
      Object.keys(files).map((p) => p.replace(/^.*\//, ''));
    expect(Object.values(config.bundle.resources).sort()).toEqual(
      names.map((n) => `licenses/${n}`).sort(),
    );
    for (const kind of ['deb', 'rpm', 'appimage'] as const)
      expect(target(config.bundle.linux[kind].files)).toEqual(expect.arrayContaining(names));
    expect(Object.keys(config.bundle.linux.deb.files)).toContain(
      '/usr/share/doc/qti-3-editor/copyright',
    );
    // every source file exists
    for (const src of [
      ...Object.keys(config.bundle.resources),
      ...Object.values(config.bundle.linux.deb.files),
    ])
      expect(() => readFileSync(new URL(`../src-tauri/${src}`, import.meta.url))).not.toThrow();
  });

  // deb and rpm are the standard Linux installers (ADR 0004, aanvulling 2026-12-26); without the
  // AppImage's own GStreamer, the preview plays audio and video with the plugins of the system.
  it('deb and rpm bring the GStreamer plugins the media preview needs', () => {
    const { deb, rpm } = config.bundle.linux;
    expect(deb.depends).toEqual(['gstreamer1.0-plugins-base', 'gstreamer1.0-plugins-good']);
    expect(deb.recommends).toContain('gstreamer1.0-libav');
    expect(rpm.depends).toEqual(['gstreamer1-plugins-base', 'gstreamer1-plugins-good']);
    expect(rpm.recommends).toContain('gstreamer1-plugin-openh264');
  });
});
