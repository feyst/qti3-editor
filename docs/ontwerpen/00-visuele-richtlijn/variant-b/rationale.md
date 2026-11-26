# Variant B — "Papier op het bureau"

## De richting in één zin

Een warmgrijs kantoorgereedschap met één wit vel papier in het midden, waarop een ingevoegde
vraag eruitziet als een Word-inhoudsbesturingselement, en met één inktkleur die alleen
"geselecteerd", "focus" of "doe dit" betekent.

## Voor wie

In de eerste plaats de **docent die Word kent en QTI niet**. Alles wat zij zien, is al
bekend: een menubalk, een smalle werkbalk, een grijs bureau met een wit vel erop, een
eigenschappenpaneel zoals "Afbeelding opmaken" en een problemenlijst die werkt als de
spellingcontrole. De **toetsconstructeur** krijgt dezelfde schil plus een laag dieper: "More
options" in elk paneel en een schakelaar *View › Show QTI names* die bij elk veld de
QTI-term in monospace toont (`max-choices`, `qti-choice-interaction`).

## Waarom zo

- **Twee stemmen, direct te onderscheiden.** Het gereedschap gebruikt het systeemfont van het
  platform (Segoe UI, SF, Cantarell/Ubuntu/Noto) in 11,5–14 px. Het vel gebruikt een
  leesletter met schreef (Source Serif 4, met Charter/Sitka/Cambria/Georgia als fallback).
  Zo zie je zonder nadenken wat de leerling te zien krijgt en wat alleen gereedschap is. Dat
  helpt het WYSIWYG-principe: alles in schreef staat ook in de toets.
- **Een ingevoegde interactie is een "object", geen kaart.** Niet geselecteerd: een
  gestippeld kader met een klein tabje ("Multiple choice"), zoals een Word-inhoudsbesturingselement.
  Geselecteerd: een doorgetrokken inktkader, een gevuld tabje en een voetregel met de status
  ("Correct answer set · 1 point") en de logische volgende stap ("+ Add choice"). Docenten
  hoeven dus niet te leren wat een interactie is. Ze zien een blok dat je kunt aanklikken,
  zoals een tabel.
- **Kleur betekent altijd iets.** Drie neutrale lagen (bureau, chrome, paneel) en wit
  papier. Daarnaast: inkt-petrol voor selectie, focus en de ene primaire knop; baksteenrood
  voor fouten; oker voor waarschuwingen; bladgroen voor het juiste antwoord (alleen een
  markering in de editor, die de leerling nooit ziet). Er is geen tweede accent en geen
  decoratieve kleur. Statusiconen verschillen ook in vorm, niet alleen in kleur.
- **Expliciet geen AI-/SaaS-uiterlijk.** Er is één hoekradius (2 px). Er zijn geen kaarten,
  geen gradiënten, geen glow en geen zachte zweefschaduwen. Vlakken worden gescheiden door
  één lijn van 1 px. Het enige schaduwtje ligt onder het vel papier, zoals in Word. De warme
  grijzen met petrol geven karakter zonder te schreeuwen. Dat is bewust anders dan
  "Inter op wit met blauw".
- **Iconen als technische tekening.** Ze zijn zelf getekend op een raster van 16 × 16, met
  een lijn van 1,5 px, rechte uiteinden, gehoekte verbindingen en één kleur
  (`currentColor`). Wat niet zonder meer duidelijk is, krijgt een tekstlabel ("Insert
  question", "Check", "Preview as student"). Alleen de iconen die Word-gebruikers al kennen
  (B, I, U, lijst) staan los, met een tooltip.
- **Dicht maar ademend.** De basiseenheid is 4 px. Bedieningselementen en rijen zijn 24 px
  hoog, wat WCAG 2.5.8 (doelgrootte 24 × 24) haalt. De werkbalk is 34 px hoog, de
  statusbalk 22 px. In het chrome is niets groter dan 14 px.
- **Problemen als spellingcontrole.** Elk probleem is één gewone zin die zegt wat er mis is
  en waarom dat ertoe doet ("students can never score this point"), met daarbij de plek
  waar het zit. Klik je erop, dan wordt die plek op het vel geselecteerd. Op het vel zelf
  staat het probleem gemarkeerd (rood kader en golflijn), net als een spelfout. Fouten
  blokkeren export, waarschuwingen niet. Dezelfde tellers staan aanklikbaar in de statusbalk.

## Wat het opoffert

- **Geen lint.** We kiezen voor een menubalk plus één werkbalk in plaats van een
  Office-lint. Dat bespaart ongeveer 60 px verticale ruimte en past bij de native menu's van
  macOS en Linux. Docenten die alleen het lint van Word kennen, moeten vaker het menu *Insert*
  openen in plaats van een tabblad. Dat compenseren we met de gelabelde knop "Insert
  question" in de werkbalk. Dit is een keuze voor stap 1 (applicatieschil), maar de
  richtlijn gaat ervan uit.
- **De serif op het vel is een aanname over de renderer.** Heeft een item een eigen
  stylesheet, dan wint die (WYSIWYG). Zonder stylesheet laten we in de editor de serif zien.
  Dit moet kloppen met de standaardstijl van de kandidaatrenderer. Anders zien docent en
  leerling verschillende letters. Dit punt is open voor de architect.
- **Een klein lettercorps.** UI-tekst van 12–13 px voelt voor sommige docenten klein, zeker
  op een laptop met 100 % schaal. De build schaalt mee met de tekstgrootte van het
  besturingssysteem, maar standaard is het compact, zoals een IDE en niet zoals een website.
- **Bijna geen kleur.** Wie een "vrolijke" onderwijsapp verwacht, vindt dit sober. Daar
  hebben we bewust voor gekozen: kleur blijft zo bruikbaar als signaal.
- **Donker vel in de donkere modus.** In de donkere modus wordt ook het vel donker, zodat
  het geheel rustig blijft. Dat wijkt af van wat de leerling meestal ziet (een licht
  scherm). Als alternatief kan een instelling *View › Page stays light* het vel wit houden.
  Dat zit nog niet in dit prototype.

## Platformconventies

Alle drie de platformen zijn in het prototype na te bootsen met de schakelaar "Platform".

| | Windows | macOS | Linux (GNOME/KDE) |
|---|---|---|---|
| Venstertitel | links, met app-icoon; vensterknoppen rechts | gecentreerd; verkeerslichten links | gecentreerd, vet; header-bar-knoppen rechts |
| Menu's | menubalk in het venster | menu's naar de systeemmenubalk, met een app-menu "QTI Editor" en *Window* | menubalk in het venster |
| Sneltoetsen | Ctrl+S, Ctrl+Shift+S, Alt+F4 | ⌘S, ⇧⌘S, ⌘Q | Ctrl+S, Ctrl+Shift+S, Ctrl+Q |
| Toetsenbordnavigatie in menu's | Alt toont de onderstreepte letters, F10 activeert de menubalk | Ctrl+F2 (systeem) | Alt toont de onderstreepte letters |
| Lettertype UI | Segoe UI (Variable) | SF Pro (system-ui) | Cantarell / Ubuntu / Noto Sans |
| Hulp | F1 | ⌘? | F1 |

Kleuren zijn eigen tokens en geen systeemaccent. Zo is de editor op elk platform
herkenbaar dezelfde, en blijven selectie en status overal dezelfde betekenis houden. De
donkere modus volgt standaard het besturingssysteem (`prefers-color-scheme`) en is
handmatig te overschrijven. Bij hoog contrast (Windows) wijken we in de echte build naar
`forced-colors`-systeemkleuren. Dat zit niet in dit prototype.

## Contrast (WCAG 2.2 AA)

Berekend met de relatieve-luminantieformule van WCAG.

| Voorgrond | Achtergrond | Licht | Donker | Eis |
|---|---|---|---|---|
| text `#1F1E1B` / `#ECE8DF` | paper `#FFFFFF` / `#302E2A` | 16,7 | 11,1 | 4,5 |
| text | panel `#F4F2ED` / `#2C2A26` | 14,9 | 11,7 | 4,5 |
| text | chrome `#E8E5DE` / `#24231F` | 13,3 | 12,9 | 4,5 |
| text-muted `#58544C` / `#B3ADA1` | panel | 6,7 | 6,4 | 4,5 |
| text-muted | chrome | 6,0 | 7,1 | 4,5 |
| accent `#1C5A61` / `#7CC3C2` | paper | 7,8 | 6,7 | 4,5 |
| on-accent | accent (primaire knop, geselecteerd tabje) | 7,8 | 8,4 | 4,5 |
| sel-text | accent-weak (geselecteerde rij) | 8,8 | 9,0 | 4,5 |
| error `#A1281D` / `#F08A7E` | paper / panel | 7,4 / 6,6 | 5,6 / 5,9 | 4,5 |
| warn `#7A5000` / `#E2B45A` | panel | 6,3 | 7,4 | 4,5 |
| ok `#2B6631` / `#8CCB8F` | panel | 6,2 | 7,5 | 4,5 |
| control border `#827C70` / `#8C8678` | panel / paper | 3,7 / 4,2 | 4,0 / 3,7 | 3,0 (1.4.11) |
| focusring (accent) | bureau `#CDC8BE` / `#181715` | 4,7 | 8,9 | 3,0 |

**Focus.** Overal dezelfde stijl: een doorgetrokken inktrand van 2 px met 1 px afstand. Bij
invoervelden ligt de rand binnen het veld. Bij objecten op het vel is de focusstijl gelijk
aan de selectiestijl, zodat je met het toetsenbord ziet wat de eigenschappen bepaalt.
Decoratieve scheidingslijnen (`--rule`) hebben geen contrasteis. Alles wat een
bedieningselement begrenst, gebruikt `--ctrl-border` (≥ 3:1).

## Bestanden

- `index.html`: de richtlijn, toegepast. Hij bevat een venstermockup op ware grootte
  (klikbaar: menu *File*, objectselectie, problemen → locatie, inklapsecties) en de
  onderdelen kleur, typografie, iconen, dichtheid en componenten met hun toestanden. Met de
  schakelaars kies je thema (auto/licht/donker), platform en "Show QTI names".
