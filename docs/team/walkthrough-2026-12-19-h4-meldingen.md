# Walkthrough H4 · meldingen in gewone woorden

Datum: 2026-12-19 · Door: spec-analist (opdracht lead, walkthrough-punt H4) · Basis: 93909e9

Meldingen bevatten interne namen (`match_correct`, `RESPONSE`, `qti-hotspot-interaction`, `FEEDBACK`, `TEST-04`, `SCORE_section-1`, `RESPONSE_RIGHT`). Woordenlijst regel 3 zegt al dat QTI-namen, identifiers en regelcodes alleen met View › Show QTI names verschijnen. Dit document legt vast hoe dat voor meldingen is uitgevoerd.

## Hoe het werkt

1. **De teksten zelf** (`validation.*`, `rp.*`, `cp.*`, `fix.*`, `scoring.problem.*`, `tryView.happened.*` en UI-zinnen met een regelcode) zijn in docenttaal herschreven. De lijst staat hieronder.
2. **De parameters** komen uit het model als QTI-namen. `apps/web/src/shell/plainParams.ts` zet ze om naar woorden uit `plainTexts.ts` (`plain.*`). Met Show QTI names volgt de QTI-naam tussen haakjes: "Click areas on a picture (qti-hotspot-interaction)". Namen die de auteur zelf koos, blijven staan.
3. **Regelcodes**: in de kantlijn staat de code al in "Why" met Show QTI names. In de pakketlijst (Not right yet) en bij engine- en sessiemeldingen (Try scoring, Try the test) komt de code met Show QTI names achter de melding.
4. **Preview-logboek**: zonder Show QTI names zegt het alleen welke feedback verschijnt en waarom in gewone woorden; de sleutels `tryView.happened.fb.*.qti` houden de uitleg met variabele en waarde.
5. **Preview van een toets en Run to the end** (TestPreview, RunResult): sectiescores (`SCORE_<sectie>`) heten "Score of <titel van de sectie>", en "Score of <identifier>" als de titel niet bekend is (besluit lead). Ook PERCENT, FEEDBACK en CATEGORY_x krijgen een woord. De meldingen van de toetssessie in de marge volgen Show QTI names, ook als de preview al loopt. In de route van Run to the end staan de waarden die een regel las ook in woorden ("Score of Section A = 0" in plaats van "SCORE_section-1 = 0"; walkthrough toetsflow van ontwerper-a).
6. **Bewaking**: `apps/web/src/shell/vocabulary.ts` heeft nu W29 (geen regelcodes in UI-zinnen) en W30a/W30b (geen QTI-variabelnamen, elementnamen of QTI-termen als cardinality, outcome, response, template, declaration in meldingen).

## Woorden voor parameters

| QTI-waarde | Woord |
|---|---|
| `qti-…-interaction` | de menunaam van de vraag (`scoringView.kind.*`) |
| `qti-simple-choice`, `qti-inline-choice`, `qti-hottext` | answer |
| `qti-simple-associable-choice` | option |
| `qti-gap-text` / `qti-gap-img` / `qti-gap` | word to drag / picture to drag / gap |
| `qti-response-declaration` / `qti-outcome-declaration` / `qti-template-declaration` / `qti-context-declaration` | answer variable / result variable / drawn value / value from outside |
| `qti-mapping`, `qti-map-response` / `qti-area-mapping`, `qti-map-response-point` | points per answer / points per area |
| `qti-pre-condition` / `qti-branch-rule` | condition / jump rule |
| overige `qti-…` | `plain.el.*`, anders de naam zonder `qti-` en streepjes |
| `RESPONSE`, `RESPONSE_x` | the answer |
| `SCORE` / `MAXSCORE` / `PERCENT` / `FEEDBACK` / `QTI_CONTEXT` | Score / Maximum / Percentage / Feedback / Values from outside |
| `SCORE_<sectie>` / `CATEGORY_<x>` | Score of <sectie> / Score for <x> |
| `<R>_RIGHT` / `_WRONG` / `_EMPTY` | Feedback when right / wrong / not answered |
| `match_correct` / `map_response` / `map_response_point` (ook als URI) | right or wrong / points per answer / points per area |
| cardinality `single` / `multiple` / `ordered` / `record` | one value / several values / an ordered list / a set of named values |
| base-type (`identifier`, `integer`, `float`, `string`, `boolean`, `point`, `pair`, …) | answer codes, whole numbers, numbers, text, yes or no, points on a picture, pairs, … |
| soort variabele `response` / `outcome` / `template` / `context` | answer / result / drawn / value from outside |

## Bewust niet veranderd

- EXT-01 (`data-`-attributen), SSML-, PKG-01-, PKG-02- en `validation.XSD.*`-meldingen: die gaan over XML die met de hand is gemaakt en noemen een attribuut of bestand bij naam; geen W30-term.
- In `cp.*` blijven package, file, manifest, resource, LOM en DOCTYPE staan: er is geen gewoon woord voor en het zijn bestandsnamen.
- De regel-trace in het Preview-logboek (inklapbaar "details") toont elementnamen als `<code>`; dat is de technische weergave.
- Placeholders met een koppelteken (`{catalog-id}`, `{template-identifier}`, `{ancestor-value}`) worden door `formatMessage` niet ingevuld; dat bestond al en is niet in deze opdracht opgelost.

## De teksten (172)

| Sleutel | Was | Wordt |
|---|---|---|
| `cp.doctype-present` | The manifest has a DOCTYPE declaration, which is not allowed and will be left out. | The manifest has a DOCTYPE line, which is not allowed and will be left out. |
| `cp.item-unreadable` | The document "{path}" is not a readable item (or has no item body or reference). | The document "{path}" is not a readable item (it has no text and no reference to one). |
| `cp.shared-text-not-allowed` | A shared text cannot hold {element}: only text, tables, pictures, MathML, audio and video. | A shared text cannot hold {element}: only text, tables, pictures, equations, audio and video. |
| `fix.AUTH-16.language-label` | Language of the question | Language of the item |
| `fix.CHILD-01.move-templates-to-end` | Move templates to the end | Move the hidden HTML parts to the end |
| `fix.DECL-04.reason.needs-package` | A test may read this outcome. Open the package to delete it. | A test may read this result. Open the package to delete it. |
| `fix.DECL-04.reason.read-by-test` | The test {tests} reads this outcome. | The test {tests} reads this result. |
| `fix.DECL-04.remove-declaration` | Delete the declaration | Delete the variable |
| `fix.EXT-01.lang-to-xml-lang` | Make "{value}" the language of the question | Make "{value}" the language of the item |
| `fix.INC-01.remove-attribute` | Take the {attribute} attribute off the include | Take the {attribute} setting off the included file |
| `page.props.pci.lastModule` | A custom question needs a module here or a list of modules (PCI-03). This is the last one. | A custom question needs a module here or a list of modules. This is the last one. |
| `page.props.pci.unknownVariable` | {{name}} does not exist in this item (PCI-01, PCI-02). | {{name}} does not exist in this item. |
| `rp.branch-target-invalid` | The branch rule on "{owner}" jumps to "{target}", which is not ahead in the test part. It is ignored. | The jump on "{owner}" goes to "{target}", which is not further on in this part. It is ignored. |
| `rp.coords-percent-no-size` | The coordinates of {element} are in percent but the image size is unknown ({response}). | The coordinates of {element} are in percent, but the size of the picture is unknown ({response}). |
| `rp.declaration-incomplete` | A {element} is missing its identifier, cardinality or base type. | A {element} is missing its name, its number of values or its kind of value. |
| `rp.declaration-without-base-type` | The declaration "{identifier}" has no base type. | The variable "{identifier}" has no kind of value. |
| `rp.entered-text-base-ignored` | The response "{identifier}" is a float, which is always read in base 10. | The answer "{identifier}" holds a decimal number, which is always read in base 10. |
| `rp.entered-text-base-type` | The response "{identifier}" has base type {baseType}, which text cannot be read as. | The answer "{identifier}" holds {baseType}, which the typed text cannot be read as. |
| `rp.entered-text-string-identifier` | "{identifier}" is not a single string response and does not receive the text. | "{identifier}" is not an answer that holds one text, so it does not receive the typed text. |
| `rp.entered-text-undeclared` | The response "{identifier}" is not declared. | The answer "{identifier}" does not exist in this item. |
| `rp.invalid-base-type` | The base type of {element} is not valid. | The kind of value of {element} is not valid. |
| `rp.invalid-value` | The text "{text}" is not a valid {baseType}. | The text "{text}" is not valid as {baseType}. |
| `rp.late-submission-accepted` | The time of the {level} "{identifier}" ran out ({elapsed} of {maxTime} seconds); the response is accepted because late submission is allowed. | The time of the {level} "{identifier}" ran out ({elapsed} of {maxTime} seconds); the answer is accepted because late submission is allowed. |
| `rp.locked-value-unknown` | "{identifier}" is not a drawn variable; it cannot be locked. | "{identifier}" is not a drawn value; it cannot be locked. |
| `rp.missing-mapping` | The variable "{identifier}" has no mapping. | The variable "{identifier}" has no table of points per answer. |
| `rp.no-test-context` | {element} can only be used in outcome processing of a test. | {element} can only be used in the score rules of a test. |
| `rp.responses-invalid` | The responses to item "{item}" do not meet the constraints of the question ({count}); correct them before submitting. | The answers to item "{item}" do not meet the limits of the question ({count}); correct them before submitting. |
| `rp.section-ref-unresolved` | The section reference "{href}" could not be resolved. | The section file "{href}" could not be found. |
| `rp.session-closed` | The item session has ended. | This attempt at the item has ended. |
| `rp.skipping-not-allowed` | Item "{item}" cannot be skipped; submit a response first. | Item "{item}" cannot be skipped; submit an answer first. |
| `rp.template-constraint-exhausted` | The template constraint was not met after {attempts} attempts. The declared defaults are used and the rules after the constraint still run. | The condition for the draw was not met after {attempts} tries. The starting values are used, and the rules after the condition still run. |
| `rp.template-math-not-single` | The drawn variable "{identifier}" has more than one value and is left as a letter in the equation. | The drawn value "{identifier}" has more than one value and is left as a letter in the equation. |
| `rp.template-param-file` | The drawn variable "{identifier}" is a file and cannot be used as an object parameter. | The drawn value "{identifier}" is a file and cannot be passed to the object as a setting. |
| `rp.template-unavailable` | The template "{template}" is not available. | The scoring rule ({template}) is not available. |
| `rp.template-value-null` | The drawn variable "{identifier}" has no value and is left as written. | The drawn value "{identifier}" is empty and is left as written. |
| `rp.template-value-unusable` | The value of the drawn variable "{identifier}" cannot be written as text and is left as written. | The drawn value "{identifier}" cannot be written as text and is left as written. |
| `rp.time-limit-exceeded` | The time of the {level} "{identifier}" ran out ({elapsed} of {maxTime} seconds); the response was not accepted. | The time of the {level} "{identifier}" ran out ({elapsed} of {maxTime} seconds); the answer was not accepted. |
| `rp.undeclared-variable` | The variable "{identifier}" is not declared. | The variable "{identifier}" does not exist in this item. |
| `scoring.check.custom` | Custom operator: the editor and the preview cannot run this (PREV-03); it is kept as read | Custom operator: the editor and the preview cannot run this; it is kept as read |
| `scoring.problem.OUT-01.number` | {id} must be a single number (float) | {id} must be a single number |
| `scoring.problem.RP-02.external` | {id} is scored outside the editor (external-scored); rules must not set it | {id} is scored outside the editor; rules must not set it |
| `scoring.problem.RP-02.isOther` | {id} is a {kind} variable; rules can only set results (outcomes) | {id} is a {kind} variable; rules can only set results |
| `scoring.problem.RP-02.isResponse` | {id} is an answer; rules can only set results (outcomes) | {id} is an answer; rules can only set results |
| `scoringView.custom.preview` | The preview cannot run this: it treats the result as empty (NULL) and lists it under what it found (PREV-03). | The preview cannot run this: it treats the result as empty and lists it under what it found. |
| `sharedSheet.head.missingHint` | The file is not in the package (STIM-01). Repair it on Shared texts and tools (Ctrl+Shift+K). | The file is not in the package. Repair it on Shared texts and tools (Ctrl+Shift+K). |
| `sharedSheet.missing.dependency` | Pointing also adds the dependency in the package (PKG-03). The item keeps its own text. | Pointing also records in the package that the item uses this text. The item keeps its own text. |
| `testView.dlg.formulaTestOnly` | Test functions such as TESTVARIABLES can only be used in the test score rules (EXPR-02). | Test functions such as TESTVARIABLES can only be used in the test score rules. |
| `testView.props.identifierHint` | Letters, digits, - and _; no dots (TEST-04). | Letters, digits, - and _; no dots. |
| `testView.props.minTimeHint` | Only in linear parts (TEST-06). | Only in linear parts. |
| `testView.rule.nonlinear` | This part is nonlinear: players ignore jumps and conditions here (TEST-01). | This part is nonlinear: players ignore jumps and conditions here. |
| `testView.rule.simultaneous` | This part is submitted all at the end: scores are not known yet when this rule runs (TEST-09). | This part is submitted all at the end: scores are not known yet when this rule runs. |
| `testView.score.duringWarn` | This feedback is set to show after each answer, but {{part}} is submitted all at once: it shows at the end (TEST-09). | This feedback is set to show after each answer, but {{part}} is submitted all at once: it shows at the end. |
| `tryView.happened.fb.hide` | “{{name}}” does not show: {{outcome}} holds it, and then it hides. | “{{name}}” does not show: it was chosen, and it is set to hide when chosen. |
| `tryView.happened.fb.null` | “{{name}}” does not show: nothing gave {{outcome}} a value. | “{{name}}” does not show: no rule chose any feedback. |
| `tryView.happened.fb.other` | “{{name}}” does not show: {{outcome}} is {{value}}. | “{{name}}” does not show: the rules chose other feedback. |
| `tryView.happened.fb.shown` | “{{name}}” shows: {{outcome}} is {{value}}. | “{{name}}” shows. |
| `tryView.happened.fb.shownByHide` | “{{name}}” shows: it hides when {{outcome}} holds it, and {{outcome}} is {{value}}. | “{{name}}” shows: it hides only when it is chosen, and it was not. |
| `validation.ADAPT-01.no-completed` | An adaptive item should set completionStatus to "completed" when it is done. | An adaptive item should mark itself as completed when it is done. |
| `validation.ARIA-01.role-on-source` | The element "source" cannot have a role. | A media source cannot have a role. |
| `validation.ARIA-02.role-on-h1` | The role "{role}" is not allowed on h1: use heading, tab or presentation. | The role "{role}" is not allowed on a main heading (h1): use heading, tab or presentation. |
| `validation.AUTH-01.no-correct-response` | This {interaction} has no correct answer or points per answer yet, so there is nothing to score against. | This question ({interaction}) has no correct answer or points per answer yet, so there is nothing to score against. |
| `validation.AUTH-04.single-choice` | This {interaction} has only one answer. | This question ({interaction}) has only one answer. |
| `validation.AUTH-05.score-never-set` | The score is declared, but no scoring rules give it a value, so it never changes. | The item has a score, but no scoring rules give it a value, so it never changes. |
| `validation.AUTH-06.never-set` | The printed variable "{identifier}" never gets a value, so the student sees nothing useful. | The value shown in the text ("{identifier}") never gets a value, so the student sees nothing useful. |
| `validation.AUTH-09.no-label` | This area has no description for screen readers: add a hotspot label. | This area has no description for screen readers: add a label for the area. |
| `validation.AUTH-11.unknown-or-reversed` | The correct answer value "{value}" does not match the answers of this {interaction}, or its parts are in the wrong order. | The correct answer value "{value}" does not match the answers of this question ({interaction}), or its parts are in the wrong order. |
| `validation.AUTH-16.no-language` | This document has no language (xml:lang), so read-aloud and screen readers do not know which language it is in. | This document has no language, so read-aloud and screen readers do not know which language it is in. |
| `validation.AUTH-16.translation-without-language` | A translation entry in catalog "{catalog-id}" has no language (xml:lang), so the player cannot choose it. | A translation entry in catalog "{catalog-id}" has no language, so the player cannot choose it. |
| `validation.AUTH-18.shared-visibility` | Another answer in a different question has the same identifier "{identifier}" and drawn variable "{template-identifier}", so they are always shown or hidden together. | Another answer in a different question has the same identifier "{identifier}" and drawn value "{template-identifier}", so they are always shown or hidden together. |
| `validation.BIND-01.undeclared` | The response "{identifier}" of this {interaction} is not declared. | The answer variable "{identifier}" of this question ({interaction}) does not exist in the item. |
| `validation.BIND-02.literal-schematron` | A record response on a {interaction} is valid, but a validator that applies the Schematron rules literally rejects it unless another string, integer or float response exists. | An answer variable with fields on this question ({interaction}) is valid, but a validator that applies the 1EdTech check rules literally rejects it unless the item has another answer variable with text or a number. |
| `validation.BIND-02.wrong-base-type` | A {interaction} needs a response of type {expected}, but the declaration has type {found}. | This question ({interaction}) needs an answer variable that holds {expected}, but the variable holds {found}. |
| `validation.BIND-02.wrong-cardinality` | A {interaction} needs a response with cardinality {expected}, but the declaration has {found}. | This question ({interaction}) needs an answer variable with room for {expected}, but the variable has room for {found}. |
| `validation.BIND-03.gaps-need-multiple` | More than one gap needs a response with cardinality multiple, not {found}. | With more than one gap the answer variable needs room for several values, not {found}. |
| `validation.BIND-03.needs-multiple` | With a maximum of {max} this {interaction} needs a response with cardinality multiple, not {found}. | With a maximum of {max} this question ({interaction}) needs room for several values in its answer variable, not {found}. |
| `validation.BIND-04.duplicate` | The response "{identifier}" already belongs to another question. | The answer variable "{identifier}" already belongs to another question. |
| `validation.BIND-04.unused` | The response "{identifier}" is not used by any question or rule. | The answer variable "{identifier}" is not used by any question or rule. |
| `validation.BIND-05.field-type` | The field {field} has type {expected}, not {found}. | The field {field} holds {expected}, not {found}. |
| `validation.BIND-05.unknown-field` | "{field}" is not a field of a text entry record; use stringValue, floatValue, integerValue, leftDigits, rightDigits, ndp, nsf or exponent. | "{field}" is not a field of the typed answer; use stringValue, floatValue, integerValue, leftDigits, rightDigits, ndp, nsf or exponent. |
| `validation.CHILD-01.unexpected-position` | The element {child} is not expected at this place inside {parent}; the order of the content is fixed. | A {child} is not expected at this place inside {parent}; the order of the content is fixed. |
| `validation.COORDS-01.percent-in-area-map` | Percentages in an area map entry have no defined reference: use pixels. | Percentages in an area that scores points have no defined reference: use pixels. |
| `validation.DECL-01.duplicate` | The variable "{identifier}" is declared more than once. | The variable "{identifier}" is defined more than once. |
| `validation.DECL-02.base-type-not-allowed` | The variable "{identifier}" has cardinality record and cannot have a base type. | The variable "{identifier}" holds fields, so it cannot have one kind of value for all of them. |
| `validation.DECL-02.base-type-required` | The variable "{identifier}" has cardinality {cardinality} and needs a base type. | The variable "{identifier}" has room for {cardinality}, so it must say what kind of value it holds. |
| `validation.DECL-03.no-mapping` | The response variable "{identifier}" has no mapping for {element} to use. | The answer variable "{identifier}" has no points per answer for {element} to use. |
| `validation.DECL-03.not-a-response` | "{identifier}" is declared, but not as a response variable; {element} needs a response variable. | "{identifier}" exists, but it is not an answer variable; {element} needs an answer variable. |
| `validation.DECL-03.undeclared` | The variable "{identifier}" is not declared. | The variable "{identifier}" does not exist in this item. |
| `validation.DECL-04.unused-outcome` | The outcome {identifier} is declared but nothing uses it: delete it, or use it. | The result {identifier} exists but nothing uses it: delete it, or use it. |
| `validation.DECL-04.unused-template` | The drawn variable {identifier} is declared but the rules before the question do not use it, so it always keeps its default: delete it, or use it. | The drawn value {identifier} exists but the rules before the question do not use it, so it always keeps its starting value: delete it, or use it. |
| `validation.DETAILS-01.not-allowed` | A details element cannot be placed directly in {parent}. | A details block cannot be placed directly in {parent}. |
| `validation.EXPR-01.operand-count` | {operator} needs {expected} operands, found {found}. | {operator} needs {expected} inputs, found {found}. |
| `validation.EXPR-01.operand-mismatch` | The operands of {operator} must have the same type ({first} and {second}). | The inputs of {operator} must hold the same kind of value ({first} and {second}). |
| `validation.EXPR-01.operand-type` | Operand {position} of {operator} must be {expected}, found {found}. | Input {position} of {operator} must be {expected}, found {found}. |
| `validation.EXPR-02.test-level-expression` | {expression} only works in the outcome processing of a test, not inside {host}. | {expression} only works in the score rules of a test, not inside {host}. |
| `validation.EXPR-03.float-operand` | {operator} compares floats exactly, which is unreliable: use equal or equal-rounded. | {operator} compares numbers with decimals exactly, which is unreliable: use equal or equal-rounded. |
| `validation.FB-01.identifier-never-set` | The outcome "{identifier}" is never set to "{shown}", so this feedback is never shown. | The result "{identifier}" is never set to "{shown}", so this feedback is never shown. |
| `validation.FB-01.never-set` | The outcome "{identifier}" is never given a value, so this feedback is never (or always) shown. | The result "{identifier}" never gets a value, so this feedback is never (or always) shown. |
| `validation.HOT-01.default-in-graphic-gap-match` | A graphic gap match cannot have a hotspot with shape "default". | In “Drag pictures onto a picture” an area cannot have shape "default" (the whole picture). |
| `validation.HOT-01.default-not-last` | A hotspot with shape "default" must be the last hotspot. | An area with shape "default" (the whole picture) must be the last area. |
| `validation.IDREF-01.dangling` | The value "{id}" of {attribute} does not refer to an element in this file. | The value "{id}" of {attribute} does not refer to anything in this file. |
| `validation.INC-01.parse-text` | The include of "{href}" asks for parse="text"; QTI fragments are parsed XML. | The included file "{href}" is read as plain text (parse="text"); an included file must be read as XML. |
| `validation.INC-01.xpointer` | The include of "{href}" uses xpointer, which QTI forbids. | The included file "{href}" uses xpointer, which is not allowed. |
| `validation.INLINE-01.required-min-mismatch` | required="{required}" and a minimum of {min} contradict each other; the stricter one applies. | The setting "answer required" ({required}) and a minimum of {min} contradict each other; the stricter one applies. |
| `validation.LABEL-01.missing-tool-name` | This item uses labels, so tool-name must be set on the item. | This item uses labels, so "Made with (tool)" must be set in the item properties. |
| `validation.LABEL-01.missing-tool-version` | This item uses labels, so tool-version must be set on the item. | This item uses labels, so "Tool version" must be set in the item properties. |
| `validation.LANG-01.conflict` | The language "{lang}" (lang) differs from "{xmlLang}" (xml:lang); lang is used. | The language "{lang}" differs from the second language setting of the same element ("{xmlLang}"); the first one is used. |
| `validation.MAP-01.area-mapping-needs-point` | An area mapping needs a response of type point, not {baseType}. | Points per area needs an answer that is a point on a picture, not {baseType}. |
| `validation.MAP-01.duplicate-map-key` | The key "{key}" is mapped more than once. | The answer "{key}" has points more than once. |
| `validation.MAP-01.invalid-map-key` | The key "{key}" is not a valid {baseType}. | The answer "{key}" in the points per answer is not valid for {baseType}. |
| `validation.MAP-01.mapping-base-type` | A mapping cannot be used with type {baseType}. | Points per answer cannot be used with {baseType}. |
| `validation.MAP-01.mapping-float` | Mapping float values is unreliable because floats are compared exactly. | Points per answer for numbers with decimals are unreliable, because these numbers are compared exactly. |
| `validation.MINMAX-02.max-below-min` | The maximum number of associations ({max}) is smaller than the minimum ({min}). | The maximum number of pairs ({max}) is smaller than the minimum ({min}). |
| `validation.MINMAX-03.max-below-min` | The maximum number of matches ({max}) is smaller than the minimum ({min}). | The maximum number of times this can be used ({max}) is smaller than the minimum ({min}). |
| `validation.MINMAX-04.literal-schematron` | A maximum of 0 plays means unlimited, which the specification allows with a minimum of {min}. A validator that applies the Schematron rules literally rejects it. | A maximum of 0 plays means unlimited, which the specification allows with a minimum of {min}. A validator that applies the 1EdTech check rules literally rejects it. |
| `validation.OUT-01.passed-not-boolean` | The outcome PASSED must be of type boolean, not {found}. | The pass/fail result must hold yes or no, not {found}. |
| `validation.OUT-01.passed-not-single` | The outcome PASSED must have cardinality single, not {found}. | The pass/fail result must hold one value, not {found}. |
| `validation.OUT-01.score-not-float` | The outcome {identifier} must be of type float, not {found}. | The result "{identifier}" must hold a number with decimals, not {found}. |
| `validation.OUTCOME-01.above-maximum` | The mastery value ({mastery}) is above the maximum ({maximum}). | The pass mark ({mastery}) is above the maximum ({maximum}). |
| `validation.OUTCOME-01.below-minimum` | The mastery value ({mastery}) is below the normal minimum ({minimum}). | The pass mark ({mastery}) is below the minimum ({minimum}). |
| `validation.PCI-01.undeclared` | The context variable "{identifier}" is not declared. | The value from outside "{identifier}" does not exist in this item. |
| `validation.PCI-02.literal-schematron` | A drawn variable in a custom question (PCI) is valid, but a validator that applies the Schematron rules literally rejects it. | A drawn value in a custom question is valid, but a validator that applies the 1EdTech check rules literally rejects it. |
| `validation.PCI-02.undeclared` | The drawn variable "{identifier}" is not declared. | The drawn value "{identifier}" does not exist in this item. |
| `validation.PCI-03.no-module` | A custom question (PCI) needs a module or question modules. | A custom question needs a module or a list of modules. |
| `validation.PV-01.not-printable` | The {kind} variable "{identifier}" cannot be printed: use an outcome or drawn variable. | The {kind} variable "{identifier}" cannot be shown in the text: use a result or a drawn value. |
| `validation.PV-01.undeclared` | The variable "{identifier}" is not declared. | The variable "{identifier}" does not exist in this item. |
| `validation.Q-01.quote-inside` | Quotation marks at the {position} of a q element are added by the browser; leave them out. | Quotation marks at the {position} of a quotation (q) are added by the browser; leave them out. |
| `validation.Q-01.quote-outside` | Quotation marks {position} a q element are added by the browser; leave them out. | Quotation marks {position} a quotation (q) are added by the browser; leave them out. |
| `validation.RP-01.test-level-expression` | {expression} only works in the outcome processing of a test, not in an item. | {expression} only works in the score rules of a test, not in an item. |
| `validation.RP-02.lookup-input-type` | The lookup table of "{identifier}" needs {expected}, but the expression gives {found}. | The conversion table of "{identifier}" needs {expected}, but the formula gives {found}. |
| `validation.RP-02.no-lookup-table` | The outcome "{identifier}" has no match table or interpolation table to look up. | The result "{identifier}" has no conversion table to look up. |
| `validation.RP-02.type-mismatch` | The outcome "{identifier}" has type {expected}, but the expression gives {found}. Integers and floats are not converted automatically. | The result "{identifier}" holds {expected}, but the formula gives {found}. Whole numbers and numbers with decimals are not converted automatically. |
| `validation.RP-02.undeclared` | The outcome "{identifier}" is not declared. | The result "{identifier}" does not exist in this item. |
| `validation.RP-03.not-boolean` | The condition must be a single boolean, found {found}. | The condition must give one yes or no, found {found}. |
| `validation.RPT-01.needs-correct-response` | The template "{template}" needs a correct answer on RESPONSE. | The scoring "{template}" needs a correct answer for the question. |
| `validation.RPT-01.needs-mapping` | The template "{template}" needs a mapping on RESPONSE. | The scoring "{template}" needs points per answer for the question. |
| `validation.RPT-01.needs-point-area-mapping` | The template "{template}" needs RESPONSE to be of type point with an area mapping. | The scoring "{template}" needs a question that takes a point on a picture, with points per area. |
| `validation.RPT-01.no-response` | The template "{template}" needs a response declaration named RESPONSE. | The scoring "{template}" needs the standard answer variable of the question, which this item does not have. |
| `validation.RPT-01.no-score` | The template "{template}" needs a variable for the score. | The scoring "{template}" needs a variable for the score. |
| `validation.RPT-01.score-type` | The template "{template}" needs the score to be one decimal number. | The scoring "{template}" needs the score to be one number with decimals. |
| `validation.RPT-02.template-and-rules` | This response processing has a template and its own rules; only the rules are used. | This scoring has both standard scoring and its own rules; only the rules are used. |
| `validation.SHOW-01.undeclared` | The {kind} variable "{identifier}" is not declared. | The {kind} variable "{identifier}" does not exist in this item. |
| `validation.SHOW-01.wrong-base-type` | The variable "{identifier}" has type {found}; showing and hiding needs type identifier. | The variable "{identifier}" holds {found}; showing and hiding needs a variable that holds answer codes. |
| `validation.SHOW-01.wrong-cardinality` | The variable "{identifier}" has cardinality {found}; showing and hiding needs single or multiple. | The variable "{identifier}" has room for {found}; showing and hiding needs room for one value or several values. |
| `validation.STIM-01.duplicate` | The shared text reference "{identifier}" is used more than once. | The shared text "{identifier}" is linked more than once. |
| `validation.STIM-02.no-reference` | The shared text "{identifier}" is not one of the shared text references of this question. | The shared text "{identifier}" is not one of the shared texts of this item. |
| `validation.STR-01.max-strings-required` | A response with cardinality {cardinality} needs a maximum number of strings. | An answer variable with room for {cardinality} needs a maximum number of texts. |
| `validation.STR-01.min-above-max` | The minimum number of strings ({min}) is larger than the maximum ({max}). | The minimum number of texts ({min}) is larger than the maximum ({max}). |
| `validation.STRID-01.same-as-response` | The string identifier "{identifier}" must differ from the response identifier. | The variable for the typed text "{identifier}" must differ from the answer variable of the question. |
| `validation.TEST-02.exit-section-at-top` | EXIT_SECTION on a section directly in a test part has no enclosing section to leave. | A jump to the end of the section has no section to leave here: this section is directly in a test part. |
| `validation.TEST-02.not-forward` | The branch target "{target}" is not further on in the test; jumping back is not allowed. | The jump target "{target}" is not further on in the test; jumping back is not allowed. |
| `validation.TEST-02.unknown-target` | The branch target "{target}" does not exist. | The jump target "{target}" does not exist. |
| `validation.TEST-03.required-exceeds-select` | More children are required ({required}) than are selected ({select}). | More parts must be included ({required}) than are selected ({select}). |
| `validation.TEST-03.select-exceeds-children` | The selection ({select}) is larger than the number of children ({children}). | The selection ({select}) is larger than the number of parts ({children}). |
| `validation.TEST-07.unknown-source-variable` | The item has no outcome "{identifier}". | The item has no result "{identifier}". |
| `validation.TEST-09.during-feedback` | This feedback is set to show during the test, but the test part {element} is submitted all at once: its outcomes only exist after submitting, so the feedback shows at the end. | This feedback is set to show during the test, but the test part {element} is submitted all at once: its results only exist after submitting, so the feedback shows at the end. |
| `validation.TEST-09.reads-outcome-before-submission` | The {kind} of "{element}" reads an outcome, but a simultaneous test part computes outcomes only after submission, so it sees defaults or values from an earlier part. | The {kind} of "{element}" reads a result, but a test part that is submitted all at once works out its results only after submitting, so it sees starting values or values from an earlier part. |
| `validation.TPL-01.template-default-unknown` | The item has no drawn variable "{identifier}". | The item has no drawn value "{identifier}". |
| `validation.TPL-01.type-mismatch` | The variable "{identifier}" has type {expected}, but the expression gives {found}. | The variable "{identifier}" holds {expected}, but the formula gives {found}. |
| `validation.TPL-01.undeclared` | The variable "{identifier}" is not declared. | The variable "{identifier}" does not exist in this item. |
| `validation.TPL-02.not-single` | The variable "{name}" used in {attribute} has cardinality {found}; it must be single. | The variable "{name}" used in {attribute} has room for {found}; it must hold one value. |
| `validation.TPL-02.undeclared` | The variable "{name}" used in {attribute} is not declared. | The variable "{name}" used in {attribute} does not exist in this item. |
| `validation.TPL-02.wrong-base-type` | The variable "{name}" used in {attribute} has type {found}; it must be {expected}. | The variable "{name}" used in {attribute} holds {found}; it must hold {expected}. |
| `validation.TPL-03.nested` | A template constraint belongs directly in the rules before the question, not inside {parent}. | A condition for the draw belongs directly in the rules before the question, not inside {parent}. |
| `validation.TPL-04.not-a-template-variable` | A template rule may only read drawn variables; "{identifier}" is a {kind} variable. | A rule before the question may only read drawn values; "{identifier}" is a {kind} variable. |
| `validation.TPL-05.file-in-param` | The variable "{identifier}" has type file, which cannot be used in a parameter. | The variable "{identifier}" holds a file, which cannot be used as a parameter. |
| `validation.TPL-05.ref-not-uri` | The parameter refers to "{identifier}", which has type {found}; a REF parameter needs a variable of type uri. | The setting refers to "{identifier}", which holds {found}; a reference setting needs a variable that holds a web address. |
| `validation.VAL-01.invalid-value` | The value "{value}" is not a valid {baseType}. | The value "{value}" is not valid for {baseType}. |
| `validation.VAL-01.record-attributes-missing` | Every value of the record "{identifier}" needs a field identifier and a base type. | Every value of the variable with fields "{identifier}" needs a field name and a kind of value. |
| `validation.VAL-01.record-attributes-unexpected` | Only values of a record have a field identifier and a base type ("{identifier}"). | Only values of a variable with fields have a field name and a kind of value ("{identifier}"). |
| `validation.VAL-01.wrong-count` | The variable "{identifier}" has cardinality single and needs exactly one value, found {found}. | The variable "{identifier}" holds one value, but {found} are given. |
| `validation.XSD.dangling-idref` | The value "{value}" of "{attribute}" does not refer to an id in this file (xs:IDREF). | The value "{value}" of "{attribute}" does not refer to an id in this file. |
| `validation.XSD.duplicate-id` | The value "{value}" of "{attribute}" is used more than once in this file (xs:ID). | The value "{value}" of "{attribute}" is used more than once in this file. |
