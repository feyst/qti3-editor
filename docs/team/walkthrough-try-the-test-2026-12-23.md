# Doorloop Try the test als leerling (23 december 2026)

**Opdracht** (lead): maak een toets van 5 vragen met secties, tijd en navigatie en speel hem
helemaal door, als leerling: antwoorden, terug, overslaan, de tijd laten verlopen en de uitslag.
Bekijk daarna wat de docent ziet. Herstel wat in mijn gebied valt (de preview en de
Citolab-adapter).

**Basis**: 04dd3b2, web-build `--mode e2e`, Chromium (Playwright 1.65.1), venster 1440×900.
Script: `/home/mark/qti3-work/ontwerper-a/walk/zz-trytest-walk.spec.ts`. Dat script staat niet in
de repo. Het zet de klok van de pagina vast (`page.clock`) en spoelt die door om de tijd te laten
verlopen. Ruwe uitkomst: `walk/trytest.log`, schermafbeeldingen in `walk/trytest-shots/`.

## Wat er gebouwd is

Alles via de UI, zoals een docent het doet:

1. Vijf vragen in een nieuw pakket *Space quiz*:
   - *Closest planet* (meerkeuze, A goed);
   - *Capital of France* (kort antwoord, "Paris");
   - *Most moons* (meerkeuze);
   - *Planets in order* (volgorde);
   - *Why Mars is red* (lang antwoord).
2. Een nieuwe toets via *Start*, met twee secties via *Add items…* en *Add section*:
   - *Planets* met de eerste drie vragen;
   - *Explain* met de laatste twee.
3. Part 1 krijgt *Navigation: Nonlinear: free to go back* en *Time › At most (minutes)* 3.
4. Sectie *Explain* krijgt *At most (minutes)* 1.
5. Opslaan geeft *No problems*.

Het bouwen ging zonder haperen. *Add items…*, *Add section* en de tijdvelden staan waar je ze
zoekt, en de keuzes voor navigatie zijn in docenttaal ("Linear: one way, no going back").

## Het gewone pad, als leerling

| Stap | Wat er gebeurde | Oordeel |
| --- | --- | --- |
| Ctrl+F2 | Vraag 1, met de regel "Part 1 · Section “Planets” · Question 1 of 5 · Time left: 2:59", de knoppen *Question 1–5*, *Previous question*, *Submit*, *Next question* en *End the test* | goed ([01](walkthrough-try-the-test-2026-12-23/01-start.webp)) |
| Vraag 1 goed, *Submit* | In de marge staat "Closest planet: 1 point" en de knop wordt "Question 1 · handed in" | goed |
| Vraag 2 fout ("Lyon") | "Capital of France: 0 points" | goed |
| *Previous question* | Terug op vraag 1, met het antwoord nog gekozen | goed |
| Vraag 3 overslaan (*Next question* zonder antwoord) | Door naar vraag 4, sectie *Explain*, "Time left: 1:00" (de klok van de sectie) | goed |
| 70 s wachten op vraag 4 | "Time left: 0:00", verder niets: *Submit* werkt nog en er staat geen melding | **H2** ([02](walkthrough-try-the-test-2026-12-23/02-tijd-op.webp)) |
| *Next question* | De marge zegt "Time ran out: skipped Why Mars is red" en "the player went to “Why Mars is red”, this editor to “the end of the test”". De speler toont vraag 5 toch, onder "Part 0 · Section “” · Question 5 of 5", en de leerling kan nog antwoorden | **H1** ([03](walkthrough-try-the-test-2026-12-23/03-na-tijd-op.webp)) |
| *Finish test* | "The test is over.", "Score: 1 of 5 points.", met een lijst van alleen de ingeleverde vragen, de tabel *Results* (This editor / Citolab) en *Test feedback* | **H3**, **H4** ([04](walkthrough-try-the-test-2026-12-23/04-einde.webp)) |

## H-punten (hoog)

- **H1. Na tijd op lopen speler en editor uit elkaar.** De editor slaat de rest van de sectie
  over, en omdat er daarna niets meer komt is de toets voorbij. De speler (Citolab houdt geen tijd
  bij) gaat gewoon naar de volgende vraag. De leerling kan daar nog antwoorden. De regel boven de
  vraag zegt dan "Part 0 · Section “”", en aan het eind verschilt de uitslag ("this player gives
  the score 0, the editor —"). De preview zegt zelf dat de klok van de editor telt, maar volgt die
  niet.
  *Opgelost*: als de tijd de leerling uit een sectie, een part of de toets haalt, gaat de speler
  naar de plek van de editor. Is de toets daarmee voorbij, dan eindigt de preview
  (`TestPreview.tsx`, `next`).
- **H2. Bij 0:00 gebeurt er niets zichtbaars.** Het model zet de sectie dan op slot, maar dat
  ziet de leerling nergens. *Submit* blijft actief en de melding "Time ran out" komt pas na
  *Next question*.
  *Opgelost*: zodra de tijd op is, staat onder de regel een statusmelding: "Time is up for the
  section “Explain”. Answers are no longer accepted: go on with Next question." *Submit* is dan
  uit. Mag er te laat ingeleverd worden (`allow-late-submission` op elk verlopen niveau,
  info§7.40.3), dan zegt de melding dat en blijft *Submit* aan.
- **H3. Elke nieuwe toets eindigt met een technische foutmelding.** "Citolab stopped while
  working out the results (e.calculate is not a function)." Een nieuwe toets berekent MAXSCORE met
  `qti-outcome-maximum`, en dat element kent Citolab 9.6.2 niet (citolab-issues.md, issue 12). In
  de tabel staat bij Citolab dan "Maximum points 0".
  *Opgelost* (melding; het issue zelf ligt bij Citolab): de adapter zoekt na een stop welke
  elementen van de outcome processing de speler niet kent (`unknownInOutcomeProcessing` in
  `packages/preview-citolab/src/compat.ts`). De marge zegt dan: "The Citolab player cannot work
  out all results of this test: it does not know qti-outcome-maximum. Its column shows what it had
  by then; the column of this editor is complete."
- **H4. Het eindoverzicht zwijgt over wat niet is ingeleverd.** De lijst bij de score noemt alleen
  de ingeleverde vragen. *Most moons* (overgeslagen) en *Planets in order* (de tijd liep af terwijl
  de leerling erop stond) ontbreken, dus de docent ziet niet wat de leerling heeft laten liggen.
  *Opgelost*: de lijst noemt ook de vragen die niet zijn ingeleverd, met de reden: "not handed
  in", "not handed in, the time ran out" of "skipped by a rule".

## K-punten (klein)

- **K1.** De marge begint met twee vaste kaders "Players can differ", over getrokken waarden en
  over tijdsgrenzen, nog voor er iets gebeurd is. De eerste verschijnt omdat de meerkeuzevragen
  hun antwoorden schudden. Samen zijn ze de helft van de marge. Voorstel: één kader met beide
  zinnen, of inklapbaar, net als H7 bij de vraag-preview.
  *Opgelost*: één kader met één kop en beide zinnen eronder.
- **K2.** In de tekst over tijdsgrenzen stond "the clock in this margin", maar de klok staat
  boven de vraag. *Opgelost*: "the clock above the question".
- **K3.** In de tabel *Results* staat de rij "Completion" met de waarde "unknown". Dat is
  `completionStatus`, en een docent weet niet wat het betekent.
  *Opgelost*: de waarde staat in docenttaal (finished, not finished, not started, unknown). Bij
  "unknown" staat erachter wat Completion betekent en dat niets in deze toets het zet, zonder gevolg
  voor de score.
- **K4.** Het paneel *Preview settings* van een toets is vol: draw number, *Answers*, *Run to the
  end*, *The clock*, *Show* en *Student needs* met de profielen. Dat is hetzelfde patroon als H7
  bij de vraag-preview. Voorstel: draw number, *Answers* en *The clock* zichtbaar laten en de rest
  onder *More settings* zetten.
  *Opgelost*: draw number, *Answers*, *Run to the end* en *The clock* zichtbaar; *Show* en *Student
  needs* onder *More settings*. Dat klapt vanzelf open als daar iets anders dan de standaard staat.
- **K5.** Na *Previous question* naar een ingeleverde vraag is *Submit* weer actief. Niet
  nagegaan wat een tweede inlevering doet (max-attempts 1).
  *Opgelost*: in een part met individual submission blijft een ingeleverde vraag ingeleverd
  (max-attempts 1). Bij terugkeren staat *Submit* uit, de vraag is niet te bewerken en een
  statusregel zegt waarom.
- **K6.** De kop van de tabel *Results* noemt de productnaam ("Citolab"). Dat mag volgens H7
  alleen in About of in een melding over de player. Als kolomkop is "Player" genoeg; de melding
  eronder kan de naam noemen.
  *Opgelost* (besluit lead): de kolomkop heet "Citolab player".
- **K7.** Na herstel is *Submit* uit zodra de tijd op is, maar in de uitsnede
  ([05](walkthrough-try-the-test-2026-12-23/05-tijd-op-na-herstel.webp)) is dat nauwelijks te zien.
  De melding erboven zegt het wel. Ook staat *Planets in order*, de vraag waarop de leerling stond
  toen de tijd op was, aan het eind als "not handed in" en niet als "the time ran out": het model
  telt alleen de vragen die daarna wegvielen als door de tijd overgeslagen.
  *Opgelost* voor *Submit* en elke andere uitgeschakelde knop op de pagina: grijze vulling,
  gestippelde rand, tekst 5,2:1 op de vulling; in forced colors GrayText.
  *Opgelost* ook het tweede deel: de vraag op het scherm toen de tijd op was, nog niet ingeleverd,
  krijgt aan het eind "not handed in, the time ran out", net als de vragen erna in de verlopen
  sectie, part of toets. Dat geldt bij *Next question* en bij *Finish test*. Vragen die de
  leerling eerder open had en zonder antwoord verliet, blijven "not handed in". In een simultaneous
  part telt de tijd niet als reden voor de vraag op het scherm, want de bewaarde antwoorden worden
  nog verwerkt (info§2.8.2). Vastgelegd in `test-time-limits.test.ts` ("which questions the time
  took").

## Na herstel

Dezelfde doorloop opnieuw gedraaid op 04dd3b2 met de wijzigingen:
- Bij 0:00 staat de melding onder de regel en is *Submit* uit
  ([05](walkthrough-try-the-test-2026-12-23/05-tijd-op-na-herstel.webp)).
- *Next question* beëindigt de toets in editor en speler tegelijk; er is geen route-verschil meer.
- Het eindoverzicht noemt alle vijf vragen. De marge legt de stop van Citolab uit in docenttaal
  ([06](walkthrough-try-the-test-2026-12-23/06-einde-na-herstel.webp)).

## Wat de docent ziet

Tijdens de toets staat in de marge per ingeleverde vraag de score, en de regels die beslisten.
Aan het eind staan de totaalzin, de lijst per vraag, de tabel met editor en speler naast elkaar en
de toetsfeedback. Met H1–H4 opgelost klopt dat beeld. Het lezen gaat het snelst bij de totaalzin
en de lijst. De tabel is voor wie de twee spelers vergelijkt (K3 en K6).

## Getest

- Nieuwe e2e `apps/web/e2e/test-preview-time-up.spec.ts` (H1, H2, H4): een sectie met
  `max-time` 60 in een nonlineair part, met een vastgezette klok die 70 s wordt doorgespoeld.
  Daarna moet er een statusmelding staan, moet *Submit* uit zijn en moet *Next* de toets beëindigen
  in editor en speler, zonder route-verschil. De lijst aan het eind noemt de niet-ingeleverde
  vragen met hun reden.
- `test-default-score.spec.ts` controleert de nieuwe melding (H3) en de vraag die niet is
  ingeleverd (H4).
- Vitest `compat.test.ts`: `unknownInOutcomeProcessing`.
