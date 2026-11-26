# Variant C — "Galley" (drukproef)

## De richting in één zin

De editor als drukproef op het bureau van een zetter: rustig warmgrijs gereedschap rond een
gedrukte pagina, haarlijnen in plaats van kaarten, en een **kantlijn** naast de pagina die
structuur, selectie en problemen draagt.

## Voor wie

- **Docenten.** Zij kennen het beeld al: een toetsblad met aantekeningen in de marge. Wat op
  de pagina staat is de vraag; wat in de kantlijn of eromheen staat is gereedschap. Dat
  onderscheid hoeft niemand uit te leggen.
- **Toetsconstructeurs.** Zij vinden in dezelfde kantlijn en in het eigenschappenpaneel de
  QTI-naam (`RESPONSE`, `max-choices`) in monospace, altijd onder de gewone term. De
  schakelaar "QTI names" zet die laag aan of uit.

## Waarom zo

1. **Twee stemmen die nooit mengen.** Het gereedschap gebruikt het systeemfont van het
   platform, de pagina een boekletter (schreef). Daardoor is in één oogopslag te zien wat de
   kandidaat straks ziet en wat van de editor is — de kern van WYSIWYG, zonder kaders of
   badges op de pagina zelf.
2. **De kantlijn als enige editor-laag op de pagina.** Elk blok heeft een label in de marge
   ("Choice" + QTI-naam). Het label is een knop: klikken of Enter selecteert het blok.
   Selectie is een blauwe balk plus dun kader; een probleem is een rode balk plus "1 problem"
   in dezelfde woorden als de problemenlijst. Niet-geselecteerde blokken tonen exact de
   kandidaatweergave.
3. **Kleur betekent iets of ontbreekt.** Drie lagen warmgrijs (desk, chrome, panel), één
   inktblauw accent dat uitsluitend "geselecteerd / focus / huidig" betekent, en drie
   statuskleuren die altijd samengaan met een vorm (achthoek, driehoek, cirkel) én een woord.
   Geen gradiënten, geen decoratieve tinten.
4. **Lijnen, geen kaarten.** Regio's worden gescheiden door een haarlijn van 1px. Hoekradius
   2px, de enige schaduw is een harde verschuiving van 2px onder menu's. Dat geeft het beeld
   van drukwerk en technisch tekenwerk in plaats van een web-app.
5. **Dicht gereedschap, ruime pagina.** Besturingselementen zijn 26px hoog op een raster van
   4px; de pagina heeft 16/25px tekst en keuzerijen van minimaal 32px.
6. **Iconen als tekenmerken.** 16px-raster, lijndikte 1,5px, rechte uiteinden, verstek­hoeken,
   geen vulling. Antwoordtypen krijgen altijd een tekstlabel; alleen algemeen bekende
   opdrachten (opslaan, ongedaan maken, afbeelding, tabel) staan als los icoon.

## Wat het opoffert

- **De kantlijn kost 96px paginabreedte.** Op smalle vensters moet hij inklappen tot alleen de
  balk; dat is in deze stap niet uitgewerkt.
- **Schreefletter op de pagina is een keuze, geen QTI-gegeven.** Afnameplatforms tonen vaak
  schreefloos. De eigen stylesheet van een item gaat voor; voor volledige gelijkheid moet het
  product één open gelicentieerde schreefletter meeleveren (het prototype gebruikt een lokale
  stack en oogt dus per platform iets anders).
- **De pagina blijft licht in het donkere thema** (iets gedimd, `#E9E6DF`). Trouw aan wat de
  kandidaat ziet, maar feller dan een volledig donkere werkruimte. Een optie "donkere pagina"
  is mogelijk maar bewust niet de standaard.
- **Geen systeem-accentkleur.** Het accent is vast inktblauw, zodat selectie in elk thema en
  op de pagina dezelfde betekenis en hetzelfde contrast houdt. Wie in het OS een eigen
  accentkleur koos, ziet die hier niet terug.
- **Sober.** Er is weinig dat "modern" oogt; de stijl is herkenbaar maar niet opvallend. Wie
  een lint met grote kleurige knoppen verwacht, vindt één compacte werkbalk.
- **Kleine tekst.** Bijschriften en QTI-namen zijn 10,5–11px. Dat is alleen secundaire
  informatie, maar het vraagt om een zoomoptie voor de hele UI.

## Platformconventies

| | Windows | macOS | Linux | Web |
|---|---|---|---|---|
| Menu | In het venster, Alt-mnemonics onderstreept | Systeemmenubalk met appmenu; in het venster wordt niets getekend | In het venster, Alt-mnemonics | In het venster op elk OS |
| Sneltoetsen in menu's | Ctrl+S, Ctrl+Y, F1 | ⌘S, ⇧⌘Z, ⌘? | Ctrl+S, Ctrl+Y, F1 | Volgt het OS van de bezoeker |
| UI-font | Segoe UI | San Francisco | Bureaubladfont (Cantarell, Ubuntu, Noto Sans) | `system-ui` |
| Titelbalk, schuifbalken, bestandsdialogen | Native | Native | Native | Van de browser |
| Knopvolgorde in dialogen | OK · Cancel | Cancel · OK | Cancel · OK (GNOME) | Volgt het OS |

Verder: selectievakjes, keuzelijsten en nummervelden zijn de native besturingselementen, alleen
getint met het accent. Het thema volgt `prefers-color-scheme`; `prefers-reduced-motion` schakelt
de enige overgang uit; bij Windows-contrastthema's (`forced-colors`) houden selectie en
"aan"-toestanden een omlijning, zodat ze niet van achtergrondkleur afhangen.

De schakelaar "Platform conventions" bovenaan het prototype toont het verschil (menubalk,
sneltoetsnotatie, mnemonics, knopvolgorde).

## Toegankelijkheid

- Focus: 2px omlijning in het accent met 1px afstand, op elk element via `:focus-visible`;
  op de pagina in het pagina-accent.
- Toestand nooit alleen met kleur: "aan" = tint + rand, selectie = balk + kader + gevuld
  label, fout = rand van 2px + icoon + tekst, ernst = vorm + woord.
- Alle doelen minimaal 24×24px (WCAG 2.2, 2.5.8); keuzerijen op de pagina minimaal 32px hoog.
- Alles in het prototype is met het toetsenbord te bereiken (echte `button`, `input`,
  `select`, `details/summary`).

### Contrastratio's (WCAG 2.x, berekend)

Licht thema:

| Paar | Kleuren | Ratio |
|---|---|---|
| Tekst op pagina | `#1D1C1A` op `#FDFCF9` | 16,6 |
| Tekst op paneel | `#1D1C1A` op `#F5F3EE` | 15,4 |
| Tekst op werkbalk | `#1D1C1A` op `#ECE9E3` | 14,1 |
| Tekst op menubalk/statusbalk | `#1D1C1A` op `#E2DED6` | 12,7 |
| Secundaire tekst op paneel | `#55524C` op `#F5F3EE` | 7,0 |
| Secundaire tekst op statusbalk | `#55524C` op `#E2DED6` | 5,8 |
| Tertiaire tekst / QTI-naam op paneel | `#6A665E` op `#F5F3EE` | 5,2 |
| Placeholder in veld | `#6A665E` op `#FFFFFF` | 5,7 |
| Accent op paneel | `#1F3F7A` op `#F5F3EE` | 9,2 |
| Tekst op accent (primaire knop, menu-item, label) | `#FFFFFF` op `#1F3F7A` | 10,2 |
| Tekst op selectietint | `#1D1C1A` op `#DCE4F2` | 13,3 |
| "Correct answer" op wit | `#1E6B3A` op `#FFFFFF` | 6,5 |
| Waarschuwing op paneel | `#7A4F00` op `#F5F3EE` | 6,4 |
| Fout op paneel | `#A3261C` op `#F5F3EE` | 6,6 |
| Fout op statusbalk | `#A3261C` op `#E2DED6` | 5,5 |
| Fout op pagina | `#A3261C` op `#FDFCF9` | 7,2 |
| Veldrand op veld (niet-tekst, ≥ 3) | `#857F74` op `#FFFFFF` | 4,0 |
| Veldrand op paneel (niet-tekst) | `#857F74` op `#F5F3EE` | 3,6 |
| Keuzerondje/-vakje op pagina (niet-tekst) | `#6F6A60` op `#FDFCF9` | 5,2 |
| Focusring op werkbalk (niet-tekst) | `#1F3F7A` op `#ECE9E3` | 8,5 |

Donker thema:

| Paar | Kleuren | Ratio |
|---|---|---|
| Tekst op paneel | `#ECE9E2` op `#302F2C` | 11,0 |
| Tekst op werkbalk | `#ECE9E2` op `#2B2A27` | 11,8 |
| Tekst op menubalk/statusbalk | `#ECE9E2` op `#232220` | 13,1 |
| Tekst in veld | `#ECE9E2` op `#1E1D1B` | 13,9 |
| Secundaire tekst op paneel | `#B9B4AA` op `#302F2C` | 6,5 |
| Tertiaire tekst / QTI-naam op paneel | `#A39E94` op `#302F2C` | 5,0 |
| Accent op paneel | `#9DB7EE` op `#302F2C` | 6,7 |
| Tekst op accent | `#14213D` op `#9DB7EE` | 7,9 |
| Tekst op selectietint | `#ECE9E2` op `#2C3A57` | 9,4 |
| Waarschuwing op paneel | `#E0B050` op `#302F2C` | 6,7 |
| Fout op paneel | `#F0958A` op `#302F2C` | 6,0 |
| Fout op statusbalk | `#F0958A` op `#232220` | 7,1 |
| Veldrand op veld (niet-tekst) | `#8A857A` op `#1E1D1B` | 4,6 |
| Veldrand op paneel (niet-tekst) | `#8A857A` op `#302F2C` | 3,6 |
| Tekst op gedimde pagina | `#1D1C1A` op `#E9E6DF` | 13,7 |
| Secundaire tekst op gedimde pagina | `#55524C` op `#E9E6DF` | 6,3 |
| Fout op gedimde pagina | `#A3261C` op `#E9E6DF` | 5,9 |
| Keuzerondje/-vakje op gedimde pagina (niet-tekst) | `#6F6A60` op `#E9E6DF` | 4,3 |

Alle tekstparen halen AA (≥ 4,5), alle niet-tekstparen ≥ 3. Haarlijnen (`rule`) zijn
decoratief en nooit de enige grens van een invoerveld.

## Wat bewust niet is gedaan

- Geen keuze voor schil-indeling (lint versus menu, plaats van panelen): dat is stap 1. De
  mini-mockup gebruikt menubalk + één werkbalk alleen om de stijl te tonen.
- Het eigenschappenpaneel volgt de selectie niet; het toont steeds dezelfde voorbeeldvelden.
- Geen smalle/mobiele indeling van het venster; de mockup scrolt horizontaal onder 1040px.
- De QTI-attributen in het voorbeeldformulier (`max-choices`, `min-choices`, `shuffle`,
  `orientation`, `response-identifier`, `data-min-selections-message`, `qti-labels-*`,
  `qti-choices-stacking-*`) zijn illustratie, niet tegen de XSD nagelopen; de volledige
  dekking hoort bij stap 3.

## Hoe getest

- Gerenderd in headless Chrome op 1280px breed, licht en donker thema en beide
  platformstanden; schermafbeeldingen visueel nagelopen.
- Contrastratio's berekend met de WCAG-formule voor relatieve luminantie.
- Niet getest: schermlezer, echte Windows/macOS-weergave van het systeemfont, Firefox/Safari.
