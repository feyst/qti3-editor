# Variant A — Werkbank en papier

Prototype: [index.html](index.html). Open het in een browser; thema (systeem/licht/donker) en
platform (Windows/macOS/Linux) zijn te wisselen.

## De richting in één zin

Een warmgrijze, dichte werkbank van systeemfont, menubalk en één werkbalk rond een wit vel
papier in een eigen leesletter, waarop interacties als objecten staan, net als tabellen of
inhoudsbesturingselementen in Word, en waar één petrol-inktkleur alleen selectie en focus
aangeeft.

## Voor wie

- **De docent** die Word kent en geen QTI kent. Wat die herkent: een vel papier op een grijze
  achtergrond, een menubalk met *File Edit View Insert*, een werkbalk met B/I/U, een
  object dat een kader en een label krijgt als je erop klikt, en een spellingcontrole-achtige
  problemenlijst.
- **De toetsconstructeur** die wél QTI kent: die vindt in het eigenschappenpaneel bij elk
  veld de QTI-term (`max-choices`, `response-identifier`) rechts naast het label, en alle
  geavanceerde opties onder inklapbare secties. De dichtheid (13 px, rijen van 24 px) maakt
  lange formulieren werkbaar.

## Waarom zo

1. **Gereedschap en inhoud zien er verschillend uit.** De schil gebruikt het systeemfont, het
   papier een leesletter (Source Serif 4). Alles wat de kandidaat ziet staat in de
   documentletter, alles wat alleen de auteur ziet (objectlabel, *Correct*, *Add choice*) in
   de UI-letter. Zo is zonder uitleg te zien wat in de toets komt en wat hulpmiddel is.
2. **Interactie = object, zoals in Word.** Niet geselecteerd: dun kader en een stil label
   ("Multiple choice"), dus je ziet dat het een ding is zonder dat de pagina een formulier
   wordt. Geselecteerd: inktkader, gevuld label, pas dan de bewerkhulpen. Dit is het gedrag
   van Word-inhoudsbesturingselementen en tabellen, dus de docent weet al hoe het werkt.
3. **Kleur heeft één betekenis per kleur.** Petrol is selectie en focus. Groen is "juist
   antwoord" of "in orde", rood is fout, amber is waarschuwing. Er is geen decoratieve kleur,
   dus kleur trekt alleen de aandacht als er iets te zien is. Een warmgrijze ondertoon geeft
   karakter zonder accent; dat vermijdt "Inter op wit met één blauwe knop".
4. **Klassieke menubalk plus één werkbalk, geen lint.** De menubalk is de volledige,
   doorzoekbare en toetsenbordtoegankelijke kaart van alle functies (Alt-mnemonics) en past
   op macOS in de systeemmenubalk. De werkbalk heeft alleen het dagelijkse werk; de
   belangrijkste invoegactie (*Question*) heeft een tekstlabel.
5. **Problemen zoals de spellingcontrole.** Een golflijn en een label op het object in de
   tekst, een lijst met ernst, oorzaak, oplossing en plek, en klikken brengt je naar het object
   en het veld. Zo blijft "nooit ongeldige output" begrijpelijk voor iemand die geen XSD kent.
6. **Rust door een paar vaste regels:** lijnen in plaats van schaduw, radius 3 px, geen
   koppen groter dan 14 px in de schil, animaties hooguit 120 ms en uit bij
   `prefers-reduced-motion`.

## Wat het opoffert

- **Geen lint.** Wie Word 365 gewend is, zoekt misschien eerst naar tabbladen. Functies die
  in een lint met grote knoppen zichtbaar zijn, zitten hier in een menu. We ruilen
  zichtbaarheid in voor rust en platformechtheid; het eigenschappenpaneel en de
  *Question*-knop moeten dat compenseren. Of dat genoeg is, moet in stap 1 (applicatieschil)
  met docenten getest worden.
- **Dicht is minder uitnodigend.** 13 px en 24 px-rijen zijn efficiënt voor de constructeur,
  maar ogen voor een eerste gebruiker drukker dan een luchtige webapp. Werkbalkknoppen zijn
  28 px: groot genoeg voor WCAG 2.2 (2.5.8, minimaal 24 px), niet geschikt voor touch.
- **Een serif in het documentvlak** wijkt af van wat veel toetsplatforms tonen. Het
  documentvlak volgt daarom de echte renderer; Source Serif 4 is alleen de standaard van ons
  eigen previewthema. Wie een schreefloze letter wil (bijvoorbeeld voor leerlingen met
  dyslexie), stelt dat per stylesheet in.
- **Systeemfont betekent per platform een iets ander beeld** (Segoe UI, SF Pro, Cantarell).
  Pixelgelijkheid over platformen geven we op voor een app die zich thuis voelt.
- **Weinig kleur betekent weinig "merk".** De app is herkenbaar aan zijn vorm (papier,
  objectlabels), niet aan een kleur.

## Platformconventies

| | Windows | macOS | Linux (GNOME/KDE) |
|---|---|---|---|
| Menu | In het venster, onder de titelbalk, Alt-mnemonics onderstreept | Systeemmenubalk met appmenu *QTI Editor* (About, Settings ⌘,, Quit ⌘Q) en *Window*-menu; geen mnemonics | In het venster, Alt-mnemonics (zoals Windows) |
| Titelbalk | Native (Tauri-decoraties), knoppen rechts | Native, verkeerslichten links, titel gecentreerd | Native via de windowmanager; mockup toont GNOME-stijl |
| Sneltoetsen | Ctrl+…, Redo Ctrl+Y, F1 help | ⌘…, Redo ⇧⌘Z, ⌘? help | Ctrl+…, Redo Ctrl+Shift+Z, F1 help |
| Font | Segoe UI Variable / Segoe UI | SF Pro (system-ui) | Cantarell / Ubuntu / Noto Sans (system-ui) |
| Dialoogknoppen | Primaire knop links van Cancel | Primaire knop rechts | Volgt GTK/KDE: primair rechts |
| Thema | Volgt systeem licht/donker | Volgt systeem | Volgt `prefers-color-scheme` |

Sneltoetslabels in menu's worden per platform uit dezelfde i18n-sleutel en één
toetsbindingstabel gegenereerd; de mockup laat dat zien bij het wisselen van platform.

## Contrast (WCAG 2.2 AA)

Berekend met de WCAG-formule voor relatieve luminantie. Eis 4.5:1 voor tekst, 3:1 voor
UI-randen, focusindicatoren en iconen (1.4.11).

| Voorgrond | Achtergrond | Gebruik | Licht | Donker |
|---|---|---|---|---|
| text `#1d1c1a` / `#e9e7e2` | paper `#ffffff` / `#21201e` | Vraagtekst | 17.0 | 13.2 |
| text | chrome `#e9e7e3` / `#252422` | Menu, werkbalk | 13.8 | 12.5 |
| text | panel `#f4f3f0` / `#2c2b28` | Eigenschappen | 15.3 | 11.5 |
| text-muted `#5b5852` / `#aaa69e` | panel | Hulptekst, QTI-termen | 6.4 | 5.8 |
| text-muted | chrome | Statusbalk | 5.7 | 6.4 |
| text-muted | paper | Objectlabel (niet geselecteerd) | 7.1 | 6.7 |
| text | accent-weak `#d3e6e9` / `#1d3d43` | Geselecteerde rij | 13.2 | 9.4 |
| on-accent `#ffffff` / `#0f1a1c` | accent `#0f5966` / `#6cc0cf` | Label geselecteerde interactie, primaire knop | 8.0 | 8.5 |
| accent | paper | Focusring, selectiekader | 8.0 | 7.8 |
| accent | chrome | Focusring in werkbalk | 6.4 | 7.4 |
| error `#a3262a` / `#f2838a` | paper | Foutmelding bij veld | 7.3 | 6.5 |
| error | error-bg `#fbe9e9` / `#3a2224` | Foutlabel | 6.3 | 5.8 |
| warning `#7a4a00` / `#e6b25a` | warning-bg `#fbf0d6` / `#3a2f1c` | Waarschuwingslabel op object | 6.6 | 6.8 |
| ok `#256b2e` / `#86c98d` | paper | "Correct"-markering | 6.5 | 8.3 |
| border `#8f8a82` / `#7a766f` | field `#ffffff` / `#1c1b19` | Rand invoerveld | 3.4 | 3.8 |
| border | panel | Rand veld/knop op paneel | 3.1 | 3.1 |

`border-subtle` (scheidingslijnen tussen vlakken, kader van een niet-geselecteerde
interactie) haalt geen 3:1 en hoeft dat niet: het is decoratief, het label van het object
(7.1:1) draagt de informatie.

Overige toegankelijkheid in de richtlijn: focus is altijd een ononderbroken lijn van 2 px in
de accentkleur met 1 px afstand (in velden binnen de rand), alleen bij `:focus-visible`;
status nooit alleen in kleur (altijd icoon + tekst); doelgrootte minimaal 24 px; animatie uit
bij `prefers-reduced-motion`.

## Hoe getest

- Gerenderd in headless Chrome op 1280 px (licht en donker, Windows/macOS/Linux-mockup) en
  390 px breed; op smal scherm scrolt alleen de venster-mockup horizontaal binnen een
  focusbare regio, de pagina zelf niet.
- Contrastwaarden berekend met een script (WCAG-luminantieformule) over de tokenwaarden.
- Toetsenbord: alle knoppen, velden, inklapbare secties, het Insert-menu (pijltjes, Escape) en
  de problemenlijst zijn met Tab bereikbaar en tonen de focusstijl. Niet getest met een
  echte schermlezer.
