/**
 * Differences between the preview player and the editor's own engine, kept for this session
 * (design step 11, spec-brief open point 3: "players can differ", with logging). In memory only:
 * nothing is sent anywhere.
 */
export interface PlayerDifference {
  /** ISO time of the attempt. */
  at: string;
  /** Identifier of the item. */
  item: string;
  /** The answers of the attempt, per response identifier. */
  responses: Record<string, string[]>;
  /** `score`: both scored, with another result. `failed`: the player could not score. */
  kind: 'score' | 'failed';
  /** SCORE as the player reports it (lexical), null when it has none. */
  player: string | null;
  /** SCORE of the editor's engine; null when it has no value (that is the difference to see). */
  engine: number | null;
  /** What the player threw, for `failed`. */
  error?: string;
}

const entries: PlayerDifference[] = [];

export function logPlayerDifference(entry: PlayerDifference): void {
  entries.push(entry);
}

export function playerDifferences(): readonly PlayerDifference[] {
  return entries;
}
