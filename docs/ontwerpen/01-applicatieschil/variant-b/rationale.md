# Rationale — applicatieschil, variant B: "Word met weergaven"

Prototype: [index.html](index.html). Het gebruikt de tokens en fonts uit
`../../00-visuele-richtlijn/definitief/`. Waar elke functie zit: [kaart.md](kaart.md).

## De richting in één zin

Eén venster met een menubalk, één werkbalk en documenttabs. Het gewone werk gebeurt op de
*pagina*, zoals in Word. Alles wat dieper gaat, zit in andere *weergaven* van hetzelfde
document (Structure, XML, Preview), en niet in een aparte expertmodus. Een zoekveld voor
opdrachten vindt elke functie, ook op de QTI-naam.

## Voor wie

- **De docent.** Opent de app, klikt *New › Item*, typt de vraag, kiest *Insert question ›
  Multiple choice*, typt de antwoorden en klikt *Mark correct*. Daarna `Ctrl+F2` om het als
  leerling te proberen en `Ctrl+S`. In de hele flow komt hij geen QTI-woord tegen, geen
  apart paneel dat hij moet begrijpen en geen moduskeuze. In het prototype kost dat pad
  zeven stappen. Elke stap heeft een sneltoets, en elke stap staat ook gewoon als knop of
  menu-item in beeld.
- **De toetsconstructeur.** Werkt in hetzelfde venster en vindt de diepere lagen op drie
  manieren:
  1. *More options* onder elk eigenschappenpaneel;
  2. de weergave **Structure** (`Ctrl+Alt+2`): elk onderdeel van het item als boom, ook de
     lege onderdelen;
  3. **zoeken naar opdrachten** (`Alt+Q`) en ***Show QTI names***, waarmee hij in zijn eigen
     termen kan werken (`max-choices`, `qti-response-processing`).

## Waarom zo

### 1. Commandostructuur: menubalk en één werkbalk, geen lint

- **Volledig en native.** De menubalk is de volledige, doorzoekbare kaart van alle functies.
  Hij werkt met het toetsenbord (Alt-mnemonics, pijltjes, `F10`) en is op macOS de echte
  systeemmenubalk, met app-menu en *Window*. Een lint kan dat op macOS niet zijn.
- **Klein gewoon pad.** De werkbalk bevat alleen wat de docent dagelijks gebruikt: opslaan,
  ongedaan maken, opmaak, afbeelding/tabel/formule, ***Insert question*** (met label en
  menu), *Check* en *Preview as student*. Al het andere zit één laag dieper in de menu's.
  De menu's zijn gesorteerd van gewoon naar zeldzaam; zeldzame dingen staan onder een
  submenu *Advanced*.
- **Wat een lint zou geven, en waarom het hier niet nodig is.** Een lint maakt meer functies
  direct zichtbaar. Maar die ruimte (± 90 px hoogte) zou voor docenten vooral gevuld zijn
  met opties die ze niet nodig hebben. Het probleem dat een lint oplost, "waar zit die ene
  functie?", lossen wij op met **zoeken naar opdrachten**. Dat is het "Vertel me wat je wilt
  doen"-veld uit Word en de zoekfunctie in het Help-menu van macOS. Daarnaast hebben we de
  **dialoog *All question types*** met alle 22 interacties en PCI, in docententaal.
- **Het *Item*-menu is contextueel.** Bij een toets heet het *Test*. Zo krijgen
  toets-samenstellen en item-maken elk een eigen menu zonder dat beide altijd in de weg
  staan.

### 2. Projectmodel: alles is een pakket

- Een nieuw item start een nieuw (onopgeslagen) pakket. Opslaan bewaart dat pakket als .zip
  of als map. De docent hoeft het woord "pakket" pas te kennen als hij opslaat. De dialoog
  legt het in één zin uit ("Most test platforms import the .zip").
- **Het linkerpaneel *Package*** toont wat erin zit (Items, Stimuli, Tests, Media, Package
  properties), met daarboven altijd *waar* het staat ("Documents\Biology\…", of "Kept in
  this browser").
- **Documenten openen als tabs.** Dat is bekend uit browsers en goed te gebruiken op het
  web. Een tweede pakket opent in een tweede venster. Zo is het altijd duidelijk bij welk
  pakket een tab hoort.
- **Een los .xml-item** opent ook, en wordt teruggeschreven als los .xml. Het paneel zegt
  dan "Single item — not in a package" en biedt *Add to a package…*.

### 3. Panelen: drie vaste plekken en standaard rustig

| Plek | Paneel |
|---|---|
| Links | *Package* (en *Outline* als tweede tab, voor lange items en toetsen) |
| Rechts | *Properties*, *Item* en *Accessibility* |
| Onder | *Problems* |

- *Properties* volgt de selectie en heeft een kruimelpad ("Item › Text › Multiple choice"),
  zodat je met één klik het bovenliggende element selecteert.
- *Problems* is **standaard dicht**. De statusbalk telt de problemen; `F7`, `F8` of een klik
  op de teller opent het paneel. Zo werkt ook de spellingcontrole in Word: de golflijn en
  het icoon in de statusbalk zijn genoeg tot je ernaar vraagt.

### 4. Eenvoudig en expert: één UI, met weergaven in plaats van modi

Een modusschakelaar ("Simple / Expert") lijkt overzichtelijk, maar heeft twee problemen:

- de docent die één keer een geavanceerde optie nodig heeft, moet raden dat die achter een
  andere modus zit;
- de expert ziet dezelfde opdracht op twee plekken.

Wij scheiden daarom niet op *gebruiker* maar op *representatie*:

| Weergave | Voor | Wat |
|---|---|---|
| **Page** | Iedereen | WYSIWYG, het gewone werk |
| **Structure** | Expert | Alle QTI-onderdelen van het item als boom met eigenschappen, ook lege onderdelen ("— none", *Add…*). Hier zitten variabelen, response en template processing, stylesheets, catalog, companion materials en metadata. |
| **XML** | Controle | Alleen-lezen; de selectie loopt mee |
| **Preview** | Iedereen | Wat de leerling ziet, inclusief scoren |

Dit is het mentale model van Word (*View › Print Layout / Outline / Draft*, en de knoppen
rechts in de statusbalk). Er is één undo-geschiedenis over alle weergaven heen (ADR 0002,
punt 5).

### 5. Preview: wisselen, niet naast elkaar

- `Ctrl+F2` (Word: afdrukvoorbeeld), de werkbalk of de statusbalk wisselt in dezelfde tab
  naar de kandidaatweergave. `Esc` gaat terug.
- De leerling ziet het item op volle breedte, zoals het echt wordt afgenomen.
- *Check answer* toont de score. *Details for test constructors* toont `RESPONSE` en
  `SCORE`. Er gaat niets verloren: na terugkeren staat de cursor waar die stond.
- Naast elkaar bewerken en previewen kost op een laptopscherm te veel breedte. Het blijft
  een optie in stap 11 (*View › Preview beside page*).

### 6. Opslaan: één opdracht met drie werkingen, steeds eerlijk benoemd

| Omgeving | Bij de eerste keer | Daarna | Status |
|---|---|---|---|
| Desktop | Native opslaandialoog: naam, plek, ".zip" of "map" | `Ctrl+S` schrijft terug | "Saved 14:02" / "Unsaved changes · autosaved for recovery" |
| Web, Chromium | De opslagkiezer van de browser (File System Access) | `Ctrl+S` schrijft terug; handles komen in *Recent* | Idem |
| Web, Firefox/Safari | De dialoog **"Download your package"** legt in twee regels uit: je werk blijft in deze browser bewaard, en *Download* geeft je een .zip. Met de optie "Don't explain again". | `Ctrl+S` downloadt direct | "Kept in this browser · newer changes not downloaded (last download 14:03) · *Download .zip*" |

- In Firefox en Safari heet de opdracht niet "Save" maar ***Download package (.zip)***, met
  een downloadicoon. Iets beloven dat de browser niet kan, zou gebruikers op het verkeerde
  been zetten.
- Werk gaat nooit verloren:
  - concepten worden automatisch bewaard (desktop in app-data, web in OPFS/IndexedDB);
  - sluiten met wijzigingen vraagt *Save / Don't save / Cancel*, op het web via
    `beforeunload`;
  - na een crash of een gesloten tabblad staat bovenaan de tab *Start* "Recovered: …" of
    "Kept in this browser".

### 7. Eerste gebruik: een tab *Start*, geen wizard

- Bij de eerste start opent de tab *Start* met twee kolommen: *New* (Item, Test, Stimulus,
  Empty package) en *Open*, en daarnaast *Recent*.
- Een lege staat is gewoon tekst ("Nothing yet. Packages you open or save appear here.").
  Er zijn geen illustraties.
- Eén alinea "Good to know" legt in drie zinnen het model uit (schrijven als in Word, een
  vraag invoegen zoals een tabel, geldig QTI).
- Op het lege vel staat een hint die verdwijnt zodra er een vraag is: "Insert a question
  with Insert question…".
- De eerste vraag kost een docent zo minder dan een minuut.

### 8. Validatie in de schil

Dit volgt de richtlijn (§8):

- een vlag op het object ("No correct answer");
- tellers in de statusbalk;
- `F7` (check) en `F8` / `Shift+F8`;
- een probleem activeren zet de cursor in het veld dat het oplost (*Properties › Scoring ›
  Correct answer*) of op de lege tekst op de pagina.

Waarschuwingen blokkeren niets. Fouten blokkeren *Export* (het bestand voor een
afnameplatform), maar niet *Save*: onvoltooid werk moet je altijd kunnen bewaren.

**Open punt voor de architect:** hoe een pakket met onvoltooid werk wordt opgeslagen zonder
dat er ongeldige QTI ontstaat. Twee mogelijkheden zijn een conceptmarkering in het manifest
en een aparte conceptopslag.

## Wat het opoffert

- **Zichtbaarheid van zeldzame functies.** Zonder lint zie je functies als template
  processing of SSML pas als je een menu opent of zoekt. We kiezen bewust voor rust op het
  gewone pad. Of zoeken plus menu's genoeg is, moet een hardop-denktest met docenten laten
  zien.
- **Twee representaties van één document.** Page en Structure tonen dezelfde dingen op
  verschillende manieren. Een expert die in Structure iets verandert, ziet dat pas op Page
  als hij terugschakelt. Het kruimelpad en "Item text (springt naar Page)" beperken de
  verwarring, maar heffen haar niet op.
- **Preview naast de pagina** is er niet standaard. Wie ziet en tegelijk bewerkt, moet
  wisselen.
- **Eén pakket per venster.** Twee pakketten vergelijken betekent twee vensters (desktop) of
  twee tabbladen (web). Daar staat tegenover dat het nooit onduidelijk is welk item in welke
  .zip terechtkomt.
- **"Alles is een pakket"** betekent dat een docent die alleen één XML-bestand wil, kiest
  voor *Export › This item as XML*. Een los .xml openen en terugschrijven werkt wel.
- **Webopslag in Firefox/Safari** blijft afhankelijk van de browseropslag. Die kan de
  gebruiker (of de browser bij ruimtegebrek) wissen. De statusbalk zegt daarom altijd of er
  wijzigingen zijn die nog niet gedownload zijn.
- **Sneltoetsen in de webversie** wijken af waar de browser ze opeist:
  - *New item* is daar `Ctrl+Alt+N` en *Close document* `Ctrl+Alt+W`;
  - *Exit* bestaat op het web niet.

  De labels komen uit dezelfde toetsbindingstabel als op de desktop, dus de menu's tonen
  altijd de toets die echt werkt.

## Platformconventies

| | Windows | macOS | Linux | Web |
|---|---|---|---|---|
| Menu | In het venster, Alt-mnemonics, `F10` | Systeemmenubalk met app-menu (About, Settings ⌘,, Quit) en *Window*. Geen menubalk in het venster; zoeken via *Help*. | In het venster, Alt-mnemonics | In het venster op elk OS, met ⌘-labels op een Mac |
| Opdrachten zoeken | `Alt+Q` (Word) | *Help* › zoekveld (systeem) | `Alt+Q` | `Alt+Q` / in de menubalk |
| Dialoogknoppen | Standaardknop eerst | Standaardknop rechts | Standaardknop rechts (GNOME) | Volgt het OS |
| Gewijzigd-markering | `•` in de titel en een stip in de tab | "— Edited" in de titel en een stip in de tab | `•` in de titel en een stip in de tab | `•` in de titel van het tabblad |
| Opslaan | Native dialoog | Native sheet | GTK/KDE-dialoog | File System Access of download |

## Hoe getest

Getest met Playwright en headless Chrome. Elke controle hieronder slaagde.

**Gewone pad (desktop, Windows-sneltoetsen), zoveel mogelijk met het toetsenbord:**

- *New › Item* zet de cursor in de alinea.
- `Ctrl+Shift+M` voegt een meerkeuzevraag in, met de cursor in de vraag.
- Na het typen van de antwoorden meldt de statusbalk "1 warning".
- `F8` gaat naar *Correct answer* in Properties; *Mark correct* geeft "No problems".
- `Ctrl+F2` opent de preview; antwoord A plus *Check answer* geeft "Correct — score 1 of 1".
- `Esc` gaat terug.
- `Ctrl+S`, naam, `Enter` geeft "Saved hh:mm". Alle 7 stappen zijn gehaald.

**Overige controles:**

- **Menu's**: `F10` en `→` lopen alle 7 menu's langs; `Alt+V` opent *View*.
- **Zoeken**: `Alt+Q` en dan "max-choices" plus `Enter` gaat naar het veld *Maximum
  answers*.
- **Weergaven**: `Ctrl+Alt+2` opent *Structure*; `Ctrl+Alt+3` toont XML met
  `<qti-value>choice-A</qti-value>`.
- **Focus**: bij 60 keer `Tab` heeft elke stop een zichtbare focus.
- **Herstel na crash**: de tab *Start* biedt "Recovered: …" aan.
- **Firefox-flow**: de eerste keer opslaan toont de uitleg, daarna de downloadbalk en
  "downloaded". Een wijziging geeft "newer changes not downloaded". Na een gesloten tabblad
  staat het werk onder "Kept in this browser".
- **macOS (desktop)**: systeemmenubalk, geen menubalk in het venster.
- **Forced colors en donker thema**: schermafbeeldingen bekeken. Het geselecteerde object
  heeft een dubbele rand; in het donkere thema blijft de pagina licht.
- **Smal scherm**: op 390 px scrolt de pagina niet horizontaal.
- **Console**: geen fouten.

**Niet getest:** een echte schermlezer, Firefox en WebKit zelf (het prototype simuleert hun
opslagflow) en echte native dialogen. In het prototype zijn de opslagdialogen nagebootst en
gemarkeerd als "stands in for the … save dialog".
