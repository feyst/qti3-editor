# Doorloop: toets met gedeelde tekst, feedback per scoreband en rubriek (23 dec 2026, ontwerper-c)

Gespeeld als docent met Playwright (`apps/web/e2e/walkthrough-shared-text.spec.ts`, schermafbeeldingen met
`WALK_SHOTS=<map>`; de beelden in `walkthrough-gedeelde-tekst-2026-12-23/` zijn van na het herstel, `voor-*.webp` van
ervoor). Weg: pakket Bees met een gedeelde tekst "The life of
a bee" en drie vragen die ernaar verwijzen; nieuwe toets, de drie vragen erin (Add items…), instructies voor
scorers (de rubriek), feedback per scoreband (80% en 40%, Test score › Add feedback…), Check, Try the test (alle
vragen beantwoord, tot het einde), Export for delivery, de export zelf opnieuw geopend. De doorloop is nu een
e2e-test; hij bewaakt ook dat de export XSD-geldig is (toets en manifest, beide validators) en dat de scorer-rubriek
en de beide feedbacks na heropenen er nog zijn.

## Goed gegaan

- Try the test toont de gedeelde tekst boven elke van de drie vragen (`08-try-the-test.webp`); de rubriek voor
  scorers staat niet bij de student en de log zegt waarom ("Not shown, because it is for scorers and this preview is
  a student").
- De scoreband werkt: 2 van 3 punten = 67% geeft "Almost there" met zijn tekst (`09-try-the-test-ended.webp`).
- De export bevat `stimuli/bees.xml`, `view="scorer"` en twee `qti-test-feedback`; heropend staat alles er weer.

## Hersteld (eigen gebied, met test)

- **K1** In Try the test stond het percentage als `66.666666666666667`. De tabel Results toont nu `66.67`
  (`shortNumber` in `RunResult.tsx`; de waarde zelf blijft ongemoeid). Test: `test/shortNumber.test.ts` en de doorloop.

## Daarna hersteld (24 dec, eigen gebied, met tests; de doorloop bewaakt ze)

- **K2** Add instructions staat in de werkbalk, in de groep Add (nooit onder "…"), en staat direct in het rijmenu
  van een sectie (`03-instructions-added.webp`).
- **K3** Eén Esc brengt je uit de tekst van instructies of feedback terug, als de cursor in een gewone alinea of kop
  staat; in een lijst of tabel selecteert Esc nog eerst het blok, zoals op een pagina. Teksten bijgewerkt.
- **K4** Het paneel van instructies: een losse hint nam kolom 2 van het raster (`grid-column: 2`), waardoor labels en
  lijsten werden samengedrukt. In `test.css` neemt zo'n hint de hele rij (`voor-04-…` tegenover
  `04-rubric-for-scorers.webp`).
- **K5** Een vraag met een gedeelde tekst krijgt in het overzicht het teken ¶ met een tooltip ("Uses the shared text
  “The life of a bee”") en dezelfde zin in de rijbeschrijving voor schermlezers. Test: `stimulusTitles.test.ts`.
- **K6** Staat Test score op Sum, dan zegt de dialoog Add feedback in één zin dat de banden in punten tellen, met de knop
  "Use percentage" (zelfde control-id als de keuzerondjes: `test.score.percent`). De banden die er al zijn, gaan mee
  (`05-add-feedback-in-points.webp`).
- **K7** De feedbackregels staan op drempel, hoogste eerst, en "Add feedback…" staat boven de tabel, altijd in beeld
  (`voor-10-…` tegenover `06-feedback-bands.webp`).

## Vervallen of elders gedaan

- **K8** Export-bevestiging: gedaan in c23317e.
- **K9** De melding "Citolab stopped while working out the results (e.calculate is not a function)" is H3 van
  ontwerper-a (`ontwerper-a-try-the-test-on-173ca68.patch`). Met die patch erbij gespeeld (24 dec): de marge zegt
  "The Citolab player cannot work out all results of this test: it does not know qti-outcome-maximum. Its column
  shows what it had by then; the column of this editor is complete." Dat klopt voor deze toets.

## Open, voor de lead

- **K10** (toetsweergave) In de feedbacktabel valt "Delete" bij 1400 px nog half buiten beeld (`06-feedback-bands.webp`);
  de tabel schuift wel opzij.
- **K11** (ontwerper-a, bij H3) De melding noemt `qti-outcome-maximum`, een XML-naam in een zin voor de docent; en de
  tabel Results toont bij Feedback de code `FB_1` in plaats van de titel "Almost there".
