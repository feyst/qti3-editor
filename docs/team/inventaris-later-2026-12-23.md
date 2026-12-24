# Inventaris van "later"-plekken in de UI (basis c23317e, 23 dec 2026)

Gezocht in menu's, werkbalken, knoppen, tooltips en i18n-teksten (`later`, `not built`, `not yet`, `comes with`,
`step N`, vaste `disabled`). Methode: (1) het commandoregister van de echte shell opgevraagd met alle bindingen
gelegd (197 commando's; 7 staan op `planned`), (2) de menu-specs met `menuSpecs(null)` (alle omgevingen), (3) grep
op de teksten in `apps/web/src`, `packages/ui/src`, `packages/editor/src`, (4) in de echte desktop-app (rooktest) de
File-balk geopend. Grootte: S = onder een uur of weghalen, M = enkele uren tot een dag, L = meerdere dagen of een
eigen ontwerpbesluit. Er is niets gebouwd.

Wat een gebruiker nu ziet staat bij "zichtbaar"; "bereikbaar" zegt wanneer.

## A. Commando's zonder handler (het `planned`-mechanisme: grijs met het woord "later")

| # | Waar | Zichtbaar | Wat het zou doen | Grootte | Opmerking |
|---|------|-----------|------------------|---------|-----------|
| A1 | Menu File > New window (alleen desktop) `menus.ts:89`, id `file.newWindow` | grijs, "later" (in de echte app bevestigd) | Opent een tweede venster van de app | M | `platform.lifecycle.openNewWindow` bestaat al (Tauri: `window-<id>`, capability `window-*` staat open). Wat ontbreekt: de binding en de gevolgen. Elk venster heeft een eigen store en eigen herstel-eigenaar; hetzelfde bestand in twee vensters; sluitbewaking per venster; navigatiebewaking en CSP voor het nieuwe venster. Met A2 samen M-L. De rooktest kan het daarna dekken (nu niet: WebDriver ziet het venster niet, de test kijkt dan op het scherm). |
| A2 | Menu File > Exit (Windows/Linux desktop) `menus.ts:90`, id `file.exit`, sneltoetsen Alt+F4 en Ctrl+Q staan in `keymap.ts:56` | grijs, "later" (in de echte app bevestigd) | Sluit de app, met de vraag over niet-bewaard werk | S | `platform.lifecycle.requestClose()` bestaat en vraagt al om bevestiging. Bij meerdere vensters (A1) moet Exit ze allemaal sluiten: dan M. De sneltoets Ctrl+Q doet nu niets. |
| A3 | Command-zoeker (Alt+Q): "Mark correct" en "Add answer" (`menus.ts:397-398`, ids `context.markCorrect`, `context.addAnswer`) | verschijnen in de zoekresultaten met "later" | Antwoord als juist markeren en een antwoord toevoegen vanuit het contextmenu van een vraag | S (weghalen) of M (bouwen) | Staan alleen als definitie in het register; geen menu, geen toets, geen handler. Het juiste antwoord en antwoorden toevoegen kan al via de eigenschappen (Scoring) en de vraag zelf. Aanbeveling om te beslissen: weghalen, tenzij er een contextmenu voor komt. |
| A4 | View > Interface larger/smaller/reset (`view.interface*`) | niet grijs in de desktop-app (gebonden bij `runtime==='tauri'`, `bindCommands.ts:915`); in de web-test-omgeving zonder desktop staan ze op `planned` maar zitten dan niet in het menu | - | geen werk | Alleen genoteerd omdat ze in de lijst van `planned` opduiken. Niet in de echte desktop-app opgevraagd, alleen in de code. |

## B. Vaste "later"-items en dode knoppen in de werkbalk

| # | Waar | Zichtbaar | Wat het zou doen | Grootte | Opmerking |
|---|------|-----------|------------------|---------|-----------|
| B1 | Werkbalk, knop "More" in de compacte indeling (`Shell.tsx:652-662`, CSS `.qe-more`, zichtbaar bij `data-compact`) | acht items grijs met "later": Undo, Redo, Bold, Italic, Underline, Picture, Table, Equation | Dezelfde acties als de verborgen werkbalkknoppen | S | De commando's bestaan en werken (`edit.undo`, `format.bold`, ...). In de compacte indeling verdwijnen de echte knoppen (`.qe-tb-secondary`) en komen er acht dode items voor in de plaats. Dit is de meest zichtbare fout: een gebruiker met een klein venster kan niet meer ongedaan maken via de balk. Oplossing: `onAction: () => commands.execute(id)` en `disabled` volgens `commands.state(id)`. |
| B2 | PCI-invoegdialoog: knop "Add module" (`PciInsertDialog.tsx:122-129`) | knop is altijd uitgeschakeld, ernaast: "Adding modules to a package comes with step 10." | Een module (JavaScript) aan het pakket toevoegen en als bron voor de PCI kiezen | M | Het pakketmodel kent al resources; er mist een bestandskeuze, registratie in het manifest en een controle op het modulepad. Alternatief: knop en zin weghalen (S) en alleen een bestaand pad laten typen. |
| B3 | End-attempt-vraag: knop voor feedback (`endAttempt.ts:371-375`, tekst `editor.ix.endAttempt.feedbackWhy`) | knop doet niets behalve aankondigen: "More feedback than the hint comes with step 5." | Meer feedback dan de hint voor een end-attempt-knop instellen | M | Als de feedback via de gewone feedback-editor kan (ADR over feedback), kan de knop daarheen verwijzen (S). Anders weghalen (S). |

## C. Teksten die zeggen dat iets later komt

| # | Waar | Zichtbaar | Wat het zou doen | Grootte | Opmerking |
|---|------|-----------|------------------|---------|-----------|
| C1 | Structure-weergave, rechterpaneel bij een gekozen knoop (`PropertiesPanel.tsx:362`, `props.notBuilt`) | "This part of the editor is not built yet." onder de naam van de knoop | Eigenschappen van de gekozen onderdelen van het item (itemlichaam, declaraties, verwerking, feedback) | M-L | Elke knoop heeft eigen eigenschappen, die deels al elders bestaan (Item-tab, Scoring-tab, Feedback). Minimaal (S): per knoop naar het bestaande paneel verwijzen of de knop "Show in the page" geven. Vergt een ontwerpbesluit over wat de Structure-weergave voor de auteur doet. |
| C2 | Gap match of hottext die niet als tekst op de pagina past (`gapMatch.ts:454`, `hottext.ts:344`, tekst `editor.interaction.gap.keptAsIs`) | alleen-lezen samenvatting: "kept as it is; the editor for this layout comes later" | Een editor voor gap-match/hottext-opmaak die de paginavorm niet aankan (vreemde kinderen, gaps buiten alinea's) | L | Bereikbaar alleen met geimporteerde of zelf geschreven XML die van de gewone vorm afwijkt (zie `mapping.ts gapMatchFrom`). Het bestand blijft ongewijzigd bewaard. Goedkoop (S): tekst herschrijven naar "kept as it is; change it in the XML view" (de XML-weergave bewerkt het wel). |
| C3 | Eigenschappen van een interactie die de editor niet kent (`interactionProps/index.tsx:165`, tekst `page.props.interactionLater`) | "This question type is kept as it is. Its editor comes with a later step." | Een paneel voor onbekende interactietypes | S (tekst) | Alle interactietypes van de spec staan in de tabel van `interactionProps/index.tsx`, dus bereikbaar alleen voor een element dat niet in de spec staat (bijv. een leveranciersextensie). Alleen de tekst neutraal maken ("This question type is kept as it is."). |
| C4 | Media-eigenschappen, scoring (`media.tsx:150`, `page.props.media.gives`) | hint: "...Scoring on the number of plays comes with step 4." | Scoren op het aantal keer afspelen | S (zin weg) of M | De eerste helft van de zin is waar en blijft. Beslissing nodig of "scoren op aantal keer afspelen" er komt; de standaard-RP-sjablonen kennen het niet. |
| C5 | Pakketlabel, "bring in" van een extern bestand (`package/label/texts.ts:282`, `pkgLabel.external.cannot`) | "Not yet: the file holds lines this editor keeps as they are, and they cannot move." | Regels van het externe bestand in het label overnemen terwijl het bestand ook onbekende regels bevat | S (tekst) | Een uitleg van een echte beperking, geen belofte. "Not yet" is een belofte; vervangen door "Not possible:". |

## D. Dode teksten (niet te bereiken, wel in de i18n)

| # | Waar | Tekst | Grootte |
|---|------|-------|---------|
| D1 | `common.json:407` `placeholderView` | "The {{view}} view comes with design step 2. This is a placeholder." (nergens gebruikt) | S, verwijderen |
| D2 | `common.json:468` `props.accessibility.empty` | "Accessibility settings arrive with design step 7." (nergens gebruikt) | S, verwijderen |
| D3 | `common.json:20` `common.notBuilt` (alleen via `plannedNote` van een werkbalkknop met een commando op `planned`; geen enkele knop doet dat nu) | "Not built yet" | S, weg met het mechanisme (E1) |

## E. Het mechanisme zelf

| # | Waar | Wat | Grootte |
|---|------|-----|---------|
| E1 | `CommandState 'planned'`, `plannedLabel`/`plannedTag` in `MenuBar`, `CommandSearch`, `ToolMenuButton`, `common.later`, `menuLater.test.ts` (`NOT_BUILT` is leeg), `vocabulary.ts` regel over "(later)" | Als A1-A3 en B1 zijn opgelost, blijft er geen enkel gebruik over. Dan het mechanisme en de testlijst verwijderen: een commando zonder handler hoort dan een fout in de test te zijn (staat er al: "every menu item has a command behind it"), ook voor desktop-menu's en de zoeker. | S |
| E2 | Testdekking | `menuLater.test.ts` controleert alleen de web-omgeving (windows, memory-platform): de desktop-items `file.newWindow` en `file.exit` vielen daardoor buiten de test. Aanpassing: de test ook draaien met `runtime: 'tauri'` en over alle commando's in het register (niet alleen de menu-items). Dat vangt A3 ook. | S |

## Samenvatting voor de beslissing

- Echt gebouwd moet worden, wil het blijven: A1 New window (M), B2 modules toevoegen (M), C1 Structure-eigenschappen (M-L), C2 gap/hottext-opmaak (L).
- Klein en zonder ontwerpkeuze: A2 Exit (S, zonder A1), B1 More-knop met echte commando's (S), C3, C5, D1-D3, E1, E2 (alle S).
- Weghalen of bouwen, jouw keuze: A3 (S/M), B3 (S/M), C4 (S/M).
- Als alles gebouwd of weggehaald is, kan `planned` weg (E1) en is "geen uitgegrijsde later-items" afdwingbaar met een test.
