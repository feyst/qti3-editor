export interface XmllintFile {
  readonly fileName: string;
  readonly contents: string;
}

/** The serialisable options of xmllint-wasm's `validateXML` (no `modifyArguments`). */
export interface XmllintJob {
  readonly xml: string | XmllintFile | readonly (string | XmllintFile)[];
  readonly schema?: string | XmllintFile | readonly (string | XmllintFile)[];
  readonly preload?: string | XmllintFile | readonly (string | XmllintFile)[];
  readonly normalization?: '' | 'format' | 'c14n';
  readonly initialMemoryPages?: number;
  readonly maxMemoryPages?: number;
}

export interface XmllintResult {
  readonly valid: boolean;
  readonly errors: readonly XmllintIssue[];
  /** Output of `normalization` (C14N, format), else empty. */
  readonly normalized: string;
  readonly rawOutput: string;
}

export interface XmllintIssue {
  readonly rawMessage: string;
  readonly message: string;
  readonly loc: { readonly fileName: string; readonly lineNumber: number } | null;
}

export interface XmllintRunOptions {
  /** Child script; tests use a crashing one. */
  readonly script?: string;
  /** Tries before giving up on crashes (default 3). */
  readonly attempts?: number;
}

export const memoryPages: {
  readonly MiB: number;
  readonly GiB: number;
  readonly defaultInitialMemoryPages: number;
  readonly defaultMaxMemoryPages: number;
  readonly max: number;
};

export const childCrashes: { count: number; last: string | undefined };

export class XmllintCrashError extends Error {}

export function runXmllint(job: XmllintJob, options?: XmllintRunOptions): Promise<XmllintResult>;
export const cacheStats: { hits: number; misses: number };

/** A root XSD of `xsdDir` (roots.json) with its imports, loaded once per process. */
export function loadSchemaSet(
  xsdDir: string,
  id: string,
): { schema: XmllintFile[]; preload: XmllintFile[] };
