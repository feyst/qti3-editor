# 0015 — Spec-onduidelijkheden, ronde 3 (stap 8–11)

Datum: 2026-11-26 · Status: besloten (team, op advies van de spec-analist)

Bron: open punten in `docs/ontwerpen/{08,09,10,11}-*/spec-brief.md`.

| Stap | Punt | Besluit |
|---|---|---|
| 8 | Identifier van een item-ref: Information Model eist op één plek gelijkheid met het item-identifier, elders een eigen identifier per verwijzing | Bij toevoegen het item-identifier voorstellen; afwijken toegestaan met waarschuwing; bij een tweede opname van hetzelfde item een eigen identifier. Op de 1EdTech-lijst (vraag 16). |
| 8 | Lege sectie: XSD staat het toe, Information Model niet | Fout in de validatielaag (regel TEST-08); tijdelijk toegestaan in het model, nooit in de output. |
| 8 | Adaptive selection (CAT) | Lezen, bewaren en de vier verwijzingen bewerkbaar maken; geen simulatie. |
| 8 | Extensies in `qti-selection`/`qti-ordering` | Lezen en bewaren, niet bewerkbaar. |
| 9 | Stimulus body met interacties: Information Model ja, XSD nee | De XSD volgen: geen interacties in stimuli; afwijkend materiaal geeft een validatiefout. Op de 1EdTech-lijst. |
| 9 | Plaatsing van de stimulus in het item | "Place stimulus here" schrijft `data-stimulus-idref` en `class="qti-shared-stimulus"` (`impl` §3.7); zonder plaatsing beslist de player. |
| 9 | Companion materials op toetsniveau bestaan niet | Hulpfunctie in de toets-samensteller die dezelfde companion materials naar elk item schrijft. |
| 10 | AfA DRD alleen via `cpext:variant`, dat CP 3.0.1 verbiedt | Lezen en bewaren uit 3.0.0-pakketten, niet aanbieden in de UI. Uitzondering op "feature-compleet", vastgelegd in de dekkingsmatrix met deze ADR als reden. Op de 1EdTech-lijst. |
| 10 | `schemaversion`: Implementation Guide eist 3.0.0, CP 3.0.1-XSD alleen 3.0.1 | 3.0.1 schrijven (ADR 0006); bij lezen beide accepteren. Op de 1EdTech-lijst. |
| 10 | Resource-typenamen: `imsqti_responseprocessing_xmlv3p0`/`imsqti_usagedata_xmlv3p0` (Implementation Guide) vs `imsqti_resprocessing_xmlv3p0`/`qtiusagedata/xml` (XSD) | Schrijven volgens de XSD, beide herkennen bij lezen (regel PKG-02). Op de 1EdTech-lijst. |
| 10 | QTI-metadata: genereren of bewerken | Genereren bij elke export uit het item (alleen `toolVendor` en `scoringMode` human/externalmachine handmatig); afwijkingen bij import als waarschuwing. |
| 10 | QTI 2.x-inventaris | Pas toevoegen als de import aan de beurt is (2.2-XSD's in `spec/sources.json`, inventaris en mappingtabel 2.2 → 3.0); nu het model zo houden dat een vertaallaag mogelijk blijft. |
| 10 | Media als `file` of als eigen resource | Gedeelde media (meer dan één item) als eigen `webcontent`-resource met dependencies, overige als `file` van het item. |
| 11 | Standaardscenario voor een los item (geen item-session-control) | Preview start met de spec-defaults, maar met show-feedback, allow-review en show-solution aan; dat wordt getoond en is per instelling om te zetten. |
| 11 | Toetspreview | Niet in stap 11; vervolg na stap 8, zonder CAT. |
| 11 | Verschillen tussen `qti-components` en onze engine | Preview toont de score van onze engine; bij afwijking een melding "players can differ" en het verschil wordt gelogd voor de conformance-tester. |
| 11 | Valideren tijdens typen of bij opslaan | XSD en regelcatalogus doorlopend op de achtergrond (F8 uit ADR 0005), volledige run bij opslaan en export. |
