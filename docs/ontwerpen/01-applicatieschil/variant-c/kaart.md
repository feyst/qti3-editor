# Kaart — waar zit wat (variant C, "Pages and views")

De schil heeft vier vaste plekken. Elke functiegroep uit de brief heeft één **thuis** (een
weergave of dialoog) en is daarnaast bereikbaar via de menubalk en via *Search commands*
(Alt+Q / ⇧⌘P), dat elk commando met zijn menupad toont.

| Plek | Wat het is |
|---|---|
| **Pages** (links) | Het pakket als genummerde lijst van vragen, met de onderdelen van de open vraag eronder (outline). Onder "More in this package": Tests, Shared texts, Files, Package details. |
| **Views** (tabrij boven de pagina) | Weergaven van het open document. Vraag: *Write · Score · Try it* standaard; *Feedback · Variables · Accessibility · Details · XML* via "More views" of *View › Show all views as tabs*. Toets: *Structure · Rules · Scoring · Feedback · Try it · Details · XML*. |
| **Properties** (rechts, F4) | Volgt de selectie. Bovenaan de gewone velden, daaronder "More options" met alle overige attributen van dat element. QTI-namen via *View › Show QTI names*. |
| **Problems** (onder, via statusbalk, F7/F8) | Problemenlijst; klik of F8 springt naar het veld. |

## Per functiegroep

| Functiegroep (brief) | Thuis | Menupad | Ook via |
|---|---|---|---|
| Item-inhoud en opmaak | View **Write** | Format › …; Edit › … | Werkbalk (stijl, B/I/U, lijst) |
| Media, MathML, tabellen | View **Write** | Insert › Image / Audio or video / Table / Formula | Werkbalkknoppen; Properties voor het geselecteerde object (alt-tekst, afmetingen, More options) |
| Alle interacties (22) en PCI | View **Write** | Insert › zes meest gebruikte; Insert › All answer types… (dialoog met alle 22, gegroepeerd, met QTI-naam) | Werkbalk *Insert question*; snelrij op een lege pagina; PCI-bibliotheek: Tools › Custom interaction library (PCI)… |
| Attributen van een interactie | **Properties** | — | "More options" in Properties; kiezen/markeren direct op de pagina |
| Response- en outcome-declaraties | View **Score**, onderdeel "Answer and result variables" | Question › Answer and result variables… | Properties › More options › Answer name (response-identifier) |
| Scoring: juist antwoord | Op de pagina ("Mark correct") en View **Score** | Question › Mark selected choice as correct | Problems wijst het veld aan |
| Scoring: mapping, area mapping, templates | View **Score** | Question › Points and scoring | Properties › Points › "Change in Score" |
| Scoring: vrije response processing | View **Score** › Custom rules… (regel-editor) | Question › Custom scoring rules… | View XML |
| Feedback (modal, block, inline) | View **Feedback** (lijst + voorwaarde); plaatsing van block/inline in Write | Question › Feedback; Insert › Feedback block or inline feedback… | Try it toont de feedback |
| Template-variabelen en template processing | View **Variables** | Question › Variables per student (template); Insert › Variable value (printed variable)… | Try it › "Start again" trekt nieuwe waarden |
| Rubric blocks | View **Write** (blok op de pagina), opgesomd in View Feedback | Insert › Instructions block (rubric)… | Properties: voor wie zichtbaar (view), use |
| Toegankelijkheid: catalog, ARIA, SSML, PNP, glossary | View **Accessibility** | Question › Accessibility and alternatives; Question › Read-aloud pronunciation (SSML)… | Properties › More options › Alternatives / Screen reader label per element |
| Stylesheets en shared-vocabulary-klassen | View **Details** (stylesheets); **Properties** (klassen per element, als gewone keuzes zoals "Choice labels", "Columns") | Format › Stylesheets…; Format › Layout options (shared vocabulary classes)… | Pages › Files (css-bestanden in het pakket) |
| Stimuli | **Pages** › Shared texts (eigen document met View Write / Details / XML) | File › New shared text; Insert › Shared text (stimulus)… | View Details › Linked shared text |
| Companion materials | View **Details** › Tools for the student | Question › Tools for the student (calculator, ruler)… | — |
| Toets-samensteller: testParts, secties | Toets-document, View **Structure** (outline van parts, secties, vragen) | Test › New test / Add part / Add section / Add questions… | Pages › Tests; vragen uit Pages naar de structuur slepen of "Add questions…" |
| Selectie, ordening, tijdslimieten, item-session-control, branching, precondities | Toets-document, View **Rules**; per geselecteerd part/sectie/vraag in **Properties** | Test › Selection and ordering… / Time limits… / Navigation and attempts… / Branching and conditions… | — |
| Outcome processing (toets) | Toets-document, View **Scoring** | Test › Test scoring (outcome processing)… | View XML |
| Test-feedback | Toets-document, View **Feedback** | Test › Test feedback… | Try it (toets) |
| Metadata | View **Details** (vraag, toets, shared text); pakketniveau: dialoog *Package details* | Question › Question details; Test › Test details…; File › Package details (manifest, metadata)… | Pages › More in this package › Package details |
| Pakket importeren/exporteren | Dialogen | File › Open…, Import questions from another package…, Import from QTI 2.x… (later), Export package (.zip)…, Add files… | Startscherm; bestand op het venster slepen |
| XML-weergave | View **XML** — standaard alleen-lezen; "Edit XML" maakt hem bewerkbaar; toepassen alleen als het resultaat geldig QTI 3 is | Question › Show XML; View › XML | — |
| Preview | View **Try it** (F5), wisselt met Write | View › Try it; View › Try it side by side with Write; View › Try it in a separate window | Tab in de views-rij |
| Validatie | **Problems** + statusbalk | Tools › Check for problems (F7), Next problem (F8), Previous problem (Shift+F8), Validate package against the QTI 3 schema | Vlaggetje in Pages en op het object |
| Opslaan/openen | Startscherm; dialogen | File › Save / Save as… / Save a copy as single question (.xml)…; in Firefox/Safari: File › Download a copy (.zip)… | Statusbalk-knop met de opslagstatus; Ctrl/⌘+S |
| Instellingen | Dialoog *Settings* (thema, taal, standaardtaal van items, opslagvoorkeur, alle weergaven tonen, QTI-namen) | Windows/Linux: Tools › Settings…; macOS: QTI Editor › Settings… (⌘,) | — |
| Help | Help-venster | Help › QTI Editor Help (F1), Getting started, What is a package?, Search commands… | macOS: zoekveld van het Help-menu |

## Sneltoetsen (één tabel, in het prototype `K`)

| Actie | Windows/Linux | macOS | Opmerking |
|---|---|---|---|
| Opslaan / downloaden | Ctrl+S | ⌘S | In Firefox/Safari opent dit "Download a copy" |
| Try it aan/uit | F5 | F5 | Zoals "diavoorstelling starten" |
| Volgend / vorig probleem | F8 / Shift+F8 | F8 / ⇧F8 | ADR 0005 |
| Controleren | F7 | F7 | Zoals spellingcontrole |
| Properties aan/uit | F4 | F4 | |
| Volgende regio | F6 / Shift+F6 | F6 / ⇧F6 | Pages → Views → pagina → Properties → Problems → statusbalk |
| Menubalk | F10, Alt, Alt+letter | ⌃F2 (systeem) | Pijltjes links/rechts tussen menu's, omhoog/omlaag in het menu, Escape terug |
| Search commands | Alt+Q | ⇧⌘P | |
| Multiple choice invoegen | Ctrl+Alt+C | ⌥⌘C | |
| New question, Close | Ctrl+N, Ctrl+W | ⌘N, ⌘W | Alleen desktop: browsers geven deze toetsen niet af, dus de webversie toont er geen sneltoets bij |

## Aanvullend uit de startinventaris (04-qti3-scope)

Niet in de brief genoemd, wel een plek nodig:

| Onderdeel | Thuis |
|---|---|
| Context-declaraties (item en toets) | View Score (vraag) / View Scoring (toets), in dezelfde variabelentabel als response- en outcome-declaraties |
| Lookup-tabellen bij outcomes (match-/interpolation-table) | View Score › variabelentabel › rij uitklappen |
| Response-processing-fragmenten | View Score › Custom rules… |
| Template-block/-inline | View Write (Insert › Variable value… › "Show only when…"), opgesomd in View Variables |
| XInclude | View Write als ingesloten blok; bron in Properties |
| Adaptive selection (toets) | Toets, View Rules › Selection and ordering |
| Item-ref: categorieën, weights, variable-mapping, template-defaults | Toets, View Structure: vraag selecteren → Properties › More options |
| Pakket: afhankelijkheden en resource-typen | Dialoog Package details; Pages › Files |

Deze toewijzingen zijn een voorstel op schilniveau; de inhoud van elke weergave wordt in de
stappen 2–11 ontworpen.
