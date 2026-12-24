# Applicatieschil — bouwspecificatie

Status: definitief volgens [ADR 0012](../../../besluiten/0012-applicatieschil.md) en
[ADR 0013](../../../besluiten/0013-opslaan-onvoltooid-werk.md). Prototype: [index.html](index.html).
Waar elke functie zit: [kaart.md](kaart.md). Stijl: `../../00-visuele-richtlijn/definitief/`.

Herzien na de toegankelijkheidsreview
([toegankelijkheid-review.md](../toegankelijkheid-review.md)). De punten B1–B5 en de
ontwerpkeuzes uit I1–I14 en K1–K10 zijn verwerkt. Gewijzigd: §1, §2, §3, §4, §6, §8, §10 en
§11; nieuw: §12 (reflow), §13 (slepen), §14 (instellingen).

Dit document is voor frontend-dev. **Moet** is een eis die getest wordt; **mag** is vrij.
UI-teksten staan hier in het Engels zoals ze in de app komen. In de code gaan ze altijd via
een i18n-sleutel; de voorgestelde sleutel staat erbij waar dat helpt.

## 1. Regio's en landmarks

```
┌ title bar (native; web: browser) ─────────────────────────────────────────────┐
│ Commands region: [skip links]                                                  │
│   menubar [File Edit View Insert Format Item Help]   search [Search commands…] │
│   toolbar [save undo redo | style B I U list | pic tbl eq | Insert question ▾ │
│            context group ········ | Check | Preview as student] (wraps)       │
│ document tabs [Start] [Item A ×] [Item B ×]                                   │
├ Package (nav) ┬ Document (main) ───────────────────────┬ Properties (aside) ──┤
│ filter        │ Page / Structure / XML / Preview       │ Properties|Item|Acc. │
│ tree          │                                        │ (Preview: Result)    │
│               ├ Problems (section, default closed) ────┤                      │
├───────────────┴────────────────────────────────────────┴──────────────────────┤
│ status bar: Item n of N · problems · save state · language · views · page zoom │
└───────────────────────────────────────────────────────────────────────────────┘
```

| Regio | Element en rol | Toegankelijke naam | F6-volgorde | Opmerking |
|---|---|---|---|---|
| Commands | `div role="region"` om skip-links, menubalk, zoekveld en werkbalk | "Commands" | 1 | Landmark. Bij F6 gaat de focus naar de laatst gebruikte werkbalkknop. |
| Skip-links | `a` "Skip to document", "Skip to package" | — | — | De eerste twee tabstops; alleen zichtbaar bij focus. Dekt 2.4.1 ook als F6 in een browser niet werkt. |
| Menubalk | `role="menubar"` met **alleen** menuitems (APG-menubar) | "Main menu" | in Commands | Op macOS (desktop) het native menu. |
| Opdrachten zoeken | `div role="search"` **naast** de menubalk (niet erin), met `input role="combobox"` + `ul role="listbox"` | "Search commands and settings" | in Commands | Een `menubar` mag geen zoekveld bevatten (axe `aria-required-children`). |
| Werkbalk | `role="toolbar"` | "Edit and insert" | in Commands | **Roving tabindex is verplicht**: één tabstop, `←/→`, `Home/End`. Een `select` houdt `↑/↓` zelf. Wrapt (§12). |
| Contextgroep | `role="group"` in de werkbalk | de objectnaam, bijvoorbeeld "Multiple choice" | in Commands | `min-width: 250px`, groeit mee (tekstspatiëring, 1.4.12). |
| Pakket | `nav` + verborgen `h2` "Package" | "Package" | 2 | Filterveld + `role="tree"`. In smalle vensters een lade (§12). |
| Documenttabs | `role="tablist"` | "Open documents" | 3 | APG-tabs (zie hieronder). |
| Document | `main` + verborgen `h2` "Document", daarin `div role="tabpanel"` (`aria-labelledby` = de actieve tab) | "Document" | 4 | Page: `article lang="<xml:lang van het item>"`; editorvelden zijn `role="textbox"`. |
| Problemen | `section` met `h2` "Problems" | "Problems" | 5 | Alleen in de ring als het paneel open is; F6 landt op de lijst, niet op de sluitknop. |
| Eigenschappen | `aside` + verborgen `h2` | "Properties" (in preview: "Result") | 6 | APG-tabs Properties / Item / Accessibility met een `tabpanel`. In smalle vensters een lade (§12). |
| Statusbalk | `footer` | "Status bar" | 7 | De opslagtekst is `role="status"`. Daarnaast één verborgen app-brede `role="status"` voor meldingen (§10). |

**F6-volgorde = DOM-volgorde = visuele volgorde.** `F6` loopt vooruit door de zichtbare
regio's, `Shift+F6` terug. Bij binnenkomst krijgt een regio de focus terug op het element dat
er het laatst focus had. Lukt dat niet, dan gaat de focus naar het eerste focusbare element.
Bij het document gaat de focus naar de laatste cursorpositie. Is een regio leeg, dan krijgt
hij zelf de focus (`tabindex="-1"`). Is een regio een gesloten lade (§12), dan opent F6 de
lade en gaat de focus erin; F6 verder sluit hem weer.

**Elke tablist volgt het APG-tabpatroon** (documenttabs, zijpaneel, en tabs in Structure en
dialogen):

- roving tabindex: alleen de actieve tab heeft `tabindex="0"`;
- `←/→` (met omslaan) en `Home/End`;
- automatische activering, omdat er niets te laden valt;
- elke tab heeft `aria-controls`;
- het paneel is `role="tabpanel"` met `aria-labelledby`, en `tabindex="0"` als de inhoud niet
  met een focusbaar element begint.

Specifiek voor de documenttabs:

- de tab draagt alleen de titel: `aria-label="Untitled item, unsaved changes"`;
- de sluitknop staat **naast** de tab (in een wrapper met `role="presentation"`), niet erin.
  Hij is alleen voor de muis (`tabindex="-1"`, `aria-hidden="true"`). Met het toetsenbord
  sluit je met `Delete` op de tab, via het contextmenu van de tab (`Shift+F10` of de menutoets
  › *Close tab*) of met *File › Close document*.

**Koppen:** elk paneel heeft een `h2`, desnoods visueel verborgen. Zo werkt `H` in de
browsemodus van een schermlezer.

## 2. Focusbeheer

**Regel: na geen enkele actie staat de focus op `body`.** Voor elk scenario hieronder is er
een Playwright-test die `document.activeElement !== document.body` controleert.

De editor houdt per documenttab een **cursorgeheugen** bij: het id van het bewerkbare veld
en de offset. Dat geheugen wordt synchroon bijgewerkt bij `focusin` en `keydown`, en
daarnaast bij `selectionchange`. Alleen `selectionchange` is niet genoeg: dat event komt
asynchroon en loopt achter bij snelle toetscombinaties.

| Actie | Focus daarna |
|---|---|
| App geladen of herstart | Eerste tegel op Start (*Item*). Op het web pas na de eerste interactie, zodat de adresbalk niet wordt overgenomen. |
| Nieuw item (tegel, `Ctrl+N`, menu) | Alinea op de pagina |
| Nieuw item via tegel *Multiple choice* | De vraag (prompt) van de nieuwe meerkeuzevraag |
| Meerkeuze invoegen (rij "How should students answer?", werkbalk, menu, sneltoets) | De vraag (prompt) |
| *Mark correct* (Enter of klik) | Dezelfde knop. Hij blijft "Mark correct" heten, krijgt een vinkje en `aria-pressed="true"` (§10, naam). |
| *Mark correct* in de contextgroep | Blijft in de contextgroep (bij muis: blijft in het antwoord) |
| *Add answer* | Het nieuwe, lege antwoord |
| `F8` / `Shift+F8` / klik op een probleem | Wat het probleem oplost: *Mark correct* van antwoord A, het lege antwoord, of het veld in Properties. Dat element krijgt `aria-describedby` naar de probleemtekst, en de melding gaat ~150 ms later naar de status (§10). |
| `Alt+↑` / `Alt+↓` in een antwoord (macOS `⌥↑/⌥↓`) | Het verplaatste antwoord, op de nieuwe plek; melding "Answer moved to position 1 of 3." |
| `↓` of `→` aan het einde van een veld, `↑` of `←` aan het begin | Het volgende of vorige bewerkbare veld op de pagina (itemtekst → vraag → antwoord A → …). De cursor komt aan het begin (vooruit) of het einde (terug). `Tab` blijft van object naar object gaan. |
| Lade openen (werkbalkknop *Package* / *Properties* of F6, §12) | Eerste element in de lade |
| `Esc` in een lade | Lade dicht, focus op de knop die hem opende (of terug naar waar F6 vandaan kwam) |
| Tab in het zijpaneel (`←/→`) | De nieuwe tab; het paneel wisselt mee |
| Keuze in *Properties › Correct answer* | Blijft in dat veld |
| Preview openen | Eerste antwoordoptie (radio), of anders *Back to editing* |
| `Esc` / *Back to editing* / `Ctrl+F2` uit de preview | Cursorgeheugen: hetzelfde veld, dezelfde offset |
| Weergave Structure | Het geselecteerde knooppunt in de boom |
| Weergave XML | Het XML-vlak (`tabindex="0"`, alleen-lezen) |
| Terug naar Page | Cursorgeheugen |
| Menu-item uitvoeren / `Esc` uit de menubalk | Het element dat focus had vóór het menu. Bestaat dat niet meer: cursorgeheugen, dan het eerste element van het document. |
| `Esc` in een submenu | Het bovenliggende menu-item; nog een `Esc` sluit het menu en zet de focus op de menutitel |
| Opdrachten zoeken: `Enter` op een treffer | Doel van de treffer: het veld (*Maximum answers*), het structuurknooppunt, of het element dat de opdracht opent |
| Opdrachten zoeken: `Esc` | Terug naar waar je was |
| Dialoog openen | Het eerste tekstveld (tekst geselecteerd), anders de standaardknop, of een element met `autofocus` |
| Dialoog sluiten (elke knop, `Esc`) | Het element dat de dialoog opende. Bestaat dat niet meer (bijvoorbeeld na opslaan, wanneer de pagina opnieuw is getekend): cursorgeheugen. |
| Opslaan / downloaden voltooid | Cursorgeheugen |
| Documenttab sluiten | De tab die overblijft (cursorgeheugen), anders de eerste tegel op Start |
| Infobalk *Got it* | Cursorgeheugen |
| Problems-paneel sluiten (×) | Cursorgeheugen |
| Herstart na crash | Eerste knop op Start (*Open recovered version* staat bovenaan in de rechterkolom) |
| Item openen vanuit de pakketboom | De pagina van dat item |

Dialogen houden de focus vast (`Tab` / `Shift+Tab` blijft binnen de dialoog). Ze hebben
`aria-modal="true"`, `aria-describedby` naar de uitlegzin, en de rest van het venster is
`inert` zolang de dialoog open is. `Enter` in een tekstveld activeert de standaardknop.
Gebruik `<dialog>` met `showModal()` of gelijkwaardig.

Velden op de pagina hebben een naam met hun plek: "Answer B", en de `li` heeft
`aria-setsize` en `aria-posinset`. Een schermlezer hoort dan "Answer B, edit, 2 of 3".

## 3. Toetsbindingen

### 3.1 Eén tabel

Alle sneltoetsen staan in één tabel (`keymap.ts`), per commando-id:

```ts
{ id: 'file.save', i18n: 'menu.file.save',
  win: 'Ctrl+S', linux: 'Ctrl+S', mac: '⌘S',
  webWin?: string, webMac?: string }   // '' = geen sneltoets in de webversie
```

Wat er uit die tabel wordt gegenereerd:

- de menulabels (rechts in het menu-item);
- de tooltips ("Save (Ctrl+S)");
- `aria-keyshortcuts`;
- *Help › Keyboard shortcuts*;
- de afhandeling van `keydown`.

Een sneltoets die alleen in een label staat, bestaat niet. **Bij het starten (en in een
unit-test) controleert de tabel zichzelf tegen de verbodenlijst (§3.3).** Een overtreding
geeft een fout in de build.

Matchen gebeurt op **`event.code`** voor letters en cijfers (fysieke toets), niet op
`event.key`. Zo werken bindingen ook op AZERTY, QWERTZ en Dvorak. Uitzondering zijn de
symbooltoetsen (`=`, `,`, `?`) en de pijltjes: die matchen op `event.key`.

Labels: waar `navigator.keyboard.getLayoutMap()` bestaat (Chromium), toont het label de
toets zoals hij op de indeling van de gebruiker staat; anders de tekst uit de tabel.

**AltGr-regel (moet, B5).** Er is één matcher in `keymap.ts`, en elke handler gebruikt die:

- Een binding met **Alt** matcht alleen als
  `e.altKey && !e.ctrlKey && !e.metaKey && !e.getModifierState('AltGraph')`.
- Een binding met **Ctrl** matcht nooit als `e.altKey` ook waar is (Windows meldt AltGr als
  Ctrl+Alt).
- Dat geldt ook voor de mnemonics (`Alt+letter`), `Alt+Q`, `Alt+=` en `Alt+↑/↓`.

Tests:

- unit-tests met gesimuleerde AltGr-events (`ctrlKey+altKey`, `key='@'`, `'€'`, `'ę'`) voor
  de indelingen DE, PL, ES en FR;
- een e2e-test die `@` typt in het zoekveld en in het naamveld van *Save*.

De opdrachten met een F-toets vragen op macOS `fn`, behalve als de gebruiker "F1, F2 enz.
als standaardfunctietoetsen" aan heeft staan. Daarom heeft elke opdracht met een F-toets ook
een menu-item, is hij vindbaar via *Search*, en hebben de twee meest gebruikte er op macOS
een F-vrije binding bij (§3.2). *Help › Keyboard shortcuts* vermeldt dat, en ook dat
NVDA, JAWS en Orca Insert of CapsLock als modifier gebruiken en dat geen binding hier die
gebruikt.

### 3.2 Bindingen

`web` = de webbuild (Windows/Linux-labels; macOS-labels tussen haakjes). Een `—` betekent:
geen sneltoets, alleen via menu, werkbalk of zoeken.

| Commando | Windows | Linux | macOS | Web | Waarom zo |
|---|---|---|---|---|---|
| New item | Ctrl+N | Ctrl+N | ⌘N | — | De browser reserveert Ctrl+N (nieuw venster). |
| Open… | Ctrl+O | Ctrl+O | ⌘O | Ctrl+O (⌘O) | Webpagina's mogen dit afvangen (Google Docs doet het ook). |
| Save / Download package | Ctrl+S | Ctrl+S | ⌘S | Ctrl+S (⌘S) | |
| Save as… | Ctrl+Shift+S | Ctrl+Shift+S | ⇧⌘S | — | Het web heeft geen "save as" anders dan via het menu. |
| Close document | Ctrl+W | Ctrl+W | ⌘W | — | Browser-gereserveerd (tab sluiten). |
| Exit / Quit | Alt+F4 | Ctrl+Q | ⌘Q | — | |
| Undo / Redo | Ctrl+Z / Ctrl+Y | Ctrl+Z / Ctrl+Shift+Z | ⌘Z / ⇧⌘Z | idem per OS | |
| Find and replace | Ctrl+F | Ctrl+F | ⌘F | Ctrl+F (⌘F) | Wordt afgevangen in het document; buiten het document blijft de browserzoekfunctie werken. |
| Settings | Ctrl+, | Ctrl+, | ⌘, | Ctrl+, (⌘,) | |
| View Page / Structure / XML | Ctrl+Shift+1/2/3 | Ctrl+Shift+1/2/3 | ⌥⌘1/2/3 | idem | Geen Ctrl+Alt+cijfer (AltGr: ¹²³). ⇧⌘3/4 is op macOS een schermafbeelding. |
| Preview as student | Ctrl+F2 | Ctrl+F2 | ⌥⌘4 | idem | Ctrl+F2 is het afdrukvoorbeeld van Word. Op macOS zijn F-toetsen standaard mediatoetsen. |
| Back to editing (in preview) | Esc | Esc | Esc | Esc | |
| Next / previous region | F6 / Shift+F6 | F6 / Shift+F6 | F6 / ⇧F6, **en ⌥⌘6** | idem, **verifiëren** | In de browser verplaatst F6 de focus naar de adresbalk (§3.4). ⌥⌘6 omdat F-toetsen op een Mac `fn` vragen. |
| Menubalk | Alt (loslaten), F10 | Alt, F10 | (native) | Alt, F10 — **verifiëren** | |
| Menu openen | Alt+letter | Alt+letter | — | Alt+letter — **verifiëren** | Mnemonics: File F, Edit E, View V, Insert I, Format O, Item T, Help H. Matchen op `event.code`. |
| Search commands and settings | Alt+Q | Alt+Q | Help › Search (native) | Alt+Q (**⌘K**) | Word: "Tell me". Alt+Q is geen mnemonic. Op een Mac typt ⌥Q een teken, en ⌃⌥ is de VoiceOver-modifier; daarom ⌘K op het web (besloten, zoals in Slack en GitHub). |
| Insert multiple choice | Ctrl+Shift+M | Ctrl+Shift+M | ⇧⌘M | — | Op het web: Chrome-profielwisselaar, Firefox responsive design mode. Alternatief: Alt+I, Q, Enter. |
| Insert equation | Alt+= | Alt+= | ⌃= | idem | Zoals in Word. |
| Bold / Italic / Underline | Ctrl+B/I/U | Ctrl+B/I/U | ⌘B/I/U | idem | Ctrl+U (bron bekijken) mag op het web worden afgevangen. |
| Check item | F7 | F7 | F7, **en ⌥⌘7** | F7 — **verifiëren** | Zoals de spellingcontrole van Word. In de browser schakelt F7 caret browsing (§3.4). |
| Next / previous problem | F8 / Shift+F8 | F8 / Shift+F8 | F8 / ⇧F8 | idem | |
| Help | F1 | F1 | ⌘? | F1 | |
| Move answer / section / item up, down | Alt+↑ / Alt+↓ | Alt+↑ / Alt+↓ | ⌥↑ / ⌥↓ | idem | Niet-sleepalternatief (§13). Botst niet met Alt+←/→ (browser terug/vooruit). |
| Interface size larger / smaller / reset | Ctrl+= / Ctrl+- / Ctrl+0 | idem | ⌘= / ⌘- / ⌘0 | — (browserzoom) | Alleen desktop. Op het web blijft dit de zoom van de browser (§14). |
| Context menu of a tab, row or object | Shift+F10, menutoets | idem | ⌃-klik | idem | Platformconventie |

### 3.3 Verbodenlijst (gecontroleerd door de tabel zelf)

| Patroon | Platform | Reden |
|---|---|---|
| `Ctrl+Alt+*` (alle letters, cijfers en tekens) | Windows, Linux (ook web) | Ctrl+Alt is AltGr. Op US-International, Duits, Frans en Pools levert het tekens op (Ctrl+Alt+N = ñ, Ctrl+Alt+C = ©, Ctrl+Alt+1 = ¹). |
| `AltGr+*` | Windows, Linux | Typt tekens. |
| `Ctrl+Shift+Q`, `⇧⌘Q` | alle | Firefox: browser afsluiten (niet af te vangen). macOS: uitloggen. |
| `⌥+letter` of `⌥+cijfer` zonder ⌘/⌃ | macOS | Typt tekens (å, ∑, …). |
| `⌘Space`, `⌃Space`, `⌘Tab`, `` ⌘` ``, `⌘H`, `⌘M`, `⇧⌘3/4/5` | macOS | Systeem: Spotlight, invoerbron, wisselen, verbergen, minimaliseren, schermafbeelding. |
| `Win+*`, `Alt+Tab`, `Alt+Space`, `Ctrl+Esc`, `Ctrl+Shift+Esc`, `Alt+Shift` (los), `Ctrl+Shift` (los) | Windows | Systeem, venstermenu, wisselen van toetsenbordindeling. |
| `Super+*`, `Ctrl+Alt+T`, `Ctrl+Alt+pijl` | Linux (GNOME/KDE) | Systeem, terminal, werkruimtes. Valt ook al onder Ctrl+Alt. |
| `Ctrl+Space`, `Shift+Space`, `Ctrl+Shift+Space` | alle | Wisselen van invoermethode (IME, CJK) en een vaste spatie in tekst. |
| `Insert+*`, `CapsLock+*` | alle | Modifier van NVDA, JAWS, Orca en (CapsLock) VoiceOver |
| `⌃⌥+*` | macOS (ook web) | VoiceOver-modifier (Control+Option); de toets bereikt de pagina niet als VoiceOver aan staat |
| `⌃⌥⌘+*`, `⌥⌘8`, `⌥⌘F5` | macOS | Zoom en toegankelijkheidssnelkoppelingen van macOS |
| `Ctrl+N`, `Ctrl+Shift+N`, `Ctrl+T`, `Ctrl+Shift+T`, `Ctrl+W`, `Ctrl+Shift+W`, `Ctrl+Tab`, `Ctrl+Shift+Tab` (en de ⌘-varianten) | web | Gereserveerd door Chromium; een pagina krijgt ze niet. |
| `F5`, `Ctrl+R`, `Ctrl+Shift+R`, `Ctrl+F5`, `F11`, `F12`, `Ctrl+Shift+I/J/C`, `Ctrl+L`, `Alt+D`, `Alt+Home`, `Alt+←/→`, `Ctrl+1…9`, `Ctrl+PageUp/PageDown` | web | Herladen, volledig scherm, ontwikkelaarstools, adresbalk, terug/vooruit, tabbladen. Sommige zijn af te vangen, maar gebruikers verwachten het browsergedrag. |
| `Ctrl+Shift+M`, `Ctrl+Shift+S`, `Ctrl+D`, `Ctrl+H`, `Ctrl+J`, `Ctrl+P`, `Ctrl+Shift+B`, `Ctrl+Shift+Delete`, `Ctrl+Shift+O` | web | Profielwisselaar en responsive mode, schermafbeelding (Firefox), bladwijzer, geschiedenis, downloads, afdrukken, bladwijzerbalk, wissen. Alleen gebruiken als de desktopbinding hetzelfde doet en het web een alternatief heeft. In de tabel staan ze daarom op `''` in de webkolom. |

### 3.4 Te verifiëren in CI (browserbotsingen)

Deze bindingen zijn gekozen, maar het browsergedrag is per browser niet 100 % zeker. CI krijgt
per browser (Chromium, Firefox, WebKit) een Playwright-test "toets komt bij de pagina aan en
`preventDefault` houdt het browsergedrag tegen". Faalt die test, dan krijgt de binding in de
tabel `webWin`/`webMac` = `''`. De opdracht blijft dan bereikbaar via menu, werkbalk en zoeken.

| Toets | Browserfunctie | Terugval |
|---|---|---|
| F6 / Shift+F6 | Focus naar de adresbalk of browserpanelen | *View › Next region* + Tab |
| F7 | Caret browsing aan/uit (Chrome en Firefox, met een dialoog) | Werkbalk *Check* |
| F10, Alt (los) | Firefox: menubalk tonen | Muis, of Alt+Q en dan de opdracht zoeken |
| Alt+F, Alt+E, … | Windows: browsermenu (Chrome: Alt+F/Alt+E openen het Chrome-menu) | Alt+Q |
| Ctrl+F2 | Geen bekende botsing | — |
| Ctrl+Shift+1/2/3 | Geen bekende botsing; op Windows kan Ctrl+Shift+cijfer als sneltoets voor de toetsenbordindeling zijn ingesteld (standaard uit) | Statusbalkknoppen |

## 4. Menu-inhoud

Menu's volgen de APG-menubar:

- **Markup:** `li role="none"` > `button role="menuitem"` en, bij een submenu,
  `ul role="menu"` ernaast. De naam van een item met een submenu groeit niet mee met de
  inhoud van dat submenu.
- **Submenu's** zijn echte submenu's (`aria-haspopup="menu"`, `→` opent, `←`/`Esc` sluit).
  Er staan geen hints naast het label; dat gaf de overlap uit de jury.
- **Uitgeschakelde items blijven focusbaar** met `aria-disabled="true"` (APG-aanbeveling) en
  worden **niet** overgeslagen. Een schermlezer hoort dan dat *Redo* bestaat maar nu niet
  kan. `Enter` op zo'n item meldt "<item>: unavailable." Dit vervangt de oude regel
  "worden overgeslagen".
- **Type-ahead:** een letter springt naar het volgende item dat met die letter begint.
- **Sneltoetsen:** het sneltoetslabel is `aria-hidden="true"`; de toets staat in
  `aria-keyshortcuts` op het item, zodat hij niet dubbel wordt voorgelezen.

**macOS (desktop):**

- Het app-menu *QTI Editor* bevat About, Settings… (⌘,), Services, Hide, Quit (⌘Q).
- *Window* bevat Minimize, Zoom, New window en de geopende vensters.
- *Edit* heeft dan geen *Settings*. *Help* heeft geen *About* en heeft een systeemzoekveld.

| Menu | Items (`›` = submenu, `—` = scheidingslijn) |
|---|---|
| **File** | New › (Item · Multiple choice question · Stimulus · Test · Empty package) · Open… / Open file or package… (Firefox/Safari) · Open package folder… (niet in Firefox/Safari) · Open recent › · — · Save / Download package (.zip) · Save as… (niet in Firefox/Safari) · Export for delivery… · Export › (Package as .zip… · This item as .xml…) · Import into package › (Items, stimuli or media… · QTI 2.x package (later), uitgeschakeld) · — · Package properties… · Check package · — · Close document · New window (desktop) · Exit (Windows/Linux, desktop) |
| **Edit** | Undo · Redo · — · Cut · Copy · Paste · Paste as plain text · — · Find and replace… · Edit XML of selection… · — · Settings… |
| **View** | Page · Structure · XML · Preview as student · — · Panels › (Package · Properties · Problems · Outline) · Next region · Show QTI names (vinkje) · Theme › (Same as system · Light · Dark) |
| **Insert** | Picture… · Table… · Equation · Audio or video… · Link… · Glossary term… · — · Question › (Multiple choice · Short answer · Long answer · Dropdown in text · Put in order · Match pairs · — · All question types…) · Feedback › (Inline feedback · Feedback block · Feedback after answering) · Instructions for a role… · Template content › (Template block · Template inline · Printed variable) · — · Shared stimulus… · Tool for students › (Calculator · Ruler · Protractor · Other material…) |
| **Format** | Bold · Italic · Underline · Subscript · Superscript · — · Paragraph style › (Normal text · Heading · Bulleted list · Numbered list) · Language of selection… · — · Style classes… · Speech › (Pronounce as… · Pause · Emphasis) · Screen-reader label… |
| **Item** (bij een toets: **Test**, zie kaart.md) | Check item · Next problem · — · Scoring… · Feedback… · Accessibility… · — · Item settings… · Metadata… · Mark as not finished (draft) · — · Advanced › (Variables · Response processing · Template processing · Stylesheets · Catalog · Companion materials) |
| **Help** | QTI Editor help · Search commands and settings… · Keyboard shortcuts · QTI 3 specification (web) · — · About QTI Editor |

**Werkbalk** (vast, van links naar rechts):

1. Save of Download (het icoon wisselt mee)
2. Undo, Redo
3. Paragraph style, Bold, Italic, Underline, Bulleted list
4. Picture, Table, Equation
5. *Insert question ▾* (dezelfde items als *Insert › Question*)
6. de **contextgroep**
7. (ruimte)
8. *Check*, *Preview as student*

Knoppen met een label hebben een rand; geen enkele werkbalkknop is gevuld. In smalle vensters
staan er ook de knoppen *Package* (vooraan) en *Properties* (achteraan); die openen de lades
(§12). De werkbalk wrapt; onder 700 px gaan de minder gebruikte knoppen in een *More ▾*-menu
(§12).

**Tooltips** zijn één component, geen native `title`:

- `role="tooltip"` met `aria-describedby` op de knop;
- verschijnt na 500 ms hover én direct bij focus;
- `Esc` sluit hem zonder de focus te verplaatsen;
- blijft staan zolang de muis erop staat, en verdwijnt bij weggaan (WCAG 1.4.13);
- toont naam, sneltoets en, met *Show QTI names*, de QTI-naam.

**Contextgroep** (vaste plek, `min-width: 250px`, groeit mee; zonder selectie leeg):

| Selectie | Inhoud |
|---|---|
| Meerkeuzevraag | "Multiple choice" · *Mark correct* (toggle, voor het antwoord waarin de cursor staat) · *Add answer* · *Move answer up* / *Move answer down* (↑/↓, `Alt+↑/↓`) |
| Andere objecten | Hun eigen 1–2 hoofdacties, bepaald in stap 2 en 3 |

De knoppen onderscheppen `mousedown`, zodat de cursor in de tekst blijft.

## 5. Weergaven

| Weergave | Inhoud | Rechterpaneel | Werkbalk |
|---|---|---|---|
| **Page** | WYSIWYG-vel (`article`); objecten met tabje en vlag | Properties (volgt de selectie; kruimelpad) | Alles actief |
| **Structure** | Boom van alle onderdelen van `qti-assessment-item`, ook lege ("— none" + *Add…*); onbekende maar geldige onderdelen als "Kept as is" | Properties van het knooppunt | Alleen *Preview* actief |
| **XML** | Alleen-lezen, met syntaxkleuring; de selectie wordt gemarkeerd; *Copy*. Bewerken alleen via *Edit › Edit XML of selection…* (gevalideerd) | Properties van het element | Alleen *Preview* actief |
| **Preview** | Kandidaatweergave via de renderer; balk met *Start again* en *Back to editing* | **Result**: Answer given (`RESPONSE`), Score (`SCORE`), Maximum (`MAXSCORE`), Completion (`completionStatus`) + *How this score was worked out* | Alleen *Preview* actief (`aria-pressed`) |

Er is één undo-geschiedenis over alle weergaven (ADR 0002 §5). Regel-editors (response,
template en outcome processing) openen als **eigen documenttab** (ADR 0012).

## 6. Statusbalk

Van links naar rechts:

1. **Positie**
   - "Item 3 of 128"
   - "No document"
2. **Problemen** (knoppen; een klik gaat naar het eerste probleem van die soort)
   - "1 error" / "2 errors" (achthoek); naam "1 error, go to first"
   - "1 warning" / "3 warnings" (driehoek); naam "… , go to first"
   - "2 accessibility tips" (eigen icoon, §10); nooit blokkerend
   - "No problems" (vinkje)
3. **Opslagstatus** (`role="status"`, zie tabel)
4. **Taal** van het item ("English (UK)")
5. **Weergaveknoppen** Page · Structure · XML · Preview (`aria-pressed`; groep "Document view")
6. **Page zoom 100 %**: opent een menu met stappen (50–200 %), geen sleepregelaar. Het schaalt
   alleen de pagina; de interfacegrootte is een instelling (§14).

De statusbalk wrapt naar twee regels als het venster smal is (§12). Teller en opslagtekst
blijven altijd zichtbaar.

Opslagstatus:

| Omgeving | Situatie | Tekst | i18n-sleutel |
|---|---|---|---|
| Desktop, Chromium | Nieuw pakket | Not saved yet | `status.save.never` |
| | Opgeslagen | Saved 14:02 | `status.save.saved` |
| | Wijzigingen | Unsaved changes · kept for recovery | `status.save.dirty` |
| | Wijzigingen alleen in een andere tab van het pakket (de eigen tab heeft geen stip) | Saved · other tabs have changes | `status.save.otherTabs` |
| | Opgeslagen, maar een tussentoestand is nog niet geldig (ADR 0013) | Saved 14:02 · 1 change not saved: scoring rule is incomplete | `status.save.partial` |
| Firefox/Safari | Nooit gedownload | Kept in this browser · not downloaded yet · *Download .zip* | `status.kept.never` |
| | Net gedownload | Kept in this browser · downloaded 14:03, no changes since | `status.kept.clean` |
| | Wijzigingen | Kept in this browser · 3 changes since last download (14:03) · *Download .zip* | `status.kept.dirty` |

**Wat telt als een wijziging** (voor de teller): één undo-stap. Een reeks tekens in hetzelfde
veld is één wijziging; een nieuw veld, object of eigenschap telt als een nieuwe. Toetsaanslagen
tellen dus niet.

## 7. Opslaan en herstel per omgeving

Algemeen:

- **Save wordt nooit geblokkeerd en schrijft altijd XSD-geldige QTI** (ADR 0013).
- Problemen worden bij het openen opnieuw berekend.
- Fouten blokkeren alleen *Export for delivery* en *Check package*.

| | Desktop (Tauri) | Web Chromium (File System Access) | Web Firefox/Safari |
|---|---|---|---|
| **Opdracht** | File › Save | File › Save | File › **Download package (.zip)**, met downloadicoon in de werkbalk |
| **Eerste keer** | Dialoog *Save package*: Name, Where, **Save as**: Package (.zip) / Package folder / Single item (.xml; alleen bij 1 item), elk met één regel uitleg. Daarna de native dialoog. `Enter` = Save. | Dezelfde keuzedialoog (zonder Where), daarna `showSaveFilePicker` of `showDirectoryPicker`. | Dialoog *Download your package* met twee punten uitleg; File name; voorbeeld van de downloadnaam; "Don't explain this again on this computer" (standaard aan). |
| **Daarna** | `Ctrl+S` schrijft terug | `Ctrl+S` schrijft terug via de handle (met een toestemmingsprompt als de browser die vraagt) | `Ctrl+S` downloadt direct |
| **Bestandsnaam** | Wat de gebruiker koos | Idem | `<naam> YYYY-MM-DD HHMM.zip` |
| **Vaste melding** | — | — | Infobalk boven het document: "This browser cannot save back to your files. Your work is kept in this browser; Download package saves a .zip copy." [*Got it*]. Na *Got it* blijft hij weg op deze computer. |
| **Automatisch bewaren** | Herstelkopie in app-data: 500 ms na de eerste wijziging, daarna elke 5 s, en bij blur en herladen | OPFS/IndexedDB, idem | OPFS/IndexedDB, idem. Dit is ook de "Kept in this browser"-kopie. |
| **Sluiten met wijzigingen** | *Save changes?* — Save · Don't save · Cancel (volgorde per OS) | Idem, plus `beforeunload` | *Download before closing?* — "N changes since your last download. If you close, your work stays kept in this browser." · **Download…** · Close, keep in browser · Cancel. Plus `beforeunload`. |
| **Na een crash of een gesloten tab** | Start: blok "Recovered: <titel>" — The editor closed unexpectedly… · *Open recovered version* · *Discard* | Idem | Start: lijst "Kept in this browser" (naam + "Last change 14:05 · newer than your last download"), met de uitleg dat dit niet de map Downloads is |
| **Recent** | Paden | File-handles in IndexedDB (met een toestemmingsprompt bij heropenen) | "Kept in this browser" |
| **Tussentoestand ongeldig** | Save schrijft de laatste geldige versie; de statusbalk meldt het (`status.save.partial`); de tussentoestand blijft in de herstelopslag | Idem | Idem bij downloaden |

**Knopvolgorde in dialogen:**

| Platform | Volgorde |
|---|---|
| Windows | Standaardknop eerst, rechts uitgelijnd: [Save] [Don't save] [Cancel] |
| macOS en GNOME | Destructieve keuze links; Cancel en de standaardknop rechts, met de standaardknop als laatste |

### 7.1 Aanvulling: herstel zoals Word, en waar de dialoog begint (2026-12-19)

Gevonden in rooktest 2 op de desktop (844930b).

**Wanneer de herstelkopie wordt geschreven.**
- De eerste wijziging na een bewaarde of herstelde stand staat na 500 ms in de kopie.
- Daarna hooguit 5 s na de eerste wijziging die er nog niet in staat, ook als de auteur doortypt.
  Vaker wordt de schijf niet beschreven. Een doorlopende reeks toetsaanslagen is één stap voor
  Ongedaan maken, maar de kopie volgt de tekst.
- Ook bij blur, een verborgen tab en `beforeunload`.
- De statusbalk zegt "kept for recovery" pas als er een kopie is; tot dan "Unsaved changes".

**Het pakket komt terug zoals het was.**
- *Open recovered version* opent het pakket met dezelfde tabs als bij de crash, in dezelfde
  volgorde. De tab die vooraan stond, staat weer vooraan. Zo doet Word dat ook.
- De herstelkopie bewaart daarvoor per pakket de lijst open tabs en de actieve tab. Een tab wordt
  bewaard als het pad in het pakket. De paklijst en het pakketblad krijgen een vaste naam.
- De andere weergaven van een vraag (structuur, XML, scoring, preview) horen bij de tab van die
  vraag. Na herstel opent die tab op de pagina.
- Een tab openen, sluiten of wisselen telt niet als wijziging. Heeft het pakket onveranderd werk,
  dan schrijft het de kopie wel binnen 5 s opnieuw. Zonder onveranderd werk is er geen kopie, en
  dus ook niets te herstellen.
- Een tab waarvan het bestand niet meer in het pakket staat, blijft weg.
- Een kopie van vóór deze aanvulling kent geen tabs. Die opent zoals een pakket altijd opent: de
  paklijst als er iets te bekijken is, anders de enige vraag of de boom.
- Een losse vraag of een losse toets had al maar één tab en opent zoals voorheen.

**De dialogen beginnen in de map van het pakket.**
- *Export for delivery…* en *Save as…* openen in de map waar het bestand van het pakket staat. Bij
  een pakketmap is dat de map erboven. Een nieuw pakket heeft nog geen map en volgt het
  besturingssysteem.
- Op het web start de picker bij het bestand van het pakket (`startIn`). Bij een pakketmap gebeurt
  dat niet: de picker zou dan ín het pakket beginnen, en daar hoort een nieuw bestand niet.

**Wat een gecrasht venster achterlaat, wordt opgeruimd.**
- Het hartslagbestand van een gecrasht venster wordt opgeruimd zodra een volgende start het herstel
  aanbiedt.
- Een ontbrekend hartslagbestand betekent net als een verlopen bestand: dat venster leeft niet
  meer. Daardoor blijven zijn kopieën en XML-concepten aangeboden.
- Een venster dat alleen sliep, schrijft het bestand bij zijn volgende hartslag opnieuw.

## 8. Eerste gebruik en lege staten

- **Start** is een documenttab (geen modale wizard) met twee kolommen.
  - *New*: zes tegels met een schematische schets (Item, **Multiple choice**, Short answer,
    Test, Stimulus, Empty package).
  - *Open*.
  - Rechts: herstelblokken, *Kept in this browser* (Firefox/Safari), *Recent* en bij de
    eerste start de alinea "Good to know".
- **Een lege pagina** toont de plaatshouder "Type your question text here." en daaronder de
  rij **"How should students answer?"** met Multiple choice · Short answer · Put in order ·
  Match pairs · All question types…. De rij verdwijnt zodra er een vraag is.
- **Een nieuwe meerkeuzevraag** heeft drie lege antwoorden en geen kop-plaatshouder.
  - Lege antwoorden en een lege prompt tellen pas als probleem als de focus het object heeft
    verlaten.
  - "No correct answer" telt meteen (1 waarschuwing), omdat dat de volgende stap aanwijst.
  - *Mark correct* staat zichtbaar op elke keuze zolang er geen juist antwoord is. Daarna
    verschijnt de knop alleen bij hover of focus van de rij.
- **Een leeg paneel** bevat één regel tekst ("Nothing open.", "No problems in this item.").
  Geen illustraties.
- **Preview met lege antwoorden** toont "(empty answer)" als label van de radio, zodat er
  geen naamloze opties zijn.

## 9. Pakketpaneel

- Kop: de pakketnaam met `+` (*New in this package*). Daaronder de opslagplek, het filterveld
  en de boom.
- De boom (`role="tree"`) bevat:
  - Items, gegroepeerd per map (de map uit het manifest-pad), met tellers;
  - Stimuli, Tests, Media en Package properties.
- **Filter**:
  - zoekt in titel en map; de treffers worden gemarkeerd (`<mark>`);
  - de teller toont "16 of 128";
  - `Esc` maakt het filter leeg;
  - `↓` gaat naar de eerste treffer;
  - een letter typen terwijl de boom de focus heeft, gaat naar het filter.
- Bij heel grote pakketten (> 500 rijen) moet de boom gevirtualiseerd worden, met
  `aria-setsize` en `aria-posinset`.
- `Enter` of een klik op een item opent het in een nieuwe documenttab, of activeert de tab
  als die al open is.
- "Draft" achter items met LOM-status draft.

## 10. Toegankelijkheid

### 10.1 Meldingen (WCAG 4.1.3, B2)

Er is één visueel verborgen app-brede `role="status"` (polite), naast de opslagstatus en niet
daarin: `#st-save` verandert te vaak. Een melding wordt eerst leeggemaakt en ~150 ms later
gezet. Zo overschrijft de aankondiging van de focus haar niet, en wordt dezelfde tekst ook
twee keer gemeld.

Wijzigingen in de probleemteller worden **niet per toetsaanslag** aangekondigd, maar **wel**
in de situaties hieronder.

| Wanneer | Tekst (i18n) |
|---|---|
| Na `F7` (Check) | "Check finished: 0 errors, 1 warning. Warning 1 of 1: No correct answer. This question cannot be scored yet." |
| Na `F8` / `Shift+F8`, na de focusverplaatsing | "Warning 2 of 3: Answer B is empty. Students see an empty option." |
| Een probleem opgelost | "Solved: No correct answer. No problems." / "Solved: … 2 left." |
| Het object verlaten, met nieuwe problemen | "2 new: Answer B is empty. Answer C is empty." |
| Pakketfilter (500 ms debounce) | "16 of 128 items" |
| Zoeken naar opdrachten (500 ms debounce) | "3 results" |
| Antwoord verplaatst | "Answer moved to position 1 of 3." |
| Selectie op de pagina gewisseld terwijl de focus er niet op staat | "Selected: multiple choice question. Properties shows its settings." |
| Undo / Redo | "Undid: Mark correct" / "Redid: …" |
| Uitgeschakeld menu-item geactiveerd | "Redo: unavailable." |

Het element waar `F8` heen gaat, krijgt `aria-describedby` naar de probleemtekst, zodat de
reden ook wordt voorgelezen als de gebruiker later terugkomt.

### 10.2 Namen, rollen en toestanden

- **De toegankelijke naam begint met de zichtbare tekst** (2.5.3, B4). *Mark correct* heet
  "Mark correct, answer A". De naam blijft hetzelfde als de knop aan staat; de toestand zit in
  `aria-pressed`, en het zichtbare label blijft "Mark correct", met een vinkje en kader.
- **Selectie op de pagina** is `aria-current="true"` op het object. `aria-selected` op een
  `group` is ongeldig.
- **Problems** is een `ul` met `button`s. De naam is "Warning: No correct answer. This
  question cannot be scored yet. In Multiple choice". Het huidige probleem heeft
  `aria-current="true"`, en `↑/↓` lopen door de lijst.
- **XML-weergave:** `role="textbox" aria-readonly="true" aria-multiline="true"`.
- **Taal:** `article` krijgt `lang` uit `xml:lang` van het item; elk element met een eigen
  taal krijgt ook `lang`. Dat geldt in Page, Preview en, met `lang="und"`, in XML.
- **Pakketboom:** APG-boom, met `Home/End` en `*` (alles uitvouwen). Een letter gaat naar het
  filter; dat staat in *Keyboard shortcuts*.

### 10.3 Doelgrootte (2.5.8)

- Elk interactief doel is minstens 24 × 24 CSS-px:
  - sluitknop van een tab, `+` in Package, filterveld, zoekveld, *Mark correct*;
  - kruimelpadknoppen, weergaveknoppen en probleemknoppen in de statusbalk.
- Tokens: `--qe-h-status: 24px`, en alle knoppen `min-height: var(--qe-h-ctrl)`.
- De titels in de menubalk mogen 20 px hoog zijn: dat valt onder de ruimte-uitzondering
  (breed, op één rij).
- Bij selectievakjes en keuzerondjes is het **label het doel**: de hele rij, ≥ 24 px hoog.
  In de axe-stap in CI is `label.chk > input` daarom uitgesloten van `target-size`; elke
  andere overtreding laat de build falen.

### 10.4 Toegankelijkheidstips in Problems (I12)

- Problems heeft een **derde soort** naast Error en Warning: **Accessibility tip**.
  - Eigen icoon (persoon in een cirkel), en het woord "Accessibility".
  - Nooit blokkerend, ook niet bij *Export for delivery*.
  - Eigen teller in de statusbalk.
  - `F8` loopt erdoor; een filter in het paneel kan ze tonen of verbergen.
- De regels komen uit stap 7: alt-tekst, tabellen zonder kopcellen, lege koppen, afwijkende
  taal zonder `xml:lang`, SSML, catalog-verwijzingen. De schil reserveert alleen de plek.

### 10.5 Overig

- Focus is altijd zichtbaar (richtlijn §6) en valt nooit naar `body` (§2).
- Alle functies zijn met het toetsenbord bereikbaar: menubalk, submenu's, zoeken, F6-regio's,
  tabs, boom, filter, dialogen en lades. Elke sleepactie heeft een alternatief (§13).
- In forced colors en het donkere thema geldt de richtlijn (§10). De pagina blijft licht.
- Tekstspatiëring (1.4.12): met regelhoogte 1,5, letterafstand 0,12 em en woordafstand
  0,16 em overlapt niets. Knoppen gebruiken `min-height` en padding in `em`; de werkbalk
  wrapt.

## 11. Hoe getest (prototype)

`docs/ontwerpen/01-applicatieschil/definitief/index.html`, met Playwright en headless
Chromium. Alleen het toetsenbord, behalve waar een muisklik expliciet het onderwerp is.
Na elke stap is gecontroleerd dat de focus niet op `body` staat. Alle controles hieronder
slaagden.

- **Gewone pad**:
  - `F6` ×3 naar Start, dan `Ctrl+N`: de cursor staat in de alinea.
  - Typen, `Tab` naar "Multiple choice" in "How should students answer?", `Enter`: de cursor
    staat in de vraag, met 3 antwoorden en 1 waarschuwing.
  - `F8` gaat naar *Mark correct* van A; `Enter` houdt de focus daar en geeft "No problems".
  - `Ctrl+F2` zet de focus op de radio; `Space`, `Tab`, `Enter` geven in Result "Correct —
    score 1 of 1" met MAXSCORE en completionStatus.
  - `Esc` zet de cursor terug in antwoord B (waar hij stond).
  - `Ctrl+S` zet de focus in het naamveld; `Enter` geeft "Saved". Alle 7 stappen zijn gehaald.
- **Navigatie**:
  - `F6` loopt alle 6 regio's langs; `Shift+F6` werkt.
  - `F10` → Insert → Question, `→` opent het submenu, `←` sluit het, `Esc Esc` zet de cursor
    terug.
  - Geen overlopende menurijen.
- **Zoeken**:
  - `Alt+Q` "max-choices" heeft *Maximum answers* als eerste treffer; `Enter` zet de focus in
    het veld.
  - "template processing" gaat naar het Structure-knooppunt.
- **Weergaven**: `Ctrl+Shift+3` geeft XML, met de focus op het XML-vlak; `Ctrl+Shift+1` zet
  de cursor terug.
- **Tab**: 70 × `Tab` geeft overal een zichtbare focus. Alleen aan het einde van de pagina
  gaat de focus naar de browser; dat is geen actie van de app.
- **Herstel**: na een crash staat "Recovered" op Start; openen zet de cursor in de alinea.
- **Pakketfilter** (voorbeeldpakket met 128 items): "genetics" geeft 16 items; `↓ ↓ Enter`
  opent een tweede tab.
- **Firefox/Safari**:
  - de werkbalkknop heet *Download package (.zip)*;
  - de tegel *Multiple choice* zet de cursor in de vraag;
  - de infobalk staat er;
  - de downloadnaam bevat datum en tijd;
  - de teller telt per veld ("2 changes");
  - de sluitdialoog heeft Download… / Close, keep in browser / Cancel;
  - daarna staat het werk op Start onder Kept in this browser.
- **macOS**: geen menubalk in het venster; `⇧⌘M` voegt een meerkeuzevraag in.
- **Web**: *New item* heeft geen sneltoets.
- **Overig**: op 390 px geen horizontale scroll, geen consolefouten. Schermafbeeldingen in
  forced colors en het donkere thema bekeken.

**Na de toegankelijkheidsreview**, met axe-core 4.10 (WCAG 2.0/2.1/2.2 A en AA) in vier
toestanden (Start, meerkeuzevraag, Preview, dialoog *Save*). Alle 42 controles slagen; axe
geeft geen overtredingen.

- **Meldingen** (B2): F7 meldt "Check finished: 0 errors, 1 warning. Warning 1 of 1: No
  correct answer…". Het doel van de focus heeft `aria-describedby` naar het probleem. Na
  *Mark correct* volgt "Solved: No correct answer. No problems.".
- **Zijpaneel** (B1): `→` gaat naar *Item* en het paneel wisselt mee; `End` gaat naar
  *Accessibility*; de tabs slaan om; `Tab` gaat het paneel in.
- **Naam** (B4): "Mark correct" / "Mark correct, answer A".
- **AltGr** (B5): Ctrl+Alt+Q (`@`) opent het zoeken niet, Ctrl+Alt+E (`€`) opent het
  Edit-menu niet, en `Alt+Q` werkt nog.
- **Reflow** (B3): op 640×400 (200 %) en 320×256 (400 %):
  - staat het venster in de smalle modus;
  - is er geen horizontale paginascroll;
  - is *Preview as student* bereikbaar, omdat de werkbalk wrapt;
  - is elk F6-stop zichtbaar in beeld;
  - opent *Properties* als lade met de focus erin, en zet `Esc` de focus terug op de knop.
- **Overige punten:**
  - het zoekveld staat buiten de menubalk, in `role="search"`;
  - de werkbalk heeft één tabstop;
  - uitgeschakelde menu-items zijn bereikbaar;
  - `Alt+↓` verplaatst een antwoord en de focus gaat mee;
  - `↓` aan het einde van de vraag gaat naar antwoord A, `↑` terug;
  - er staat geen knop in een tab;
  - de achtergrond is `inert` bij een open dialoog;
  - bij het laden staat de focus op de eerste tegel;
  - axe `target-size` slaagt.

**Niet getest:**

- een echte schermlezer;
- Firefox en WebKit zelf (de flows zijn gesimuleerd), en dus de te verifiëren bindingen uit
  §3.4;
- native dialogen.


## 12. Reflow en zoom (WCAG 1.4.10, 1.4.4, 2.4.11; B3)

Het venster heeft **geen minimumbreedte** en **geen vaste hoogte**: `min-height: 100dvh`, en de
panelen scrollen zelf. De schil kiest een lay-out op de **breedte van het venster** (niet die
van het scherm). Zoomen en een kleiner venster werken daardoor gelijk.

| Breedte | Lay-out |
|---|---|
| ≥ 1100 px | Drie kolommen: Package · document · Properties |
| 700–1100 px | Het document vult de breedte. **Package** en **Properties** worden lades over het document (links en rechts, `min(320px, 92%)` breed), met de knoppen *Package* en *Properties* in de werkbalk (`aria-expanded`, `aria-controls`). |
| < 700 px | Eén kolom zoals hierboven. De werkbalk toont Save, Undo, *Insert question*, Check en Preview; de rest gaat in *More ▾* (`aria-haspopup="menu"`). De paginamarges krimpen (16 px). |

Lades:

- F6 opent een lade als zijn regio aan de beurt is; de focus gaat erin.
- `Esc` sluit de lade, en de focus gaat terug naar de knop of naar waar F6 vandaan kwam.
- Focus buiten de lade sluit hem.
- Er is altijd hooguit één lade open.

De werkbalk mag tweedimensionaal blijven (WCAG-uitzondering voor werkbalken). Hij **wrapt** of
krijgt een *More*-menu, maar wordt **nooit afgeknipt**.

De statusbalk wrapt naar twee regels; teller en opslagtekst blijven zichtbaar.

Op de pagina:

- de itemtekst reflowt naar één kolom bij 320 CSS-px;
- tabellen en formules mogen binnen hun eigen vak horizontaal scrollen (`overflow-x: auto`
  op een wrapper die met het toetsenbord bereikbaar is), niet de hele pagina.

Tests: Playwright op 640×400 en 320×256 (zie §11). Elk element in de F6-ring moet na focus in
beeld zijn (`isIntersectingViewport`), en er mag geen horizontale paginascroll zijn.

## 13. Slepen heeft altijd een alternatief (WCAG 2.5.7)

**Regel (moet): elke sleepactie heeft een alternatief zonder slepen**, met het toetsenbord
en met één klik.

| Sleepactie | Alternatief |
|---|---|
| Antwoorden, keuzes, secties en items in een toets herordenen (Outline, pakketboom, vraag) | *Move up* / *Move down* in de contextgroep en in *Edit › Move* (`Alt+↑/↓`, macOS `⌥↑/⌥↓`), met de melding "… moved to position 1 of 3." Daarnaast *Move to…* (dialoog met een lijst) voor grote sprongen. |
| Breedte van panelen | De splitter is `role="separator"` met `aria-orientation`, `aria-valuenow/min/max` en is focusbaar; `←/→` verplaatst 10 px (`Shift`: 50 px). *View › Panels › Narrow / Wide / Reset*. |
| Bestanden op het venster of het pakketpaneel slepen | *File › Open…*, *File › Import into package › Items, stimuli or media…* |
| Afbeeldingen en objecten op de pagina verplaatsen | Knippen en plakken (`Ctrl+X` / `Ctrl+V`), of *Move up/down* voor blokobjecten |
| Interacties in Preview (order, gap match, associate, graphic) | Aan de renderer; testpunt voor de conformance-tester (toetsenbord en één klik) |

## 14. Instellingen die de interface raken

*Edit › Settings…* (macOS: *QTI Editor › Settings…*):

- **Interface size**: 100 / 125 / 150 / 200 %.
  - Alle UI-tekst staat in `rem`, met 1rem = 13 px bij 100 %; geen UI-tekst onder 12 px bij
    100 %.
  - Op de desktop ook met `Ctrl+=`, `Ctrl+-`, `Ctrl+0` (macOS ⌘). Op het web blijft dat de
    browserzoom en wordt het niet afgevangen.
- **Page zoom** (staat ook in de statusbalk) schaalt alleen het vel.
- **Theme**, **Show QTI names**, de taal van de interface, het interval van het automatische
  herstelpunt, de standaardtaal voor nieuwe items.
