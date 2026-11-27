# Variant B (stap 5) — rationale: "Feedback met een wanneer-zin"

Prototype: [index.html](index.html). Waar elk element zit: [kaart.md](kaart.md). Bouwen en testen:
[bron/](bron/) (`build.sh`, `build-engine.mjs`, `paths.mjs`, `axe.mjs`).

## De richting

Feedback staat **waar de leerling hem ziet**:
- naast een antwoord;
- onder een vraag;
- of, voor de pop-up na het inleveren, in een vaste sectie **After submitting** onderaan het vel.
  Die werkt als eindnoten in Word: los van de tekst, maar in hetzelfde document.

Elk feedbackobject heeft één label, en dat label is een **zin die je kiest**:

> shown when **the answer to question 1 is wrong** ▾

De keuzes zijn de woorden van de brief:
- right;
- wrong (or empty);
- this answer;
- every question right;
- the score is at least …;
- after the hint;
- something else.

Bij elke keuze schrijft de editor in één keer drie dingen: de outcome, de regel en de koppeling
(`outcome-identifier`/`identifier`). Een docent typt nooit een identifier en ziet nooit de
response processing, tenzij hij die opzoekt in *Rules*. Daar staat de groep *Feedback* als
formules mét zinnen, na de scoring (ADR 0034).

Of het klopt, zie je met **Show as**. De situaties komen uit het item ("picks Oxygen", "asked for
the hint, then answered both right"). Elke situatie draait door de **echte item-sessie** van de
app (`createItemSession`, ADR 0033): pogingen, hintknop, adaptief, `completionStatus`. De banner
toont de waarden die eruit kwamen.

## Voor wie

- **De docent.** Klikt *Add feedback* onder de vraag en kiest "The answer to question 1 is wrong".
  Typt de tekst in het blok dat onder *After submitting* verschijnt. Kiest bij een antwoord
  *Feedback for this answer* en typt "Oxygen is what the leaf gives off". Kiest daarna *Show as ›
  Student · picks “Oxygen”* om te zien wat die leerling ziet.
- **De gevorderde auteur.** Zet een hintknop (het item wordt adaptief; de editor zegt dat). Voegt
  feedback toe bij "score ≥ 2". Verandert *Show* in *Hide*. Ziet in *The rule behind it* welke
  regel zijn feedback aanstuurt.
- **De expert.** Kiest *Advanced: result and value* voor een eigen outcome en zet die zelf in
  *Rules*. Krijgt FB-01 zolang geen regel hem zet.

## Waarom zo

1. **De zin is de koppeling.** QTI heeft geen directe band tussen "deze feedback" en "dit
   antwoord"; alleen een outcome-waarde (spec-brief, open punt 1). Een docent denkt in "als het fout
   is". Daarom staat op het tabje precies wat die band betekent, en wijzigen gaat via dezelfde zin.
   Het tabje van vlak.md ("Feedback, shown when …") wordt zo een bedieningselement. Er komt geen
   nieuw scherm bij.

2. **Een herkenbare vorm die klopt met NULL en adaptief.** Het werk zit in drie punten:
   - **"Wrong" betekent "wrong or empty".** `NOT(MATCH(R, CORRECT(R)))` is NULL bij geen antwoord,
     en NULL is onwaar: een leerling die niets invult, krijgt dan geen "fout". Daarom
     `OR(IS_NULL(R), NOT(…))`. De zin zegt het ook: "is wrong or empty".
   - **Feedback per antwoord heeft één regel per vraag.** `FB_<rid> = <rid>`, en elk inline blok
     heeft als `identifier` gewoon de keuze-identifier. Geen voorvoegsels, geen botsing tussen
     vragen, en twee of tien antwoorden met feedback kosten dezelfde ene regel.
   - **Adaptief: alleen bij een echte inzending.** Een hintverzoek draait ook de response
     processing (ADR 0029 §2a). Zonder voorwaarde toont de hintpoging dan "wrong" bij de nog lege
     antwoorden. De feedbackgroep staat daarom in `IF OR(IS_NULL(H), NOT(H))`.
     - Met de engine getest: "asked for the hint" toont alleen de hint. "Hint, then both right"
       toont de hint én "right".
     - Een eerder idee, een regel "vergeet de feedback van de vorige poging", bleek overbodig. De
       hintvorm sluit het item bij de eerste echte inzending, dus goed/fout-feedback kan niet
       blijven hangen.

   Deze vorm is ons voorstel voor "de herkenningsvorm van stap 5" waar ADR 0029 §4 naar verwijst.

3. **Pop-ups als eindnoten.** Modal feedback hoort bij het item, niet bij een plek in de tekst. Een
   aparte dialoog of tab verstopt hem. Onderaan het vel staat hij in leesvolgorde, met dezelfde
   wanneer-zin, en zie je in *Show as* als pop-up (met schaduw) wat de leerling krijgt.

4. **Eén lijst van alles.** *All feedback (n)* in het zijpaneel groepeert per soort (After
   submitting, In the text, Next to an answer), met de wanneer-zin, de tekst en een eventueel
   probleem ("Empty", "Never shown"). Enter springt naar het object (brief punt 6). Zo vindt een
   auteur ook feedback die in de gekozen *Show as* verborgen is.

5. **Overstap naar eigen regels zonder de feedback los te laten** (brief punt 3).
   - *Use own rules for scoring* maakt het scoringsdeel van de auteur, als exacte kopie (de XML is
     gelijk; getest).
   - De **groep Feedback blijft beheerd** door de feedbackobjecten, zolang hij herkenbaar is. Na
     de overstap werkt *Add feedback* dus nog gewoon.
   - Een feedbackregel die de auteur met de hand verandert, wordt een eigen regel. Het object zegt
     dan "(own rule)", en de editor raakt hem niet meer aan.
   - Dit wijkt bewust af van "alles of niets": scoring en feedback zijn in de standaardvorm al
     aparte delen (ADR 0029 §4).

6. **Voorbeeld met de echte sessie** (brief punt 4). De Show-standen uit vlak.md §8 rekenden
   "goed/fout" zelf uit. Hier rekent de engine, met dezelfde sessie als Preview: pogingen tellen,
   een hintpoging telt niet (ADR 0033), en `completionStatus` sluit het item. *Try it* houdt
   pogingen bij ("Attempt 2: hint → check · finished"). De wissel wordt gemeld met de getoonde
   feedbackteksten, in één `role=status`.

## Toegankelijkheid

- **Voor de auteur.**
  - Elk feedbackobject is een tabstop (`role=group`) met als naam de volledige zin: "Feedback,
    after submitting, shown when the answer to question 1 is wrong".
  - Het tabje is een gewone knop met `aria-haspopup=menu`; het menu werkt met ↑/↓, Home/End,
    Enter en Esc.
  - Enter gaat naar de tekst, Esc terug naar het object, Delete verwijdert. Ctrl+Z werkt.
  - *All feedback* is een lijst knoppen.
- **Voor de kandidaat.** De spec eist geen live region; dat is werk van de player. De editor borgt
  de QTI-kant: altijd `show-hide`, een `qti-content-body` en geen interacties in feedback buiten
  adaptieve items (SHOW-02).
  - De preview meldt getoonde feedback via `role=status`. Zo hoort een auteur met een schermlezer
    wat een leerling zou zien.
  - Voor de player (stap 11) adviseer ik: modal feedback als dialoog met de focus erop;
    block/inline feedback die verschijnt als polite live region.

## Wat het opoffert

- **Vaste identifiers** (`Q1_WRONG`, `SCORE_AT_LEAST_2`, `FB_RESPONSE_1`) in plaats van zelf
  gekozen namen. Daardoor is de vorm herkenbaar; wie andere namen wil, kiest *Advanced* en daarmee
  een eigen regel.
- **"Wrong" sluit "empty" in.** Wie lege antwoorden anders wil behandelen, zet *Hide* of kiest een
  eigen regel. Een aparte keuze "is empty" is denkbaar maar niet ontworpen.
- **Pop-ups onderaan** staan ver van de vraag waar ze over gaan. De wanneer-zin noemt de vraag, en
  *All feedback* groepeert. Wie de feedback bij de vraag wil zien, kiest *In the text*.
- **Score-drempels kijken naar SCORE.** Feedback op een cijfer (lookup) of op een eigen outcome kan
  via *Advanced* of een eigen regel, niet via de zin.
- **Niet gebouwd** (beschreven in de kaart):
  - feedback in gap-match- en hottext-inhoud;
  - de template-omzetting bij één vraag;
  - test-feedback (stap 8);
  - het bewerken van een feedbackregel in de regel-editor;
  - SHOW-02-vervolgvragen;
  - de Accessibility-tab.

## Hoe getest

`bron/paths.mjs` loopt de paden door via de echte UI, in headless **Chromium en WebKit**
(Playwright 1.65). Resultaat: **32 van 32 controles in beide engines**, zonder consolefouten.

1. **Goed en fout** (met het toetsenbord: menuknop, menu, typen, Esc).
   - In de XML: FEEDBACK (identifier, multiple), twee `qti-modal-feedback` met `show-hide`, en
     "wrong" met `IS_NULL`.
2. **Drie keuzes met feedback.**
   - In de XML: drie `qti-feedback-inline` in de keuzes, en één regel
     `SET FB_RESPONSE_1 = RESPONSE_1`.
3. **Score ≥ 2** via de dialoog (stelt 2 voor).
   - In de XML: `qti-gte(SCORE, 2)` na de scoringsregels.
4. **Hintknop.**
   - Het item wordt adaptief, en de editor meldt dat.
   - In de XML: de hint als feedbackblok, `count-attempt="false"` en `completionStatus`.
   - Engine: na het hintverzoek alleen de hint. Na hint plus goed: de hint, "right" en de score.
5. **Rules.**
   - De groep *Feedback* staat er in woorden en formules.
   - *Use own rules* laat de XML gelijk.
   - *Add a feedback rule › question 2 wrong* zet de regel in de groep; de tekst typ je op het vel.
6. **Show as en Try it.**
   - *Picks “Oxygen”*: alleen die antwoordfeedback en "wrong"; gemeld via de status; de banner
     toont de engine-waarden.
   - *Try it* met C en 21.6: right, de antwoordfeedback en de score, en "finished".
7. **Bewerken.**
   - De wanneer-zin is met het toetsenbord te wijzigen, en Ctrl+Z zet hem terug.
   - *All feedback* toont 8 items; Enter springt.
   - Een eigen waarde die geen regel zet, geeft FB-01 "never shown".

**Validatie**
- De XML is **XSD-geldig** in libxml2 en Xerces (na pad 3 en aan het eind, uit beide engines).
- De **regelcatalogus** van `packages/qti-model` geeft er **geen meldingen** op.

**axe-core** (WCAG 2.2 AA) is schoon in 9 toestanden, licht en donker, Chromium en WebKit:
- het lege item;
- het wanneer-menu;
- het gevulde item met Properties;
- *All feedback*;
- de scoredialoog;
- *Show as*;
- *Try it*;
- *Rules*;
- de dialoog voor eigen regels.

**Niet getest:**
- een echte schermlezer en Firefox;
- een player die modal feedback als dialoog toont;
- items met meer dan twee vragen of meer hintknoppen.
