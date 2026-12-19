# Ontwerpvraag 12.1 · Preview van een hele toets met de Citolab-player (variant A)

Status: voorstel van ontwerper-a, 2026-12-19. Prototype: [index.html](index.html), statisch, opent in
de browser en gebruikt `00-visuele-richtlijn/definitief/tokens.css`.

## De vraag
Een docent kan een item in de echte player bekijken (Preview, Ctrl+F2, ADR 0052). Voor een toets kan
dat niet: in een toetstab doet Ctrl+F2 niets (`bindCommands.ts`: `hasItem`). *Try the test* in het
paneel (ADR 0046, kaart §9) laat één kandidaat met vaste antwoorden door onze eigen engine lopen en
toont uitkomsten en route, maar de docent ziet de vragen nooit zoals de student ze krijgt. Gevonden
door ontwerper-d (stand 18-12, "Ontwerpvraag: een Citolab-preview voor een hele toets").

## Voor wie
De docent die een toets heeft samengesteld en wil weten: "Wat krijgt een leerling te zien, in welke
volgorde, en wat gebeurt er als hij vraag 4 fout heeft?". Hij kent Word's Afdrukvoorbeeld en de
diavoorstelling van PowerPoint: je kijkt, je bewerkt niet, en dezelfde toets brengt je terug.

## Het ontwerp
**Eén gebaar, één naam.** Preview (Ctrl+F2) werkt in een toetstab precies zoals in een itemtab
(woordenlijst W4). Dezelfde toets brengt je terug. Shift+F5 is *Start again*. Er komt geen tweede
knop of menu.

**Drie stroken, zoals de item-preview (ADR 0052 variant C):**
1. **Midden: de toets zoals de student hem krijgt**, in de Citolab-player (`qti-test` met
   `test-navigation`, `test-prev`, `test-next`). Boven het vel staat waar de student is: "Part 1 ·
   Section “Warming up” · Question 3 of 8", en de resterende tijd als er een tijdslimiet is.
   *Previous* staat uit in een lineair part, met de reden als tooltip. Aan het eind toont de player
   de test feedback met `access="atEnd"`.
2. **Kantlijn *What happened*: de route volgens onze engine.** Per vraag staat er "right · 1 of 1
   point". Een sprong of overgeslagen sectie is een kaartje met de regel in docenttaal en de waarde
   die werd gelezen: "When the score of “Warming up” is less than 2, go to “Practice”. It was 1".
   Daaronder staat *Show the rule*, dat de regel in de toets opent. Aan het eind staan de uitkomsten
   in twee kolommen, *This editor* en *Citolab*. Bij elk verschil staat *Players can differ*, met
   dezelfde regel als in ADR 0052 punt 1.
3. **Rechts *Preview settings*** (woordenlijst W4 en W18):
   - **Answers.** De keuze is *I answer myself* (standaard), *All right*, *All wrong*, *First section
     wrong, the rest right* of *Nothing answered*. Bij een andere keuze dan de eerste wordt *Run to the
     end* actief.
   - **The clock.** Die loopt (standaard) of staat stil.
   - **Show.** *Points after each question* en *Questions that were not drawn*.

**Try the test verdwijnt als losse tab.** Dat volgt properties-opbouw §1 en woordenlijst W4. Wat het
deed, zit nu in Preview:
- de antwoorden-keuze en het trekkingsnummer staan in Preview settings;
- de route staat in de kantlijn;
- *Run* heet nu *Run to the end*.

Zo blijft er één plek over om een toets te proberen, met de echte player erbij.

**Problemen.** De toetsregels (TEST-*) staan als kaartjes in de kantlijn, met F8, zoals ADR 0052
punt 6. Hier komen twee kaartjes bij:
- "Question “x” is not in the package" (de player slaat het over, onze engine ook);
- "The player stopped: …" wanneer `qti-test` een fout gooit. De preview blijft dan bedienbaar en de
  uitkomsten van onze engine blijven staan, zoals ADR 0052 punt 1 voor een item.

**Sectiebestanden en gedeelde teksten** worden uit het pakket opgelost, met dezelfde facade als
`createTestSession` (`options.sections`, ADR 0046 §2). De student ziet geen verschil.

## Waarom zo
- **Word-model.** Afdrukvoorbeeld bewerkt niet en heeft één toets heen en terug. Dat kent de docent.
- **Consistent met ADR 0052.** Het zijn dezelfde drie stroken, dezelfde kaartjes en dezelfde
  *Players can differ* als bij een item. Een docent die de item-preview kent, hoeft niets nieuws te
  leren.
- **Twee engines naast elkaar zijn hier nuttiger dan bij een item.** Toetslogica (branch rules,
  precondities, selectie, outcome processing) is precies waar players uiteenlopen. De kantlijn laat
  zien waarom de route is zoals hij is. De player laat zien wat de student echt krijgt.
- **De antwoorden-keuze van Try the test blijft.** Een docent die een sprong wil testen, wil niet
  acht vragen invullen. *Run to the end* doet dat in één klik.

## Wat het opoffert
- **Geen bewerken in de preview.** Wie een regel wil aanpassen, gaat via *Show the rule* terug naar
  de toets. Dat is bewust, zoals bij Afdrukvoorbeeld.
- **De kantlijn vraagt ruimte.** Bij 1280 px blijft er 640 px over voor het vel. Bij smallere
  vensters klapt Preview settings dicht tot een knop, net als bij de item-preview.
- **Met *Run to the end* volgt de player niet.** Citolab kan geen antwoorden "invullen". Dan toont
  het midden de eindpagina van onze engine, met de zin "Answered by the preview, not by the player".
  De kolom *Citolab* blijft dan leeg.
- **De klok loopt echt.** Wie een tijdslimiet van 60 minuten wil zien aflopen, zet *The clock* op
  *Stands still* en kijkt in de kantlijn naar de tijd volgens onze engine (`session.time()`). Een
  snelle "spoel vooruit" is er niet.

## QTI die het raakt
`qti-assessment-test`; `qti-test-part` (`navigation-mode`, `submission-mode`);
`qti-assessment-section` (`visible`, `keep-together`); `qti-selection`, `qti-ordering`;
`qti-branch-rule`, `qti-pre-condition`; `qti-time-limits` op alle niveaus;
`qti-item-session-control` (`max-attempts`, `show-feedback`, `allow-review`, `show-solution`,
`allow-comment`, `allow-skipping`, `validate-responses`); `qti-test-feedback` (`access` during en
atEnd); `qti-outcome-processing`; `qti-rubric-block` op toets-, part- en sectieniveau;
`qti-assessment-section-ref`; `QTI_CONTEXT` en de seed (`qtiContext` van `qti-test`); PNP via
Student needs.

## Open punten voor de bouw (eerst een spike)
Wat `qti-test` in 9.6.2 ondersteunt, staat niet in onze documentatie. Een spike van een halve dag
legt vast wat de player doet met:
1. branch rules en precondities;
2. selectie en ordening;
3. tijdslimieten;
4. `navigation-mode` en `submission-mode`;
5. test feedback;
6. section-refs. Die laadt de player via een URL, dus ze moeten uit het pakket als blob of
   via `testXML` met opgeloste refs.

Wat de player niet ondersteunt, wordt een vaste *Players can differ*-regel in de kantlijn. Dan
krijgen we geen stille afwijking. Dit gaat als issue naar `citolab-issues.md`.

## Wie het bouwt (voorstel)
- **ontwerper-c**: de spike en de UI. Zij bouwde de item-preview (ADR 0052) en krijgt Preview
  settings al toegewezen (na Try it). Preview van een toets is dezelfde weergave met een andere
  speler in het midden.
- **model-dev**: niets nieuws verwacht. De kantlijn volgt de player stap voor stap met
  `createTestSession`, die al `submit`, `next`, `goto`, `finish`, `time` en `decisions` heeft. Alleen
  als de spike een gat laat zien (bijvoorbeeld de antwoorden van de player overnemen), komt er een
  kleine aanvulling.
- Volgorde: na Preview settings van ontwerper-c, omdat het die strook hergebruikt. Omvang M.
