import { isSaveLeftover } from '@qti3-editor/platform';
import { cp } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';

// ADR 0013: the backups and the journal of a save to a folder are no part of a package. The platform and the package
// reader of the model each know their names; they must agree, so that neither a packing list nor an export holds one.
const NAMES = [
  '.qti-editor-journal.json',
  '.qti-editor-old-0',
  '.qti-editor-old-99',
  '.qti-editor-old-',
  '.qti-editor-old-x',
  'items/.qti-editor-old-0',
  '.qti-editor-journal.json.bak',
  'qti-editor-old-0',
  'items/a.xml',
];

describe('the files of a save to a folder (ADR 0013)', () => {
  it.each(NAMES)('the platform and the package reader agree about %s', (name) => {
    const read = cp.readPackage([
      [
        'imsmanifest.xml',
        cp.textToBytes(
          '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M"><metadata/><organizations/><resources/></manifest>',
        ),
      ],
      [name, cp.textToBytes('x')],
    ]);
    const kept = read.package?.files.has(name) ?? false;
    expect(kept).toBe(!isSaveLeftover(name));
  });
});
