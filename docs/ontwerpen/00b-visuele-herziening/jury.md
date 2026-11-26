# Jury — ontwerpstap 0b: visuele herziening

Datum: 2026-11-26 · Jury: ux-jury (a11y-check door de jury zelf) · Beoordeeld: geanonimiseerde
ontwerpen 1, 2 en 3 (`tokens.json`, `overrides.css`, `index.html`, `rationale.md`, `screenshots/`).
Niet gekeken in `variant-*`.

## Werkwijze

- **Op de echte app, niet op de screenshots.** De e2e-build van `apps/web` is gebouwd naar een
  map buiten de repo (`vite build --mode e2e --outDir <scratchpad>`).
  - Per ontwerp heb ik `tokens.css` gebouwd met een **ongewijzigde kopie** van
    `packages/ui/scripts/build-tokens.mjs` op de `tokens.json` van dat ontwerp. Alle drie bouwen
    zonder fout.
  - Daarna zijn `tokens.css` en `overrides.css` na de CSS van de app geladen. `packages/ui` is
    niet gewijzigd.
- **Schermen**, per ontwerp in **licht, donker en forced colors**, in **Chromium en WebKit**
  (Playwright 1.65.1), 1360 × 860:
  - Start;
  - een item met een meerkeuzevraag, geselecteerd, met Properties;
  - het menu *Insert* open;
  - de problemenlijst met waarschuwingen;
  - de formuledialoog;
  - een smal venster (640 px).

  Dezelfde run is ook gedaan op de huidige stijl, ter vergelijking.
- **axe-core 4.14** (WCAG 2.0–2.2 A/AA) op elk van die schermen, in beide engines. Na Esc,
  problemen en dialoog is gecontroleerd waar de focus staat.
- **Contrast zelf nagerekend** uit elke `tokens.json` (WCAG-formule): randen, accent, focus,
  gedempte tekst en de band.

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/) (`ontwerp-n-<thema>-<scherm>.png`, en
`huidig-light-2-item-selected.png` als referentie).

## De drie richtingen

| | Ontwerp 1 "Inktband" | Ontwerp 2 "De Office-familie" | Ontwerp 3 "Clear desk" |
|---|---|---|---|
| Neutralen | koel grijs, licht blauw getint (≈ 220°) | neutraal Fluent-grijs (#FAFAFA … #242424) | slate (grijs met een vleug blauw) |
| Accent | kobalt `#1557C0` / `#84B4FF` | Word-blauw `#0F6CBD` / `#479EF5` | signaalblauw `#1A5CCF` / `#79A7FF` |
| Kenmerk | **donkere band** onder het menu en het zoekveld | Fluent: onderrand aan velden, **zwart/witte focusring** | zachte gelaagde schaduw, ernst in een "pil" |
| Focus ≠ selectie | dezelfde kleur, ander patroon (ring op afstand) | **andere kleur** (zwart/wit tegenover blauw) | dezelfde kleur, ander patroon |
| Vel | **systeem-sans** | Source Serif 4 | Source Serif 4 |
| Uitgeschakeld | alleen gedempt (gestippelde rand vervalt) | gestreept + gedempt | gestippeld + gedempt |
| Maten (veld / balk) | 26 / 30 | **28** / 32, werkbalk 40 | 26 / 30 |
| Nieuwe tokens | 10 (6 voor de band, buiten de forced-tabel van het bouwscript) | 6 | 1 |
| `overrides.css` | 152 regels | 168 regels | 126 regels |

Alle drie kiezen koel grijs met één blauw. Het verschil zit in de details, niet in de grote lijn.

## Wat ik zag

### Modern, en spreekt het docenten aan?

- **Ontwerp 1** oogt het duidelijkst vernieuwd.
  - De inktband geeft het programma een gezicht.
  - De werkbalk heeft randloze iconknoppen; het vel in sans is het grootste verschil met nu.
  - In het **donkere thema verdwijnt de band**: de hele bovenkant is donker, en het kenmerk valt weg
    (`ontwerp-1-dark-2-item-selected.png`).
- **Ontwerp 2** lijkt het meest op Word en Teams, en daar werken docenten dagelijks in.
  - Het oogt wel zwaarder dan de andere twee. Elke werkbalkknop heeft een kader, uitgeschakelde
    knoppen zijn gestreept (veel gestippelde kaders op Start en in de werkbalk), en de tekst is
    vetter (600).
  - Echt Fluent is dat niet: in Word zijn werkbalkknoppen randloos.
- **Ontwerp 3** is het lichtst en het meest "leeg bureau".
  - Ernst in een gekleurde pil en zachte schaduwen schuiven op naar het SaaS-uiterlijk dat
    `specs/01` noemt ("alles in afgeronde kaarten met zachte schaduw").
  - Op Start loopt het witte vlak niet door tot onderaan (`ontwerp-3-light-1-start.png`).

### Geen AI- of SaaS-uiterlijk

Geen van de drie heeft een gradiënt, glow, glas of paars, en alle drie houden kleur functioneel.
- Ontwerp 3 komt het dichtst bij het generieke beeld: wit op lichtgrijs, pillen en zachte
  schaduw.
- Ontwerp 1 en 2 hebben elk één herkenbaar kenmerk: de band, en de zwarte focus.

### Dichtheid en rust

- Ontwerp 1 en 3 groeien met 2–4 px per veld en balk. Op een scherm van 860 px hoog past Properties
  nog in zijn geheel.
- Ontwerp 2 groeit het meest: controls 28 px, werkbalk 40 px. Op het smalle scherm komen *Check* en
  *Preview as student* op een eigen regel (`ontwerp-2-light-6-narrow.png`).
- Qua rust: ontwerp 1 is het rustigst, ontwerp 2 het drukst (kaders overal).

### Contrast, focus tegenover selectie, axe

Zelf nagerekend (licht / donker):

| Paar | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Rand van veld/knop (`ctrl-border` op `surface`) | 3,78 / 4,24 | 3,69 / 4,20 | 3,66 / 3,87 |
| `rule-strong` op `surface` (randen van **tegels**, bij 2 en 3 ook van **knoppen**) | 1,57 / 1,46 | 1,53 / 1,46 (alleen de zijkanten; de onderrand is `ctrl-border`) | **1,43 / 1,32** |
| Accent op `surface` | 6,65 / 7,02 | 5,38 / 4,84 | 6,04 / 6,03 |
| Focus op het bureau (`canvas`) | 5,36 / 8,83 | **17,14 / 18,42** | 4,83 / 7,77 |
| Focus op de selectietint | 5,43 / 6,06 (zelfde kleur als selectie) | **18,76 / 13,85** (zwart/wit) | 5,18 / 5,74 (zelfde kleur) |
| Gedempte tekst op `chrome` | 5,80 / 7,45 | 6,13 / 7,34 | 6,07 / 7,23 |
| Band: lijn van het zoekveld | 4,51 / 5,24 | – | – |

De waarden van de ontwerpers kloppen met mijn berekening.

- **Focus en selectie.**
  - Bij ontwerp 1 en 3 zijn focus en selectie dezelfde blauwe kleur. Op een geselecteerd en
    gefocust object zie je twee blauwe lijnen. Het verschil zit alleen in de vorm (een ring op
    afstand). Dat voldoet aan ADR 0005, maar het is zwak.
  - Ontwerp 2 maakt de focus zwart (wit in donker). Dat is in één oogopslag anders, ook voor
    kleurenblinden.
- **axe**: schoon op alle schermen in licht en donker, in beide engines en voor alle drie.
  - In WebKit met forced colors gaf de standaardknop van de dialoog één color-contrast-melding. Die
    komt ook in de huidige stijl voor; het is een artefact van de emulatie, geen fout van een
    ontwerp.
  - Alleen ontwerp 2 gaf daarnaast in WebKit/forced colors een melding op het objecttabje
    (`.qe-object-tab`). Dat is een kleine regressie van de eigen forced-colors-fix van ontwerp 2.
- **Focus** bleef na Esc, F7 (problemen) en het sluiten van de dialoog op het object. Bij geen van
  de drie viel hij op `body`.
- **Forced colors** werkt bij alle drie. Selectie en het objectkader blijven als rand zichtbaar.

### Overnemen: hoeveel werk is het?

- **Ontwerp 3**: het minst werk. Eén nieuwe token (`radius-l`) en 126 regels overrides.
- **Ontwerp 2**:
  - zes nieuwe tokens; het bouwscript neemt ze zonder aanpassing mee;
  - `tokens.test.ts` noemt de oude `h-ctrl` en `radius`, dus die test moet mee;
  - de overrides herstellen ook echte app-fouten: controls op het vel in donker, en de foutvlag op
    het vel die `--qe-error` gebruikt in plaats van `--qe-page-error`.
- **Ontwerp 1**: het meeste werk. Er komen tien tokens bij, waarvan zes voor de band. Die moeten in de
  forced-colors-tabel van `build-tokens.mjs`; nu staan ze in `overrides.css`. Als het vel sans
  wordt, moet ook de `@font-face` van Source Serif uit het bouwscript.

### App-fouten die alle drie vonden (los van de stijl)

Naar frontend, ongeacht de keuze:
- `.qe-shell` heeft meer grid-rijen dan zichtbare kinderen: het venster vult de hoogte niet;
- `.qe-doctab-wrap` heeft geen stijl: het sluitkruisje valt onder de tabnaam;
- het tabje van het geselecteerde object is onleesbaar in forced colors.

Zelf zag ik in elke run, ook in de huidige stijl, een paginafout "Maximum call stack size exceeded".

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 4 | 4 | 4 |
| Efficiëntie (2×) | 4 | 3 | 4 |
| Volledigheid (3×) | 5 | 5 | 5 |
| Consistentie (2×) | 4 | 5 | 4 |
| Foutpreventie (2×) | 3 | 4 | 3 |
| Toegankelijkheid (2×) | 4 | 5 | 3 |
| Uitstraling (1×) | 5 | 3 | 4 |
| **Gewogen totaal** | **62** | **64** | **59** |

Per criterium één zin bewijs:
- **Leerbaarheid.** Structuur en gedrag zijn in alle drie gelijk gebleven (ADR 0012/0019/0023). Alle
  drie lezen even goed.
- **Efficiëntie.**
  - 1 en 3: +2 px per veld; Properties past nog in zijn geheel.
  - 2: controls van 28 px en een werkbalk van 40 px; op het smalle scherm een extra regel knoppen.
- **Volledigheid.** Alle drie leveren licht, donker en forced colors, en stylen alle gevraagde
  componenten (menubalk tot objectkader). Ze bouwen met het ongewijzigde script.
- **Consistentie.**
  - 2 volgt Fluent 2 en Word letterlijk: onderstreepte tabs, onderrand aan velden, Word-blauw.
  - 1 en 3 volgen Fluent ruwer.
- **Foutpreventie.**
  - 1: uitgeschakeld is alleen gedempt; de gestippelde rand van ADR 0005 valt weg.
  - 2: uitgeschakeld blijft gestreept.
  - 3: knoppen en tegels hebben een rand van 1,4:1, zodat een lege of uitgeschakelde knop minder
    opvalt.
- **Toegankelijkheid.**
  - 2: zwart/witte focus, duidelijk anders dan de blauwe selectie; repareert de dark-contrastfouten
    van het vel.
  - 1: de focus heeft dezelfde kleur als de selectie.
  - 3: dezelfde focuskleur als de selectie, en knoprand onder 3:1.
- **Uitstraling.**
  - 1: het meest modern en eigen (de band, randloze werkbalk, sans op het vel).
  - 3: licht, maar richting generiek SaaS.
  - 2: zwaar en vol kaders.

## Advies

**Winnaar: Ontwerp 2** ("De Office-familie"), 64. **Nummer twee: Ontwerp 1** ("Inktband"), 62.
Ontwerp 3 volgt met 59.

Ontwerp 2 beantwoordt de vraag van de opdrachtgever op de manier die het best bij docenten past.
Het oogt als het gereedschap waarin ze al werken (Fluent 2, Word-blauw), en het is toegankelijk het
sterkst: de focus is zwart/wit en duidelijk anders dan de selectie. Het is ook makkelijk over te
nemen: zes tokens, geen wijziging in het bouwscript.

De zwakte zit in de uitstraling: kaders op elke werkbalkknop, gestreepte uitgeschakelde knoppen
overal, vet 600 en controls van 28 px. Dat herstellen we met de rust van ontwerp 1. Het verschil
met ontwerp 1 is klein; de doorslag geven focus ≠ selectie en de makkelijke overname.

### Overnemen in Ontwerp 2

Uit **Ontwerp 1**:
1. **Randloze iconknoppen in de werkbalk.** Een rand en vulling alleen bij hover, ingedrukt en
   focus, zoals Word. Tekstknoppen (*Insert question*, *Check*) houden hun rand.
2. **Gewicht 500 in plaats van 600** voor knoppen en tabs.
3. **Controls van 26 px** (niet 28) en een werkbalk van 38 px. De dichtheid van een vakgereedschap
   gaat voor; 28 px kan als "comfortabele" interfacegrootte (schil.md §14).
4. **Uitgeschakeld in de werkbalk**: alleen gedempt voor iconknoppen. Een gestreepte rand alleen
   op tekstknoppen en tegels, zodat Start en de werkbalk niet vol stippels staan.
5. Het **koel getinte neutraal** van ontwerp 1 (één tint ≈ 220° door alle grijzen) in plaats van
   zuiver grijs. Dat geeft net wat eigen karakter zonder extra kleur. Het accent blijft Word-blauw
   `#0F6CBD`.

Uit **Ontwerp 3**:
1. **Twee radii** (`radius` 4–6 voor controls, `radius-l` 8–10 voor wat zweeft). Ontwerp 2 heeft
   die ook; neem de schaal van 3 als die ronder oogt.
2. De **onderstreepte tabs** met een balk van 2 px zijn in alle drie gelijk; geen actie.

### Herstellen in Ontwerp 2

- De forced-colors-melding op `.qe-object-tab` in WebKit.
- `tokens.test.ts` bijwerken (nieuwe `h-ctrl` en `radius`).
- De drie app-fouten hierboven (shell-grid, `.qe-doctab-wrap`, objecttabje in forced colors) horen
  in `packages/ui`/`apps/web`, niet in een override.

## Beslispunten

### 1. Lettertype van het vel: Source Serif of schreefloos?

**Advies: schreefloos, zelf gehost: Source Sans 3 (OFL), 16 px / 1,5, via de token `font-page`.**
- De renderer legt geen font vast (`font-family: inherit`, ADR 0002 §8). Afnameplatforms zijn
  vrijwel altijd schreefloos. De schreefletter op het vel was ook het sterkste retrosignaal
  (ontwerp 1).
- **Niet het systeemfont** (ontwerp 1). Dan ziet een auteur op Windows iets anders dan op macOS of
  Linux, en is de pariteit tussen vel en preview niet meer te testen. Source Sans 3 is van dezelfde
  familie als nu, heeft een variabel font en dekt dezelfde tekens. Het zelf hosten blijft zoals bij
  Source Serif.
- Atkinson Hyperlegible (voorstel van ontwerp 2) is goed leesbaar, maar heeft een uitgesproken
  karakter. Bewaar het als optie voor stap 7 (PNP/leesbaarheid).
- Voorwaarde uit ADR 0005 punt 3: eerst de pariteitstest (vel = preview) laten draaien met het
  nieuwe font. Daarna pas omzetten.

### 2. Knop- en tegelranden onder 3:1 (de keuze van ontwerp 3)?

**Advies: nee voor knoppen en velden, ja voor tegels op Start.**
- Een knop of veld in een dichte werkbalk of Properties moet je zonder vulling herkennen. Daarom
  een rand van ≥ 3:1 (`ctrl-border`), zoals ADR 0005 eist.
- De Fluent-variant van ontwerp 2 voldoet daaraan: zijkanten in `rule-strong` en een **onderrand
  ≥ 3:1**.
- Tegels op Start zijn grote vlakken met icoon en label. Een zachte rand mag daar, zolang hover en
  focus een rand van ≥ 3:1 geven en een uitgeschakelde tegel meer dan alleen gedempt is (gestreept
  of "later"-label).

### 3. De donkere band bovenaan (de keuze van ontwerp 1)?

**Advies: niet overnemen.**
- In het donkere thema verdwijnt hij: alles is daar donker.
- Op macOS, waar het menu in de systeembalk staat, blijft er alleen een zoekveld in een zwarte
  balk over.
- Hij kost zes tokens met eigen forced-colors-regels, buiten het bouwscript.
- Het eigen gezicht komt nu uit de koel getinte neutralen, de zwart/witte focus en een rustige,
  randloze werkbalk.
- Mocht de opdrachtgever na een eerste build toch meer "merk" willen, dan is een band in de
  accentkleur alleen in het lichte thema later met één token toe te voegen.

## Bewust niet gedaan

- Geen echte Windows-contrastthema's (alleen de forced-colors-emulatie), geen macOS-fonts (Linux in
  headless), geen Tauri-webview.
- Geen test met docenten. Het oordeel "spreekt docenten aan" is dat van de jury.
- De stijlpagina's (`index.html`) alleen bekeken, niet beoordeeld. Het oordeel gaat over de app.
