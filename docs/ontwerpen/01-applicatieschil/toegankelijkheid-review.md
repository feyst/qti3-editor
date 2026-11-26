# Toegankelijkheidsreview applicatieschil (WCAG 2.2 AA)

Datum: 2026-11-26 · Reviewer: toegankelijkheid · Onderwerp: [schil.md](definitief/schil.md),
[kaart.md](definitief/kaart.md), [prototype](definitief/index.html), [richtlijn](../00-visuele-richtlijn/definitief/richtlijn.md),
ADR 0012. Handmatige schermlezertests: [schermlezer-scenarios.md](schermlezer-scenarios.md).

## Samenvatting

| Ernst | Aantal | Betekenis |
|---|---|---|
| Blokkerend | 5 | Een WCAG-A/AA-criterium faalt of een kernfunctie is niet met toetsenbord of schermlezer te gebruiken. Oplossen voordat de schil als "af" geldt. |
| Belangrijk | 14 | Gaat fout bij echte gebruikers of faalt een axe-regel; oplossen in dezelfde ronde als de bouw. |
| Klein | 10 | Polish of robuustheid; mag in een latere ronde. |

De belangrijkste drie: **B1** (tabs *Item* en *Accessibility* in het eigenschappenpaneel zijn niet met
het toetsenbord te bereiken), **B2** (resultaat van *Check* en F8 wordt niet aangekondigd; de
focus springt naar een knop zonder uitleg) en **B3** (bij 200 % zoom verdwijnen
eigenschappenpaneel, Check, Preview en statusbalk; de schil heeft geen reflow-ontwerp).

Wat goed is en blijft: focus valt nergens op `body` na een actie; de focusring is overal
zichtbaar (2 px, 23 tabstops getest, niets afgedekt); contrastwaarden uit de richtlijn kloppen
(zelf nagerekend: tekst ≥ 4,5, randen en focus ≥ 3,1 in licht en donker); forced colors geeft
een zwarte ring en dubbele randen; reduced motion zet menu-animatie op 0; geen `Ctrl+Alt`-bindingen;
de verbodenlijst en de zelfcontrolerende toetsentabel zijn een sterk uitgangspunt; `html lang` staat;
dialogen sluiten met `Esc` en herstellen de focus.

## Hoe getest

Headless Chromium (Playwright 1.65, `chromium_headless_shell`) tegen `index.html`, met axe-core 4.x
(tags wcag2a/aa, 21aa, 22aa, best-practice) in acht toestanden (Start, meerkeuzevraag, menu open, Structure,
XML, Preview, Save-dialoog, na F7, zoeken) in licht en donker; toetsenbordscripts voor F6, menubalk,
tabs, boom, zoeken en dialoog; geforceerde Tab-ronde (23 stops); doelgroottemeting;
viewports 1280, 640 (200 %) en 320 (400 %); tekstspatiëring via geïnjecteerde CSS
(regelhoogte 1,5, letter 0,12 em, woord 0,16 em); `forcedColors` en `reducedMotion` emulatie.
**Niet getest:** echte schermlezers, Firefox/WebKit, native menu's en dialogen, Windows-contrastthema's
(alleen emulatie), de Tauri-webviews. Dat staat in het scenarioboek.

---

## Herbeoordeling (na herstel door ontwerper-b, 2026-11-26)

Zelfde scripts opnieuw gedraaid tegen het herziene `index.html` en `schil.md`.
axe in acht toestanden: één regel over (hieronder), geen kritieke of ernstige overtredingen op structuur.

| ID | Status | Toelichting |
|---|---|---|
| B1 | Opgelost | `→/←/Home/End` wisselen tab en paneel; `tabpanel` aanwezig. |
| B2 | Opgelost | F7: "Check finished: 0 errors, 1 warning. Warning 1 of 1: ..."; F8 meldt het probleem en zet `aria-describedby`; oplossen meldt "Solved: ... No problems." |
| B3 | Opgelost in prototype, More-menu nog niet | 640×400 en 320×256: geen horizontale scroll, 60 tabstops allemaal in beeld, lades. Het More-menu (< 700 px) bestaat alleen in de spec: bouwen in `packages/ui`. |
| B4 | Opgelost | Naam "Mark correct, answer A", zichtbare tekst "Mark correct". |
| B5 | Opgelost | Ctrl+Alt+Q (AltGr) triggert niets, Alt+Q werkt. Nog een unit-test per lay-out (DE/PL/ES/FR) eisen in de echte build. |
| I1 | Opgelost | Zoekveld buiten de menubalk. |
| I2 | Opgelost | Naam "Untitled item, unsaved changes"; pijlen werken. Contextmenu op tab niet gebouwd. |
| I3 | Opgelost | `aria-selected` op group is weg (axe schoon). |
| I4 | Opgelost | Eén tabstop in de werkbalk, regio "Commands", skip-links, landmarks (banner, region, navigation, main, complementary, contentinfo). |
| I5 | Opgelost | Geen overlap in de werkbalk met de spacing-stylesheet. |
| I6 | Opgelost, met besluit | Zie onder. Resterend: menubalktitels 20 hoog (toegestaan via ruimte), `p-all` 17 hoog (link-knop "All of this in Structure"): maak 24 of voeg ruimte toe. |
| I7 | Deels | Alt+↑/↓ verplaatst een antwoord en meldt "Answer moved to position 1 of 3". Splitter en View › Panels alleen in spec. |
| I8 | Open | Prototype heeft 20 `title`-attributen en geen tooltip-component; alleen in spec. Bouwen in `packages/ui`. |
| I9 | Spec | Interface size en Page zoom staan in §14; nog niet in prototype. |
| I10 | Niet getoetst | `lang` op de pagina: controleer in de echte build. |
| I11 | Opgelost | ↓ vanaf de prompt gaat naar Answer A, ↑ terug. |
| I12 | Spec | Derde probleemsoort in §10.4; nog niet in prototype. |
| I13 | Deels | Type-ahead werkt (`o` gaat naar Open…). Submenu-markup en focusbare uitgeschakelde items controleren in de echte build. |
| I14 | Opgelost in spec | ⌘K, ⌥⌘6/⌥⌘7 en uitgebreide verbodenlijst. |
| K1 | Opgelost | Beginfocus op een tegel van Start. |
| K4 | Deels | Achtergrond is `inert` bij de dialoog; nog een `div`, `aria-describedby` ontbreekt. |
| K5 | Deels | `End` in de boom werkt. |

**Besluit `label.chk > input` uitgezonderd van target-size: akkoord.** Het label is bij WCAG 2.5.8 hetzelfde
doel als het vakje (het hele label reageert op een klik); gemeten: "Shuffle answers" is 141×24 px. Voorwaarde: de
Playwright-stap controleert dat elk `label.chk` minstens 24 px hoog is en niet buiten de rij klikbaar blijft; zonder die
meting is de uitsluiting niet houdbaar.

**Nieuwe bevindingen bij de herbeoordeling**
- **N1 (klein, 1.4.3):** in het donkere thema heeft de plaatshouder voor een leeg antwoord in Preview contrast 1,79
  (`--qe-text-muted` #B3ADA1 op de lichte pagina #E9E6DF). Gebruik `--qe-page-muted` binnen de pagina.
- **N2 (klein, 2.5.3):** probleemknop (`.pbtn`): zichtbaar "Warning" + tekst, naam begint met "Warning:" maar bevat de tekst
  niet letterlijk (axe `label-content-name-mismatch`). Laat de naam de zichtbare tekst woordelijk beginnen.

Nog niet te beoordelen zonder echte schermlezer: alles in [schermlezer-scenarios.md](schermlezer-scenarios.md).

---

## Blokkerend

### B1. Tabs *Item* en *Accessibility* niet met het toetsenbord bereikbaar
- **WCAG** 2.1.1 Keyboard, 4.1.2 Name, Role, Value.
- **Gevonden** (prototype): in het paneel *Properties* hebben alleen *Properties* `tabindex=0`; *Item* en
  *Accessibility* hebben `tabindex=-1` en de pijltjestoetsen doen niets (`→`, `←`, `Home`, `End`
  getest). `Tab` slaat ze over. Er zijn geen `tabpanel`s en geen `aria-controls`. De tab
  *Accessibility* is de plek van de QTI-toegankelijkheidsinstellingen en dus kernfunctie 2 van het project.
- **Oplossing**: APG-tabpatroon: roving tabindex, `←/→` (met omslaan), `Home/End`, automatische
  activering (er is geen laadtijd), `role="tabpanel"` met `aria-labelledby` en `tabindex="0"` als de inhoud
  niet met focus begint, `aria-controls` op de tab. Voeg aan §1 van `schil.md` toe dat dit voor
  alle tablists geldt (documenttabs, zijpaneel, Structure). Playwright-test: `→` brengt focus en
  inhoud naar *Accessibility*.

### B2. Resultaat van Check en F8 wordt nergens aangekondigd
- **WCAG** 4.1.3 Status Messages, 3.3.1 Error Identification.
- **Gevonden**: er is één live region (`#st-save`). `F7` opent *Problems* en zet de focus op de knop
  "Answer A is correct"; een schermlezergebruiker hoort alleen de knopnaam. Het probleem ("No correct
  answer. This question cannot be scored yet.") wordt niet voorgelezen, en "No problems" na het oplossen
  ook niet. `schil.md` §10 zegt bewust: "Problemen worden niet live aangekondigd". Dat is
  voor 4.1.3 niet houdbaar. Ook niet aangekondigd: "16 of 128" bij het pakketfilter, het aantal treffers
  bij Alt+Q, "Item 3 of 128" bij tabwissel, undo/redo.
- **Oplossing**:
  1. Eén visueel verborgen `role="status"` (polite) voor de hele app, naast de opslagstatus
     (niet daarin: `#st-save` wijzigt vaak). Teksten (i18n): "Check finished: 1 warning, 0 errors."
     (F7); "Warning 1 of 3: No correct answer. This question cannot be scored yet." (F8, na de
     focusverplaatsing; ~150 ms later zodat de focus-aankondiging niet de aankondiging overschrijft);
     "No problems." na oplossen; "16 of 128 items" (filter, gedebounced op 500 ms); "3 results" (zoeken).
  2. Zet op het element waar F8 de focus heen stuurt `aria-describedby` naar het probleem (tekst in het
     Problems-paneel of een verborgen knoop) zodat de reden mee wordt voorgelezen.
  3. Herschrijf §10: "Problemen worden niet live aangekondigd" wordt "wijzigingen in de teller
     worden niet per toetsaanslag aangekondigd, maar wel na F7/F8, na het verlaten van een object en
     bij het oplossen van een probleem".

### B3. Geen reflow- of zoomontwerp: bij 200 % verdwijnt een deel van de schil
- **WCAG** 1.4.10 Reflow, 1.4.4 Resize Text, 2.4.11 Focus Not Obscured, 1.4.12.
- **Gevonden**: `.window { min-width: 1180px; height: 820px }` zonder scrollbalk. Op 1280 px breed en
  200 % zoom (viewport 640 px) zijn het eigenschappenpaneel, *Check*, *Preview as student*, de
  statusbalk en de rechterhelft van de pagina afgesneden en niet bereikbaar met de muis; met het
  toetsenbord valt de focus onzichtbaar buiten beeld. Op 320 px (400 %) is alleen een hoek over. Het
  document scrolt niet horizontaal, maar door afsnijden, niet door reflow. `schil.md` §11 meldt "op 390 px
  geen horizontale scroll" als geslaagd; dat is hier afknippen. Het ontwerp zegt niets over smalle
  vensters, ook niet voor Tauri (het venster is verkleinbaar).
- **Oplossing** (spec toevoegen aan `schil.md`, nieuw §12 "Reflow"):
  - Breekpunten: ≥ 1100 px drie kolommen; 700–1100 px Package en Properties worden overlay-lades
    (knop in de werkbalk en `F6` opent ze, focus erin, `Esc` sluit en geeft de focus terug);
    < 700 px één kolom: Page vult het venster, alles overige in lades.
  - Een werkbalk mag een tweedimensionale lay-out blijven (WCAG-uitzondering voor werkbalken), maar
    moet **wrappen of een "More"-menu** (`aria-haspopup="menu"`) krijgen, nooit afknippen.
  - Statusbalk wrapt op twee regels; teller en opslagtekst blijven zichtbaar.
  - De pagina (Page-weergave) reflowt naar één kolom bij 320 CSS-px; tabellen en equations in de
    itemtekst mogen horizontaal scrollen binnen hun eigen vak.
  - Geen vaste `height`; `min-height: 100dvh` en de panelen scrollen zelf.
  - Test: Playwright op 640×400 en 320×256, assert dat elk element uit de F6-ring `isIntersectingViewport`
    is na focus.

### B4. "Mark correct" heeft een naam die niet bij de zichtbare tekst past
- **WCAG** 2.5.3 Label in Name (A), 4.1.2.
- **Gevonden** (axe: `label-content-name-mismatch`, 3 knoppen): de knop toont "Mark correct", maar
  de toegankelijke naam is "Answer A is correct". Voor een schermlezer is dat een bewering in plaats van
  een actie, met `aria-pressed` erbij: "Answer A is correct, toggle button, not pressed". Wie met
  spraakbesturing "klik Mark correct" zegt, raakt niets.
- **Oplossing**: `aria-label="Mark correct, answer A"` of beter `aria-labelledby` met zichtbare tekst eerst
  ("Mark correct" + "Answer A"). In de gedrukte toestand toont de knop "✓ Correct": naam
  "Correct, answer A" met `aria-pressed="true"`, of houd de naam constant ("Mark correct, answer A") en
  laat `aria-pressed` het werk doen. Kies het laatste: constante naam, toestand in de rol.
  Algemene regel in `schil.md`: de toegankelijke naam begint met de zichtbare tekst.

### B5. AltGr-gebruikers kunnen tekens niet typen zodra een sneltoets alleen `altKey` controleert
- **WCAG** 2.1.4 Character Key Shortcuts (aanpalend), 2.1.1.
- **Risico** (nog niet in het prototype getoetst; ontbreekt in de spec): op Windows rapporteert
  Chromium AltGr als `ctrlKey && altKey`. Op Duits is AltGr+Q `@`, op Pools AltGr+E `ę`, op Spaans AltGr+2
  `@`. De spec verbiedt terecht *bindingen* met Ctrl+Alt, maar zegt niet dat de **handler** AltGr-events moet
  negeren. Een handler die voor `Alt+Q`, `Alt+=` en `Alt+letter` alleen `e.altKey && e.code === 'KeyQ'`
  test, vangt AltGr+Q af en `@` is niet meer te typen in elk veld. Hetzelfde voor menu-mnemonics
  (`Alt+E` → AltGr+E = `€` op Duits/Frans/Nederlands).
- **Oplossing**: in `keymap.ts` een enkele matcher: een Alt-binding matcht alleen als
  `e.altKey && !e.ctrlKey && !e.metaKey && !e.getModifierState('AltGraph')`. Unit-tests met
  gesimuleerde AltGr-events (`ctrlKey+altKey`, `key='@'`) voor de lay-outs DE, PL, ES en FR, plus een
  e2e-test dat `@` in het zoekveld en het naamveld getypt kan worden. Voeg deze regel toe aan §3.1.

---

## Belangrijk

### I1. Zoekveld zit in de `menubar` (axe: critical `aria-required-children`)
- **WCAG** 4.1.2. Een `menubar` mag alleen menuitems bevatten. `Home/End` slaan het zoekveld over,
  schermlezers melden "menubalk, 8 items" met een onbekend kind.
- **Oplossing**: zet het zoekveld buiten het `role="menubar"`-element (zelfde rij, aparte wrapper
  `role="search"`, wat ook een landmark oplevert). Alt+Q blijft de route; het veld hoort niet in de
  menubalk-roving.

### I2. Documenttabs: geneste knop, naamvervuiling, geen tabpanel
- **WCAG** 4.1.2 (axe: `nested-interactive`, serious).
- **Gevonden**: de sluitknop zit in `role="tab"`. De naam wordt "Untitled item unsaved changes Close
  Untitled item". Er is geen `aria-controls`; `Home/End` werken niet; `Delete` sluit alleen als de focus
  op de tab staat (mogelijk gewenst, maar `Ctrl+W` bestaat niet op het web).
- **Oplossing**: laat de tab zelf alleen de titel dragen, met `aria-label="Untitled item, unsaved
  changes"`; zet de sluitknop als sibling buiten het `tab`-element (`div role="presentation"` ervoor),
  met `tabindex=-1` en bereikbaar via `Delete` en via het contextmenu van de tab (`Shift+F10` / menu-toets,
  *Close tab*). Het document hoort in `role="tabpanel"` met `aria-labelledby` (de `main` kan de
  landmark blijven, het paneel zit erin). Voeg `Home/End` toe.

### I3. `aria-selected` op een `group` (axe: critical `aria-allowed-attr`) en selectie niet hoorbaar
- **WCAG** 4.1.2, 1.3.1.
- **Gevonden**: `<div role="group" aria-selected="true">` is ongeldig. Dat de selectie van de pagina (waar
  het eigenschappenpaneel over gaat) verschilt van de focus, wordt voor een schermlezer nergens
  gemeld.
- **Oplossing**: `aria-current="true"` op het geselecteerde object (of `aria-roledescription`
  "question, selected"); bij selectiewissel de naam van het paneel bijwerken (de kop "Multiple
  choice") en in B2's status melden: "Selected: Multiple choice question. Properties shows its settings."
  (alleen als de focus niet al op het object staat).

### I4. Bypass blocks, F6-ring en werkbalk-tabstops
- **WCAG** 2.4.1 Bypass Blocks, 2.4.3, 2.1.1.
- **Gevonden**: de F6-ring (Package → tabs → document → Properties → Problems → status) bevat de
  menubalk en de werkbalk niet; die bereik je met `Tab` (prototype: 14 tabstops in de werkbalk) of via
  het menu. In de webbuild is F6 bovendien onzeker (§3.4: "verifiëren"). Valt F6 weg, dan is de enige route
  `View › Next region`, dat zelf in de menubalk zit. Verder: de ring volgt de DOM-volgorde niet
  (Properties vóór Problems terwijl Problems in de DOM eerder staat), en F6 landt in Problems op de
  sluitknop in plaats van op de lijst.
- **Oplossing**:
  1. Menubalk+werkbalk als regio "Commands" in de ring (eerste stop; focus op de laatst gebruikte
     werkbalkknop). Roving tabindex in de werkbalk is **verplicht** (nu "mag"): één tabstop.
  2. Zichtbaar-bij-focus skip-links in de webbuild: "Skip to document" en "Skip to package", als
     eerste Tabstops. Dat dekt 2.4.1 ook zonder F6.
  3. Landmarks voor menubalk, werkbalk en documenttabs: wikkel ze in `<header>`/`role="banner"` (of
     `role="region" aria-label="Commands"`); nu zijn ze geen landmark (axe `region`, 5 knopen), dus niet
     te bereiken met landmarknavigatie (D in NVDA/JAWS, rotor in VoiceOver).
  4. F6-volgorde = DOM-volgorde = visuele volgorde: Commands, Package, Tabs, Document, Problems,
     Properties, Status. F6 in Problems landt op de lijst.

### I5. Tekstspatiëring: werkbalk overlapt
- **WCAG** 1.4.12 Text Spacing.
- **Gevonden**: met de WCAG-waarden (regelhoogte 1,5, letter 0,12 em, woord 0,16 em) overlapt *Add
  answer* de knop *Check*, en de placeholder van het zoekveld wordt afgesneden. Oorzaak: contextgroep van
  vaste 250 px en vaste knophoogtes in `px`.
- **Oplossing**: werkbalk met `flex-wrap`/overflow-menu (zie B3). Contextgroep `min-width: 250px`
  maar groeiend. Knophoogte `min-height`, niet `height`. Padding in `em`. Playwright-test met
  de spacing-stylesheet: geen overlappende bounding boxes in de werkbalk, geen afgesneden labels.

### I6. Doelgrootte (2.5.8) en tokens die onder 24 px blijven
- **WCAG** 2.5.8 Target Size (Minimum).
- **Gevonden**: axe faalt `#cmdq` (250×20, te weinig ruimte naar buren). Zonder uitzondering ook kleiner:
  tabsluitknop 20×20 binnen een tab, pakket-`+` 28×22, filterveld 22 hoog, *Mark correct* 22 hoog,
  breadcrumbknoppen in Properties 16 hoog, weergaveknoppen in de statusbalk 16 hoog, statusknop "1 warning"
  21 hoog, selectievakje "Shuffle answers" 14×14. De richtlijn zegt 24 px voor velden (`--qe-h-ctrl`) maar
  het prototype gebruikt 20/22/16.
- **Oplossing**: alle interactieve doelen ≥ 24×24 CSS-px (menubalktitels mogen 20 hoog blijven op
  grond van de ruimteuitzondering: ze zijn breed genoeg, het is een rij; documenteer dat). Tokens:
  `--qe-h-bar: 26`, `--qe-h-status: 24`, alle knoppen `min-height: var(--qe-h-ctrl)`. Klikgebied van het
  selectievakje en radio's = het label.
  Voeg een axe-stap met regel `target-size` toe aan CI; faalt een knoop, dan faalt de build.

### I7. Slepen: geen alternatieven beschreven (2.5.7)
- **WCAG** 2.5.7 Dragging Movements.
- **Gevonden**: `kaart.md` noemt slepen in *Outline* (secties van een toets), slepen op het pakketpaneel
  en breedte van panelen die "per gebruiker onthouden" wordt (dus versleepbaar). Er staat geen
  toetsenbord- of eenklik-alternatief. Ook antwoorden herordenen (Put in order, meerkeuze) en
  items in een toets verplaatsen vragen er een.
- **Oplossing**: in `schil.md` een regel: "elke sleepactie heeft een niet-sleepalternatief". Concreet:
  - Outline en antwoorden: *Move up* / *Move down* in de contextgroep en menu (*Edit › Move*), met
    `Alt+↑/↓` (geen conflict met `Alt+←/→`), en een aankondiging "Answer B moved to position 1 of 3".
  - Panelen: splitter als `role="separator"` met `aria-valuenow/min/max`, focusbaar, `←/→` verplaatst
    10 px (`Shift` 50), plus *View › Panels › Narrow / Wide*.
  - Bestanden op het venster slepen: alternatief bestaat (*File › Open*, *Import*); noteren.
  - In de Preview moeten de interacties van de renderer (order, gap match, associate) toetsenbord- en
    eenklikbedienbaar zijn; dat is aan de renderer, wel een testpunt voor de conformance-tester.

### I8. Tooltips: native `title`, niet toetsenbord- of schermlezervriendelijk
- **WCAG** 1.4.13 Content on Hover or Focus, 4.1.2, 3.3.2.
- **Gevonden**: het prototype gebruikt 17 `title`-attributen; de bedoelde tooltip uit richtlijn §12
  (opent ook bij focus, toont naam, sneltoets en QTI-naam) bestaat niet, en `aria-keyshortcuts` staat op
  9 knoppen. Iconknoppen zonder zichtbaar label hebben dus geen hoorbare sneltoets en
  de sneltoets is met toetsenbord niet te ontdekken.
- **Oplossing**: één `Tooltip`-component: `role="tooltip"`, `aria-describedby` op de knop, opent na
  500 ms hover én bij focus, `Esc` sluit zonder de focus te verplaatsen (dismissible), blijft staan als de
  muis erop gaat (hoverable), verdwijnt alleen bij weggaan of `Esc` (persistent). `aria-keyshortcuts` komt
  uit `keymap.ts` (staat al in §3.1; test dat elk menu-item en elke knop het heeft).

### I9. Zoomen en tekstgrootte van de UI zelf (1.4.4)
- **WCAG** 1.4.4 Resize Text, 1.4.8 (AAA, wenselijk).
- **Gevonden**: alle UI-tekst is 11–12 px in vaste `px` (`--qe-fs-xs…m`). Op het web werkt
  browserzoom, maar niet "minimale/standaard lettergrootte"; in Tauri bestaat geen browserzoom tenzij
  de app hem aanbiedt. In de toetsentabel ontbreken `Ctrl+=`, `Ctrl+-`, `Ctrl+0`; de statusbalk toont
  "100 %" zonder dat het ontwerp zegt wat het zoomt (pagina of hele UI).
- **Oplossing**: (a) fontgroottes in `rem` met 1rem = 13 px basis uit een instelling *Interface size*
  (100/125/150/200 %) in *Edit › Settings*, los van de paginazoom; (b) `Ctrl+=`, `Ctrl+-`, `Ctrl+0`
  gebonden in desktop voor de UI, in het web niet afvangen (browserzoom); (c) de statusbalk-zoom schaalt
  alleen de pagina, en de knop heet "Page zoom 100 %" (opent een menu met stappen, geen sleepregelaar).
  Minimum voor leesbare UI: 12 px bij 100 %.

### I10. Taal van de inhoud ontbreekt op de pagina (3.1.2)
- **WCAG** 3.1.2 Language of Parts.
- **Gevonden**: `html lang="en"`; itemtekst in een andere taal (Nederlandse toets in een Engelse UI)
  krijgt geen `lang`. Een Engelse schermlezerstem leest "Wat is DNA?" onverstaanbaar voor.
  `Format › Language of selection…` en `xml:lang` bestaan in het model, maar de spec koppelt ze niet aan
  het `lang`-attribuut van de bewerkbare knopen.
- **Oplossing**: `lang` op `article` (uit `xml:lang` van het item) en op elk span met afwijkende
  taal; ook in Preview en in de XML-weergave (`lang="und"` voor de code). Test: item met `xml:lang="nl"` →
  `article[lang=nl]`.

### I11. Pijltjestoetsen verlaten een veld niet (caretstroom over de pagina)
- **WCAG** 2.1.1, 2.4.3; bruikbaarheid voor schermlezers (browsemodus uit/aan).
- **Gevonden**: de pagina is een reeks los bewerkbare velden (`role="textbox"`: itemtekst, prompt, elk
  antwoord). `↓` vanaf de prompt gaat niet naar het eerste antwoord, `↑` niet naar de itemtekst; alleen
  `Tab` bewaakt de volgorde. Eén `Tab` per antwoord is acceptabel, maar dit is geen "Word-achtige" editor
  voor wie `Tab` niet naar objecten verwacht.
- **Oplossing**: schrijf in `schil.md` §2 de caretstroom voor: `↓` op de laatste regel en `→` aan het einde van een
  veld gaan naar het eerstvolgende veld (begin); idem omhoog. `Tab` blijft object-naar-object. Voor
  de schermlezer: elk veld heeft zijn naam ("Answer B, edit, 2 of 3") met `aria-setsize/posinset` op
  de `li`'s (`ul` heeft dat impliciet). Laat de frontend dit niet aan de editorbibliotheek over.

### I12. Accessibility-checker ontbreekt als eigen probleemcategorie
- **Project-eis 2** (QTI-toegankelijkheid eersteklas); WCAG 1.1.1 voor *de inhoud die de gebruiker maakt*.
- **Gevonden**: *Check* (F7) en de teller gaan over XSD- en scoreproblemen. Er is geen controle op
  ontbrekende alt-tekst (Insert › Picture), tabellen zonder kopcellen, lege koppen, afwijkende taal zonder
  `xml:lang`, SSML-fouten, catalog-verwijzingen zonder kaart, of ontbrekende PNP-onderdelen. Word heeft
  een eigen *Accessibility Checker*.
- **Oplossing** (ontwerpkeuze, naar ontwerper-b): een derde soort in Problems naast Error en Warning: **Tip
  voor toegankelijkheid** (eigen icoon en woord "Accessibility", zelfde ernstregels: nooit blokkerend), filter in het
  paneel, apart telwoord in de statusbalk ("2 accessibility tips"), `F8` loopt er ook doorheen. Regels
  komen uit stap 7; de schil reserveert de plek.

### I13. Menubalk: toetsenbord- en markupdetails
- **WCAG** 4.1.2, 2.1.1.
- **Gevonden**: het submenu is een `ul role=menu` binnen een `li role=menuitem`; de naam van "New"
  groeit mee met de inhoud van het open submenu (APG: submenu naast het item, via `aria-owns`/`role=none`-wrapper).
  Geen type-ahead (`i` in *File* doet niets). Uitgeschakelde items worden volgens §4 overgeslagen,
  waardoor een schermlezergebruiker nooit leert dat *Redo* bestaat maar nu niet kan.
  Sneltoets staat als `span` in de naam én niet in `aria-keyshortcuts`, dus dubbel voorgelezen in sommige lezers.
- **Oplossing**: APG-menubarmarkup (`li role=none` > `button role=menuitem` + `ul role=menu`); type-ahead op
  eerste letter; uitgeschakelde items blijven focusbaar met `aria-disabled` (APG-aanbeveling) en melden
  "unavailable"; sneltoet-span `aria-hidden` met `aria-keyshortcuts` op het item. Dit herroept
  de regel "worden overgeslagen" in §4.

### I14. Sneltoetsen en schermlezers (zie ook het overzicht onder "Toetsbindingen")
- **WCAG** 2.1.1, 2.1.4.
- **Gevonden**: `⌃⌥Q` (webbinding voor *Search* op macOS) is de **VoiceOver-modifier** (Control+Option);
  met VoiceOver aan bereikt de toets de pagina niet. De verbodenlijst noemt `⌥+letter` en Ctrl+Alt maar
  niet `⌃⌥` op macOS. Functietoetsen (F6/F7/F8/F10/F1) vragen op macOS `fn` tenzij de gebruiker "Gebruik
  F1, F2 etc. als standaardfunctietoetsen" aan heeft; in de verbodenlijst en in *Help › Keyboard shortcuts* staat dat niet.
- **Oplossing**: voeg `⌃⌥+*` (macOS, alle) toe aan de verbodenlijst (VoiceOver); webbinding voor zoeken op
  macOS wordt `⌘K` (afvangbaar, zoals in Slack en GitHub; desktop blijft *Help › Search*); voeg een alinea toe
  "Op macOS vragen F6/F7/F8 `fn`; elke F-toetsopdracht heeft een menu-item en staat in *Search*";
  geef *Next region* en *Check item* op macOS een tweede, F-vrije binding: `⌥⌘6` en `⌥⌘7`. Documenteer
  in *Keyboard shortcuts*: "Windows-schermlezers (NVDA/JAWS) gebruiken Insert of CapsLock als modifier; alle
  bindingen hier gebruiken die niet".

---

## Klein

- **K1. Initiële focus op `body` bij het laden.** §2 zegt "na geen enkele actie op body", maar na het laden
  (en na *Restart*) is de focus `body`. Zet de focus bij het laden op de eerste tegel van Start of op de
  regio-kop; laat de browser zijn adresbalkfocus op het web niet stelen (alleen bij desktop of na eerste
  Tab). WCAG 2.4.3.
- **K2. Statusbalkknoppen.** "1 warning" opent het eerste probleem, maar de naam zegt dat niet. Naam:
  "1 warning, go to first". De weergaveknoppen (`aria-pressed`) zijn een radiogroep in gedrag; dit mag
  toggleknoppen blijven, maar voeg `aria-label` "View" → "Document view" toe. 4.1.2.
- **K3. Problems-lijst is `listbox`/`option`.** Rijen met ernst, tekst en plek zijn koppelingen, geen
  keuzes. Gebruik een `ul` van `button`s (naam: "Warning: No correct answer, in Multiple choice question").
  `aria-selected` verdwijnt. 4.1.2.
- **K4. Dialoog.** Geen `aria-describedby`; achtergrond niet `inert`. Gebruik `<dialog>` met `showModal()`
  of `inert` op de rest van `#win`; zet de uitlegzin in `aria-describedby`. 4.1.2.
- **K5. Boom.** `Home/End` werken niet (APG-boom: wel); `→` op een onuitgevouwen map zonder kinderen
  moet niets doen (klopt). Voeg `*` (alles uitvouwen) en type-ahead toe (nu gaat een letter naar
  het filter, dat is een bewuste keuze in het ontwerp en mag blijven, maar meld het in *Keyboard shortcuts*).
- **K6. XML-weergave** (axe `aria-prohibited-attr`): `aria-label` op een `pre` zonder rol. Gebruik
  `role="textbox" aria-readonly="true" aria-multiline="true"` (schermlezers lezen dan regel voor regel in
  focusmodus) of een `role="region"`. Syntaxkleur is niet de enige informatie (nagelopen: vormen/tekst
  dragen de betekenis).
- **K7. Koppen.** De schil heeft nauwelijks koppen (`h2` alleen in Problems), en Structure heeft
  `h3` zonder `h2` (axe `heading-order`). Geef elk paneel een (eventueel visueel verborgen) `h2` zodat `H`
  in browsemodus werkt.
- **K8. Lege opties in Preview.** Een item met lege antwoorden toont radio's zonder label (axe `label`,
  critical) – alleen in onaffe items, maar de preview moet "(empty answer)" tonen en benoemen.
- **K9. Toetsenbordlabels bij niet-QWERTY.** Matchen op `event.code` is goed, maar het label "Alt+Q"
  klopt dan niet met de toets die op AZERTY bij die positie staat. Gebruik waar beschikbaar
  `navigator.keyboard.getLayoutMap()` voor het label, anders de huidige tekst.
- **K10. Live meldingen voor undo/redo.** "Undid: Mark correct" in dezelfde statusregio (B2). Voordeel
  voor schermlezers, die anders niet horen wat er veranderde.

---

## Toetsbindingen: schermlezerbotsingen per platform

| Binding | NVDA / JAWS (Windows) | VoiceOver (macOS) | Orca (Linux) | Oordeel |
|---|---|---|---|---|
| F6 / Shift+F6 | Geen botsing; browser eet F6 (§3.4) | Vraagt `fn`; `⌃F6` is systeem, F6 zelf niet | Geen | Houden; ring ook via menu (I4) en macOS-alternatief `⌥⌘6` (I14) |
| F7 Check | Geen (JAWS: Insert+F7 is linkenlijst) | `fn`-toets nodig | Geen; Caret-browsing-dialoog in browser (§3.4) | Houden; macOS `⌥⌘7` |
| F8 / Shift+F8 | Geen | `fn` nodig (mediatoets) | Geen | Houden |
| F10 / Alt los | Geen; Firefox toont menubalk bij Alt (§3.4) | n.v.t. (native menu) | Geen in browser; GTK-F10 alleen met GTK-menubalk | Houden |
| Alt+letter (menu) | Geen botsing; **AltGr-risico** (B5) | n.v.t. | **AltGr-risico** (B5) | Houden met strikte modifiervoorwaarde |
| Alt+Q | Geen | `⌃⌥Q` = VoiceOver-modifier, **botst** (I14) | Geen | Windows/Linux houden; web-macOS `⌘K` |
| Alt+= | Geen | n.v.t. (`⌃=`) | Geen | Houden; AltGr-voorwaarde (B5) |
| Ctrl+Shift+1/2/3 | Geen; layoutwissel (§3.3) | `⌥⌘1/2/3`: geen VO-conflict | Geen | Houden |
| Ctrl+F2 / `⌥⌘4` | Geen | `⌃F2` = menubalk (systeem), maar `⌥⌘4` is vrij | Geen | Houden |
| Esc | Schermlezer verlaat browsemodus niet door Esc | Geen | Geen | Houden |
| Insert- en CapsLock-combinaties | Niet gebruikt: goed | CapsLock als VO-modifier: niet gebruikt: goed | Insert/CapsLock = Orca-modifier: niet gebruikt: goed | Behouden; vastleggen in verbodenlijst |

Niet gebruiken (toevoegen aan §3.3): `Insert+*`, `CapsLock+*` (alle schermlezers), `⌃⌥+*` op macOS (VoiceOver),
`⌃⌥⌘+*` (macOS toegankelijkheid), `⌥⌘8` en `⌥⌘F5` (macOS zoom en toegankelijkheidssnelkoppeling).

## Getoetst zonder bevinding

| Criterium | Resultaat |
|---|---|
| 2.4.7 / 2.4.11 Focus visible, not obscured | 23 tabstops: ring van 2 px overal, niets afgedekt (1280×800). Niet getest: Problems open, infobalk, 200 % zoom (B3). |
| 1.4.3 / 1.4.11 contrast | Richtlijntabel klopt; eigen controle: tekst ≥ 4,5 (muted op canvas 4,52), `ctrl-border` op chrome 3,30, donker `page-object-rule` op `page-bg` 3,19. Alle ≥ 3. |
| 1.4.1 Use of color | Ernst met vorm en woord, selectie met balk en kader. |
| Forced colors | Ring `CanvasText`, selectie met rand; emulatie, geen echt contrastthema. |
| 2.3.3 / reduced motion | `--qe-motion-menu` is 0 ms onder `reduce`. |
| 3.2.6 Consistent Help | *Help* staat altijd laatst in de menubalk (macOS: native), `F1` overal, hulp-zoekopdracht via Alt+Q. Voorwaarde: elke dialoog en het Start-tab houden `F1` werkend, en de helplink in de Firefox-/Safari-dialoog staat op dezelfde plaats. |
| 3.3.7 Redundant Entry | Bestandsnaam in *Save* wordt voorgevuld met de itemtitel; item-`xml:lang` komt uit de instelling; Firefox-downloadnaam is automatisch. Voorwaarde: na *Save as* de naam niet nogmaals vragen bij *Export*. |
| 3.3.8 Accessible Authentication | Niet van toepassing (geen inlog). |
| 2.1.4 Character Key Shortcuts | Letter typen in de boom gaat naar het filter: alleen actief bij focus in het onderdeel, dus uitgezonderd. |
| 1.3.1 Landmarks | `nav`, `main`, `aside`, `contentinfo`, `section[aria-label]` aanwezig; menubalk/werkbalk/tabs ontbreken (I4). |

## Wat bewust niet is gedaan

- Geen echte schermlezer, geen Firefox/WebKit, geen echt Windows-contrastthema: staan in het scenarioboek.
- Geen review van de visuele richtlijn zelf buiten contrast en focus (die is eerder goedgekeurd).
- Niets in `index.html` of `schil.md` aangepast; aanpassingen gaan via frontend-schil en de ontwerper.

## Geraakte QTI-spec-paragrafen

Geen: dit is een review van de editorschil. Voor de QTI-accessibility-onderdelen (catalog,
`data-catalog-idref`, PNP, SSML, ARIA-attributen, `xml:lang`) raakt dit alleen I10 en I12 (taal, checker),
die uitwerking krijgen in ontwerpstap 7. Verwijs vanuit de a11y-testcases naar de betreffende
spec-paragrafen.
