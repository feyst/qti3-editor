/**
 * The entries of Shift+F10 that a page of its own (a shared text, a pop-up) cannot carry out: their
 * dialog belongs to the page of a question.
 */
export const notInPlanes = (id: string): boolean =>
  id === 'speech.sounds' ||
  id === 'speech.language' ||
  id === 'a11y.image.longDescription' ||
  id.startsWith('object.') ||
  id.startsWith('link');

const CATALOG = new Set(['a11y.alternatives', 'a11y.glossary', 'a11y.translate']);

/** An included file has no `qti-catalog-info`: no cards there. */
export const notInIncludedFiles = (id: string): boolean => notInPlanes(id) || CATALOG.has(id);
