# Visuele richtlijn — QTI 3 Editor

Status: definitief volgens [ADR 0005](../../../besluiten/0005-visuele-richtlijn.md). Basis is
variant B ("Papier op het bureau"). Daarbovenop komen de overnames uit variant A en C en de
herstelpunten uit het [juryrapport](../jury.md).

| Bestand | Wat |
|---|---|
| [index.html](index.html) | De richtlijn, toegepast en klikbaar: een venster op ware grootte, alle componenten met hun toestanden en de sneltoetstabel. Laadt `tokens.css` en `fonts/`. |
| [tokens.css](tokens.css) | CSS custom properties (`--qe-*`) voor licht, donker, forced colors en reduced motion, plus `@font-face`. Direct bruikbaar in de app. |
| [tokens.json](tokens.json) | Dezelfde waarden, bedoeld voor tooling (lint, tests, Tauri-native kleuren). |
| [fonts/](fonts/) | Source Serif 4 variable (Roman + Italic, WOFF2) en `OFL.txt`. |

## 1. Richting in één zin

Een warmgrijs, dicht kantoorgereedschap rond een wit vel papier. Een ingevoegde vraag
gedraagt zich als een Word-inhoudsbesturingselement. Er is één vaste inktkleur (petrol), en
die betekent alleen "geselecteerd", "toetsenbordfocus" of "standaardknop van een dialoog".

## 2. Kleur

### Tokens

`tokens.css` en `tokens.json` zijn de enige bron. In componenten staan geen losse
kleurwaarden. De twee bestanden zijn uit één tabel gegenereerd en moeten samen veranderen.
Zodra er een build is, wordt `tokens.css` uit `tokens.json` gegenereerd; dat is een taak
voor frontend-dev.

Er zijn twee groepen:

- **Gereedschap**: `canvas`, `chrome`, `panel`, `surface`, `text`, `text-muted`, `rule`,
  `rule-strong`, `ctrl-border`, `hover`, `pressed`, `accent`, `accent-weak`, `sel-text`,
  `on-accent`, `focus`, `error`, `error-weak`, `warn`, `warn-weak`, `ok` en `note`.
- **Pagina** (`page-*`): alles wat op het vel staat, ook de editormarkeringen die op het
  vel getekend worden (tabje, vlag, "Correct").

### Thema's

- **Licht** is de standaard. **Donker** volgt het besturingssysteem
  (`prefers-color-scheme`). Een gebruiker kan het thema vastzetten met `data-theme="light|dark"`
  op `<html>`.
- **In het donkere thema blijft de pagina licht**, iets gedimd (`#E9E6DF`), met dezelfde
  inkt als in het lichte thema. Een donkere pagina als optie (*View › Dark page*) komt later.
  Die vraagt een tweede thema voor alle `--qti-*`-kleuren van de renderer en dekking in de
  pariteitstest.
- **Het accent is vast petrol**, niet de systeemaccentkleur. Een systeemaccent kan rood of
  groen zijn en botst dan met de fout- en de goed-kleur. Systeemkleuren gebruiken we alleen
  bij forced colors.

### Wat een kleur mag betekenen

| Token | Wel | Nooit |
|---|---|---|
| `accent`, `focus` | Selectiekader, focusring, balk van de huidige rij, balk van de actieve tab, de ene standaardknop in een dialoog | Decoratie, koppen, iconen, werkbalkknoppen (ook niet *Preview*), links in lopende UI-tekst, een tweede "primaire" knop in hetzelfde beeld |
| `accent-weak` | Tint achter een geselecteerde rij of een gemarkeerd menu-item | Als enig signaal; altijd samen met een balk, kader of omlijning |
| `error` | Achthoek + woord "Error", rand van 2 px om een ongeldig veld + melding, vlag op een object | Zonder achthoek en woord; voor verwijderknoppen; als nadruk |
| `warn` | Driehoek + woord "Warning", vlag op een object | Zonder driehoek en woord; voor "new" of "beta" |
| `ok` | Markering "Correct" bij een antwoord (alleen in de editor), "No problems" in de statusbalk | Succesbanners, toasts, "saved"-meldingen, positieve decoratie |
| `text-muted`, `note` | Labels, hints, sneltoetsen, QTI-namen, problemen van niveau *Note* (cirkel) | Uitgeschakelde toestand op zichzelf (dan ook een gestippelde rand) |
| `rule`, `rule-strong` | Haarlijnen tussen rijen en vlakken (decoratief) | Als enige begrenzing van een veld of knop |
| `ctrl-border` | Rand van velden, knoppen met rand, menu's en dialogen (≥ 3:1) | Scheiding tussen vlakken (te zwaar) |
| `page-*` | Alles op het vel | Alles buiten het vel |

### Contrast (WCAG 2.2 AA)

Berekend met de formule voor relatieve luminantie. Tekst moet minstens 4,5 halen.
Niet-tekst (randen van velden, focusring, radioknop, objectkader) moet minstens 3 halen
(1.4.11, 2.4.13). Alle 41 paren slagen.

| Voorgrond | Achtergrond | Licht | Donker | Eis |
|---|---|---|---|---|
| `text` | `surface` | 16,7 | 13,0 | 4,5 |
| `text` | `panel` | 14,9 | 11,7 | 4,5 |
| `text` | `chrome` | 13,3 | 12,9 | 4,5 |
| `text` | `canvas` | 10,0 | 14,7 | 4,5 |
| `text-muted` | `panel` | 6,7 | 6,4 | 4,5 |
| `text-muted` | `chrome` | 6,0 | 7,0 | 4,5 |
| `text-muted` | `surface` | 7,5 | 7,1 | 4,5 |
| `sel-text` | `accent-weak` | 8,8 | 8,9 | 4,5 |
| `text` | `accent-weak` | 12,8 | 8,7 | 4,5 |
| `on-accent` | `accent` | 7,8 | 8,4 | 4,5 |
| `accent` | `panel` | 7,0 | 7,1 | 4,5 |
| `error` | `panel` | 6,6 | 5,9 | 4,5 |
| `error` | `surface` | 7,4 | 6,6 | 4,5 |
| `error` | `chrome` | 5,9 | 6,5 | 4,5 |
| `error` | `error-weak` | 5,9 | 5,4 | 4,5 |
| `warn` | `panel` | 6,3 | 7,4 | 4,5 |
| `warn` | `chrome` | 5,6 | 8,2 | 4,5 |
| `warn` | `warn-weak` | 5,9 | 6,2 | 4,5 |
| `ok` | `panel` | 6,2 | 7,5 | 4,5 |
| `ok` | `chrome` | 5,5 | 8,3 | 4,5 |
| `ctrl-border` | `panel` | 3,7 | 4,0 | 3 |
| `ctrl-border` | `surface` | 4,1 | 4,4 | 3 |
| `ctrl-border` | `chrome` | 3,3 | 4,3 | 3 |
| `focus` | `panel` | 7,0 | 7,1 | 3 |
| `focus` | `chrome` | 6,2 | 7,8 | 3 |
| `focus` | `canvas` | 4,7 | 8,9 | 3 |
| `focus` | `surface` | 7,8 | 7,9 | 3 |
| `focus` | `accent-weak` | 6,0 | 5,3 | 3 |
| `page-text` | `page-bg` | 16,7 | 13,4 | 4,5 |
| `page-muted` | `page-bg` | 7,5 | 6,2 | 4,5 |
| `page-on-accent` | `page-accent` | 7,8 | 7,8 | 4,5 |
| `page-accent` | `page-bg` | 7,8 | 6,3 | 3 |
| `page-focus` | `page-bg` | 7,8 | 6,3 | 3 |
| `page-control` | `page-bg` | 5,4 | 4,6 | 3 |
| `page-object-rule` | `page-bg` | 3,5 | 3,2 | 3 |
| `page-error` | `page-bg` | 7,4 | 6,4 | 4,5 |
| `page-error` | `page-error-weak` | 5,9 | 5,9 | 4,5 |
| `page-warn` | `page-warn-weak` | 5,9 | 6,1 | 4,5 |
| `page-ok` | `page-bg` | 6,9 | 6,1 | 4,5 |
| `page-text` | `page-ok-weak` | 14,1 | 12,8 | 4,5 |
| `page-ok` | `page-ok-weak` | 5,8 | 5,8 | 4,5 |

De veldrand op het paneel haalt 3,7. Dat is ruimer dan de 3,09 waar de jury bij variant A
op uitkwam.

## 3. Typografie

**Gereedschap: het systeemfont** (`--qe-font-ui`). Dat is Segoe UI (Variable) op Windows, SF
op macOS en Cantarell, Ubuntu of Noto Sans op Linux.

| Rol | Corps / gewicht | Token |
|---|---|---|
| Paneeltitel (de grootste letter in de schil) | 14 / 600 | `fs-l` |
| Standaard UI-tekst, menu's | 13 / 400 | `fs-ui` |
| Sectiekop, veldlabel, sneltoets | 12 / 600 resp. 400 | `fs-m` |
| Statusbalk, hints, vlaggen | 11,5 | `fs-s` |
| QTI-naam (monospace, alleen secundair) | 11 | `fs-xs` |

Regels voor de schil:

- In de schil is niets groter dan 14 px. Hiërarchie komt van gewicht en plaats.
- Cijfers in panelen en de statusbalk zijn tabulair.
- QTI-namen staan standaard uit. *View › Show QTI names* zet ze aan.

**Pagina: Source Serif 4** (`--qe-font-page`), met dezelfde maat als de renderer: `1rem`
bij `line-height: 1.5` (ADR 0002 §8).

- Het documentvlak en de preview gebruiken dezelfde letter.
- Een eigen stylesheet van het item gaat altijd voor.
- Een schreefloos alternatief (Source Sans 3) leveren we nu niet mee. We kijken er opnieuw
  naar als de pariteitstest er is.

**Fontlicentie.** De fontbestanden zijn de ongewijzigde WOFF2-variable-bestanden uit Adobe's
release 4.005 (`adobe-fonts/source-serif`). Ze vallen onder SIL OFL 1.1, met Reserved Font
Name "Source".

- Meeleveren mag, mits `OFL.txt` erbij zit.
- **Niet subsetten of aanpassen onder dezelfde naam.** Een aangepaste versie mag de naam
  "Source" niet dragen.
- Wie later wil subsetten, hernoemt de familie of neemt een subset die met toestemming van
  Adobe verspreid wordt.
- Grootte: 776 kB samen (Roman + Italic). Dat is aanvaardbaar voor de desktop-app. Op het
  web laadt de browser met `font-display: swap`.

## 4. Iconen

- Getekend op een raster van 16 × 16, met een lijn van 1,5 px, rechte uiteinden,
  verstekhoeken en één kleur (`currentColor`).
- Geen vulling. Er is één uitzondering: de **foutachthoek is massief**, als een stopbord. Een
  achthoek met alleen een omtrek leest op 12–16 px als de cirkel van *Note*.
- **De ernst zit in de vorm en komt altijd met een woord:** massieve achthoek = *Error*,
  driehoek = *Warning*, cirkel = *Note*.
- Alles wat niet vanzelf spreekt, krijgt een tekstlabel ("Insert question", "Check",
  "Preview as student").
- Alleen iconen die Word-gebruikers al kennen staan zonder label: B, I, U, lijst, afbeelding,
  tabel, opslaan, ongedaan maken. Ze hebben wel altijd een tooltip met de sneltoets en een
  `aria-label`.

## 5. Dichtheid

De basiseenheid is 4 px. Toegestane stappen zijn 4, 8, 12, 16 en 24.

| Element | px |
|---|---|
| Titelbalk | 32 |
| Menubalk, paneelkop, tabstrook, sectiekop | 26 |
| Werkbalk (knoppen 26 × 26) | 34 |
| Veld, keuzelijst, lijstrij, menu-item | 24 (haalt WCAG 2.5.8) |
| Statusbalk | 22 |
| Keuzerij op de pagina | ≥ 32 |
| Hoekradius | 2 (de enige) |

- Er zijn geen kaarten. Vlakken worden gescheiden door één lijn van 1 px.
- In eigenschappenformulieren staat per rij één eigenschap: het label links, het control
  rechts. De QTI-naam staat er alleen onder als *Show QTI names* aan staat.
- Alle maten schalen mee met de tekstgrootte van het besturingssysteem en de zoom van de
  app.

## 6. Focus is niet selectie

|  | Focus (toetsenbord) | Selectie (waar het eigenschappenpaneel over gaat) |
|---|---|---|
| Object op de pagina | Ring van 2 px in `page-focus`, **4 px buiten** het kader. Het kader blijft gestippeld. | Doorgetrokken kader van 2 px in `page-accent` en een gevuld tabje |
| Rij in een lijst | Ring van 2 px, **net binnen** de rij (`outline-offset: -2px`) | Balk van 2 px links in `accent` en een tint `accent-weak` |
| Knop, tab, veld | Ring van 2 px; bij velden binnen de rand | Knop "aan": `pressed` en rand `ctrl-border`. Actieve tab: balk van 2 px boven en vet. |
| Menu-item | Tint en een balk van 2 px links (de native menuconventie; geen ring) | — |

Gedrag:

- Op de pagina verplaatst `Tab` de focus van object naar object. `Enter`, `Space` of een
  klik selecteert, en dan volgt het eigenschappenpaneel.
- In een lijst met één selectie bewegen focus en selectie samen met de pijltjestoetsen.
- Focus en selectie mogen samenvallen. Ze blijven altijd van elkaar te onderscheiden.

## 7. Objecten en markeringen op de pagina

- **Niet geselecteerd**: een gestippeld kader in `page-object-rule` en een stil tabje met
  icoon en naam ("Multiple choice"). Bij hover wordt het kader doorgetrokken.
- **Geselecteerd**: een doorgetrokken inktkader, een gevuld tabje en een voetregel met de
  status ("Correct answer set · 1 point") en de volgende logische stap ("+ Add choice").
- **Juiste antwoord**: een tint `page-ok-weak` achter de rij en het label "✓ Correct". Op
  elke andere rij van een geselecteerde interactie staat de knop **Mark correct**
  (zichtbaar bij hover en focus). Die knop en de keuzelijst *Correct answer* in het paneel
  zijn twee wegen naar dezelfde waarde. De definitieve vorm komt in stap 3.
- **Probleem op een object**: een vlag rechtsboven op het kader (bij een inline object
  linksboven), met de vorm en het woord ("No correct answer"). Een fout trekt het kader door
  in `page-error`.
- **Nooit editortekst in de itemtekst.** Alles wat de kandidaat niet ziet, staat op het
  kader: tabje, vlag, voetregel, "Correct".

## 8. Problemenlijst

De lijst werkt als een spellingcontrole:

- **Een regel** bestaat uit drie delen: de ernst (vorm + woord), één zin die zegt wat er mis
  is en waarom dat ertoe doet ("Students can never score this point"), en de plek.
- **Activeren** (klik of `Enter`) selecteert het object, klapt de juiste sectie in het
  eigenschappenpaneel open en zet de cursor in het veld dat het oplost. Onder dat veld staat
  een melding die zegt wat wél mag ("Type the answer that counts as correct, for example
  *chlorophyll*"). Het veld krijgt een rand van 2 px in `error`, `aria-invalid` en
  `aria-describedby`.
- **Oplossen** in het veld laat het probleem direct verdwijnen, uit de lijst, uit de vlag en
  uit de statusbalk.
- **Sneltoetsen**: `F7` controleert het item (zoals de spelling- en grammaticacontrole in
  Word) en gaat naar het eerste probleem. `F8` en `Shift+F8` gaan naar het volgende en het
  vorige probleem.
- De statusbalk toont "1 error" en "1 warning" als knoppen. Een klik springt naar het eerste
  probleem van die soort.
- **Fouten blokkeren export. Waarschuwingen en notes niet.**

## 9. Toetsenbord en menu's

**Menubalk**: `role="menubar"` met een roving tabindex. Er staat maar één tabstop in de balk.

| Toets | Op een menutitel | In een open menu |
|---|---|---|
| `←` `→` | Naar de vorige of volgende titel, rondgaand. Als er een menu open was, opent het buurmenu. | Opent het buurmenu op het eerste item |
| `↓`, `Enter`, `Space` | Openen en focus op het eerste item | `↓` gaat naar het volgende item; `Enter` of `Space` voert uit |
| `↑` | Openen en focus op het laatste item | Vorige item |
| `Home`, `End` | Eerste of laatste titel | Eerste of laatste item |
| `Esc` | Terug naar waar de focus vóór het menu was | Menu dicht, focus terug op de titel |
| `Tab` | Verlaat de menubalk | Menu dicht, verlaat de menubalk |

- **`Alt`** (loslaten zonder andere toets) of **`F10`** zet de focus op de menubalk. Op
  Windows en Linux worden de mnemonics dan onderstreept. **`Alt+letter`** opent dat menu
  direct.
- Na het uitvoeren van een menu-item gaat de focus terug naar waar die vóór het menu was.

**Sneltoetsen komen uit één toetsbindingstabel** (`KEYMAP`). Per commando-id staan daarin de
i18n-sleutel en de binding voor Windows, macOS en Linux. Menu's, tooltips, `aria-keyshortcuts`
en het overzicht *Help › Keyboard shortcuts* worden allemaal uit die tabel gemaakt. Een
sneltoets die alleen in een label staat, bestaat niet. Stap 1 (applicatieschil) bepaalt de
volledige lijst. De vaste ankers:

| Commando | Windows | macOS | Linux |
|---|---|---|---|
| Opslaan / Opslaan als | Ctrl+S / Ctrl+Shift+S | ⌘S / ⇧⌘S | Ctrl+S / Ctrl+Shift+S |
| Ongedaan maken / Opnieuw | Ctrl+Z / Ctrl+Y | ⌘Z / ⇧⌘Z | Ctrl+Z / Ctrl+Shift+Z |
| Item controleren | F7 | F7 | F7 |
| Volgend / vorig probleem | F8 / Shift+F8 | F8 / ⇧F8 | F8 / Shift+F8 |
| Preview als leerling | Ctrl+F2 | ⌘F2 | Ctrl+F2 |
| Help | F1 | ⌘? | F1 |
| Afsluiten | Alt+F4 | ⌘Q | Ctrl+Q |

Let op voor stap 1: in de webversie vangt de browser sommige combinaties zelf af (Ctrl+W,
Ctrl+N, Ctrl+T, F5). Voor die commando's heeft de webversie een andere binding of alleen het
menu.

## 10. Forced colors en reduced motion

**Forced colors** (Windows-contrastthema's): in `tokens.css` wijzen alle tokens dan naar
systeemkleuren (`Canvas`, `CanvasText`, `Highlight`, `HighlightText`, `ButtonBorder`,
`GrayText`, `Field`). Daarbovenop gelden deze regels:

- Een geselecteerde rij krijgt een rand van 2 px in `Highlight`. Dat geldt ook voor toggles
  die aan staan, de segmentknoppen en een geopende menutitel. **Een tint is nooit het enige
  signaal.**
- Een geselecteerd object krijgt een dubbele rand van 3 px in `Highlight` en een tabje gevuld
  met `Highlight`/`HighlightText` (`forced-color-adjust: none`). Een niet-geselecteerd object
  blijft gestippeld.
- De focusring wordt `CanvasText`, met dezelfde afstand. Zo blijft hij anders dan selectie.
- De actieve tab krijgt een balk van 3 px in `Highlight` en een onderstreping.
- Een gefocust menu-item wordt `Highlight`/`HighlightText`.
- Statuskleuren worden `CanvasText`. De vorm en het woord dragen de ernst.
- Schaduwen verdwijnen. De pagina krijgt een omlijning van 1 px in `CanvasText`.

**Reduced motion**:

- Standaard is er geen animatie (`--qe-motion: 0ms`).
- De enige toegestane overgang is een fade van 80 ms op menu's en tooltips
  (`--qe-motion-menu`). Onder `prefers-reduced-motion: reduce` wordt die 0.
- Springen naar een probleem scrollt direct, nooit vloeiend.
- Er is niets dat knippert of pulseert, geen skeleton-shimmer en geen spinner. Lang werk
  toont tekstuele voortgang in de statusbalk.

## 11. Platformverschillen

| | Windows | macOS | Linux (GNOME/KDE) | Web |
|---|---|---|---|---|
| Titelbalk | Native (Tauri), vensterknoppen rechts | Native, verkeerslichten links | Native via de windowmanager | Van de browser |
| Menu's | Menubalk in het venster, `Alt`-mnemonics | Systeemmenubalk met app-menu *QTI Editor* (About, Settings ⌘,, Quit ⌘Q) en een menu *Window*. In het venster staat geen menubalk en er zijn geen mnemonics. | Menubalk in het venster, `Alt`-mnemonics | Menubalk in het venster |
| Modifier | Ctrl | ⌘ (⌃ alleen waar ⌘ bezet is) | Ctrl | Volgt het OS van de bezoeker |
| Redo | Ctrl+Y | ⇧⌘Z | Ctrl+Shift+Z | Volgt het OS |
| Instellingen | *Edit › Settings…* | *QTI Editor › Settings…* | *Edit › Settings…* | *Edit › Settings…* |
| Volgorde van dialoogknoppen | Standaardknop eerst: *Save · Don't save · Cancel* | Standaardknop rechts: *Don't Save … Cancel · Save* | Standaardknop rechts (GNOME) | Volgt het OS |
| UI-font | Segoe UI | SF | Cantarell / Ubuntu / Noto Sans | `system-ui` |
| Thema | Volgt het systeem | Volgt het systeem | Volgt `prefers-color-scheme` | Idem |

Selectievakjes, keuzelijsten en nummervelden zijn native controls, getint met
`accent-color`.

## 12. Componentregels in het kort

- **Knoppen.** In werkbalken en panelen zijn knoppen nooit gevuld. Alleen de standaardknop
  van een dialoog is gevuld (`accent`), en daarvan is er hooguit één per beeld. Knoppen met
  een label in de werkbalk hebben een rand en een `surface`-achtergrond.
- **Velden.** 24 px hoog met een rand in `ctrl-border`. Ongeldig: een rand van 2 px in
  `error`, de achthoek en een zin die zegt wat wél mag. Uitgeschakeld: een gestippelde rand,
  tekst in `text-muted` en een hint waarom.
- **Secties.** Inklapbaar, met een chevron. Het getal rechts zegt hoeveel instellingen erin
  zitten. Onder *More options* staan alle overige QTI-attributen.
- **Tooltip.** Een `surface`-vlak met een rand in `ctrl-border` en de menuschaduw. Hij toont
  de naam, de sneltoets en bij velden de QTI-naam. Hij opent ook bij focus, niet alleen bij
  hover.
- **Schaduw.** Alleen op wat zweeft (menu, tooltip, dialoog): een harde verschuiving van
  2 px. Daarnaast alleen onder de pagina.

## 13. Wel en niet

**Wel**

- Vlakken scheiden met een lijn van 1 px of een tint.
- Kleur alleen gebruiken voor selectie, focus en status.
- De ernst tonen als vorm + woord.
- Het systeemfont in de schil, Source Serif 4 op de pagina.
- Elk icoon dat niet vanzelf spreekt een label geven.
- Editormarkeringen op het kader van het object zetten, nooit in de itemtekst.
- De platformmenu's en -sneltoetsen volgen (Ctrl ↔ ⌘, `Alt`-mnemonics, het app-menu van
  macOS, de volgorde van dialoogknoppen).
- Schaduw alleen op wat zweeft en onder de pagina.

**Niet**

- Gradiënten, glow, glas, neon, iets paarsblauws.
- Kaarten met zachte schaduw, radius boven 2 px, pilknoppen.
- Gevulde knoppen in werkbalken of panelen.
- Koppen boven 14 px in de schil, hero-vlakken, illustraties voor lege toestanden.
- Emoji, sparkles, "magische" knoppen.
- Accent als decoratie (gekleurde koppen, gekleurde iconen).
- Focus die eruitziet als selectie, of selectie die alleen een tint is.
- Animatie zonder reden, of langer dan 80 ms.

## 14. Wat er veranderd is ten opzichte van variant B

| Bron | Punt | Waar |
|---|---|---|
| A | Klik op een probleem selecteert het object, opent de sectie en zet de focus in het foute veld, met een melding wat wél mag | §8; venster in `index.html` |
| A | Waarschuwingslabel (vlag) op het objectkader in plaats van editortekst in de itemtekst | §7 |
| A | Sneltoetslabels uit één toetsbindingstabel | §9; `KEYMAP` |
| A | Een wel/niet-lijst | §13 |
| A | Menugedrag bij `Enter` en `Esc` | §9 |
| C | Regels voor forced colors | §10; `tokens.css` |
| C | Per kleur een tabel met wel en nooit | §2 |
| C | Ernst als vorm + woord (achthoek, driehoek, cirkel) | §4, §8 |
| C | `F8` voor het volgende probleem | §8 |
| C | "Mark correct" op de keuzerij | §7 |
| Herstel | Pijltjesnavigatie door de hele menubalk, plus `Alt`/`F10` en `Alt+letter` | §9 |
| Herstel | Focus ziet er anders uit dan selectie | §6 |
| Herstel | Forced colors en reduced motion uitgeschreven | §10 |
| Herstel | *Preview as student* niet meer gevuld | §12 |
| Herstel | Fonts zelf gehost | §3; `fonts/` |
| Herstel | Het eigenschappenpaneel volgt de selectie (keuze, tekstinvoer, afbeelding, item) | `index.html` |
| Besluit | De pagina blijft licht en gedimd in het donkere thema; het accent is vast; Source Serif 4 op 1rem/1,5 | §2, §3 |

## 15. Hoe getest

Getest in headless Chromium (Playwright, met de Chrome van het systeem) op 1300 × 950. Elke
controle hieronder slaagde.

- **Toetsenbord, menubalk**: `F10` gaat naar *File*. `→` loopt alle 7 menu's langs en gaat
  rond. `Enter` opent op het eerste item, `↓` gaat naar het volgende. `→` in een open menu
  opent *Edit* op het eerste item. `Esc` brengt de focus terug naar *Edit*, een tweede `Esc`
  naar het document. `Alt+I` opent *Insert*.
- **Toetsenbord, pagina**: met de focus op de gap is er een ring van 2 px met 4 px afstand,
  terwijl de gap niet geselecteerd is. `Enter` selecteert, en het paneel wisselt naar *Text
  entry*.
- **Problemen**:
  - `F8` zet de focus in *Correct answer*. Nog een `F8` zet hem in *Description* van de
    afbeelding.
  - Een beschrijving typen lost de waarschuwing op (teller, vlag en statusbalk).
  - `Shift+F8` gaat terug.
  - *Mark correct* werkt de pagina en het paneel bij.
- **Tabvolgorde**: 70 tabstops lang heeft elke stop een zichtbare outline.
- **Donker thema**: de pagina is `#E9E6DF`.
- **Forced colors** (`forcedColors: 'active'`):
  - Een geselecteerde rij heeft een doorgetrokken rand van 2 px.
  - Een geselecteerd object heeft een dubbele rand van 3 px; een niet-geselecteerd object
    blijft gestippeld.
  - De actieve tab heeft een balk van 3 px.
- **Reduced motion**: `--qe-motion-menu` is 0 ms.
- **Font**: Source Serif 4 laadt uit `fonts/`.
- **Smal scherm**: op 390 px scrolt de pagina niet horizontaal.
- **Console**: geen fouten.

Niet getest: een echte schermlezer (NVDA, VoiceOver, Orca), Firefox en WebKit, en echte
Windows-contrastthema's. Forced colors is alleen geëmuleerd.
