# 0014 — Spec-onduidelijkheden, ronde 2 (stap 4–7)

Datum: 2026-11-26 · Status: besloten (team, op advies van de spec-analist)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: open punten in `docs/ontwerpen/0{4,5,6,7}-*/spec-brief.md`.

| Stap | Punt | Besluit |
|---|---|---|
| 4 | Schrijfwijze RP-template-URL | Schrijven als `https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/<naam>.xml`; alle bekende varianten herkennen bij lezen. |
| 4 | Match table: `target-value` is in XSD én Information Model een type, geen waarde | Lezen en bewaren, nog niet aanbieden als bewerkbare tabel (kan niet geldig). Op de 1EdTech-lijst (vraag 16). Uitzondering op "feature-compleet", vastgelegd in de dekkingsmatrix met deze ADR als reden. |
| 4 | Doel van `variable-identifier-ref` op een outcome ongedefinieerd | Lezen, bewaren en als vrij veld tonen; geen validatie op het doel. |
| 4 | Onvolledige expressies in de regel-editor | Alleen volledige, getypeerde expressies naar QTI; concepten blijven in de herstelopslag (ADR 0013). |
| 5 | Geen directe koppeling keuze ↔ feedback | Editor genereert een vaste, herkenbare regelvorm via een outcome en herkent die bij lezen; afwijkende regels blijven bewerkbaar als vrije RP. |
| 5 | Standaardtemplates zetten alleen SCORE | Bij feedback toevoegen de template zichtbaar omzetten naar gelijkwaardige eigen regels, met melding. |
| 6 | Herhalingen van `template-constraint` | Preview stopt na 100 pogingen en meldt dat. |
| 6 | Willekeur in preview | "Draw again" en "Lock values" in de preview; raakt de QTI niet. |
| 6 | `param-variable` | Instelbaar, niet in het gewone pad. |
| 7 | SSML-elementen vs `data-ssml` | UI biedt `data-ssml` aan; SSML-elementen lezen, bewaren en tonen. |
| 7 | `data-*` op card-entries | `xml:lang` en `default` in het gewone pad, overige als vrije lijst. |
| 7 | Catalog-inhoud zichtbaar maken | "Simulate PNP"-keuze in de preview. |
