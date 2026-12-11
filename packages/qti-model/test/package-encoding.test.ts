import { describe, expect, it } from 'vitest';
import { cp, parseDocument } from '../src';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (id: string, decl = '<?xml version="1.0" encoding="UTF-8"?>'): string =>
  `${decl}\n<qti-assessment-item xmlns="${NS}" identifier="${id}" title="Één vraag €" adaptive="false" time-dependent="false"><qti-item-body><p>Zoë – 日本語</p></qti-item-body></qti-assessment-item>`;

function utf16(text: string, order: 'le' | 'be', bom: boolean): Uint8Array {
  const units = Array.from(text).flatMap((ch) => {
    const c = ch.codePointAt(0) as number;
    if (c < 0x10000) return [c];
    const v = c - 0x10000;
    return [0xd800 + (v >> 10), 0xdc00 + (v & 0x3ff)];
  });
  const out = new Uint8Array((units.length + (bom ? 1 : 0)) * 2);
  const all = bom ? [0xfeff, ...units] : units;
  all.forEach((u, i) => {
    out[2 * i] = order === 'le' ? u & 0xff : u >> 8;
    out[2 * i + 1] = order === 'le' ? u >> 8 : u & 0xff;
  });
  return out;
}

const latin1 = (text: string): Uint8Array =>
  Uint8Array.from(Array.from(text, (c) => c.charCodeAt(0)));

describe('bytesToText: other encodings than UTF-8 (XML 1.0 appendix F)', () => {
  const text = item('q1', '<?xml version="1.0" encoding="UTF-16"?>');

  it.each([
    ['UTF-16 LE with a byte order mark', utf16(text, 'le', true)],
    ['UTF-16 BE with a byte order mark', utf16(text, 'be', true)],
    ['UTF-16 LE without a mark (the declaration starts with "<\\0?\\0")', utf16(text, 'le', false)],
    ['UTF-16 BE without a mark', utf16(text, 'be', false)],
  ])('reads %s', (_name, bytes) => {
    expect(cp.bytesToText(bytes)).toBe(text);
  });

  it('reads UTF-8 with a mark as before, and plain UTF-8', () => {
    const utf8 = cp.textToBytes(item('q1'));
    expect(cp.bytesToText(utf8)).toBe(item('q1'));
    expect(cp.bytesToText(Uint8Array.from([0xef, 0xbb, 0xbf, ...utf8]))).toBe(item('q1'));
  });

  it('respects an encoding declaration of a single-byte encoding', () => {
    const decl = '<?xml version="1.0" encoding="ISO-8859-1"?>';
    const source = `${decl}<a>Zoë é</a>`;
    expect(cp.bytesToText(latin1(source))).toBe(source);
  });

  it('a declaration that names an encoding the runtime does not know is read as UTF-8', () => {
    const source = '<?xml version="1.0" encoding="x-nonsense"?><a>é</a>';
    expect(cp.bytesToText(cp.textToBytes(source))).toBe(source);
  });
});

describe('a package with UTF-16 documents (impl§6)', () => {
  function sample(): Array<[string, Uint8Array]> {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.addItem(pkg, parseDocument(item('q1')) as never, { path: 'items/q1.xml' });
    return [...cp.writePackage(pkg).files];
  }

  it('opens an item and a manifest in UTF-16', () => {
    const files = sample().map(([p, b]) => {
      if (!p.endsWith('.xml')) return [p, b] as const;
      return [
        p,
        utf16(cp.bytesToText(b).replace('encoding="UTF-8"', 'encoding="UTF-16"'), 'le', true),
      ] as const;
    });
    const r = cp.readPackage(files);
    expect(r.package).toBeDefined();
    expect(r.messages.filter((m) => m.severity === 'error')).toEqual([]);
    const doc = parseDocument(cp.bytesToText(r.package?.files.get('items/q1.xml') as Uint8Array));
    expect(doc.root.attributes['identifier']).toBe('q1');
  });

  it('says that a file is converted, and writes UTF-8 with an UTF-8 declaration', () => {
    const files = sample().map(([p, b]) => {
      if (p !== 'items/q1.xml') return [p, b] as const;
      return [
        p,
        utf16(cp.bytesToText(b).replace('encoding="UTF-8"', 'encoding="UTF-16"'), 'be', true),
      ] as const;
    });
    const opened = cp.readPackage(files);
    const read = opened.messages.find((m) => m.code === 'cp.encoding-converted');
    expect(read?.severity).toBe('warning');
    expect(read?.params).toMatchObject({ path: 'items/q1.xml', encoding: 'UTF-16' });
    const out = cp.writePackage(opened.package as cp.QtiPackage);
    const bytes = out.files.get('items/q1.xml') as Uint8Array;
    expect(bytes[0]).toBe(0x3c); // "<": no byte order mark, not UTF-16
    const written = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    expect(written).toContain('encoding="UTF-8"');
    expect(written).toContain('Zoë – 日本語');
    expect(out.messages.some((m) => m.code === 'cp.encoding-converted')).toBe(true);
  });

  it('a UTF-8 package gets no such message', () => {
    const r = cp.readPackage(sample());
    expect(r.messages.some((m) => m.code === 'cp.encoding-converted')).toBe(false);
  });
});
