# 0b definitief — overname door frontend

Basis: ADR 0031. Variant A "De Office-familie", met deze overnames:
- uit C: koel getinte neutralen (één tint, 220°), controls 26 px, werkbalk 38 px, gewicht 500,
  randloze iconknoppen, en uitgeschakelde iconknoppen alleen gedempt;
- uit B: de radiusschaal 6 / 10.

Het vel blijft Source Serif 4. Source Sans 3 komt pas na de pariteitstest (ADR 0031 punt 1).

## Bestanden

| Hier | Wat | Naar |
|---|---|---|
| `tokens.json` | volledige set (licht, donker, forced colors) | **vervangt** `packages/ui/src/tokens/tokens.json` |
| `overrides.css` | wat geen token kan zijn; per blok staat erbij welke regel het vervangt | **verdelen** over `packages/ui/src/styles/shell.css` en `apps/web/src/app.css`, daarna weg |
| `screenshots/` | de echte app, 6 schermen × licht/donker + 4 schermen in forced colors, in Chromium en WebKit (32) | ter controle |
| `bron/` | ongewijzigde kopie van `build-tokens.mjs`, `contrast.mjs`, `capture.mjs` | om opnieuw te meten en te fotograferen |

## Stappen in `packages/ui`

1. Kopieer `tokens.json` naar `packages/ui/src/tokens/tokens.json` en draai
   `pnpm --filter @qti3-editor/ui tokens`. Het bouwscript hoeft niet te veranderen; het neemt de
   nieuwe sleutels vanzelf mee.
2. **`packages/ui/src/tokens/tokens.test.ts`**, test "sizes are rem…":
   - `'--qe-h-ctrl: 1.8462rem;'` wordt `'--qe-h-ctrl: 2rem;'` (26 px);
   - `'--qe-radius: 2px;'` wordt `'--qe-radius: 6px;'`.

   De andere twee tests blijven gelden: alle kleuren voor licht en donker, de forced-colors- en
   reduced-motion-blokken, en zelf gehoste fonts.
3. Neem de blokken uit `overrides.css` op in de genoemde regels van `shell.css` en `app.css`.
   Vervang daar ook de vaste waarden door de nieuwe tokens:
   - `font-weight: 600` op knoppen, tabs en menutitels wordt `var(--qe-weight-medium)`; titels
     krijgen `var(--qe-weight-semibold)`;
   - selectie- en tabbalken van `2px` worden `var(--qe-bar)`;
   - wat zweeft (menu, zoeklijst, popover, dialoog, tegel) krijgt `var(--qe-radius-l)`;
   - `.qe-overlay` krijgt `var(--qe-scrim)` in plaats van `rgba(0, 0, 0, 0.35)`;
   - `.qe-dialog` krijgt `var(--qe-dialog-shadow)`;
   - `.qe-btn-default:hover` krijgt `var(--qe-accent-hover)` in plaats van `filter: brightness`.
4. Nieuwe tokens (verder zijn alle namen gelijk gebleven):

   | Groep | Sleutel | Licht / waarde | Donker |
   |---|---|---|---|
   | color | `accent-hover` | #115EA3 | #62ABF5 |
   | color | `accent-pressed` | #0C3B5E | #2886DE |
   | color | `scrim` | rgba(0,0,0,.4) | rgba(0,0,0,.6) |
   | shadow | `dialog-shadow` | Fluent shadow64 | idem, donkerder |
   | size | `fs-xl` | 20px | |
   | size | `radius-l` | 10px | |
   | size | `bar` | 2px | |
   | size | `weight-medium` | 500 | |
   | size | `weight-semibold` | 600 | |

   In forced colors krijgen ze geen eigen mapping in `build-tokens.mjs`. Dat hoeft ook niet:
   - de browser forceert achtergrond, tekst en rand zelf;
   - schaduwen vallen weg;
   - de forced-colors-blokken in `overrides.css` zetten de balken om in randen;
   - de standaardknop krijgt systeemknopkleuren.
5. Verandert er iets in het gedrag van `packages/ui`? Nee: het gaat alleen om CSS en tokens.
   Wel worden de hoogtes 2–4 px anders (balken 30, werkbalk 38, controls 26). Vergelijk e2e-tests
   die een maat of een schermafbeelding meten met de nieuwe waarden.

## Wat al in de app zat en hier niet terugkomt

De vulling van de vensterhoogte (`.qe-shell` als kolom), `.qe-doctab-wrap`, de velden en knoppen op
het vel volgens de page-tokens, de foutvlag met `--qe-page-error` en het objecttabje in forced
colors heeft frontend al opgelost.

Mijn eerdere regel voor dat tabje (`forced-color-adjust: none` met Highlight) is vervallen. Die
veroorzaakte de WebKit-melding.

## Gecontroleerd

- `node bron/contrast.mjs`: alle 47 paren halen hun eis in licht en donker. De focus (zwart/wit)
  is in beide thema's anders dan het accent.
- `node bron/capture.mjs`: een verse build van `apps/web` in e2e-modus, met deze tokens en
  overrides eroverheen.
  - Chromium en WebKit; licht en donker (Start, item met meerkeuze + Properties, open menu,
    problemenlijst, dialoog, smal scherm) en forced colors (Start, item, problemen, dialoog).
  - **Axe WCAG 2.2 AA: schoon op alle 32 schermen.** Ook de WebKit-melding op het objecttabje is
    weg, en die op de standaardknop in WebKit/forced colors (die al in de oude stijl zat).
- **Niet:** echte Windows-contrastthema's (alleen emulatie), macOS-fonts, interface-grootte 200%.
