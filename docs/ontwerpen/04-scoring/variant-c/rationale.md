# Variant C (stap 4) — rationale: "Het scoreblad"

Prototype: [index.html](index.html) · Kaart: [kaart.md](kaart.md) · Bron en tests:
[bron/](bron/README.md).

## De richting in drie zinnen

Scoring is een blad dat je van boven naar beneden leest als een afschrift: elke regel is een zin
met velden, en rechts staan voorbeeldleerlingen met per regel wat er bij hen gebeurt en het
lopende saldo van SCORE. De score-tester is daardoor geen apart scherm maar de kolommen van het
blad, en de drie lagen zijn één blad dat steeds verder opengaat: van "2 punten als het goed is"
tot een eigen regel met elke expressie van QTI. Een expressie bouw je niet met blokken of een
boom, maar als een zin met gaten: op elk gat zegt de kiezer welk soort waarde er past en schakelt
hij uit wat niet past.

## Voor wie, en waarom zo

**De docent hoeft niets met regels te doen.** Het blad staat er al: "Start: SCORE is 0",
"Question 1 gives [1] point when the answer is [exactly right]". Punten, marge, bereik, deelpunten
per antwoord en gebieden zijn velden en rijen in die zin. Dat is dezelfde taal als de zin onder
een vraag in 3c, en dezelfde regelvormen als ADR 0029; de docent ziet nooit `qti-match`.

**De voorbeeldkolommen vervangen uitleg.** Wat een marge doet, of grenzen meetellen, dat een leeg
antwoord "no answer" geeft en dat een mapping elk antwoord één keer telt: het staat er, per
leerling, zodra je een getal wijzigt. Ben (12,9) gaat van "no" naar "yes +1 → 1" op het moment
dat de marge 0,5 wordt. Voor de expert is hetzelfde raster de debugger: per regel de waarde van
de voorwaarde ("NULL, so no"), wat er gezet wordt, en wat niet bereikt is.

**Eén model, drie lagen.** *Write my own rules* maakt van precies deze regels een bewerkbare
versie; de melding zegt dat de score gelijk blijft en het bestand verandert niet tot de auteur
iets wijzigt. Zolang de regels de standaardvorm zijn (ADR 0029 §4) zegt de laagbalk dat teruggaan
niets kost, en neemt de standaardlaag de punten en marges uit de eigen regels over. Zijn ze dat
niet meer, dan zegt de balk welke regel afwijkt en vraagt teruggaan bevestiging. Geen stil
verlies in beide richtingen.

**Zinnen in plaats van blokken.** Een regel als "If all of: (the answer to question 1 is the same
as the correct answer of question 1) and (…) then: Set SCORE to 3" is leesbaar zonder legenda, en
is letterlijk wat een schermlezer voorleest. De delen zijn gewone knoppen in leesvolgorde
(operator = zijn woord, waarde = een vakje); er is geen canvas, geen slepen, geen nesting van
focusbare elementen. Dat houdt het rustig (geen gekleurde puzzelstukken) en volledig met het
toetsenbord: zes paden in 174 toetsaanslagen.

**Het typesysteem zit in de kiezer.** Elk gat weet wat het nodig heeft ("Needed here: yes or
no"). De kiezer zoekt op gewone naam én QTI-naam, zet bovenaan wat uit dit item komt ("Question 1
is correct", "SCORE") en biedt een getypte waarde aan in het soort dat past (3 wordt een getal
met decimalen omdat SCORE dat is). Wat niet past blijft zichtbaar, uitgeschakeld, met de reden;
zo leert de expert de regel RP-02 op het moment dat hij ertegenaan loopt, met de omweg erbij.

**Nooit een halve boom naar QTI.** Een regel met een gat of een typefout is een concept:
gearceerd op het blad, en de laagbalk zegt dat het bestand de laatste volledige regels houdt
(ADR 0013/0014). De voorbeeldkolommen tonen dan "–" in plaats van een half antwoord.

**Eén catalogus voor de hele taal.** Alle 64 expressies staan in één tabel (naam, zin, operanden
met hun soort, attributen, resultaat, NULL-gedrag). De editor tekent, typeert, doorzoekt en
schrijft elke expressie uit die tabel. Volledigheid is zo te testen (de test maakt alle 55
item-expressies, typeert ze en valideert de XML) en stap 6 en 8 kunnen dezelfde editor gebruiken
door groep F aan te zetten.

## Wat het opoffert

- **Diepe nesting wordt een lange zin.** Vier niveaus haakjes op één regel leest slechter dan een
  boom. Het antwoord van het ontwerp: opsplitsen in regels (een tussenuitkomst met *Set*), inklappen
  per If, en *Reads as* in Properties. Een boomweergave per expressie is er niet.
- **Attributen staan in Properties**, niet in de regel. Een marge wijzigen in een eigen regel is
  een stap verder dan in de standaardlaag (waar het een veld in de zin is).
- **Het blad is breed.** Meer dan vier voorbeeldleerlingen vraagt horizontaal scrollen; op een
  smal scherm moeten de kolommen kunnen inklappen. Niet uitgewerkt.
- **Engelse zinsbouw.** Elke expressie is één i18n-sleutel met plaatshouders (zoals 3c), maar een
  taal met een andere woordvolgorde krijgt minder natuurlijke zinnen bij geneste delen.
- **Geen vrije tekstinvoer van formules.** Een expert die `if(and(…))` wil typen, moet door de
  kiezer. Bewust: zo is elke tussenstand getypeerd.

## Bewust niet gedaan

- De tekencomponent voor gebieden (ADR 0027) is niet nagebouwd: gebieden zijn rijen met getallen;
  de kaart zegt waar de component komt.
- Extern gescoorde vragen (ADR 0029 §5) en hintknoppen (§2a) zijn in 3c ontworpen; het blad toont
  een extern gescoorde outcome ("later") maar het prototype heeft geen item dat de overgangen laat
  zien.
- Openen van bestaande bestanden (herkennen van templates in vijf schrijfwijzen, een match table
  bewaren) zit alleen in de kaart en de teksten.
- De evaluator is een eigen, kleine versie voor het prototype; de bouw gebruikt de engine van
  `packages/qti-model` (ADR 0018) en vraagt daar een trace per regel van.
- Eén undo-niveau; geen kopiëren en plakken van regels of delen.

## QTI-spec-paragrafen

`info§2.2.2` (variabelen, terugzetten), `info§2.5.1` (templates), `info§2.11` (expressies, NULL),
`info§4.5` (outcome declaration), `info§4.6` (response processing), `info§5.5`, `§5.88` (area
mapping, mapping), `info§5.46` (equal, tolerantie), `info§5.78`, `§5.90` (lookup tables),
`info§5.115`, `§5.118`, `§5.130`, `info§6.39` (regels). ADR 0013, 0014, 0018, 0029 (§1–§5), 0031.
Regels: DECL-01/02, VAL-01, MAP-01, RP-01/02/03, EXPR-01/02/03/04, RPT-01/02, TPL-02, OUTCOME-01,
OUT-01, COORDS-01, AUTH-01.

## Hoe getest

- `bron/test-paths.mjs`: de zes paden van de brief met alleen het toetsenbord, in Chromium en
  WebKit; 174 toetsaanslagen, de focus valt nooit op `body`.
- `bron/test-extra.mjs`: template ↔ eigen regels ↔ terug, schalen van punten, typefouten en
  concepten, else-if/else/stop/groep/include, inklappen, alle attributen van de declaraties, en
  elke expressie van de catalogus (zin, soort, uitvoeren, XML). axe-core 4.14 op 13 toestanden
  per engine: geen overtredingen.
- XML: 18 bestanden (9 toestanden × 2 engines) geldig met `spec/tools/validate.mjs` en
  `spec/tools/validate-xerces.mjs`, waaronder een item met alle 55 item-expressies.
- Niet getest: een echte schermlezer; de scores van de eigen evaluator zijn niet naast de
  RP-engine gelegd (wel naast de uitkomsten in ADR 0029: grenzen van de marge tellen mee).
