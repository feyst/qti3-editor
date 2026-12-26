# 0073: XSD-validatie in de tests met een eenmaal gecompileerd schema

Status: aangenomen (25 december 2026). Vult [0017](0017-afhankelijkheidsrichting-conformance.md) aan.

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context

`xmllint-wasm` is de xmllint-tool: elke aanroep leest en compileert het ASI-schema (18 MB) opnieuw,
ongeveer 4 s CPU. Met een koude resultaatcache deed de unit-job van `packages/editor` daardoor 1081 s
over 9101 tests (2 workers), bijna alles schemacompilatie. De hele suite moet onder de 10 minuten.

## Besluit

`packages/xmllint-runner` valideert documenten tegen een schema met `libxml2-wasm` 0.7.2 (MIT,
exact vastgezet, alleen testcode): een kindproces per aanroepend proces compileert elk schema een
keer en blijft staan. Het is nog steeds libxml2 met dezelfde XSD's uit `spec/xsd`. Canonicalisatie
(C14N) blijft bij `xmllint-wasm`; `spec/tools/validate.mjs` gebruikt voor zijn schemacontrole
dezelfde runner.

Niet gekozen: de tests bundelen in minder xmllint-runs (dan hoort een fout niet meer bij een test),
de CI-job alleen in shards knippen (verplaatst de tijd), Xerces als eerste validator (Java nodig voor
de unit-tests).

## Gevolgen

- `packages/xmllint-runner/test/parity.test.ts` houdt op een vaste set geldige en ongeldige
  documenten oordeel en melding gelijk aan `xmllint-wasm`. Een nieuwe versie van een van beide moet
  daarlangs.
- Bij het invoeren zijn ruim 6300 documenten uit de suites met beide vergeleken: geen verschil in
  oordeel of melding.
- Een bewust verschil: een element of attribuut met een niet-gedeclareerd namespace-voorvoegsel is
  een parserfout. xmllint meldt dat bij een attribuut niet als fout; strenger is hier juist.
- Entiteiten uit een intern DTD worden vervangen voor het valideren.
- Bij te diepe nesting verschilt alleen het getal in de melding (256 of 257); het oordeel is gelijk.
- Een crash van het kind is nooit een validatie-uitslag: nieuwe poging, daarna `XmllintCrashError`.
