# QTI 2.x importtest op echte voorbeelden

Opdracht: de import (`qti-import`) draaien over alle officiële 2.x-voorbeelden. Basis 71237db, gemeten 23 dec.
Corpus: `spec/examples-qti2` (1EdTech qti-examples@7cde716, 2.2) en `spec/examples-qti21` (QTIWorks f1465aa, 2.1),
beide gitignored, opgehaald met `node spec/tools/fetch-qti2.mjs` (nu ook aanwezig in `spec/` van de hoofdmap).
Met `CI=1` zijn alle bestaande 2.x-tests groen: qti-import 249, editor `importRoundtrip*` 13, `engine-diff-qti2` 2.

## Uitkomst per soort

| Soort | Bestanden | Importeert | XSD-geldig (ASI/CP 3.0.1) | Draft | Meldingen error |
|---|---|---|---|---|---|
| Items (2.2 en 2.1) | 118 | 118 | 118 | 0 | 0 |
| Tests | 3 | 3 | 3 | 0 | 0 |
| Pakketten (manifest + documenten) | 3 | 3 | 3 manifesten, 81 documenten, 0 ongeldig | 0 | 0 |

## Meldingen per code (items en tests samen)

| Code | Niveau | Aantal | Opmerking |
|---|---|---|---|
| import.content-wrapped | info | 91 | vormwijziging, betekenis gelijk |
| import.template-uri | info | 76 | rptemplate-URI naar 3.0 |
| import.base-type-changed | info | 1 | |
| import.adaptive-selection | info | 1 | |
| import.value-undefined | warning | 63 | 2.1-voorbeelden (towns 25, slider 9, graphic_associate 6, match 4, rest 1-3); waarde zonder 3.0-equivalent |
| import.required-attribute-written | warning | 5 | extended_text_rubric, hottext (2.2 en 2.1), likert (2.2 en 2.1) |

Pakketten, extra codes: `import.manifest-schema` (3), `import.manifest-fixed` (2), `import.cat-file-kept` (2), `import.usagedata` (1).
Geen enkele `error`-melding, dus geen item wordt draft.

## Engine-diff (onze engine tegen de Citolab-speler, op het geconverteerde item)

Van de 118 items hebben er 105 responseProcessing: 87 gelijk, 13 overgeslagen (trekt willekeurige waarden:
template/adaptief), 5 met verschil. De 16 zonder RP tellen als n.v.t. (de overige items hebben geen RP).
De 5 verschillen hebben allemaal een verdict in `known-differences*.json` (de test is groen):

| Item | Verschil | Verdict |
|---|---|---|
| items/Example03-feedbackBlock-solution.xml | FEEDBACK: speler voegt SEEN-SOLUTION toe | bekend (3.0-voorbeeld-lijst) |
| items/feedback_adaptive.xml en examples-qti21/feedback_adaptive.xml | PREVIOUSRESPONSES als lijst van objecten | bekend |
| items/multi-input.xml | volgorde van FEEDBACK-lijst | bekend |
| examples-qti21/towns.xml | `qti-not` van boolean false in speler | `not-of-boolean-false` (player-differs) |

Let op wat dit meet: "dezelfde score in RP 2.x en RP 3.0" is hier niet de engine-diff. De engine-diff vergelijkt onze
3.0-engine met de speler op de uitvoer van de import. Het gedrag volgens de 2.x-spec zelf zit in
`packages/qti-import/test/behaviour.test.ts`. Een directe vergelijking met een 2.x-engine bestaat niet (geen 2.x-speler in de repo).

## Echte importfouten

Geen gevonden: alles importeert, alles is XSD-geldig, geen error. Wel vastgesteld, ter beoordeling door
**model-dev** (eigenaar `qti-import`):

1. 63x `import.value-undefined` in de 2.1-voorbeelden is veel ruis voor een teacher; check of een 2.1-QTIWorks-patroon
   (bijv. `towns`, 25x) één samengevatte melding kan zijn.
2. Eerder gevonden (19 dec, nog niet opnieuw gemeten): vraag in een `qti-feedback-block` telt niet mee bij "declaraties gelijk"
   (`adaptive.xml`), commentaar in `qti-correct-response` gaat verloren.

Beperking: de tabel is een eenmalige meting (tijdelijk rapportagescript, niet meegeleverd). De bestaande tests bewaken
de uitkomsten (geen error, XSD-geldig, verdicts) al in CI.
