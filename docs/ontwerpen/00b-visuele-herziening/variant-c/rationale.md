# Variant C (stap 0b) — rationale: "Inktband"

Stijlpagina: [index.html](index.html) · tokens: [tokens.json](tokens.json) (gebouwd tot
[tokens.css](tokens.css)) · componentstijl: [overrides.css](overrides.css) · schermen van de echte
app: [screenshots/](screenshots/) · bouwen en fotograferen: [bron/](bron/README.md).

## De richting in één zin

Eén donkere band van inkt draagt het menu en het zoekveld; alles daaronder is koel daglicht, met
één kobaltblauw voor selectie, focus en de standaardknop.

## Wat er verandert ten opzichte van ADR 0005

| | Was (ADR 0005) | Wordt |
|---|---|---|
| Neutralen | warmgrijs / bruin (`#E8E5DE`, `#CDC8BE`) | koel grijs, licht blauw getint, alle in één tint (≈ 220°): `#F2F4F7`, `#E3E7ED` |
| Accent | petrol `#1C5A61` | kobalt `#1557C0` (donker thema `#84B4FF`) |
| Menubalk | zelfde vlak als de werkbalk | **inktband** `#18202B` met lichte tekst; ook in het donkere thema het donkerste vlak |
| Hoeken | één radius van 2 px | 5 px voor bedieningselementen, 3 px voor kleine dingen, 8 px voor zwevende lagen |
| Diepte | harde schaduw van 2 px | alleen zwevende lagen (menu, popover, dialoog) hebben een zachte schaduw; al het andere is vlak met haarlijnen |
| Tabs | opgetild tabje met een streep erboven | streep eronder; niet-gekozen tabs gedempt |
| Uitgeschakeld | gestippelde rand | gedempt, zonder rand (de reden staat in tooltip en menu) |
| Selectie in lijsten en menu's | tint + linkerrand | tint + balk van 3 px links, in afgeronde rijen |
| Iconen | 1,5 px, rechte uiteinden | 1,5 px, ronde uiteinden en hoeken (alleen CSS; de tekeningen blijven) |
| Vel | Source Serif 4 | systeem-sans, 16 px / 1,5 |
| Objectkader | gestippeld | dunne doorgetrokken lijn, 5 px hoek; geselecteerd 2 px kobalt met gevuld tabje |
| Maten | balk 26, werkbalk 34, veld 24 | balk 30, werkbalk 38, veld 26 (basis 13 px blijft) |

Structuur en gedrag van schil, vel en interacties zijn niet aangeraakt. `overrides.css` zet alleen
stijl op bestaande klassen.

## Waarom zo

1. **De band geeft het gereedschap een gezicht zonder versiering.** Een docent kent de gekleurde
   kopband van Word en Excel. Hier is hij inktzwart-blauw: hij zegt "dit is het programma", scheidt
   de opdrachten van het werk, en kost geen pixel extra. Het is het enige donkere vlak in het lichte
   thema, dus er ontstaat geen strijd om aandacht met het vel.
2. **Koel in plaats van warm, maar niet kaal.** De neutralen hebben allemaal een klein beetje van
   dezelfde blauwe tint. Daardoor horen band, bureau, panelen en accent bij elkaar, en is het geen
   "grijs met een blauwe knop".
3. **Kleur blijft functie.** Kobalt betekent overal hetzelfde: gekozen, focus, of de knop waar Enter
   op staat. Fout, waarschuwing en goed houden hun eigen kleur, altijd met vorm en woord.
4. **Diepte alleen waar iets zweeft.** Menu's, zoekresultaten, popovers en dialogen liggen op een
   zachte schaduw en hebben een ronde hoek van 8 px. Panelen, werkbalk en statusbalk zijn vlak en
   gescheiden door haarlijnen. Zo zie je in één blik wat tijdelijk is.
5. **Dichtheid blijft die van een vakgereedschap.** De basis is 13 px. Velden gaan van 24 naar 26 px
   en balken van 26 naar 30 px: genoeg lucht om modern te ogen, en Properties toont nog steeds
   evenveel instellingen op een scherm van 860 px hoog (zie schermafbeelding 2).
6. **Het vel in sans.** De renderer legt geen font vast (`font-family: inherit`, ADR 0002 §8); het
   afnameplatform bepaalt het, en dat is vrijwel altijd een schreefloze. Een schreefletter op het
   vel is dus niet "wat de kandidaat ziet", en het was het sterkste retrosignaal van de oude stijl.
   Bijkomend: 775 kB aan fontbestanden vervalt. Dit is een voorstel; `font-page` is één token.

## Welke standaarden dit volgt

- **Fluent 2**: neutrale vlakken met haarlijnen, één merkkleur als accent, 4–8 px hoeken, schaduw
  alleen voor zwevende lagen, compacte maat voor dichte werkbalken.
- **Primer / Radix-achtige neutralen**: een grijsreeks met één tint in plaats van zuiver grijs, en
  een aparte "muted" tekstkleur die op elk vlak 4,5:1 haalt.
- **Apple HIG en Office**: systeemfont in de schil, onderstreepte tabs, een rustige kopband.
- **WCAG 2.2 AA**: zie de tabel. Focus is een ring van 2 px met een tussenruimte en verschilt van
  selectie (tint + balk). Forced colors: de band wordt `Canvas` met een lijn eronder; selectie
  houdt een rand (zie `7-forced-colors-light.png`). Beweging: alleen een fade van 90 ms op menu's,
  0 bij *reduced motion*.

## Hoe het een generiek of AI-uiterlijk vermijdt

- Geen gradiënt, glow, glas of blur; geen paars. Het blauw is een vol kobalt, nooit een verloop.
- Niet "alles in afgeronde kaarten": alleen wat zweeft heeft een ronde hoek en schaduw. Panelen zijn
  rechte vlakken.
- Geen Inter-op-wit: het systeemfont, op een getint vlak, onder een donkere band.
- Geen grote koppen of lege ruimte: de grootste tekst in het gereedschap is 18 px (de titel van Start;
  een dialoogtitel is 15 px).
- Geen emoji of sparkles; dezelfde lijniconen, met ronde uiteinden.
- Eén eigen kenmerk dat je onthoudt (de inktband) in plaats van een optelsom van trends.

## Wat het opoffert

- **Blauw is de veilige accentkleur.** Het onderscheid zit in de band en de getinte neutralen, niet
  in een ongewone accentkleur. Oranje of magenta botsen met waarschuwing en fout; groen met "goed".
- **De band is donker in het lichte thema.** Op macOS, waar het menu in de systeembalk staat, blijft
  alleen het zoekveld in de band over. De band moet daar dan ook de documenttitel dragen, of smaller
  worden; dat is een keuze voor de schil.
- **Iets minder rijen per scherm**: 2 px per veld en 4 px per balk.
- **Uitgeschakelde knoppen zijn alleen gedempt.** Dat is gangbaar en WCAG zondert ze uit, maar de
  gestippelde rand van ADR 0005 was explicieter.
- **Het vel in sans** wijkt af van ADR 0005 punt 3 en vraagt een besluit.

## Contrasttabel

Berekend uit `tokens.json` door `bron/stylepage.mjs` (dezelfde formule als WCAG 2.2). Tekst moet
4,5 halen, niet-tekst 3. Alle 42 paren halen hun eis in beide thema's.

| Voorgrond | Achtergrond | Waar | Eis | Licht | Donker |
|---|---|---|---|---|---|
| `text` | `chrome` | tool text on toolbar, tabs, status bar | 4.5 | 15.52 | 13.67 |
| `text` | `panel` | tool text on panels | 4.5 | 16.51 | 14.43 |
| `text` | `surface` | text in fields, menus, dialogs | 4.5 | 17.10 | 12.38 |
| `text` | `canvas` | text on the desk (Start tab) | 4.5 | 13.78 | 15.58 |
| `text-muted` | `chrome` | muted text on toolbar and status bar | 4.5 | 5.80 | 7.45 |
| `text-muted` | `panel` | labels and hints on panels | 4.5 | 6.17 | 7.87 |
| `text-muted` | `surface` | shortcuts in menus | 4.5 | 6.39 | 6.75 |
| `text-muted` | `canvas` | muted text on the desk | 4.5 | 5.15 | 8.49 |
| `text-muted` | `hover` | muted text on a hovered row | 4.5 | 5.30 | 6.24 |
| `on-band` | `band` | menu titles on the band | 4.5 | 14.89 | 15.79 |
| `on-band` | `band-hover` | hovered menu title, text in the search field | 4.5 | 11.44 | 13.10 |
| `on-band` | `band-pressed` | open menu title | 4.5 | 8.70 | 10.57 |
| `on-band-muted` | `band-hover` | placeholder in the search field | 4.5 | 6.65 | 6.34 |
| `band-rule` | `band` | boundary of the search field | 3 | 4.51 | 5.24 |
| `sel-text` | `accent-weak` | selected row, pressed toggle | 4.5 | 8.86 | 10.24 |
| `on-accent` | `accent` | default button | 4.5 | 6.65 | 8.24 |
| `accent` | `surface` | focus ring and selection bar on fields and menus | 3 | 6.65 | 7.02 |
| `accent` | `chrome` | focus ring and tab underline on chrome | 3 | 6.04 | 7.75 |
| `accent` | `panel` | focus ring on panels | 3 | 6.42 | 8.18 |
| `accent` | `canvas` | focus ring on the desk | 3 | 5.36 | 8.83 |
| `accent` | `accent-weak` | selection bar on the tint | 3 | 5.43 | 6.06 |
| `ctrl-border` | `surface` | boundary of inputs and buttons | 3 | 3.78 | 4.24 |
| `ctrl-border` | `panel` | boundary of inputs on panels | 3 | 3.65 | 4.94 |
| `ctrl-border` | `chrome` | boundary of toolbar buttons with text | 3 | 3.43 | 4.68 |
| `error` | `panel` | error text in the problems list | 4.5 | 6.31 | 7.88 |
| `error` | `chrome` | error counter in the status bar | 4.5 | 5.93 | 7.46 |
| `error` | `error-weak` | error flag | 4.5 | 5.42 | 6.17 |
| `warn` | `panel` | warning text | 4.5 | 7.02 | 9.90 |
| `warn` | `chrome` | warning counter | 4.5 | 6.60 | 9.38 |
| `warn` | `warn-weak` | warning flag | 4.5 | 6.37 | 7.13 |
| `ok` | `panel` | 'no problems' | 4.5 | 6.31 | 9.41 |
| `ok` | `chrome` | 'no problems' in the status bar | 4.5 | 5.93 | 8.91 |
| `page-text` | `page-bg` | item text | 4.5 | 17.10 | 15.38 |
| `page-muted` | `page-bg` | object tab on the page | 4.5 | 6.39 | 6.10 |
| `page-on-accent` | `page-accent` | filled tab of the selected object | 4.5 | 6.65 | 6.65 |
| `page-accent` | `page-bg` | selection frame and focus ring on the page | 3 | 6.65 | 5.99 |
| `page-object-rule` | `page-bg` | frame of an inserted object | 3 | 3.50 | 3.41 |
| `page-control` | `page-bg` | radio and checkbox outline | 3 | 4.67 | 4.44 |
| `page-error` | `page-error-weak` | error flag on the page | 4.5 | 5.42 | 5.37 |
| `page-warn` | `page-warn-weak` | warning flag on the page | 4.5 | 6.37 | 6.37 |
| `page-ok` | `page-ok-weak` | 'correct' on its tint | 4.5 | 5.58 | 5.86 |
| `page-ok` | `page-bg` | 'correct' on the page | 4.5 | 6.54 | 6.74 |

## Schermafbeeldingen

Alle van de echte app (build van de huidige broncode in e2e-modus), 1360 × 860, met `tokens.css` en
`overrides.css` erover geladen. `screenshots/base/` toont dezelfde schermen in de huidige stijl.

| Bestand | Scherm |
|---|---|
| `1-start-{light,dark}.png` | Start |
| `2-item-choice-properties-{light,dark}.png` | item met meerkeuzevraag geselecteerd, Properties open |
| `3-menu-{light,dark}.png` | menu *Insert* open |
| `4-problems-{light,dark}.png` | problemenlijst met een fout en drie waarschuwingen |
| `5-dialog-{light,dark}.png` | dialoog *Save package* |
| `6-narrow-{light,dark}.png` | smal scherm, 640 px |
| `7-forced-colors-light.png` | forced colors |
| `0-stylepage-{light,dark}.png` | de stijlpagina |

## Wat gedaan is, wat bewust niet, en hoe getest

- **Gedaan:** volledige tokenset (licht, donker, forced colors) in de vorm van
  `packages/ui/src/tokens/tokens.json`, met zes nieuwe sleutels (`band`, `on-band`, `on-band-muted`,
  `band-hover`, `band-pressed`, `band-rule`), twee extra radii en `dialog-shadow`. `tokens.css` is
  gebouwd met het echte `build-tokens.mjs` (via `bron/build.mjs`, zonder `packages/ui` te wijzigen).
  Componentstijl voor menubalk, werkbalk, tabs, panelen, velden, knoppen, dialogen, problemenlijst,
  statusbalk, Start en het objectkader.
- **Bewust niet:** niets in `packages/ui` of `apps/web` gewijzigd; geen nieuwe iconen getekend; geen
  structuur of gedrag veranderd; geen webfont toegevoegd.
- **Overnemen vraagt drie dingen** van frontend: de nieuwe sleutels opnemen in de forced-colors-tabel
  van `build-tokens.mjs` (nu staan ze in `overrides.css`), de `@font-face`-blokken laten vervallen
  als het vel sans wordt, en `overrides.css` samenvoegen met `shell.css` / `app.css`.
- **Getest:** contrast van 42 paren in beide thema's (script faalt onder de eis); 15
  schermafbeeldingen van de echte app in Chromium zonder consolefouten; de stijlpagina in licht en
  donker. **Niet getest:** WebKit en Firefox, de e2e- en axe-suite van de app met deze tokens, echte
  Windows-contrastthema's, en macOS met het menu in de systeembalk.
- **QTI-spec:** niet geraakt; dit is alleen de schil.

## Twee fouten in de app die ik tegenkwam

Ze staan los van deze variant en zitten ook in de basisopnamen. `bron/app-fixes.css` herstelt ze
alleen voor de foto's.

1. `.qe-shell` heeft zes rijen in `grid-template-rows`, maar vier zichtbare kinderen: de `1fr`-rij
   valt op een verborgen element en het venster vult de hoogte niet.
2. `.qe-doctab-wrap` heeft geen stijl: het sluitkruisje van een documenttab valt op een nieuwe regel.
