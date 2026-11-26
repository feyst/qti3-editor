# Brief ontwerpstap 3c — overige interacties

## Uitgangspunten
- **Patroon: ADR 0023** (3a, `definitief/` + `interacties.md`) en voor beeld/tekenen **ADR 0027**
  (3b, `3b/definitief/` zodra er). Volg anatomie, sleutel, Properties-indeling en Try it; wijk alleen
  af waar het moet en zeg waarom.
- Stijl, schil, vlak, opslaan, spec-keuzes zoals in `brief.md`. Schermlezermodel: vlak.md §5 (C voor
  complexe objecten zoals PCI en media).
- **`spec-brief.md`, familie 4, is leidend** voor volledigheid. Regels in `docs/validatieregels.md`
  (o.a. AUTH-01/11, MINMAX, BIND).

## Interacties
slider · media · drawing · upload · end attempt · custom · portable custom interaction (PCI).

## Wat dit ontwerp moet regelen
1. **Slider:** bereik, stap, step-label, orientation, reverse; juiste waarde of bereik (raakt stap 4);
   niet-negatieve grenzen (ADR 0011).
2. **Media:** audio/video kiezen uit het pakket, tracks/ondertitels, autostart, min-/max-plays, loop;
   wat het als antwoord oplevert (aantal keer afgespeeld).
3. **Drawing:** achtergrond (ALT-01), wat de kandidaat oplevert (file), geen automatische scoring;
   rubric/external scoring als deur naar stap 4.
4. **Upload:** toegestane typen (`type`), wat de kandidaat oplevert, external scoring.
5. **End attempt:** knoptekst, `count-attempt` (ADR 0011: "Counts as an attempt"), relatie met
   adaptieve items en feedback (deur naar stap 5).
6. **Custom en PCI:** module kiezen/koppelen (interaction-modules, primary/secondary-configuration,
   ADR 0010), markup, properties/config als data-*, template- en context-variabelen; hoe ziet een
   docent een PCI die de editor niet kan renderen? Lossless bewaren is de ondergrens.
7. **Externe scoring:** hoe maakt de auteur duidelijk dat iets door een mens of extern systeem wordt
   beoordeeld (`external-scored`, rubric) — samenhangend over drawing, upload, extended text.

## Opleveren (in `3c/variant-<x>/`, met `bron/` voor bouw- en testscripts)
- `index.html`: paden: (1) slider 0–100 stap 5 met juiste waarde; (2) audio met max-plays 2 en
  ondertitel; (3) drawing op een plattegrond, extern beoordeeld; (4) upload van een PDF;
  (5) end attempt "Show hint" in een adaptief item; (6) een bestaande PCI openen, configuratie
  wijzigen en opslaan zonder verlies.
- `kaart.md`, `rationale.md`.
