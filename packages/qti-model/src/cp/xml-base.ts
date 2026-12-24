/**
 * `xml:base` of the packing list, read as XML Base does: a reference is resolved against the base the way RFC 3986
 * section 5.2 says. CP 3.0.1 allows `xml:base` on `manifest`, `resources` and `resource`
 * (cp-3.0.1:imscp:manifest/@xml:base, cp-3.0.1:imscp:resources/@xml:base, cp-3.0.1:imscp:resource/@xml:base); QTI
 * itself says nothing more (ADR 0051).
 */

/** Whether a reference has a scheme (`http:`, `file:`) or an authority (`//host/`): it names no file of the package. */
export const isAbsoluteReference = (ref: string): boolean =>
  /^[A-Za-z][A-Za-z0-9+.-]*:/.test(ref) || ref.startsWith('//');

const dirOf = (p: string): string => (p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '');

/** RFC 3986 section 5.2.4 on a path inside the package: `.` and `..` go; a `..` past the root stays, so the path is seen as outside. */
function removeDots(path: string): string {
  const out: string[] = [];
  const parts = path.split('/');
  parts.forEach((seg, i) => {
    const last = i === parts.length - 1;
    if (seg === '.' || seg === '') {
      if (last && out.length > 0) out.push('');
      return;
    }
    if (seg === '..') {
      if (out.length > 0 && out[out.length - 1] !== '..') out.pop();
      else out.push('..');
      if (last) out.push('');
      return;
    }
    out.push(seg);
  });
  return out.join('/');
}

/**
 * The directory that the `href`s are read against, for the `xml:base` values of the manifest, of `resources` and of
 * the resource (`undefined` where an element has none), in that order, each resolved against the one before it
 * (RFC 3986 section 5.2.3). A base without a slash at the end loses its last segment: `pack` is the folder of the
 * packing list, `pack/` is the folder `pack`. An absolute base (`http://...`) is no folder of the package: it comes
 * back as it is, and {@link isAbsoluteReference} says so.
 */
export function mergeBase(values: ReadonlyArray<string | undefined>): string {
  // the packing list itself is the document the first base is resolved against
  let current = 'imsmanifest.xml';
  for (const v of values) {
    if (v === undefined || v === '') continue;
    if (isAbsoluteReference(current)) {
      if (isAbsoluteReference(v)) current = v;
      continue;
    }
    if (isAbsoluteReference(v)) current = v;
    else if (v.startsWith('/')) current = removeDots(v.slice(1));
    else current = removeDots(`${dirOf(current)}${v}`);
  }
  return isAbsoluteReference(current) ? current : dirOf(current);
}
