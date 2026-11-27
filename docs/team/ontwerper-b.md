# Overdracht ontwerper B

## Opdracht
Ontwerpstap 6 — template-items, variant B. Brief: `docs/ontwerpen/06-template-items/brief.md`;
leidend is `spec-brief.md`. Map: `06-template-items/variant-b/` met `bron/`. Niet committen.

## Klaar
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
- Niets.

## Volgende stap
- Wachten op de lead of de jury (stap 5 en 6).
- **Na een wijziging in stap 6** (`<B>` = `docs/ontwerpen/06-template-items/variant-b/bron`):
  bewerk `bron/*`, niet `index.html`; `sh <B>/build.sh`; `node <B>/paths.mjs chromium|webkit` en
  `node <B>/axe.mjs chromium|webkit`; valideer `$OUT/*.xml` met `spec/tools/validate.mjs` en
  `validate-xerces.mjs`.
- **Wint stap 6 variant B**, dan nog uitwerken: template-block/-inline via *Insert › Show only
  when…*, else-if en exit-template in *Rules › Insert rule*, *Show only when…* op de andere
  keuzesoorten (3a/3b), TPL-02 (*from*/*to* met een naam) testen.
