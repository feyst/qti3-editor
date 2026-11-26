# Variant A (stap 0b) — rationale: "De Office-familie"

Stijlpagina: [index.html](index.html). Tokens: [tokens.json](tokens.json) (kopie van
`bron/src/tokens/tokens.json`), componenten: [overrides.css](overrides.css). Schermen van de echte
app: [screenshots/](screenshots/). Bouwen en opnieuw fotograferen: [bron/README.md](bron/README.md).

## De richting in één zin

De editor gaat eruitzien als een lid van de Microsoft 365-familie waarin docenten al werken:
neutrale koele grijzen en één helder Word-blauw volgens Fluent 2. De focus is zwart/wit en daardoor
altijd anders dan de blauwe selectie. Alles wat zweeft krijgt ronde hoeken en een zachte schaduw;
de rest blijft plat en dicht.

## Voor wie en waarom deze standaard

- **Docenten** hebben Word als mentaal model (specs/01). Een editor die dezelfde grijzen, hetzelfde
  blauw, dezelfde onderstreepte tabs en dezelfde velden gebruikt als Word en Teams, voelt meteen
  modern en vertrouwd. Hij voelt niet als een webdienst die iets nieuws wil zijn.
- **Fluent 2** (Microsoft 365, 2023–) is de hedendaagse standaard voor dichte
  productiviteitssoftware. Hij is ontworpen voor desktop-dichtheid. Material 3 en Apple HIG
  mikken op touch en ruimte, en dat past slechter bij honderden instellingen.
- Wat ik overneem:
  - de neutrale reeks (#FAFAFA … #242424);
  - het merk-blauw #0F6CBD (donker #479EF5);
  - radius 4 voor controls en 8 voor wat zweeft;
  - de tweelaagse schaduwen shadow4/16/64;
  - onderstreepte tabs (TabList);
  - velden met een toegankelijke onderrand;
  - de zwart/witte focusring.
- **De systeemletter blijft**: Segoe UI Variable op Windows en SF Pro op macOS zijn al de moderne
  Fluent- en Apple-letters. Er komt dus geen extra font en geen download bij.
- **Het vel blijft het vel.** Source Serif 4 blijft het itemfont, omdat de renderer het erft
  (ADR 0002 §8) en leerlingen het lezen. Het vel wordt alleen iets anders neergelegd: een neutrale
  bureauachtergrond en een moderne schaduw in plaats van een warme. Wil de opdrachtgever ook een
  schreefloos vel (zoals Word nu Aptos gebruikt), dan is Atkinson Hyperlegible (OFL, gemaakt voor
  leesbaarheid) mijn voorstel. Dat raakt de kandidaat en hoort dus bij een eigen besluit.

## Hoe het generieke en het AI-uiterlijk vermeden worden

- **Geen gradiënten, glow, glas of paars.** Eén volle kleur: een ingetogen blauw dat ook in
  Word staat, geen neon. Het accent komt alleen voor bij selectie, de huidige tab en de ene
  primaire knop.
- **Geen kaartjeswereld.** Panelen zijn vlakken met haarlijnen. Alleen menu's, popovers,
  dialogen en de starttegels zweven, met radius 8 en schaduw. De rest blijft 4 px en plat.
- **Geen loze witruimte.**
  - Controls zijn 28 px (was 24; WCAG 2.5.8 vraagt 24).
  - Toolbarknoppen zijn 32 px, balken 32 px, de toolbar 40 px.
  - De basisletter blijft 13 px.
  - Er komt één grotere titel bij (20 px), alleen op Start.
- **Geen decoratie.**
  - Geen illustraties, geen emoji, geen gekleurde iconen.
  - Iconen blijven lijnen van 16 px met een streek van 1,5 px.
  - Severity blijft vorm + woord, met een gekleurde balk als derde signaal.

## Wat bewust hetzelfde blijft (ADR 0005-principes)

- Eén accent.
- Focus ≠ selectie. De focus is nu zelfs zwart/wit in plaats van hetzelfde petrol als de selectie.
- Selectie is altijd tint + balk of rand, nooit alleen vulling.
- Uitgeschakeld = gestreept + gedempt.
- Geforceerde kleuren: balken worden randen, schaduwen vallen weg, en het label van het
  geselecteerde object blijft leesbaar (schermafbeelding 7).
- Bij reduced motion geen animatie; verder alleen een fade van 100 ms op menu's.

## Wat het opoffert

- **Herkenbaarheid als eigen product.** Het lijkt bewust op Office. Dat is de bedoeling (vertrouwd),
  maar de editor krijgt zo weinig eigen gezicht. Het blauw is ook de kleur die veel tools gebruiken.
  De zwart/witte focus en het lichte vel in de donkere modus maken het geheel wel eigen.
- **Iets minder dichtheid.** Controls van 28 px kosten per sectie in Properties ongeveer 4 px per
  veld. Bij lange formulieren is dat merkbaar. 24 px blijft mogelijk als "compact" via de
  interface-grootte (schil.md §14).
- **De tokentest** in `packages/ui` (`tokens.test.ts`) noemt de oude waarden (`--qe-h-ctrl:
  1.8462rem`, `--qe-radius: 2px`). Die twee verwachtingen moeten mee bij overname. Het
  bouwscript zelf blijft ongewijzigd; het nam de nieuwe sleutels (`accent-hover`,
  `accent-pressed`, `scrim`, `dialog-shadow`, `fs-xl`, `radius-l`) zonder aanpassing.

## Gevonden in de echte app (ook fout in de huidige stijl)

Hersteld in `overrides.css`; ze horen eigenlijk in `packages/ui` en `apps/web`:

1. **`.qe-shell` vult de hoogte niet.** Het grid heeft zes rijen voor vier zichtbare kinderen
   (de twee `.qe-sr`-meldingen zijn absoluut gepositioneerd). Daardoor krijgt de werkruimte haar
   inhoudshoogte, en zweeft de statusbalk halverwege het venster. In de override is het een
   flex-kolom.
2. **`.qe-doctab-wrap` heeft geen stijl.** Daardoor komen een tab en zijn sluitknop onder elkaar
   te staan.
3. **In de donkere modus volgen de velden en knoppen op het vel de schil-tokens**: donkere velden
   op een licht vel. Ook de foutvlag op het vel gebruikt `--qe-error` in plaats van
   `--qe-page-error`. Dat gaf 3× color-contrast in axe (basislijn); nu 0.
4. **In geforceerde kleuren verdwijnt het label van het geselecteerde object** (HighlightText op
   een geforceerde Canvas).

## Getest

- `node bron/contrast.mjs`: alle 47 paren halen hun eis in licht en donker (tekst ≥ 4,5,
  niet-tekst ≥ 3). De focus is in beide thema's een andere kleur dan het accent.
- `node bron/capture.mjs`: de echte app (`apps/web`, build in e2e-modus) in headless Chromium,
  met deze variant over de eigen CSS heen. Zes schermen × licht en donker, plus geforceerde
  kleuren. **Axe (WCAG 2.2 AA) op alle 13 schermen: schoon.** Ter vergelijking: de huidige stijl
  gaf in donker 3 contrastfouten.
- De stijlpagina is in licht en donker axe-schoon.
- **Niet getest:**
  - WebKit;
  - echte Windows-contrastthema's (alleen de Chromium-emulatie);
  - interface-grootte 200%;
  - een echte docent.

## Contrasttabel

| Voorgrond | Achtergrond | Wat | Licht | Donker | Eis |
|---|---|---|---|---|---|
| `text` | `chrome` | tool text on menu bar / toolbar | 14.24 | 14.72 | 4.5:1 |
| `text` | `panel` | tool text on panels | 14.87 | 13.87 | 4.5:1 |
| `text` | `surface` | text in fields, menus, dialogs | 15.52 | 12.13 | 4.5:1 |
| `text` | `canvas` | text on the desk | 12.67 | 16.46 | 4.5:1 |
| `text-muted` | `chrome` | hints on chrome | 6.13 | 7.34 | 4.5:1 |
| `text-muted` | `panel` | hints on panels | 6.41 | 6.92 | 4.5:1 |
| `text-muted` | `surface` | hints in menus/dialogs | 6.69 | 6.05 | 4.5:1 |
| `text-muted` | `hover` | hint on a hovered row | 5.61 | 5.23 | 4.5:1 |
| `text` | `hover` | text on hover | 13.02 | 10.47 | 4.5:1 |
| `text` | `pressed` | text on pressed | 11.76 | 8.98 | 4.5:1 |
| `sel-text` | `accent-weak` | selected row text | 10.40 | 11.16 | 4.5:1 |
| `on-accent` | `accent` | primary button text | 5.38 | 6.32 | 4.5:1 |
| `on-accent` | `accent-hover` | primary button hover | 6.66 | 7.32 | 4.5:1 |
| `on-accent` | `accent-pressed` | primary button pressed | 11.65 | 4.69 | 4.5:1 |
| `accent` | `surface` | link / accent text on surface | 5.38 | 4.84 | 4.5:1 |
| `accent` | `panel` | selection bar on panel | 5.16 | 5.53 | 3:1 |
| `accent` | `chrome` | tab underline on chrome | 4.94 | 5.87 | 3:1 |
| `focus` | `chrome` | focus ring on chrome | 19.26 | 16.48 | 3:1 |
| `focus` | `panel` | focus ring on panel | 20.12 | 15.52 | 3:1 |
| `focus` | `surface` | focus ring on surface | 21.00 | 13.58 | 3:1 |
| `focus` | `accent-weak` | focus ring on a selected row | 18.76 | 13.85 | 3:1 |
| `ctrl-border` | `surface` | field boundary | 3.69 | 4.20 | 3:1 |
| `ctrl-border` | `panel` | field boundary on panel | 3.54 | 4.80 | 3:1 |
| `ctrl-border` | `chrome` | button boundary on chrome | 3.38 | 5.10 | 3:1 |
| `error` | `panel` | error text | 6.82 | 5.43 | 4.5:1 |
| `error` | `surface` | error text in a dialog | 7.12 | 4.75 | 4.5:1 |
| `error` | `error-weak` | error flag | 6.55 | 5.22 | 4.5:1 |
| `error` | `chrome` | error count in status bar | 6.53 | 5.76 | 4.5:1 |
| `warn` | `panel` | warning text | 7.65 | 7.65 | 4.5:1 |
| `warn` | `warn-weak` | warning flag | 7.37 | 6.96 | 4.5:1 |
| `warn` | `chrome` | warning count in status bar | 7.32 | 8.12 | 4.5:1 |
| `ok` | `panel` | ok text | 6.02 | 7.65 | 4.5:1 |
| `ok` | `chrome` | no problems in status bar | 5.76 | 8.12 | 4.5:1 |
| `page-text` | `page-bg` | item text | 15.52 | 14.24 | 4.5:1 |
| `page-muted` | `page-bg` | object tab label | 6.69 | 6.63 | 4.5:1 |
| `page-on-accent` | `page-accent` | selected object tab | 5.38 | 5.38 | 4.5:1 |
| `page-accent` | `page-bg` | selection frame on the page | 5.38 | 4.94 | 3:1 |
| `page-focus` | `page-bg` | focus ring on the page | 21.00 | 19.26 | 3:1 |
| `page-control` | `page-bg` | candidate controls | 4.95 | 4.89 | 3:1 |
| `page-object-rule` | `page-bg` | object frame | 3.23 | 3.38 | 3:1 |
| `page-error` | `page-bg` | error flag on page | 7.12 | 7.21 | 4.5:1 |
| `page-error` | `page-error-weak` | error flag on its tint | 6.55 | 6.69 | 4.5:1 |
| `page-warn` | `page-bg` | warning flag on page | 7.98 | 8.05 | 4.5:1 |
| `page-warn` | `page-warn-weak` | warning flag on its tint | 7.37 | 7.53 | 4.5:1 |
| `page-ok` | `page-bg` | correct marking | 6.28 | 6.33 | 4.5:1 |
| `page-ok` | `page-ok-weak` | correct marking on its tint | 5.89 | 5.98 | 4.5:1 |
| `page-text` | `page-ok-weak` | text of the correct answer | 14.55 | 13.46 | 4.5:1 |

All pairs pass.
