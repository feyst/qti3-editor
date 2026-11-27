# Brief ontwerpstap 5 — feedback

## Uitgangspunten
- Stijl ADR 0031; schil ADR 0012; vlak ADR 0019 (feedback-block/-inline zijn al objecten op het vel,
  met tabje "shown when …" en Show-standen); interacties ADR 0023/0027/0032; scoring **ADR 0034**
  (werkmap Points · Variables · Rules) en **ADR 0029** (standaardvorm; feedback-regels staan ná de
  scoring en lookups; adaptief alleen via hintknoppen in de standaardvorm, anders eigen regels).
- Spec-keuzes: **ADR 0014** (feedback per keuze via een herkenbare outcome-regelvorm; template wordt
  zichtbaar omgezet bij het toevoegen van feedback), ADR 0033 (item-sessie).
- **`spec-brief.md` in deze map is leidend** (mechanisme, de vijf elementen, feedback per keuze,
  adaptieve items, valkuilen, regels FB-01 e.a.).

## Wat het ontwerp moet regelen
1. **Feedback toevoegen in gewone taal:** "bij goed / bij fout / bij dit antwoord / bij deze score /
   na een hint" — de editor maakt de outcome (FEEDBACK of eigen), de regel (ADR 0014-vorm) en het
   blok, en herkent die vorm bij openen. Nooit dat een docent een identifier moet typen.
2. **Soorten:** modal (na inzending), block en inline (in de tekst), test-feedback (verwijzing naar
   stap 8); `show-hide` en `outcome-identifier`/`identifier` volledig instelbaar in Properties.
3. **Samenhang met scoring:** de feedbackregels als deel van de werkmap (Rules-tab toont ze als een
   eigen groep), en wat er gebeurt bij de overstap naar eigen regels (ADR 0029/0034).
4. **Voorbeeldweergave:** in Show-standen en Try it/Preview zien welke feedback bij welk antwoord
   verschijnt; gebruikt de RP-engine en de item-sessie (adaptief, meerdere pogingen).
5. **Adaptieve feedback:** hints (bestaand, ADR 0029 §2a) en daarbuiten: wat kan de standaardlaag nog,
   wanneer word je naar eigen regels gestuurd, en hoe ziet een docent dat.
6. **Toegankelijkheid:** feedback als live region voor de kandidaat waar de spec dat vraagt; voor de
   auteur een lijst "alle feedback in dit item" met springen.

## Opleveren (in `variant-<x>/`, met `bron/`)
- `index.html`, paden: (1) meerkeuze met feedback bij goed en bij fout (modal); (2) per-antwoord-
  feedback inline bij drie keuzes; (3) feedback bij score ≥ 2 in een item met twee vragen;
  (4) hint + feedback "na een hint" in een adaptief item; (5) item met eigen regels: feedbackregel
  toevoegen in de Rules-tab; (6) Show-standen/Try it tonen de juiste feedback per antwoord.
- `kaart.md`, `rationale.md`.
