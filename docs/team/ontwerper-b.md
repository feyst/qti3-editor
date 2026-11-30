# Overdracht ontwerper B

## Opdracht
Ontwerpstap 9 — stimuli en companion materials over items heen, variant B. Brief:
`docs/ontwerpen/09-stimuli-companion/brief.md`; leidend is `spec-brief.md`. Niet in andere varianten kijken.
Map: `09-stimuli-companion/variant-b/` met `bron/`. XML XSD-geldig met beide validators; engine en
validatie uit `packages/qti-model`. Niet committen; melden aan de lead.

## Klaar
- **Stap 7 variant B "Controleren, zoals in Word"**: opgeleverd en gecommit; jury loopt.
  - `index.html`, `kaart.md`, `rationale.md`; `bron/` met `README.md`, `paths.mjs`, `axe.mjs`.
  - Tests: 41 controles 0 fouten in Chromium en WebKit; axe schoon in 16 toestanden, licht en donker;
    XML XSD-geldig in libxml2 en Xerces; regelcatalogus: ALT-01 op de beginstand, CAT-03-warning op losse items.
  - Bevindingen: regel "taal ontbreekt" bestaat niet (voorstel); suppress-tts op een span rond math.
- **Stap 8 variant B "De toets als overzicht"**: opgeleverd, gecommit; bevindingen 1–2 bij de spec-analist.
  - `index.html`, `kaart.md`, `rationale.md`; `bron/` met `README.md`, `paths.mjs`, `axe.mjs`.
  - Tests: 53 controles 0 fouten in Chromium en WebKit; axe schoon in 13 toestanden, licht en donker;
    XML XSD-geldig in libxml2 en Xerces; regelcatalogus: alleen TEST-08 op de lege beginstand.
  - Bevindingen: overgeslagen vragen tellen mee in OUTCOME_MAXIMUM (vraag voor de spec-analist);
    sprong op punten in een simultaan part (voorstel-warning); voorstel `createTestSession` voor model-dev.
- **Stap 6 variant B "Velden, zoals in Word"**: opgeleverd en gerapporteerd aan de lead.
  - `index.html`, `kaart.md` (elk element, klikbaar of ontwerp), `rationale.md`.
  - `bron/`: onderdelen van `index.html`, `build.sh`, `build-engine.mjs`, `engine-entry.ts`,
    `paths.mjs`, `axe.mjs`, `README.md`.
  - Tests: 33 padcontroles 0 fouten in Chromium en WebKit; axe schoon in 9 toestanden, licht en
    donker, beide engines; XML van 4 toestanden XSD-geldig in libxml2 en Xerces.
  - Bevinding voor de spec-analist: AUTH-02 (lege keuze) slaat onterecht aan op een keuze met alleen
    een `qti-printed-variable`.
- Stap 5 variant B: opgeleverd; wacht op de jury. Voorstel: de herkenningsvorm van de feedbackgroep
  als invulling van ADR 0029 §4.
- Eerdere stappen: 3b (ADR 0027), 3c (ADR 0032), 0b (ADR 0028/0031), 4 (ADR 0034) zijn besloten.

## Bezig
- Stap 9: begonnen. Richting "Gedeelde tekst als koptekst in Word": de stimulus staat grijs in het
  item en wordt bewerkt zoals een koptekst (Enter/dubbelklik, balk "Shared text · used by 4
  questions", waarschuwing vóór de eerste wijziging); "Make shared text" op geselecteerde blokken
  (zoals Quick Parts); materialen voor een selectie met "Different" zoals Word bij gemengde opmaak;
  problemen uit `validatePackage` met een oplossing.

## Volgende stap
- Wachten op de lead of de jury (stap 5, 6, 7 en 8).
- **Na een wijziging in stap 7**: `sh <B>/build.sh`, dan `paths.mjs` en `axe.mjs` in beide engines, met `<B>` = `docs/ontwerpen/07-toegankelijkheid/variant-b/bron`.
- **Na een wijziging in stap 8**: als bij stap 6, met `<B>` = `docs/ontwerpen/08-toets-samensteller/variant-b/bron`.
- **Na een wijziging in stap 6** (`<B>` = `docs/ontwerpen/06-template-items/variant-b/bron`):
  bewerk `bron/*`, niet `index.html`; `sh <B>/build.sh`; `node <B>/paths.mjs chromium|webkit` en
  `node <B>/axe.mjs chromium|webkit`; valideer `$OUT/*.xml` met `spec/tools/validate.mjs` en
  `validate-xerces.mjs`.
- **Wint stap 6 variant B**, dan nog uitwerken: template-block/-inline via *Insert › Show only
  when…*, else-if en exit-template in *Rules › Insert rule*, *Show only when…* op de andere
  keuzesoorten (3a/3b), TPL-02 (*from*/*to* met een naam) testen.
