# Overdracht ontwerper B

## Opdracht
Ontwerpstap 3b (grafische interacties), variant B, volgens
`docs/ontwerpen/03-interactie-editors/brief-3b.md` en `spec-brief.md` familie 3, met het
3a-patroon uit ADR 0023. Opleveren in `docs/ontwerpen/03-interactie-editors/3b/variant-b/`:
`index.html` (zes paden), `kaart.md` en `rationale.md`. Testen in headless Chromium en WebKit,
ook alleen met het toetsenbord. XML valideren met `spec/tools/validate.mjs`. Niet committen.

## Klaar
- Variant B "Plaat met legenda" is opgeleverd en gerapporteerd aan de lead (2026-11-26):
  - `index.html`;
  - `kaart.md`;
  - `rationale.md`.
- Testresultaten:
  - 56/56 padcontroles in Chromium en WebKit;
  - axe schoon in 9 toestanden;
  - de XML is XSD-geldig in libxml2 en Xerces, ook de varianten met procenten, `picture` en `object`.
- Bronbestanden en tests staan in `3b/variant-b/bron/`:
  - de onderdelen van `index.html`: `head.html`, `base.css` (gekopieerd uit 3a variant-a), `extra.css`, `icons.svg`, `body.html`, `pics.js` en `app.js`;
  - `build.sh`, dat `../index.html` opbouwt;
  - de tests `paths.mjs` en `axe.mjs`.

## Bezig
Niets; er staan geen onafgemaakte bestanden open.

## Volgende stap
- Na een wijziging:
  - bewerk de bestanden in `bron/` (niet `index.html` zelf);
  - bouw met `sh docs/ontwerpen/03-interactie-editors/3b/variant-b/bron/build.sh`;
  - test met `node .../bron/paths.mjs chromium|webkit` en `node .../bron/axe.mjs chromium|webkit`. De uitvoer (screenshots en XML) komt in `$OUT`, standaard `<tmpdir>/qti3-3b-variant-b`;
  - valideer met `node spec/tools/validate.mjs "$OUT"/*.xml` (en `validate-xerces.mjs`).
- Wachten op de jury van 3b. Wint B, dan werk ik B af in `3b/definitief/` met de overnames van de jury, en daarnaast:
  - de voorgestelde regels AREA-LABEL en ORDER-TAB voorleggen aan de qti-spec-analist;
  - de schetsen uitwerken: graphic associate, meerdere objecten op één stage en wisselen naar choice.
