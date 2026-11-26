# Overdracht ontwerper-a

Stand: 2026-11-26. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
**0b definitief** (ADR 0031: mijn variant won) in `docs/ontwerpen/00b-visuele-herziening/definitief/`:
tokens met alle overnames, minimale overrides met doelregel, schermafbeeldingen in Chromium en WebKit
(licht, donker, forced colors), overnameinstructie. Vel blijft Source Serif 4. Klaar, gerapporteerd.

Eerdere opdrachten, allebei klaar:
1. Ontwerpstap **0b** (visuele herziening, ADR 0028) als variant A op de echte app.
2. Ontwerpstap **3c** (slider, media, drawing, upload, end attempt, custom, PCI) als variant A,
   binnen ADR 0023 en 0027; brief `brief-3c.md`, `spec-brief.md` familie 4.
Niet committen; niet in varianten B/C kijken; richting in drie zinnen rapporteren.

## Klaar
- 3a definitief en 3b variant A, met `bron/` (gecommit door de lead).
- **0b variant A "De Office-familie"** in `docs/ontwerpen/00b-visuele-herziening/variant-a/`:
  - `tokens.json` (bron), `overrides.css`, `index.html` (stijlpagina, gegenereerd),
    `rationale.md` met contrasttabel, `screenshots/` (13), en `bron/` (ongewijzigde
    `build-tokens.mjs`, `contrast.mjs`, `capture.mjs`, `build-stylepage.mjs`, README);
  - contrast 47/47; axe schoon op alle 13 app-schermen en op de stijlpagina; gerapporteerd.
- **3c variant A "Elk object zegt wat de editor weet"** in
  `docs/ontwerpen/03-interactie-editors/3c/variant-a/`:
  - `index.html`, `kaart.md`, `rationale.md`, `media/` (plattegrond, geluid, twee ondertitels);
  - `bron/`: `shell.html`, `app.js`, `pizza-shading.xml`, `build.mjs` (`--check`), `lib.mjs`
    (met `canonical()`, C14N), `run3c.mjs` (zes paden + lossless), `run3c-extra.mjs`
    (elke zeldzame optie in de XML), `test.mjs`, README.
  - Eindrun `node bron/test.mjs`: 4 runs groen in Chromium en WebKit; 16 XML geldig in libxml2
    en Xerces; 0× focus op body; axe schoon; MISSING 0.
  - De twee eerdere bevindingen zijn opgelost:
    - Enter in een dialoog drukt nu de standaardknop in.
    - Focus op body na een gewijzigde waarde in Properties: `change` komt vóór `focusout`. Daarom
      onthoudt `S.inProps` het laatst gefocuste veld via `focusin`, en bouwt het paneel niet
      opnieuw op bij PCI-waardewijzigingen.
  - Verder opgelost:
    - de dubbele XML-declaratie;
    - een ongeldig teken in de alinea met de hintknop;
    - een negatieve slidergrens wordt nu geweigerd;
    - de PCI-velden zijn breder gemaakt.
  - Lossless wordt nu vergeleken met C14N (de maat van `packages/conformance`). Byte-gelijkheid
    haalt XMLSerializer niet: attributen komen op één regel en `<x></x>` wordt `<x/>`. Dat staat
    eerlijk in de rationale.
  - Gerapporteerd aan de lead.

- **0b definitief**: `tokens.json` (koele tint 220°, controls 26, werkbalk 38, bar 2, radius 6/10,
  weight-medium 500, weight-semibold 600), `overrides.css` (per blok de regel in `shell.css`/`app.css`;
  zonder de al door frontend opgeloste layout- en velfouten), `overname.md`, `screenshots/` (32),
  `bron/` (build-tokens ongewijzigd, contrast.mjs, capture.mjs, README). Contrast 47/47; axe schoon
  op 32/32 schermen, ook de WebKit-meldingen (objecttabje en standaardknop) zijn weg.

## Bezig
Niets onaf.

## Volgende stap
Wachten op de jury's van 0b en 3c. Wint A in 3c: afwerken in `3c/definitief/` met de overnames
uit B en C, en een bouwspec zoals `definitief/interacties.md`. Bij de overname van 0b door frontend: vragen beantwoorden (zie `definitief/overname.md`).
