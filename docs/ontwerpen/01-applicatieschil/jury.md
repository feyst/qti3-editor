# Jury — ontwerpstap 1: applicatieschil

Datum: 2026-11-26 · Jury: ux-jury · Beoordeeld: geanonimiseerde kopieën Ontwerp 1, 2 en 3
(elk `index.html`, `kaart.md`, `rationale.md`, met de definitieve tokens uit stap 0).

## Werkwijze

- Elk prototype in headless Chromium (Playwright, 1280 × 800) doorgeklikt. Het gewone pad uit
  de brief is **alleen met het toetsenbord** gedaan: starten → nieuwe vraag → tekst →
  meerkeuze invoegen → juiste antwoord aanwijzen → preview, antwoord en score → opslaan. Na
  elke stap zijn de focus, de zichtbaarheid van de focus, de statusbalk en open dialogen
  gelogd.
- Opslaan in drie omgevingen: desktop, web Chrome/Edge en web Firefox/Safari. Daarna een
  wijziging na het opslaan of downloaden, en "crash / tabblad gesloten" met herstel.
- Opslaan terwijl er nog problemen open staan.
- Zoeken naar opdrachten en instellingen met Alt+Q, op zes termen: `max-choices`, `shuffle`,
  `template processing`, `time limit`, `ssml`, `stylesheet`.
- Menubalk met F10 en de pijltjes, Alt+letter, en F6 tussen de regio's.
- Volledigheid: elke kaart.md naast de functiegroepen uit de brief en de categorieën van
  `docs/spec-inventaris.md`.

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/). Ik heb alleen de kopieën
beoordeeld en niet in `variant-*` gekeken.

## De drie richtingen in het kort

| | Ontwerp 1 "Word met weergaven" | Ontwerp 2 "Pages and views" | Ontwerp 3 "Word met een pakketmap" |
|---|---|---|---|
| Commando's | Menubalk + één werkbalk + zoekveld (Alt+Q) | Menubalk + één werkbalk + zoekdialoog (Alt+Q) | Menubalk + werkbalk met contextgroep + zoekveld in de titelbalk (Alt+Q) |
| Documenten | Pakketboom + documenttabs, één pakket per venster | Genummerde lijst "pages" (zoals PowerPoint), **geen tabs**, één document tegelijk | Pakketboom + documenttabs (ook XML en toets als tab) |
| Eenvoudig/expert | Eén UI; *weergaven* Page / Structure / XML / Preview (statusbalk, zoals Word) | Eén UI; *weergaven* per aspect: Write / Score / Try it + More views (Feedback, Variables, Accessibility, Details, XML) | Eén UI; progressieve onthulling in het eigenschappenpaneel, Variables-paneel verborgen |
| Preview | Wisselt op dezelfde plek (Ctrl+F2, Esc terug) | Weergave *Try it* (F5) | Schakelaar Edit · Preview, rechterpaneel toont *Result* |
| Problemen | Paneel standaard dicht; statusbalk en F7/F8 | Paneel standaard open | Paneel standaard dicht; statusbalk en F8 |

Geen van de drie kiest een lint.

## Wat ik tegenkwam

### Gewone pad met alleen het toetsenbord

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Starten → nieuwe vraag | Ctrl+N vanaf de *Start*-tab; de cursor staat in de alinea. | Tab naar *New question*, Enter. Ctrl+N werkt pas als de focus in de app staat. | Tab naar de tegel *Blank question*, Enter. Een tegel *Multiple choice* zet in één klik een meerkeuzevraag klaar. |
| Meerkeuze invoegen | Ctrl+Shift+M zet de cursor in de vraag. Er komen **vier lege antwoorden en een plaatshouder "Heading (optional)"** bij, dus de statusbalk meldt meteen "5 warnings". | Ctrl+Alt+C zet de cursor in de vraag, met drie keuzes. Tab gaat steeds tekst → *Mark correct* → volgende keuze. | Ctrl+Shift+Q opent de galerij, Enter voegt in. De cursor gaat naar **keuze 1, niet naar de vraag** (*Prompt*). |
| Juiste antwoord | F8 springt naar *Properties › Correct answer* (keuzelijst). Daarna **valt de focus terug op `body`**. | F8 springt naar *Mark correct* op de eerste keuze, Enter, en de focus blijft staan. | F8 springt naar *Mark correct*, Enter; de voetregel meldt "Correct answer set". |
| Preview | Ctrl+F2: de focus staat op het eerste keuzerondje; *Check answer* geeft "Correct — score 1 of 1" plus *Details for test constructors*. Esc terug, maar **de focus gaat weer naar `body`**. | F5: de focus staat op de tab *Try it*; via *More views*, *Start again* en *Back to writing* kom je bij het item. *How this score was worked out*. F5 terug. | Ctrl+Shift+Enter: de focus staat op het keuzerondje. *Submit answer* toont de score, het rechterpaneel wordt *Result* (RESPONSE, SCORE, MAXSCORE, completionStatus). Esc terug; de focus staat op *Edit*. |
| Opslaan (desktop) | Ctrl+S, naam, Enter → "Saved 10:45". De naam wordt afgeleid uit de eerste tekst. | Ctrl+S, Enter → "Saved". De standaardnaam is in het prototype altijd "Rivers of Europe" (een prototypefout). | Ctrl+S opent *Save As* met een keuze tussen .zip, map en losse .xml. **Enter in het naamveld slaat niet op**; daarvoor moet je naar de knop *Save*. |

Alle drie halen het pad. Ontwerp 2 houdt de focus het best vast. Ontwerp 1 verliest hem drie
keer naar `body`, en dat is een WCAG 2.4.3-probleem dat in de bouw moet worden opgelost.

### Opslaan op het web en herstel na een crash

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Chrome/Edge | Browserkiezer, daarna in place; status "Unsaved changes · autosaved for recovery". | Browserkiezer, daarna "Saved". | Browserkiezer; status "Not saved yet · kept in this browser". |
| Firefox/Safari | De opdracht heet ***Download package (.zip)*** (met downloadicoon). Bij de eerste keer legt een dialoog in twee punten uit dat het werk in de browser bewaard blijft en dat *Download* een .zip geeft, met "Don't explain again". Status: "Kept in this browser · newer changes not downloaded (last download 10:47)". | Dialoog *Download a copy*; de bestandsnaam krijgt datum en tijd. Status "Downloaded · no changes since", daarna een teller van wijzigingen. Sluiten met niet-gedownloade wijzigingen vraagt: *Download… / Close, keep in browser / Cancel*. | Vaste balk bovenin ("This browser cannot save into a folder…", *Got it*). *Save (download .zip)*; status "changed since download at 10:47". Bij sluiten verschijnt de eigen dialoog van de browser. |
| Crash / tab dicht | Bovenaan *Start*: "Recovered: … has changes you had not saved", met *Open recovered version* / *Discard*. Op het web: "Kept in this browser · newer than your last download". | Melding bovenaan het startscherm: *Continue with this work* / *Discard it*. | Melding "Your work was kept in this browser — kept at 10:47", met *Open recovered version* / *Discard*. |

Alle drie volgen ADR 0004: niets beloven wat de browser niet kan, en geen werk verliezen.
Ontwerp 1 en 3 benoemen het eerlijkst dat "Save" in Firefox een download is. Ontwerp 2
heeft de beste sluitdialoog.

### Opslaan met open problemen

In alle drie kun je opslaan met open problemen, zonder melding: Ontwerp 2 met "1 error", 1 en
3 met waarschuwingen. Alleen Ontwerp 1 schrijft een regel op (fouten blokkeren *Export*, niet
*Save*) en noemt de vraag hoe je dan geen ongeldige QTI schrijft een open punt. Zie
beslispunt 5.

### Zoeken naar een QTI-optie (Alt+Q)

| Zoekterm | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| `max-choices` | "Maximum answers — Properties › More options · max-choices"; Enter zet de focus **in het veld** | **geen resultaat** | twee resultaten; het eerste is "Answer type", dus Enter landt in de verkeerde keuzelijst; "Maximum selections" is het tweede |
| `shuffle` | naar het veld | geen resultaat | naar het veld |
| `template processing` | naar *Structure › Template processing — none* | geen resultaat | menu-item (stap 6) |
| `time limit` | *Test › Time limits* | menu-item | menu-item |
| `ssml` | *Format › Speech* | menu-item | menu-item "Accessibility (catalog, ARIA, spoken text)" |
| `stylesheet` | naar *Structure › Stylesheets — none* | menu-item | menu-item |

Het zoekveld van Ontwerp 2 kent alleen menuopdrachten, geen eigenschappen en geen
QTI-namen. Voor een editor met honderden attributen is dat de belangrijkste zwakte van dat
ontwerp. Ontwerp 1 vindt op QTI-naam én op gewone naam, en springt naar het veld of het
structuuronderdeel.

### Menu's, regio's, sneltoetsen

- **Menubalk.** F10 plus de pijltjes werkt in alle drie (rechts, omlaag, Escape), net als
  Alt+I.
- **Menu-opmaak.** In Ontwerp 1 overlappen in het menu *Insert* de submenu-hints met de
  labels ("Feedback / Inline feedback, Feedback block…", "Instructions for… (rubric block)").
  Zie `ontwerp-1-insert-menu-overlap.png`.
- **F6 tussen regio's** (Word en Windows-conventie) werkt alleen in Ontwerp 2: pages → views →
  pagina → properties → problems → statusbalk. In Ontwerp 1 en 3 doet F6 niets.
- **Sneltoetsen die met platform of browser botsen:**
  - *Ontwerp 3*:
    - Ctrl+Shift+Q (*Insert question*) sluit in Firefox op Windows en Linux de hele browser,
      en een webpagina kan die toets niet afvangen.
    - ⇧⌘Q is op macOS *Log Out*.
    - Ontwerp 3 noemt deze toets juist als web-sneltoets.
  - *Ontwerp 2*: Ctrl+Alt+C is op Windows AltGr+C. Op US-International, de gangbare
    indeling voor wie Nederlands typt met accenten, geeft dat ©.
  - *Ontwerp 1*: dezelfde AltGr-botsing.
    - Ctrl+Alt+1/2/3 (weergaven) geeft ¹ ² ³ op US-International.
    - Ctrl+Alt+N (*New item* op het web) geeft ñ.
  - *Ontwerp 2*: F5 (*Try it*) is in de browser "herladen". Het ontwerp vangt die toets af;
    dat werkt, maar is riskant.

  Les voor de toetsbindingstabel (ADR 0005): **geen Ctrl+Alt+letter of Ctrl+Alt+cijfer op
  Windows en Linux, en geen Ctrl+Shift+Q of ⇧⌘Q**.

### Volledigheid (kaart.md tegen de brief en `spec-inventaris.md`)

Alle drie geven elke functiegroep uit de brief een plek, ook de toets-samensteller met alle
onderdelen. Alle drie bieden alle 22 interacties plus PCI in een gegroepeerde dialoog in
docententaal. De verschillen zitten in wat de brief niet letterlijk noemt maar de inventaris
wel:

| Uit de inventaris | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Context-declaraties | ja (Structure › Variables) | ja | alleen via *Add variable…* |
| Lookup-tabellen bij outcomes | ja | ja | **niet genoemd** |
| Response-processing-fragmenten | ja | ja | **niet genoemd** |
| XInclude | ja ("Included"-blok, bron in Properties) | ja | **niet genoemd** |
| Adaptive selection, variable-mapping, template-defaults | ja | ja | **niet genoemd** |
| Glossary, PNP | niet expliciet (tab Accessibility) | ja | glossary ja, PNP niet |
| QTI 2.x-import (later) | uitgeschakeld menu-item | menu-item (later) | niet genoemd |
| Elk onderdeel van `qti-assessment-item` zichtbaar, ook als het leeg is | **ja**: *Structure*-boom met "— none" en *Add…*; onbekende onderdelen als "Kept as is" (lossless) | via weergaven, niet als één overzicht | nee |

Ontwerp 1 en 2 dekken de inventaris het best. Ontwerp 1 maakt die dekking ook *vindbaar*,
via de Structure-weergave en het zoeken op QTI-naam.

### Schaalbaarheid

- **Honderden items.** Geen van de drie ontwerpt filter of zoeken in de pakketlijst; alleen
  Ontwerp 2 noemt het als gemis. Een boom met groepen en tellers (Ontwerp 1 en 3) schaalt
  beter dan de platte, genummerde lijst van Ontwerp 2.
- **Toets-samensteller.** Ontwerp 1 laat het menu *Item* veranderen in *Test* zodra een
  toets actief is, en een toets opent als tab met de weergaven *Outline*, *Structure*, *XML*
  en *Preview*. Ontwerp 3 opent een toets als documenttab. Ontwerp 2 heeft geen tabs, dus
  item, stimulus en toets tegelijk open hebben vraagt meerdere vensters. Juist dat is het
  werk van een toetsconstructeur.

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 4 | 5 | 5 |
| Efficiëntie (2×) | 4 | 3 | 4 |
| Volledigheid (3×) | 5 | 4 | 4 |
| Consistentie (2×) | 5 | 3 | 4 |
| Foutpreventie (2×) | 4 | 4 | 4 |
| Toegankelijkheid (2×) | 3 | 4 | 3 |
| Uitstraling (1×) | 4 | 4 | 4 |
| **Gewogen totaal** | **63** | **59** | **61** |

### Bewijs per score

**Ontwerp 1 — Word met weergaven**

- Leerbaarheid 4: de *Start*-tab, de hint op het lege vel en het label "No correct answer" met
  "Point out the correct answer" leiden de docent goed. Maar een nieuwe meerkeuzevraag
  begint met vier lege antwoorden, een plaatshouder "Heading" en meteen "5 warnings", en
  *Mark correct* is niet zichtbaar op de keuzerijen zolang er nog geen antwoord is.
- Efficiëntie 4: elke stap heeft een sneltoets (Ctrl+Shift+M, F8 naar het veld, Ctrl+F2, Esc,
  Ctrl+S), en zoeken op `max-choices` zet de focus in één keer in het juiste veld.
- Volledigheid 5: de kaart dekt de brief en vrijwel de hele inventaris, en de
  *Structure*-weergave toont elk onderdeel van het item, ook als het leeg is ("Template
  processing — none", *Add…*). Daarmee is de volledigheid ook zichtbaar en vindbaar.
- Consistentie 5: het is Words eigen model. Weergaveknoppen in de statusbalk (*Print
  Layout / Outline / Draft*), Ctrl+F2 als afdrukvoorbeeld, Alt+Q "Tell me", F7/F8, en een
  *Start*-tab als backstage.
- Foutpreventie 4: het label op het object, de tellers in de statusbalk, F8 naar het veld
  dat het oplost, en een expliciete regel (fouten blokkeren Export, niet Save). De
  standaardwaarschuwingen voor plaatshouders maken het signaal wel ruisig.
- Toegankelijkheid 3: de menubalk en de zoekcombobox zijn goed met het toetsenbord. Maar de
  focus valt op het gewone pad drie keer terug naar `body`, F6 doet niets, en het
  Insert-menu heeft overlappende tekst.
- Uitstraling 4: rustig en volgens de richtlijn; de overlap in het menu is slordig.

**Ontwerp 2 — Pages and views**

- Leerbaarheid 5: op het lege vel staat de rij "How should students answer? Multiple choice ·
  Text entry · Order · Match · All answer types…", en *Mark correct* staat zichtbaar naast
  elke keuze. Dat is de snelste eerste minuut van de drie.
- Efficiëntie 3: er zijn geen documenttabs, het zoeken vindt geen eigenschappen, en een
  vraag is over weergaven verdeeld (feedback instellen = wisselen naar *Feedback*).
- Volledigheid 4: de kaart is het grondigst (met een extra tabel uit de startinventaris, met
  PNP, glossary, lookup en fragmenten). Maar opties zijn niet via zoeken te vinden, en de
  toets-samensteller is alleen beschreven.
- Consistentie 3: het PowerPoint-model (pages, F5) en weergavetabs per aspect zijn geen
  Word-conventie, en F5 botst in de browser met herladen.
- Foutpreventie 4: het problemenpaneel staat open en zegt wat je moet doen, F8 springt naar
  *Mark correct*. Maar opslaan met "1 error" gaat zonder enige melding.
- Toegankelijkheid 4: de focus blijft op het pad steeds op een logische plek, F6 loopt alle
  regio's langs, en de menu's zijn volledig met het toetsenbord te bedienen.
- Uitstraling 4: rustig en volgens de richtlijn.

**Ontwerp 3 — Word met een pakketmap**

- Leerbaarheid 5: het startscherm heeft tegels met een schets (waaronder *Multiple choice*),
  op het lege vel staat "Next: Insert question", *Mark correct* is zichtbaar zolang er geen
  antwoord is, en de voetregel van het object zegt wat er mist.
- Efficiëntie 4: een contextgroep in de werkbalk (*Mark correct*, *Add choice*), de galerij
  op één toets, en zoeken op instellingen. Maar Enter in de opslagdialoog slaat niet op, en
  het eerste zoekresultaat voor `max-choices` is het verkeerde veld.
- Volledigheid 4: alle groepen uit de brief hebben een plek, maar lookup-tabellen,
  RP-fragmenten, XInclude, adaptive selection, variable-mapping en PNP ontbreken in de kaart.
- Consistentie 4: Word 365-achtig (zoekveld in de titelbalk, tegels op *Start*, tabs). Maar
  de sneltoets voor *Insert question* botst met macOS *Log Out* en met Firefox *Quit*.
- Foutpreventie 4: de voetregel op het object, de badge in de pakketboom en F8 naar het veld;
  geen standpunt over het opslaan van onvoltooid werk.
- Toegankelijkheid 3: de focus is zichtbaar en meestal logisch, maar F6 werkt niet, Enter in
  de opslagdialoog doet niets, en een sneltoets kan de browser sluiten.
- Uitstraling 4: rustig; de tegels met een schets zijn sober en geen blob-illustraties.

## Advies

**Winnaar: Ontwerp 1 (63).** **Nummer twee: Ontwerp 3 (61).** Ontwerp 2 (59) heeft het
beste eerste-minuutgevoel en het beste toetsenbordgedrag, maar verliest op de twee punten die
de opdracht het zwaarst maakt: honderden QTI-opties vinden (het zoeken kent geen
eigenschappen) en de toets-samensteller met meerdere documenten tegelijk (geen tabs).

Ontwerp 1 wint omdat het als enige de volledigheid zelf zichtbaar maakt. De
*Structure*-weergave toont elk onderdeel van het item, ook als het leeg is, en het
zoekveld brengt je op gewone naam én op QTI-naam rechtstreeks naar het veld. Het is ook het
dichtst bij Word. De zwaktes zitten in uitwerking, niet in structuur: focusbeheer,
standaardplaatshouders, de menu-opmaak en de sneltoetsen. Die zijn hieronder te herstellen.

### Overnemen in de winnaar

Uit **Ontwerp 2**:
1. **De rij "How should students answer?"** op een lege vraag (vier meestgebruikte typen +
   *All answer types…*), onder de hint.
2. ***Mark correct* zichtbaar op elke keuze zolang er geen juist antwoord is** (ook in
   Ontwerp 3), met de focus erop na F8, en de focus blijft daar na Enter.
3. **F6 / Shift+F6 tussen regio's**: pakket → tabs → pagina → properties → problems →
   statusbalk.
4. **De sluitdialoog voor Firefox/Safari**: *Download… / Close, keep in browser / Cancel*, en
   de teller "N changes since last download" in de statusbalk.
5. **Datum en tijd in de downloadnaam** (Firefox/Safari), zodat de nieuwste kopie in
   Downloads te herkennen is.
6. **"How this score was worked out"** in de preview, naast *Details for test constructors*.
7. Uit de kaart: de extra rijen voor PNP en glossary.

Uit **Ontwerp 3**:
1. **Tegel *Multiple choice* op het startscherm** (naast *Item*/*Blank question*): een
   meerkeuzevraag in één klik.
2. **Contextgroep in de werkbalk** voor het geselecteerde object (*Mark correct*, *Add
   choice*), zonder dat de rest van de werkbalk verspringt.
3. **Preview met het rechterpaneel als *Result*** (RESPONSE, SCORE, MAXSCORE,
   completionStatus) in plaats van een uitklapper onder het item.
4. **Keuze .zip / map / losse .xml in de opslagdialoog** zelf, met één regel uitleg per
   optie.
5. **Een vaste, wegklikbare infobalk in Firefox/Safari** naast de eenmalige uitleg van
   Ontwerp 1.

Te herstellen in Ontwerp 1:
- **Focusbeheer**: na het kiezen van het juiste antwoord, na Esc uit de preview en na
  opslaan gaat de focus terug naar de cursor op de pagina, niet naar `body`.
- **Geen lege extra's bij invoegen**: start met drie keuzes en geen kop-plaatshouder;
  plaatshouders tellen niet als waarschuwing tot de gebruiker het object verlaat.
- **Sneltoetsen**: weergaven en *New item* (web) niet op Ctrl+Alt+cijfer of Ctrl+Alt+letter
  (AltGr). Leg in de toetsbindingstabel een verbodenlijst vast: Ctrl+Alt+* op
  Windows/Linux, Ctrl+Shift+Q / ⇧⌘Q, F5/Ctrl+R/Ctrl+N/Ctrl+W/Ctrl+T op het web.
- **Insert-menu**: de submenu-hints mogen labels niet overlappen; zet ze in een echt submenu.
- **Filter in het pakketpaneel** (typ om te filteren, plus groepering per map) voor pakketten
  met honderden items. Geen van de drie heeft dit; het moet erbij.

## De beslispunten

1. **Lint of geen lint: geen lint.** Menubalk (op macOS de systeemmenubalk) + één werkbalk +
   een contextgroep voor de selectie + zoeken met Alt+Q dat ook eigenschappen en QTI-namen
   vindt. Een lint kan op macOS niet in de systeemmenubalk, kost ±90 px hoogte en zou
   vooral functies tonen die een docent niet nodig heeft. Het ontdekbaarheidsprobleem dat
   een lint oplost, lossen het zoeken en de *Structure*-weergave beter op voor honderden
   opties. Kanttekening: geen ontwerper heeft een lint uitgewerkt, dus dit besluit rust op
   argumenten, niet op een vergelijking. Neem in de eerste hardop-denktest met docenten
   expliciet de vraag "waar zou je X zoeken?" op.
2. **Tabs of één document per venster: documenttabs binnen één pakket per venster.** Een
   tweede pakket opent in een nieuw venster (desktop) of browsertabblad (web). Zo is altijd
   duidelijk in welk pakket een document zit, en kan de toetsconstructeur item, stimulus en
   toets naast elkaar open hebben. Eén document per venster (Ontwerp 2) breekt de
   toets-samensteller.
3. **Modi, weergaven of één UI: één UI met progressieve onthulling, plus een klein aantal
   weergaven van hetzelfde document**: Page, Structure, XML (alleen-lezen) en Preview. Geen
   schakelaar Simple/Expert. Weergaven verschillen in *representatie*, niet in *aspect*:
   scoring, feedback en toegankelijkheid van een object staan in het eigenschappenpaneel bij
   dat object (met "More options · n settings" en *Show QTI names*), niet in aparte tabs
   zoals bij Ontwerp 2. Grote onderwerpen (regel-editor voor response/template/outcome
   processing, toetsstructuur) openen als eigen tab of dialoog. Eén undo-geschiedenis over
   alle weergaven (ADR 0002).
4. **Preview: op dezelfde plek wisselen is de standaard.** Ctrl+F2 of de werkbalk, Esc terug,
   en de cursor terug waar hij stond. Het rechterpaneel wordt *Result* (Ontwerp 3). *Preview
   beside page* (*View*-menu) en een apart venster (alleen desktop, tweede scherm) zijn
   opties; de uitwerking hoort bij stap 11. Reden: op een laptop is naast elkaar te smal, en
   editor en preview delen dezelfde typografie (ADR 0002 punt 8), dus naast elkaar toont
   twee keer bijna hetzelfde vel.
5. **Opslaan van onvoltooid werk: "onvoltooid is niet ongeldig".** Het advies:
   - **Het model is altijd XSD-geldig.** Het ProseMirror-schema en het model weigeren
     ongeldige structuren (ADR 0002). Een handeling die de inhoud ongeldig zou maken, kan
     niet, of zet een geldige standaard neer: een gegenereerde identifier, minstens één
     keuze. Wat de problemenlijst meldt ("No correct answer", "Choice C is empty", "Text
     entry has no answer") is onvolledig of didactisch zwak, maar **wel geldige QTI**.
   - **Save is daarom nooit geblokkeerd en schrijft altijd geldige QTI.** Er komt geen
     conceptmarkering in het manifest (niet-standaard, en de manifestsemantiek mag niet van
     de editor afhangen). Er komt ook geen aparte conceptversie van het pakket; dat geeft
     twee bestanden die uit elkaar lopen. De problemen worden bij het openen opnieuw
     berekend; daarvoor hoeft niets in het bestand.
   - **Fouten blokkeren alleen *Export for delivery* en *Check package*.** Die tonen de
     problemenlijst en zeggen welke vraag nog niet af is. Waarschuwingen blokkeren niets.
   - **Tussentoestanden die nog geen QTI kunnen zijn** blijven in de herstelopslag van de
     editor (desktop: app-data; web: OPFS/IndexedDB) en komen pas in het pakket als ze
     geldig zijn. Voorbeelden: half getypte XML in *Edit as XML…* of een onvolledige regel
     in de regel-editor. Save schrijft dan de laatste geldige versie en meldt dat in de
     statusbalk ("1 change not saved: scoring rule is incomplete").
   - Wil een auteur een item expliciet als "nog niet af" markeren, dan kan dat met het
     standaardveld LOM `lifeCycle/status = draft` in de metadata (stap 10). Dat is een
     bewuste keuze van de gebruiker, niet iets wat de editor automatisch zet.

   De architect legt dit vast in het mapping- of validatie-ADR. De conformance-tester krijgt
   een test: "opslaan met open problemen geeft XSD-geldige output".

## Bewust niet gedaan

- Niet getest met een echte schermlezer, en niet in Firefox, WebKit of Safari zelf: de
  prototypes simuleren die opslagflows.
- Dialogen van het besturingssysteem zijn in de prototypes nagebootst; ik heb hun gedrag
  alleen beoordeeld voor zover het ontwerp het bepaalt, zoals Enter = standaardknop.
- Niet in `docs/ontwerpen/01-applicatieschil/variant-*` gekeken.
- Geen QTI-spec-paragrafen beoordeeld. Wel heb ik de kaarten tegen de categorieën van
  `docs/spec-inventaris.md` gelegd; de exacte attributen per paneel horen bij latere stappen.

## Schermafbeeldingen

In [jury-screenshots/](jury-screenshots/):

| Bestand | Wat |
|---|---|
| `ontwerp-{1,2,3}-start.png` | Eerste start |
| `ontwerp-1-f8-naar-juiste-antwoord.png` | F8 springt naar *Correct answer*; vier lege antwoorden en een kop-plaatshouder |
| `ontwerp-1-preview-score.png` | Preview: "Correct — score 1 of 1" |
| `ontwerp-1-structure.png` | Weergave *Structure* met "— none"-onderdelen |
| `ontwerp-1-insert-menu-overlap.png` | Overlappende tekst in het menu *Insert* |
| `ontwerp-1-zoeken-max-choices.png` | Alt+Q `max-choices` → *Maximum answers* |
| `ontwerp-1-crashherstel.png` | "Recovered: …" op de *Start*-tab |
| `ontwerp-1-firefox-download.png`, `-firefox-tab-heropend.png` | Firefox: uitleg en "Kept in this browser · newer than your last download" |
| `ontwerp-2-lege-pagina.png` | "How should students answer?" op de lege vraag |
| `ontwerp-2-mark-correct.png` | *Mark correct* per keuze, focus blijft op de knop |
| `ontwerp-2-try-it.png` | Weergave *Try it* |
| `ontwerp-2-more-views.png` | Weergave *Score* + menu *More views* |
| `ontwerp-2-zoeken-geen-resultaat.png` | Alt+Q `max-choices` geeft niets |
| `ontwerp-2-firefox-download.png`, `-crashherstel.png` | Download met tijdstempel; herstelmelding |
| `ontwerp-3-lege-vraag.png` | Lege vraag met "Next: Insert question" |
| `ontwerp-3-vraaggalerij.png` | Galerij met alle typen |
| `ontwerp-3-preview-result.png` | Preview met *Result*-paneel |
| `ontwerp-3-save-dialoog.png` | Save As met .zip / map / .xml; Enter slaat niet op |
| `ontwerp-3-xml-tab.png` | XML als alleen-lezen tab |
| `ontwerp-3-zoeken-max-choices.png` | Alt+Q `max-choices`: eerste resultaat is "Answer type" |
| `ontwerp-3-firefox-download.png`, `-crashherstel.png` | Infobalk + *Save a copy*; herstelmelding |
