# Rationale — stap 4 scoring, variant A "The score sheet"

**Richting.** Scoring is rekenen, en rekenen doet een docent in Excel, naast de toets in Word. Deze variant
maakt van de scoring van een item een kleine werkmap met drie tabbladen over hetzelfde QTI-model: **Points**
(punten per vraag), **Variables** (de namenbeheerder voor uitkomsten, template- en contextwaarden) en
**Rules** (eigen regels als formules). Wat Excel al heeft voor het moeilijkste deel, wordt overgenomen:
*Insert function*, *Function arguments* en *Evaluate formula*. Ze worden uitgerekend door de echte RP-engine
van het project.

## Voor wie

| Laag | Wie | Wat hij ziet |
|---|---|---|
| Points | elke docent | per vraag één keuze "How points are given" en een getal; tabellen klappen open; SCORE en MAXSCORE rekenen zichzelf uit. Geen formule, geen QTI-naam. |
| Variables | docent die een cijfer of rapportage wil, toetsconstructeur | een namenlijst zoals Formulas › Name Manager: elke naam met soort, type, beginwaarde; alle attributen van een uitkomst in gewone taal; de cijfertabel. |
| Rules | toetsconstructeur, gevorderde docent | regels als rijen in een boom, met een formulebalk; elke rij ook als zin. |

De deur uit stap 3 ("Scoring…" in de voet van de vraag en in Properties) opent het tabblad Points met de
focus op die vraag. Voor gewone vragen blijft het daarbij: de brief vraagt dat de docent niets met regels
hoeft te doen, en laag 1 dekt marge, bereik, deelpunten, gebieden en extern scoren.

## Waarom zo

1. **Een bekend tweede model.** Word is het model voor het item; voor rekenen is Excel het model dat docenten
   al hebben, van hun cijferlijst. Tabbladen onderaan, Ctrl+PageDown, een formulebalk met naamvak, F2 om te
   bewerken, Shift+F3 voor Insert function, F9 om opnieuw te rekenen: niets daarvan hoeft uitgelegd. De
   cijfertabel ("vanaf 2 punten een 7") is de omzettabel die ze nu met VERT.ZOEKEN maken.
2. **Het moeilijkste stuk was al opgelost.** De brief vraagt: expressies zoeken op gewone naam én QTI-naam,
   operanden en typen tonen, NULL-gedrag uitleggen, fouten bij de plek, en stap voor stap laten zien wat een
   regel doet. Dat zijn precies Insert function (zoeken, categorie, beschrijving), Function arguments (één
   veld per argument met type en huidige waarde, "Formula result = …") en Evaluate formula (het onderstreepte
   deel wordt uitgerekend). Ik heb ze overgenomen in plaats van iets nieuws te verzinnen.
3. **Formules lezen sneller dan blokken.** Een lange RP blijft overzichtelijk als elke regel één regel tekst
   is: `AND(RESPONSE_1 = CORRECT(RESPONSE_1), RESPONSE_2 = CORRECT(RESPONSE_2))`. De structuur (If,
   Otherwise, Set, Look up, Stop, Group) staat in de boom; alleen de *expressie* is tekst. Daaronder staat
   altijd de zin ("If question 1 is correct and question 2 is correct, then:"), en bovenaan een
   samenvatting in gewone taal die je kunt inklappen. Excel-namen waar die bestaan (SUM, AVERAGE, MOD,
   QUOTIENT, ROUND, TRUNC, STDEV.S, INDEX), anders een korte Engelse naam; de QTI-naam staat er altijd bij.
4. **Getypeerd en nooit half-ongeldig.** De formule wordt bij elke toets geparseerd en getypeerd: het type
   van elk deel is bekend, dus "AND needs true/false, this is a whole number" staat er al terwijl je typt, met
   een golflijn onder het deel. Enter bewaart alleen een volledige, goed getypeerde formule; anders blijft het
   een **concept** (badge "draft", teller in de statusbalk) en houdt de QTI de laatste geldige versie (ADR 0013
   en 0014 punt 4). Een set-regel controleert exact type (RP-02) en biedt "Wrap in TOFLOAT()" aan.
5. **Eén engine, geen tweede waarheid.** Try scoring en Evaluate formula rekenen met de RP-engine uit
   `packages/qti-model` (gebundeld in het prototype). NULL, afronding, marges en tabellen volgen dus ADR 0018,
   precies zoals de preview en de conformance-tests. De Test-kolom zegt per regel wat er gebeurde, inclusief
   "NULL → skipped (NULL counts as not true)" op de plek waar het gebeurt.
6. **De laag is altijd zichtbaar en overstappen kost nooit stil iets.** Elk tabblad begint met een balk die
   zegt wie de score bepaalt ("Standard scoring … written as the template map_response" of "Your own rules
   decide the score"); de statusbalk en het tabblad Rules zeggen het ook. "Edit rules myself…" neemt de
   huidige regels letterlijk over, dus de score verandert niet. Terug kan zonder vraag zolang de regels exact
   de standaard zijn (de balk zegt dat vooraf); anders somt een dialoog in gewone taal op wat verdwijnt, met
   "Keep my rules" als standaardknop.
7. **Testgevallen in plaats van vertrouwen.** "Save these answers as a test" bewaart antwoorden met de score
   die ze gaven; na een wijziging staat er per geval "✓ same" of "✗ changed". De tester waarschuwt als
   SCORE boven MAXSCORE komt, met een knop om MAXSCORE bij te werken: in eigen regels berekent de editor
   MAXSCORE niet meer (ADR 0029 §4).

## Wat het opoffert

- **Formules blijven tekst.** Wie nooit een Excel-formule schreef, vindt laag 3 lastig. Function arguments
  en de zinnen verzachten dat, maar er is geen sleep-en-klik-bouwdoos. Wie zoiets verwacht, mist het. Regels
  verplaatsen gaat met de werkbalk en Alt+Shift+pijltjes (Word-overzichtsweergave), niet met slepen.
- **Een eigen notatie.** `=` is `qti-match`, `#ChoiceA` is een identifier, `3` is een geheel getal en `3.0`
  een float, instellingen schrijf je als `tolerance-mode: absolute`. Het is geen echte Excel en geen QTI. Het
  is wel één consistente notatie, en printen en parsen zijn elkaars omgekeerde (getest op elke expressie).
  Een gevolg: als je een formule bewerkt, wordt een float die als `1` in het bestand stond `1.0`. Dat gebeurt
  alleen bij bewerken; onbewerkte regels blijven verliesvrij.
- **Functienamen worden niet vertaald.** Excel vertaalt SOM/SUM; dat doen wij bewust niet: formules blijven
  uitwisselbaar tussen collega's met een andere taal. Omschrijvingen en zinnen gaan wel via i18n.
- **MAXSCORE bij eigen regels is handwerk.** Een statische analyse van het maximum van willekeurige regels
  is niet betrouwbaar; de tester waarschuwt op basis van wat hij ziet. Dat kan een hogere score missen als
  niemand die antwoorden probeert.
- **Drie voorstellen voor ADR 0029** om laag 1 zonder eigen regels te laten werken: een puntenaantal per
  vraag (`sum(SCORE, float N)`), een margevorm (`qti-equal` rond `qti-correct`) en een cijferstaart
  (`qti-lookup-outcome-value` met `SCORE` na de scoringsregels). Zonder die aanvullingen worden "2 points if
  right", "±0,5" en "Add a grade…" eigen regels, en dat is precies wat de brief wil vermijden. De spec-analist
  moet ze toetsen. De prototype-XML is geldig in beide validators.
- **Match tables worden niet aangeboden** (ADR 0014): gelezen tabellen staan alleen-lezen met de reden.
  `variable-identifier-ref` is een vrij veld.
- **Breedte.** De werkmap met formulebalk, vier kolommen en het testpaneel vraagt ongeveer 1280 px. Smaller
  zou Try scoring onder de bladen moeten.
- **Prototype-grenzen.** Tekenen van gebieden is hier vereenvoudigd (rechthoek en cirkel slepen,
  toetsenbord verplaatsen en vergroten, coördinaten in de tabel). Het definitieve ontwerp gebruikt de
  tekencomponent van ADR 0027. Adaptieve items en feedbackregels (stap 5) en template processing (stap 6)
  zijn niet nagebouwd; de Rules-werkmap is daarvoor herbruikbaar (kaart §9).

## Getest

`node bron/test.mjs`: vier scripts in Chromium en WebKit, alle zes paden met het toetsenbord, plus
verliesvrij lezen/schrijven (C14N) van vijf items, de 64 expressies, overstappen tussen lagen, de dialogen,
donker thema en forced colors. Elke run eindigt met focus nooit op body, axe schoon (29 staten per engine, 102 controles)
en alle geschreven QTI geldig in libxml2 en Xerces. Details in `bron/README.md`.
