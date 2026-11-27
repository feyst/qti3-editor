# Variant B (stap 6) — rationale: "Velden, zoals in Word"

Prototype: [index.html](index.html). Waar elk element zit: [kaart.md](kaart.md). Bouwen en testen:
[bron/](bron/) (zie `bron/README.md`).

## De richting

Een variabele vraag is een gewone vraag waarin sommige woorden **velden** zijn. Dat kent een docent
al uit Word: een datum of paginanummer in de tekst, grijs als de cursor erop staat, **Alt+F9** voor
de code, **F9** om bij te werken. Hier:

- **Ctrl+F9** op het geselecteerde woord `a` opent *Make it a variable* met de naam `a` en de
  voorstelling "a random whole number from 2 to 9". OK maakt van het woord een veld
  (`qti-printed-variable`) en een templatedeclaratie met `qti-random-integer`.
- Het **juiste antwoord** typ je als formule onder de vraag: `a × b`. Terwijl je typt staat eronder
  "Reads as: PRODUCT(a, b)", de canonieke notatie van stap 4 (ADR 0034).
- Boven het vel staat een **strook met vijf trekkingen**. Elke trekking is een echte run van de
  template processing van de app, met een eigen seed. Je ziet meteen of het klopt: a, b en het
  antwoord per trekking. Een slot zet een trekking vast, *Draw again* (F9) trekt de rest opnieuw,
  *Try draw n…* laat je het item maken met die waarden en geeft de score.

Wat er niet is: een aparte "template-editor". Alles wat het vel niet kan tonen, staat in de werkmap
van stap 4: het **Variables**-blad zegt elke variabele in een zin, met een kolom per trekking, en het
**Rules**-blad toont de template processing als groep *Before the student starts*, vóór de scoring.

## Voor wie

- **De docent.** Typt "What is a × b?", selecteert `a`, drukt Ctrl+F9 en Enter, doet hetzelfde met
  `b`, klikt *Correct answer…* en typt `a × b`. Ziet vijf sommen. Ziet dat 7 × 7 erbij zit, gaat
  naar *Variables*, typt bij *Conditions* "a ≠ b". Heeft geen expressie, geen identifier en geen
  `qti-` gezien.
- **De gevorderde auteur.** Maakt een berekende variabele `avg = (a + b) ÷ 2` en zet het veld op
  "2 decimals". Laat een antwoord alleen verschijnen "when a is even". Zet een trekking vast om een
  randgeval te bewaren terwijl hij de rest opnieuw trekt, en probeert die trekking uit.
- **De expert.** Opent *Rules* en ziet `SET a = RANDOM_INTEGER(2, 9)`, `CONSTRAINT NOT(MATCH(a, b))`,
  `SET CORRECT RESPONSE = PRODUCT(a, b)`. Zet *QTI names* aan, gebruikt *More* voor `base`,
  `index`, `delimiter`, `field`, `mapping-indicator`, `param-variable`. Bewerkt template processing
  die niet in de herkenningsvorm past in *Rules*.

## Waarom zo

1. **Het veld is het mentale model.** Een docent hoeft niet te leren wat een templatevariabele of
   een printed variable is: het is "een woord dat elke keer iets anders is". Ctrl+F9, Alt+F9 en F9
   zijn de Word-toetsen voor velden; wie ze kent, kent ze hier. Wie ze niet kent, heeft de knop
   *Make it a variable* en de strook *Draw again*. Een veld telt voor de cursor als één teken (zoals
   in Word) en is een tabstop: Enter opent de getalopmaak in Properties.

2. **Formules in gewone rekentekens.** `a × b`, `(a + b) ÷ 2`, `a ≠ b`, `a is even`. Een kleine
   parser maakt er QTI-expressies van (`qti-product`, `qti-divide`, `qti-not(qti-match)`,
   `qti-match(qti-integer-modulus(a, 2), 0)`) en leest ze voor in de notatie van stap 4. Een fout
   staat onder het veld in een zin ("A value is missing at the end") en in Problems.
   - `=` wordt `qti-match` voor gehele getallen en `qti-equal` voor decimale (exact vergelijken
     van floats is een valkuil).
   - `÷` geeft altijd een decimaal getal, dus `avg` wordt float en krijgt vanzelf een
     getalopmaak.

3. **De editor regelt SHOW-01 zelf.** "Laat dit antwoord alleen zien als a even is" kan in QTI niet
   direct: zichtbaarheid werkt alleen met een identifier-variabele, en die moet gelijk zijn aan de
   **identifier van de keuze**. De editor maakt daarom een schakelaar `SHOW_D` die in de template
   processing `D` of `NONE` wordt, en zegt in de statusregel waarom ("A choice cannot show or hide
   by itself (SHOW-01), so the editor made the variable SHOW_D …"). De docent ziet alleen "only when a is even",
   en in de trekking "hidden in this draw".
   - Met de engine nagegaan: in elke trekking volgt de schakelaar de pariteit van `a`.
   - Een eerste versie gaf de schakelaar de waarde `yes`/`no`; dan verschijnt de keuze nooit. Die
     fout ligt voor de hand; daarom maakt de editor hem en niet de auteur.

4. **Trekkingen naast elkaar, niet één voorbeeld.** Eén trekking laat niet zien of een voorwaarde
   werkt; vijf wel (spec-brief, valkuilen). De trekkingen draaien door `runTemplateProcessing` uit
   `packages/qti-model`, met een seed per kaart, zodat een vastgezette trekking echt dezelfde blijft
   (ADR 0014 punt 2). Een onmogelijke voorwaarde ("a > 20") geeft in elke kaart "conditions not met
   in 100 tries" en een melding in Problems: precies het ADR 0014-gedrag, met de startwaarden of
   leeg (ADR 0021).

5. **Try it hoort bij een trekking.** *Try draw 2…* opent een rij onder de strook met de vragen van
   het item. *Check* draait `createItemSession` met de templatewaarden en juiste antwoorden van die
   trekking (ADR 0033: templatewaarden blijven vast over pogingen). Zo test je de formule van het
   antwoord met concrete getallen: 9 × 6 = 54 geeft 1 punt, 55 niet.

6. **Eén werkmap, één taal.** Het Variables-blad is het blad uit stap 4, uitgebreid met templateregels
   en een kolom per trekking. Rules krijgt één groep erbij, bovenaan, omdat template processing
   vóór de leerling begint. De herkenningsvorm heeft een vaste volgorde: waarden, berekende waarden,
   voorwaarden, schakelaars, juiste antwoorden, startwaarden. Wat daar niet in past, bewaart de editor
   en is alleen in Rules te bewerken, zoals bij de scoring (ADR 0034).

## Wat het opoffert

- **Niet alles staat op het vel.** Voorwaarden en startwaarden staan in *Variables*; de docent moet
  weten dat dat blad bestaat. De statusbalk heeft de knop altijd zichtbaar, en een warning ("the
  question changes with each draw, but the correct answer is fixed") wijst ernaartoe.
- **Velden zijn klein.** Een veld in de tekst is één teken voor de cursor. Wie de naam wil
  veranderen, moet het veld openen (Enter of Properties), niet erin typen. Dat is Word-gedrag, maar
  voor sommigen onverwacht.
- **De formuletaal is beperkt.** Alles wat buiten `+ − × ÷`, vergelijkingen, `and/or/not`,
  `is even/odd` en een paar functies valt, gaat via *Rules › Evaluate formula* (stap 4). Bewust: de
  docent leert een paar tekens, niet de expressietaal.
- **Typen raadt de editor.** Een gewone docent kiest nooit "integer" of "float"; de editor leidt het
  af uit de soort en de formule. Wie een ander type wil (bv. string), moet naar *Rules*.
- **Template-block/-inline, else-if, exit-template en andere keuzesoorten** zijn ontworpen (zie de
  kaart) maar niet klikbaar. Ze volgen dezelfde patronen (*Show only when…*, *Insert rule*).

## Bevindingen voor anderen

- **Rule catalog, AUTH-02 (lege keuze).** Een keuze met alleen een `qti-printed-variable` erin (bv.
  `[[p]]` = a × b als antwoordoptie) geeft AUTH-02 "Lege keuze", want `normalize-space(.)` is leeg.
  Zo'n keuze is niet leeg; de leerling ziet een getal. Voorstel voor de spec-analist:
  `qti-printed-variable` toevoegen aan de lijst van elementen die inhoud zijn. Gevonden bij de
  validatie van `all.xml` (alle zes paden).
- **Engine.** `runTemplateProcessing` gaf `attempts` en `constraintsFailed` terug; dat was precies
  genoeg voor de 100-pogingenmelding. Geen wijziging nodig.

## Hoe getest

- `bron/paths.mjs` loopt de zes paden met het toetsenbord en de muis door: 33 controles, **0 fouten
  in Chromium en WebKit**. Het controleert de UI, de XML en de uitkomst van de engine (bv. het juiste
  antwoord per trekking is a × b, de schakelaar volgt a, een vastgezette trekking blijft gelijk na F9,
  Try it geeft 1/2, 2/2 en 1/2).
- `bron/axe.mjs`: axe op 9 toestanden (leeg vel, dialoog, gevuld vel, veldeigenschappen,
  antwoorddialoog, Try it, Variables, variabele-eigenschappen, Rules), licht en donker: **schoon in
  Chromium en WebKit**.
- De XML van vier toestanden (`chromium-item.xml`, `webkit-item.xml`, `all.xml`, `start.xml`) is
  XSD-geldig in libxml2 (`spec/tools/validate.mjs`) en Xerces (`validate-xerces.mjs`). De rule
  catalog geeft alleen de AUTH-02-warnings hierboven.
