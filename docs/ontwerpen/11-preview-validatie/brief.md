# Brief ontwerpstap 11 — preview en validatie

## Uitgangspunten
- Stijl ADR 0031; schil ADR 0012 (statusbalk, problemenlijst, documenttabs); vlak ADR 0019.
- Spec-keuzes: **ADR 0001** (preview met Citolab `qti-components`), **ADR 0005** (validatie op de
  achtergrond zoals spellingcontrole, F8 naar de volgende melding), **ADR 0007** (regelcatalogus,
  drie gevallen als waarschuwing met uitleg), **ADR 0014** ("Draw again"/"Lock values", "Simulate
  PNP", stoppen na 100 constraint-pogingen), **ADR 0015** (standaardscenario voor een los item:
  show-feedback, allow-review en show-solution aan; geen toetspreview in deze stap).
- Engine: `createItemSession`, de RP-/template-engine, trace en `validate*` uit
  `packages/qti-model`; regels uit `spec/rules/catalog.json` (93 regels op 2026-12-04, plus de
  preview-signalen PREV-01..03, elk met id, ernst en `specRef`; het actuele aantal staat in
  `docs/validatieregels.md`). Geen eigen scoring of validatie in het prototype.
- Sluit aan op de winnaars van stap 4 (scoring, "Try it"), 5 (feedback), 6 (template-items) en 7
  (toegankelijkheid) zodra die er zijn; tot dan gelden de spec-briefs.
- **`spec-brief.md` in deze map is leidend.**

## Wat het ontwerp moet regelen
1. **Proberen als kandidaat:** het item doorlopen zoals een kandidaat het krijgt, met pogingen,
   einde poging, feedback, adaptieve cyclus, review en solution. Duidelijk dat dit één player is
   ("players kunnen verschillen"), en wat niet voorvertoonbaar is (custom operator, PCI zonder
   module).
2. **Begrijpen wat er gebeurde:** na een poging de outcomes, welke regels liepen en waarom deze
   feedback wel of niet verscheen — in gewone taal voor de docent, met de details voor de
   constructeur.
3. **Scenario's instellen:** item session control (max-attempts, show-feedback, allow-review,
   show-solution, validate-responses), schudden, templatewaarden trekken/vastzetten, contextvariabelen,
   PNP-supports, `view` en taal — zonder dat het standaardpad er vol van staat.
4. **Geldig antwoord:** laten zien wanneer een antwoord ongeldig is en welke melding de kandidaat
   krijgt (`data-*-selections-message`, `data-patternmask-message`).
5. **De problemenlijst:** XSD, regelcatalogus en preview-signalen (FB-01, onhaalbare constraint,
   NULL-score) in één lijst, met ernst, "waarom" (spec-paragraaf), klik naar het element en een
   oplossing waar die bestaat; doorlopend op de achtergrond, volledig bij opslaan. Upgrades van
   3.0.0 als aparte soort.
6. **Schaal:** een item met 30 meldingen en een pakket met 200 items blijven overzichtelijk.

## Opleveren (in `variant-<x>/`, met `bron/`)
- `index.html`, paden: (1) een meerkeuzevraag met feedback twee keer fout en één keer goed
  beantwoorden en de solution bekijken; (2) bij een item waar de feedback nooit verschijnt (FB-01)
  zien waarom en het herstellen; (3) een template-item vijf keer opnieuw trekken, één waarde
  vastzetten en de onhaalbare constraint zien; (4) met "Simulate PNP" de voorleestekst en een
  verborgen glossary zichtbaar maken; (5) een antwoord geven dat te weinig keuzes heeft bij
  validate-responses en de melding zien; (6) in een item met 30 meldingen met F8 door de errors
  lopen en er drie oplossen.
- XML XSD-geldig met beide validators; engine, validatie en trace uit `packages/qti-model`.
- `kaart.md`, `rationale.md`.
