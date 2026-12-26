# 0036 — Overgeslagen items in toetsexpressies; sprongen op punten in simultane parts

Datum: 2026-11-27 · Status: besloten (spec-analist, op vraag van de lead)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: `docs/ontwerpen/08-toets-samensteller/variant-b/rationale.md`, "Bevindingen voor anderen"
1 en 2.

## 1. Telt een overgeslagen item mee?

**Vraag.** Een item kan geselecteerd zijn en toch nooit getoond worden, omdat een `qti-pre-condition`
of `qti-branch-rule` het overslaat. Telt het dan mee in `qti-outcome-maximum`,
`qti-outcome-minimum`, `qti-test-variables` en `qti-number-*`? ADR 0021, nr. 2 regelt alleen
items die niet geselecteerd zijn.

**Spec.**
- §2.11.2.5 `qti-number-selected`: "the number of items in a given sub-set that have been selected
  for presentation to the candidate, regardless of whether the candidate has attempted them or
  not".
- §2.11.2.3 `qti-number-presented`: "items … that have been attempted (at least once)".
- §2.11.2.7 `qti-outcome-maximum`: "looks up the normal-maximum value of an outcome variable in a
  sub-set of the items referred to in a test", met NULL als een item geen maximum heeft.
- Selectie (`qti-selection`) gebeurt bij het begin. Pre-conditions en branch rules werken tijdens
  het navigeren (§2.8.3) en maken een selectie niet ongedaan.
- De spec zegt nergens dat een overgeslagen item uit de deelverzameling valt. Wat de kandidaat
  feitelijk kon halen, regelt de spec niet. **Open.**

**Besluit.** We lezen het letterlijk: een overgeslagen item is **geselecteerd**.

| Expressie | Overgeslagen item | Waarom |
|---|---|---|
| `qti-number-selected` | telt mee | "selected … regardless of whether … attempted" |
| `qti-number-presented`, `-responded`, `-correct`, `-incorrect` | telt niet mee | nooit gepoogd; `-correct` en `-incorrect` vragen een poging of een antwoord |
| `qti-outcome-maximum` / `-minimum` | telt mee, met de `normal-maximum`/`-minimum` uit zijn declaratie | dezelfde deelverzameling als ADR 0021 nr. 2: geselecteerde items |
| `qti-test-variables` | geen waarde | er is geen sessie, dus de variabele is NULL, en "all NULL values are ignored" |

Gevolg: in het voorbeeld van variant B is het maximum 8, terwijl de kandidaat na de sprong maar 5
kon halen. De editor moet dat zichtbaar maken; het Points-blad van B doet dat al.

Wie een maximum over de bereikbare items wil, maakt per sectie een eigen outcome en kiest in de
outcome processing zelf. Dat is "eigen regels" op toetsniveau. Op de 1EdTech-lijst.

## 2. Sprongen op punten in een simultaan test part

**Spec.**
- §2.8.2: "In simultaneous mode … response processing cannot take place until the qti-test-part
  is complete".
- §2.9: outcome processing "takes place each time the candidate submits the responses for an
  item (when in individual submission mode) or a group of items (when in simultaneous submission
  mode)".
- §2.8.3.2: een branch rule wordt geëvalueerd "after the item, section or part has been presented".

**Lezing.** Klopt. In een simultaan part zijn de test-outcomes, en ook de item-outcomes van items in
datzelfde part, nog niet bijgewerkt als een pre-condition of branch rule van een item of sectie
erbinnen wordt geëvalueerd. Die ziet dus de defaults, of waarden uit een eerder part.

Een branch rule of pre-condition **op het test part zelf** ziet wel de punten, want die wordt
geëvalueerd nadat het part is ingeleverd.

**Besluit.** Nieuwe regel **TEST-09** (spec, warning):
- pre-conditions en branch rules op `qti-assessment-item-ref` of `qti-assessment-section` in een
  test part met `submission-mode="simultaneous"`;
- waarvan de expressie een uitkomst leest: `qti-variable`, `qti-test-variables`, `qti-number-*`,
  `qti-outcome-minimum` of `-maximum`.

Het is een warning en geen error, omdat een variabele die alleen uit een eerder part komt wel klopt.
Bij nonlinear geldt al TEST-01.
