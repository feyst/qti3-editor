# Overdracht ontwerper-d

Stand: 2026-12-04. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
1. Stap 6 template-items, variant D afronden (`docs/ontwerpen/06-template-items/brief.md` + `spec-brief.md`).
2. Daarna een derde variant voor stap 9 stimuli: `docs/ontwerpen/09-stimuli-companion/variant-d/`
   (brief + spec-brief in die map, ADR 0015 en 0040), wezenlijk anders dan "koptekst" en "header boven de
   vraag". Niet in andermans variantmappen kijken. Niet committen.

Per variant: `index.html` (gebouwd uit `bron/`), `kaart.md`, `rationale.md`, `bron/README.md`. Echte engine en
regelcatalogus uit `packages/qti-model`, beide validators, Chromium + WebKit, alleen toetsenbord, focus nooit
op body, axe schoon (ook donker en forced colors).

## Klaar
- **Stap 5, variant D "Who sees what"** (`docs/ontwerpen/05-feedback/variant-d/`), eerder opgeleverd.
- **Stap 6, variant D "Draws"** (`docs/ontwerpen/06-template-items/variant-d/`): variabele = samenvoegveld
  (Alt+Shift+F), antwoord als formule bij het antwoordvak, tabel Draws met vijf trekkingen (Lock, Draw again,
  Show, Try it), "shown only when" via één lijstvariabele `SHOWN`, template processing in het Rules-blad
  (Add a rule…, Delete), eigen regels nooit herschreven. `kaart.md`, `rationale.md`, `bron/README.md` staan er.
  Tests: `bron/run6a.mjs` (paden 1, 2, 5, 6), `run6b.mjs` (paden 3, 4, Rules/Variables, eigen regels),
  `run6c.mjs` (donker, forced colors); `bron/test.mjs` draait alles in beide engines + validators.

## Bezig
Zie "Volgende stap"; de laatste stand van de testrun staat in het bericht aan de lead.

## Volgende stap
- Stap 6: `node docs/ontwerpen/06-template-items/variant-d/bron/build.mjs --check` en `bron/test.mjs` moeten
  groen zijn; zo niet, eerst dat herstellen.
- Stap 9 variant D opzetten. Gekozen richting: **"The sharing sheet"** — een kruistabel items × gedeeld
  materiaal (stimuli en companion materials als kolommen, aanvinken = koppelen, Ctrl+D = gelijk trekken) plus
  het item en de stimulus naast elkaar in een gesplitst venster (bewerken met melding "used by n items").
  Plaatsing volgens ADR 0040 (Player decides / Here / Left / Right). Begin met kopie van
  `06-template-items/variant-d/bron/{build.mjs,lib.mjs,test.mjs,shell.html,scripts,src}`.
