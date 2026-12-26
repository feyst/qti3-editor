# 0064 — Klassen alleen aanbieden waar de spec ze voor die interactie noemt

Datum: 2026-12-19 · Status: besloten (lead; vastgelegd door spec-analist)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Vraag
De editor biedt klassen uit de gedeelde vocabulaire aan in Properties, bijvoorbeeld onder Layout
classes en Look. Moet hij een klasse ook aanbieden bij een interactie waarvoor de spec haar niet
beschrijft? Een voorbeeld is `qti-writing-orientation-vertical-lr` op een inline choice.

## Spec
- In de XSD is `class` een vrije lijst van tokens (asi `class` op elk body-element). Elke klasse is
  dus XSD-geldig, en een klasse die de spec niet noemt mag in het document staan.
- Vocab §1.2 beschrijft per interactie welke klassen de gedeelde vocabulaire kent. Dat is geen
  verplichting voor een speler: de gids zegt dat de vocabulaire de interoperabiliteit vergroot en
  "does not assume any particular CSS usage" (vocab §1, inleiding; correctie spec-analist 2026-12-23,
  eerder stond hier "moet kennen"). Die beschrijving staat op twee plekken:
  - de tabel "Interaction Classes" aan het begin van §1.2;
  - de subparagrafen per interactie.
  Een klasse die op geen van die twee plekken bij een interactie staat, heeft voor die interactie
  geen beschreven betekenis. Een speler hoeft er dan niets mee te doen.
- Er staan verschillen tussen de tabel en de subparagrafen. Zo staan de `qti-writing-orientation-*`
  klassen niet in de tabel, maar wel in §1.2.1.9, §1.2.2.3, §1.2.3.4 en §1.2.7.3.

## Besluit
1. Properties biedt bij een interactie alleen klassen aan die vocab §1.2 voor die interactie noemt.
   De bron is de tabel of de subparagraaf van die interactie; een vermelding op één van de twee
   plekken is genoeg.
2. Een klasse die de spec voor die interactie niet noemt maar wel in een ingelezen document staat,
   blijft ongewijzigd in `@class` staan als vrije klasse. De editor biedt haar niet aan als keuze
   en haalt haar niet weg.
3. De matrix krijgt een eigen rij `vocab:<token>[<element>]` wanneer de spec een klasse bij een
   tweede interactie opnieuw beschrijft (spec/tools/generate-inventory.mjs, VOCAB_CONTEXTS).

## Gevolgen (stand 87bca3a)
Ik heb alle aangeboden klassen per interactie vergeleken met vocab §1.2. Twee plekken wijken af;
model-dev haalt ze weg:
- **inline choice:** de keuze Vertical writing biedt ook `vertical-lr` aan, maar §1.2.7.3 noemt alleen
  `qti-writing-orientation-vertical-rl` (packages/editor/src/page/interactionClasses.ts).
- **Look op vier grafische vragen:** `qti-selections-dark`, `qti-selections-light` en
  `qti-unselected-hidden` worden aangeboden op graphic associate, select point, position object en
  graphic order. §1.2.5 en §1.2.10, en de tabel, noemen ze alleen voor hotspot en graphic gap match.
  Hottext heeft alleen `qti-unselected-hidden` (§1.2.6.3).

Deze klassen bleken wel te kloppen, omdat de tabel ze noemt:
- `qti-orientation-*` op order;
- `qti-input-width-40` op text entry en inline choice;
- `qti-gap-placement` op gap match.

De spec definieert `qti-gap-placement` wel nergens. Die twijfel staat in spec/tools/vocab.mjs
(DOUBTS).
