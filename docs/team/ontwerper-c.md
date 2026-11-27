# Overdracht ontwerper-c

Stand: 2026-11-26. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Drie opdrachten van de lead, in deze volgorde; na elke opdracht apart rapporteren, niet committen.
1. **0b visuele herziening, variant C** (voorrang; ADR 0028, brief
   `docs/ontwerpen/00b-visuele-herziening/brief.md`). Op de echte app, opleveren in
   `00b-visuele-herziening/variant-c/`. Bewust eigen richting; richting in drie zinnen rapporteren.
2. **3b afwerken** (variant C won; ADR 0027, `3b/jury.md`) in
   `docs/ontwerpen/03-interactie-editors/3b/definitief/`.
3. **3c variant C** (overige interacties), brief `brief-3c.md`, in `3c/variant-c/` met `bron/`.

## Klaar
- **0b variant C "Inktband"**: compleet in `docs/ontwerpen/00b-visuele-herziening/variant-c/`
  (`tokens.json`, `tokens.css`, `overrides.css`, `index.html`, `rationale.md`, `screenshots/` licht +
  donker + forced colors + `base/`, `bron/` met build-, stijlpagina- en fotoscript). Gerapporteerd
  aan de lead. Twee lay-outfouten in de app gemeld (staan in `rationale.md`).
- 3b/variant-c (prototype, kaart, rationale, bron) — gecommit door de lead.
- **3b/definitief**: compleet (`index.html`, `kaart.md`, `grafisch.md`, `bron/` met zeven testscripts).
  Alle punten van ADR 0027 verwerkt; alle scripts groen in Chromium en WebKit, 0× focus op `body`,
  axe schoon, 11 XML-bestanden geldig in beide validators. Gerapporteerd aan de lead.

- **3c variant C "De zin is het formulier"**: compleet in
  `docs/ontwerpen/03-interactie-editors/3c/variant-c/` (`index.html`, `kaart.md`, `rationale.md`,
  `bron/` met `shell.html`, `app.js`, `build.sh`, `test-paths.mjs`, `test-extra.mjs`). Beide scripts
  groen in Chromium en WebKit; axe schoon; 14 XML-bestanden geldig in beide validators.
  Gerapporteerd aan de lead.

## Bezig
- **3c definitief** (variant C won; ADR 0032, `3c/jury.md`) in
  `docs/ontwerpen/03-interactie-editors/3c/definitief/`. Opleveren: `index.html`, `kaart.md`,
  `overige.md` (bouwspec), `bron/`. Nieuwe stijl: tokens uit `00b-visuele-herziening/definitief/`.
  Stand: **begonnen**; `definitief/bron/` wordt een kopie van `variant-c/bron/` die wordt aangepast.
- Te verwerken (ADR 0032 + jury "Overnemen"/"Herstellen"/"Beslispunten"):
  1. vel niet meer herbouwen maar ter plekke bijwerken (Tab-focus uit een zinsveld);
  2. ADR 0029-vorm: nulzetting, MAXSCORE/`normal-maximum`, template bij één interactie `RESPONSE`;
     regelvorm "bereik" (`qti-and(gte, lte)` + correct-response binnen het bereik);
  3. hint-RP adaptief-veilig (`completionStatus`, SCORE eerst 0); hintknop inline in de tekst met
     popover; maakt het item in één stap adaptief (vinkje, melding, Ctrl+Z);
  4. één scoringskeuze met vier woorden bij alle soorten; melding als een externe score verhuist;
  5. slider: bereik met twee duimen op de slider; hoogstens zes velden per zin;
  6. media: alle `data-qti-media-player-*` (ook `pause-*`);
  7. PCI: controle bij openen, diff-dialoog bij opslaan, status van modulebestanden, instellingen
     met "was …", markup als inerte voorvertoning, ADR 0010-omzetting met bevestiging;
  8. nieuwe stijl (ADR 0031).
- Daarna: tests bijwerken (Chromium + WebKit, alleen toetsenbord), XML in beide validators,
  `kaart.md`, `overige.md`, rapporteren.

## Volgende stap
Zie de lijst onder Bezig; wat af is, wordt hier afgevinkt.
