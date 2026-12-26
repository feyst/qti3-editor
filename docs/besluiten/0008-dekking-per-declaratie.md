# 0008 — Dekkingstest per declaratie en matrix per categorie

Datum: 2026-11-26 · Status: besloten (lead, op advies van de qti-spec-analist)

Audit 2026-12-26 (66da0455): geldt; aangevuld door ADR 0074. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
De dekkingsmatrix heeft 7279 attribuutrijen, waarvan 5499 `role`/`aria-*`: dezelfde attributen,
één keer gedeclareerd in een basistype (`ARIABaseDType` e.d.), op vrijwel elk element. Eén
`uiLocation` per (element, attribuut) zou duizenden identieke verwijzingen vragen. Daarnaast was
`matrix.json` 5,6 MB in één bestand, slecht te reviewen.

## Keuze
1. **Groeperen via `declaredIn` mag.** Een attribuutrij telt als gedekt als zij zelf een
   `uiLocation` heeft, óf als er een generieke dekking is voor de combinatie
   (`declaredIn`, `attribute`). Eén generiek control (bijv. het ARIA-paneel) dekt zo een globaal
   attribuut voor alle elementen die het via dat type krijgen. Hetzelfde geldt voor `tests`.
   Generieke dekkingen staan in de index (`spec/coverage/index.json`, sectie `shared`, nog aan te
   maken door de matrix-bijhouder) met `declaredIn`, `attribute`, `uiLocation`, `tests`.
2. **Uitzondering:** als een element voor een geërfd attribuut een eigen betekenis of beperking
   heeft (bijv. `role` op `h1`, regel ARIA-02; `class` met shared-vocabulary-klassen die per
   interactie verschillen), krijgt die rij een eigen `uiLocation`.
3. **Matrix per categorie:** `spec/coverage/index.json` (metadata, samenvatting, content sets,
   bestandslijst) plus `spec/coverage/<categorie>.json` per categorie. De generator bewaart de
   handmatige velden per `id` en `--check` controleert alle bestanden.

## Gevolgen
- De dekkingstest (conformance-tester) leest alle categoriebestanden plus de generieke
  dekkingen; hij meldt per categorie het percentage en faalt na de opbouwfase op elke rij zonder
  dekking.
- `docs/specs/04-qti3-scope.md` beschrijft dit; zie daar.
