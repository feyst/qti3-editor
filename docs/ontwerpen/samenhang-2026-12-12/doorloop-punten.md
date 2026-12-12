# Samenhangsronde 2026-12-12 · doorloop "punten geven" (ontwerper-a)

Opdracht van de lead: de docenttaak "punten geven" van begin tot eind doorlopen op main `cf33474`,
als docent die de spec niet kent. Vier routes:
- meerkeuze;
- koppelen (match);
- gap match;
- een toets met drie items, met Try the test en Export.

Elk wrijvingspunt krijgt een P-niveau en een voorstel. Er is niets gebouwd.

## Werkwijze

- Webbuild (e2e-build), Chromium, venster van 1280×720.
- Een script voerde de stappen uit: klikken en toetsen in de app. Na elke stap keek ik naar een
  schermafdruk en de toegankelijkheidsboom.
- Het open- en opslagvenster van het besturingssysteem kan het script niet bedienen. Het bestand dat
  je daar zou kiezen, is via de testhaak klaargezet (`nextPick`). Verder is niets aan de app veranderd.
- **Omweg bij route 4.** De drie items kwamen niet in één pakket (punt 2 hieronder). Om Try the test en
  Export toch te kunnen doorlopen, heb ik de drie items in de app gemaakt, hun XML uit de XML-weergave
  in één zip gezet en die met File › Open geopend. Alles daarna ging weer via de app.
- Eén bevinding (punt 1) heb ik daarna in de code nagelopen, om de oorzaak te kunnen noemen.

Niveaus: **P1** blokkeert de docent of geeft een verkeerd beeld van de punten. **P2** verwart of
dwingt een omweg af. **P3** is ruis.

## Top 3

1. **P1 · Try the test: "All wrong" geeft de volle score.** Toets van drie items (meerkeuze met
   meerdere goede antwoorden, koppelen, gap match), maximaal 6 punten. Met "All wrong" en Run geeft de
   toets SCORE 6 van 6. "Nothing answered" geeft wel 0.
   - Oorzaak: `wrongValue` in `packages/qti-model/src/rp/test-run.ts` maakt van een antwoord met
     meerdere waarden `{ ...v, values: [] }`. Het veld heet `value`, dus het goede antwoord blijft
     staan. Een `as Value` verbergt de typefout.
   - Geraakt: elke vraag met meerdere waarden, dus meerkeuze met "Any number", koppelen, gap match,
     associate, order en hotspot met meer keuzes. "First section wrong" heeft hetzelfde probleem.
   - Daardoor ziet de docent de score niet zakken en gaat hij aan zijn puntentelling twijfelen, terwijl
     die klopt.
   - Voorstel: `value: []` in plaats van `values`, zonder cast. Daarbij een rode test in
     `test-run.test.ts`: een multiple-vraag met "wrong" geeft 0, zowel met de template map_response als
     met match_correct. Klein (S); eigenaar is de bouwer van rp.runTest.
2. **P1 · Een toets met drie items lukt niet op de gewone weg.** Na de eerste opslag (de opname uit
   ADR 0057) maakt de docent het tweede item met "New in this package" (+ in het pakketpaneel).
   - Ctrl+S op dat item opent opnieuw "Save package", met de naam "Untitled item".
   - Kiest de docent hetzelfde bestand, dan staat daarna alleen dat ene item in de zip
     (`imsmanifest.xml` en `qe-item.xml`). De eerdere items zijn weg. Na File › Open van het pakket
     gebeurt hetzelfde.
   - Kiest hij een nieuwe naam, dan komt er een tweede pakket. Add questions… ziet dan één item.
   - Wat wel werkt: eerst drie items maken vanaf Start, en pas daarna voor het eerst opslaan. Dan zitten
     ze samen in "Untitled package". Een docent weet dat niet.
   - Voorstel: een item uit "New in this package" in een opgeslagen of geopend pakket hoort bij dat
     pakket. Ctrl+S schrijft het erin, zonder dialoog, zoals de eerste opslag uit ADR 0057. De
     dialoog komt alleen bij een document zonder pakket.
   - Test eerst rood: drie items na elkaar, daarna staan er drie items in de zip.
   - Omvang M. Eigenaar ontwerper-b, aansluitend op fout (6).
3. **P1 · Koppelen en gap match: Try scoring vraagt om codes.** Bij meerkeuze kiest de docent in Try
   scoring vinkjes. Bij koppelen en gap match staat er een tekstveld.
   - "Use correct answers" zet daar `LeftA RightA,LeftB RightB` of `GT1 G1,GT2 G2` in.
   - Typt de docent "Paris France", dan geeft Check 0, zonder melding.
   - Zo kan hij zijn punten per paar niet uitproberen met een half goed antwoord. Juist dat is de reden
     om punten per paar te geven.
   - Voorstel: dezelfde invoer als in Correct answer op het vel, in Try scoring. Voor koppelen het
     raster met vinkjes, voor gap match per gap een keuzelijst. Tot dat er is: een tekstveld dat de
     invoer niet herkent, meldt "Not an answer of this question", en de codes staan alleen bij
     Show QTI names.
   - Omvang M. Eigenaar ontwerper-a (Scoring-view).

## Alle punten per route

### 1 · Meerkeuze (vier antwoorden, twee goed, +1 per goed en −1 per fout)

**Wat werkt:**
- Properties › Scoring heeft "Points per answer…" met de uitleg "Give each answer its own points in
  the Scoring view."
- De knop opent Scoring › Points met de vraag open.
- "Points per answer" zet 1 bij de goede en 0 bij de andere antwoorden.
- −1 invullen werkt.
- Try scoring geeft 2,0 met de goede antwoorden.
- Preview (Citolab) geeft 0 voor A+B (1 − 1). Dat klopt.

| # | P | Wat ik zag | Voorstel |
| --- | --- | --- | --- |
| 1.1 | P2 | Bovenaan Scoring staat "Standard scoring: the 1EdTech template map_response decides the score". Onderaan staat het nog eens, na "Scoring:". Dat zijn QTI-namen zonder Show QTI names (woordenlijst regel 3). | Zonder QTI-namen: "Standard scoring: each answer gives its own points" en "Standard scoring: right or wrong". De template-URL alleen met Show QTI names. Eén keer tonen, niet twee keer. |
| 1.2 | P2 | Onder de tabel staat nog "Points per answer are set on the question itself". Dat klopt niet meer: ze staan nu juist hier. | Laat de zin weg of vervang hem door "Points per answer are set here, under the question." Sleutel in `scoringView.points.*`. |
| 1.3 | P2 | Bij 1280 px is de kolom "How points are given" zo smal dat de keuzelijst "Po" toont. Daaronder staat de keuze nog eens als tekst. | Kolom een minimumbreedte geven, of de keuzelijst onder de vraagnaam zetten. De herhaalde tekst eronder weglaten. |
| 1.4 | P3 | Er zijn twee knoppen voor hetzelfde: "Points per answer of Question 1" onder de vraagnaam en "Set per answer" in de kolom Points. | Eén knop houden: "Set per answer". |
| 1.5 | P3 | Het preview-logboek ("What happened") toont "Answered: RESPONSE = ChoiceA ChoiceB". | De tekst van de antwoorden ("2, 4"). Identifiers alleen met Show QTI names. |

### 2 · Koppelen (twee steden, drie landen, punten per paar)

**Wat werkt:**
- Points per answer staat in Properties.
- De tabel toont "Paris → France".
- Met Use correct answers geeft de som 2.
- `normal-maximum="2"` staat in de XML.

| # | P | Wat ik zag | Voorstel |
| --- | --- | --- | --- |
| 2.1 | P1 | Try scoring met codes: zie top 3, punt 3. | Zie top 3. |
| 2.2 | P3 | Zolang de koppelitems leeg zijn, toont de tabel "LeftA RightA →", met een pijl naar niets. | Bij een leeg item: "Left item 1 → Right item A", dezelfde namen als het raster op het vel. |
| 2.3 | P3 | De knop heet "Points per answer…" en de kolom "Answer", maar de docent geeft punten per paar. | Bij koppelen en associate: "Points per pair…", met de kolom "Pair". Bij gap match: "Points per word in a gap…". Sleutels per soort. |

### 3 · Gap match (twee gaps, 2 punten)

**Wat werkt:**
- Een gap maken met Ctrl+G.
- Het goede woord per gap staat in Properties.
- "Points for a right answer" = 2 komt in de XML terecht als `normal-maximum="2"`.
- In de Scoring-view staat "Points per answer" in de keuzelijst.

| # | P | Wat ik zag | Voorstel |
| --- | --- | --- | --- |
| 3.1 | P1 | Try scoring met codes (`GT1 G1,GT2 G2`): zie top 3, punt 3. | Zie top 3. |
| 3.2 | P2 | Properties › Scoring heeft bij gap match geen knop "Points per answer…", alleen "Points for a right answer". Gezien met een gap geselecteerd, zoals je na Ctrl+G uitkomt. Bij koppelen staat de knop er wel. | `AutoScoring` moet de vraag zelf gebruiken, niet het geselecteerde gap-element (`answerOptionsOf` krijgt nu geen lijst). Neem dit mee in stap 4 van de Properties-opbouw ("Correct answer and points"). |
| 3.3 | P2 | Bij twee gaps en 2 punten geeft één goed gat 0 punten. De docent verwacht 1 punt. Op het vel en in Properties staat niet dat het "alles of niets" is. | Hint onder het puntenveld bij vragen met meer gaps of paren: "All gaps right: 2 points. One gap wrong: 0. For points per gap choose Points per answer…". |

### 4 · Toets met drie items, Try the test en Export

**Wat werkt (na de omweg):**
- Add questions… zet de drie items in Section A.
- Points 2, 2 en 2, Maximum 6.
- Test score met "Sum of the item scores".
- Try the test met "All right" geeft 6 van 6.
- Opslaan geeft een zip met drie items en `qe-test.xml`.

| # | P | Wat ik zag | Voorstel |
| --- | --- | --- | --- |
| 4.1 | P1 | "All wrong" geeft 6 van 6: zie top 3, punt 1. | Zie top 3. |
| 4.2 | P1 | Drie items in één pakket: zie top 3, punt 2. | Zie top 3. |
| 4.3 | P2 | Vragen heten overal anders, en nergens naar hun tekst. Het pakketpaneel zegt "Q1", "Qe item" of "Untitled item". De outline, Test score en Try the test zeggen "item-1" met daarachter de code "item-1". De docent ziet niet welke vraag welke punten krijgt. | Woordenlijst regel 4: overal de titel. Zonder titel de eerste regel van de vraag ("Which of these are prime…"), daarna "Untitled item 2". Identifier en bestandsnaam alleen met Show QTI names. |
| 4.4 | P2 | Try the test toont een tabel "Outcomes" met `SCORE`, `MAXSCORE` en `completionStatus`. Bij een item zegt Try scoring sinds W17 wel "Score" en "Maximum points". | Dezelfde namen als bij het item: "Score", "Maximum points", "Finished" (completionStatus). De QTI-namen alleen met Show QTI names. Eigenaar ontwerper-a (W17-vervolg). |
| 4.5 | P2 | Een nieuwe toets telt nog niet: "The test has no score yet. Choose how it counts". Een docent die alleen punten op de items zette, krijgt pas een toetsscore als hij dit vindt. | Een nieuwe toets met items krijgt standaard "Sum of the item scores". Of: Try the test zegt bij "no score" waar je het kiest, met een knop "Count the test score…". Besluit van de lead (ADR 0036). |
| 4.6 | P2 | Try the test biedt alleen vier patronen: All right, All wrong, First section wrong en Nothing answered. Deelpunten zijn op toetsniveau niet te proberen. Na "Nothing answered" staat bij elke vraag nog "· answered". | Een vijfde keuze "Answers I saved as example students" (die bestaan al per item, "Save these answers as an example student"). Bij Nothing answered: "· not answered". |
| 4.7 | P2 | Teksten voor de docent met interne woorden: "(ADR 0036)" onder de keuze voor de toetsscore, "candidate" in Try the test ("try the test as one candidate") en bij Score per category. "Seed" staat als eerste veld. | "(ADR 0036)" weg. "candidate" wordt "student" (woordenlijst). "Seed" onder een "More"-kopje, met het label "Draw number". |
| 4.8 | P2 | Ctrl+S op een nieuwe toets in een geopend pakket opent "Save package", met de naam "New test". Met hetzelfde bestand blijft alles staan, maar de docent denkt dat hij een nieuw pakket maakt. | Hetzelfde als top 3, punt 2: een document dat in het open pakket hoort, wordt zonder dialoog in dat pakket opgeslagen. |
| 4.9 | P2 | Bij Export in het zoeken komen drie hits: "Export for delivery…" en "Package as .zip…" staan op "later", en "This item as .xml…" past niet bij een toets. De weg die wel werkt (Save, of "Check and save as zip…" op de Packing list) vindt de docent niet onder Export. | "Package as .zip…" laten wijzen naar de bestaande "Check and save as zip…", zonder het label "later". Dat valt onder P1-5 (menu's met "later" voor wat al werkt), eigenaar frontend-overig. |
| 4.10 | P2 | In Properties van een item dat "Scored by a person" is, staat "Stored in: SCORE." | "Stored in: Score". De naam `SCORE` alleen met Show QTI names. `scoreNameOf` geeft de QTI-naam; laat de docentnaam ervoor zien. |

## Wat ik niet heb gedaan

- Niets gebouwd. De walk-scripts staan alleen in mijn scratchpad en zitten niet in de patch.
- Alleen Chromium. WebKit en de Tauri-build niet.
- Bij route 4 niet verder gezocht naar een andere manier waarop de docent drie opgeslagen items in één
  pakket krijgt (bijvoorbeeld Packing list › Add files…). De gewone weg werkte niet; dat is het punt.
- Spec-paragrafen: geen spec-gedrag geraakt. Punt 1 zit in de simulatie van Try the test (de
  templates map_response en match_correct rekenen goed, alleen het "foute" antwoord is fout). De
  rest gaat over de UI.
