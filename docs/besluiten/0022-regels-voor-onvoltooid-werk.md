# 0022 — Auteursregels: onvoltooid werk in de catalogus

Datum: 2026-11-26 · Status: besloten (lead; uitwerking spec-analist, op vraag van model-validatie)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
ADR 0013 zegt dat onvoltooid werk geldige QTI is en als gewoon probleem in de problemenlijst
komt. De editor heeft die meldingen nodig voor F8 en Check. In de catalogus stonden er geen
regels voor, dus de validatielaag meldde niets.

## Besluit
- **Twee categorieën** in `spec/rules/catalog.json` (veld `category`):
  - `spec`: volgt uit de spec; de specRef wijst de eis aan.
  - `authoring`: editorbeleid, geen spec-eis. Het id begint met `AUTH-`; ALT-01 hoort er ook bij
    en houdt zijn id. De specRef wijst een onderbouwende paragraaf aan, of is `policy`.
- **Ernst** zoals ADR 0013:
  - **warning**: onvoltooid; blokkeert niets.
  - **note**: hint die ook bedoeld kan zijn.
  - **error** bij een auteursregel alleen als het item voor de kandidaat echt kapot is; die
    blokkeert export en Check package, maar opslaan gaat door.
- Bron voor de lijst: de 14 onvoltooide toestanden in
  `packages/conformance/src/save-open-problems.test.ts` (ADR 0013-test). Wat al onder een
  spec-regel valt, blijft daar: BIND-03, RPT-01, FB-01, TEST-08 en ALT-01.

| Regel | Wat | Ernst | Onderbouwing |
|---|---|---|---|
| AUTH-01 | Automatisch te scoren interactie zonder correct response, mapping of area mapping | warning | `info§5.35`, `§5.115` (correct response is optioneel) |
| AUTH-02 | Lege keuze | warning | `info§5.132`, `§5.131` |
| AUTH-03 | Order of graphic order met minder dan twee keuzes | warning | `info§5.97` |
| AUTH-04 | Choice, inline choice, hottext of hotspot met één keuze | note | policy (kan bedoeld zijn) |
| AUTH-05 | SCORE zonder response processing en zonder `external-scored` | warning | `info§4.6`, `§4.5.10` |
| AUTH-06 | Printed variable toont een outcome die nooit een waarde krijgt | **error** | policy; de kandidaat ziet altijd 0 of niets |
| AUTH-07 | Item body of stimulus body zonder zichtbare inhoud | **error** | `info§5.79`; voor de kandidaat is er niets |
| AUTH-08 | Feedback zonder inhoud | warning | policy |

Afwegingen bij de ernst:
- Een order met één keuze (AUTH-03) is triviaal, maar de kandidaat kan het item afronden. Daarom
  is dat een warning en geen error.
- SCORE zonder berekening (AUTH-05) wordt pas kapot als de kandidaat die score ziet. Daarvoor
  is AUTH-06 een error.

## Niet opgenomen
- **Interactie zonder `qti-prompt`.** De prompt is optioneel, en de spec zegt: "The prompt should
  not be used to contain the actual root of the question" (`info§5.109#Data_Prompt`). Een melding
  "geen prompt" duwt auteurs juist naar het gebruik dat de spec afraadt. De UI mag op het vel een
  plaatshouder tonen, maar dat is geen probleem in de lijst.
- **`alt=""` zonder marker.** Dat is een bewuste keuze voor "decoratief". ALT-01 dekt alleen de
  marker `data-qte-needs-description`.

## Gevolgen
- model-validatie bouwt AUTH-01 t/m AUTH-08 met tests. `spec/tools/render-rules.mjs` controleert
  nu de categorie en het AUTH-voorvoegsel, en accepteert `policy` alleen bij authoring.
- De corpustest slaat alleen notes over. Waarschuwingen en errors van AUTH-regels op de officiële
  voorbeelden komen dus in `validation-baseline.json` (conformance-tester, ter beoordeling).
- De ADR 0013-test kan per toestand de verwachte AUTH-regel opnemen.

## Aanvulling (2026-12-24) — Ernst en het woord "To do"

Zie de aanvulling van dezelfde datum op ADR 0013. De ernst in de catalogus (error, warning, note)
blijft gelden voor wat export blokkeert. In de weergave heet elke `unfinished`-variant "To do" en
niet error of warning (`validation.isUnfinished`), los van de vraag of het bestand al is opgeslagen.
