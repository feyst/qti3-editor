import { describe, expect, it } from 'vitest';
// @ts-expect-error: a plain script without types
import { latestJson, REQUIRED, targetsOf } from '../updater/latest-json.mjs';

interface Latest {
  version: string;
  platforms: Record<string, { signature: string; url: string }>;
}
const targets = targetsOf as (name: string) => string[];
const latest = latestJson as (input: object) => Latest;
const required = REQUIRED as string[];

// The names tauri-action gives the files of a release.
const FILES = [
  'QTI.3.Editor_0.2.0_x64-setup.exe',
  'QTI.3.Editor_0.2.0_arm64-setup.exe',
  'QTI.3.Editor_0.2.0_x64_en-US.msi',
  'QTI.3.Editor_0.2.0_arm64_en-US.msi',
  'QTI.3.Editor_universal.app.tar.gz',
  'QTI.3.Editor_0.2.0_amd64.deb',
  'QTI.3.Editor_0.2.0_arm64.deb',
  'QTI.3.Editor-0.2.0-1.x86_64.rpm',
  'QTI.3.Editor-0.2.0-1.aarch64.rpm',
];
const input = (files: string[]) => ({
  version: '0.2.0',
  url: 'https://example.org/v0.2.0',
  date: '2026-12-26T00:00:00Z',
  signatures: Object.fromEntries(files.map((name) => [name, `signature of ${name}`])),
});

describe('latest.json for the updater (ADR 0075)', () => {
  it('offers each system and processor the installer it came from', () => {
    const { platforms } = latest(input(FILES));
    expect(Object.keys(platforms).sort()).toEqual([...required].sort());
    expect(platforms['windows-aarch64-nsis']).toEqual({
      signature: 'signature of QTI.3.Editor_0.2.0_arm64-setup.exe',
      url: 'https://example.org/v0.2.0/QTI.3.Editor_0.2.0_arm64-setup.exe',
    });
    expect(platforms['darwin-aarch64']).toEqual(platforms['darwin-x86_64']);
  });

  it('is not made when an installer or its signature is missing', () => {
    expect(() => latest(input(FILES.filter((name) => !name.includes('arm64-setup'))))).toThrow(
      'No signed update for windows-aarch64-nsis',
    );
  });

  it('takes no other files', () => {
    expect(targets('SHA256SUMS.txt')).toEqual([]);
    expect(targets('QTI.3.Editor_0.2.0_universal.dmg')).toEqual([]);
  });
});
