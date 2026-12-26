# 0010 — PCI: `fallback-configuration` versus `secondary-configuration`

Datum: 2026-11-26 · Status: besloten (lead, op advies van de qti-spec-analist)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Het Implementation Guide (`impl` §3.7.12.4, "Associating a PCI module to the interaction") zegt
dat de auteur de fallback-configuratie voor module-resolutie aangeeft met het attribuut
`fallback-configuration` op `qti-interaction-modules`. De XSD (3.0.0 én 3.0.1) kent daar alleen
`primary-configuration` en `secondary-configuration`
(`info§5.77#Data_InteractionModules`). Het officiële voorbeeld
`qtiv3-examples/packaging/pci/src/fractions_deps_2.xml` volgt het Implementation Guide en is
daardoor XSD-ongeldig.

## Keuze
- **De XSD wint.** De editor schrijft alleen `primary-configuration` en
  `secondary-configuration`.
- Bij **import** van `fallback-configuration` meldt de editor dit als probleem en biedt aan om
  het om te zetten naar `secondary-configuration` (één klik, per voorkomen of voor alles). Niet
  stil omzetten: de gebruiker moet zien dat zijn bestand anders wordt.
- Staat er al een `secondary-configuration` met een andere waarde, dan wordt niet omgezet; de
  melding vraagt de gebruiker te kiezen.
- Tot de gebruiker kiest, blijft de waarde in het model bewaard, maar het item kan niet
  XSD-geldig worden opgeslagen zolang het attribuut er staat.

## Gevolgen
- model-dev: parser bewaart onbekende attributen op `qti-interaction-modules` met positie, zodat
  de melding en de omzetting mogelijk zijn.
- Ontwerpstap 3 (PCI-editor) toont het veld als "Fallback configuration" en schrijft het naar
  `secondary-configuration`.
