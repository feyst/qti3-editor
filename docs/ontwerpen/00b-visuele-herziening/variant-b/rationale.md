# Variant B (stap 0b) — rationale: "Clear desk"

Stijlpagina: [index.html](index.html). Tokens: [tokens.json](tokens.json) en
[overrides.css](overrides.css). Schermafbeeldingen van de echte app: [screenshots/](screenshots/).
Bouwen en testen: [bron/README.md](bron/README.md).

## De richting in één zin

Een licht, koel en rustig bureau. De kleuren zijn neutraal slate (grijs met een vleug blauw), met
één signaalblauwe inkt voor selectie, focus en de primaire actie. Hoeken zijn zacht (6 px voor
bedieningselementen, 10 px voor zwevende lagen) en diepte komt uit gelaagde schaduw in plaats van
harde randen. Het font is het systeemfont. Het vel blijft de renderer volgen.

## Waarom zo

**Weg van "retro".** Drie dingen gaven het oude beeld zijn retro gevoel:
- warmgrijze vlakken in vier bijna-gelijke tinten;
- harde 1-pixelranden en 2 px-hoeken overal;
- vierkante tabjes met een balk aan de bovenkant.

Deze variant vervangt alle drie:
- **Koele neutralen met meer lucht.** De panelen zijn bijna wit (`#FBFBFC`), het bureau achter het
  vel is koel lichtgrijs (`#E3E6EB`), zodat het witte vel helder afsteekt.
- **Diepte door elevatie, niet door lijnen.** Menu's, dialogen en het vel hebben een zachte,
  gelaagde schaduw. Scheidingen tussen vlakken zijn haarlijnen.
- **Moderne vormen.** Tabs zijn onderstreept. Knoppen, velden en de segmentknop zijn afgerond. De
  ernst van een probleem staat in een "pil".

**Waarom blauw.** De opdrachtgever vroeg een andere kleur dan bruin/warmgrijs. Blauw is de kleur die
docenten van hun eigen gereedschap kennen (Word, Outlook, Teams, Google Docs). In ons mentale model
"zoals Word" betekent blauw "dit is geselecteerd" en "dit is de hoofdknop". Het is één effen kleur,
zonder verloop:
- licht `#1A5CCF`;
- donker `#79A7FF`.

Groen en rood blijven daardoor vrij voor "Correct" en "Error".

**Welke moderne standaarden ik volg.**

| Standaard | Wat ik overneem |
|---|---|
| **Fluent 2** (Microsoft) | Systeemfont, controls van 24–32 px, onderstreepte tabs, de zachte schaduw in twee lagen (shadow 2/16), hoeken 4–8 px |
| **Radix Colors / Primer** | Een neutrale schaal ("slate") waarin elke stap een vaste rol heeft: canvas, chrome, panel, surface, hover, pressed, rule. Tekstkleuren zijn op contrast gekozen, niet op gevoel. |
| **Apple HIG** | Het donkere thema is echt neutraal donker, niet zwart, met een licht accent; het vel blijft licht |

**De beginselen van ADR 0005 blijven.**
- Eén accent, alleen voor selectie, focus en de standaardknop.
- **Selectie** is een tint met een balk: `accent-weak` plus een balk van 2–3 px.
- **Focus** is altijd een ring van 2 px met een tussenruimte, nooit een vulling. In de
  schermafbeeldingen staat een geselecteerd en gefocust object daarom met een dubbele lijn: de
  ring buiten, het selectiekader binnen.
- Ernst = icoon + woord; de pil is alleen achtergrond.
- Forced colors: schaduwen worden echte randen en aan-toestanden een `Highlight`-omlijning (zie
  `forced-colors.png`).
- Reduced motion zet de enige overgang uit.

**Dichtheid blijft.**
- Velden zijn 26 px (was 24), toolbarknoppen 28 px (was 26) en balken 30 px (was 26).
- Daardoor is het iets ruimer en zijn de klikdoelen comfortabeler, maar het blijft compact
  vakgereedschap: Properties toont bij een meerkeuzevraag nog steeds alle secties zonder te
  scrollen.

**Typografie.**
- **Schil: het systeemfont.** Segoe UI Variable (Windows), SF Pro (macOS), Noto Sans of Cantarell
  (Linux). Dat is wat Fluent en de HIG voorschrijven, en het is het modernste font dat we kunnen
  leveren zonder fontbestanden mee te sturen.
- Panel- en dialoogtitels worden 15 px, de Start-titel 20 px.
- **Het vel: Source Serif 4 blijft**, en dat is bewust. Het vel toont wat de leerling ziet, en de
  renderer gebruikt dit font (ADR 0002 §8). Een ander font op het vel vraagt een besluit voor de
  renderer en een nieuwe pariteitstest. Dat hoort niet bij een kleurherziening. Wil de
  opdrachtgever het vel ook schreefloos, dan is Source Sans 3 (OFL, dezelfde familie) de
  kandidaat; dat is één token (`font-page`).

## Hoe dit niet generiek of "AI" oogt

- **Geen verlopen, gloed, glas, blobs, sparkles of emoji.** Het accent is één effen kleur; er
  zijn geen paarse of blauwe verlopen.
- **Blauw als functie, niet als sfeer.** Alleen selectie, focus en de hoofdknop zijn blauw.
  Werkbalkknoppen, koppen en iconen blijven neutraal. Een "AI-app" kleurt alles; dit gereedschap
  kleurt alleen wat je hebt gekozen.
- **Geen overdreven witruimte en geen grote ronde kaarten.** Hoeken van 6 px, geen 16–24 px. De
  hoge dichtheid laat het een kantoorprogramma blijven en geen marketingdashboard.
- **Lijntekeningen** voor iconen (1,5 px), dezelfde set als nu.
- **Het vel is papier.** Wit, met een schreefletter en een schaduw als van een blad op het bureau.

## Wat het opoffert

- **Minder eigen karakter.** "Koel en blauw" lijkt op Office en andere moderne gereedschappen.
  Dat is bedoeld (herkenning voor docenten), maar het onderscheidt het product minder dan petrol
  deed.
- **Zachte knoppenranden.** Knoppen en tegels hebben een rand van `rule-strong` (onder 3:1). Ze
  worden herkend aan hun tekst, vulling en schaduw, wat WCAG 1.4.11 toelaat. **Invoervelden**
  houden wel een rand van ≥ 3:1 (`ctrl-border`), omdat je een leeg veld anders niet ziet. Dit wijkt
  af van ADR 0005, dat ook bij knoppen een rand van 3:1 eiste; de jury moet die afweging maken.
- **Iets meer hoogte.** Ongeveer 4 px per balk. Op een laptop van 768 px hoog blijft er minder vel
  over.
- **Schaduwen kosten in forced colors iets.** Daar worden ze gewone randen, functioneel gelijk.

## Gevonden in de echte app (geen stijl, wel opgelost in `overrides.css`)

Deze drie fouten wil ik aan frontend melden. De fixes staan gemarkeerd bovenaan en onderaan
`overrides.css`:
1. **`.qe-shell` vult het venster niet.** De grid-rijen gaan uit van vijf kinderen (met de
   infobalk). Zonder infobalk komt de body in een `auto`-rij terecht en blijft er onder de
   statusbalk een leeg vlak. In de schermafbeeldingen van de huidige app is dat goed te zien.
2. **`.qe-doctab-wrap` heeft geen `display: flex`.** Daardoor valt het sluitkruisje onder de tabnaam.
3. **Het objecttabje op het vel is onleesbaar in forced colors.** De tekst verdwijnt tegen
   `Highlight`. Dat gebeurt ook in de huidige app.

## Contrast (WCAG 2.2, berekend met `bron/contrast.mjs`)

Alle 46 paren slagen, in licht en donker. Eis: tekst ≥ 4,5, niet-tekst ≥ 3.

| Voorgrond | Achtergrond | Licht | Donker | Eis |
|---|---|---|---|---|
| `text` | `surface` | 17,2 | 11,9 | 4,5 |
| `text` | `panel` | 16,7 | 13,1 | 4,5 |
| `text` | `chrome` | 15,8 | 13,9 | 4,5 |
| `text` | `canvas` | 13,8 | 15,3 | 4,5 |
| `text` | `hover` | 14,6 | 11,1 | 4,5 |
| `text` | `pressed` | 13,1 | 9,4 | 4,5 |
| `text-muted` | `panel` | 6,4 | 6,8 | 4,5 |
| `text-muted` | `chrome` | 6,1 | 7,2 | 4,5 |
| `text-muted` | `surface` | 6,6 | 6,2 | 4,5 |
| `text-muted` | `hover` | 5,6 | 5,7 | 4,5 |
| `sel-text` | `accent-weak` | 8,4 | 11,0 | 4,5 |
| `text` | `accent-weak` | 14,8 | 11,3 | 4,5 |
| `on-accent` | `accent` | 6,0 | 7,2 | 4,5 |
| `accent` | `panel` | 5,8 | 6,7 | 4,5 |
| `accent` | `surface` | 6,0 | 6,0 | 4,5 |
| `accent` | `chrome` | 5,5 | 7,1 | 4,5 |
| `error` | `panel` | 6,4 | 7,2 | 4,5 |
| `error` | `surface` | 6,6 | 6,5 | 4,5 |
| `error` | `chrome` | 6,0 | 7,7 | 4,5 |
| `error` | `error-weak` | 5,7 | 6,7 | 4,5 |
| `warn` | `panel` | 6,6 | 8,7 | 4,5 |
| `warn` | `chrome` | 6,2 | 9,2 | 4,5 |
| `warn` | `warn-weak` | 6,1 | 7,3 | 4,5 |
| `ok` | `panel` | 5,7 | 8,7 | 4,5 |
| `ok` | `chrome` | 5,4 | 9,3 | 4,5 |
| `ctrl-border` | `panel` | 3,5 | 4,3 | 3,0 |
| `ctrl-border` | `surface` | 3,7 | 3,9 | 3,0 |
| `ctrl-border` | `chrome` | 3,4 | 4,5 | 3,0 |
| `focus` | `panel` | 5,8 | 6,7 | 3,0 |
| `focus` | `chrome` | 5,5 | 7,1 | 3,0 |
| `focus` | `canvas` | 4,8 | 7,8 | 3,0 |
| `focus` | `surface` | 6,0 | 6,0 | 3,0 |
| `focus` | `accent-weak` | 5,2 | 5,7 | 3,0 |
| `page-text` | `page-bg` | 17,2 | 15,0 | 4,5 |
| `page-muted` | `page-bg` | 6,6 | 6,2 | 4,5 |
| `page-on-accent` | `page-accent` | 6,0 | 6,7 | 4,5 |
| `page-accent` | `page-bg` | 6,0 | 5,8 | 3,0 |
| `page-focus` | `page-bg` | 6,0 | 5,8 | 3,0 |
| `page-control` | `page-bg` | 4,8 | 4,7 | 3,0 |
| `page-object-rule` | `page-bg` | 3,2 | 3,2 | 3,0 |
| `page-error` | `page-bg` | 6,6 | 6,3 | 4,5 |
| `page-error` | `page-error-weak` | 5,7 | 5,8 | 4,5 |
| `page-warn` | `page-warn-weak` | 6,1 | 6,3 | 4,5 |
| `page-ok` | `page-bg` | 5,9 | 6,0 | 4,5 |
| `page-text` | `page-ok-weak` | 15,3 | 14,1 | 4,5 |
| `page-ok` | `page-ok-weak` | 5,3 | 5,6 | 4,5 |

## Hoe getest

**Bouwen en laden.**
- De echte app (`apps/web`, e2e-build) is gebouwd en lokaal geserveerd.
- `tokens.css` komt uit de **ongewijzigde** `packages/ui/scripts/build-tokens.mjs`, gedraaid op een
  kopie met deze `tokens.json` (`bron/build.sh`). Daarmee is bewezen dat de tokens bruikbaar zijn
  voor het script.
- De tokens en `overrides.css` worden na de eigen CSS van de app ingeladen. Er is niets gewijzigd
  in `packages/ui`.

**Schermafbeeldingen** (`bron/shots.mjs`), in licht en donker:
- Start;
- een item met een meerkeuzevraag, geselecteerd, met Properties;
- een open menu;
- de problemenlijst met een error en warnings;
- de opslaandialoog;
- een smal venster (760 px).

Daarnaast één in forced colors. Hetzelfde script draait ook in WebKit, zonder paginafouten.

**axe-core** (WCAG 2.2 AA-tags, inclusief color-contrast; `bron/axe.mjs`) is schoon op de echte app
in licht en donker, in Chromium en WebKit. Geteste toestanden: Start, item met problemen, open
menu, dialoog. De stijlpagina is ook axe-schoon.

**Niet getest:**
- Windows met echte contrastthema's (alleen de forced-colors-emulatie van Chromium);
- macOS-fonts (alleen Linux-fonts in de schermafbeeldingen);
- de Tauri-webview.
