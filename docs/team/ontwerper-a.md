# Overdracht ontwerper-a

Stand: 2026-11-26. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
1. **3a definitief** (`docs/ontwerpen/03-interactie-editors/definitief/`): variant A met de
   overnames en herstelpunten uit ADR 0023, plus `kaart.md` en de bouwspec `interacties.md`.
   Nu bijwerken volgens **ADR 0026**: associate-standaard (match-max altijd geschreven, respons
   altijd multiple, max-associations volgt tot de auteur hem of een match-max ≠ 1 zet), gap match
   schrijft max-associations altijd, en een sleutel buiten de grenzen toont **AUTH-11** (error).
2. **3b variant A** (`docs/ontwerpen/03-interactie-editors/3b/variant-a/`): "Het plaatje met een
   gebiedenlijst". ADR 0026 ook meenemen voor graphic gap match.
3. Werkafspraak: bron- en testbestanden in een `bron/`-map naast elk `index.html`, relatieve
   paden, geen screenshots. Niet committen (de lead doet dat). Niet in 3b variant B/C kijken.

## Klaar
- 3a definitief: `index.html`, `kaart.md`, `interacties.md` (gecommit door de lead). Getest in
  Chromium en WebKit: alle paden, toetsenbord-only, 11 omzettingen; 0× focus op body, axe schoon,
  XML geldig in beide validators.
- 3b variant A: `index.html`, `kaart.md`, `rationale.md`, `images/*.svg`. Zes paden plus muis- en
  randgevallen getest in beide engines; XML geldig in beide validators. Gerapporteerd.

## Bezig
- `definitief/bron/` en `3b/variant-a/bron/` aanmaken (tests en bouwbron uit de scratchpad, met
  relatieve paden).
- ADR 0026 verwerken in `definitief/index.html`, `definitief/interacties.md`, `definitief/kaart.md`
  en `3b/variant-a/` (graphic gap match, AUTH-11).

## Volgende stap
Na bovenstaande: alle tests opnieuw draaien vanuit `bron/`, rapporteren aan de lead, en wachten op
de jury van 3b. Wint A: afwerken in `3b/definitief/`.
