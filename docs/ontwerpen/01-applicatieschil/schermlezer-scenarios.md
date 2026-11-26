# Schermlezer-testscenario's applicatieschil

Voor de opdrachtgever of een tester. Handmatig, met NVDA en VoiceOver. Resultaten bij de
bevindingen in [toegankelijkheid-review.md](toegankelijkheid-review.md) (B1–B5, I1–I14).

## Voorbereiding

| Combinatie | Doel |
|---|---|
| NVDA (laatste stabiele) + Chrome of Edge, Windows 11 | Primair. Webbuild én desktop (Tauri/WebView2). |
| NVDA + Firefox | Webbuild, andere opslagflow (Download .zip). |
| VoiceOver + Safari, macOS | Primair voor macOS. Webbuild (Safari-opslagflow). |
| VoiceOver + desktop (WKWebView) | Native menubalk, geen menubalk in het venster. |
| JAWS of Orca | Optioneel; alleen scenario 1, 2, 5, 6. |

Instellingen vooraf:
- NVDA: spraakviewer aan (NVDA-menu › Tools › Speech viewer), zodat de tekst naast het gesproken
  resultaat staat. Browsemodus standaard; notitie welke modus (browse/focus) NVDA meldt.
- VoiceOver: Tekstmelding aan (VO+Command+F10 niet nodig), `Gebruik F1, F2 etc. als standaardtoetsen`
  uit voor de standaardroute (de F-toetsen testen we met `fn` in scenario 8).
- Browser op 100 %; schermresolutie 1280×800 of groter.
- Dit prototype: `docs/ontwerpen/01-applicatieschil/definitief/index.html` (kies *Desktop app* /
  *Web · Chrome/Edge* / *Web · Firefox/Safari* en het OS bovenin). Later de echte build.
- Muis niet gebruiken.

Per stap noteren: wat is er gezegd (woordelijk), welke modus, en een oordeel **OK / twijfel / fout**.
Een stap is OK als de naam, de rol en de status verstaanbaar zijn en de focus waar de lezer hem
verwacht staat.

---

## 1. Oriëntatie: landmarks en regio's

1. Open de app. Verwacht na laden: een focusplek is duidelijk, de titel "QTI Editor" wordt gemeld.
2. NVDA: `D` (landmark vooruit), herhaal. VoiceOver: rotor (VO+U) › Landmarks.
3. **Verwacht** (in deze volgorde, naam + rol): Commands/banner (menubalk, werkbalk), Package (navigation),
   Document (main), Properties (complementary), Status bar (contentinfo).
4. `F6` zes keer, daarna `Shift+F6`. **Verwacht**: bij elke F6 wordt de regionaam gemeld en de
   focus staat op een element in die regio, niet op een lege plek; de ring sluit.
5. Webbuild: controleer dat F6 de pagina bereikt en niet de adresbalk. Zo niet: noteer en test
   `View › Next region`.

Bevindingen: I4 (ring, skip-links, landmarks).

## 2. Menubalk en submenu's

1. `F10` (of `Alt`). **Verwacht**: "Main menu, menu bar, File, menu item, collapsed, 1 of 7".
2. `→` ×3: Edit, View, Insert gemeld. `End`/`Home`: Help/File. Het zoekveld mag **niet** meedoen (I1).
3. `↓` in *Insert*: eerste item. `↓` tot *Question*, `→`: submenu opent, eerste item gemeld.
   `←` sluit het submenu, focus terug op *Question*. `Esc`: focus terug op de menutitel; nog een `Esc`:
   focus terug in het document.
4. Typ `i` in het menu *File*. **Verwacht** (na I13): springt naar het eerste item met `I`.
5. Een uitgeschakeld item (bijv. *Redo* zonder undo) bereiken. **Verwacht** (na I13): gemeld als
   "unavailable", niet stilzwijgend overgeslagen.
6. Een sneltoets in het menu: wordt "Control N" één keer gemeld, niet dubbel.

Bevindingen: I1, I13.

## 3. Eerste vraag maken (gewone pad)

1. `Ctrl+N`. **Verwacht**: focus in de alinea; gemeld "Item text, edit, multi line" of vergelijkbaar.
2. Typ "What is DNA?". `Tab`: naar "How should students answer?"; de groepsnaam wordt gemeld.
   Kies *Multiple choice* met `Enter`.
3. **Verwacht**: focus in de vraag (prompt), aangekondigd als "Question, edit". `Tab` door
   Answer A, *Mark correct*, Answer B, ...
4. Lees *Mark correct* bij Answer A. **Verwacht** (na B4): "Mark correct, answer A, toggle button,
   not pressed". **Niet**: "Answer A is correct".
5. `Enter` op die knop. **Verwacht**: "pressed" of "Correct"; focus blijft op de knop; de status
   meldt iets als "No problems" of de nieuwe toestand.
6. `↓` vanaf het einde van de prompt. **Verwacht** (na I11): focus naar Answer A.
7. Selecteer het object (Tab naar het kader). **Verwacht** (na I3): "Multiple choice question,
   selected" en het paneel *Properties* toont de kop "Multiple choice".

Bevindingen: B4, I3, I11.

## 4. Problemen, Check en F8

1. Met een vraag zonder juist antwoord: `F7`. **Verwacht** (na B2): "Check finished: 1 warning."
2. `F8`. **Verwacht**: focus naar *Mark correct* van A; daarna (met korte vertraging) de tekst "Warning 1 of 1:
   No correct answer. This question cannot be scored yet."
3. Los het op (`Enter`). **Verwacht**: "No problems." gemeld zonder dat de focus beweegt.
4. Voeg een leeg antwoord toe (`Add answer`) en verlaat het veld. **Verwacht**: de teller verandert
   en dat wordt één keer gemeld ("1 warning"), niet bij elke toetsaanslag.
5. `F6` naar *Problems* (open). **Verwacht**: de lijst met problemen; elke regel leest ernst, tekst en
   plek ("Warning: ..., in Multiple choice question").

Bevindingen: B2, K3.

## 5. Tabs en panelen

1. Properties: `F6` naar *Properties*. **Verwacht** (na B1): "Side panel, tab list, Properties, tab, selected,
   1 of 3". `→`: *Item*, daarna *Accessibility*, steeds met inhoud van het paneel.
2. *Accessibility* gekozen: de inhoud (alt-tekst, taal, ARIA-label, catalog) is bereikbaar met `Tab`.
3. Documenttabs: open twee items; `F6` naar de tabs; `←/→`, `Home/End`, `Enter`, `Delete`. **Verwacht**
   (na I2): "Untitled item, unsaved changes, tab, 1 of 2", geen "Close ..." in de naam.
4. De sluitknop van een tab is op een toetsenbordroute bereikbaar (contextmenu van de tab of `Delete`).

Bevindingen: B1, I2.

## 6. Pakketboom en filter

1. Open *Recent › Biology year 3 (sample)* (128 items). `F6` naar *Package*.
2. `↓` door de boom. **Verwacht**: "Items, tree item, expanded, level 1, 128"; kinderen "level 2, 5 of 16".
3. `→`/`←` (open/dicht), `Home`/`End` (na K5).
4. Typ "genetics" met de focus in de boom. **Verwacht**: focus gaat naar het filter; de tekens staan
   erin. Na ~0,5 s: "16 of 128 items" (na B2). `↓`: naar de eerste treffer. `Esc`: filter leeg.
5. `Enter` op een item: opent een tab; focus komt op de pagina van dat item.

Bevindingen: B2, K5.

## 7. Zoeken naar opdrachten

1. `Alt+Q` (Windows/Linux) of Help › Search (macOS desktop) of `⌘K` (macOS web, na I14).
2. Typ "max-choices". **Verwacht**: "Search commands and settings, combo box, edit, expanded" en
   daarna "N results" (na B2); `↓` leest elke treffer met naam en plaats ("Maximum answers, Properties").
3. `Enter`: focus staat in het veld *Maximum answers*; de naam wordt gemeld.
4. `Esc` sluit de lijst en geeft de focus terug.
5. Duits of Pools toetsenbord (zo nodig met `Win+Spatie` wisselen): typ `@` (AltGr+Q) in het zoekveld
   en het naamveld van de Save-dialoog. **Verwacht** (na B5): het teken verschijnt, geen opdracht.

Bevindingen: B2, B5, I14.

## 8. Functietoetsen en macOS

1. macOS, F-toetsen als mediatoetsen (standaard): `fn+F6`, `fn+F7`, `fn+F8`. Noteer of de pagina ze krijgt.
2. `⌥⌘6` / `⌥⌘7` (na I14) als F-vrije alternatieven.
3. VoiceOver aan: probeer `⌃⌥Q` op het web. **Verwacht**: bereikt de pagina niet (bekend; daarom `⌘K`).
4. NVDA: `Insert`/`CapsLock` ingedrukt houden maakt geen app-opdracht af; geen enkele
   app-binding gebruikt deze toetsen.

## 9. Preview

1. `Ctrl+F2` (macOS `⌥⌘4`). **Verwacht**: focus op het eerste antwoord (radio) of op *Back to editing*;
   "Preview, what a student sees" wordt gemeld.
2. Bij een vraag met tekst: elke radio leest "Answer A, radio button, 1 of 3" (naam is gevuld).
3. `Space`, `Tab`, `Enter` op *Check answer*. **Verwacht**: het paneel *Result* meldt "Correct, score 1
   of 1"; dit moet als statusmelding komen, niet alleen als tekstverandering.
4. `Esc`: terug naar het veld en de plek waar de cursor stond.

Bevindingen: B2, K8.

## 10. Dialogen en opslaan

1. `Ctrl+S` in een nieuw pakket. **Verwacht**: "Save package, dialog" + de titel; de focus staat in het
   naamveld; de uitlegtekst wordt meegelezen (na K4).
2. `Tab` rond: de focus verlaat de dialoog niet; de rest van de pagina is niet bereikbaar met de
   virtuele cursor (browsemodus: `↑` buiten de dialoog gaat niet).
3. `Esc`: focus terug op het element dat de dialoog opende.
4. `Enter` met de standaardknop. **Verwacht**: "Saved 14:02" wordt hoorbaar (live), zonder focusverplaatsing.
5. Firefox/Safari: de infobalk "This browser cannot save back…" en de knop *Got it*: leesbaar en
   met `Enter` te sluiten; de focus keert terug naar de cursorplek.

## 11. Taal en spraak (toegankelijkheidskenmerken van de inhoud)

1. Stel een item in op `nl` (Properties › Item › Language: Dutch). Typ "Wat is DNA?".
2. NVDA (spraakprofiel met Nederlandse stem beschikbaar): de zin wordt met de Nederlandse stem voorgelezen
   (na I10). VoiceOver: idem via de taalrotor.
3. Selecteer een woord, *Format › Language of selection…* › English. **Verwacht**: dat woord wordt Engels uitgesproken.

Bevindingen: I10.

## 12. Zoom, contrast en tekstgrootte (combineer met een schermlezer)

1. Browserzoom 200 %: alle regio's bereikbaar (F6 en Tab), niets verdwijnt buiten beeld; Properties,
   Check, Preview en statusbalk bereikbaar via lades of "More" (B3).
2. Windows: Contrastthema "Aquatic" en "Desert". Controleer focusring, selectie en probleemmeldingen met
   schermlezer aan; mensen met contrastthema's gebruiken vaak NVDA.
3. Windows *Tekst groter maken* 150 %: de app volgt (na I9).
4. macOS: *Zichtbaarheid › Beweging verminderen* en *Contrast vergroten*: effect op menu's en randen.

## Rapportageformaat

Per scenario een regel: `scenario · combinatie · stap · gehoord · oordeel (OK/twijfel/fout) · bevindings-id`.
Fout of twijfel bij een criterium met een bevindings-id: voeg de stap toe aan de bevinding en
laat toegankelijkheid de ernst herbeoordelen. Een nieuwe fout krijgt een nieuw id en een
Playwright-regressietest zodra de oplossing er is.
