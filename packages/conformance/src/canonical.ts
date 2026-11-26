import { runXmllint } from '@qti3-editor/xmllint-runner';

export interface CanonicalOptions {
  /**
   * Drops whitespace-only text between tags before canonicalising. Use it to compare documents
   * that differ only in indentation. It also drops such whitespace in mixed content, so do not
   * use it where that distinction matters.
   */
  readonly ignoreInterElementWhitespace?: boolean;
}

/**
 * W3C Canonical XML (C14N 1.0, via libxml2) of a document: attribute order, quote style,
 * empty-element notation and namespace declaration placement no longer matter. This is the
 * "semantic" comparison basis of the round-trip tests (06, laag 2).
 */
export async function canonicalXml(xml: string, options: CanonicalOptions = {}): Promise<string> {
  const input = options.ignoreInterElementWhitespace ? xml.replace(/>\s+</g, '><') : xml;
  const r = await runXmllint({ xml: input, normalization: 'c14n' });
  if (r.errors.length > 0) {
    throw new Error(`cannot canonicalise: ${r.errors.map((e) => e.message.trim()).join('; ')}`);
  }
  return r.normalized;
}

/** Asserts that two documents are equal after canonicalisation; the message shows both. */
export async function expectSameXml(
  actual: string,
  expected: string,
  options: CanonicalOptions = {},
): Promise<void> {
  const [a, e] = await Promise.all([
    canonicalXml(actual, options),
    canonicalXml(expected, options),
  ]);
  if (a === e) return;
  let i = 0;
  while (i < a.length && i < e.length && a[i] === e[i]) i++;
  const ctx = (s: string): string => s.slice(Math.max(0, i - 60), i + 100).replaceAll('\n', '\\n');
  throw new Error(
    `XML differs after canonicalisation at offset ${String(i)}:\n  actual:   ...${ctx(a)}\n  expected: ...${ctx(e)}`,
  );
}
