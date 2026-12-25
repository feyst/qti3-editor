/**
 * The report of one conversion (ADR 0063 section 5). Three levels:
 *  - `info`: converted, the form changed and the meaning is the same (class B);
 *  - `warning`: converted, but something was dropped or may behave or look different;
 *  - `error`: not converted; the construct is missing from the output (class C). An error puts a
 *    visible marker on the sheet where the construct was and makes the item a draft.
 *
 * Codes are `import.*`; the texts are English and meant for an author, the UI translates them
 * through its own i18n keys by code.
 */
import type { Unusable } from './repair';
import { plainText } from './plain';

export type ImportLevel = 'info' | 'warning' | 'error';

export type ImportCode =
  // The whole input
  | 'import.not-xml'
  | 'import.not-qti2'
  | 'import.already-qti3'
  | 'import.unsupported-version'
  | 'import.unsupported-root'
  // Class B: converted with a rule
  | 'import.default-written'
  | 'import.base-type-changed'
  /** A scoring mistake of the source that the conversion cannot put right (OUT-01, RP-02). */
  | 'import.source-error'
  | 'import.required-attribute-written'
  | 'import.content-wrapped'
  | 'import.attribute-renamed'
  | 'import.template-uri'
  | 'import.match-table-converted'
  | 'import.picture-object'
  // Class C: not (fully) converted
  | 'import.element-replaced'
  | 'import.value-replaced'
  | 'import.value-undefined'
  | 'import.element-not-converted'
  | 'import.child-not-allowed'
  | 'import.attribute-not-converted'
  | 'import.value-not-converted'
  | 'import.value-not-valid'
  | 'import.id-duplicate'
  | 'import.unusable'
  | 'import.structure-fixed'
  | 'import.formatting-dropped'
  | 'import.identifier-renamed'
  | 'import.template-unknown'
  | 'import.apip-converted'
  | 'import.apip-dropped'
  | 'import.foreign-kept'
  | 'import.foreign-dropped'
  | 'import.adaptive-selection'
  | 'import.wrong-root'
  // The package (manifest, resources, metadata, usage data)
  | 'import.manifest-schema'
  | 'import.manifest-fixed'
  | 'import.manifest-dropped'
  | 'import.legacy-metadata'
  | 'import.resource-not-converted'
  | 'import.dependency-dropped'
  | 'import.usagedata'
  | 'import.cat-file-kept'
  | 'import.unlisted-converted';

/** The part of the APIP accessibility information a message is about. */
export type ApipPart =
  | 'spoken'
  | 'braille'
  | 'tactile'
  | 'signing'
  | 'translation'
  | 'guidance'
  | 'emphasis'
  | 'materials'
  | 'order'
  | 'voice-speed'
  | 'signing-animation'
  | 'cognitive-guidance'
  | 'duplicate'
  | 'link'
  | 'reading-passage'
  | 'lexicon'
  | 'reveal'
  | 'masking'
  | 'scaffold'
  | 'chunk'
  | 'answer-reduction'
  | 'other';

export interface ImportMessage {
  readonly level: ImportLevel;
  readonly code: ImportCode;
  /** What happened, in English with the QTI names (shown with Show QTI names). */
  readonly text: string;
  /**
   * The same in the words of a teacher, without QTI names (woordenlijst rule 3): see `plainText`.
   * Set on every message of a report; a message that is still being built has none.
   */
  readonly plain?: string;
  /** Where, as a path of 2.x element names with a position among equal siblings. */
  readonly path: string;
  /** Line in the 2.x source, when known. */
  readonly line?: number;
  /** The 2.x element or attribute involved. */
  readonly element?: string;
  readonly attribute?: string;
  /** What stood there, when it is a value. */
  readonly was?: string;
  /**
   * The 2.x element that was not converted, as pretty-printed XML text. Set where a marker stands
   * in its place; the marker keeps the same text in a `pre` block of the class `import-original`.
   */
  readonly source?: string;
  /**
   * Which situation of a code this is, where the sentence of a teacher differs per situation:
   * `not-xml` of the packing list (`manifest`) or of the usage data (`usage-data`);
   * `usagedata` that was converted, empty or in a format that is not known; `unsupported-root`
   * where the item itself could not be converted (`failed`);
   * `picture-object` without a description (`no-description`) or left as it was (`kept`).
   */
  readonly variant?: ImportVariant;
  /** For `import.apip-converted` and `import.apip-dropped`: which part of the information. */
  readonly part?: ApipPart;
  /** For `import.wrong-root`: what the packing list said the file is; for `import.unsupported-root`: what it is. */
  readonly kind?: 'item' | 'test' | 'section' | 'shared text';
}

export type ImportVariant =
  | 'root'
  | 'spaces'
  | 'manifest'
  | 'usage-data'
  | 'converted'
  | 'empty'
  | 'unknown'
  | 'failed'
  | 'no-description'
  | 'inline'
  | Unusable
  | 'kept'
  | 'rules'
  | 'result'
  | 'values'
  | 'score-type'
  | 'passed-type'
  | 'rule-number'
  | 'rule-type'
  | 'rule-target'
  | 'rule-table';

export interface ImportReport {
  /** The QTI version of the input; `null` when it is not a QTI 2.1 or 2.2 document. */
  readonly version: '2.1' | '2.2' | null;
  readonly messages: readonly ImportMessage[];
  readonly counts: Readonly<Record<ImportLevel, number>>;
  /** Something could not be converted: the item gets the status `draft` (ADR 0063 decision 2). */
  readonly draft: boolean;
}

export interface ConvertResult {
  /** The QTI 3.0.1 document; `null` when the input could not be read as QTI 2.1 or 2.2. */
  readonly output: string | null;
  readonly report: ImportReport;
}

export function makeReport(
  version: ImportReport['version'],
  messages: readonly ImportMessage[],
): ImportReport {
  const counts = { info: 0, warning: 0, error: 0 };
  for (const m of messages) counts[m.level]++;
  const withPlain = messages.map((m) =>
    m.plain === undefined ? { ...m, plain: plainText(m) } : m,
  );
  return { version, messages: withPlain, counts, draft: counts.error > 0 };
}
