# Doorloop adaptief item met hints (ontwerper-b, 24-12-2026)

Opdracht (lead, 24-12): als docent een adaptief item vanaf nul bouwen, met een vraag, twee
hintknoppen, een finish-knop, feedback per hint en een eindscore. Daarna doorspelen in Try it en
in de Citolab-kolom. Vastleggen waar de docent vastloopt, waar de twee spelers verschillen en of de
export XSD-geldig is.

Basis: 173ca68 met de stapel van batch 30 van ontwerper-b (walkthrough-scoring,
end-attempt-feedback-v2, end-attempt-adr-props). Venster 1280×720 (Chromium, Playwright), alles
met toetsenbord en muis zoals een docent het doet. Het script blijft als regressietest:
`apps/web/e2e/walkthrough-adaptive-hints.spec.ts`.

## Het item

- Tekst "Which gas do plants take in?" en een meerkeuzevraag (Oxygen, Carbon dioxide; goed: B).
- "Stuck? [Hint 1]" met hint "Think of what you breathe out."
- "Still stuck? [Hint 2]" met hint "Its formula is CO2."
- "Give up? [Show the answer]": doel *finishes the question*, met *Add feedback after pressing*:
  "The answer is carbon dioxide."
- Eindscore: 1 punt voor de vraag (standaardvorm, ADR 0029 §2a); Scoring zegt Maximum points 1.

## Export

De XML uit de XML-weergave is geldig volgens beide validators van `spec/tools` (libxml2 en
Xerces): "1 valid, 0 invalid". Hij heeft `adaptive="true"`, drie booleaanse
responsedeclaraties, FEEDBACK `multiple identifier`, `count-attempt="false"` bij de hints en
`count-attempt="true"` bij de finish-knop. Er is één afrondingsregel, alleen over de twee
hintknoppen (ADR 0029 §2e). De regressietest controleert dit elke keer
(`expectXsdValid`).

## H-punten (opgelost in deze patch)

- **H1. Een knop indrukken in de Citolab-speler deed niets in de editor.** De speler beëindigde de
  poging zelf (`end-attempt`-event, info§5.45). De kolom "What happened" en de engine merkten niets.
  Bij de volgende Submit gaf de speler alle eerder ingedrukte knoppen nog als `true` door. De engine
  zag dan een hintverzoek in plaats van een inzending: het item werd nooit afgerond en de score
  telde niet.
  Opgelost: `mountPreviewItem` heeft `onPress`. De adapter vangt het event af voordat de speler het
  ziet, en Try it beëindigt de poging zelf met `endAttempt({ pressed })`. Engine en speler draaien
  dan dezelfde poging. End-attempt-responsen tellen niet meer als antwoord in `responses()`.
  Vóór elke poging zet de adapter alle knoppen terug, zodat alleen de knop die de poging beëindigt
  true is (info§5.45). (`packages/preview-citolab/src/index.ts`,
  `apps/web/src/shell/CitolabPreview.tsx`)
- **H2. De engine toonde een hint nooit.** Een hint met `count-attempt="false"` telt niet als
  poging. Daardoor bleef `attempts` 0 en gold voor de zichtbaarheid "vóór de eerste poging": de
  startwaarden, dus geen hint. Maar de regels waren wel gedraaid. In de kolom stond daarom
  "HINT_… does not show", terwijl de speler de hint wel toonde.
  Opgelost: `feedbackVisibility` krijgt `submissions` (alle beëindigde pogingen, ook die niet
  tellen); "vóór de eerste poging" kijkt daarnaar. `sitting.ts` geeft het door.
  (`packages/qti-model/src/rp/feedback-visibility.ts`, test met info§5.45.3)
- **H3. De popover van de hintknop viel onder het venster.** Bij een knop laag op de pagina stond
  "Go to the hint" buiten beeld en was die niet te bereiken (1280×720; WCAG 1.4.10, 2.4.11).
  Opgelost: de popover gaat boven de knop staan als hij er onder niet past, wordt nooit hoger dan
  het venster (scrollt dan) en wordt opnieuw geplaatst als hij groeit (Try it).
  (`packages/editor/src/view/interactions/popover.ts`, `apps/web/src/app.css`)
- **H4. De spelers verschilden over "klaar".** Na een hint en dan een gewone Submit zei de editor
  "done" en Citolab "not done". Oorzaak: de speler bewaart een boolean als tekst, en `qti-not` van
  de tekst "false" is false. Daardoor gold de afrondingsvoorwaarde in de speler niet.
  Opgelost in de adapter: een niet-ingedrukte knop wordt NULL in plaats van "false". De regels van
  de editor lezen NULL als "niet ingedrukt" (de `qti-is-null`-tak van ADR 0029 §2a). Na de fix
  meldt de kolom geen verschil meer.
- **H5. Op de pagina heette elk hintblok "Feedback with its own condition".** Opgelost: "Hint,
  shown after the student presses its button" en "Feedback, shown after the student presses the
  button" (`nodeViews.ts`, sleutels `editor.page.object.feedbackHint` en `.feedbackPressed`).
  Properties toonde al de knop als voorwaarde (vorige delta).

## Waar de spelers verschillen (na de fixes)

- **P1. Citolab zet een knop niet terug.** Een ingedrukte knop blijft `true` in de speler, ook bij
  de volgende poging, en false wordt de tekst "false". De adapter vangt het op (H1, H4). In een
  echte afname met Citolab blijft het een verschil. Melden aan de eigenaar van de Citolab-updates
  (model-dev), om bij 10.0 te controleren.
- **P2. Een hint verschijnt in de speler direct; in de kolom staat hij per poging.** Dat is
  hetzelfde gedrag, alleen anders verteld. Geen verschil in score of afronding meer.
- **P3. FEEDBACK van de speler bevat een object (opgelost, tweede patch).** Onder *Details* stond
  bij "This player" voor FEEDBACK "[object Object] HINT_HINTREQUEST". `qti-multiple(qti-variable
  FEEDBACK, …)` levert in 9.6.2 een geneste lijst met hele variabelen als leden. De adapter leest
  die nu plat en per waarde (`outcomeValue` in `packages/preview-citolab/src/compat.ts`, info§5.95).
- Score en afronding: in alle doorgespeelde paden gelijk. Die paden waren: hint, hint, fout;
  hint, goed; finish. De kolom meldt "0 differences between player and editor".

## K-punten (opgelost in de tweede patch, `ontwerper-b-walk-adaptive-k-on-173ca68.patch`)

- **K1. Scoring noemde de knoppen "Question 2–4".** Een knop is nu geen vraag meer in Scoring
  (`Question.button` in `scoring/model.ts`; knoppen hebben eigen nummers). *Points* heeft één rij
  per vraag en daaronder de zin "The buttons “Hint 1”, “Hint 2”, “Show the answer” give no points:
  they end the attempt, and a rule can ask whether one was pressed." *Try scoring* heeft een groep
  *Buttons* met een vinkje per knop ("Pressed “Hint 1”"), en *Use correct answers* slaat de knoppen
  over. In de formulekiezer staat een knop als "“Hint 1” is pressed".
- **K2. Properties van een knop toonde "Scoring: Not scored" met drie zinnen.** Nu staat er één zin:
  "A button gives no points: pressing it ends the attempt. The points are in the questions."
- **K3. "What happened" toonde namen uit de XML.** Nu staat er "Answered: Button “Hint 1”
  pressed." en "Question 1 = Carbon dioxide". Een feedback zonder eigen woord heet naar zijn eerste
  woorden: "“Think of what you breathe out.” shows.". Met *Show QTI names* volgt de naam tussen
  haakjes.
- **K4. Na afronding zei Try it "no attempts are left".** Bij een adaptief item staat er nu "The
  preview is over: the question is done." (info§2.2.2.3).
- **K5. De finish-knop toonde "Students can answer again after the hint".** Bij een finish-knop
  staat er nu "Students can answer again until they press this button (makes the whole item
  adaptive)".
- **K6. De kolom "Maximum" viel bij 1280 breed half weg.** De cellen van de puntentabel hebben nu
  minder ruimte aan de zijkanten, en de kolommen voor de vraag en de punten zijn 7rem in plaats van
  8rem. Gemeten bij 1280×720: de tabel is 490 px breed in een ruimte van 522 px; daarvoor was dat
  529 px. De regressietest controleert het met `toBeInViewport({ ratio: 1 })`.
- **K7. Een fout antwoord rondt het item af.** De popover en Properties van een hintknop zeggen het
  nu: "Handing in an answer finishes the question, also a wrong one." De vorm "opnieuw proberen"
  (ADR 0029 §2c, ADR 0042 herstelpunt 1) is daarna gebouwd (derde patch): Item properties ›
  *After a wrong answer, the student can try again*. De popover en Properties van een hintknop
  verwijzen er nu naar.

## Getest

- Regressietest `walkthrough-adaptive-hints.spec.ts` (Chromium en WebKit).
- Unit: `feedback-visibility.test.ts` (submissions, info§5.45.3).
- Bestaande specs na de fix: interaction-endattempt, citolab-preview, feedback-preview, en de
  previewtests van preview-citolab en apps/web.
- Tweede patch: dezelfde regressietest, nu ook voor K1–K7; unit `plainNames.test.ts` (knoppen,
  namen), `answerWords.test.ts` (`feedbackWords`) en `compat.test.ts` (`outcomeValue`).
  `citolab-preview.spec.ts` gebruikt de nieuwe namen.
