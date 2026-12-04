# Variant B (stap 8) — rationale: "De toets als overzicht"

Prototype: [index.html](index.html). Waar elk element zit: [kaart.md](kaart.md). Bouwen en testen:
[bron/](bron/) (zie `bron/README.md`).

## De richting

Een toets is een **overzicht**, zoals de Overzichtsweergave van Word:
- de toets is de titelregel, een test part en een sectie zijn koppen, en een vraag is een regel onder
  een kop;
- een vraag hoort bij de kop erboven, net zoals tekst in Word bij de kop erboven hoort;
- je verplaatst met **Alt+Shift+↑/↓**, een kop neemt zijn regels mee, en **Alt+Shift+→/←** nest of
  ontnest een sectie. Dat zijn de Word-toetsen voor degraderen en promoveren. Alt+Shift+1 toont alleen
  koppen, Alt+Shift+A alles.

Instellingen werken als **opmaak met stijlen**. Wat je op een sectie zet, geldt voor elke vraag
eronder, tenzij de vraag zelf iets zegt. Elke instelling in Properties zegt waar ze vandaan komt:
"Same as Section A: 2 tries", "set here" of "QTI default". *Show settings* (Ctrl+Shift+8, in Word
de knop voor opmaaktekens) zet op elke regel wat er geldt en waarom: "2 tries (from Section A)".

Paden zijn **zinnen**: "If the points in Section A are less than 3, then skip Section B". De editor
schrijft daar de branch rule en de outcome bij. Met **Run through** (F9) loop je de toets door met
een seed. Je ziet per regel wat er gebeurde ("#3 right · 1 pt", "not picked", "skipped: jump after
Section A") en de toetsscore, en die score komt uit de engine van de app.

## Voor wie

- **De docent.** Kiest in het pakket q01–q04 (Space, Shift+↓, Enter) en drukt Ctrl+Enter voor
  Section B. Sleept of kiest nog vier vragen en zet bij Section B "Pick 3 of 5" en "Shuffle". Bij de
  toets typt hij "30" minuten, bij Section A kiest hij "2 tries". Leest bij elke vraag in A "Same as
  Section A: 2 tries". Heeft geen identifier of `qti-` gezien.
- **De gevorderde auteur.** Maakt een sprong in een zin. Zet op het Points-blad het percentage aan,
  laat één vraag dubbel tellen en voegt feedback toe "at least 70%". Draait drie doorlopen: alles
  goed, alles fout, fout in de eerste sectie. Ziet dat sectie B dan wegvalt.
- **De expert.** Opent *Rules* en ziet `SET SCORE = SUM(TEST_VARIABLES(SCORE, weight: W))`,
  `SET SCORE_A = SUM(TEST_VARIABLES(SCORE, section: A))` en
  `BRANCH after A: IF LT(SCORE_A, 3) GO TO EXIT_TESTPART`. Zet *QTI names* aan en gebruikt *More*
  voor `keep-together`, `with-replacement`, variable mapping en de naam van de item-ref.

## Waarom zo

1. **Het overzicht kent een docent al.** Ordenen, groeperen en nesten zijn in Word één weergave met
   vaste toetsen. Een aparte boom-editor, een kaartenbord of een stroomschema leert de docent iets
   nieuws en kost ruimte. Het overzicht schaalt ook: 60 vragen in 6 secties is ingeklapt acht regels,
   met per kop "10 questions · 12 points · pick 5 of 10". Slepen kan, maar alles gaat ook met het
   toetsenbord; de tree heeft `aria-level` en `aria-expanded`.

2. **Herkomst maakt niveaus duidelijk.** Het brief-risico is "verwarring over welk niveau wat
   bepaalt". Het antwoord van Word is *Reveal Formatting*: je ziet niet alleen de waarde, maar ook
   waar die vandaan komt. Daarom:
   - is de eerste optie van elke keuzelijst de geërfde waarde mét bron;
   - staat "set here" erbij zodra een niveau het zelf zegt, en terugzetten is die eerste optie
     weer kiezen;
   - laten labels op de regels alleen zien wat **daar** is ingesteld; met *Show settings* zie je
     het geldende resultaat.

   De afwezigheid van `max-attempts` betekent 1 (spec-brief valkuil 3). Dat staat er dus letterlijk:
   "Default: 1 try".

3. **De editor regelt EXPR-02 zelf.** "Als de punten in sectie A minder dan 3 zijn" kan niet direct
   in een branch rule, want `qti-test-variables` mag alleen in outcome processing. De editor maakt
   daarom een toets-outcome `SCORE_A` met `SUM(TEST_VARIABLES(SCORE, section A))` en laat de jump
   daarnaar kijken. Hij zegt dat in de statusregel. Dit is hetzelfde patroon als de
   zichtbaarheidsschakelaar uit mijn stap 6: de docent zegt wat hij wil, en de editor maakt de
   tussenvariabele die QTI nodig heeft.
   - "Skip Section B" is geen QTI-doel. De editor rekent het doel uit: de regel na B, of
     `EXIT_TESTPART` als B de laatste is. Verplaats je later iets, dan rekent hij het opnieuw uit.
   - Gekozen voor een branch rule op A (zoals de brief vraagt), niet voor een pre-condition op B.
     Beide zijn mogelijk (*Ask only if…* bestaat ook); de zin bij de bron leest natuurlijker na
     afloop van A.

4. **De doorloop gebruikt alleen de engine voor getallen.** De engine heeft geen toetsverloop. De
   doorloop zelf (selectie, volgorde, sprongen volgen) staat daarom in het prototype. Elk getal en
   elke voorwaarde komt uit de app:
   - elke vraag draait in `createItemSession` met haar geldende `max-attempts`. "Wrong, then right"
     geeft in Section A (2 tries) 1 punt, en in Section B (1 try) 0 punten;
   - na elk antwoord draait `runOutcomeProcessing` met `createTestEnvironment`, zoals de spec het
     zegt (`info§2.9`);
   - pre-conditions en branch rules worden beoordeeld met `evaluateRuleCondition` op de outcomes van
     dat moment.

   Voorstel voor model-dev: een `createTestSession` naast `createItemSession` die selectie, volgorde
   en sprongen doet. Dan kan deze logica uit het prototype weg, en kan de toetspreview van ADR 0015
   erop bouwen.

5. **Score en feedback op het Points-blad.** Het Points-blad van ADR 0034 krijgt op toetsniveau één
   rij per vraag (sectie, punten, gewicht, tags) en twee keuzes: som of percentage. Een gewicht ≠ 1
   zet `weight-identifier="W"` op zowel de score als het maximum (ADR 0021 nr. 6–8). Test feedback
   gebruikt dezelfde wanneer-zin als stap 5, met `access="atEnd"`.

## Wat het opoffert

- **Geen stroomschema.** Paden zie je als labels en een lijn langs de regels die kunnen wegvallen,
  niet als diagram. Bij veel sprongen kruiselings door een toets is een diagram duidelijker. *Rules*
  heeft de volledige lijst.
- **Een tree heeft geen knoppen op de regels.** Instellen gaat via Properties. Dat is één stap meer
  dan een knop op de regel, maar het houdt de tree toegankelijk en de regels rustig.
- **Vragen horen bij de kop erboven.** Een vraag "los" in een part kan niet; de editor meldt het
  (TEST-08). Voor Word-gebruikers is dit gewoon, maar het moet in de eerste gebruikerstest.
- **Niet klikbaar:** rubric blocks (*Insert › Instructions*), section-ref en xi:include, adaptive
  selection (vier verwijzingen), meer parts, `access="during"`, `qti-template-default` (de vragen
  hebben geen variabelen) en de toetsexpressies `number-*` in *Rules*. Hun plek staat in de kaart.

## Bevindingen voor anderen

1. **Overgeslagen vragen tellen mee in het maximum.** Een vraag die door een jump wegvalt, is wel
   geselecteerd. `qti-outcome-maximum` telt haar dus mee, en het percentage zakt. In de doorloop
   "fout in de eerste sectie" is het maximum 8 terwijl er maar 5 punten te halen waren. ADR 0021 nr. 2
   regelt alleen niet-geselecteerde vragen. Vraag aan de spec-analist: telt een vraag die door een
   pre-condition of branch rule is overgeslagen als "selected" voor `qti-outcome-maximum` en
   `qti-number-selected`? Het Points-blad zegt het nu eerlijk ("A question skipped by a jump still
   counts in the most points possible").
2. **Sprongen op punten in een simultaan part.** Daar draait outcome processing pas aan het eind
   van het part, dus een jump na sectie A ziet nog geen punten. Dit is nu regel TEST-09 in de
   regelcatalogus (warning); de UI meldt hem onder die naam.
3. **Rule catalog.** De regelcatalogus geeft op de beginstand (lege Section A) precies TEST-08, net
   als de UI. Op de toetsen van alle paden en de 60-vragentoets geeft hij niets.

## Hoe getest

- `bron/paths.mjs` loopt de zes paden en de schaal door, grotendeels met het toetsenbord en één keer
  slepen: 53 controles, **0 fouten in Chromium en WebKit**. Het controleert de UI, de XML en de
  uitkomst van de engine:
  - dezelfde seed geeft dezelfde doorloop;
  - alles goed geeft score = maximum, 100% en de feedback;
  - fout in A geeft `SCORE_A` = 0 en sectie B overgeslagen;
  - het maximum = 4 + 1 (gewicht 2) + 3 gekozen = 8.
- `bron/axe.mjs`: axe op 13 toestanden (nieuwe toets, alle paden met doorloop, instellingen, eigenschappen van toets, part en
  sectie, beide dialogen, Points, feedbackdialoog, Rules, XML, 60 vragen), licht en donker:
  **schoon in Chromium en WebKit**.
- De XML (de toets uit beide engines, de 60-vragentoets, de beginstand en een vraag) is XSD-geldig
  in libxml2 (`spec/tools/validate.mjs`) en Xerces (`validate-xerces.mjs`).
