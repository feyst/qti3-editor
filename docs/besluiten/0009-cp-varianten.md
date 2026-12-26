# 0009 — Content-package-varianten: lezen en bewaren, niet schrijven

Datum: 2026-11-26 · Status: besloten (lead, op advies van de qti-spec-analist)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Het Implementation Guide beschrijft *packaging variants* (`impl§6.6#h.v1jpsaesk9e6`): een
resource kan via `cpext:variant` naar een alternatieve versie verwijzen. CP 3.0.0 stond
`cpext:variant` in `imscp:resource` toe (`maxOccurs="unbounded"`); de CP 3.0.1-XSD heeft
`maxOccurs="0"`, wat het element feitelijk verbiedt. De XSD heeft status "Candidate Final". De
spec spreekt zichzelf hier tegen en zegt niet welke kant geldt.

## Keuze
- De editor **schrijft geen** `cpext:variant` (de 3.0.1-XSD wint; elke output moet XSD-geldig
  zijn, ADR 0006).
- Bij het **lezen** van een pakket met varianten (3.0.0) worden de variant-resources en hun
  bestanden gewoon ingelezen en als losse resources in het pakket bewaard; de
  variant-relatie zelf wordt in het interne model bewaard maar niet geëxporteerd. Bij opslaan
  meldt de editor dat de variant-koppeling vervalt, per betrokken resource.
- "Bewaren waar dat geldig kan" betekent hier: bestanden en resources blijven behouden; alleen
  de relatie verdwijnt, omdat 3.0.1 daar geen geldige vorm voor heeft.

## Gevolgen
- Als 1EdTech CP 3.0.1 definitief maakt met varianten weer toegestaan, herzien we dit besluit
  (de relatie staat nog in het model, dus terugzetten is mogelijk).
- Testgeval: `qti-examples` bevat geen varianten; de conformance-tester maakt een eigen
  3.0.0-pakket met een variant.
