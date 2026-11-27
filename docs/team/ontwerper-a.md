# Overdracht ontwerper-a

Stand: 2026-11-27. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Ontwerpstap **7, toegankelijkheid en catalogus**, als variant A in `docs/ontwerpen/07-toegankelijkheid/variant-a/`
(met `bron/`), volgens `07-toegankelijkheid/brief.md` en `spec-brief.md`. Stijl ADR 0031. Niet committen; andere
varianten niet bekijken; richting rapporteren. Klaar en gerapporteerd.

## Klaar
- Stap 4 definitief opgeleverd en gerapporteerd.
- Stap 7 variant A **"Review, as in Word"**: `index.html`, `kaart.md`, `rationale.md`, `media/` (wave.svg,
  beaufort.svg, sign-p1.webm), `bron/` (shell, app.js, samples/wind.xml, make-media.mjs, build.mjs `--check`,
  lib, run7a–d, test, README).
  - Review-groep (Alternative… Alt+F2, Glossary…, Translate word…, Pronunciation…, Do not read aloud…, Read aloud
    Ctrl+Alt+Space, Check accessibility, Preview as a student), Find (Ctrl+F) voor selectie met toetsenbord;
  - alternatieven als ballonnen in de kantlijn met filter "Show only"; Accessibility-tab per element;
  - check als in Word (fouten/waarschuwingen/tips met acties, statusbalk, F8); studentpreview met profiel en
    "What changes for this student".
- Tests: `test.mjs` groen in Chromium en WebKit (48 controles, 20 axe-staten per engine, ook donker en forced
  colors); 6 XML geldig in libxml2 en Xerces; `build.mjs --check` slaagt.

## Bezig
Niets onaf.

## Volgende stap
Wachten op de jury van stap 7 of een nieuwe opdracht van de lead.
