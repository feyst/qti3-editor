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

## 0b visuele herziening, variant B (ADR 0028): opgeleverd en gerapporteerd
Brief: `docs/ontwerpen/00b-visuele-herziening/brief.md`. Map: `00b-visuele-herziening/variant-b/`.

Richting "Clear desk":
- koele slate-neutralen;
- één signaalblauw accent (#1A5CCF; donker #79A7FF);
- radius 6/10;
- gelaagde schaduw;
- onderstreepte tabs;
- severity als pil (icoon + woord);
- systeemfont; het vel blijft Source Serif.

Klaar:
- `tokens.json`, `overrides.css` en de 13 schermafbeeldingen in `screenshots/`;
- in `bron/`: `build.sh` (draait de ongewijzigde `build-tokens.mjs`, geeft `bron/tokens.css` en
  controleert het contrast), `contrast.mjs` (46 paren, alle OK), `shots.mjs` en `axe.mjs`;
- axe is schoon in licht en donker, in Chromium en WebKit.

Ook klaar: `index.html` (stijlpagina, axe-schoon), `rationale.md` met de contrasttabel en
`bron/README.md` (bouwen, testen, overnemen).

Hoe de app draait:
- bouwen met `pnpm exec vite build --mode e2e --outDir <scratch>/app` in `apps/web`;
- serveren met `python3 -m http.server 4291` in die map;
- `node bron/shots.mjs http://127.0.0.1:4291 <map>` injecteert `tokens.css` + `overrides.css`.

Gevonden bugs in de app (melden aan de lead):
- de shell-grid vult het scherm niet zonder de infobalk;
- de doctab-wrap had geen flex;
- het object-tabje is onleesbaar in forced colors.

Alle drie staan als fix in `overrides.css`.

## 3c
- **Stand:** 3c variant B is af en samen met 0b aan de lead gerapporteerd.
- **Stijl:** de 3c-prototypes gebruiken nog de oude stijl (ADR 0005).

## Klaar
- 3b variant B: tweede geworden (ADR 0027). De bron staat in `3b/variant-b/bron/`.
- 3c variant B "What students hand in, and who scores it" is opgeleverd en gerapporteerd.
  - Bestanden: `index.html`, `kaart.md` en `rationale.md`.
  - In `bron/`: de onderdelen van `index.html`, `build.sh`, `paths.mjs` en `axe.mjs`.
- Testresultaten:
  - 52/52 padcontroles in Chromium en WebKit (na de AUTH-12-correctie);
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
- **Wachten op de jury's van 0b en 3c.** Voor 0b staat in `00b/variant-b/bron/README.md` hoe je
  bouwt en overneemt. Na de keuze in 0b moet de 3c-`base.css` misschien de nieuwe stijl krijgen.
- **Wint 3c variant B,** dan het volgende afwerken:
  - de voorgestelde regel SCORER voorleggen aan de qti-spec-analist;
  - de scoringskeuze ook op extended text toepassen;
  - nieuwe PCI vanuit een module;
  - de omzetknop voor `fallback-configuration` (ADR 0010).
