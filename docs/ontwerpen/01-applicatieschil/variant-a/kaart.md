# Variant A — kaart: waar zit elke functiegroep

Leeswijzer. Elke functie is via drie wegen te vinden, en dat geldt voor alle rijen hieronder:

- het **menu**, de volledige kaart, op macOS in de systeemmenubalk;
- het **zoekveld** *Search commands and settings* (Alt+Q, macOS ⌃⌥Q). Dat vindt menu-opdrachten én
  instellingen diep in het eigenschappenpaneel, ook op QTI-naam (bijv. `max-choices`). Kies je
  een instelling, dan springt het zoekveld naar het veld en klapt het de sectie open;
- het **eigenschappenpaneel**. Dat volgt de selectie. Bovenin staan de gewone instellingen,
  daaronder inklapbare secties ("More options", "Scoring", "Feedback", "Accessibility").

"Stap n" verwijst naar de ontwerpstap die de inhoud van dat paneel of die dialoog uitwerkt.
In deze stap ligt alleen de plek vast. In het prototype zijn zulke items aanklikbaar; ze
melden in de statusbalk dat ze geplaatst maar niet gebouwd zijn.

| Functiegroep | Menu | Werkbalk / documentvlak | Paneel | Dialoog |
|---|---|---|---|---|
| **Item-inhoud en opmaak** | Format › Bold/Italic/Underline, Paragraph style, Lists, Alignment, Language of selection, Text direction | Werkbalk: stijl, B/I/U, lijst; typen direct op het vel | — | — |
| **Media, MathML, tabellen** | Insert › Picture…, Audio or video…, Table, Equation (MathML) (Alt+=), Symbol…, Link… | Werkbalk: Picture, Table, Equation | Eigenschappen van het geselecteerde object (alt-tekst, afmetingen) | Bestandskiezer (afbeelding/media) |
| **Alle 22 interacties en PCI** | Insert › Question… (Ctrl+Shift+Q) opent de galerij; Insert › Multiple choice direct | Werkbalk: **Insert question ▾**. De galerij heeft 4 meestgebruikte typen bovenaan en daaronder alle 22, in 5 groepen (Choose, Write, Order and match, On an image, Other); met *Show QTI names* staat de QTI-naam erbij. PCI: "Portable custom interaction (PCI)…" opent een dialoog om een module te kiezen | Eigenschappen › [interactie], met "More options" voor alle attributen | PCI-moduledialoog (stap 3) |
| **Response- en outcome-declaraties** | View › Variables; Question › Variables (responses and outcomes) | — | Rechterpaneel, tab **Variables** (verborgen tot aangezet): tabel met naam, soort en type, plus *Add variable…*. De gewone docent ziet ze nooit los: een interactie maakt haar response-declaratie zelf aan | Add variable… (response, outcome, template, context) |
| **Scoring: templates** | Question › Correct answer and points | Op het vel: **Mark correct** per keuze; voetregel "Correct answer: B · 1 point" | Eigenschappen › Multiple choice: Correct answer, Points; sectie Scoring ("Match correct") | — |
| **Scoring: vrije response processing** | Question › Scoring rules (response processing)… | — | Sectie Scoring › *Scoring rules…* | Regel-editor (stap 4) in een eigen documenttab |
| **Feedback (modal, block, inline)** | Insert › Feedback in the text (inline) / Feedback block / Message after answering (modal); Question › Feedback… | Ingevoegd als object op het vel, zoals een interactie | Eigenschappen › Feedback (wanneer tonen: koppeling aan outcome) | Feedbackoverzicht per vraag (stap 5) |
| **Template-variabelen en template processing** | Question › Template variables and processing…; Insert › Printed variable, Template block / template inline | Printed variable en template-blok als objecten op het vel | Variables-tab (template-variabelen) | Template-processing-editor (stap 6), zelfde regel-editor als scoring |
| **Rubric blocks** | Insert › Instructions for a role (rubric block) | Object op het vel, met label "Instructions · scorer" | Eigenschappen: view (rollen), use | — |
| **Toegankelijkheid, catalog, ARIA, SSML** | Question › Accessibility (catalog, ARIA, spoken text)…; Insert › Glossary term… | — | Sectie **Accessibility** in de eigenschappen van élk object en van de vraag (label voor schermlezers, gesproken tekst, catalogkaarten) | Catalog-editor (stap 7) |
| **Stylesheets en shared-vocabulary-klassen** | Format › Styles and classes (shared vocabulary)…, Stylesheets… | — | Eigenschappen › More options › Style classes (per object, met de `qti-*`-klassen als suggesties); Question › sectie Stylesheets | Klassenkiezer met voorbeeld |
| **Stimuli** | File › New shared text (stimulus); Insert › Shared text (stimulus) reference | Startscherm: tegel **Shared text** | Package › Shared texts; een stimulus opent als eigen documenttab | — |
| **Companion materials** | Question › Companion materials (calculator, ruler…)… | — | — | Companion-materialsdialoog (stap 9) |
| **Toets-samensteller** (testParts, secties, selectie, ordening, tijdslimieten, item-session-control, branching, precondities, outcome processing, test-feedback) | **Test**-menu: New test from these questions; Parts and sections…; Selection and order…; Time limits…; Attempts, review and skipping…; Branching and preconditions…; Test scoring (outcome processing)…; Test feedback… | Startscherm: tegel **Test**. Een toets opent als documenttab met de structuur als boom op het vel (stap 8) | Package › Tests; eigenschappen van de geselecteerde part/sectie/item-ref | Per onderwerp een dialoog of paneelsectie (stap 8) |
| **Metadata** | File › Package properties and metadata…; Question › Metadata… | — | Question › sectie Metadata | LOM/QTI-metadata en manifest (stap 10) |
| **Pakket importeren/exporteren** | File › Open… (zip, map, xml), Open folder… (niet in Firefox/Safari), Import package or questions…, Export ▸ package (.zip), single question (.xml), selected questions | Startscherm: Open…, Open folder…, Import…; slepen naar het startscherm | Package-paneel: *Add file…* | Systeem- of browserbestandskiezer |
| **Opslaan, web en desktop** | File › Save (Ctrl/⌘+S), Save as… (in Firefox/Safari: *Save (download .zip)*, *Download as…*) | Werkbalk: Save | Statusbalk: opslagstatus (zie rationale) | Desktop: systeemdialoog met *Save as*: Package file (.zip) / Package folder / Single question (.xml). Chrome/Edge: browserkiezer (File System Access), daarna in place. Firefox/Safari: app-dialoog "Save a copy" → download |
| **Herstel na crash** | — | Startscherm: balk **Recovered work** (desktop: autosave elke 30 s, 7 dagen bewaard; web: browseropslag, bewaard tot *Discard*) | — | Settings › Recovery copy (interval) |
| **XML-weergave** | View › XML (read-only) (Ctrl+Shift+X); Tools › Edit as XML… | Eigen documenttab "XML · [vraag]", alleen-lezen, met knop *Edit as XML…* | — | *Edit as XML…*: bewerken in een aparte editor; *Apply* valideert eerst tegen de XSD en weigert ongeldige XML met een problemenlijst. Het model blijft dus altijd geldig |
| **Preview** | View › Edit / Preview as student (Ctrl+Shift+Enter), Preview in separate window (alleen desktop) | Werkbalk rechts: **Edit · Preview**; in preview *Submit answer*, *Try again*, de score | Rechterpaneel wordt **Result**: RESPONSE, SCORE, MAXSCORE, completionStatus | Apart venster voor een tweede scherm (desktop) |
| **Validatie** | Edit › Go to next/previous problem (F8 / Shift+F8); Question › Check question; Tools › Check package | Op het vel: waarschuwing in de voetregel van het object; badge in de pakketboom | Paneel **Problems** onder het vel (F8 opent het en springt naar het volgende probleem; klik of Enter selecteert de plek en zet de focus in het juiste veld) | — |
| **Outline van het document** | View › Outline | — | Linkerpaneel, tab **Outline**: tekstblokken, interacties, scoring | — |
| **Instellingen** | Windows: Tools › Options…; Linux en web: File › Settings…; macOS: QTI Editor › Settings… (⌘,) | Startscherm: Settings | — | Thema, Show QTI names, taal, herstelinterval |
| **Help** | Help › Help (F1 / ⌘?), Search commands…, Keyboard shortcuts, QTI 3.0 reference; macOS: About in het appmenu | Startscherm: Help | Help opent als zijpaneel met het onderwerp van de huidige selectie | — |
| **QTI-namen tonen** | View › Show QTI names; Settings | Galerij, objectlabels en pakketboom (o.a. `imsmanifest.xml`) tonen QTI-namen | Elk eigenschappenveld krijgt zijn QTI-attribuutnaam eronder | — |

## Panelen: wat je standaard ziet

| Paneel | Standaard | In-/uitklappen |
|---|---|---|
| Links: Package / Outline | open, tab Package | sluitknop, View › Package |
| Rechts: Properties / Variables | open, tab Properties; Variables verborgen | sluitknop, View › Properties, View › Variables |
| Onder: Problems | dicht | statusbalkknop, F8, View › Problems; Check question/package opent het |
| Statusbalk | altijd | — |

## Sneltoetsen (één tabel, per platform gegenereerd)

| Opdracht | Windows / Linux | macOS | Web |
|---|---|---|---|
| New question | Ctrl+N | ⌘N | geen (de browser reserveert Ctrl+N); via File |
| Open / Save / Save as | Ctrl+O / Ctrl+S / Ctrl+Shift+S | ⌘O / ⌘S / ⇧⌘S | als Windows |
| Undo / Redo | Ctrl+Z / Ctrl+Y (Linux Ctrl+Shift+Z) | ⌘Z / ⇧⌘Z | als het platform |
| Insert question | Ctrl+Shift+Q | ⇧⌘Q | Ctrl+Shift+Q |
| Preview ↔ Edit | Ctrl+Shift+Enter, Esc terug | ⇧⌘↩, Esc | Ctrl+Shift+Enter (F5 en Ctrl+P zijn in browsers bezet) |
| Next / previous problem | F8 / Shift+F8 | F8 / ⇧F8 | F8 |
| Search commands | Alt+Q (zoals Word) | ⌃⌥Q | Alt+Q |
| XML view | Ctrl+Shift+X | ⇧⌘X | Ctrl+Shift+X |
| Menu | Alt of F10, Alt+letter | systeem (⌃F2) | Alt of F10 |
| Help | F1 | ⌘? | F1 |
