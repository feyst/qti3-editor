/** Lexical spaces of XSD types, shared by the ASI and the MathML checks. */

/** The XSD classes JavaScript does not know, as they occur in the ASI schema. */
function jsPattern(pattern: string): string {
  return (
    pattern
      // An XML name without a colon: first character and the rest. libxml2 and Xerces read \i and
      // \c as the letters, digits and extenders of XML 1.0 Appendix B; the Unicode classes come
      // close (letter numbers such as 〇 count, ² does not). Letters added to Unicode after 2.0
      // (CJK Extension A) still pass here.
      .replaceAll('[\\i-[:]]', '[\\p{L}\\p{Nl}_]')
      .replaceAll('[\\c-[:]]', '[\\p{L}\\p{Nl}\\p{Nd}\\p{M}_.\\-·\\u0387]')
      // ASCII without some characters (the two halves of a media type).
      .replace(
        /\[\\p\{IsBasicLatin\}-\[((?:\\.|[^\]\\])*)\]\]/g,
        (_all, out: string) => `(?:(?![${out}])[\\x00-\\x7F])`,
      )
  );
}

/** The value against the XSD patterns, where they can be read as JavaScript; others pass. */
export function matchesPattern(patterns: readonly string[], value: string): boolean {
  return patterns.some((p) => {
    try {
      return new RegExp(`^(?:${jsPattern(p)})$`, 'u').test(value);
    } catch {
      return true;
    }
  });
}

/**
 * The lexical space of `xs:anyURI` as libxml2 reads it: a URI reference of RFC 3986, where the
 * characters it would escape (spaces, letters outside ASCII, `{}|`) may stand as they are.
 */
export function isAnyUri(v: string): boolean {
  // `%` starts a two-digit escape, and there is one fragment at most.
  if (/%(?![0-9A-Fa-f]{2})/.test(v) || v.indexOf('#') !== v.lastIndexOf('#')) return false;
  let rest = v.split('#')[0] ?? '';
  const scheme = /^[A-Za-z][A-Za-z0-9+.-]*:/.exec(rest);
  if (scheme) rest = rest.slice(scheme[0].length);
  // Without a scheme a colon in the first segment would make one.
  else if (/^[^/?]*:/.test(rest)) return false;
  if (rest.startsWith('//')) {
    const authority = /^\/\/([^/?]*)/.exec(rest)?.[1] ?? '';
    // The user part ends at the first `@`; libxml2 takes a port up to the largest int.
    const host = /^(\[[^\]]*\]|[^:@[\]]*)(?::(\d+))?$/.exec(
      authority.slice(authority.indexOf('@') + 1),
    );
    if (!host || Number(host[2] ?? 0) > 2147483647) return false;
    rest = rest.slice(2 + authority.length);
  }
  // Brackets are for an IP address and the fragment only.
  return !/[[\]]/.test(rest);
}
