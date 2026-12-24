import { parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { itemInfoOf } from './useTest';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (refs: string) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q1" title="One" adaptive="false" time-dependent="false" xml:lang="en">
  ${refs}
  <qti-item-body><p>Q</p></qti-item-body>
</qti-assessment-item>`;

describe('itemInfoOf: the shared texts of an item (walkthrough 23 Dec, K5)', () => {
  it('[info§7.6] names a shared text by the title of its reference, else by its file', () => {
    parseItem(item(''));
    expect(itemInfoOf(item(''))?.stimuli).toEqual([]);
    expect(
      itemInfoOf(
        item(
          '<qti-assessment-stimulus-ref identifier="bees" href="../stimuli/bees.xml" title="The life of a bee"/>' +
            '<qti-assessment-stimulus-ref identifier="map" href="../stimuli/map.xml"/>',
        ),
      )?.stimuli,
    ).toEqual(['The life of a bee', 'map']);
  });
});
