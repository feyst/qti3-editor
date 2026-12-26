# 0011 — Spec-onduidelijkheden, ronde 1

Datum: 2026-11-26 · Status: besloten (team, op advies van de spec-analist)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: open punten in `docs/ontwerpen/02-item-documentvlak/spec-brief.md` en
`docs/ontwerpen/03-interactie-editors/spec-brief.md`.

| Punt | Besluit |
|---|---|
| `aria-keyshorts` (XSD-typfout op lege elementen zoals `img`, `br`, text-entry) | Niet aanbieden in de UI op die elementen; bij lezen bewaren (lossless). |
| Slider: grenzen/stap niet negatief in de 3.0.1-XSD | UI begrenst op ≥ 0 zodat output XSD-geldig blijft. Melden bij 1EdTech staat als actie voor de opdrachtgever (externe communicatie). |
| `count-attempt` op end-attempt (boolean in XSD, "aantal" in Information Model) | Tonen als "Counts as an attempt" (aan/uit). Conformance-tester gaat na hoe players het interpreteren. |
| `orientation` op choice: attribuut én `qti-orientation-*`-klassen | Bij schrijven beide gelijk houden; bij lezen wint het attribuut, een afwijkende klasse wordt gemeld. |
| Shape `default` vereist `coords` in de XSD, Information Model zegt geen coördinaten | Editor schrijft `0,0,100%,100%` (regel COORDS-01). |
