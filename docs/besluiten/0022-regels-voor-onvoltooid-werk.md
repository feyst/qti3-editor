# 0022 — Regels voor onvoltooid werk

Datum: 2026-11-26 · Status: besloten (spec-analist, op vraag van model-validatie)

## Context
ADR 0013 zegt dat onvoltooid werk geldige QTI is en als gewoon probleem in de problemenlijst
komt. In de catalogus stonden daar geen regels voor, dus de validatielaag meldde niets.

## Besluit
- Nieuwe ernst **note** in `spec/rules/catalog.json`: geldige QTI, maar onvoltooid. Een note staat
  in de problemenlijst en blokkeert niets, ook export niet. Notes horen niet in de corpus-baseline
  (de corpustest slaat ze al over).
- Nieuwe regels, alle vijf `note` en met bron "editor":

| Regel | Wat | Grond |
|---|---|---|
| INC-01 | Automatisch te scoren interactie zonder correct response, mapping of area mapping | Correct response is optioneel (`info§5.35`, `§5.115`). Bij een RP-template is het een error onder RPT-01 |
| INC-02 | Lege keuze (geen tekst, geen beeld, media of math) | XSD staat het toe; de kandidaat ziet een leeg antwoord |
| INC-03 | Order of graphic order met minder dan twee keuzes | `info§5.97`; de XSD eist er één |
| INC-04 | SCORE zonder response processing en zonder `external-scored` | `info§4.6`, `§4.5.10`: met external-scored wordt de score buiten het item gezet |
| INC-05 | Item body zonder zichtbare inhoud | `info§5.79` |

- **Geen regel** voor een interactie zonder `qti-prompt`. De prompt is optioneel, en de spec raadt
  af hem als vraagstam te gebruiken (`info§5.109#Data_Prompt`). Veel goede items zetten de stam
  in de body. Een melding zou auteurs de verkeerde kant op duwen. De UI mag op het vel een
  plaatshouder tonen, maar dat is geen probleem in de lijst.
- **Geen regel** voor `alt=""` zonder marker: dat is een bewuste keuze voor "decoratief" (ALT-01
  dekt alleen de marker `data-qte-needs-description`).

## Gevolgen
- model-validatie bouwt INC-01 t/m INC-05 met tests.
- `docs/validatieregels.md` is opnieuw gegenereerd (76 regels).
