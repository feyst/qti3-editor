# Brief ontwerpstap 3b — grafische interacties

## Uitgangspunten
- **Het patroon uit 3a is gekozen: ADR 0022** (zie ook `jury.md` en `variant-a/`; de afgewerkte
  versie komt in `definitief/`). Volg het: dezelfde
  anatomie, dezelfde manier om het juiste antwoord aan te wijzen, dezelfde Properties-indeling,
  dezelfde Try it. Wijk alleen af waar een grafische interactie dat echt vraagt, en zeg waarom.
- Stijl, schil, vlak, opslaan en spec-keuzes zoals in `brief.md` (3a). ADR 0020 voor
  match-standaarden; ADR 0011 voor `default`-shape (COORDS-01) en ADR 0019 + ALT-01 voor
  afbeeldingen.
- **`spec-brief.md`, familie 3, is leidend** voor volledigheid.

## Interacties
hotspot · select point · graphic order · graphic associate · graphic gap match · position object
(stage + interactions).

## Wat dit ontwerp moet regelen
1. **Achtergrond kiezen**: afbeelding (img/picture/object volgens de spec) uit het pakket of van
   schijf, met verplichte beschrijving (ALT-01), formaat en schaal.
2. **Gebieden tekenen en bewerken**: rect, circle, poly, ellipse, default — met de muis én
   volledig met het toetsenbord (WCAG 2.5.7): nudge met pijltjes, punten toevoegen/verwijderen,
   exacte coördinaten in Properties, percentages vs pixels.
3. **Juiste antwoord** per soort: hotspots aanwijzen, punten met tolerantiegebied (area-mapping,
   raakt stap 4), volgorde van hotspots, paren tussen hotspots, gap-images op hotspots, objectposities.
4. **Toegankelijkheid van het resultaat voor de kandidaat**: labels per hotspot, hover-label, en
   hoe de auteur een niet-visuele weg voor de kandidaat inricht waar de spec dat toelaat.
5. **Toegankelijke bediening voor de auteur**: een lijstvorm van alle gebieden als toetsenbordweg
   naast het canvas (3a-rationales noemden dit al).
6. **Grenzen**: max-choices/min-choices, match-max/-min, max-associations, conform 3a.
7. **Try it** met score, inclusief punten binnen/buiten een area.

## Opleveren (in `3b/variant-<x>/`)
- `index.html`: paden: (1) hotspot met 3 rect/circle-gebieden, één juist; (2) select point met
  een juist gebied; (3) graphic order van 4 hotspots; (4) graphic gap match met 3 afbeeldingen;
  (5) position object met één object; (6) een poly-gebied volledig met het toetsenbord tekenen.
- `kaart.md`, `rationale.md` zoals in 3a.
