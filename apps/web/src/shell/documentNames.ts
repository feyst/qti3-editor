/**
 * The names a new document gets without the teacher seeing them: the file in the package and the
 * identifiers follow from the title ("Put in order 1" is `put-in-order-1.xml`), never `qe-item-3`.
 */

/** A title as a file stem: lower case, letters and digits, single hyphens; `fallback` when nothing is left. */
export function slugOf(title: string, fallback = 'question'): string {
  const slug = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug === '' ? fallback : slug;
}

/** An `xs:ID` (NCName) from a stem: it starts with a letter. */
export const identifierOf = (stem: string): string => (/^[a-z]/.test(stem) ? stem : `q-${stem}`);
