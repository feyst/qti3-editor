# Overdracht ontwerper B

## Opdracht
Ontwerpstap 3b (grafische interacties), variant B, volgens
`docs/ontwerpen/03-interactie-editors/brief-3b.md` en `spec-brief.md` familie 3, met het
3a-patroon uit ADR 0023. Opleveren in `docs/ontwerpen/03-interactie-editors/3b/variant-b/`:
`index.html` (zes paden), `kaart.md` en `rationale.md`. Getest in headless Chromium en WebKit,
ook alleen met het toetsenbord. XML gevalideerd met `spec/tools/validate.mjs`. Niet committen.

## Klaar
- Variant B "Plaat met legenda" is opgeleverd en aan de lead gerapporteerd (2026-11-26):
  - `index.html`;
  - `kaart.md`;
  - `rationale.md`.
- Tests:
  - 56/56 padcontroles in Chromium en WebKit;
  - axe schoon in 9 toestanden;
  - XML XSD-geldig in libxml2 en Xerces, ook de varianten met procenten, `picture` en `object`.

## Bezig
Niets. Er staan geen onafgemaakte bestanden open.

Bronbestanden staan in de scratchpad, onder
`/tmp/claude-1000/-home-mark-projects-qti3-editor/4a579016-c93a-45e6-9708-7699264f6a40/scratchpad/ontwerper-b/`:
- de delen van `index.html`: `head.html`, `base.css` (uit 3a variant-a), `extra.css`, `icons.svg`, `body.html`, `pics.js` en `app.js`;
- `build.sh`, dat ze samenvoegt tot `index.html`;
- de tests: `paths.mjs <chromium|webkit>` en `axe.mjs`.

De scratchpad kan verdwijnen. `index.html` zelf is dan de bron: het script staat inline in het bestand.

## Volgende stap
- Wachten op de jury van 3b.
- Wint B, dan werk ik B af tot `3b/definitief/` met de overnames die de jury aanwijst. Daarnaast:
  - de voorgestelde regels AREA-LABEL en ORDER-TAB voorleggen aan de qti-spec-analist;
  - de schetsen uitwerken: graphic associate, meerdere objecten op één stage, wisselen naar choice.
