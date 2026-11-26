import type { ModelMessage } from '../messages';

/**
 * Thrown for failures that make processing impossible (an unreadable literal, a declaration
 * that cannot be interpreted). Author errors inside expressions never throw: the expression
 * becomes NULL and a {@link ModelMessage} is recorded in the result.
 */
export class QtiProcessingError extends Error implements ModelMessage {
  readonly code: string;
  readonly params: Readonly<Record<string, string | number>>;

  constructor(code: string, params: Readonly<Record<string, string | number>> = {}) {
    super(`${code} ${JSON.stringify(params)}`);
    this.name = 'QtiProcessingError';
    this.code = code;
    this.params = params;
  }
}
