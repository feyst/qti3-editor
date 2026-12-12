import type { XmlElement } from '@qti3-editor/qti-model';

/**
 * The expression tree of the scoring editor (ADR 0034, scoring.md section 6). It is the shape the
 * prototype in docs/ontwerpen/04-scoring/definitief/bron uses (`{ q, a, k, text }`), so the formula
 * parser, printer and type checker port one to one. It is converted from and to `XmlElement`
 * in `exprXml.ts`. Nothing in this folder touches the DOM or ProseMirror.
 */
export interface Expr {
  /** QTI element name without the `qti-` prefix: `sum`, `variable`, `base-value`, ... */
  q: string;
  /** Attributes as written in the XML (strings). */
  a: Record<string, string>;
  /** Operands (child expressions), in document order. */
  k: Expr[];
  /** Text of a `base-value`. */
  text?: string;
  /** Anything the editor does not know (a foreign or unknown element) is kept as the original element and never reprinted. */
  raw?: XmlElement;
  /**
   * `custom-operator` only: attributes from other namespaces (info§5.37, `@{##other}*`), in the
   * order read. Not in the formula text; typing the formula again keeps them (`keepLexical`).
   */
  ext?: ExtraSetting[];
  /** `custom-operator` only: the namespace declarations written on the element itself. */
  xmlns?: Record<string, string>;
  /** Source range [s, e) of this node in the formula text, set by the parser; used for squiggles and Function arguments. */
  s?: number;
  e?: number;
  /** Parser only: the node was written between brackets (a bracketed `a + b` is its own node). */
  paren?: boolean;
  /** Parser only: range of each `name: value` setting in the formula text. */
  atSpan?: Record<string, [number, number]>;
  /** Parser only: range of the function name token. */
  fs?: number;
  fe?: number;
  /** Parser only: range of the identifier written first (CORRECT(X), POINTS(X), ...). */
  idSpan?: [number, number];
}

/** An attribute of a custom operator from another namespace (ADR 0049 point 2). */
export interface ExtraSetting {
  /** Namespace URI; '' when the prefix is declared higher up in the file and kept as it was. */
  ns: string;
  /** Prefix as read; '' for a new one (the writer picks `ext`, `ext2`, …). */
  prefix: string;
  name: string;
  value: string;
}

/** Cardinality and base-type as the type checker sees them (`any`/`num` = not known yet / int or float). */
export interface ExprType {
  b: string;
  c: string;
}

/** What the type checker needs to know about the item (built by the caller from the declarations). */
export interface ExprEnv {
  /** Test-level scoring (outcome processing): the expressions of group F and `weight-identifier` are allowed. */
  testLevel?: boolean;
  decl(id: string): ExprDecl | undefined;
  /** Display name of a variable in sentences: "question 2" for a response identifier, else the identifier. */
  label?(id: string): string;
  /** Display name of an answer option identifier in sentences. */
  optLabel?(id: string): string;
}

export interface ExprDecl {
  kind: 'response' | 'outcome' | 'template' | 'context' | 'builtin';
  b: string;
  c: string;
  /** The response has a `qti-mapping` / `qti-area-mapping`. */
  mapping?: boolean;
  area?: boolean;
  /** Outcome has a lookup table: 'interpolation' | 'match'. */
  table?: string;
  /** Outcome is scored outside the editor (rules must not set it). */
  externalScored?: boolean;
}

export interface ExprProblem {
  msg: string;
  rule: string;
  sev?: 'error' | 'warning';
  /** Range in the formula text. */
  s?: number;
  e?: number;
  /** Quick fix name, e.g. `TOFLOAT`, `ROUND`. */
  fix?: string | null;
  /** The node the problem is about (checker only). */
  node?: Expr;
}
