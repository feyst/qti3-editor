/**
 * Search for commands and settings (Alt+Q). The shell registers its sources through `register`:
 * commands, settings (found by their names and their QTI names) and the nodes of the structure.
 */

export type SearchHitKind = 'command' | 'property' | 'structure';

export interface SearchHit {
  /** Unique within its source. */
  readonly id: string;
  readonly kind: SearchHitKind;
  readonly label: string;
  /** One line of context, e.g. the panel section or the menu path. */
  readonly detail?: string;
  /** QTI element or attribute names this hit stands for, e.g. `max-choices`. */
  readonly qtiNames?: readonly string[];
  /** Shortcut label, e.g. `Ctrl+S`. */
  readonly shortcut?: string;
  readonly disabled?: boolean;
  /** Goes before the hits that match just as well: what fits where the author is now. */
  readonly preferred?: boolean;
  /** A setting of another kind of question than the one at the cursor: below every other hit. */
  readonly elsewhere?: boolean;
  /** Added to the score of a match: ranks a hit before or after others of the same name. */
  readonly bias?: number;
  /** Moves focus to the target of the hit. Called after the search box has closed. */
  readonly perform: () => void;
}

export interface SearchSource {
  readonly id: string;
  hits(): readonly SearchHit[];
}

const normalise = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\s_]+/g, ' ')
    .trim();

/**
 * How `q` matches inside a QTI name: at the start of one of its words, never in the middle. A whole
 * word (a plural "s" may follow) counts fully; only the start of one ("replace" in
 * "with-replacement") ranks below every command that says the query.
 */
const innerScore = (name: string, q: string) => {
  let score = 0;
  for (let at = name.indexOf(q); at >= 0; at = name.indexOf(q, at + 1)) {
    if (/[a-z]/.test(name.charAt(at - 1))) continue;
    if (/^s?(?![a-z])/.test(name.slice(at + q.length))) return 600;
    score = 250;
  }
  return score;
};

/** A label as a name: without the "…" that says a dialog follows ("Picture…" is "Picture"). */
const nameOf = (label: string) => normalise(label.replace(/(?:…|\.\.\.)$/, ''));

/**
 * Higher is better; 0 is no match. A match on a QTI name ranks above every other match, except
 * when the query is exactly the name of a command: that command ranks above the settings, also the
 * ones that go by that word: "Picture" is mostly meant to insert one (lead 2026-12-12, P2-2). A
 * setting of the question at the cursor keeps its place above it (`bias`). Among equal matches a preferred
 * hit comes first; otherwise the order is that of the sources.
 */
export function scoreHit(query: string, hit: SearchHit): number {
  const q = normalise(query);
  if (q === '') return 0;
  let best = 0;
  for (const name of hit.qtiNames ?? []) {
    const n = normalise(name);
    if (n === q) best = Math.max(best, 1000);
    else if (n.startsWith(q)) best = Math.max(best, 800);
    else best = Math.max(best, innerScore(n, q));
  }
  const label = normalise(hit.label);
  // One that cannot be performed now only goes before the settings whose label is that word.
  if (hit.kind === 'command' && nameOf(hit.label) === q)
    best = Math.max(best, (hit.disabled ?? false) ? 510 : 1003);
  else if (label === q) best = Math.max(best, 500);
  else if (label.startsWith(q)) best = Math.max(best, 400);
  else if (label.includes(q)) best = Math.max(best, 300);
  else if (q.split(' ').every((word) => label.includes(word))) best = Math.max(best, 200);
  // Of two hits with the same QTI name, the one whose label says the word too comes first
  // ("picture": the picture file, not "Stored as").
  if (best >= 600 && label.includes(q)) best += 1;
  const detail = normalise(hit.detail ?? '');
  if (best === 0 && q.split(' ').every((word) => detail.includes(word))) best = 100;
  if (best > 0 && hit.preferred) best += 1;
  if (best > 0 && hit.bias) best = Math.max(best + hit.bias, 1);
  if (best > 0 && (hit.elsewhere ?? false)) return Math.max(best - 1200, 1);
  // Hits that cannot be performed now rank below usable ones that match about as well.
  return best > 0 && (hit.disabled ?? false) ? Math.max(best - 120, 1) : best;
}

export class SearchIndex {
  private readonly sources = new Map<string, SearchSource>();
  private readonly listeners = new Set<() => void>();

  /** Adds a source (replacing one with the same id); returns the function that removes it. */
  register(source: SearchSource): () => void {
    this.sources.set(source.id, source);
    this.notify();
    return () => {
      if (this.sources.get(source.id) === source) {
        this.sources.delete(source.id);
        this.notify();
      }
    };
  }

  search(query: string, limit = 30): SearchHit[] {
    const scored: { hit: SearchHit; score: number; order: number }[] = [];
    let order = 0;
    for (const source of this.sources.values()) {
      for (const hit of source.hits()) {
        const score = scoreHit(query, hit);
        if (score > 0) scored.push({ hit, score, order: order++ });
      }
    }
    scored.sort((a, b) => b.score - a.score || a.order - b.order);
    return scored.slice(0, limit).map((s) => s.hit);
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private version = 0;

  getVersion = (): number => this.version;

  private notify(): void {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }
}
