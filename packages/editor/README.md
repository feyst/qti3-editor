# @qti3-editor/editor

ProseMirror engine of the item page (design step 2) and the interaction editors (step 3). See
`docs/ontwerpen/02-item-documentvlak/definitief/vlak.md`,
`docs/ontwerpen/03-interactie-editors/definitief/interacties.md` and `docs/team/frontend-editor.md`.

## Editor rules (`EDITOR-*`)

ADR 0022: authoring rules that follow from the QTI itself belong in `spec/rules/catalog.json`
(`AUTH-*`). A rule that can only be derived from **editor state** (something that is not in the
QTI) stays here, with an id of its own. The validation layer never sees them: `pageProblemsFor`
(`src/view/itemBridge.ts`) adds them to the list, with `category: 'authoring'`.

| Id | Severity | Goes off when | Why it is not in the catalog |
|---|---|---|---|
| `EDITOR-PLACEHOLDER` | warning | the text of a gap match or hottext still is the placeholder sentence the gallery inserted (compared with the placeholder in the UI languages) | The placeholder sentence is not a QTI concept; the XML is a valid gap match. It is derived from the text, so it survives save and open. |
| `EDITOR-CHECK-ORDER` | warning | an order interaction made from a choice (`editor.checkOrder`) until *The order is right* or a move | `checkOrder` is editor state, never written; the key itself is valid QTI. |
| `EDITOR-GAP-NO-WORD` | warning | a gap of a gap match has no word in the correct response | **Derivable from the QTI** (a `qti-gap` without a pair in the key). Temporary: proposed to the spec analyst as an `AUTH-*` rule; remove this one when the catalog has it (AUTH-01 and AUTH-11 do not cover a single gap without a word). |

Texts: `editor.interaction.problem.*` in `src/view/interactions/texts-problems.ts`.
