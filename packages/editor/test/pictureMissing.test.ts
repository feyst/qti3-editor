// @vitest-environment jsdom
// A picture whose file is not there (not in the package, a broken address) shows its name where the
// picture would be (testdoorloop 2); Problems names the file too (PKG-01, qti-model).
import { parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor, type PageEditorCallbacks } from '../src/view';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q1" title="Plant" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p><img src="images/plant.png" alt="A plant" width="600" height="380"/></p></qti-item-body>
</qti-assessment-item>`;

describe('a picture that cannot be loaded', () => {
  it('shows "Picture not found" with the file, in the name of the frame too, until it loads', () => {
    const noop = () => undefined;
    const callbacks: PageEditorCallbacks = {
      announce: noop,
      status: noop,
      onChange: noop,
      onSelection: noop,
      onPasteReport: noop,
      requestDialog: noop,
      requestBlockMenu: noop,
      requestLeave: noop,
    };
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    createPageEditor(mount, {
      item: parseItem(ITEM),
      t: (key: string, args?: Record<string, unknown>) =>
        key.endsWith('pictureNotFoundFile') ? `Picture not found: ${String(args?.['file'])}` : key,
      itemLanguage: 'en',
      callbacks,
      label: 'Item text',
      describedBy: 'help',
    });
    const img = mount.querySelector<HTMLImageElement>('img[src="images/plant.png"]');
    if (!img) throw new Error('no picture');
    const frame = img.closest<HTMLElement>('[data-qe-object="image"]');
    if (!frame) throw new Error('no frame');
    img.dispatchEvent(new Event('error'));
    expect(frame.dataset['notFound']).toBe('true');
    expect(frame.querySelector('.qe-picture-missing')?.textContent).toBe(
      'Picture not found: images/plant.png',
    );
    expect(frame.getAttribute('aria-label')).toContain('Picture not found: images/plant.png');
    img.dispatchEvent(new Event('load'));
    expect(frame.querySelector('.qe-picture-missing')).toBeNull();
    expect(frame.getAttribute('aria-label')).not.toContain('not found');
  });
});
