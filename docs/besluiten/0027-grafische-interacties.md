# 0027 — Grafische interacties (ontwerpstap 3b)

Datum: 2026-11-26 · Status: besloten (team, op advies van de jury)

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Drie varianten, blind beoordeeld met spec-oordeel (`docs/ontwerpen/03-interactie-editors/3b/jury.md`):
C "Eén pen, geen gereedschap" 58/75, B "Plaat met legenda" 55, A "Het plaatje met een gebiedenlijst" 52.

## Keuze
Variant C, binnen het patroon van ADR 0023 en schermlezermodel C (vlak.md §5).

Overnemen uit A: AUTH-10 live melden; plaatjesdialoog zonder "decoratief" (een interactieplaatje
heeft altijd een beschrijving, ALT-01); `upper-bound` op area mapping; leesvolgorde als instelling
onder Accessibility; de rasteropbouw.
Overnemen uit B: de auteur zet het juiste punt bij select point/position object; model C als
bouwcontract; toetsen 1–9 en T; Snap/Zoom; teller "n of n described" (AUTH-09).
Herstellen in C: AUTH-10 en een vaste sortering; één role=status; menu ↓/Home/End; de eerste sleep
tekent; serializerfouten (`match-group`, `template-identifier`/`show-hide` schrijven; geen `label`
zonder `tool-name`, LABEL-01).

## Beslispunten
1. **Graphic order:** sleutel = rijvolgorde op het vel (3a); XML in leesvolgorde met de sleutel
   apart. Bij gelijkheid AUTH-10 live, herstelactie "Mix the order".
2. **Graphic gap match:** `match-max` 1 op gebieden en keuzes; `max-associations` altijd expliciet =
   som van `match-max` van de gebieden, of 0 (ADR 0026, correctie).
3. **Tekenen:** de pen zonder standen — slepen = rechthoek, aantal punten bepaalt de vorm; vormknop in
   de goot, letters als versneller. Geen gebied dat in het midden verschijnt, behalve de plaatshouder
   van een nieuwe vraag.
4. **Select point / position object:** de auteur zet het juiste punt (`qti-correct-response`) met een
   cirkel als acceptatiegebied (area mapping); het punt ligt binnen het hoogst scorende gebied
   (point-in-polygon), hoogstens `max-choices` punten. Stap 4 voegt alleen waarden toe en gebruikt
   dezelfde tekencomponent.
5. **Schalen:** standaard mee, uit te zetten, met melding; correct-response-punten en area-map-entries
   schalen mee; procent-coördinaten blijven; proporties standaard vast; vrij schalen maakt van een
   cirkel een veelhoek, geen ellips.
