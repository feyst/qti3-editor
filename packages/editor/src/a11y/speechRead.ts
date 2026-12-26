import type { ItemDocument, XmlElement, XmlNode } from '@qti3-editor/qti-model';
import type { Mark, Node as PMNode } from '@tiptap/pm/model';
import { mathToAriaLabel } from '../page/formula';
import { schema } from '../page/schema';
import {
  describeSpoken,
  readSsml,
  SSML_ATTR,
  ssmlField,
  ssmlPauseMs,
  ssmlRateNumber,
  type SpokenText,
  type SsmlObject,
} from './speechSsml';
import {
  readSuppress,
  suppressedFor,
  unionSuppress,
  SUPPRESS_ATTR,
  type SuppressChoice,
} from './speechSuppress';
import { parseXsBoolean } from '@qti3-editor/qti-model';

/**
 * What a voice says, per part of the item (ADR 0043): the Read aloud bar and Read aloud in the
 * student view. Takes `data-qti-suppress-tts`, `data-ssml` and a card `spoken` into account.
 *
 * HOOK (model-dev, `readAs`): the simulation on the parsed XML with the shared function `readAs`
 * and "the voice reads …" in the margin are NOT built here. When `readAs` exists, replace the body
 * of {@link readAloudParts} (this is the one place that decides what is said); callers only use
 * {@link ReadPart} and {@link ReadSegment}.
 */

/** `tool`: a read-aloud tool of the player (`computer-read-aloud`); `reader`: a screen reader. */
export type ReadMode = 'tool' | 'reader';

export interface ReadSegment {
  /** The text on the page. */
  text: string;
  /** What is said. */
  say: string;
  /** `suppress`: not read in this mode. */
  skipped?: 'suppress';
  /** How the voice reads it (only for a read-aloud tool). */
  spoken?: SpokenText;
  /** Where it comes from: a card `spoken`, a formula, or plain text. */
  source: 'text' | 'formula' | 'card';
  ssml?: SsmlObject;
}

export interface ReadPart {
  /** Position of the text block in the page document. */
  pos: number;
  /** Node type of the block (`paragraph`, `heading`, ...). */
  type: string;
  segments: ReadSegment[];
  /** The whole part is skipped (suppressed on the block or above). */
  skipped: boolean;
  /** What the voice says for this part, in order. */
  say: string;
}

const ref = (m: Record<string, string>) => m['data-catalog-idref'];

const textOf = (n: XmlNode): string =>
  n.kind === 'text' ? n.value : n.kind === 'element' ? n.children.map(textOf).join('') : '';

/** The text of the card `spoken` of the catalog `idref` in the item (first entry, or the default one). */
export function spokenCardText(
  item: ItemDocument | null | undefined,
  idref: string | undefined,
): string | null {
  if (!item || !idref) return null;
  const root = item.root as XmlElement;
  const info = root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-catalog-info',
  );
  const catalog = info?.children.find(
    (c): c is XmlElement =>
      c.kind === 'element' && c.name === 'qti-catalog' && c.attributes['id'] === idref,
  );
  const card = catalog?.children.find(
    (c): c is XmlElement =>
      c.kind === 'element' && c.name === 'qti-card' && c.attributes['support'] === 'spoken',
  );
  if (!card) return null;
  const entries = card.children.filter(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-card-entry',
  );
  const source =
    entries.find((e) => parseXsBoolean(e.attributes['default']) === true) ?? entries[0] ?? card;
  const html = source.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-html-content',
  );
  const text = html ? textOf(html).replace(/\s+/g, ' ').trim() : '';
  return text === '' ? null : text;
}

function dataOf(marks: readonly Mark[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of marks)
    if (m.type === schema.marks['span_attrs'])
      Object.assign(out, (m.attrs['data'] as Record<string, string> | undefined) ?? {});
  return out;
}

function blockSuppress(node: PMNode): SuppressChoice {
  return readSuppress(
    ((node.attrs['data'] as Record<string, string> | undefined) ?? {})[SUPPRESS_ATTR],
  ).choice;
}

const skippedBy = (choice: SuppressChoice, mode: ReadMode) => suppressedFor(choice, mode);

/** The parts a voice reads, in order, for the page document. */
export function readAloudParts(doc: PMNode, item: ItemDocument | null, mode: ReadMode): ReadPart[] {
  const parts: ReadPart[] = [];
  const walk = (node: PMNode, pos: number, above: SuppressChoice): void => {
    const own = blockSuppress(node);
    const mine = unionSuppress(above, own);
    if (node.isTextblock) {
      parts.push(partOf(node, pos, mine, item, mode));
      return;
    }
    node.forEach((child, offset) => {
      walk(child, pos + offset + 1, mine);
    });
  };
  doc.forEach((child, offset) => {
    walk(child, offset, '');
  });
  return parts;
}

function partOf(
  block: PMNode,
  pos: number,
  inherited: SuppressChoice,
  item: ItemDocument | null,
  mode: ReadMode,
): ReadPart {
  const segments: ReadSegment[] = [];
  const blockData = (block.attrs['data'] as Record<string, string> | undefined) ?? {};
  const blockSkipped = skippedBy(inherited, mode);
  const blockCard = mode === 'tool' ? spokenCardText(item, ref(blockData)) : null;
  if (blockCard !== null && !blockSkipped) {
    segments.push({ text: block.textContent, say: blockCard, source: 'card' });
  } else {
    block.forEach((child) => {
      if (child.isText || child.type.name === 'math') {
        const data = dataOf(child.marks);
        const segSkipped =
          blockSkipped || skippedBy(readSuppress(data[SUPPRESS_ATTR]).choice, mode);
        const formula = child.type.name === 'math';
        const card = mode === 'tool' ? spokenCardText(item, ref(data)) : null;
        const text = child.isText
          ? (child.text ?? '')
          : (child.attrs['xml'] as XmlElement | null)
            ? mathToAriaLabel(child.attrs['xml'] as XmlElement)
            : '';
        const spokenAttr = formula ? ((child.attrs['spoken'] as string | null) ?? '').trim() : '';
        const ssml = mode === 'tool' && !formula ? readSsml(data[SSML_ATTR]).data : {};
        const spoken = describeSpoken(text, ssml);
        const say = card ?? (spokenAttr !== '' ? spokenAttr : spoken.text);
        const seg: ReadSegment = {
          text,
          say,
          source: card !== null ? 'card' : formula ? 'formula' : 'text',
          ...(segSkipped ? { skipped: 'suppress' as const } : {}),
          ...(Object.keys(ssml).length > 0 && card === null ? { spoken, ssml } : {}),
        };
        const last = segments.at(-1);
        // Plain neighbours with the same treatment read as one piece.
        if (
          last &&
          !seg.ssml &&
          !last.ssml &&
          seg.source === 'text' &&
          last.source === 'text' &&
          last.skipped === seg.skipped
        ) {
          last.text += seg.text;
          last.say += seg.say;
        } else segments.push(seg);
      }
    });
  }
  const say = blockSkipped
    ? ''
    : segments
        .filter((s) => !s.skipped)
        .map((s) => s.say)
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
  return { pos, type: block.type.name, segments, skipped: blockSkipped, say };
}

/** One thing to say, for the Web Speech API: browser voices take no SSML, so rate and pause are mapped. */
export interface Utterance {
  text: string;
  rate: number;
  /** Pause before, in milliseconds. */
  pauseBefore: number;
  /** The language of these words when it is not that of the item (a `spoken` card). */
  lang?: string;
}

/** The utterances of a part (the segments that are read), in order. */
export function utterancesOf(part: ReadPart): Utterance[] {
  const out: Utterance[] = [];
  for (const s of part.segments) {
    if (s.skipped || s.say.trim() === '') continue;
    const data = s.ssml ?? {};
    out.push({
      text: s.say,
      rate: ssmlRateNumber(ssmlField(data, 'prosody', 'rate')),
      pauseBefore: ssmlPauseMs(data['break']),
    });
  }
  return out;
}
