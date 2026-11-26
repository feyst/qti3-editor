import type { ModelMessage } from './messages';

/**
 * Thrown by the parser. `code` and `params` follow {@link ModelMessage}: the model never
 * produces user-facing sentences, the UI translates the code (ADR 0002).
 */
export class QtiParseError extends Error implements ModelMessage {
  readonly code: string;
  readonly params: Readonly<Record<string, string | number>>;
  /** 1-based position in the source text, when known. */
  readonly line: number | undefined;
  readonly column: number | undefined;

  constructor(
    code: string,
    params: Readonly<Record<string, string | number>> = {},
    position?: { line: number; column: number },
  ) {
    const where = position ? ` at ${String(position.line)}:${String(position.column)}` : '';
    super(`${code}${where} ${JSON.stringify(params)}`);
    this.name = 'QtiParseError';
    this.code = code;
    this.params = params;
    this.line = position?.line;
    this.column = position?.column;
  }
}

/** Thrown by the serializer for a tree that cannot be written as well-formed XML. */
export class QtiSerializeError extends Error implements ModelMessage {
  readonly code: string;
  readonly params: Readonly<Record<string, string | number>>;

  constructor(code: string, params: Readonly<Record<string, string | number>> = {}) {
    super(`${code} ${JSON.stringify(params)}`);
    this.name = 'QtiSerializeError';
    this.code = code;
    this.params = params;
  }
}
