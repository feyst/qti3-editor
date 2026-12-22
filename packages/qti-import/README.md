# @qti3-editor/qti-import

Converts QTI 2.1 and 2.2 to QTI 3.0.1 and reports what could not be converted (ADR 0063).

```ts
import { convertQti2 } from '@qti3-editor/qti-import';

const { output, report } = convertQti2(xmlText, { markerText: (m) => t(m.code) });
// output: QTI 3.0.1 text (null when the input is not a QTI 2.1/2.2 item)
// report: { version, messages: [{ level, code, text, path, line, element, attribute, was }], counts, draft }
```

- **Class A** (mechanical): names (`qti-` + kebab-case), namespaces, schema location, the URI of a
  response processing template. Not reported.
- **Class B** (form changed): content of feedback, template and rubric blocks in a `qti-content-body`,
  an attribute with a changed default written out, a renamed attribute. Reported as `info`
  (a value derived from the rest of the element is a `warning`).
- **Class C** (not convertible): no 3.0 element or a place 3.0 does not allow: an `error`, a visible
  marker (`div`/`span` with class `import-marker`) stands where it was, and `report.draft` is true
  (the caller gives the item the status `draft`). An attribute or value 3.0 does not have: a `warning`
  and the attribute is left out.

The mapping is data: `spec/mapping/qti2-to-qti3.json`, generated from the official 2.1/2.2 and 3.0.1
schemas by `spec/tools/mapping.mjs`; `src/generated/mapping.ts` is generated from it
(`pnpm --filter @qti3-editor/qti-import generate`, `generate:check` in CI). What 3.0 allows comes from
`@qti3-editor/qti-model` (`allowsChild`, `attributesOf`), so the output is valid by construction. The
model never reads 2.x.

Tests need `spec/fetch.sh` and `node spec/tools/fetch-qti2.mjs` (the 2.2 examples and the XSDs are not committed).
Only items are converted so far; tests, sections, stimuli and packages are step 3 of ADR 0063.
