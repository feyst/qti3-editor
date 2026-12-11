import type { XmlElement } from '@qti3-editor/qti-model';
import type { Expr } from './expr';

/**
 * The rules of a response processing as the Rules tab edits them (scoring.md section 5). Same shape
 * as the prototype's `rules` (`t`, `br`, `x`, ...), with a stable `u` per row (uid) so selection
 * and the trace columns survive edits. Drafts (`draft`, `draftNew`) stay in the editor and never
 * reach the XML (ADR 0013/0014 point 4); `ruleOk` is the one filter for serializer and trace paths.
 */
export interface Branch {
  u: string;
  t: 'if' | 'else-if' | 'else';
  /** The condition; null for `else`. */
  x: Expr | null;
  rules: Rule[];
  /** Formula text that does not parse / has an error: kept as text, QTI keeps the last valid expression. */
  draft?: string;
  /** A branch added in the editor whose formula is not valid yet: not written. */
  draftNew?: boolean;
}

export type Rule =
  | { u: string; t: 'cond'; br: Branch[] }
  | {
      u: string;
      t: 'set' | 'lookup';
      id: string;
      x: Expr | null;
      draft?: string;
      draftNew?: boolean;
      /**
       * Template processing only: what of `id` the rule sets. Absent: the variable itself
       * (`qti-set-outcome-value`, `qti-set-template-value`); `correct`: the correct answer of a
       * response (`qti-set-correct-response`); `default`: the starting value of a response or an
       * outcome (`qti-set-default-value`).
       */
      to?: 'correct' | 'default';
    }
  /** `qti-template-constraint` (template processing only): draw again until `x` holds. */
  | { u: string; t: 'constraint'; x: Expr | null; draft?: string; draftNew?: boolean }
  | { u: string; t: 'exit' }
  /** `qti-response-processing-fragment`; `label` lives in a `<!--qte-label: ... -->` first child. */
  | { u: string; t: 'frag'; rules: Rule[]; label?: string }
  /** `xi:include`: read-only, kept, not run. */
  | { u: string; t: 'include'; raw: XmlElement; href: string };
