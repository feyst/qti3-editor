import { createItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { nodeType } from '../../src/page/schemaAccess';
import {
  createDrawing,
  pictureOf,
  setPicture,
  setStoredAs,
  storedAs,
} from '../../src/view/interactions/drawing';
import {
  addType,
  createUpload,
  isMimeType,
  removeType,
  typesOf,
} from '../../src/view/interactions/upload';
import { framePrompt, withFramePrompt } from '../../src/view/interactions/ixCommon';
import { writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';

function write(xml: XmlElement): string {
  const item = createItem({ identifier: 'i', title: 't', lang: 'en' });
  const doc = nodeType('doc').create(null, [nodeType('interaction').create({ xml, key: [] })]);
  return serializeItem(writeItem(item, doc));
}

describe('drawing (overige.md 7.3)', () => {
  const made = () =>
    createDrawing('RESPONSE', { src: 'images/plan.svg', alt: 'Floor plan of a flat.' }).xml;

  it('img, picture and object are valid; the description comes along', async () => {
    const img = made();
    const picture = setStoredAs(img, 'picture');
    const object = setStoredAs(img, 'object');
    expect(storedAs(picture)).toBe('picture');
    expect(pictureOf(object).description).toBe('Floor plan of a flat.');
    const out = { img: write(img), picture: write(picture), object: write(object) };
    expect(out.img).toContain('base-type="file"');
    expect(out.img).toContain('alt="Floor plan of a flat."');
    expect(out.picture).toContain('<picture>');
    expect(out.object).toContain('<object data="images/plan.svg"');
    const r = await validateXsd(out);
    for (const [n, v] of Object.entries(r)) expect(v.valid, `${n}: ${v.errors.join()}`).toBe(true);
  });

  it('refuses an empty description (ALT-01, no decorative)', () => {
    expect(setPicture(made(), { description: '  ' }).ok).toBe(false);
    const next = setPicture(made(), { description: 'New', width: '560', height: '320' });
    expect(next.ok).toBe(true);
    expect(write(next.xml)).toContain('width="560"');
  });
});

describe('upload (overige.md 7.4)', () => {
  it('no rows means no type attribute; rows are a list', async () => {
    const none = createUpload('RESPONSE').xml;
    expect(write(none)).not.toContain(' type=');
    let xml = addType(none, 'application/pdf').xml;
    xml = addType(xml, 'image/png').xml;
    xml = addType(xml, 'image/png').xml;
    expect(typesOf(xml)).toEqual(['application/pdf', 'image/png']);
    const out = write(xml);
    expect(out).toContain('type="application/pdf image/png"');
    expect(out).toContain('base-type="file"');
    const r = await validateXsd({ upload: out, none: write(none) });
    for (const [n, v] of Object.entries(r)) expect(v.valid, `${n}: ${v.errors.join()}`).toBe(true);
    expect(write(removeType(removeType(xml, 'image/png'), 'application/pdf'))).not.toContain(
      ' type=',
    );
  });

  it('checks the shape of another type', () => {
    expect(isMimeType('application/x-example')).toBe(true);
    expect(isMimeType('image/svg+xml')).toBe(true);
    expect(isMimeType('pdf')).toBe(false);
    expect(addType(createUpload('R').xml, 'not a type').ok).toBe(false);
  });

  it('[asi-3.0.1:qti-prompt] the prompt for Properties: plain text is read and written, a prompt with markup only read', async () => {
    const made = createUpload('RESPONSE').xml;
    expect(framePrompt(made)).toEqual({ text: '', plain: true });
    const set = withFramePrompt(made, 'Hand in your essay as a PDF.');
    expect(framePrompt(set)).toEqual({ text: 'Hand in your essay as a PDF.', plain: true });
    const out = write(set);
    expect(out).toContain('<qti-prompt>Hand in your essay as a PDF.</qti-prompt>');
    const r = await validateXsd({ upload: out });
    expect(r['upload']?.valid, r['upload']?.errors.join()).toBe(true);
    // A prompt with markup (read from a file) stays as it is.
    const rich: XmlElement = {
      ...set,
      children: set.children.map((c) =>
        c.kind === 'element' && c.name === 'qti-prompt'
          ? {
              ...c,
              children: [
                {
                  kind: 'element',
                  name: 'strong',
                  prefix: null,
                  ns: null,
                  namespaces: {},
                  attributes: {},
                  children: [{ kind: 'text', value: 'Hand in' }],
                },
              ],
            }
          : c,
      ),
    };
    expect(framePrompt(rich)).toEqual({ text: 'Hand in', plain: false });
    expect(withFramePrompt(rich, 'Other')).toBe(rich);
  });
});
