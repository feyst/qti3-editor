/**
 * A validation case: an item that is XSD-valid (or not) and that the validation layer
 * (docs/validatieregels.md, ADR 0007) must judge as stated. Data lives in `validation-cases/`.
 */
export interface ValidationCase {
  readonly id: string;
  readonly title: string;
  readonly note?: string;
  /** Required by ItemParts; every validation case has response processing. */
  readonly responseDeclarations?: readonly string[];
  readonly outcomeDeclarations?: readonly string[];
  readonly templateDeclarations?: readonly string[];
  readonly responseProcessing: string | { readonly template: string };
  /**
   * Findings the layer must report, as rule ids with severity; `[]` means the item must pass
   * clean. Order does not matter; other findings are not allowed.
   */
  readonly expect: readonly { readonly rule: string; readonly severity: 'error' | 'warning' }[];
}

export interface ValidationCaseFile {
  /** Rule id in docs/validatieregels.md the cases belong to. */
  readonly rule: string;
  readonly specRef: string | readonly string[];
  readonly cases: readonly ValidationCase[];
}

/** What the runner needs from the validation layer (model-validatie adapts to this). */
export interface ValidationEngine {
  readonly name: string;
  /** Validates one item document and returns its findings (rule id + severity). */
  validateItem(
    itemXml: string,
  ): Promise<readonly { rule: string; severity: 'error' | 'warning' }[]>;
}
