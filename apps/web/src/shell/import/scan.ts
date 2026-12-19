import { markerReason } from './markers';

const MARKER =
  /<(?:[\w-]+:)?(?:div|span)\b[^>]*\sclass="[^"]*\bimport-marker\b[^"]*"[^>]*>([^<]*)/g;

/** What the markers of the QTI 2.x import in a document's text say (ADR 0063), without the label. */
export function importMarkerReasons(xml: string): string[] {
  return [...xml.matchAll(MARKER)].map((m) => markerReason((m[1] ?? '').trim()));
}
