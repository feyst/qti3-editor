/**
 * The one place where the address in the item becomes the address the screen loads (user test #6,
 * lead decision option b). A picture in the package is written as a path relative to the item
 * (`images/plant.png`); the browser cannot load that, so the shell sets a resolver that turns it
 * into a blob URL of the package file. The item itself always keeps the path: only what is shown
 * goes through {@link resolveMediaSrc}. Without a resolver (tests, a page outside the shell) the
 * address is shown as it is.
 */
export type MediaResolver = (src: string) => string;

let resolver: MediaResolver | null = null;

/** Set by the shell; `null` takes it away. */
export function setMediaResolver(next: MediaResolver | null): void {
  resolver = next;
}

/** The address to load for `src` as it is written in the item. */
export function resolveMediaSrc(src: string): string {
  return src === '' || !resolver ? src : resolver(src);
}
