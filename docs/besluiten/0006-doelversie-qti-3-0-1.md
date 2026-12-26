# 0006 — Doelversie: QTI ASI 3.0.1 en CP 3.0.1

Datum: 2026-11-26 · Status: besloten (lead, op advies van de qti-spec-analist)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
1EdTech publiceert twee ASI-XSD's met dezelfde namespace: 3.0.0 (2022) en 3.0.1 (Final Release,
november 2024), en twee manifest-XSD's: CP 3.0.0 en CP 3.0.1 (status "Candidate Final"). De
meeste officiële voorbeelden verwijzen nog naar 3.0.0. De verschillen staan in
[spec-inventaris.md](../spec-inventaris.md#300-versus-301); op een paar plekken kan een document
niet tegelijk 3.0.0- en 3.0.1-geldig zijn.

## Keuze
- De editor **schrijft** ASI 3.0.1 (`xsi:schemaLocation` naar `imsqti_asiv3p0p1_v1p0.xsd`) en
  CP 3.0.1 (`imsqtiv3p0p1_imscpv1p2_v1p0.xsd`, `schemaversion` `3.0.1`). Elke output moet geldig
  zijn tegen die XSD's plus de regels in [validatieregels.md](../validatieregels.md).
- De editor **leest** 3.0.0 en 3.0.1.
- Moet een gelezen 3.0.0-document bij opslaan veranderen om 3.0.1-geldig te zijn, dan doet de
  editor dat **zichtbaar**: elke wijziging komt als melding in de problemenlijst (soort
  "bijgewerkt naar 3.0.1"), met het element en wat er veranderd is. Nooit stil.

## Bekende upgrades bij opslaan (3.0.0 → 3.0.1)
| Situatie in 3.0.0 | Wat de editor doet | Bron |
|---|---|---|
| `qti-modal-feedback` zonder `qti-content-body` | Leeg `qti-content-body` toevoegen en melden dat de feedback leeg is | ASI 3.0.1-XSD, `ModalFeedbackDType` |
| `table` met `tfoot` vóór `tbody`/`tr` | `tfoot` achteraan zetten | ASI 3.0.1-XSD, `TableDType` |
| `table` met zowel `tbody` als losse `tr` | Losse `tr` in een `tbody` onderbrengen | idem |
| Manifest `schemaversion` `3.0.0` | Wordt `3.0.1` | CP 3.0.1-XSD |
| Manifest met `cpext:variant` | Zie [ADR 0009](0009-cp-varianten.md) | CP 3.0.1-XSD |
| `schemaLocation` naar 3.0.0 | Wordt 3.0.1 | — |

Toevoegingen in 3.0.1 (ARIA op `qti-stimulus-body`, stylesheet/catalog in PCI, ruimere
waarden voor `autoplay` e.d.) vragen geen upgrade. Komt de conformance-tester een nieuw geval
tegen, dan wordt deze tabel aangevuld.

## Let op: betekenisverschil zonder XSD-fout
`qti-outcome-declaration/@normal-minimum` heeft in 3.0.1 default `0.0`; in 3.0.0 betekende
"afwezig" dat er geen minimum was. Een 3.0.0-document zonder `normal-minimum` blijft geldig maar
krijgt in 3.0.1 impliciet ondergrens 0. De editor meldt dit (waarschuwing) bij outcomes die
negatief kunnen worden (bijv. mapping met negatieve waarden) en verandert niets zelf.

## Gevolgen
- `validate.mjs` kiest het schema op basis van `schemaLocation`; output-tests forceren
  `--schema asi-3.0.1` / `cp-3.0.1`.
- model-dev bouwt de upgrade-stap als expliciete, geteste transformatie met meldingen.
- Round-trip-tests van 3.0.0-voorbeelden vergelijken na upgrade, niet byte-gelijk.
