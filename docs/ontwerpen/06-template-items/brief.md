# Brief ontwerpstap 6 — template-items (variabele vragen)

## Uitgangspunten
- Stijl ADR 0031; schil ADR 0012; vlak ADR 0019; interacties ADR 0023/0027/0032; scoring **ADR 0034**
  (werkmap Points · Variables · Rules, treegrid met formules, Evaluate formula, score-tester met de
  RP-engine en een trace-callback); ADR 0029 (standaard-RP).
- Spec-keuzes: **ADR 0014** (preview: "Draw again" / "Lock values"; constraint max. 100 pogingen;
  `param-variable` instelbaar maar niet in het gewone pad), ADR 0021 (template-variabele zonder default
  blijft NULL), ADR 0033 (templatewaarden blijven vast over pogingen).
- **`spec-brief.md` in deze map is leidend** (templatedeclaraties, template processing incl.
  template-constraint, set-default-value, set-correct-response, templatewaarden in de inhoud:
  printed-variable, template-block/-inline, template-identifier/show-hide op keuzes, PCI/test).

## Wat het ontwerp moet regelen
1. **Een variabele vraag maken in gewone taal:** "maak 'a' een willekeurig geheel getal van 2 t/m 9",
   "het antwoord is a × b" — zonder dat een docent eerst de expressietaal leert. Daaronder de volledige
   template processing in dezelfde Rules-werkmap als stap 4 (geen tweede regel-editor).
2. **Waarden in de tekst:** printed-variable invoegen op het vel (met format, base, index, delimiter,
   field, mapping-indicator, power-form), template-block/-inline, en keuzes die alleen bij een bepaalde
   waarde verschijnen (template-identifier/show-hide).
3. **Juist antwoord en defaults die meebewegen:** set-correct-response en set-default-value; de sleutel
   van een interactie (3a/3b/3c) als formule over templatevariabelen.
4. **Voorwaarden (template-constraint):** "a ≠ b", "a + b < 20", met de melding bij 100 mislukte
   pogingen (ADR 0014).
5. **Voorbeeldweergave:** meerdere trekkingen naast elkaar, "Draw again", "Lock values", en Show/Try it
   per trekking (RP-engine + item-sessie, seed vastleggen).
6. **Grenzen met andere stappen:** template-defaults en variable-mapping op toetsniveau zijn stap 8;
   templatewaarden in PCI zijn een verwijzing naar 3c.

## Opleveren (in `variant-<x>/`, met `bron/`)
- `index.html`, paden: (1) "Wat is a × b?" met a, b willekeurig 2–9 en het juiste antwoord als
  formule; (2) constraint a ≠ b; (3) printed-variable met 2 decimalen in de tekst; (4) een keuze die
  alleen verschijnt als a even is; (5) vijf trekkingen naast elkaar en één vastzetten; (6) Try it op
  een trekking met de score.
- `kaart.md`, `rationale.md`.
