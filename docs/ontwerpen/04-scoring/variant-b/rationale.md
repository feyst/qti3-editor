# Variant B (stap 4) — rationale: "De score als leesbare lijst"

Prototype: [index.html](index.html). Waar elk element zit: [kaart.md](kaart.md). Bouwen en testen:
[bron/](bron/) (`build.sh`, `build-engine.mjs`, `paths.mjs`, `axe.mjs`).

## De richting

Scoring krijgt één eigen weergave per item, **Scoring**, met drie lagen **onder elkaar** in plaats
van in tabbladen:
1. **Points per question**: wat een docent nodig heeft. Een tabel met per vraag "How it scores" en
   de punten, en daaronder MAXSCORE.
2. **Results**: de uitkomsten en hun tabellen.
3. **Rules**: dezelfde score als een lijst regels in gewone taal, met een tester erboven.

Een docent ziet dat er lagen onder liggen, maar hoeft ze niet te openen. Een expert ziet dat de
regels uit de bovenste laag voortkomen.

De regel-editor is geen blokkenpuzzel en geen formuletaal. Het is een **genummerde, inspringende
lijst van zinnen**, zoals een Word-lijst met niveaus:

> **If** Question 1 is correct and Question 2 is correct within ± 0.5
>   **Set** SCORE to 3
> **Otherwise**
>   **Add** the points for Question 1 to SCORE
>   …

Elke regel en elke deel-expressie is een rij in een boom (APG tree). Elke rij is een zin die een
schermlezer letterlijk voorleest. Een leeg gat zegt wat erin moet: "choose yes/no", "choose a
number".

## Voor wie

- **De docent zonder QTI-kennis.** Klikt *Scoring…* onder de meerkeuzevraag en kiest *Points per
  answer*. De tabel is al gevuld vanuit het juiste antwoord: B 1, C 1, de rest 0. Hij zet A op −1
  en "at most 2". Bij de getalvraag kiest hij *Correct number with a margin* en ziet "Counts as
  correct: 21 to 22". Hij hoeft het woord "regel" nooit te zien. MAXSCORE rekent zichzelf uit.
- **De gevorderde auteur.** Voegt een cijfer toe met *Add a result › From SCORE, with a table*. De
  tabel en de regel die hem vult komen samen.
- **De toetsdeskundige.** Schakelt naar *Own rules*. Krijgt de standaard als exacte kopie en bouwt
  met het toetsenbord "if both right then 3, otherwise the sum". Ziet in de tester welke tak genomen
  is en wat elke deel-expressie opleverde, met de score uit de echte engine ernaast.

## Waarom zo

1. **Lagen onder elkaar, niet achter elkaar.** In tabbladen verdwijnt wat je niet ziet; dan weet een
   docent niet dat er regels zijn, en een expert niet waar ze vandaan komen. Onder elkaar blijft de
   samenhang zichtbaar. De bovenbalk zegt altijd welke laag de score bepaalt: "SCORE = the sum of
   the questions" of "your own rules". De standaardregels staan in laag 3 alleen-lezen, in dezelfde
   boom. Wie overstapt, ziet dus niets nieuws: dezelfde regels worden bewerkbaar.

2. **Overstappen zonder verrassing (brief punt 1).**
   - *Own rules* toont eerst *What / After / Why*: de score blijft gelijk, nieuwe vragen tellen niet
     vanzelf mee, en MAXSCORE wordt niet meer berekend.
   - Daarna starten de regels als **exacte kopie**. De test vergelijkt de response processing in de
     XML vóór en na, en die is identiek.
   - Terug gaat in één klik zolang de regels gelijk zijn aan de standaard; de editor zegt dat ook
     ("Same as the standard").
   - Zijn ze anders, dan somt een dialoog de regels op die zouden vervallen. De standaardknop is
     *Keep my rules*, en Ctrl+Z werkt. Er gaat nooit iets stil verloren (ADR 0013, ADR 0029 §4).

3. **De regel als zin.** Een expressieboom is voor een docent onleesbaar en voor een schermlezer
   een opsomming van haakjes. Daarom krijgt elke knoop een zin. Bekende vormen krijgen hun eigen
   zin:
   - `match(R, correct(R))` → "Question 1 is correct";
   - `not(isNull(R))` → "Question 1 is answered";
   - `sum(SCORE, x)` → "Add x to SCORE";
   - `equal(correct, R, ±0.5)` → "Question 2 is correct within ± 0.5".

   De rest leest als "the sum of …", "is at least …". Onder de boom staat "In short:" met de hele
   RP in genummerde zinnen, voor lange RP's (brief punt 2). Ctrl+Shift+R leest de regel voor.

4. **Getypeerd, en zichtbaar waarom (EXPR-01, RP-02).**
   - Elke rij toont wat ze oplevert, elk gat wat het nodig heeft. De kiezer toont alleen wat past.
     Een yes/no-waarde staat dus niet in de lijst voor "Set SCORE to …".
   - *Show what does not fit* laat de rest zien, met de reden ("gives yes/no; this place needs
     number").
   - Integer in een float-plek is de klassieke RP-02-fout. Die geeft een rood label en de knop *Make
     it a decimal number* (`qti-integer-to-float`).
   - Toetsexpressies (groep F) zijn uitgeschakeld met de reden EXPR-02.
   - Een leeg gat is een fout in Problems. De bovenbalk meldt "Draft". De XML en de tester houden
     de laatste volledige regels aan, dus er komt nooit een half-ongeldige boom naar QTI (ADR 0014).

5. **De kiezer zoekt op twee manieren.** Op gewone naam ("sum", "is correct", "at least") en op
   QTI-naam (`qti-equal`). Het meest gebruikte staat bovenaan als **Values in this item**: de vragen
   in de vormen die je bedoelt, de uitkomsten en de ingebouwde variabelen. Typ "3" en je krijgt
   "the number 3", meteen in het goede type.

6. **Een tester met de echte engine (brief punt 3).** Het prototype bundelt de response-processing-
   engine van de app (`packages/qti-model`, ADR 0018-semantiek) via `bron/build-engine.mjs`.
   - De **eindwaarden** komen van die engine.
   - De **waarden per rij** komen uit een eenvoudige tracer in het prototype. De tester vergelijkt
     beide en zegt "the app's engine gives the same as the rule list".
   - In de bouw levert de engine zelf de trace; daarvoor is een kleine uitbreiding nodig, een
     callback per regel en per expressie. Die vraag gaat naar model-dev.
   - NULL wordt zichtbaar: bij "no answers" staat "Question 1 is correct = NULL", en de tak is
     "not taken". Properties legt uit: "a condition that is NULL counts as not true".

7. **Toetsenbord eerst (brief punt 5).**
   - De boom volgt APG tree, met pijltjes, Home/End en →/←.
   - Enter kiest of verandert. Insert voegt een regel of operand toe, Delete maakt leeg of
     verwijdert. Alt+Shift+↑/↓ verplaatst (net als antwoorden in 3a).
   - Het belangrijkste structuurgebaar is **Ctrl+Shift+I**: zet de gekozen regels onder "Otherwise"
     van een nieuwe If. Zo bouw je "if both right then 3, otherwise the sum", zonder iets opnieuw te
     maken.
   - Alles staat ook in Shift+F10 en als knop.

8. **Waar de spec niet meewerkt, zegt de editor dat.**
   - Match tables worden niet aangeboden (ADR 0014). De editor legt uit: "Text grades (A, B …) are
     not possible".
   - De marge ligt rond de **eerste** operand van `qti-equal`, dus de editor schrijft het juiste
     antwoord eerst.
   - `external-scored` wordt geweigerd op een outcome die de regels zetten (ADR 0032).
   - MAXSCORE wordt bij eigen regels niet meer berekend, en dat staat als *Note* in Problems.

## Voorstellen

- **ADR 0029, twee nieuwe herkende vormen**:
  - *punten n*: `sum(SCORE, base n)` in plaats van alleen 1;
  - *marge*: `equal(correct(R), R)` met tolerantie, naast de "bereik"-vorm uit ADR 0032.

  Zonder deze vormen valt een docent die "2 punten" of "± 0,5" kiest uit de standaardlaag.
- **Lookup na de standaardvorm.** Een `qti-lookup-outcome-value` ná de scoringsregels zou ook als
  standaard herkend moeten worden. Nu maakt het toevoegen van een cijfer de scoring "eigen". In het
  prototype gebeurt dat met de melding in *Add a result*.
- **Trace in de engine**: een callback per regel en per expressie, zodat de tester in de bouw geen
  tweede rekenaar nodig heeft.

## Wat het opoffert

- **Lang scherm.** Drie lagen onder elkaar is meer scrollen dan drie tabbladen. Daar staat tegenover
  dat de samenhang zichtbaar blijft; *Scoring…* springt naar de juiste plek.
- **Zinnen in plaats van formules.** Een expert die `SUM(Q1, Q2)` sneller leest, krijgt "SCORE +
  the points for Question 1". *QTI names* toont de echte namen ernaast, en de XML-weergave blijft.
  Een formulebalk is niet ontworpen.
- **Diepe bomen.** Een ingewikkelde voorwaarde wordt lang. Inklappen, "In short" en voorlezen
  helpen, maar een RP van honderd regels blijft werk.
- **Een tweede rekenaar in het prototype.** De trace per rij is niet de engine zelf; voor
  ongewone expressies (statistiek, random) toont de rij geen waarde, maar de eindwaarde blijft van
  de engine.
- **Niet gebouwd** (beschreven in de kaart):
  - area mapping met de tekencomponent;
  - de templatevorm bij één vraag;
  - *Match case* bij tekstantwoorden;
  - `xi:include`;
  - een vinkje voor `include-boundary`;
  - een formulebalk.

## Hoe getest

`bron/paths.mjs` in headless **Chromium en WebKit** (Playwright 1.65), via de echte UI. Pad 4 en 6
gaan alleen met het toetsenbord. Resultaat: **43 van 43 controles in beide engines**, zonder
consolefouten.

1. **Meerkeuze**
   - *Scoring…* opent de weergave op de vraag.
   - *Points per answer*: B 1, C 1, A −1, at least 0, at most 2. De vraag geeft maximaal 2.
   - In de XML: `qti-mapping` met de grenzen en de ADR 0029-regel met `qti-map-response`.
2. **Getal met marge**
   - Eerst een warning EXPR-03 (exacte match op een float). Dezelfde melding geeft de regelcatalogus
     op deze XML.
   - Na *Correct number with a margin* staat er "21 to 22", is de warning weg, en is de XML
     `qti-equal tolerance-mode="absolute" tolerance="0.5"` met `qti-correct` eerst.
3. **Twee vragen**
   - `SCORE = Q1 + Q2`, MAXSCORE 3. In de XML: de default van MAXSCORE en `normal-maximum` van
     SCORE.
   - De standaardregels staan alleen-lezen en weigeren bewerking met de reden.
   - *Own rules* toont *What / After / Why*. Daarna is de RP in de XML **identiek**, met "Same as
     the standard".
4. **Eigen regel, alleen toetsenbord**
   - ↓ naar de regel van vraag 1, Shift+↓, Ctrl+Shift+I.
   - Kiezer: "all of", "Question 1 is correct", ↓, "Question 2 is correct within", ↓ naar "Set SCORE
     to", "3".
   - Gecontroleerd onderweg:
     - Esc sluit de kiezer;
     - "Question 1 is correct" wordt **niet** aangeboden in een getalplek;
     - *Show what does not fit* geeft de reden;
     - Ctrl+Shift+R leest de regel voor.
   - In de XML: `qti-and` in de if en de som in `qti-response-else`.
   - Teruggaan somt het verlies op; *Keep my rules* houdt ze.
5. **Lookup table**: *Add a result* geeft GRADE met een interpolatietabel en de regel "Look up GRADE
   in its table, using SCORE". Een rij aangepast. In de XML: `qti-interpolation-table` en
   `qti-lookup-outcome-value`.
6. **Score-tester**

   | Antwoorden | SCORE | GRADE | Tak |
   |---|---|---|---|
   | beide goed | 3 | 10 | if "taken" |
   | één gas goed | 2 | 7,5 | otherwise |
   | buiten de marge | 1 | 6 | otherwise |
   | geen antwoord | 0 | 1 | otherwise |

   Telkens: "the app's engine gives the same as the rule list".

**Validatie**
- De XML in elke stap (begin, standaard, eind) is **XSD-geldig** in libxml2 en Xerces.
- De **regelcatalogus** van `packages/qti-model` (`validate`) geeft op het eindresultaat **geen
  meldingen**. Op de begintoestand geeft hij EXPR-03, net als de UI.

**axe-core** (WCAG 2.2 AA-tags) is schoon in 8 toestanden, in licht en donker, Chromium en WebKit:
- het vel;
- Scoring standaard;
- mapping en marge;
- de wisseldialoog;
- eigen regels;
- de kiezer;
- lookup en tester;
- Properties van een uitkomst.

**Niet getest:**
- een echte schermlezer en Firefox;
- de toegankelijkheidsboom via CDP;
- RP's van honderden regels (prestaties);
- zoom en reflow.
