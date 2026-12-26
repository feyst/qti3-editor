# 0031 — Moderne stijl (ontwerpstap 0b)

Datum: 2026-11-26 · Status: besloten (team, op advies van de jury; opdracht ADR 0028)

Audit 2026-12-26 (66da0455): geldt; vervangt kleur, typografie, vormen en diepte van ADR 0005. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Drie varianten, op de echte app beoordeeld (`docs/ontwerpen/00b-visuele-herziening/jury.md`):
A "De Office-familie" 64/75, C "Inktband" 62, B "Clear desk" 59.

## Keuze
Variant A: aansluiting bij de Microsoft 365-familie (Fluent 2) — koele neutralen, één Word-blauw
`#0F6CBD` (donker `#479EF5`), focus als zwart/witte ring (altijd anders dan de blauwe selectie),
radius en zachte tweelaagse schaduw alleen op wat zweeft. Vervangt kleur, schiltypografie, vormen en
diepte van ADR 0005; de principes van ADR 0005 blijven.

Overnemen uit C: randloze iconknoppen in de werkbalk, gewicht 500, controls 26 px en werkbalk 38 px,
uitgeschakelde iconknoppen alleen gedempt, koel getinte neutralen (één tint ≈220°).
Overnemen uit B: de radiusschaal.
Herstellen: forced-colors-melding op het objecttabje in WebKit; `tokens.test.ts` bijwerken.

## Beslispunten
1. **Font van het vel:** naar schreefloos — zelf gehoste Source Sans 3 (OFL), niet het systeemfont —
   maar pas omzetten wanneer de pariteitstest vel ↔ preview (ADR 0002 §8) groen is. Tot dan blijft
   Source Serif 4.
2. **Randen:** knoppen en velden houden ≥ 3:1 (de Fluent-onderrand volstaat). Tegels op Start mogen
   een zachte rand, mits hover en focus ≥ 3:1 geven en een uitgeschakelde tegel meer is dan alleen
   gedempt.
3. **Donkere band bovenaan:** niet overnemen (verdwijnt in donker, botst met het macOS-systeemmenu).
