# Overdracht ontwerper-c

Stand: 2026-11-26. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Ontwerpstap 3b (grafische interacties: hotspot, select point, graphic order, graphic associate,
graphic gap match, position object) als **variant C**, binnen het patroon van ADR 0023, met een
bewust andere aanpak voor het tekenen en beheren van gebieden. Brief:
`docs/ontwerpen/03-interactie-editors/brief-3b.md`; volledigheid: `spec-brief.md`, familie 3.
Werk alleen in `docs/ontwerpen/03-interactie-editors/3b/variant-c/`. Niet in variant A of B kijken.
Niet committen (dat doet de lead).

## Klaar
- `3b/variant-c/index.html`: prototype "Eén pen, geen gereedschap" (1 punt = cirkel, 2 =
  rechthoek, 3+ = vrije vorm; elk gebied een rij met naam; F2 wisselt naam ↔ vorm). Alle zes
  paden uit de brief, Try it met score, graphic associate ook uitgewerkt.
- `3b/variant-c/kaart.md` en `rationale.md` (met afwijkingen van 3a, opofferingen en testverslag).
- `3b/variant-c/bron/`: de drie brondelen, `build.sh`, zes testscripts en een README. `build.sh`
  levert een byte-identieke `index.html`; de tests draaien vanuit de repo met relatieve paden.
- Getest in headless Chromium en WebKit: zes paden alleen met toetsenbord (0× focus op `body`),
  gemengd met muis, muisgebaren, zeldzame opties, axe op 25 toestanden (schoon). XML geldig in
  `spec/tools/validate.mjs` en `validate-xerces.mjs`.
- Gerapporteerd aan de lead; de lead heeft gecommit.

## Bezig
Niets onaf. Alle bestanden in `3b/variant-c/` zijn compleet.

## Volgende stap
Wachten op de jury van 3b. Daarna, afhankelijk van de uitslag:
- wint C: afwerken in `3b/definitief/` met de overnames uit A en B;
- wint een ander: onderdelen van C aanleveren die de jury wil overnemen.

Open beslispunten die de jury of spec-analist moet beslechten (staan in `rationale.md`):
1. standaard `match-max` 1 voor drop areas bij graphic gap match (wijkt af van ADR 0020, kolommen 0);
2. graphic order schrijft de gebieden in leesvolgorde van de afbeelding, niet in sleutelvolgorde;
3. scoringsgebieden van select point altijd in pixels.

Niet getest en dus nog te doen in de bouw: echte schermlezer, Firefox, aanraakbediening, donker
thema en contrastthema's, zoomen/pannen van de afbeelding.
