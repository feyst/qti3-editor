# Jury — ontwerpstap 2: item-documentvlak

Datum: 2026-11-26 · Jury: ux-jury, met advies van spec-analist en toegankelijkheid ·
Beoordeeld: geanonimiseerde kopieën Ontwerp 1, 2 en 3 (`index.html`, `kaart.md`, `rationale.md`).

## Werkwijze

- Elk prototype is in headless Chromium (Playwright, 1366 × 900) doorlopen. Het pad uit de
  brief, zoveel mogelijk met het toetsenbord:
  1. tekst typen;
  2. een afbeelding invoegen, eerst zonder beschrijving;
  3. een formule;
  4. een tabel;
  5. een meerkeuzevraag, met het juiste antwoord aanwijzen;
  6. een inline tekstinvoer;
  7. een feedback-blok bij een fout antwoord;
  8. de Show-standen;
  9. plakken;
  10. een klasse en een taal op een alinea zetten.

  Na elke stap zijn de focus en de statusbalk gelogd.
- **Echt plakken.** Ik heb zelf twee representatieve klembord-HTML's gemaakt en als
  `paste`-event op het bewerkbare vlak afgevuurd. Ik heb dus niet de demoknoppen van de
  prototypes gebruikt.
  - *Word*: `MsoNormal`, `mso-list`-alinea's als opsomming, `<u>`, `<s>`, markering, `<font>`,
    `lang=EN-GB`, een tabel en een `file://`-afbeelding.
  - *Google Docs*: de bekende wrapper `<b style="font-weight:normal" id="docs-internal-guid-…">`,
    nadruk via `font-weight:700` en `font-style:italic`, onderstrepen en doorhalen via
    `text-decoration`, superscript via `vertical-align`, en een lijst met `<p>` in `<li>`.
- **De XML-weergave van elk ontwerp nagelopen** op ADR 0016: Ctrl+B/I moet `strong`/`em`
  geven, en `lang` mag nooit samen met `xml:lang`. Ook op geldige nesting na het plakken.
- Kaart.md naast de groepen A–L van `spec-brief.md` gelegd, plus een kort oordeel van de
  spec-analist en een a11y-check van toegankelijkheid (zie onder).

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/). Niet gekeken in `variant-*`.

## De drie richtingen

| | Ontwerp 1 "Eén vel, drie brillen" | Ontwerp 2 "Word met weergave voor beoordeling" | Ontwerp 3 "Margin and situations" |
|---|---|---|---|
| Vlak | Eén doorlopend document | Eén doorlopend document | **Elk blok een eigen invoerveld**; per blok een label in de kantlijn |
| Niet-kandidaatinhoud | Kader + tabje met de voorwaarde in gewone taal ("Feedback · shown when the answer to question 1 is wrong") | Kader met dubbele linkerlijn + tabje met de voorwaarde | Alleen een gestippelde lijn op het vel; de voorwaarde staat **alleen in de kantlijn** |
| Show-standen | Knoppenbalk boven het vel: Author (all) / Student · not answered / wrong / right / Scorer. **Bewerken gaat door.** | *View › Show content as* en in de statusbalk. **Bewerken gepauzeerd** buiten *All content*. | Keuzelijst "Show as", met situaties die uit het item zijn afgeleid. **Bewerken gaat door.** |
| Kantlijn | Standaard **uit** (¶, Ctrl+Shift+8): bloknaam + tagnaam | Standaard **uit** (¶, Ctrl+Shift+8): tagnamen en ¶-tekens | Standaard **aan**: soort, voorwaarde, taal, klasse en problemen per blok |
| Ongeldige plaatsing | Menu-item **uitgeschakeld, met de reden in het menu** | Zet het object op de **dichtstbijzijnde geldige plek** en zegt dat; anders weigeren met de regel | Weigeren met de reden |
| Klassen | 11 vinkjes in gewone taal + doorzoekbare, gegroepeerde lijst met alle tokens + eigen klassen | 23 in gewone taal met de QTI-naam erbij + *All classes* + *Own class* | ~10 knoppen of keuzelijsten + één zoekveld voor de rest; kolommen als opdracht ("Put side by side…") |
| Formule | Lineair (Alt+=) + *Edit MathML…* | Lineair (Alt+=) + *Edit MathML source…* | Lineair **+ knoppen** (Power, Subscript, Fraction, Root, Arrow) + *Paste MathML or LaTeX…*; **Alt+= niet gekoppeld** |
| Plakken | Direct omzetten, rapport onder het geplakte, *Keep text only / Undo paste* | Direct omzetten, niet-modale meldbalk boven het vel met aantallen en *Details* | Direct omzetten, niet-modale balk + per alinea een notitie in Properties ("Looks right") |
| Koppen | "Heading 1" → `h2` | *Heading* → `h2`, *Subheading* → `h3`; de titel staat als `h2` in het vel | Heading/Subheading; uit de kaart niet duidelijk welk niveau |

## Wat ik tegenkwam

### Het pad met het toetsenbord

- **Ontwerp 1.**
  - *Picture*: Enter zonder beschrijving zet de focus in het beschrijvingsveld, met de
    melding "Type a description, or mark the picture as decorative". De afbeelding wordt een
    `figure` met bijschrift, en de cursor staat in het bijschrift.
  - *Alt+=*: lineair vak met live voorbeeld.
  - *Table*: rasterkiezer met de pijltjes; Tab gaat naar de volgende cel.
  - *Ctrl+Shift+M*: de cursor gaat naar keuze A, niet naar de vraag. Enter in een keuze geeft
    een regeleinde in plaats van een nieuwe keuze.
  - *Esc*: selecteert het object.
  - *F8*: springt naar *Mark correct*; Enter zet het juiste antwoord, en de focus blijft op
    de knop.
  - *Feedback block*: de voorwaarde staat standaard op "question 1 · is answered wrong", en
    de focus staat in *Condition*.
  - *Delete op een geselecteerde vraag*: de statusbalk meldt "Its answer variable RESPONSE and
    scoring were removed too. Ctrl+Z restores both". Ctrl+Z herstelde in het prototype niets.
  - *Menu's*: met de cursor in een keuze zijn alle vraagtypen en *Feedback block*
    **uitgeschakeld, met de reden eronder** ("A question cannot contain another question. Put
    the cursor after it first.").
  - *Focus*: viel nergens naar `body`.
  - *Zwakke plek*: het eigenschappenpaneel wordt rechts afgesneden ("Show page as student
    with…").
- **Ontwerp 2.**
  - *Picture*: de dialoog opent met de focus in de bestandskeuze. Zonder beschrijving blijft
    *Insert* uitgeschakeld.
  - *Alt+=*: werkt (`6CO_2 + 6H_2O -> …` wordt `msub`).
  - *Meerkeuze*: Enter in een antwoord maakt een nieuw antwoord, zoals in Word.
  - *Esc*: selecteert het object **niet**; de focus blijft in de tekst.
  - *Show-stand via het menu*: daarna valt de focus naar `body`, en het vlak is dan
    `contenteditable=false`. Bewerken is dus inderdaad gepauzeerd, maar de toetsenbordgebruiker
    staat nergens.
  - *Prototype*: de menubalk mist File/Item/Help, en de statusbalk valt bij 900 px hoogte
    buiten beeld.
- **Ontwerp 3.**
  - *Prototype*: het vlak is een rij losse invoervelden. Een selectie over twee alinea's kan
    niet; de rationale zegt dat zelf.
  - *Alt+=*: werkt niet. De tekst `x^2 + sqrt(y) = a/b` kwam letterlijk in de vraagtekst
    terecht. De formuledialoog zit onder de werkbalkknop *Formula*.
  - *Show as* "after a wrong answer": verbergt de rubric tot een aanklikbare regel. De
    editorhulpen blijven op het vel staan (*Mark correct*, "Correct", het tabje "Multiple
    choice"), dus het is geen kandidaatbeeld.
  - *Structure*: duidelijk, met dezelfde namen als de kantlijn.

### Show-standen: ziet de auteur wat de kandidaat ziet?

- **Ontwerp 1** komt het dichtst bij het kandidaatbeeld:
  - in *Student · right* verdwijnen de tabjes, *Mark correct* en de plaatshouders;
  - het feedback-blok krimpt tot één streep: "Feedback hidden here: shown when the answer to
    question 1 is wrong";
  - je kunt blijven typen (getest).
- **Ontwerp 2**:
  - verbergt de tabjes en laat de feedback zien of krimpen;
  - pauzeert het bewerken, maar zegt op het vel niet dat je in een andere stand staat;
  - de focus raakt kwijt (zie boven).
- **Ontwerp 3**:
  - de situaties volgen uit het item, wat slim is: er staat geen "Scorer" als er geen rubric
    is;
  - maar de editorhulpen blijven staan;
  - met de kantlijn uit is de voorwaarde van een blok nergens op het vel te zien.

### Plakken uit Word en Google Docs (echt klembord)

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Word: `<u>` | `span.qti-underline` | `span.qti-underline` | (vast voorbeeld) `span.qti-underline` |
| Word: lijst (`mso-list`) | **Verloren**: twee alinea's "·Licht", "·Water" | `ul > li` | n.v.t. |
| Word: `<s>`, markering, `<font>` | Vervallen, tekst blijft; **spaties verdwenen** ("niet<i>altijd", "Leaf</span>rood<a") | Vervallen, tekst en spaties blijven | n.v.t. |
| Word: `lang=EN-GB` | `<span lang="en-gb">` | Vervallen | n.v.t. |
| Word: afbeelding | `img` met `alt=""` + "needs a description" + knop *Describe the picture…* | Vervallen (gemeld onder *Removed*) | n.v.t. |
| Word: `b`/`i` | blijven `b`/`i` (ADR 0016: moet `strong`/`em`) | blijven `b`/`i` | n.v.t. |
| **Google Docs** | **Ongeldige XML**: de wrapper-`b` blijft staan, met `h3`, `p` en `ul` erin, binnen een `p`/`i` | **Ongeldige XML**: `<p><b><h2>…</h2><p>…</p><ul>…</ul></b></p>` | n.v.t.: het prototype plakt altijd hetzelfde Word-voorbeeld, wat de klembordinhoud ook is ("Pasted from Word" bij Google-Docs-HTML) |
| Google Docs: superscript via `vertical-align` | verloren ("drie2") | verloren | n.v.t. |
| Rapport | onder het geplakte, één zin per soort + *Describe the picture…* | meldbalk met aantallen + *Details* | balk + per alinea een notitie in Properties ("Strike-through was removed… Looks right") |

Geen van de prototypes laat zien dat zijn opschoner echte Google Docs-HTML aankan. Ontwerp 1
en 2 schrijven na een Google Docs-plak zelfs XML die niet XSD-geldig is. Dat is een
prototypefout (contenteditable), geen ontwerpkeuze. Maar het bewijst dat plakken door de
schema-parser van het model moet (ProseMirror `parseDOM` + normalisatie) en niet door een
losse HTML-zuivering. Zie het advies over plakbeleid.

### XML-weergave tegen ADR 0016

| | Ctrl+B / Ctrl+I | Taal op een alinea |
|---|---|---|
| Ontwerp 1 | `<b>` / `<i>` ✗ | `<p lang="nl">` ✓ |
| Ontwerp 2 | `<b>` / `<i>` ✗ | `<p lang="nl" xml:lang="nl">` ✗ (in de code: altijd beide) |
| Ontwerp 3 | `<strong>` / `<em>` ✓ | `lang` + `xml:lang` ✗ (in de code: `attrs()` schrijft altijd beide) |

Geen ontwerp volgt ADR 0016 helemaal. De ADR kwam uit spec-vragen die tijdens deze stap
gesteld zijn; Ontwerp 3 stelt de vraag zelf in zijn rationale. Ik weeg dit daarom licht. In
de bouw moet het wel kloppen, met een conformiteitstest.

### Kaart.md tegen A–L

Alle drie de kaarten geven elke groep A–L een plek, inclusief verouderde elementen (bewaren,
niet aanbieden), ruby/bdo/bdi, `picture`/`source`/`track`, `object`/`param`, de attributen
van `printed-variable`, `math-variable`, NEST-01/SHOW-02/SCOPE-01/RUBRIC-01, `ext:` bij `use`,
`data-*` met EXT-01, en XInclude als alleen-lezen met "bron openen". Gaten die ik zag:

- Ontwerp 3 noemt `mediagroup` en `power-form` niet expliciet, maar wel "al zijn attributen"
  bij printed variable. Veel van groep E/H/L is in het prototype "geplaatst, niet uitgewerkt".
- Ontwerp 2 biedt `strong`/`em` apart aan onder *Text style*, maar de B/I-knoppen geven `b`/`i`.
  Dat is precies omgekeerd van ADR 0016.

### Oordeel spec-analist (samengevat)

- **Wat alle drie goed doen.** De volledigheid voor A–L is goed bij alle drie; er ontbreekt
  geen element. Bij alle drie in orde:
  - `alt` verplicht, of decoratief met `alt=""`;
  - `width`/`height` alleen een geheel getal of `%`;
  - media-booleans als `true`/`false`;
  - `tfoot` achteraan;
  - rubric alleen op het hoogste niveau;
  - NEST-01, SHOW-02, RUBRIC-01 en SCOPE-01 met reden geweigerd;
  - `img` nooit los in het item body;
  - `aria-keyshorts` niet aangeboden;
  - XInclude alleen-lezen;
  - de 21 twijfelachtige tokens niet voorgesteld.
- **Ontwerp 1.**
  - Bold/Italic schrijven `b`/`i`, en plakken zet `strong`/`em` zelfs om naar `b`/`i`. Dat
    gaat tegen ADR 0016.
  - `lang` gaat goed.
  - `track/@label` wordt als ondertitelnaam gebruikt. In QTI is `label` het authoring-label;
    het hoort niet zo in de UI.
  - Een geplakte `img` zonder beschrijving mag in het model staan, maar niet zo worden
    opgeslagen.
- **Ontwerp 2.**
  - `b`/`i` als standaard; gaat tegen ADR 0016.
  - Schrijft `lang` én `xml:lang` samen; gaat tegen ADR 0016.
  - Bij *Abbreviation* schrijft het `abbr title`. `title` bestaat niet op `abbr`/`acronym` in
    de subset, dus dat is **ongeldig**.
  - Dat afbeeldingen uit Word niet mee kunnen, is een productkeuze, geen spec-eis.
- **Ontwerp 3.**
  - Bold/Italic geven `strong`/`em`; conform ADR 0016.
  - Schrijft `lang` én `xml:lang` samen; gaat tegen ADR 0016.
  - Dezelfde `abbr title`-fout als Ontwerp 2.
  - "Describe later" voegt een `img` zonder `alt` in. Dat mag alleen als concept, niet zo
    worden opgeslagen.
  - "Spoken as" op een formule heeft geen spec-basis. Dat moet via `data-ssml` of
    `aria-label` op een omhullend element.
  - Plaatsing en zichtbaarheid zijn het sterkst uitgewerkt.
- **Conclusie.** Alle drie zijn te repareren. Ontwerp 3 vraagt het minste spec-werk; Ontwerp 1
  en 2 moeten Bold/Italic omdraaien.

### A11y-check toegankelijkheid (samengevat)

Uitgevoerd met axe en toetsenbordscripts, zonder echte schermlezer.

- **Ontwerp 3 is volgens toegankelijkheid het beste.**
  - Het blokmodel werkt volledig met het toetsenbord: Esc selecteert het blok, de pijltjes
    lopen langs de blokken, Enter gaat erin, Alt+Shift+↑/↓ verplaatst en meldt "Already at
    the bottom", en Shift+F10 opent het blokmenu.
  - *Show as* wordt via `role=status` aangekondigd, en ingeklapte delen zijn knoppen.
  - De kantlijnlabels zijn knoppen met een hoorbare naam ("Feedback, shown only if wrong.
    Block. Enter to edit…").
  - Grootste blokkade: de a11y-haken zitten drie niveaus diep (*More options › Screen reader*).
  - Klein: geen `main`, de kantlijnlabels hebben `tabindex=-1`, en de hint staat in de naam
    in plaats van in `aria-describedby`.
- **Ontwerp 2 is het zwakst.**
  - Objecten zijn met het toetsenbord niet te selecteren, verplaatsen of verwijderen; 2.5.7
    (slepen) is dus ook open.
  - Het tabje van een object is `aria-hidden`.
  - Bij het wisselen van Show valt de focus naar `body`.
  - axe-criticals: `aria-selected` op `role=group`, en `aria-required-children` op de chips.
  - Wel goed: een eigen tab *Accessibility* in Properties, waarin de haken het best vindbaar
    zijn.
- **Ontwerp 1.**
  - De haken zijn goed vindbaar: taal bovenaan, een sectie Accessibility, en klassen als
    vinkjes ("Only for screen readers").
  - Grootste blokkade: het hele vel is één `role="textbox"` met daarin groepen en knoppen.
    Kinderen van een textbox zijn in ARIA presentational, dus *Mark correct* en objecten zijn
    voor NVDA/JAWS kwetsbaar.
  - De pijltjes lopen niet langs blokken, en verplaatsen kan alleen via knippen, slepen of
    Structure.
  - Het wisselen van "Show the page as" wordt niet gemeld.
- **Advies van toegankelijkheid.** Ontwerp 3 als basis, met de Accessibility-tab uit
  Ontwerp 2, en eerst een container voor het vel die geen textbox is.

**Weging door de jury.** Het textbox-probleem van Ontwerp 1 is geen eigenschap van dat
*ontwerp*. Het is het kernprobleem van elk doorlopend rich-text-vlak, en dus ook van de
ProseMirror-keuze in ADR 0002. Ontwerp 3 lost het op door geen doorlopend document te zijn,
en dat is precies wat de brief uitsluit. De oplossing is daarom:

- het toetsenbordmodel van Ontwerp 3 (blokken met Esc, pijltjes, Alt+Shift+↑/↓, Shift+F10)
  bovenop één ProseMirror-document;
- interacties en voorwaardelijke blokken als atomaire node-views met een eigen
  `role="group"`, een naam en een live-melding;
- het vel zelf niet als `role="textbox"` met interactieve kinderen;
- een **spike met NVDA, JAWS en VoiceOver** vóór stap 3, met een echte ProseMirror-opzet.

Dit wordt een eis aan de bouw, niet een reden om een blokkeneditor te kiezen.

## Bouwbaarheid op ProseMirror/Tiptap (ADR 0002)

- **Ontwerp 1** past het best bij de engine:
  - "Uitgeschakeld met reden" is precies het ProseMirror-patroon: een command draaien zonder
    `dispatch` geeft `false` als het schema het verbiedt. De reden komt uit de regel-id
    (NEST-01 enz.).
  - Show-standen zijn decorations of node-view-attributen, zonder dat het document verandert,
    dus bewerken kan gewoon doorgaan.
  - De kantlijn is optioneel, dus het ontwerp hangt er niet van af.
- **Ontwerp 2**: hetzelfde model. "Op de dichtstbijzijnde geldige plek zetten" is in
  ProseMirror `findWrapping`/`insertPoint`, dus haalbaar, maar per regel moet je bepalen wat
  "dichtstbij" is. Bewerken pauzeren is eenvoudig (`editable: () => false`).
- **Ontwerp 3**: het grootste risico, en de rationale noemt het zelf. Een kantlijn met een
  label naast *elk* blok vraagt in een doorlopend ProseMirror-document een aparte laag die
  per blok de hoogte meet en meeschuift. Bij geneste blokken (lijsten, tabellen, cellen,
  `div` met kinderen, feedback met inhoud) is dat lastig en gevoelig voor de verschillen per
  webview (WebKitGTK). Het prototype ontwijkt dit met losse invoervelden per blok, en
  verliest daarmee het Word-gevoel: geen selectie over alinea's heen, en blokbewegingen in
  plaats van tekst. Wordt de kantlijn niet goed gebouwd, dan is het ontwerp een
  blokkeneditor. Dat is wat de brief uitsluit.

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 4 | 4 | 4 |
| Efficiëntie (2×) | 4 | 3 | 4 |
| Volledigheid (3×) | 5 | 4 | 4 |
| Consistentie (2×) | 5 | 4 | 3 |
| Foutpreventie (2×) | 4 | 3 | 4 |
| Toegankelijkheid (2×) | 3 | 2 | 4 |
| Uitstraling (1×) | 4 | 4 | 3 |
| **Gewogen totaal** | **63** | **52** | **57** |

### Bewijs per score

**Ontwerp 1 — Eén vel, drie brillen**

- Leerbaarheid 4: de afbeeldingsdialoog vraagt om een beschrijving en legt uit waarom, de
  feedback heeft de juiste voorwaarde al ingevuld, en menu-items zeggen *waarom* iets hier
  niet kan. Maar Ctrl+Shift+M zet de cursor in keuze A, en Enter in een keuze maakt geen
  nieuwe keuze.
- Efficiëntie 4: Alt+=, Ctrl+Shift+M, Esc selecteert het object, F8 springt naar *Mark
  correct*, de rasterkiezer werkt met de pijltjes, en Tab gaat naar de volgende cel.
  Objecten verplaatsen met het toetsenbord kan niet.
- Volledigheid 5: de kaart dekt A–L volledig (spec-analist). *Show as* heeft ook *Scorer*
  voor rubrics, en de klassenlijst bevat alle tokens, doorzoekbaar en gegroepeerd.
- Consistentie 5: één doorlopend vel zoals Word. De brillen werken zoals *Weergave voor
  beoordeling*, met ¶ (Ctrl+Shift+8), Alt+= en Ctrl+Shift+V; het past naadloos in de schil
  van ADR 0012.
- Foutpreventie 4: ongeldige invoegingen zijn uitgeschakeld met de reden erbij (het sterkste
  van de drie). Maar de prototype-plak gaf ongeldige nesting en raakte Word-lijsten en spaties
  kwijt, en Bold/Italic geven `b`/`i`.
- Toegankelijkheid 3: de haken zijn goed vindbaar en de focus valt nooit naar `body`, maar het
  vel is één `role="textbox"`, de pijltjes lopen niet langs blokken, en het wisselen van Show
  wordt niet gemeld.
- Uitstraling 4: rustig, en de kaders volgen de richtlijn. Het eigenschappenpaneel wordt
  rechts afgesneden.

**Ontwerp 2 — Word met weergave voor beoordeling**

- Leerbaarheid 4: Enter in een antwoord maakt een nieuw antwoord, en "shown when Question 1
  is answered wrong" staat op het tabje. Dat de Show-stand het bewerken pauzeert zonder dat
  op het vel te zeggen, verwart.
- Efficiëntie 3: Esc selecteert geen object, en objecten zijn niet met het toetsenbord te
  verplaatsen of te verwijderen.
- Volledigheid 4: de kaart is compleet, maar `abbr title` is ongeldig, en B/I geven `b`/`i`
  terwijl `strong`/`em` apart staan.
- Consistentie 4: een doorlopend vel en Word-sneltoetsen. Het pauzeren in Show wijkt af van
  Word, waar je ook bij "Geen markeringen" gewoon bewerkt.
- Foutpreventie 3: object op de dichtstbijzijnde geldige plek, met een melding. Maar het
  schrijft `lang`+`xml:lang`, de `abbr title` is ongeldig, en een Google Docs-plak gaf
  ongeldige XML.
- Toegankelijkheid 2: objecten zijn niet bedienbaar, het objectlabel is `aria-hidden`, de
  focus valt naar `body` na het wisselen van Show, en axe vindt twee criticals.
- Uitstraling 4: rustig; de dubbele linkerlijn is een nieuwe, maar sobere conventie.

**Ontwerp 3 — Margin and situations**

- Leerbaarheid 4: de kantlijn zegt in gewone woorden wat een blok is en wanneer het zichtbaar
  is ("Feedback · only if wrong"), en de Show-situaties volgen uit het item. Maar met de
  kantlijn uit staat nergens op het vel een voorwaarde.
- Efficiëntie 4: het beste toetsenbordmodel voor blokken (Esc, pijltjes, Alt+Shift+↑/↓,
  Shift+F10), en de formuledialoog met knoppen. Alt+= werkt niet, en een selectie over
  alinea's heen kan niet.
- Volledigheid 4: de kaart is compleet volgens de spec-analist, maar het prototype heeft het
  meeste "geplaatst, niet uitgewerkt", en plakken is een vast voorbeeld dat niet echt te
  toetsen is.
- Consistentie 3: elk blok is een eigen invoerveld, met per alinea een label "Paragraph". Dat
  voelt als een blokkeneditor, niet als Word; de rationale noemt dat risico zelf.
- Foutpreventie 4: weigeren met reden, en een `id` gelijk aan een response-identifier wordt
  geweigerd. Het minste spec-werk nodig, maar wel `lang`+`xml:lang` en `abbr title`.
- Toegankelijkheid 4: volledig toetsenbordmodel, Show via `role=status`, en hoorbare
  bloklabels. De a11y-haken zitten drie niveaus diep.
- Uitstraling 3: een kolom met "Paragraph"-labels naast elk blok maakt het vel druk en kost
  140 px.

## Advies

**Winnaar: Ontwerp 1 (63). Nummer twee: Ontwerp 3 (57).** Ontwerp 2 eindigt op 52.

Ontwerp 1 voldoet het best aan wat de brief het zwaarst laat wegen:

- **Het voelt als Word.** Eén doorlopend vel, waarin de Show-standen werken als *Weergave
  voor beoordeling* en je gewoon blijft bewerken.
- **De auteur ziet wat de kandidaat wanneer ziet.** Een tabje met de voorwaarde op elk
  object; in de studentstanden verdwijnen alle editorhulpen.
- **Ongeldige structuren worden voorkomen.** Uitgeschakelde opdrachten met de reden in het
  menu. Dat is ook letterlijk hoe ProseMirror-commands werken, dus het ontwerp is het best
  bouwbaar.

Ontwerp 3 heeft het beste toetsenbord- en schermlezermodel en het minste spec-werk, maar zijn
vorm (losse blokken, verplichte kantlijn) is een blokkeneditor. Bouwt het team de kantlijn
wel als laag naast een doorlopend document, dan wordt die laag het duurste en meest
webview-gevoelige onderdeel van stap 2.

### Overnemen in Ontwerp 1

Uit **Ontwerp 3**:
1. **Het toetsenbordmodel voor objecten en blokken**: Esc selecteert het blok, de pijltjes
   lopen naar het vorige of volgende blok, Enter gaat erin, Alt+Shift+↑/↓ verplaatst (de
   Word-toets voor een alinea verplaatsen, met een melding aan de randen), en Shift+F10 opent
   het blokmenu. Dat lost ook 2.5.7 op.
2. **Show-situaties afgeleid uit het item** (geen "Scorer" als er geen rubric is),
   aangekondigd via `role=status`. Ingeklapte delen zijn knoppen ("Not shown in this
   situation: … Show everything").
3. **Bloklabels als knoppen met een hoorbare naam**, ook als de ¶-kantlijn uit staat: de
   naam van het object-tabje in de schermleestekst.
4. **De formuledialoog**: lineair met een rij knoppen (Power, Subscript, Fraction, Root,
   Arrow) en *Paste MathML or LaTeX…*, onder Alt+=.
5. **Notitie per geplakte alinea** in Properties ("Strike-through was removed… *Looks
   right*"), naast het rapport onder het geplakte.
6. **`id` gelijk aan een response-identifier weigeren bij het typen** (IDREF-01).
7. **Bold/Italic als `strong`/`em`** (ADR 0016).

Uit **Ontwerp 2**:
1. **Een tab *Accessibility* in Properties** met een teller, zodat de a11y-haken (lezen,
   ARIA, spraak, `data-qti-suppress-tts`) één klik van de selectie liggen.
2. **De Word-lijstomzetting bij plakken** (`mso-list` → `ul`/`ol`) en **de meldbalk met
   aantallen en *Details***.
3. **Enter in een antwoord maakt een nieuw antwoord**; de cursor gaat na het invoegen naar de
   vraag (prompt), niet naar keuze A.
4. **De klassenlijst met de QTI-naam onder elke gewone naam** (zie beslispunt 3).
5. In het geval "cursor in een citaat of figuur": de reden in het menu krijgt de actie
   ***Insert after the quote***, als variant van "dichtstbijzijnde plek" die wel eerst vraagt.

Te herstellen in Ontwerp 1:
- **ADR 0016**: Ctrl+B/I worden `strong`/`em`, en bij plakken van buiten `b`→`strong` en
  `i`→`em`. Bij QTI-import wordt niets omgezet.
- **`track/@label`** niet als ondertitelnaam gebruiken (spec-analist).
- **Geen `abbr title`** (geldt voor alle drie): de volledige vorm via een catalog-kaart (stap
  7) of `aria-label`.
- **Het vel is geen `role="textbox"` met interactieve kinderen.** Plus de schermlezer-spike
  (zie de a11y-weging).
- **Wissel van Show-stand aankondigen**, en het eigenschappenpaneel niet laten afsnijden.
- **Plakken via de schema-parser** (zie beslispunt 4). Het prototype verloor spaties en
  Word-lijsten en maakte ongeldige nesting.
- **Een afbeelding zonder beschrijving**: in het model gemarkeerd als "needs description".
  Bij opslaan geldige XML (ADR 0013): `alt=""` met een waarschuwing die export blokkeert, zodat
  een decoratieve en een nog-niet-beschreven afbeelding in de editor verschillend blijven.

## Beslispunten

1. **Show-standen: bewerken gaat door, niet pauzeren.** Zo werkt Word ook bij "Geen
   markeringen".
   - In elke stand behalve *Author (all)* verdwijnen de editorhulpen (tabjes, *Mark correct*,
     plaatshouders), zoals in Ontwerp 1.
   - Verborgen blokken krimpen tot één knopregel. Daarin kun je niet typen; een klik toont
     alles.
   - Een vaste aanduiding boven het vel ("Showing as: Student · wrong") en een melding via
     `role=status` maken de stand onmiskenbaar. Esc of één klik brengt je terug.
   - Pauzeren (Ontwerp 2) kost een extra klik voor elke typfout die je in de leerlingstand
     ziet, en gaf in het prototype focusverlies.
2. **Kantlijn: standaard uit**, aan met ¶ (Ctrl+Shift+8), en per gebruiker onthouden.
   - Er gaat geen informatie verloren, omdat de voorwaarde op het tabje van het object zelf
     staat.
   - De kantlijn is een hulp voor de constructeur (element, klasse, taal), geen dragend
     onderdeel.
   - Daarmee vervalt ook het bouwrisico van een verplichte, uitgelijnde kantlijn.
3. **Klassenkiezer: ±14 gecureerde klassen in Properties, per doel gegroepeerd en
   contextafhankelijk, plus een doorzoekbare volledige lijst.**
   - **Look**: *Boxed* (`qti-well`), *Border* (`qti-bordered`), *Full width*
     (`qti-fullwidth`).
   - **Alignment**: *Left / Centre / Right / Justify* (`qti-align-*`); in tabelcellen ook
     *Top / Middle / Bottom* (`qti-valign-*`).
   - **Indent**: *Indent first line* (`qti-text-indent-*`).
   - **Reading**: *Only for screen readers* (`qti-visually-hidden`), *Hidden* (`qti-hidden`),
     *Key word* (`qti-keyword-emphasis`, met de uitleg "only shown with keyword support").
   - **Elders**:
     - onderstrepen staat in de werkbalk (`qti-underline`);
     - lijstnummering (`qti-list-style-type-*`) staat in het lijstmenu;
     - kolommen zijn een opdracht "Put side by side…" (`qti-layout-row`/`-col*`, uit
       Ontwerp 3).
   - Daaronder *All styles and classes…*: een doorzoekbare lijst per doel, met de QTI-naam
     erbij (Ontwerp 2). De 21 twijfelachtige tokens staan alleen daar, gemarkeerd als
     "unclear in the spec", en worden nooit voorgesteld.
   - *Own classes* biedt de klassen uit de gekoppelde stylesheet aan.
   - Alt+Q vindt elke klasse op gewone naam en QTI-naam.
4. **Plakbeleid: nooit vooraf vragen, altijd via de schema-parser van het model, achteraf
   eerlijk melden.**
   - Alles gaat door ProseMirror `parseDOM` plus een voorbewerking. Zo kan geplakte inhoud
     nooit ongeldig nesten; de prototypes van 1 en 2 bewijzen dat een losse HTML-zuivering
     daar faalt.
   - **Vaste omzettingen:**
     - `b`/`font-weight≥600` → `strong`;
     - `i`/`font-style:italic` → `em`;
     - `u`/`text-decoration:underline` → `span.qti-underline`;
     - `vertical-align:super/sub` → `sup`/`sub`;
     - Word-`mso-list`-alinea's → `ul`/`ol`;
     - de Google Docs-wrapper `b#docs-internal-guid-*` uitpakken;
     - `lang` → `lang`;
     - kopniveaus volgens beslispunt 6;
     - tabellen met `th` als de bron een kopregel markeert.
   - **Vervalt, met melding** (tekst en spaties blijven): doorhalen, markering, kleur,
     lettertypen, maten en `class`/`style`. Bij doorhalen komt een notitie op de alinea
     ("check that the sentence still says what you mean").
   - **Afbeeldingen**: meenemen als de data beschikbaar is (in Media); anders een plaatshouder
     met een probleem. `alt` wordt nooit verzonnen.
   - **Het rapport**: een meldbalk met aantallen en *Details*, met *Keep text only* en *Undo
     paste*, plus de notities per alinea. Ctrl+Shift+V plakt alleen tekst.
   - **Test**: een corpus van echte klembordopnames uit Word (Windows, macOS), Google Docs en
     webpagina's, op Chromium, WebKit en Firefox, met de eis "XSD-geldig na plakken". Dit
     corpus hoort bij de conformance-tester.
5. **Formule-invoer: beide.**
   - Primair het lineaire vak onder Alt+= (Word), met live voorbeeld.
   - Daaronder een kleine knoppenrij voor wie de notatie niet kent (Ontwerp 3).
   - *Paste MathML or LaTeX…* en *Edit MathML source…* (gevalideerd).
   - Een volledig palet zoals de oude Equation Editor niet; als knoppen en lineair niet genoeg
     blijken, test dat met docenten.
   - Uitspraak van een formule gaat via `aria-label`/`data-ssml` op een omhullend element,
     niet via een eigen attribuut op `m:math` (spec-analist).
6. **Kopniveaus: ja, "Heading 1" schrijft standaard `h2`.**
   - Players tonen de itemtitel vaak als de hoofdkop, en een toets bevat veel items; een `h1`
     per item breekt dan de kopstructuur (WCAG 1.3.1).
   - De stijlen heten in de UI "Heading 1–3" (Word), schrijven `h2`–`h4`, en Properties toont
     het echte niveau.
   - Een item-instelling *Top heading level* (h1/h2, standaard h2) dient het andere geval.
   - Bij openen blijven bestaande niveaus ongewijzigd, en ARIA-02 (`role` op `h1`) blijft
     gelden.
   - De spec legt dit niet vast; het is dus een productkeuze en geen conformiteitseis.

## Bewust niet gedaan

- Geen echte schermlezer en geen WebKit of Firefox. De a11y-check van toegankelijkheid is
  ook zonder schermlezer gedaan; daarom adviseer ik de spike.
- Geen echte Word- of Google Docs-installatie. De klembord-HTML is door mij nagemaakt naar
  het bekende formaat van beide.
- Niet in `variant-*` gekeken.
- De QTI-spec heb ik niet zelf nagelezen. Voor spec-oordelen leun ik op de spec-analist; de
  geraakte groepen zijn A–L van `spec-brief.md` en ADR 0016.

## Schermafbeeldingen

In [jury-screenshots/](jury-screenshots/):

| Bestand | Wat |
|---|---|
| `ontwerp-{1,2,3}-start.png` | Leeg item in de schil |
| `ontwerp-1-afbeelding-vraagt-beschrijving.png` | Insert picture weigert zonder beschrijving |
| `ontwerp-1-pad-mc-correct.png` | Pad: figuur, formule, tabel, meerkeuze met juist antwoord |
| `ontwerp-1-menu-uitgeschakeld-met-reden.png` | Insert-menu met de cursor in een keuze: uitgeschakeld met reden |
| `ontwerp-1-feedback-auteur.png`, `-show-goed.png` | Feedback-blok; in *Student · right* ingeklapt tot één regel, editorhulpen weg |
| `ontwerp-1-kantlijn-aan.png` | ¶-kantlijn aan |
| `ontwerp-1-plakken-word.png` | Plakrapport na echte Word-HTML (lijst verloren) |
| `ontwerp-1-xml-na-gdocs-plak.png` | XML na Google Docs-plak: blokken in `b` in `p` (ongeldig) |
| `ontwerp-1-klassenkiezer.png` | *All styles and classes* gefilterd op "col" |
| `ontwerp-1-formule.png`, `-structure.png` | Lineaire formule; Structure |
| `ontwerp-2-feedback-auteur.png`, `-show-fout.png` | Feedback met dubbele linkerlijn; Show "answer wrong" |
| `ontwerp-2-show-bewerken-gepauzeerd.png` | Show-stand: vlak niet bewerkbaar, focus op `body` |
| `ontwerp-2-opmaaktekens.png` | ¶-tekens en tagnamen |
| `ontwerp-2-plakken-word.png`, `-xml-na-gdocs-plak.png` | Meldbalk met aantallen; ongeldige XML na Google Docs |
| `ontwerp-2-klassenkiezer.png`, `-taal.png`, `-structure.png` | 23 klassen met QTI-naam; taalkeuze; Structure |
| `ontwerp-3-voorbeeld-kantlijn.png` | Kantlijn met soort en voorwaarde per blok |
| `ontwerp-3-show-fout.png` | "after a wrong answer": rubric ingeklapt, editorhulpen blijven |
| `ontwerp-3-plakken-vast-voorbeeld.png` | Plakken voegt altijd hetzelfde voorbeeld in |
| `ontwerp-3-contextgroep.png`, `-formule.png`, `-structure.png`, `-xml.png` | Contextgroep; formule met knoppen; Structure; XML met `strong`/`em` |
