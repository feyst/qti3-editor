/**
 * Search for commands and settings (Alt+Q). Commands are registered here from the start;
 * properties and QTI names come through `register`, which later design steps call.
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
  /** Marks a command that is not built yet. */
  readonly planned?: boolean;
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

/** A label as a name: without the "…" that says a dialog follows ("Picture…" is "Picture"). */
const nameOf = (label: string) => normalise(label.replace(/(?:…|\.\.\.)$/, ''));

/**
 * Higher is better; 0 is no match. A match on a QTI name ranks above everything else. When the
 * query is exactly the name of a command, that command ranks above a setting of the same name:
 * "Picture" is mostly meant to insert one (lead 2026-12-12, P2-2). Otherwise the order is as it was.
 */
export function scoreHit(query: string, hit: SearchHit): number {
  const q = normalise(query);
  if (q === '') return 0;
  let best = 0;
  for (const name of hit.qtiNames ?? []) {
    const n = normalise(name);
    if (n === q) best = Math.max(best, 1000);
    else if (n.startsWith(q)) best = Math.max(best, 800);
    else if (n.includes(q)) best = Math.max(best, 600);
  }
  const label = normalise(hit.label);
  if (hit.kind === 'command' && nameOf(hit.label) === q) best = Math.max(best, 510);
  else if (label === q) best = Math.max(best, 500);
  else if (label.startsWith(q)) best = Math.max(best, 400);
  else if (label.includes(q)) best = Math.max(best, 300);
  else if (q.split(' ').every((word) => label.includes(word))) best = Math.max(best, 200);
  const detail = normalise(hit.detail ?? '');
  if (best === 0 && q.split(' ').every((word) => detail.includes(word))) best = 100;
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
