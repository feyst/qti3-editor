# @qti3-editor/editor

ProseMirror engine of the item page (design step 2) and the interaction editors (step 3). See
`docs/ontwerpen/02-item-documentvlak/definitief/vlak.md`,
`docs/ontwerpen/03-interactie-editors/definitief/interacties.md` and `docs/team/frontend-editor.md`.

## Editor rules (`EDITOR-*`)

ADR 0022: authoring rules that follow from the QTI itself belong in `spec/rules/catalog.json`
(`AUTH-*`). A rule that can only be derived from **editor state** (something that is not in the
QTI) stays here, with an id of its own. The validation layer never sees them: `pageProblemsFor`
(`src/view/itemBridge.ts`) adds them to the list, with `category: 'authoring'`.

| Id                   | Severity | Goes off when                                                                                                                                 | Why it is not in the catalog                                                                                                            |
| -------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `EDITOR-PLACEHOLDER` | warning  | the text of a gap match or hottext still is the placeholder sentence the gallery inserted (compared with the placeholder in the UI languages) | The placeholder sentence is not a QTI concept; the XML is a valid gap match. It is derived from the text, so it survives save and open. |
| `EDITOR-CHECK-ORDER` | warning  | an order interaction made from a choice (`editor.checkOrder`) until _The order is right_ or a move                                            | `checkOrder` is editor state, never written; the key itself is valid QTI.                                                               |

Texts: `editor.interaction.problem.*` in `src/view/interactions/texts-problems.ts`.

### Scoring notes (ADR 0029, `src/view/scoring.ts`)

All three are `note`s, item level (`pos: null`), added by `pageProblemsFor`. They come from how the
scoring was written for this item, which is editor behaviour and not a QTI fact.

| Id                       | Severity | Goes off when                                                                                                                                                                       | Why it is not in the catalog                                                                                           |
| ------------------------ | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `EDITOR-SCORING-CHANGED` | note     | the editor rewrote the scoring compared with the opened item: template to standard form and back, or `external-scored` moved between `SCORE` and `SCORE_<rid>`                      | It reports an editor action on the item, not a property of the QTI.                                                    |
| `EDITOR-SCORING-CUSTOM`  | note     | the response processing is not recognised (own rules) and an interaction has no rule in it: "Scoring is custom; new questions are not added to the score", plus a hint per question | "Custom" is relative to the shapes this editor writes; the QTI is valid. AUTH-01/AUTH-05 cover a missing key or score. |
| `EDITOR-MAX-UNKNOWN`     | note     | the standard form has no `MAXSCORE` (a positive `default-value` without `upper-bound`, or a key from template processing)                                                           | The maximum is derived by the editor's rules (ADR 0029 section 3).                                                     |

Scoring is only rewritten when the interactions or their response declarations differ from the
opened item; adaptive items and unrecognised response processing are never touched.

Added with the review of ADR 0029:

| Id                         | Severity | Goes off when                                                                                                                                                                                                                  | Why it is not in the catalog                                                                                              |
| -------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `EDITOR-SCORING-SPLIT`     | warning  | the points scored by a person (the total of `SCORE`) could not be divided over the questions when an automatically scored question came in: the total is kept on the first external question and the others have no points yet | Dividing points is the author's decision, not a QTI fact.                                                                 |
| `EDITOR-RANGE-KEY`         | warning  | the correct response of a range rule lies outside its `[lo, hi]` (the rule stays as it is)                                                                                                                                     | The rule is valid; the correct response only serves the shown solution (ADR 0029 section 2).                              |
| `EDITOR-MAX-MISMATCH`      | note     | `MAXSCORE` differs from the sum of the rules when the item is opened; nothing is changed until the scoring is rewritten, which updates it (with `editor.scoring.notice.maxUpdated`)                                            | `MAXSCORE` is a free outcome; the sum is the editor's rule (ADR 0029 section 3).                                          |
| `EDITOR-HINT-NOT-ADAPTIVE` | warning  | an end-attempt button (hint) sits in an item whose _adaptive_ box is off: the student cannot answer again                                                                                                                      | The attribute `adaptive` is valid; whether the hint button works depends on the box (editor state, overige.md section 4). |
| `EDITOR-CUSTOM-OLD`        | note     | the item has a `qti-custom-interaction` (outdated): shown read-only and written back unchanged                                                                                                                                 | The element is in the XSD; it is only deprecated (overige.md 2.7).                                                        |

A hint rule of an adaptive item without its guard is rewritten with the guard (notice
`editor.scoring.notice.hintGuard`) only when the author changes something; an untouched item is
byte for byte as it was.

### PCI notes (overige.md 2.6 and 6, ADR 0010, ADR 0032 point 4; `interactions/pciProblems.ts`)

Added to the page problems by `pageProblemsFor`, located on the custom question.

| Id                           | Severity       | Goes off when                                                                                                                      | Why it is not in the catalog                                                                |
| ---------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `EDITOR-PCI-OPEN`            | warning        | the check on opening (`checkOpenedPci`, independent `DOMParser`) found places where the written PCI differs from the file on disk  | It reports a limit of the editor, not a property of the QTI.                                |
| `EDITOR-PCI-FALLBACK-CONFIG` | error          | `qti-interaction-modules` has `fallback-configuration` (ADR 0010); Properties offers the conversion into `secondary-configuration` | The attribute is not in the XSD; the spec text (Implementation Guide) and the XSD disagree. |
| `EDITOR-PCI-MODULE-MISSING`  | error          | a module's `primary-path` is not in the open package and there is no `fallback-path` in the package (ADR 0025)                     | Depends on the package around the item (`pciEnv.ts`), not on the item.                      |
| `EDITOR-PCI-MODULE-INTERNET` | warning / note | the primary path (warning) or fallback path (note) is an `http(s)` URL: needs a connection during the test                         | Same.                                                                                       |

With no package open the status of a file is `unknown` and nothing is reported.
