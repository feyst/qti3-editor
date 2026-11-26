/**
 * A validation or processing message. The model never produces sentences; the UI translates
 * `code` with `params` through i18n (ADR 0002).
 */
export interface ModelMessage {
  readonly code: string;
  readonly params?: Readonly<Record<string, string | number>>;
}
