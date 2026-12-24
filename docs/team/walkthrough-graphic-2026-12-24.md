# Doorloop grafische vragen (ontwerper-b, 24-12-2026)

Opdracht (lead, 24-12): als docent de zes grafische vraagtypen bouwen, elk met een eigen plaatje.
Bij elk type het goede antwoord en de score instellen, exporteren (XSD-geldig) en spelen in Try it
en in de Citolab-kolom. De typen zijn hotspot, graphic gap match, graphic order, graphic associate,
select point en position object.

Basis: c570300 (f3cf3ac met de kandidaat van batch 31). Venster 1280×720, Chromium en WebKit
(Playwright). Elk plaatje is een eigen PNG met gekleurde vlakken waar de gebieden horen. De docent
kiest het met *Choose file…*, zoals hij een foto van zijn schijf kiest. Het script blijft als
regressietest: `apps/web/e2e/walkthrough-graphic.spec.ts` (6 tests × 2 browsers).

## De items

| Type | Plaatje | Goed antwoord | Punten | Try it | Citolab-kolom |
|---|---|---|---|---|---|
| Hotspot (info§5.68) | plant: blad en wortels | *Mark correct* op "Roots" | 2 | 2 van 2 | Roots 2, Leaves 0; geen verschil |
| Graphic gap match (info§5.60) | lucht en blad | Sunlight → Sky, Water → Leaf | 2 | 2 van 2 | slepen: 2; geen verschil |
| Graphic order (info§5.61) | zaad, kiemplant, plant | Seed, Seedling, Plant | 2 | 2 van 2 | klikken in volgorde: 2; geen verschil |
| Graphic associate (info§5.59) | zon, blad, zaad, wortel | Sun–Leaf, Seed–Root | 2 | 2 van 2 | twee lijnen: 2; geen verschil |
| Select point (info§5.128) | veld met zon | dubbelklik op de zon (470, 90) | 2 | 2 van 2 | op de zon 2, op het gras 0; geen verschil |
| Position object (info§5.107) | kamer met tafel; object: pot | op de tafel (410, 230), binnen 60 px | 2 | 2 van 2 | speler geeft geen antwoord (P1): 0 en 0 |

De punten stelt de docent in op het Points-blad van Scoring. Bij select point en position object
staat dezelfde waarde daarna ook in Properties (*Points for a right answer*).

## Export

De XML van elk item is geldig volgens `expectXsdValid` (libxml2 en Xerces). Select point en position
object hebben bij 2 punten de regel `SCORE += qti-product(2, qti-map-response-point R)`. De area map
blijft de standaardvorm van ADR 0030 (`upper-bound` 1), en MAXSCORE is 2.

## H-punten (opgelost in deze patch)

- **H1. Punten deden niets bij select point en position object.** *Points for a right answer* in
  Properties stond op 2, maar Try it gaf "Score 1 of 1". Op het Points-blad stond geen veld, alleen
  "per answer, set on the question". De regel voor een area mapping negeerde n, en de area map houdt
  `upper-bound` 1.
  Opgelost, met een aanvulling op ADR 0029 §2:
  - de regel schrijft bij n ≠ 1 `qti-product(float n, map-response-point)` (info§2.11.3.16,
    info§2.11.1.6);
  - de herkenning leest die vorm terug en het maximum is n × de area map;
  - het Points-blad toont het puntenveld ook bij area mapping;
  - bij n = 1 verandert er niets.
  `packages/editor/src/view/scoring.ts` en `apps/web/src/shell/scoring/PointsTab.tsx`. Unittest:
  `packages/editor/test/areaPoints.test.ts` (XSD, herkennen, maximum, engine en opnieuw openen).
- **H2. Het eerste object van position object kreeg geen plaatje als bestand.** Insert maakt Object 1
  zonder plaatje. Properties had alleen het tekstveld *Object picture file or address*, dus de docent
  moest een adres typen. De omweg was *Add object…* (die wel een bestand kiest) en daarna Object 1
  verwijderen. Tot dan stond er "1 error" in de statusbalk.
  Opgelost: Properties van het object heeft *Choose file…*. Het bestand gaat in het pakket, en het
  object krijgt de verhoudingen van het plaatje, hooguit 120 px
  (`apps/web/src/shell/interactionProps/graphicPosition.tsx`, control `graphic.position.objectFile`).
- **H3. Het Points-blad zei bij position object "This item has no questions yet."** De vragen zitten
  per object in de stage, en `findQuestion` zocht alleen op het `response-identifier` van een node.
  Daardoor gingen punten via Properties ook verloren: `expand` gaf de state van de stage niet door
  aan de objecten.
  Opgelost:
  - `findQuestion` vindt de stage van een object (`questionState.ts`);
  - `expand` geeft `scoring` en `points` van de stage door aan elk object (`positionObject.ts`);
  - bij openen leest `itemBridge` de punten van het eerste object terug.
  Keuze: de punten gelden per stage, voor elk object even veel. Unittest in
  `packages/editor/test/graphic/positionObject.test.ts`.

## K-punten

- **K1 (opgelost met H1).** Bij area mapping zei het Points-blad "per answer, set on the question".
  De voettekst zei "Points per answer are set here, under the question". Nu staat er een veld.
- **K2 (opgelost).** Een object dat nog niet geplaatst was, zei "not placed yet" én "not drawn yet".
  Nu zegt de rij het één keer, in het woord van het object (`notDrawnKey` in `panel.ts`).
- **K3 (open).** Bij position object zegt de hint onder het plaatje "Area 1 selected. Arrows move
  it…", terwijl de rij "Object 1" heet. De tekst komt uit het gedeelde canvas (`canvas.ts`). Een
  woord per soort past bij `notDrawnKey`, maar ik heb het niet gedaan: het raakt alle grafische
  typen.
- **K4 (open).** Bij position object biedt het paneel *Try scoring* in Scoring een tekstveld
  "Question 1" met "No answer". Een docent weet niet dat hij daar "410 230" moet typen.
- **K5 (open, keuze voor de lead).** De punten van position object gelden per stage (H3). Bij twee
  objecten op één plaatje kun je ze dus niet verschillend laten tellen. Wil je dat wel, dan moet de
  state per object in de stage komen, en Properties moet het veld bij het gekozen object tonen.

## Verschillen tussen de spelers (Citolab 9.6.2)

De kolom "What happened" vond bij geen van de zes typen een verschil in score, feedback of einde.
Wat de docent wel ziet:

- **P1. Position object geeft geen antwoord.** Het plaatje van het object gaat mee met de muis.
  Maar de stage luistert alleen naar `mousemove` en zet geen respons, dus beide spelers geven 0
  ("Nothing was answered"). In 10.0.0-next.106 werkt het met pointer events en pijltjes, en
  `saveResponse`. Dat heb ik in de broncode van het npm-pakket gelezen, niet gedraaid. Het staat als
  rij onder "Niet indienen: opgelost in 10.0.0-next.106" in `externe-meldingen.md`. De
  regressietest verwacht nu 0. Bij next.106 wordt dat 2.
- **P2 (waarneming).** Graphic associate zet de gebieden met hun linkerbovenhoek op het plaatje en
  toont ze niet. De docent ziet dus niet waar hij moet klikken, en de lijnen lopen tussen de hoeken.
- **P3 (waarneming).** Bij graphic gap match blijft een label na het slepen ook in de voorraad staan.
  P2 en P3 heb ik niet in next.106 gecontroleerd. Ze staan niet in de meldingen.

## Getest

- `packages/editor`: vitest helemaal, 149 bestanden groen (de corpora zijn overgeslagen omdat ze in
  deze worktree niet zijn opgehaald).
- `apps/web`: vitest related voor de gewijzigde bestanden, 82 bestanden groen; tsc 0 (web en editor);
  eslint en prettier schoon.
- e2e (Chromium + WebKit), 214 groen:
  - walkthrough-graphic;
  - graphic-a11y, -gap, -hotspot, -order en -point;
  - scoring, scoring-view, scoring-per-answer en scoring-points-variables;
  - try-it, citolab-preview en citolab-preview-shared.
