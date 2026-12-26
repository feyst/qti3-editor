import type { XmlElement, XmlNode } from '@qti3-editor/qti-model';

/**
 * Elements that stand in a line of text. Everything else ends the line, so white space next to it
 * is layout. (`br` ends the line too.)
 */
const IN_LINE = new Set(
  (
    'a abbr acronym audio b bdi bdo big cite code data del dfn em i img input ins kbd label mark math ' +
    'object picture q rb rp rt ruby s samp small span strong sub sup time tt u var video ' +
    'qti-end-attempt-interaction qti-feedback-inline qti-gap qti-hottext qti-inline-choice-interaction ' +
    'qti-printed-variable qti-template-inline qti-text-entry-interaction'
  ).split(' '),
);
/** Of those, the ones that show something themselves: a space after them is seen. */
const SHOWS =
  /^(audio|img|input|math|object|picture|video|qti-(?!feedback-inline|hottext|template-inline).*)$/;

const attributes = (el: XmlElement): string =>
  Object.entries(el.attributes)
    .filter((e): e is [string, string] => e[1] !== undefined && !e[0].startsWith('xsi:'))
    .map(([k, v]) => `${k}=${JSON.stringify(k === 'class' ? v.trim().split(/\s+/).join(' ') : v)}`)
    .sort()
    .join(' ');

/**
 * A document as a reader sees it, one element edge or run of text per line, for comparing before and
 * after the editor: white space collapses as on a page (a run is one space, none at the edge of a
 * block), and nothing else is dropped. So a lost space between two words, a lost non-breaking space
 * and an extra `p` all show, which `mergedFingerprint` does not see (it drops white space in a `p`).
 */
export function visibleForm(root: XmlElement): string[] {
  const out: string[] = [];
  /** A space here would not be seen: at the start of a block, or after another space. */
  let atEdge = true;
  /** The line of `out` that ends in a space nothing followed yet. */
  let trailing = -1;
  const edge = (): void => {
    if (trailing >= 0) out[trailing] = (out[trailing] ?? '').slice(0, -1);
    trailing = -1;
    atEdge = true;
  };
  const visit = (n: XmlNode, pre: boolean, math: boolean): void => {
    if (n.kind === 'text') {
      if (math) {
        if (/[^ \t\r\n]/.test(n.value)) out.push(`"${n.value.trim()}`);
        return;
      }
      let value = pre ? n.value : n.value.replace(/[ \t\r\n]+/g, ' ');
      if (!pre && atEdge) value = value.replace(/^ /, '');
      if (value === '') return;
      out.push(`"${value}`);
      atEdge = !pre && value.endsWith(' ');
      trailing = atEdge ? out.length - 1 : -1;
      return;
    }
    if (n.kind !== 'element') {
      out.push(`${n.kind} ${n.kind === 'comment' ? n.value : ''}`);
      return;
    }
    const inLine = math || IN_LINE.has(n.name);
    if (!inLine) edge();
    else if (SHOWS.test(n.name)) {
      atEdge = false;
      trailing = -1;
    }
    out.push(`<${n.name} ${attributes(n)}`);
    for (const c of n.children) visit(c, pre || n.name === 'pre', math || n.name === 'math');
    if (!inLine) edge();
    out.push(`</${n.name}`);
  };
  visit(root, false, false);
  // Text split over nodes is one run; a run that was only a trailing space is gone.
  return out
    .filter((l) => l !== '"')
    .reduce<string[]>((lines, l) => {
      const last = lines.length - 1;
      if (l.startsWith('"') && lines[last]?.startsWith('"')) lines[last] += l.slice(1);
      else lines.push(l);
      return lines;
    }, []);
}

/** The first place where two visible forms differ, with a little around it; `null` when they are the same. */
export function visibleDifference(before: XmlElement, after: XmlElement): string | null {
  const a = visibleForm(before);
  const b = visibleForm(after);
  if (a.join('\n') === b.join('\n')) return null;
  let i = 0;
  while (a[i] === b[i]) i += 1;
  const around = (l: string[]): string =>
    l
      .slice(Math.max(0, i - 2), i + 3)
      .join(' ')
      .slice(0, 300);
  return `${around(a)} <> ${around(b)}`;
}
