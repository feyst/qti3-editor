# @qti3-editor/conformance

Conformance harness for the QTI 3 editor (MIT). It answers one question: is what the editor
produces valid, complete and faithful QTI 3.0? Strategy: [docs/specs/06-teststrategie.md](../../docs/specs/06-teststrategie.md).

The harness needs the official 1EdTech sources. They are not in the repo; fetch them once:

```sh
spec/fetch.sh
```

Without them the spec-dependent tests skip locally (the test name says so). In CI (`CI` set) they
never skip, so a missing `spec/` fails the build.

```sh
pnpm --filter @qti3-editor/conformance test         # everything
pnpm --filter @qti3-editor/conformance test -- src/validator.test.ts
```

## 1. XSD validation in tests

```ts
import { expectValidQti, expectInvalidQti, validateQtiAll } from '@qti3-editor/conformance';

await expectValidQti(xml); // ASI/CP 3.0.1 (ADR 0006), schema chosen from the root namespace
await expectValidQti(xml, { version: '3.0.0' }); // old material
await expectInvalidQti(xml, { message: /identifier/ }); // negative test
const results = await validateQtiAll(docs); // many documents, one xmllint run
```

On failure `expectValidQti` throws a `QtiValidationError` with the schema, the number of errors
and per error the line, the message and the offending source line:

```
XML is not valid against asi-3.0.1 (1 error(s)):
  - line 2: Element '{...}qti-assessment-item': The attribute 'identifier' is required but missing.
      > <qti-assessment-item xmlns="..." title="Item" time-dependent="false" xml:lang="en">
```

Good to know:

- **One compile per batch, not per process.** xmllint-wasm cannot reuse a compiled schema, and
  compiling the 18 MB ASI schema takes about 2.5 s. The validator therefore batches: calls that
  arrive within 10 ms (`Promise.all`, `it.concurrent`, `validateQtiAll`) share one xmllint run, and
  results are cached per (schema, document). A test that validates one document at a time pays the
  compile every time. Collect documents and use `validateQtiAll` where you can.
- **XSD only.** The Schematron rules embedded in the XSD are not checked
  (docs/spec-inventaris.md, [validatieregels.md](../../docs/validatieregels.md)). A document can be
  XSD-valid and still violate the spec.
- `canonicalXml` / `expectSameXml` give W3C C14N comparison for round-trip tests (attribute order,
  quotes and empty-element notation do not matter; `ignoreInterElementWhitespace` ignores
  indentation).

## 2. Example corpus

`spec/examples` holds the official 1EdTech examples (393 XML files). `listExamples()` classifies
them by root element:

| `kind`     | Root element                              |
| ---------- | ----------------------------------------- |
| `item`     | `qti-assessment-item`                     |
| `stimulus` | `qti-assessment-stimulus`                 |
| `test`     | `qti-assessment-test`                     |
| `section`  | `qti-assessment-section`                  |
| `manifest` | `imscp:manifest` (CP 3.0 namespace)       |
| `other`    | everything else (RP templates, fragments) |

```ts
import { selectExamples, readExample, versionFor } from '@qti3-editor/conformance';

for (const example of selectExamples({ kind: 'item', valid: true })) {
  const xml = readExample(example);
  // parse -> serialize -> expectSameXml / expectValidQti(out, { version: '3.0.1' })
}
```

- `qti3: true` (default) leaves out QTI 2.x, LOM, LTI and usage-data files.
- `versionFor(example)` is the version the example declares in its own `xsi:schemaLocation`
  (most say 3.0.0). The editor writes 3.0.1 (ADR 0006), so round-trip tests compare after the
  documented upgrade, not byte for byte.
- `KNOWN_INVALID` (in `src/corpus.ts`) lists the examples that fail the XSD for reasons in the
  examples themselves, each with a reason and a source. `selectExamples({ valid: true })` leaves
  them out. The corpus test fails when a listed example turns out valid (stale entry) and when an
  unlisted one is invalid (new defect). Add an entry only with a source; do not use it to silence
  a failing round trip.

## 3. Spec-bound tests: `specTest`

Every test that pins down spec behaviour names the spec paragraph it covers (06, "Afspraken").

```ts
import { specTest } from '@qti3-editor/conformance';

specTest(
  'info§5.30.1#DataCharacteristic_ChoiceInteraction.Attr_shuffle',
  'writes shuffle="true" on qti-choice-interaction',
  async () => {
    /* ... */
  },
);
specTest(
  ['info§5.30.1#...Attr_min-choices', 'info§5.30.1#...Attr_max-choices'],
  'min <= max',
  () => {},
);
```

The first argument is one or more references. Valid forms:

| Form               | Example                                                         | Covers                                                                           |
| ------------------ | --------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| matrix `specRef`   | `info§5.30.1#DataCharacteristic_ChoiceInteraction.Attr_shuffle` | all rows with exactly that `specRef`                                             |
| prefix pattern     | `info§5.30#DataCharacteristic_ChoiceInteraction.*`              | all rows whose `specRef` or `id` starts with it                                  |
| matrix row `id`    | `asi-3.0.1:qti-choice-interaction/@shuffle`                     | that row                                                                         |
| section, no anchor | `info§2.5.1`                                                    | no row; for behaviour the matrix does not list (RP semantics, session lifecycle) |

The vitest test name becomes `[ref1 | ref2] name`. `specTest.concurrent`, `.skip` and `.todo` exist;
skipped and todo tests never count as coverage.

**How the coverage test finds them.** It scans the sources (`packages/**` and `apps/**`,
`*.test.ts(x)` and `*.spec.ts(x)`) for `specTest(...)` calls, so refs and name must be string
literals, not variables or template substitutions. Playwright and other runners without the helper
use the same naming form and are found as well:

```ts
test('[info§5.30.1#DataCharacteristic_ChoiceInteraction.Attr_shuffle] shuffle control', async ({
  page,
}) => {});
```

Tests in `packages/qti-model` (and other packages that do not use the helper, ADR 0017) use the
literal title form `it('[ref] name', ...)` / `test('[ref] name', ...)`; `it.each` and computed
titles are not seen by the scan.

The test id that links a test to a row is `<file relative to repo root>#<test name>`. A row's
own `tests` field in the matrix still counts, but you do not have to maintain it by hand. The
harness's own self-tests (`packages/conformance`) are not scanned: they test the tooling, not the
editor.

Note that the scan only proves that a test refers to a row, not that it passes; a red test fails the
build on its own. The scan does not yet verify that the referenced test ran.

## 4. Coverage test

`src/coverage.test.ts` reads `spec/coverage/index.json` and the category files (ADR 0008),
discovers the spec-bound tests and writes `spec/coverage/report.md`: per category the percentage of
elements and attributes with a `uiLocation` and with tests, per-row figures without shared
coverage, and Schematron constraints and shared vocabulary on their own.

Counting rules:

- A row has a UI location if `uiLocation` is set, or, for attributes, if `shared` in `index.json` has
  an entry for its (`declaredIn`, `attribute`) with a `uiLocation` (ADR 0008) and its element is in
  `spec/coverage/reach.json`: the elements on which `apps/web/src/shell/attributes/attributeReach.test.tsx`
  could set every shared attribute through the panels.
- A row has a test if its `tests` is non-empty, a spec-bound test refers to it (above), or the
  `shared` entry has `tests`.
- A row with `exception` (ADR 0014; `scope` `ui`, `tests` or `all`) is left out of the figure its
  scope names and listed under "Exceptions" in the report. A `ui` exception keeps the test
  requirement: reading, keeping and writing back unchanged is still tested.
- The headline figure and the thresholds cover `element` and `attribute` rows (04). `constraint`
  and `vocabulary-*` rows are reported separately.
- Spec-bound test references that match no matrix row are sorted in the report:
  - _typo or stale anchor_: the anchor does not exist in `spec/docs` either (`dangling`);
  - _anchor without a matrix row_: the anchor exists in the spec (a section heading, or a class such
    as Coords or ShapeEnum that is neither element nor attribute), so either a more precise row
    exists or the matrix lacks one (`unmatchedAnchors`, listed per distinct anchor);
  - both of these count only for tests that link to no row at all: a section or class next to a
    row ref explains why the row is tested and is fine;
  - _section without a matrix row_: a bare section such as `info§2.5` (no anchor): a paragraph
    reference that links to no row;
  - bracketed texts that are no spec reference at all (ADR numbers, rule ids) are counted and ignored.

  The first two fail the run when `QTI_COVERAGE_ENFORCE=1`. A case file should refer to the rows it
  really exercises, by full `specRef` (`info§5.150#Data_TemplateConstraint`) or by row id
  (`asi-3.0.1:qti-random-integer/@step`); a bare section number links to nothing.

For now the test reports and does not fail. Environment variables:

| Variable                 | Effect                                                                   |
| ------------------------ | ------------------------------------------------------------------------ |
| `QTI_COVERAGE_ENFORCE=1` | demand 100% UI and tests per category, and no dangling refs              |
| `QTI_COVERAGE_MIN_UI`    | minimum percentage with `uiLocation` per category (a ratchet, e.g. `40`) |
| `QTI_COVERAGE_MIN_TESTS` | minimum percentage with tests per category                               |
| `QTI_COVERAGE_REPORT=0`  | do not write `report.md`                                                 |

## Round trip with the model

`src/roundtrip.test.ts` (which also writes its output to `out/roundtrip/`, gitignored, so that
`node spec/tools/validate.mjs` and `validate-xerces.mjs --schema asi-3.0.1` can run over it) runs every valid official item and stimulus through `parseItem` /
`parseStimulus` and `serializeItem` / `serializeStimulus` of `@qti3-editor/qti-model`: the output
must equal the source after libxml2 C14N (independent of the model's own canonicalisation), and be
valid against the declared schema and against ASI 3.0.1. Known-invalid examples must stay equally
invalid. `src/save-open-problems.test.ts` holds the contract and state list for ADR 0013 (saving
unfinished work gives XSD-valid output): per unfinished state it pins the exact rules (AUTH-01..08
of ADR 0022 and the spec rules that already cover it) with severity and `blocksExport`, and checks
`checkSerializable` and XSD validity of the saved output. A state that names a rule the validation
layer does not have yet stays a todo.

Two more round trips use the same examples: `src/official-zips.test.ts` opens and saves the zip files
1EdTech publishes, and `packages/editor/test/visibleRoundtrip.test.ts` compares what a reader sees
before and after the page editor (spaces between words, non-breaking spaces, extra paragraphs).

`src/validation/corpus.test.ts` validates the examples with package context (the nearest
`imsmanifest.xml` directory), so rules that look at other files (CAT-03, TEST-07) run as in the
editor. `validation-baseline.json` statuses: `unreviewed`, `example-violates-spec`,
`rule-too-strict`, `authoring-expected` (AUTH rule, ADR 0022) and `warning-confirmed`.

## Clipboard corpus

`clipboard-corpus/` holds recordings of Word and Google Docs clipboard HTML with the requirement that
pasting gives XSD-valid QTI (ADR 0019). The current ones are synthetic stand-ins; see its README for
recording real ones. `src/clipboard.test.ts` checks the corpus and has the paste test, skipped until the
editor exists.

## 5. Response-processing cases (test-first, engine-independent)

`rp-cases/*.json` holds table cases for the QTI 3 expression language and the standard
response-processing templates: one file per operator or template (`qti-equal.json`,
`template-match_correct.json`, ...). A case carries the declarations and the
`qti-response-processing` as XML strings (single-quoted attributes), the candidate `responses`,
and the `expected` outcomes, each with a `specRef` and a `note` quoting the spec sentence it
rests on. The format is in `src/rp/types.ts`; every case builds into a complete item that is
validated against the ASI 3.0.1 XSD, so the cases themselves are spec-valid.

Values are JSON: `null` is NULL, otherwise `{ cardinality, baseType, value }` (record:
`{ cardinality: "record", value: { field: { baseType, value } } }`). Floats may be `"INF"`,
`"-INF"`, `"NaN"`, durations are seconds, points `[x, y]`, pairs `[idA, idB]`. Comparison
(`rpValueEquals`): an empty container equals NULL, `multiple` compares as a multiset, `pair` is
unordered, floats compare within `epsilon` (default 1e-9).

**Ambiguities.** Where the spec is unclear a case has `ambiguity.question` and no
`ambiguity.decision`; the runner skips it and shows the question in the test name. The decision
comes from the spec-analist (ADR) and is written into the case as `decision` and `decidedBy`. Cases
are never silently dropped, and nobody picks an interpretation in a test.

### Engine interface

The runner needs only this from an engine (adapter written by whoever builds the engine):

```ts
interface RpEngine {
  readonly name: string;
  runResponseProcessing(input: RpEngineInput): RpEngineResult | Promise<RpEngineResult>;
}
interface RpEngineInput {
  itemXml: string; // complete, XSD-valid qti-assessment-item
  responses: Record<string, RpValue>; // candidate responses; missing identifier = NULL
  templateValues: Record<string, RpValue>; // template variable values, if the case sets them
  resolveTemplate(uri: string): string; // .../rptemplates/<name> -> template XML
}
interface RpEngineResult {
  outcomes: Record<string, RpValue>; // final value of every outcome, declared defaults included
}
```

Wire it in `src/rp/rp.test.ts` (ADR 0017: conformance depends on `qti-model`, never the other way
round, so the adapter lives here):

```ts
runRpCases(adapterAroundTheEngine);
```

`runRpCases` registers one `specTest` per case (names `[specRef] id: title`). The coverage test
counts these cases as spec-bound tests only once a test calls `runRpCases` with an engine (any `*.test.ts` that does so counts); cases
that are skipped or have an open question never count.

### Template processing, outcome processing and validation cases

Same principles, own directories and engine interfaces (`src/rp/extra-types.ts`):

- `template-cases/*.json` (`runTemplateCases(engine)`): `TemplateEngine.runTemplateProcessing({ itemXml, seed })`
  returns template values, correct responses and default values. Random operators are
  checked on range or set over `runs` seeds (`integerRange`, `floatRange`, `oneOf`); `varies` demands
  that a variable takes at least two values; the same seed must give the same result.
- `outcome-cases/*.json` (`runOutcomeCases(engine)`): `OutcomeEngine.runOutcomeProcessing({ testXml, items, seed })`
  with per item the item XML (declarations), responses, final outcomes, `attempted` and `selected`.
- `validation-cases/*.json` (`runValidationCases(engine)`): items that are XSD-valid but must produce
  given findings of the validation layer (rule id + severity), per rule of `docs/validatieregels.md`.
  Cases that are invalid by rule rather than by runtime behaviour (ADR 0018, e.g. RP-02) live here.

Wiring for all three is in `src/rp/rp.test.ts` (`null` until the engine exists). Like the RP and session cases, template, outcome and validation cases count as spec-bound tests for the coverage test once their runner is called with an engine (or the validation layer); skipped cases and open questions never count. The RP engine of
`qti-model` is wired through `src/rp/qti-model-adapter.ts`.

### Item sessions over several attempts

`session-cases/*.json` (`runSessionCases(engine)`) pins down what the spec says about an item
session with more than one attempt: outcomes between attempts (non-adaptive reset, adaptive carry
over, which set is reported), `numAttempts`, `duration`, `completionStatus`, the closed state,
`max-attempts`, end-attempt interactions and responses that stay (info§2.2.1, §2.2.2, §2.5,
§5.45, §7.19.1). The format is in `src/rp/session-types.ts`.

- A case is an item (built from `adaptive`, `timeDependent`, `itemBody`, declarations and
  `responseProcessing`, or a complete file named by `itemFile`, used for the ADR examples), the
  `attempts` (`responses` and `duration` per attempt) and per attempt what must hold afterwards:
  `outcomes`, `numAttempts`, `duration`, `completionStatus`, `counted` (does it count towards
  `max-attempts`) and `state` (`initial`, `interacting`, `closed`). Only listed fields are checked.
  `expected.reportedOutcomes` is what the session reports at the end. `maxAttempts` is the limit
  of info§7.19.1; without it a non-adaptive session is limited to one attempt, as the spec says.
- Readings the spec leaves open sit in `ambiguity` like in the other families; the decisions of
  ADR 0033 (count-attempt, responses between attempts, reporting with a limit) are in them.
- Engine interface: `SessionEngine.runItemSession({ itemXml, attempts, seed, maxAttempts,
resolveTemplate })` returns the state after every attempt. Wired in `src/rp/rp.test.ts` with
  `rp.sessionEngine` of `qti-model`; `null` registers one skipped test.
- The coverage test counts these cases as spec-bound tests once `runSessionCases` is called with an
  engine (same rule as `runRpCases`; skipped cases and open questions never count).

### Scope

`rp-cases` is item-level response processing of one attempt; test-level expressions, template
processing and item sessions over several attempts have their own directories (above). `qti-custom-operator` is engine-defined (info§5.37): its cases pin down what this engine does (NULL, a message, the next rule runs). Known limit of the format: a response that was submitted as NULL cannot be told
apart from one that was never submitted.

### Mutation test of the cases

`tools/mutation-rp.mjs` asks whether the cases above would notice a bug in the engine. It makes one small change to the
engine source at a time (a comparison flipped, `&&` and `||` swapped, an arithmetic sign swapped, a condition negated, a
boolean literal flipped; in `operators.ts`, `value.ts`, `rounding.ts`, `mapping.ts` and `geometry.ts`) and runs every
RP and outcome case against it. A mutant that no case fails is a _survivor_: either behaviour no case pins down (add a
case) or an equivalent change (same behaviour, nothing to add). Nothing is written to the source; the change is applied
while Vite transforms the file.

```sh
node packages/conformance/tools/mutation-rp.mjs --baseline          # every case against the unchanged engine
node packages/conformance/tools/mutation-rp.mjs --ops qti-gcd,qti-lcm --json survivors.json
node packages/conformance/tools/mutation-rp.mjs --files geometry --max 200
```

A full run (828 mutants) takes about 20 minutes, longer on a busy machine.

Result of the run of 22 December 2026 (after the cases it led to): 828 mutants, 93 survived before the new cases and
29 in the files and operators that were run again afterwards; the full list is in the output of the tool. The ones left
are equivalent or not reachable from `rp-cases`, in these groups:

- **Message only**: a changed condition that only changes which message is reported (`qti-custom-operator` with and
  without class and definition, `coords-percent-no-size`, the entry number in a message). The cases compare outcomes,
  the messages are tested in `qti-model/test` (`spec-rows.test.ts`).
- **Policy switches**: `integerRange` (default `safe`), `orderedContains` (default `contiguous`), `durationWindow`
  (default 0), `mapBounds`. A case cannot set a policy, so the other branch is out of reach (`containsSequence`
  subsequence, `qti-duration-lt` window).
- **Same result by another road**: `||` to `&&` in a guard whose later code gives the same NULL (divide, integer-divide
  and integer-modulus by zero, reciprocal of 0 or NaN, `numberAttr` with an empty value); `>` to `>=` where both sides
  are equal at the bound (`bounded` with a result exactly at the bound, the sort of `lo`/`hi` in `qti-equal`); the
  generic axis rule in `geometry.ts` that gives the same axis as the ellipse rule; ray casting that gives the same
  answer as the edge test for a point that `onSegment` already settles; a polygon with an odd number of coordinates and
  a shape that the schema does not allow (neither can be written as a valid item).
- **Not an operator of an item**: `qti-test-variables` outside a test, `formatScalar` (used for display in
  `item-view.ts`, not by an operator), `isBaseType` for a base-type the schema does not allow.
- **Sign of zero**: `+ 0` after `floor`, `round` and `rounding.ts` that only turns -0 into 0 where no operator can tell
  them apart. `ceil`, `signum` and `truncate` can (`atan2(0, x)`), and have a case each.

Cases the run led to: the type guards of the boolean, string and duration operands (`qti-not`, `qti-string-match`,
`qti-duration-lt`), `acot(2)`, an integer 0 from `qti-lcm`, an invalid `min` or `max` of `qti-random-float` and
`qti-random-integer`, no negative integer zero from `ceil`, `signum` and `truncate`, the limits of the integer range
with `qti-sum`, the zero radii of an ellipse, a polygon of two points, a vertex of a polygon and an inner edge of a
concave polygon in `qti-inside`, a map-key that is no integer, and the spaces around the key of an identifier.

## Layout

| File               | Contents                                                     |
| ------------------ | ------------------------------------------------------------ |
| `src/validator.ts` | schema loading, auto-batching validator, `expectValidQti`    |
| `src/canonical.ts` | C14N helpers for round-trip comparison                       |
| `src/corpus.ts`    | corpus classification, `KNOWN_INVALID`, `selectExamples`     |
| `src/spec-test.ts` | `specTest`                                                   |
| `src/coverage.ts`  | matrix loading, test discovery, counting, report, thresholds |
| `src/rp/session-*` | item-session cases: types, loader and item builder, runner   |
| `src/*.test.ts`    | self-tests of the harness, plus the corpus and coverage runs |
