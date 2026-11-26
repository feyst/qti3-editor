/** Minimal documents for the harness self-tests. */
export const ASI = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

export function minimalItem(
  attrs = 'identifier="item-1" title="Item" time-dependent="false"',
): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${ASI}" ${attrs} xml:lang="en">
  <qti-item-body>
    <p>Hello</p>
  </qti-item-body>
</qti-assessment-item>
`;
}

export function minimalStimulus(bodyAttrs = ''): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${ASI}" identifier="stim-1" title="Stimulus" xml:lang="en">
  <qti-stimulus-body${bodyAttrs ? ` ${bodyAttrs}` : ''}>
    <p>Read this.</p>
  </qti-stimulus-body>
</qti-assessment-stimulus>
`;
}
