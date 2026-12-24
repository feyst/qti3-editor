# Doorloop scoring en feedback als docent (ontwerper-b, 23 december 2026)

Basis 7a33916. Gedaan met een gescripte doorloop in de web-build (Chromium), als docent: per vraagsoort
punten, deelpunten en feedback instellen en nakijken in Try scoring (Scoring-tab), Try it (Ctrl+Shift+F2)
en de Preview van het item. De toets (Try the test) is niet opnieuw doorlopen; die kwam vorige ronde aan bod.

Drie vraagsoorten:

1. Meerkeuze met twee goede antwoorden (7 en 11 van 7, 8, 11, 9), deelpunten per antwoord, feedback onder de
   vraag en feedback bij een antwoord.
2. Short answer met twee geaccepteerde antwoorden ("Great White", "white shark"), hoofdletters.
3. Match pairs (France, Spain naar Paris, Madrid, Rome), punten per paar.

## Wat klopte

- Meerkeuze, punten per antwoord: 7 geeft 1, 7 en 11 geeft 2, 7 en 8 geeft 1, alleen foute antwoorden 0; een
  negatief getal bij een antwoord haalt punten af (7 en 8 met 8 op -1 geeft 0). Maximum 2 in Scoring.
- "Let students pick up to 2" komt vanzelf als je een tweede goed antwoord aanwijst bij "One answer"; de pagina
  vraagt het eerst. Dat werkte duidelijk.
- Feedback bij één antwoord ("Inside one answer", kies het antwoord): staat in de pagina onder dat antwoord; in de
  Preview komt hij na Submit bij het gekozen antwoord. Feedback onder de vraag ("answered right") werkt.
- Short answer: de popover heeft Accepted answers, Ignore capitals en een eigen Try. In Try scoring geeft
  "Great White" 1 en "white shark" 1; zonder Ignore capitals geeft "great white" 0.
- Match pairs: de tabel Points per answer toont alle zes paren (France naar Paris, enzovoort). Ticks in de
  pagina worden 1 punt per goed paar; Maximum 2.

## H-punten (hoog, een docent loopt hierop vast of krijgt een verkeerd getal)

- **H1. Try it zegt "Score 0 of 2 · not correct" bij een goed antwoord op een short answer met twee
  geaccepteerde antwoorden.** Twee oorzaken. (a) Het maximum was de som van alle geaccepteerde antwoorden (2)
  terwijl een leerling er maar één geeft; Scoring zegt terecht 1. (b) De regel zei altijd "Score 0", ook bij een
  score tussen 0 en het maximum. Hersteld: Try it neemt het maximum uit één bron, MAXSCORE van het item en anders
  `computedMaxScore` (dezelfde berekening als Scoring en Try the test); het eigen `derivedMax` van `scoreItem` is
  weg. Kan het maximum niet worden bepaald, dan zegt Try it alleen "Score n" zonder "of N". De regel noemt de
  echte score en kent "partly correct". Unit-tests in `scoreItem.test.ts` en `tryit.test.ts`.
- **H2. In Try it staat de feedback bij een antwoord in de antwoordtekst.** Antwoord "8" met feedback "8 is even…"
  werd "88 is even, so it is not prime." Hersteld: Try it laat de feedback in een antwoord weg. Unit-test in
  `tryit.test.ts`.
- **H3. Misleidende melding na een wijziging in Scoring.** Bij "Points per answer" op een vraag met één vraag
  zei de marge: "There is more than one question now: the score is now added up per question." Hersteld:
  "The score is now worked out by rules of its own, added up per question."

## K-punten (besluiten van de lead 2026-12-23, verwerkt)

- **K1. Try it laat feedback altijd zien.** Blijft zo (Try it is voor de auteur). Elk feedbackblok draagt al een
  zichtbaar label op de rand ("Feedback, shown when the answer is right"); daar is niets aan toegevoegd.
- **K2. Preview: inline feedback plakte aan de antwoordtekst.** Opgelost in `app.css`: `.qe-player-host
  qti-feedback-inline::part(feedback)` krijgt een marge van 0.5em aan het begin. Een verborgen feedback neemt geen
  ruimte. E2E `feedback-add.spec.ts` ("stands apart"). Geen melding aan Citolab.
- **K3. Negatieve score.** De ondergrens blijft leeg (zoals de spec). De tabel Points per answer zegt nu
  "Lowest possible score: −2" wanneer de punten onder 0 kunnen komen en er geen "Total at least" is
  (`lowestPossible` in `packages/editor/src/scoring/answerPoints.ts`, unittest `lowest.test.ts`, e2e in
  `scoring-per-answer.spec.ts`).
- **K4. Hoofdlettergevoelig.** Een nieuw short answer begint met "Ignore capitals" aan (`makeFromText.ts`,
  `answerBoxFromWord`). Bestaande items blijven zoals ze zijn; spaties aan de rand blijven zoals ze zijn.
- **K5. Tabel Points krap.** Scoring-CSS: de zijkolom Try scoring mag krimpen (`flex: 0 1 22rem`, min 14rem), de
  kolommen Question en Points krijgen een minimumbreedte en de knop onder de vraag staat op een eigen regel.
- **K6. Fill in the correct answer.** Bij meer geaccepteerde antwoorden: "Fill in the correct answer (and 2 more
  accepted answers)" (`editor.interaction.try.fillMore`, meervoud). De popover tekent opnieuw na Enter, niet
  tijdens het typen (bestaand gedrag).

## Over de WebKit-contrastmelding op de PCI-preview

Niet bevestigd als echte contrastfout. `chain-pictures` in WebKit (drie keer herhaald met de axe-uitvoer aan,
op 7a33916 met mijn wijzigingen) slaagt drie van drie; de melding kwam één keer eerder en is niet te
reproduceren. De gemelde elementen (`qti-portable-custom-interaction` en een `div` erin) zijn markup van de
Citolab-speler voor een custom question met een niet-bestaande module (`myModule` in die test); er staat geen
tekst van ons op. Axe draait direct na Ctrl+F2, dus mogelijk tijdens het laden van de speler. Advies: als hij
terugkomt, in de test wachten tot `[data-player-state="ready"]` staat vóór axe draait; geen kleur van ons aanpassen.
