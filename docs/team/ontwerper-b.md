# Overdracht ontwerper B

## Opdracht (nu): ontwerpstap 5 — feedback, variant B
Brief: `docs/ontwerpen/05-feedback/brief.md`; leidend is `spec-brief.md` in dezelfde map. Lees ook
ADR 0014, 0029 (§2a hints, §4 volgorde), 0033 (item-sessie), 0034 (scoring-werkmap) en 0031 (stijl).

Opleveren in `05-feedback/variant-b/`:
- `index.html` met de zes paden;
- `kaart.md`;
- `rationale.md`;
- `bron/`.

Niet committen. Rapporteer aan de lead de richting in drie zinnen.

Gekozen richting "Feedback met een wanneer-zin":
- **Waar feedback staat.** Elk feedbackobject staat waar het verschijnt. Het tabje is een kiesbare
  zin: "Shown when [the answer to question 1 is wrong]". De opties zijn goed, fout (incl. leeg),
  dit antwoord, score ≥ n, na de hint, en eigen.
- **Wat de editor maakt.** Per keuze maakt de editor outcome, regel en blok in één keer:
  - FEEDBACK `multiple`: `Q1_RIGHT`, `Q1_WRONG`, `SCORE_AT_LEAST_n`, `HINT_<H>`;
  - `FB_<rid>` = de gekozen keuze, voor feedback per antwoord.
- **Modal feedback.** Staat onderaan het vel in de sectie "After submitting", als eindnoten in Word.
- **Rules-tab.** Toont een groep *Feedback*. Bij eigen regels blijft die groep beheerd zolang hij
  herkenbaar is.
- **Adaptief.** Feedback alleen bij een echte inzending, en eerst "forget last attempt's feedback
  (hints stay)", omdat FEEDBACK niet wordt teruggezet. Bijdrage aan de herkenningsvorm van stap 5.
- **Voorbeeld.** Show-standen en Try it draaien de echte item-sessie (`createItemSession`) en tonen
  wat zichtbaar is. Er komt een lijst *All feedback* met springen.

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
Niets. Stap 5 variant B is af en aan de lead gerapporteerd (2026-11-27).
- Bestanden: `05-feedback/variant-b/index.html`, `kaart.md`, `rationale.md` en `bron/` (met
  `README.md`).
- Getest:
  - 32/32 in Chromium en WebKit;
  - axe schoon in 9 toestanden;
  - XML geldig in libxml2 en Xerces;
  - de regelcatalogus geeft geen meldingen.

## Volgende stap
- **Na een wijziging**, met als map `docs/ontwerpen/03-interactie-editors/3c/variant-b/bron`:
  - bewerk `bron/*` (niet `index.html` zelf);
  - bouw met `sh .../bron/build.sh`;
  - test met `node .../bron/paths.mjs chromium|webkit` en `node .../bron/axe.mjs chromium|webkit`;
  - valideer de XML in `$OUT` (standaard `<tmpdir>/qti3-3c-variant-b`) met
    `node spec/tools/validate.mjs` en `validate-xerces.mjs`.
- **Wachten op de jury van stap 5.** Voorstel: de herkenningsvorm van de feedbackgroep (zie de
  kaart, tabel *When*) als invulling van ADR 0029 §4 "feedbackherkenning".
- (Oud) **Stap 4 is besloten** (ADR 0034). Voorstellen voor model-dev en de spec-analist staan in
  `04-scoring/variant-b/rationale.md`: ADR 0029-vormen "punten n" en "marge", lookup na de
  standaardvorm, en een trace-callback in de engine.
- **(Oud) 0b en 3c zijn besloten** (ADR 0031, 0032). Voor 0b staat in `00b/variant-b/bron/README.md` hoe je
  bouwt en overneemt. Na de keuze in 0b moet de 3c-`base.css` misschien de nieuwe stijl krijgen.
- **Wint 3c variant B,** dan het volgende afwerken:
  - de voorgestelde regel SCORER voorleggen aan de qti-spec-analist;
  - de scoringskeuze ook op extended text toepassen;
  - nieuwe PCI vanuit een module;
  - de omzetknop voor `fallback-configuration` (ADR 0010).
