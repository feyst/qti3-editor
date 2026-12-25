// What Shift+F10 offers in a text with a page of its own: a shared text has a qti-catalog-info
// (info§4.3), a file that items include has none (info§5.26).
import { describe, expect, it } from 'vitest';
import { stimulusCatalogHost } from './a11y/stimulusCatalogHost';
import type { ShellController } from './controller';
import { flowPlane } from './flowPlane';
import { notInIncludedFiles, notInPlanes } from './planeMenu';

const controllerWith = (xml: string) =>
  ({
    packageData: () => ({ files: [{ path: 'a.xml', bytes: new TextEncoder().encode(xml) }] }),
  }) as unknown as ShellController;

describe('a page of its own', () => {
  it('[info§5.26] the cards of the catalog are offered for a shared text and not for an included file', () => {
    expect(notInPlanes('a11y.glossary')).toBe(false);
    expect(notInIncludedFiles('a11y.glossary')).toBe(true);
    expect(notInIncludedFiles('a11y.alternatives')).toBe(true);
    expect(notInIncludedFiles('table.rowAbove')).toBe(false);
    const off = flowPlane.register({
      editor: {} as never,
      openDialog: () => undefined,
    });
    expect(stimulusCatalogHost(controllerWith('<div><p>x</p></div>'), 'a.xml')).toBeNull();
    expect(
      stimulusCatalogHost(controllerWith('<qti-assessment-stimulus/>'), 'a.xml'),
    ).not.toBeNull();
    off();
  });
});
