import { describe, expect, it } from 'vitest';
import { cp, validation } from '../src';
import { validateXsd } from './helpers/validate';

describe('an empty package', () => {
  it('[cp-3.0.1:imscp:resources] has a manifest with an empty resources element that is valid against the CP XSD', async () => {
    const pkg = cp.createEmptyPackage('my package');
    const written = cp.writePackage(pkg);
    const xml = cp.bytesToText(written.files.get('imsmanifest.xml') ?? new Uint8Array());
    expect(xml).toMatch(/<resources\s*\/>|<resources>\s*<\/resources>/);
    expect((await validateXsd({ m: xml }))['m']).toMatchObject({ valid: true });
  });

  it('[cp-3.0.1:imscp:resources] is read again as a package without resources and has no validation errors', () => {
    const written = cp.writePackage(cp.createEmptyPackage());
    const read = cp.readPackage(written.files).package;
    if (!read) throw new Error('not read');
    expect(cp.getResources(read.manifest.root)).toEqual([]);
    const problems = [
      ...validation
        .validatePackage({
          entries: [...written.files.keys()],
          manifest: read.manifest,
          documents: new Map(),
        })
        .values(),
    ].flat();
    expect(problems.filter((p) => p.severity === 'error')).toEqual([]);
  });
});
