# Doorloop grafische vragen (ontwerper-b, 24-12-2026)

Opdracht (lead, 24-12): als docent de zes grafische vraagtypen bouwen, elk met een eigen plaatje.
Bij elk type het goede antwoord en de score instellen, exporteren (XSD-geldig) en spelen in Try it
en in de Citolab-kolom. De typen zijn hotspot, graphic gap match, graphic order, graphic associate,
select point en position object.

Basis: c570300 (f3cf3ac met de kandidaat van batch 31). Venster 1280×720, Chromium en WebKit
(Playwright). Elk plaatje is een eigen PNG met gekleurde vlakken waar de gebieden horen. De docent
kiest het met *Choose file…*, zoals hij een foto van zijn schijf kiest. Het script blijft als
regressietest: `apps/web/e2e/walkthrough-graphic.spec.ts`. Sinds het snoeien (gebied 4) is dat de enige e2e
voor grafische vragen: drie tests met elk twee soorten, met de toetsenbordstappen uit de vroegere
`graphic-*.spec.ts`; de eerste (hotspot en volgorde) draait ook in WebKit (`@webkit`).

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
  - de herkenning leest die vorm terug en MAXSCORE = n × het hoogste `mapped-value`, begrensd door `upper-bound`;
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
  - `expand` geeft elk object zijn eigen `scoring` en `points` (`positionObject.ts`);
  - bij openen leest `itemBridge` de punten van elk object terug.
  In ronde 2 zijn de punten per object gekomen (K5). Unittest in
  `packages/editor/test/graphic/positionObject.test.ts`.

## K-punten

- **K1 (opgelost met H1).** Bij area mapping zei het Points-blad "per answer, set on the question".
  De voettekst zei "Points per answer are set here, under the question". Nu staat er een veld.
- **K2 (opgelost).** Een object dat nog niet geplaatst was, zei "not placed yet" én "not drawn yet".
  Nu zegt de rij het één keer, in het woord van het object (`notDrawnKey` in `panel.ts`).
- **K3 (opgelost, ronde 2).** Bij position object zei de hint onder het plaatje "Area 1 selected.
  Arrows move it…", terwijl de rij "Object 1" heet. Het canvas kiest nu bij position object de
  objectwoorden:
  - "Object 1 is not placed yet. Move the pen with the arrow keys and press T, or click where it
    goes.";
  - "Object 1: its correct place is chosen. …";
  - de vrije hint noemt T.
  `word()` in `canvas.ts`, met de sleutels `….object` in `texts-canvas.ts`.
- **K4 (opgelost, ronde 2).** Bij position object en select point bood *Try scoring* alleen een
  tekstveld "Question 1". Nu staat het plaatje eronder: een klik zet het punt in beeldpixels, en bij
  meer plaatsen komt er een punt bij. Het tekstveld blijft voor het toetsenbord. De stage geeft het
  plaatje voor een object (`PointPicture` en `pictureOfPoint` in `TryPanel.tsx`).
- **K5 (opgelost, ronde 2, besluit lead).** Punten per object, niet per stage. Elk
  `qti-position-object-interaction` heeft een eigen respons, dus een eigen manier van scoren en eigen
  punten, zoals elke andere vraag.
  - De state van de stage houdt `objectScoring[rid]` bij.
  - Properties van het gekozen object toont de gewone *Scoring*-keuze en de punten.
  - Onder Properties staat "Points for this picture: 5, the sum over its 2 objects."
  - Het Points-blad heeft een rij per object.
  - Bij openen leest de editor de punten per object terug.
  - `positionObject.ts` (`objectScoringOf`, `withObjectScoring`, `stagePoints`), `itemBridge.ts`,
    `questionState.ts` en `graphicPosition.tsx`.
  - Regressie: twee objecten met 2 en 3 punten geven MAXSCORE 5; in de unittest en in de walk.

## Verschillen tussen de spelers (Citolab 9.6.2)

De kolom "What happened" vond bij geen van de zes typen een verschil in score, feedback of einde.
Wat de docent wel ziet:

Ronde 2 (besluit lead): P1–P3 opnieuw gedraaid in een kale pagina, zonder onze adapter, met 9.6.2 en
10.0.0-next.106 in Chromium en WebKit. Repro: `/home/mark/qti3-work/ontwerper-b/repro-p2/` (`drive.mjs`).

- **P1. Position object geeft geen antwoord (opgelost in next.106).** In 9.6.2 gaat alleen het plaatje
  mee. De stage luistert naar `mousemove` en zet geen respons: in Chromium blijft RESPONSE NULL, en in
  WebKit komt de sleep binnen 60 s niet terug. In next.106 is RESPONSE na hetzelfde slepen "300 300", in
  beide engines. Het staat als rij onder "Niet indienen" in `externe-meldingen.md`. De regressietest
  verwacht nu 0; bij next.106 wordt dat 2.
- **P2. Graphic associate: een rechthoek staat met zijn midden op zijn linkerbovenhoek (nog fout in
  next.106).** Het is niet dezelfde oorzaak als C6: het plaatje is een `img`, en `positionShapes` plaatst
  de gebieden eerst goed. Daarna zet `firstUpdated` `left`/`top` op de eerste twee coördinaten in pixels,
  en de stijl heeft `translate(-50%, -50%)`.
  - Een cirkel staat daardoor goed, maar een rechthoek schuift een halve breedte en hoogte naar
    linksboven, en een veelhoek staat met zijn midden op zijn eerste hoekpunt.
  - Een klik midden in een gebied geeft NULL, in beide versies en beide engines.
  - De gebieden hebben geen rand of vulling.
  - Ook de `next`-branch (fdc606d, 22-12) heeft het nog.
  - `gh search issues` vond geen eerdere melding.
  - Concept C9 (met een XSD-geldig item, libxml2 en Xerces) staat bij de lead voor het artifact met
    meldingen: `/home/mark/qti3-work/ontwerper-b/c9-concept.md`.
  - In onze walk klikt de test op het hotspot-element zelf, en daarom slaagt hij.
- **P3. Graphic gap match: het label blijft na het slepen in de voorraad (opgelost in next.106).** In
  9.6.2 staan "Sunlight" en "Water" na het slepen nog onder het plaatje, ook bij `match-max="1"`. In
  next.106 verhuist het label naar het gebied en is de voorraad leeg, in beide engines. Dit staat als rij
  onder "Niet indienen".

## Getest

Ronde 1:
- `packages/editor`: vitest helemaal, 149 bestanden groen (de corpora zijn overgeslagen omdat ze in
  deze worktree niet zijn opgehaald).
- `apps/web`: vitest related, 82 bestanden groen.
- tsc 0 (web en editor); eslint en prettier schoon.
- e2e 214 groen (Chromium + WebKit).

Ronde 2 (K3–K5, P1–P3):
- `packages/editor`: vitest helemaal, 149 bestanden groen (8971 tests).
- `apps/web`: vitest related, 104 bestanden groen.
- tsc 0 (web en editor); eslint en prettier schoon.
- e2e, Chromium + WebKit:
  - 146 groen: walkthrough-graphic, graphic-gap, -hotspot, -order en -point, try-it, citolab-preview,
    citolab-preview-shared en scoring-per-answer;
  - eerder in deze ronde 102 groen: walkthrough-graphic, graphic-point, graphic-a11y, scoring-view,
    scoring en scoring-points-variables.
- De kale pagina (P1–P3) is gedraaid in Chromium en WebKit.

Snoeien gebied 4 (op ae578a1 + stap1 + grafische delta):
- `graphic-hotspot`, `-order`, `-gap` en `-point.spec.ts` weg (39 tests, ±100 s); hun toetsenbord- en
  muisstappen staan als `test.step` in `walkthrough-graphic` (was 6 tests, ±40 s): nu 3 tests,
  Chromium 18,9 s samen (6,8 + 6,3 + 5,8 s), WebKit alleen de eerste, 12,7 s.
- XML, Properties, rijen en menu's zaten al in vitest; 25 handlinks in `spec/coverage/item.json` en
  `interacties.json` wijzen nu naar vitest of naar de nieuwe walkthrough-titels. Dekking ongewijzigd
  (`report.md` gelijk).
