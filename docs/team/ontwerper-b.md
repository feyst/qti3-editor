# Overdracht ontwerper B

## Opdracht
Ontwerpstap 3c (overige interacties: slider, media, drawing, upload, end attempt, custom, PCI),
variant B, volgens `docs/ontwerpen/03-interactie-editors/brief-3c.md` en `spec-brief.md`
familie 4. Het patroon volgt ADR 0023 (3a) en ADR 0027 (3b). Opleveren in
`docs/ontwerpen/03-interactie-editors/3c/variant-b/`:
- `index.html`;
- `kaart.md`;
- `rationale.md`;
- `bron/`.

Niet committen. Rapporteer aan de lead de richting in drie zinnen.

## Onderbroken (2026-11-26)
De lead gaf voorrang aan ontwerpstap 0b (visuele herziening, ADR 0028), variant B in
`docs/ontwerpen/00b-visuele-herziening/variant-b/`. Na 0b ga ik terug naar 3c.

Stand van 3c op het moment van onderbreken:
- **Inhoudelijk af en getest.**
- **Nog niet gerapporteerd** aan de lead; dat is de eerste stap bij terugkomst.
- **De 3c-varianten gebruiken nog de oude stijl** (ADR 0005). Na de keuze in 0b moet `base.css`
  misschien de nieuwe tokens volgen; overleg dat met de lead.

## Klaar
- 3b variant B: tweede geworden (ADR 0027). De bron staat in `3b/variant-b/bron/`.
- 3c variant B "What students hand in, and who scores it" is opgeleverd, maar nog niet aan de lead
  gerapporteerd.
  - Bestanden: `index.html`, `kaart.md` en `rationale.md`.
  - In `bron/`: de onderdelen van `index.html`, `build.sh`, `paths.mjs` en `axe.mjs`.
- Testresultaten:
  - 51/51 padcontroles in Chromium en WebKit;
  - axe schoon in 12 toestanden, in beide engines;
  - de XML van de drie documenten is XSD-geldig in libxml2 en Xerces.

## Bezig
Niets; er staan geen onafgemaakte bestanden open.

## Volgende stap
- **Na een wijziging**, met als map `docs/ontwerpen/03-interactie-editors/3c/variant-b/bron`:
  - bewerk `bron/*` (niet `index.html` zelf);
  - bouw met `sh .../bron/build.sh`;
  - test met `node .../bron/paths.mjs chromium|webkit` en `node .../bron/axe.mjs chromium|webkit`;
  - valideer de XML in `$OUT` (standaard `<tmpdir>/qti3-3c-variant-b`) met
    `node spec/tools/validate.mjs` en `validate-xerces.mjs`.
- **Wachten op de jury van 3c.** Wint B, dan het volgende afwerken:
  - de voorgestelde regel SCORER voorleggen aan de qti-spec-analist;
  - de scoringskeuze ook op extended text toepassen;
  - nieuwe PCI vanuit een module;
  - de omzetknop voor `fallback-configuration` (ADR 0010).
