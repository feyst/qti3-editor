# Brief ontwerpstap 8 — toets-samensteller

## Uitgangspunten
- Stijl ADR 0031; schil ADR 0012 (documenttabs; het menu Item wordt Test zodra een toets actief is;
  pakketpaneel met filter); scoring-werkmap **ADR 0034** (outcome processing op toetsniveau gebruikt
  dezelfde Rules-werkmap en formulenotatie, met de toetsexpressies uit groep F).
- Spec-keuzes: **ADR 0015** (item-ref-identifier; lege sectie is een fout, TEST-08; adaptieve selectie
  alleen lezen/bewaren/bewerkbaar; companion materials op toetsniveau via een hulpfunctie die ze naar
  elk item schrijft), **ADR 0021** (number-*/outcome-min/-max/weights), ADR 0029 (SCORE/MAXSCORE en
  normal-maximum per item voor normalisatie), ADR 0033 (item-sessie, max-attempts).
- Engine: `createTestEnvironment` en `runOutcomeProcessing` uit `packages/qti-model` bestaan al;
  gebruik ze voor elke voorbeeldberekening — geen eigen rekenaar.
- **`spec-brief.md` in deze map is leidend** (test parts, secties, selectie/ordening, pre-conditions,
  branch rules, tijd, item session control, item-refs met weights/variable-mapping/template-defaults/
  categorieën, outcome processing, test feedback, rubric blocks).

## Wat het ontwerp moet regelen
1. **Een toets samenstellen** uit items in het pakket: toevoegen, ordenen, groeperen in secties
   (genest), test parts; slepen én volledig met het toetsenbord.
2. **Regels per niveau** (toets, test part, sectie, item-ref) zonder verwarring over welk niveau wat
   bepaalt: navigatie/indiening, selectie ("kies 3 van deze 5"), volgorde/husselen, tijdslimieten,
   item session control (pogingen, feedback tonen, review, skippen, validate), met overerving zichtbaar.
3. **Vertakkingen en voorwaarden:** pre-conditions en branch rules in gewone taal, met de formule-
   werkmap daaronder; zichtbaar als pad door de toets.
4. **Toetsscore:** standaard "som van alle SCORE's" en "percentage", met gewichten en categorieën;
   daaronder outcome processing in de werkmap (groep F-expressies), test feedback.
5. **Voorbeeld en controle:** een toetsverloop simuleren (welke items bij welke selectie/branch, met
   een seed), en de toetsscore narekenen met de engine; TEST-regels in de problemenlijst.
6. **Schaal:** een toets met 60 items in 6 secties moet overzichtelijk blijven.

## Opleveren (in `variant-<x>/`, met `bron/`)
- `index.html`, paden: (1) toets van 8 items in 2 secties, lineair, één test part; (2) sectie B: "kies
  3 van 5, gehusseld"; (3) tijdslimiet 30 min op de toets en max 2 pogingen per item in sectie A;
  (4) branch rule: "als SCORE sectie A < 3, sla sectie B over"; (5) toetsscore als percentage met
  gewicht 2 op één item, en test feedback bij ≥ 70%; (6) verloop simuleren met seed en de score zien.
- `kaart.md`, `rationale.md`.
