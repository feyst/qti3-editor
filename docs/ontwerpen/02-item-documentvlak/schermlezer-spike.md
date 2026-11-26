# Schermlezer-spike: semantiek van het ProseMirror-vel (ADR 0019)

Datum: 2026-11-26 · Eigenaar: toegankelijkheid · Voor: `ontwerper-a` (schrijft `vlak.md`)

## Kort advies

1. **Basis: variant B** — het vel is `role="document"` (niet `textbox`), objecten zijn `role="group"` met
   `aria-roledescription` en een berekende `aria-label`, inline objecten zijn `role="img"` met label.
   Esc selecteert het object **en zet de DOM-focus op het object** (niet alleen een live-melding).
2. **Terugval per object, niet per vel: variant C** (het object is één atoom met een samenvattingsknop;
   bewerken in een paneel buiten de editable). Gebruik dit voor objecten waar inline bewerken niet werkt
   of niet te beschrijven is (match, hotspot, graphic gap, formule-editor, PCI), en voor elk object waarvoor de
   NVDA/VoiceOver-test van variant B faalt.
3. **Niet: variant A** (`role="textbox"` op het hele vel). Technisch werkt het in Chromium, maar de ARIA-regel
   "kinderen van een textbox zijn presentational" maakt knoppen en groepen in schermlezers onbetrouwbaar,
   en ADR 0019 sluit het al uit. Variant A staat in de spike als referentie.
4. **Wat de spike al hard bewees** (automatisch, Chromium en WebKit): acht bouwregels hieronder (R1–R8). Die zijn
   voor `vlak.md` belangrijker dan de keuze tussen A, B en C.
5. **Wat ons nog ontbreekt** zijn echte NVDA-, JAWS- en VoiceOver-uitkomsten (WebKit is intussen automatisch gedraaid, zie §1b). Daarvoor staan hieronder
   scripts. De beslisregel staat in §5: faalt B op punt X, dan wordt het Y.

## 1. Wat gebouwd en getest is

Map: `docs/ontwerpen/02-item-documentvlak/schermlezer-spike/` (bron `src/main.js`, bouwen met `npm run build`,
open `dist/index.html#a`, `#b` of `#c`). Tiptap 3.35.0 met ProseMirror; geen onderdeel van het product.

Inhoud van het vel (in alle varianten): kop, alinea met **inline text-entry** (atoom), een **choice-interactie** met
vraag en drie keuzes, elk met een knop *Mark correct*, en een slotalinea. In C is de interactie één atoom.

| Variant | Vel | Choice-interactie | Inline text-entry | Selecteren/bewerken |
|---|---|---|---|---|
| **A** | `role="textbox"` `aria-multiline` | node view met inhoud, `group` + `aria-roledescription` | `group` + roledescription "answer box" | Esc: NodeSelection, focus blijft in het vel; melding via `role=status` |
| **B** | `role="document"` | idem | `img` + label | Esc: NodeSelection **en** `focus()` op het objectelement; Enter gaat naar de vraag |
| **C** | `role="document"` | **atoom**: knop "Multiple choice question: …, 3 answers, none marked correct. Press Enter to edit." | idem als B | Enter opent paneel buiten de editable (echte labels en velden), Esc/Done geeft de focus terug op de knop |

Gemeenschappelijk toetsenbordmodel (ADR 0019): `Esc` selecteert het object, `↑/↓` lopen blokken langs,
`Enter` bewerkt, `Alt+Shift+↑/↓` verplaatst, `Delete` verwijdert, melding via één `role=status`.

### Automatische resultaten (Chromium 1.65 en WebKit 27.2 headless; ruwe logs: `results-chromium.txt`, `results-webkit.txt`)

| Controle | A | B | C |
|---|---|---|---|
| axe (wcag2a/aa/22aa + best-practice) | geen overtredingen | geen | geen |
| Toegankelijkheidsboom (CDP `Accessibility.getFullAXTree`): objectnaam, keuzenamen, knopnamen | `group "Multiple choice question, 3 answers, no correct answer yet" [multiple choice question]`; `group "Answer A"`; `button "Mark correct, answer A"` | idem; text-entry als `image "Text entry box, correct answer oxygen"` | één `button "Multiple choice question: Which gas…, 3 answers, none marked correct. Press Enter to edit."` |
| Knoppen onder `role=textbox` in de boom | zichtbaar in Chromium (maar zie §4: schermlezers volgen de ARIA-regel niet altijd) | n.v.t. | n.v.t. |
| Caret loopt met pijltjes door het object | ja (vraag, antwoorden, terug) | ja | object is één stop (NodeSelection) |
| Pijl over inline text-entry | eerst NodeSelection, dan verder; typen daarna werkt | idem | idem |
| `Backspace` verwijdert text-entry | ja, in twee stappen (selecteren, wissen) | idem | idem |
| Esc selecteert object vanuit tekst | ja, focus blijft op het vel | ja, **focus op het object** (naam hoorbaar zonder live-regio) | n.v.t. (pijl selecteert en focust de knop) |
| Enter vanaf geselecteerd object → cursor in vraag | ja | ja (na fix R3) | opent paneel, focus in "Question" |
| Tab bereikt *Mark correct*, Enter wisselt `aria-pressed`, naam blijft "Mark correct, answer B" | ja | ja | n.v.t. (paneel heeft keuzelijst "Correct answer") |
| `Alt+Shift+↓/↑` verplaatst en meldt "Moved to position 4 of 4." | ja | ja | ja |
| `Delete` verwijdert object, `Ctrl+Z` zet het terug | ja | ja | ja, melding "Question deleted." |
| Focus nooit op `body` na deze acties | ja | ja | ja |
| **WebKit 27.2**: axe, boom, toetsenbord, focus | **identiek aan Chromium** (alle rijen hierboven) | identiek | identiek |

Het sluit het "gaat het mis in de browser"-deel uit voor Chromium **en** WebKit (de engine op macOS en Linux); het zegt
**niets** over wat NVDA, JAWS of VoiceOver zeggen. Verschillen tussen de engines: zie §1b.

### 1b. Chromium en WebKit vergeleken

Zelfde scripts (`run.js`, `nav.js`, `pointer.js`; `SPIKE_BROWSER=webkit`). Toegankelijkheidsboom in WebKit via
Playwright `ariaSnapshot` (geen CDP).

1. **Geen verschil in semantiek, toetsen of focus.** Namen en rollen komen in beide engines in de boom
   (`aria-roledescription` staat in de WebKit-snapshot niet apart, wel als DOM-attribuut). Esc, Enter, `Alt+Shift+↑/↓`,
   Delete, undo, panelen en "focus nooit op `body`" geven in A, B en C hetzelfde resultaat. De varianten
   hoeven niet te veranderen.
2. **Caretverloop met pijltjes verschilt in granulariteit, niet in uitkomst.** In beide engines loopt de caret door vraag
   en antwoorden van A en B en blijft hij nergens hangen; het aantal toetsaanslagen per overgang verschilt (afgebroken regels
   tellen anders; zie `results-nav-*.txt`). Schrijf geen test die een vast aantal pijltoetsen verwacht; test
   "object bereikt binnen N regels" en het uiteindelijke blok. Variant C geeft in beide engines hetzelfde: één toets op het object.
3. **Safari-specifiek (niet met Playwright te testen, wel bekend gedrag):** Safari slaat standaard knoppen over bij `Tab`
   (alleen tekstvelden en koppelingen), tenzij Instellingen › Geavanceerd "Druk op Tab om elk onderdeel op een webpagina te
   markeren" aanstaat, of met `Option+Tab`. *Mark correct* is in B dan voor een toetsenbordgebruiker zonder VoiceOver niet via
   `Tab` bereikbaar. VoiceOver-gebruikers varen op VO-toetsen. **Aanbeveling voor `vlak.md`:** elke objectactie krijgt een toets
   die niet van `Tab` afhangt: een sneltoets voor *Mark correct* vanuit de antwoordtekst (voorstel `Ctrl+Enter`, macOS `⌘↩`;
   in `keymap.ts` en Alt+Q), en de actie blijft in Properties › Correct answer. Idem *Add answer* en *Delete answer*.
4. **Muisklik op een knop in een object laat de focus op `body` (Chromium en WebKit gelijk).** Het prototype blokkeert
   `mousedown` op *Mark correct* (`preventDefault`, om de caret in de tekst te houden). Staat de focus dan niet al in het vel,
   dan is hij na de klik `body` (`pointer.js`). De klik zelf werkt (`aria-pressed` wisselt). Regel R8 hieronder.
5. **R1, R2, R3 en R5** zijn in Chromium gevonden (zonder de fixes viel de focus op `body`, ontbraken namen en verdween de vraag uit het
   model). WebKit is alleen met de gerepareerde code gedraaid en laat daarmee hetzelfde zien; het foute gedrag zonder de fixes is in WebKit niet apart gemeten.

## 2. Bouwregels die de spike afdwong (voor `vlak.md`)

- **R1. Elke node view met interactieve kinderen implementeert `update()`.** Zonder `update` bouwt ProseMirror de
  hele node view opnieuw op zodra een kind verandert. Het eerste prototype verloor zo de focus op *Mark correct* naar
  `body` bij het wisselen van het juiste antwoord. CI-regel: "focus nooit op body" na elke objectactie.
- **R2. Zet `aria-*` in de node view, of geef `ignoreMutation` voor attributen.** Een `aria-label` dat buiten de
  node view op het DOM-element wordt gezet, wordt door ProseMirror's MutationObserver teruggedraaid. In het prototype
  bleven objectnaam en knopnamen daardoor stil leeg: `axe` zag dat niet, de toegankelijkheidsboom wel. CI-regel:
  een test op de toegankelijkheidsboom (namen en rollen), niet alleen axe.
- **R3. Verplaats de focus van een object naar de tekst met `view.dom.focus()`, niet `view.focus()`.** Staat de DOM-focus al
  op een element in het vel, dan doet `view.focus()` niets en valt de focus op `body`.
- **R4. Toetsen uit knoppen in een node view bereiken de editor niet** (`stopEvent` moet voor knoppen `true` geven, anders
  verstoort ProseMirror hun gedrag). Dus doet Esc op *Mark correct* niets, tenzij de knop dat zelf afhandelt. Spreek af:
  Esc op een knop in een object selecteert het object; pijlen in de knop blijven aan de knop.
- **R5. Eigen parseregels moeten een hogere `priority` hebben dan die van StarterKit.** `p[data-prompt]` verloor van
  `paragraph`; de vraag werd een gewone alinea en de keuzes verdwenen uit het model, zonder foutmelding. Dit raakt
  plakken en XML-import: de conformance-tester moet een corpusstap hebben "model na parse = verwacht model".
- **R6. Eén `role=status` voor melding van selectie, verplaatsen, verwijderen en opslaan** en een `setTimeout` van ~30 ms
  tussen leegmaken en vullen, zodat dezelfde tekst twee keer achter elkaar toch wordt voorgelezen.
- **R8. Muisklik op een knop in een node view herstelt de focus in het vel** (`view.focus()` als de focus niet al in de editor staat; zie §1b, punt 4).
- **R7. Inline atomen kosten één extra toetsaanslag** (pijl selecteert eerst, volgende pijl gaat verder). Kondig dat aan
  ("Answer box, selected") en laat `Enter` op het atoom de eigenschappen openen.

## 3. Vergelijking en afweging

| Criterium | A: textbox | B: document + objectfocus | C: atoom + paneel |
|---|---|---|---|
| Past bij ADR 0019 ("vel niet als één role=textbox") | **nee** | ja | ja |
| Objectnaam en -rol hoorbaar zonder live-regio | alleen via live-regio | **ja** (focus op group) | **ja** (knop met volledige beschrijving) |
| Direct typen in antwoorden | ja | ja | nee, via paneel (twee stappen) |
| Risico "knoppen onder textbox verdwijnen in schermlezer" | **hoog** | laag (document is geen widget-rol) | geen (geen widgets in de editable) |
| Toetsenbordafspraken (Esc/Enter/Alt+Shift) | ja | ja | ja |
| Complexiteit en onderhoud (22 interacties) | middel | middel, per interactie een node view met `update()` | laag per object, maar elk object heeft een paneelformulier |
| Past bij Word-model ("bewerk op het vel") | ja | ja | gedeeltelijk |
| Geschikt voor grafische en samengestelde objecten | nee | zwak | **ja** |

**Advies**: B voor tekstgerichte objecten (choice, text-entry, extended text, feedback-, template- en rubricblokken),
C voor alles waar de inhoud geen lopende tekst is. Eén gedeeld toetsenbordmodel, zodat het gedrag voor de gebruiker
hetzelfde voelt, ook al verschilt de uitvoering.

## 4. Wat we niet weten (en waarom het ertoe doet)

1. **NVDA/JAWS in focusmodus op een contenteditable `role="document"`.** Beslist of de schermlezer bij pijltje-in-object de
   naam en roledescription van de groep noemt ("multiple choice question, answer B"). In contenteditable is dat historisch
   onbetrouwbaar. Mitigatie die al klaarstaat: de focus-op-object bij Esc (B), en als nodig een `selectionchange`-melding
   ("Entering: multiple choice question, answer B, 2 of 3") via `role=status`.
2. **Inline atoom `role="img"` versus `group`.** `img` leest als "graphic, Text entry box, correct answer oxygen" binnen de zin;
   `group` levert "answer box, group" bij binnenkomst maar kan de regel verbreken. De scripts hieronder meten dat.
3. **VoiceOver + Safari op contenteditable met `role="document"`.** VoiceOver behandelt contenteditable vaak als tekstveld
   en negeert rollen op het element. Er is geen manier om dat vooraf uit de DOM af te leiden.
4. **Browse- versus focusmodus-overgangen** bij Tab van de editor naar *Mark correct* en terug.
5. **Echt Safari en de Tauri-webviews** (WKWebView, WebKitGTK): Playwright-WebKit deelt de engine maar niet Safari's
   toetsenbordinstellingen en VoiceOver-koppeling (zie §1b, punt 3).

## 5. Scripts voor de opdrachtgever (NVDA en VoiceOver)

### Voorbereiding
- Bouw niets: open `docs/ontwerpen/02-item-documentvlak/schermlezer-spike/dist/index.html#a` (en `#b`, `#c`). Elke variant
  apart laden; tussen varianten het tabblad vernieuwen.
- **Windows**: NVDA met de spraakviewer aan (NVDA-menu › Tools › Speech Viewer), Chrome of Edge; herhaal in Firefox.
  JAWS optioneel.
- **macOS**: VoiceOver (⌘F5) met Safari; herhaal in Chrome.
- Noteer bij elke stap **wat er gezegd wordt (woordelijk)** en **in welke modus** NVDA staat (browse/focus; hoorbaar als
  tonen). Oordeel: **OK** (naam, rol en toestand begrijpelijk) / **twijfel** / **fout**.
- De melding onderin de pagina (`role=status`) heeft geen zichtbare tekst; de spraakviewer toont hem wel.

### Script S1 — varianten A en B (herhaal ze allebei)
| # | Doe | Verwacht (B) | Noteer |
|---|---|---|---|
| 1 | Tab naar het vel (focus op "Item text") | "Item text, document" (A: "Item text, edit, multi line") | modus, rolwoord |
| 2 | Lees de kop en alinea met ↓ en `NVDA+↓` | tekst wordt gelezen; kop als kop | wordt "Photosynthesis, heading level 2" gezegd? |
| 3 | Zet de cursor vóór het inline vak en druk → | "Text entry box, correct answer oxygen, graphic" (A: "answer box, group") | wordt het vak genoemd? valt de zin uit elkaar? |
| 4 | → nog één keer | cursor staat na het vak; geen stilte | extra toetsaanslag begrepen? |
| 5 | ↓ naar de choice-interactie | "multiple choice question, group, 3 answers, no correct answer yet" bij binnenkomst, daarna de vraag | **kernmeting**: hoort u de objectnaam? |
| 6 | ↓ door de antwoorden | "Answer A, group" gevolgd door de tekst, per antwoord | |
| 7 | `Esc` | B: "Multiple choice question, 3 answers…, group" (focus op object) en melding "Selected: …". A: alleen de melding | A en B verschillen hier |
| 8 | `Enter` | cursor in de vraag | |
| 9 | Tab | "Mark correct, answer A, toggle button, not pressed" | modus wisselt? |
| 10 | Tab, Tab, `Enter` op B | "Mark correct, answer B, toggle button, pressed" en "Answer marked." | wordt de toestand genoemd? |
| 11 | Terug in de vraag, `Esc`, daarna `Alt+Shift+↓` | "Moved to position 4 of 4." | hoorbaar? |
| 12 | `Alt+Shift+↑`, `Delete` | "Question deleted."; focus in het vel | focus niet verloren? |
| 13 | `Ctrl+Z` | object terug | |

### Script S2 — variant C
| # | Doe | Verwacht | Noteer |
|---|---|---|---|
| 1 | Tab naar het vel, ↓ naar het object | "Multiple choice question: Which gas do plants release?. 3 answers, none marked correct. Press Enter to edit., button" | is de beschrijving helder en niet te lang? |
| 2 | `Enter` | "Editing multiple choice question. Panel opened below the page." en focus in "Question, edit" | begrijpt u waar u bent? |
| 3 | Tab door de velden | labels "Answer A", "Answer B", "Answer C", "Correct answer, combo box" | |
| 4 | Kies in "Correct answer" een antwoord, `Esc` | "Question saved." en terug op de knop met bijgewerkte tekst "answer A correct" | |
| 5 | ↓ en ↑ om het object | eerst naar het object, dan weer in de tekst | |

### Script S3 — mode en toetsen
1. NVDA: in variant B, `NVDA+Spatie` (modus wisselen) op het vel. **Vraag:** blijft pijl-omlaag door de blokken lopen in beide modi?
2. NVDA browsemodus op de pagina buiten het vel: is *Mark correct* met `B` (knop-sprong) vindbaar zonder eerst in het vel te staan? (Is dat gewenst? Noteer.)
3. VoiceOver: `VO+Shift+↓` (in een groep komen) op het object in B; `VO+Shift+↑` eruit. **Vraag:** is het object een groep waar u in en uit kunt?
4. VoiceOver: leest `VO+A` het vel als geheel (lang)? Hoe lang duurt dat?
5. Toetsconflicten: komt `Esc` of `Alt+Shift+pijl` de schermlezer in de weg (bijv. NVDA-vergrootglas, VoiceOver-focus)? Noteer elke toets die niet aankomt.

### Beslisregel na de test
- Faalt **B stap 5** (objectnaam niet hoorbaar) maar werkt Esc-focus (stap 7): houd B, voeg de `selectionchange`-melding
  toe ("Entering: …"). Faalt ook stap 7: kies C voor dat objecttype.
- Faalt **B stap 3** met `img` (zin valt uit elkaar) maar werkt met `group` (A-gedrag): gebruik `group` voor inline atomen.
- Werkt **A beter dan B** in NVDA én VoiceOver (onverwacht): documenteer het, kies toch B/C zolang A niet in alle
  schermlezers de knoppen bereikbaar houdt (stap 9–10 in A).
- Werkt **C overal en B nergens** goed: nul inline bewerken; elk object als atoom + paneel, en pas het ontwerp van het vel aan
  (kantlijn blijft, de tabjes blijven; "Enter to edit" is dan de hoofdactie).

Resultaten per regel invullen: `script · stap · combinatie (NVDA+Chrome, VO+Safari, …) · gehoord · oordeel`. Stuur ze naar
toegankelijkheid; wij werken `vlak.md` en de testcases daarna bij.

## 6. Voor de CI (conformance-tester, `vlak.md`)

- Playwright-test op de toegankelijkheidsboom (CDP `Accessibility.getFullAXTree`): per objecttype namen en rollen (zie `run.js`).
- "Focus nooit op body" na: object selecteren, bewerken, verwijderen, verplaatsen, *Mark correct*, paneel sluiten.
- axe op alle toestanden van het vel (met en zonder Show-standen).
- Draai `run.js` voor `chromium` en `webkit` (lokaal en CI); de resultaten in §1 en §1b gelden voor beide engines.
- Test caretverloop op bereikbaarheid van het object, niet op een vast aantal pijltoetsen (§1b punt 2).
- Parse-test: model na parse van de voorbeeld-QTI gelijk aan het verwachte model (R5).
