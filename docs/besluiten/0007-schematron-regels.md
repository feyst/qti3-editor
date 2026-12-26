# 0007 — Ingebedde Schematron-regels: de bedoelde regels toepassen

Datum: 2026-11-26 · Status: besloten (lead, op advies van de qti-spec-analist)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
De ASI 3.0.1-XSD bevat in `xs:appinfo` 52 Schematron-patronen met 7399 asserties
(`bind-3.0.1#SchematronRules`). XSD-validators voeren die niet uit. Een deel van die regels test
aantoonbaar iets anders dan de foutmelding en het Information Model zeggen:
typfouten in elementnamen (elf varianten in de nestingregels, `qti-custom-interation` als
context), een verkeerde attribuutnaam (`@templateIdentifier`), een regel die een niet-bestaand
attribuut test (`max-choices` op inline choice), base-type-controles die niet aan de eigen
response-declaratie gekoppeld zijn, en een ontbrekende uitzondering (`max-plays="0"`).

## Keuze
- Wij passen de **bedoelde** regels toe, niet de letterlijke. De bedoeling volgt uit de
  foutmelding van de regel en de klassebeschrijving in het Information Model.
- Regels die nooit kunnen vuren en waarvan de eis elders al gedekt is, vervallen.
- De regels staan in een eigen catalogus, `spec/rules/catalog.json`, met per regel id, eis in
  eigen woorden, context, controle, ernst, `specRef`, bron en of het een correctie is.
  `docs/validatieregels.md` wordt daaruit gegenereerd (`node spec/tools/render-rules.mjs`, die
  ook controleert dat elke `specRef` bestaat).
- Bindingseisen per interactie (base-type en cardinality van de gekoppelde response-declaratie)
  nemen we volledig uit het Information Model op (regel BIND-02), ook voor interacties waarvoor
  de Schematron niets controleert.
- In dezelfde catalogus staan ook andere controleerbare eisen uit de klassebeschrijvingen van
  het Information Model die de XSD niet afdwingt (bijv. gaps alleen in gap-match, max-strings
  bij containers, default-hotspot als laatste), en XSD-eisen die onze validator (libxml2) niet
  controleert (IDREF-integriteit, regel IDREF-01). Bron staat per regel vermeld.

## Gevolgen
- model-dev implementeert de catalogus als validatielaag naast de XSD; de editor toont
  overtredingen in de problemenlijst met het regel-id.
- De conformance-tester schrijft per regel een positief en een negatief geval, en voor elke
  correctie een test die laat zien waar wij van de letterlijke Schematron afwijken.
- Een officiële 1EdTech-validator kan op die punten anders oordelen. Meestal is onze regel
  strenger dan de letterlijke, zodat wat wij goedkeuren ook de letterlijke regel doorstaat.
  Drie uitzonderingen, waar wij iets goedkeuren dat de letterlijke regel afkeurt:
  PCI-02 (de letterlijke regel keurt elke `qti-template-variable` af), MINMAX-04
  (`max-plays="0"` met `min-plays` > 0) en BIND-02 bij text-entry/extended-text met
  record-cardinality zonder andere tekst-declaratie in het item. De editor geeft in die drie
  gevallen een **waarschuwing** ("geldig volgens de spec, een letterlijke Schematron-validator
  keurt dit af"), zodat de auteur weet wat een externe validator zal zeggen.
