# Variant A — rationale: "Eén vel, drie brillen"

Prototype: [index.html](index.html), binnen de gekozen schil (ADR 0012), met de tokens uit
`../../00-visuele-richtlijn/definitief/`. Kaart per spec-groep: [kaart.md](kaart.md).

## De richting

Het vel blijft één doorlopend Word-document; alles wat niet gewone kandidaatstekst is, krijgt
een kader met een tabje. Wie meer wil zien, zet een van drie "brillen" op die niets aan de
inhoud veranderen:

- **Show the page as**: bekijk het vel als auteur, als student (niet beantwoord / fout /
  goed) of als scorer;
- **Show marks (¶)**: een kantlijn met de naam van elk blok, zoals het stijlgebied van Word;
- **Properties met kruimelpad**: alle attributen van het element onder de cursor en van zijn
  ouders.

## Voor wie

- **De docent.** Typt, plakt uit Word, zet een afbeelding, formule en tabel neer zoals in
  Word, voegt een vraag in en klikt *Mark correct*. Komt geen HTML- of QTI-woord tegen.
  - Taal is een gewoon veld bovenaan Properties, zoals de taalinstelling in Word.
  - Klassen zijn vinkjes in gewone taal ("Boxed", "Only for screen readers").
  - Feedback is een zin: "Shown only when · Question 2 · is answered wrong".
- **De toetsconstructeur.** Krijgt hetzelfde vel plus:
  - de kantlijn met element- en klassenamen;
  - het kruimelpad naar elk bovenliggend element (cel → rij → tabel → item);
  - Structure met de volledige boom;
  - alle ±350 shared-vocabulary-tokens;
  - Show QTI names.

## Waarom zo

1. **Zichtbaarheid als bril, niet als modus.** De moeilijkste vraag van deze stap is: hoe
   ziet een auteur wat een kandidaat wanneer ziet (feedback, template-content, rubric)?
   Preview beantwoordt dat pas na antwoorden en zonder dat je kunt bewerken. Daarom kan het
   vel zelf in vijf standen staan:
   - verborgen blokken klappen in tot een amberkleurige streep ("Feedback hidden here:
     shown when the answer to question 2 is wrong");
   - je blijft gewoon typen;
   - één klik (*Author (all)*) brengt alles terug.

   Dit is het mentale model van Word's "Markup"-weergave (*All Markup / No Markup /
   Original*). Docenten kennen het van Wijzigingen bijhouden.
2. **Eén kader-taal voor alles wat geen gewone tekst is.** Vragen, feedback, rubric,
   template-content, printed variables en gedeelde fragmenten hebben allemaal het kader en
   het tabje uit de richtlijn (§7). Het tabje zegt in gewone taal wat het is en wanneer het
   zichtbaar is ("Feedback · shown when…", "Instructions · scorer only"). Zo staat er nooit
   editortekst in de itemtekst, en ziet de docent in één oogopslag wat de leerling niet altijd
   ziet.
3. **Regels voorkomen, niet melden.** De spec-brief noemt veel plaatsingsregels: geen vraag in
   een vraag, in een citaat of in feedback; rubric alleen bovenaan; `img` niet los in het item
   body; alt verplicht; geen `px` in breedtes. Elk invoegcommando vraagt eerst "mag het hier?".
   - Mag het niet, dan is het menu-item uitgeschakeld **met de reden eronder in het menu**.
   - Een sneltoets geeft dezelfde reden in de statusbalk.

   Zo leert de docent de regel op het moment dat hij ertegenaan loopt, zonder foutmelding
   achteraf. De problemenlijst blijft voor wat geldig maar onaf is (ADR 0013): geen juist
   antwoord, geen beschrijving, een lege keuze.
4. **Attributen: drie lagen, altijd dezelfde volgorde.** Bovenaan staan de velden die een
   docent nodig heeft (Language, Direction, Style). Daaronder *Look and classes*,
   *Accessibility* en *Advanced*, voor élk element dezelfde secties (ADR 0008). Het
   kruimelpad maakt het verschil tussen "de alinea" en "het stukje tekst in de alinea"
   zichtbaar, en je klikt omhoog naar de cel, de rij of de tabel. Zo kun je een attribuut op
   elk niveau zetten zonder de HTML-boom te kennen.
5. **Shared vocabulary: kiezen op wat het doet.** 11 klassen in gewone taal dekken het
   meeste wat docenten doen: kader, rand, uitlijning, sleutelwoord, alleen voor
   schermlezers, verborgen. Ze werken direct op het vel (WYSIWYG). De rest zit in een
   doorzoekbare lijst per doel, met de klassenaam ernaast. De 21 twijfelachtige tokens staan
   alleen daar, gemarkeerd, en worden nergens voorgesteld. Lezen en bewaren blijft werken.
6. **Plakken zoals Word, maar eerlijk.** Plakken zet om wat kan (onderstreept wordt
   `qti-underline`, een taal wordt `lang`). Wat niet kan, laat het vallen zonder de tekst te
   verliezen (doorhalen, markeren, lettertypen). Er komt direct onder het geplakte een
   rapport in één zin. Plaatjes zonder bruikbare beschrijving krijgen een knop *Describe the
   picture…* en een probleem. Er volgt geen dialoog vooraf: de docent heeft het resultaat al
   voor zich en kan *Keep text only* of *Undo paste* kiezen. Ctrl+Shift+V plakt alleen tekst.
7. **Word-handelingen voor de lastige inhoud.**
   - Formules met Alt+= in lineaire notatie, met live voorbeeld.
   - Tabellen via de rasterkiezer, met "First row is a header" standaard aan. Tab gaat naar
     de volgende cel, en Tab in de laatste cel voegt een rij toe.
   - Afbeeldingen via een dialoog die een beschrijving vraagt en standaard een bijschrift
     (figure) maakt.
8. **Focus raakt nooit kwijt.** Na stap 1 vond de jury focus die naar `body` viel. Hier
   heeft elk menu, elke popover en elke dialoog een vaste terugkeerplek:
   - de cursor waar hij stond;
   - het object dat je bewerkte;
   - of het veld dat het probleem oplost.

   De toetsenbordafspraken op het vel:
   - Esc in een vraag selecteert het hele object;
   - Enter gaat terug de tekst in;
   - Delete op een geselecteerd object verwijdert het en meldt wat er met de response
     verdwijnt;
   - Properties wordt nooit opnieuw opgebouwd terwijl de focus erin staat;
   - F6 loopt de regio's langs.

## Wat het opoffert

- **De kantlijn kost breedte.** Met ¶ aan schuift het vel 80 px naar rechts. Op een laptop
  met beide panelen open is dat krap. Daarom staat de kantlijn standaard uit, en daardoor
  ontdekken docenten hem misschien niet.
- **"Show as" is een simulatie, geen afname.** Het vel toont wat zichtbaar is bij een
  *gekozen* uitkomst, niet bij een werkelijk berekende. Voor de echte uitkomst blijft
  Preview nodig. Bij complexe outcome-logica (meerdere feedbackwaarden, template-variabelen)
  kan "Student · wrong" te grof zijn. Daarom is er *Custom outcome value…*, maar dat is weer
  minder docentvriendelijk.
- **Geen vrije HTML-attributen in beeld.** Wie gewend is aan "attribuut toevoegen" in een
  HTML-editor, vindt de attributen verspreid over drie secties. Zoeken (Alt+Q) en *Edit XML
  of selection…* vangen dat op.
- **Plakken beslist zelf.** Omzetten gebeurt zonder vooraf te vragen. Wie een doorhaling
  wilde houden, merkt pas achteraf (in het rapport) dat die verdwenen is.
- **Koppen.** "Heading 1" schrijft `h2`, omdat de itemtitel meestal als `h1` dient in
  players. Dat is een aanname; de spec legt het niet vast. Een docent die `h1` wil, moet het
  via *Format › Paragraph style* kiezen.
- **Contenteditable-gedrag.** Het prototype gebruikt de bewerkbare pagina van de browser.
  Het echte vlak (ProseMirror/Tiptap, ADR 0002) gedraagt zich strakker, bijvoorbeeld bij
  pijltjes rond objecten.

## Hoe getest

Getest met Playwright en headless Chromium op 1240 × 940. Na elke stap is de focus gelogd.

- **Hele pad.** Tekst typen; Picture (dialoog weigert zonder beschrijving, Tab, beschrijving,
  Insert; de cursor staat in het bijschrift); Alt+= `v = h/t` Enter; rasterkiezer met
  toetsenbord en cellen vullen met Tab; Ctrl+Shift+M; keuzes; Esc selecteert het object;
  F8 springt naar *Mark correct*; Enter; Insert › Short answer in the text (pijltjes in het
  menu; de focus staat in *Correct answer*); Feedback block (de focus staat in *Condition*,
  standaard de vraag erboven en "wrong"); Show as wrong/right met pijltjes; plakken uit Word
  met Ctrl+V; *Describe the picture…*; taal Dutch en *Boxed* op de geplakte alinea.
- **Uitkomsten.**
  - Alle 9 stappen van het pad zijn afgevinkt.
  - **Nul keer focus op `body`**, ook na menu's, popovers, dialogen en weergavewissels.
  - Geen consolefouten.
- **Weigering.** Met de cursor in een keuze staat *Short answer in the text* uitgeschakeld,
  met "A question cannot contain another question."
- **XML-weergave.** Bevat `<p lang="nl" class="qti-well">`, `span class="qti-underline"`,
  `<math>`, de feedback-block met `outcome-identifier`/`identifier`/`show-hide` en
  `qti-content-body`, en geen editorlabels.
- **Structure.** Pijltjes en Enter springen naar het element op het vel.
- **Preview.** Een fout antwoord plus *Check answer* toont de feedback; Esc gaat terug naar de
  cursor.
- **F6** loopt menu → werkbalk → Show as → pagina → Properties → statusbalk.
- **Donker thema.** Het vel blijft licht (ADR 0005).

**Niet getest:** schermlezer, forced colors (alleen via de tokens), Firefox/WebKit, en echt
plakken uit Word. Het prototype gebruikt een opgenomen Word-fragment; de zuiveringscode
werkt ook op echte klembordinhoud, maar is daarmee niet uitgeprobeerd.
