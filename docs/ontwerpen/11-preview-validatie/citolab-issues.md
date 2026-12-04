# Concept-issues voor Citolab `qti-components`

Datum: 2026-12-04 · **Niet ingediend.** De opdrachtgever beslist of en hoe we dit melden.

Gevonden tijdens de spike ([citolab-spike.md](citolab-spike.md)) met `@citolab/qti-components`
**9.6.2** (`cdn/index.js` en `dist/item.css`), in Playwright 1.65.1 met Chromium 159 en WebKit 27.2.
Elk item hieronder is zo klein mogelijk en is zo uitgevoerd:

```js
host.appendChild(qtiTransformItem().parse(xml).htmlDoc());
const item = host.querySelector('qti-assessment-item');
```

De teksten van de issues staan in het Engels, omdat ze voor de GitHub-repo van Citolab bedoeld zijn.
De items hebben alle dezelfde kop; die staat één keer onderaan.

**Wat we zeker weten en wat niet**

| # | Onderwerp | Zekerheid |
|---|---|---|
| 1 | `qti-variable` naar een contextvariabele of een niet-gedeclareerde variabele laat `processResponse()` crashen | zeker, beide engines |
| 2 | `max-choices` wordt in Chromium niet afgedwongen; in WebKit verdwijnen eerdere keuzes | Chromium zeker; WebKit alleen in Playwright gezien, nog niet in Safari zelf |
| 3 | Tekstinvoer heeft geen toegankelijke naam | zeker, beide engines |
| 4 | Pijltjestoetsen doen niets in een radiogroep | zeker, beide engines |

Eerder stond in de spike-notitie dat `qti-custom-operator` de crash van punt 1 veroorzaakte. Dat was
fout: een custom operator zonder geregistreerde implementatie geeft een lege waarde en een
waarschuwing in de console, en dat is goed gedrag. Daar is geen issue voor.

De spec-verwijzingen zijn op elementnaam; de paragraafnummers moet de spec-analist nalopen voor we
iets indienen.

---

## 1. `processResponse()` throws when a `qti-variable` refers to a context variable

**Title:** `processResponse()` throws a TypeError for `qti-variable` referring to a
`qti-context-declaration` (or `QTI_CONTEXT`, or an undeclared identifier)

**Version:** 9.6.2. Chromium 159 and WebKit 27.2.

**Item**

```xml
<qti-context-declaration identifier="LEVEL" cardinality="single" base-type="identifier">
  <qti-default-value><qti-value>basic</qti-value></qti-default-value>
</qti-context-declaration>
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
  <qti-default-value><qti-value>0</qti-value></qti-default-value>
</qti-outcome-declaration>
<qti-item-body>
  <p>Type: <qti-text-entry-interaction response-identifier="RESPONSE"/></p>
</qti-item-body>
<qti-response-processing>
  <qti-response-condition>
    <qti-response-if>
      <qti-match>
        <qti-variable identifier="LEVEL"/>
        <qti-base-value base-type="identifier">advanced</qti-base-value>
      </qti-match>
      <qti-set-outcome-value identifier="SCORE">
        <qti-base-value base-type="float">1</qti-base-value>
      </qti-set-outcome-value>
    </qti-response-if>
  </qti-response-condition>
</qti-response-processing>
```

**Steps:** render the item, call `item.processResponse()`.

**What happens**

- `TypeError: Cannot read properties of undefined (reading 'cardinality')`, thrown from the
  `match` operator.
- After the throw `numAttempts` is `1`, `completionStatus` is `null` and `SCORE` keeps its default.
- `item.variables` has no entry for `LEVEL`: the context declaration is not registered as a
  variable.
- The same happens for any identifier that is not declared.
- With `<qti-variable identifier="QTI_CONTEXT"/>` the error is
  `Cannot read properties of undefined (reading 'QTI_CONTEXT')`, after a console warning
  "QTI_CONTEXT not available".
- With `<qti-is-null><qti-variable identifier="LEVEL"/></qti-is-null>` nothing is thrown, but the
  result is true: the default value `basic` of the declaration is not used.

**What we expected**

- A context variable takes the value the delivery system gives it, or else its default value
  (`qti-context-declaration` with `qti-default-value`).
- A variable the player cannot resolve evaluates to NULL; response processing goes on and the
  item session ends in a defined state.

**Why it matters to us:** an editor preview cannot let one item take the whole attempt down. We
now catch the exception around `processResponse()`.

---

## 2. `max-choices` on `qti-choice-interaction`

**Title:** `max-choices` greater than 1 is not enforced in Chromium, and earlier choices are dropped
in WebKit

**Version:** 9.6.2.

**Item**

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="identifier"/>
<qti-item-body>
  <qti-choice-interaction response-identifier="RESPONSE" max-choices="2" shuffle="false">
    <qti-prompt>Choose at most two.</qti-prompt>
    <qti-simple-choice identifier="a">A</qti-simple-choice>
    <qti-simple-choice identifier="b">B</qti-simple-choice>
    <qti-simple-choice identifier="c">C</qti-simple-choice>
  </qti-choice-interaction>
</qti-item-body>
```

**Steps:** click A, then B, then C (or Tab and Space on each). Read `RESPONSE` from
`item.variables` after each step.

**What happens**

| After | Chromium 159 | WebKit 27.2 |
|---|---|---|
| A | `["a"]` | `["a"]` |
| B | `["a","b"]` | `["b"]` |
| C | `["a","b","c"]`, `validate()` is false, message "Please select no more than 2 options." | `["b","c"]`, `validate()` is true |

- Chromium: the third choice is accepted, above the maximum. `processResponse()` returns `false`.
- WebKit: the second choice replaces the first. With `max-choices="3"` on the same three choices
  every choice replaces the one before (`["a"]`, `["b"]`, `["c"]`). With `max-choices="0"` the
  choices add up as expected. An item with `min-choices="2" max-choices="3"` and four choices also
  adds up as expected.

**What we expected**

- The same response in both browsers for the same steps.
- For the maximum, either of two behaviours, documented: the extra choice is refused, or it is
  accepted and the interaction reports itself invalid. `max-choices` is "the maximum number of
  choices that the candidate is allowed to select" (`qti-choice-interaction`).

**Not sure:** the WebKit result was seen in Playwright's WebKit build only, with the mouse and with
the keyboard. We have not yet repeated it in Safari.

---

## 3. `qti-text-entry-interaction` renders an input without an accessible name

**Title:** The `<input>` of `qti-text-entry-interaction` has no accessible name (axe: `label`,
critical)

**Version:** 9.6.2. Chromium 159 and WebKit 27.2.

**Item**

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
<qti-item-body>
  <p>How high does the water stand?
    <qti-text-entry-interaction response-identifier="RESPONSE"/> m</p>
</qti-item-body>
```

**Steps:** render the item, run axe-core 4.14.1 with the WCAG 2.2 AA tags on the host element.

**What happens**

- axe reports `label` (critical) for `qti-text-entry-interaction` › `input`.
- The input in the shadow root is
  `<input part="input" spellcheck="false" autocomplete="off" name="RESPONSE" type="text" maxlength="1000">`.
- `aria-label` or `data-aria-label` on `qti-text-entry-interaction` is not passed on to the input.
- With `placeholder-text="metres"` the input gets `placeholder="metres"` and axe is silent, but a
  placeholder is a weak name and the QTI attribute is meant as a hint.

**What we expected:** a way to give the input a name. The QTI 3.0.1 schema has no `aria-label` on
`qti-text-entry-interaction`, so an author cannot supply one in valid QTI; the player would have
to derive it (from the surrounding sentence, or a default such as "Answer") or accept one from the
host page.

---

## 4. Arrow keys do nothing in a single-choice `qti-choice-interaction`

**Title:** Radio group: arrow keys do not move between `qti-simple-choice` elements; every choice is
a tab stop

**Version:** 9.6.2. Chromium 159 and WebKit 27.2.

**Item**

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
<qti-item-body>
  <qti-choice-interaction response-identifier="RESPONSE" max-choices="1" shuffle="false">
    <qti-prompt>Choose one.</qti-prompt>
    <qti-simple-choice identifier="a">A</qti-simple-choice>
    <qti-simple-choice identifier="b">B</qti-simple-choice>
    <qti-simple-choice identifier="c">C</qti-simple-choice>
  </qti-choice-interaction>
</qti-item-body>
```

**Steps:** Tab into the interaction, press ArrowDown, ArrowRight, Tab, Space, Tab.

**What happens**

- The interaction has the role `radiogroup` and each choice the role `radio` (through
  `ElementInternals`); each choice has `tabindex="0"`.
- Tab: focus on A. ArrowDown and ArrowRight: focus stays on A, nothing is selected.
- Tab: focus on B. Space: B is selected. Tab: focus on C.

**What we expected:** the keyboard pattern that goes with `radiogroup` (WAI-ARIA Authoring
Practices): one tab stop for the group, arrow keys move the focus and the selection between the
radios. A screen reader announces "radio button, 1 of 3", and its user will press the arrows.

---

## De kop van elk item

```xml
<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"
  identifier="example" title="example" adaptive="false" time-dependent="false" xml:lang="en">
  <!-- the fragment of the issue -->
</qti-assessment-item>
```

## Kleinere waarnemingen, geen issue

Deze horen eerder in een vraag aan Citolab dan in een melding:

- `qti-catalog-info` wordt als gewone tekst onder de vraag getoond.
- `processResponse()` geeft `true` terug bij een antwoord onder `min-choices` (en scoort de
  poging) en `false` bij een antwoord boven `max-choices`.
- `shuffleInteractions()` zonder seed geeft telkens dezelfde volgorde.
