# Variant C (stap 5) — rationale: "Schrijf het waar de leerling het ziet"

Prototype: [index.html](index.html) · Kaart: [kaart.md](kaart.md) · Bron en tests:
[bron/](bron/README.md).

## De richting in drie zinnen

De Show-standen van het vel worden de plek waar je feedback maakt: boven het vel staat een balk met
de situaties van dit item, je kiest er een, ziet wat die leerling ziet, en *Insert feedback* maakt
feedback die bij die situatie hoort. Wanneer feedback verschijnt is een zin met velden op de
feedback zelf ("Shown when the answer to question 1 is wrong, as a message after handing in"); de
outcome, de waarde en de regel maakt de editor, en niemand typt een identifier. Of het klopt zie
je zonder iets te starten: het getal op elke situatie, het vel in die situatie, en de lijst van
alle feedback met de situaties waarin ze te zien is.

## Voor wie, en waarom zo

**De docent denkt in leerlingen, niet in voorwaarden.** "Wat moet iemand lezen die km koos?" is de
vraag; het antwoord typ je terwijl je naar die leerling kijkt. De gebruikelijke weg (blok invoegen,
dan een voorwaarde kiezen in een paneel) vraagt eerst een abstractie; hier is de voorwaarde het
gevolg van waar je staat. Wie liever andersom werkt, kan in *Author* invoegen en de zin op het
blok wijzigen: beide wegen komen op hetzelfde uit.

**Het bouwt op wat er al is.** De Show-standen van ADR 0019 bestonden als keuzelijst; hier zijn ze
een zichtbare rij, afgeleid uit het item (voor elke vraag goed en fout, en elke voorwaarde waar
feedback aan hangt). De zin met velden is de zin van 3c. De regels staan in de Rules-tab van de
werkmap van ADR 0034, als eigen groep.

**Eén bron van waarheid.** Een situatie is een antwoordset; wat er te zien is, komt uit de regels
die in het bestand staan, uitgevoerd door de evaluator. Er is geen aparte tabel "situatie →
zichtbaar" die kan afwijken van de XML. Daardoor klopt de weergave ook voor eigen regels en voor
`show-hide="hide"`.

**Per antwoord in één handeling.** *A line in every answer* zet in elke keuze een regel en `Enter`
loopt ze af. De koppeling is één regel per vraag (`FEEDBACK_<rid> := R`): de outcome ís het gekozen
antwoord. Dat is kleiner dan een regel per keuze en botst niet als twee vragen keuzes A, B, C
hebben.

**Eerlijk over de grens van de standaardlaag.** Feedback bij goed, fout, leeg, een antwoord, een
score en een hint kan zonder regels te zien. Daarbuiten zegt de editor wat eigen regels vraagt.
Bij eigen regels blijft gewone taal werken: de ontbrekende regel komt aan het eind van de eigen
regels en de melding zegt dat hij nu van de auteur is. Een eigen moment krijgt een naam
("Both right"), geen identifier.

**Zes paden in 140 toetsaanslagen**, zonder muis.

## Voorstellen voor de ADR (regelvorm van stap 5, ADR 0014 / ADR 0029 §2.4)

1. `FEEDBACK` is `multiple identifier`. Per voorwaarde één regel `if …: FEEDBACK :=
   multiple(FEEDBACK, <mark>)`, na scoring en lookups. De marks: `<rid>_RIGHT`, `_WRONG`, `_EMPTY`,
   `_ANSWERED`, `SCORE_AT_LEAST_<n>`, `SCORE_BELOW_<n>` (een punt in n wordt `_`).
2. "Fout" is `and(not(isNull(R)), not(toets))`; "goed" gebruikt dezelfde toets als de scoringsregel
   van die vraag (match, marge, bereik).
3. Per gekozen antwoord: outcome `FEEDBACK_<rid>` met de cardinality van de respons, en de regel
   `FEEDBACK_<rid> := R`.
4. Met hintknoppen (§2a): de regels van 1–3 staan samen in één `if` met de voorwaarde "geen
   hintknop gebruikt" (dezelfde als de afrondingsregel), vóór de hintregels. Zonder dat zou een
   hintpoging feedback over het antwoord tonen.
5. Herkennen bij openen: exact deze vormen; een `FEEDBACK`-regel met een andere mark is een eigen
   moment en maakt de RP "eigen regels".

Punt 4 wijkt af van de volgorde in ADR 0029 §2a alleen doordat de feedbackregels een voorwaarde
om zich heen krijgen; de spec-analist moet het bevestigen.

## Wat het opoffert

- **De balk groeit.** Tien voorwaarden geven tien situaties plus goed/fout per vraag. De rij loopt
  dan over meerdere regels; een item met veel vragen vraagt groeperen per vraag. Niet uitgewerkt.
- **Een situatie is één voorbeeld.** "Question 1 is wrong" toont één fout antwoord, niet alle.
  Combinaties (vraag 1 fout én vraag 2 goed) maak je met *New situation…* niet; daarvoor is Try it.
- **Een message heeft geen plek.** Modal feedback staat onderaan het vel in een eigen lijst; de
  docent ziet niet hoe de player hem toont.
- **Eigen momenten zijn niet te tonen.** Voor "the rules mark …" kan de editor geen antwoorden
  verzinnen; de situatie zegt dat en verwijst naar Try it.
- **De voorwaarde is één toets.** "Goed én binnen twee pogingen" kan niet in de zin; dat zijn
  eigen regels.

## Bewust niet gedaan

- Het vel is geen echte teksteditor: alinea's zijn vast, inline feedback komt aan het eind van een
  alinea, en feedback in een keuze is altijd inline (ADR 0019 regelt de plaatsing).
- De Rules-tab is alleen-lezen, met wat stap 5 toevoegt; bewerken van regels is ADR 0034.
- De evaluator is de kleine van mijn stap 4-variant; de bouw gebruikt de RP-engine en de
  item-sessie van `packages/qti-model` (ADR 0033).
- Test-feedback (stap 8), feedback met een interactie erin, en het openen van bestaand materiaal
  (herkennen van de vorm, 3.0.0 zonder content body) staan alleen in de kaart.
- Eén undo-niveau.

## QTI-spec-paragrafen

`info§2.3.4`, `info§2.6` (mechanisme), `info§5.93` (modal), `info§5.49` (block), `info§5.52`
(inline), `info§5.157` (test feedback, verwezen), `info§2.2.1` en `§4.1.7` (adaptief),
`info§5.45` (end attempt). ADR 0014, 0019 (§8 Show-standen), 0029 (§1, §2a, §4), 0033, 0034.
Regels: SHOW-01, SHOW-02, FB-01, ADAPT-01, AUTH-08, RP-02, DECL-01.

## Hoe getest

- `bron/test-paths.mjs`: de zes paden met alleen het toetsenbord, in Chromium en WebKit; 140
  toetsaanslagen; de focus valt nooit op `body`. De sessie is nagerekend: een hint met een fout
  antwoord ingevuld toont alleen de hint; daarna inleveren toont de feedback en houdt de hint.
- `bron/test-extra.mjs`: template → uitgeschreven regels, show/hide, alle voorwaarden, wisselen
  van soort, nieuwe situatie, de lijst, problemen en F8, eigen regels. axe-core 4.14 op 12
  toestanden per engine: geen overtredingen.
- XML: 16 bestanden (8 toestanden × 2 engines) geldig met `spec/tools/validate.mjs` en
  `spec/tools/validate-xerces.mjs`.
- Niet getest: een echte schermlezer; de uitkomsten zijn niet naast de RP-engine gelegd.
