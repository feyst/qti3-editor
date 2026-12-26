import { Fragment, useId, useState } from 'react';

export interface GlossaryEntry {
  /** The word as it stands in the text. */
  readonly word: string;
  readonly definition: string;
  /** The language of the definition, `''` if the file does not say. */
  readonly lang?: string;
}

/** The glossary entries among the cards of a block (`glossary-on-screen` cards tied to a word). */
export const glossaryOf = (
  cards: readonly { support: string; word: string; text: string; textLang?: string }[],
): GlossaryEntry[] =>
  cards
    .filter((c) => c.support === 'glossary-on-screen' && c.word !== '')
    .map((c) => ({ word: c.word, definition: c.text, lang: c.textLang ?? '' }));

/**
 * A text in which the words that have a glossary entry are buttons that open their definition
 * (ADR 0052, taken over from design A): what the student gets for `glossary-on-screen` "on
 * demand", shown to the author. Pure view: no state outside, nothing is written.
 */
export function GlossaryText({
  text,
  entries,
}: {
  text: string;
  entries: readonly GlossaryEntry[];
}) {
  const uid = useId();
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const words = [...entries]
    .filter((e) => e.word !== '')
    .sort((a, b) => b.word.length - a.word.length);
  if (words.length === 0) return <p data-glossary-text>{text}</p>;
  const escaped = words.map((e) => e.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const parts = text.split(new RegExp(`(${escaped.join('|')})`, 'i'));
  const entryOf = (part: string): number =>
    words.findIndex((e) => e.word.toLowerCase() === part.toLowerCase());
  const toggle = (n: number) => {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });
  };
  return (
    <div data-glossary-text>
      <p>
        {parts.map((part, i) => {
          const n = i % 2 === 1 ? entryOf(part) : -1;
          if (n < 0) return <Fragment key={i}>{part}</Fragment>;
          return (
            <button
              key={i}
              type="button"
              className="qe-glossary-word"
              data-glossary-word={words[n]?.word}
              aria-expanded={open.has(i)}
              aria-controls={`${uid}-${String(i)}`}
              onClick={() => {
                toggle(i);
              }}
            >
              {part}
            </button>
          );
        })}
      </p>
      {parts.map((part, i) => {
        const n = i % 2 === 1 ? entryOf(part) : -1;
        const entry = n < 0 ? undefined : words[n];
        return entry && open.has(i) ? (
          <p
            key={i}
            id={`${uid}-${String(i)}`}
            className="qe-a11y-hint"
            role="note"
            data-glossary-definition
          >
            <strong>{part}</strong>
            {': '}
            <span lang={entry.lang || undefined}>{entry.definition}</span>
          </p>
        ) : null;
      })}
    </div>
  );
}
