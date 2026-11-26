# Brief ontwerpstap 3 — interactie-editors

Stap 3 omvat 22 interacties. Daarom deelt de lead hem in drie rondes op, elk met drie varianten
en een jury:

- **3a — patroon + keuze en tekst** (deze brief): het gemeenschappelijke bewerkpatroon van een
  interactie, uitgewerkt voor familie 1 (choice, order, associate, match, gap match, inline
  choice, hottext) en familie 2 (text entry, extended text).
- **3b — grafisch** (hotspot, select point, graphic order/associate/gap match, position object):
  volgt het patroon uit 3a.
- **3c — overig** (slider, media, drawing, upload, end attempt, custom, PCI): volgt het patroon
  uit 3a.

## Uitgangspunten
- De stijl ligt vast in ADR 0005 en `../00-visuele-richtlijn/definitief/`.
- De schil ligt vast in ADR 0012 en `../01-applicatieschil/definitief/` (`schil.md`).
- Het documentvlak ligt vast in ADR 0019 en `../02-item-documentvlak/`. Gebruik `definitief/`
  zodra die er is, en tot dan `variant-a/` als basis. Een interactie is daar een object op het vel,
  met een tabje en een toetsenbord-blokmodel.
- Opslaan volgt ADR 0013: onvoltooid is niet ongeldig.
- Spec-keuzes: ADR 0011, 0014 en 0016.
- Voor volledigheid is **`spec-brief.md` in deze map leidend**. Daarin staan de gemeenschappelijke
  attributen per familie, de validatieregels en de open punten.

## Grens met stap 4 (scoring)
Stap 3 regelt hoe je een interactie bouwt en hoe je op de snelste manier het juiste antwoord
aanwijst ("Mark correct", juiste volgorde, juiste paren, het juiste woord). Punten per antwoord
(mapping), vrije response processing en outcomes horen bij stap 4. Laat wel zien wáár je vanuit de
interactie naar die scoring gaat.

## Wat het patroon moet regelen
1. **Invoegen en van soort wisselen:** de galerij, en wisselen van soort (bijvoorbeeld van choice
   naar order) zonder dat je inhoud verliest. Laat zien wat er gebeurt met wat niet past.
2. **Bewerken op het vel en in het paneel:** wat bewerk je direct op het vel (prompt, antwoorden,
   gaps), en wat in Properties (`shuffle`, `max-choices`/`min-choices`, `orientation`,
   `expected-length`, `pattern-mask`, `format`, `data-*`, klassen)?
3. **Antwoorden en keuzes beheren:** toevoegen, verwijderen, verplaatsen, `fixed` bij shuffle,
   `template-identifier` en `show-hide`, identifiers (verborgen, maar wel te zien en aan te passen).
4. **Juiste antwoord:** de snelste weg per interactiesoort, ook bij `multiple`, `ordered`, paren
   (`pair`/`directedPair`) en tekst (meerdere geaccepteerde antwoorden, hoofdlettergevoeligheid).
   Leg vast waar dat raakt aan stap 4.
5. **Grenzen en meldingen:** min/max, `match-max`/`match-min`, `pattern-mask`, en de berichten van
   `data-*`. Hoe voorkom je tegenstrijdige instellingen (MINMAX-regels), en hoe toon je ze?
6. **Response-declaratie:** de UI maakt en onderhoudt de bijbehorende declaratie (BIND-regels)
   zonder dat een docent het woord "declaration" ziet. Een expert kan haar wel vinden en bewerken.
7. **Toetsenbord en schermlezer:** alles moet zonder muis kunnen, ook verplaatsen en koppelen, met
   het blokmodel uit ADR 0019.
8. **Preview van alleen dit object:** snel proberen hoe de leerling het ziet, inclusief de score
   van het juiste antwoord.

## Opleveren (in `variant-<x>/`)
- `index.html`: een klikbaar prototype binnen de schil en het vlak, met deze paden:
  1. meerkeuze met 4 antwoorden, `max-choices` 2, het laatste antwoord `fixed`, en twee juiste
     antwoorden;
  2. een order-interactie;
  3. een match-interactie (2 × 3) met juiste paren;
  4. een gap match in een zin;
  5. een inline choice;
  6. een text entry met twee geaccepteerde antwoorden;
  7. een extended text met `expected-lines`;
  8. van een choice een order maken.
  
  Associate en hottext mogen als schets.
- `kaart.md`: per interactie en per attribuut of kind-element uit `spec-brief.md` de plek in de
  UI.
- `rationale.md`: voor wie, waarom zo, en wat het opoffert. Beschrijf ook hoe het patroon
  doorwerkt naar 3b en 3c.
