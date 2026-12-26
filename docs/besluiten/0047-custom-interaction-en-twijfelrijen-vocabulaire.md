# 0047 — `qti-custom-interaction` via een bronveld, en de twijfelrijen in de vocabulaire

Datum: 2026-12-04 · Status: besloten (spec-analist, op vraag van de lead na de dekkingsaudit)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: `docs/ontwerpen/dekkingsaudit.md` §1, punten 3, 6, 10 en 13.

## 1. `qti-custom-interaction` (audit #3)

**Wat de spec zegt.**
- "The CustomInteraction.Type (qti-custom-interaction) is a deprecated feature in QTI 3. It is
  recommended to use Portable Custom Interaction […] in place of the custom interaction"
  (`impl§3.2.22#custom-interaction`). In QTI 3 vervangt de PCI het (`impl§2.5`).
- Het element staat in het Information Model (`info§5.36#Data_CustomInteraction`) en in de XSD
  (`CustomInteractionDType`): `BaseSequenceFull` met verplichte `response-identifier`, inhoud
  `xs:any namespace="##any" processContents="lax"` (0..n) en vrije attributen uit andere
  namespaces (`extensionNamespaceLax.Attr`).
- Wat erin staat en hoe het werkt, is per definitie eigen aan het afnamesysteem. Er is geen gedeelde
  vocabulaire (`impl§3.2.22`).

"Deprecated" is niet "verboden": het element is geldig 3.0.1. De harde eis "alles via de UI"
(`docs/specs/01-visie-en-uitgangspunten.md`) geldt dus ook hier.

**Besluit: een bronveld, geen uitzondering.** Dat komt overeen met de voorkeur van de lead en volgt
`qti-interaction-markup` in stap 3c (ADR 0032).
1. **Maken**: *Insert › More › Custom interaction (deprecated)…*. Dat maakt de interactie, met
   `response-identifier` en een responsdeclaratie zoals bij elke interactie (ADR 0023). Cardinality
   en base-type kiest de auteur zelf: de spec legt voor dit element niets vast.
2. **Bewerken**: `class` en de gemeenschappelijke attributen in Properties. De inhoud staat in een
   **XML-bronveld**: welgevormd, elke namespace toegestaan. De editor controleert welgevormdheid en
   daarna XSD-geldigheid van het item (lax: zonder schema wordt de inhoud niet verder gecontroleerd).
   Vreemde attributen staan in de lijst *Attributes from other tools* (naam met namespace, waarde).
3. **Melding**: op de kaart en in Properties staat vast "Deprecated in QTI 3; most players cannot show
   this. Use a portable custom interaction (PCI) instead." Dat is uitleg, geen regel in de catalogus:
   het element is geldig.
4. **Preview**: niet voor te vertonen. PREV-03 geldt nu ook voor `qti-custom-interaction` (catalogus
   aangepast).
5. **Geen omzetting** naar een PCI: de inhoud heeft geen vastgelegde betekenis.
6. Lezen en bewaren blijft verliesvrij (zoals nu).

## 2. Uitbreidingen op `qti-selection` en `qti-ordering` (audit #6)

ADR 0015 (stap 8): "Lezen en bewaren, niet bewerkbaar." De XSD laat daar vreemde attributen
(`{##other}`) en vreemde inhoud (`any(##other, lax)`) toe. Dat zijn geen QTI-features: hun
betekenis hoort bij een ander systeem. In de matrix: uitzondering met scope `ui` en ADR 0015 op
`qti-selection/@{##other}*` en `qti-ordering/@{##other}*`. De inhoud-wildcard heeft geen eigen rij.
Round-trip blijft verplicht.

## 3. `aria-keyshorts` (audit #10)

ADR 0011 (rij `aria-keyshorts`): een typfout in de XSD op de elementen van `ARIABaseEmptyDType`. Niet
aanbieden in de UI, wel verliesvrij bewaren. In de matrix: uitzondering met scope `ui` en ADR 0011 op
alle rijen `…/@aria-keyshorts` (11). `aria-keyshortcuts` op de andere elementen blijft gewoon
bewerkbaar.

## 4. De vier twijfelrijen in de vocabulaire (audit #13)

**`data-qti-aria-details`: afgewezen als eigen rij.**
- De vocabulaire noemt het één keer, in de uitleg van `long-description` bij
  `data-qti-a11y-content-role` (`vocab§1.1.1.5`). Het is een voorbeeld van het patroon
  `data-qti-aria-*` (`vocab§1.1.1.4`: "use the "data-qti-aria-" prefix, then add the new ARIA
  attribute name").
- Het patroon heeft een eigen rij (`vocab:data-qti-aria-*`), en de UI biedt het al aan (ADR 0043,
  algemene ARIA-lijst). Daarom geen aparte rij: het token komt in de ruislijst van
  `spec/tools/vocab.mjs`.

**`data-qti-media-player-pause-delay`, `-duration`, `-count`: aangenomen, in de `data-`-vorm.**
- De koppen (`vocab§1.2.11.2`–`§1.2.11.4`) en de lopende tekst noemen ze zonder `data-`
  ("use qti-media-player-pause-delay"). De koppen heten wel "Data-attribute". Het overzicht van de
  interacties in `vocab§1.2` geeft `data-qti-media-player-pause-*`, net als de buur
  `data-qti-media-player-controls` (`vocab§1.2.11.1`).
- Beide vormen zijn XSD-geldig op `qti-media-interaction` (nagerekend met libxml2 en Xerces). De
  XSD beslist het dus niet. **De spec is hier tegenstrijdig**; dit is een keuze, geen feit.
- **Besluit**: schrijven als `data-qti-media-player-pause-*` (het overzicht, de categorie
  "Data-attribute" en het patroon van de buur). Lezen: beide vormen. De vorm zonder `data-` blijft
  staan zolang de auteur de waarde niet wijzigt (verliesvrij, zoals ADR 0040 punt 4). Bij een
  wijziging schrijft de editor de `data-`-vorm. Op de 1EdTech-lijst.
- De twijfel verdwijnt uit de inventaris; de rijen tellen mee voor de dekking (S3c, ADR 0032).
