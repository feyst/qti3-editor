# Brief ontwerpstap 4 — scoring

## Uitgangspunten
- Stijl: **ADR 0031** (tokens in `../00b-visuele-herziening/definitief/tokens.json`). Schil ADR 0012,
  vlak ADR 0019, interacties ADR 0023/0027/0032.
- **Wat er al is:** de sleutel per interactie (Mark correct, parenraster, sliderbereik), Try it, en de
  standaardvorm voor RP bij meerdere interacties (**ADR 0029**, incl. regelvorm "bereik" en externe
  scoring). Stap 4 bouwt daarop voort: de docent hoeft voor gewone vragen niets met regels te doen.
- Spec-keuzes: ADR 0014 (lookup tables/match table), 0018 (RP-interpretaties), 0021, 0026, 0030.
- **`spec-brief.md` in deze map is leidend** voor volledigheid (vier soorten declaraties, mapping,
  area mapping, templates, de volledige expressietaal in groepen A–G, lookup tables, context).

## Drie lagen, één model
1. **Gewoon (docent):** punten per vraag, deelpunten per antwoord (mapping), minimum/maximum,
   hoofdlettergevoeligheid, getallen met marge (`qti-equal` met tolerantie), gebieden met punten
   (area mapping). Vanuit de interactie: "Scoring…" (deur uit 3a/3b/3c).
2. **Uitkomsten (gevorderd):** outcome-declaraties zichtbaar en bewerkbaar (SCORE, MAXSCORE, eigen
   outcomes), normal-min/max, mastery, interpretation, view, lookup tables (match en interpolation;
   match table volgens ADR 0014), template- en context-declaraties.
3. **Eigen regels (expert):** een **visuele regel-editor** voor de volledige expressietaal (alle ~64
   expressies, groepen A–G uit de spec-brief), met response-condition/if/else-if/else, set-outcome-value,
   lookup-outcome-value, exit-response, en response-processing-fragment. Volledig met het toetsenbord,
   getypeerd (een expressie past alleen waar zijn resultaattype past), nooit een half-ongeldige boom
   naar QTI (ADR 0013/0014: concepten in de herstelopslag).

## Wat het ontwerp moet regelen
1. **De overgang tussen lagen:** van standaardvorm (ADR 0029) of template naar eigen regels, en terug
   waar het exact gelijkwaardig is; zichtbaar welke laag actief is; geen stil verlies.
2. **Regel-editor:** structuur (blokken, nesten, verplaatsen), expressies kiezen (zoeken op gewone naam
   én QTI-naam), operanden en typen tonen, NULL-gedrag en randgevallen uitleggen, foutmeldingen bij de
   plek. Leesbaarheid van een lange RP (inklappen, samenvatting in gewone taal).
3. **Uitproberen:** een "score-tester" die antwoorden laat invoeren en per regel laat zien wat er
   gebeurt (gebruikt de RP-engine; ADR 0018-semantiek).
4. **Tabellen:** mapping en area mapping (met de tekencomponent uit ADR 0027), lookup tables.
5. **Toegankelijkheid:** boomstructuur met APG tree/treegrid-patroon of alternatief; schermlezer kan
   een regel "voorlezen".

## Opleveren (in `variant-<x>/`, met `bron/`)
- `index.html`, paden: (1) meerkeuze 2 punten, deelpunten per antwoord; (2) text entry met getal en
   marge ±0,5; (3) item met twee vragen: SCORE = som, MAXSCORE berekend (ADR 0029) en dan
   overschakelen naar eigen regels; (4) eigen regel: "als vraag 1 én vraag 2 goed, dan 3 punten anders
   som"; (5) lookup table die SCORE omzet in een cijfer; (6) score-tester op pad 4.
- `kaart.md` (per element/expressie uit de spec-brief waar in de UI), `rationale.md`.
