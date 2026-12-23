# Walkthrough: eerste keer als docent (ontwerper-d, 2026-12-23)

Basis: main 7a33916. Chromium 1440×900 via Playwright (e2e-build voor het bewerken, een gewone
webbuild voor opslaan en herstel, WebKit voor de download-route). Scripts staan buiten de repo
(`/home/mark/qti3-work/ontwerper-d/wt60/apps/web/zz-*.mjs`, `e2e/zz-first-use.spec.ts`). De rol: een
docent die de app opent en niets van QTI weet. Het systeem-dialoog van de bestandskiezer van
Chromium is in headless niet te zien; wat daar gebeurt, is niet beoordeeld.

Ernst: **H** hinderlijk, **K** klein. De eigenaar is een voorstel; de lead verdeelt.

## Wat de docent doet, en wat hij ziet

1. **Start** (01): een lege werkruimte met zes tegels onder "New": Item, Multiple choice, Short answer,
   Test, Shared text, Empty package. Rechts "Recent" (leeg) en "Good to know" ("Your work is saved as
   standard QTI 3 files…"). Links "Package – Nothing open.", rechts "Selection – Nothing open."
2. **Eerste vraag**: de tegel Item geeft een leeg blad met tab "Untitled item", links "Untitled
   package · Not saved yet". Typen gaat meteen goed (03). De docent typt de vraagtekst en zoekt dan
   hoe een vraag antwoorden krijgt: de knop **Insert question** in de werkbalk is goed te vinden.
3. **Insert question** (04) toont een lijst van 19 soorten, zonder groepen. Multiple choice, Short
   answer en Long answer zijn herkenbaar. Daarna komen Match pairs en Connect pairs, Custom question
   (PCI), Place an object on a picture.
4. **Multiple choice** (05): een blok met een leeg vraagveld ("Question or instruction (optional
   prompt)"), drie lege antwoorden A, B, C, per antwoord de knoppen Picture en Mark correct, onder het
   blok "Add answer". De cursor staat in het vraagveld. Rechts in de kantlijn staan meteen 4 "To do"-
   meldingen.
5. **Goed antwoord markeren** (09): "Mark correct" werkt; het antwoord krijgt een vinkje en een groene
   achtergrond en rechts verschijnt "Correct answer and points".
6. **Preview** (08): de vraag zoals een leerling hem ziet, met "Submit". Rechts een paneel vol
   instellingen.
7. **Opslaan** (10): het dialoog "Save package" met Name en drie keuzes (Package .zip, Package folder,
   Single item .xml). In Safari en Firefox (31) heet het "Download your package", met uitleg dat het
   werk in de browser blijft en dat de .zip een kopie is.
8. **Terugvinden** (22): na herladen staat op Start "Recovered: Untitled item – The editor closed
   unexpectedly. A recovered version of this work is available" met Open recovered version en Discard.
   "Recent" blijft leeg zolang er niets is opgeslagen.

## Wat goed werkt

- Een nieuw blad is meteen te beschrijven; er is geen dialoog of kies-eerst-een-type-scherm.
- De pakketlijst links laat de vraag meteen zien met de eerste regel tekst, niet met "Untitled item".
- De werkbalkknop **Insert question** is een duidelijke weg naar een vraag, ook zonder menu's.
- Het markeren van het goede antwoord staat op het blad zelf, naast het antwoord, in gewone woorden.
- Herstel na sluiten of herladen werkt en zegt wat er is (22). Safari en Firefox leggen eerlijk uit
  dat opslaan daar een download is (31).
- Preview toont de vraag zoals de leerling hem krijgt, met een melding dat een andere speler het anders
  kan tonen.

## Wat de docent hindert

| # | Ernst | Wat | Waar | Eigenaar | Status |
|---|---|---|---|---|---|
| 1 | H | **Tab, venstertitel en sluitvraag zeggen "Untitled item" terwijl de docent al een vraag typte.** De pakketlijst gebruikt de eerste regel tekst (woordenlijst regel 4), maar het tabblad, de titel van het venster en de vraag bij sluiten niet. Een docent met twee open vragen ziet twee keer "Untitled item". | 03, 05 | ontwerper-d | **opgelost** (Shell.tsx, Dialogs.tsx: dezelfde `itemNameOf` als de pakketlijst) |
| 2 | H | **Direct na het invoegen van een vraag staan er vier "To do"-meldingen** ("This answer is empty" drie keer, "Mark the correct answer"), met elk drie knoppen. De docent heeft nog niets fout gedaan. Drie gelijke meldingen op een rij lezen als een fout van de docent. Voorstel: gelijke meldingen samenvoegen ("3 answers are empty") en de knoppen in een uitklapper, of lege antwoorden van een zojuist ingevoegd blok pas melden bij Check. | 05, 06 | frontend-a11y-check (Problems) | open |
| 3 | H | **Twee plekken voor de vraag.** De docent typte de vraag al als gewone tekst; het nieuwe blok heeft nog een eigen vraagveld "Question or instruction (optional prompt)" waar de cursor staat. Wie verder typt (zoals de hint zegt) zet de eerste antwoordtekst in het vraagveld, zoals in 06 gebeurde. Voorstel: de cursor in het eerste antwoord laten staan als er al een alinea boven staat, of de tekst boven het blok bij invoegen in het vraagveld opnemen. | 05, 06 | frontend-editor | open |
| 4 | H | **"Match pairs" en "Connect pairs" in één lijst** zijn voor een docent hetzelfde. Ook "Place an object on a picture", "Drag pictures onto a picture" en "Custom question (PCI)" (afkorting zonder uitleg) zeggen niet wat de leerling doet. De lijst van 19 heeft geen kopjes en geen voorbeeld. Voorstel: groepen (Kiezen, Typen, Ordenen en koppelen, Op een plaatje) en een korte regel per soort. | 04 | ontwerper-b (woordenlijst) / jury | open |
| 5 | H | **De Start-tegel "Item".** Op Start staat "Item" naast "Test" en "Shared text". Een docent zegt "vraag", niet "item". De pakketlijst heet "Items", de zijbalk "Item 1 of 1". Het woord Item is ingeburgerd in de app maar niet in docentenpraat. Voorstel: de jury beslist over het woord (woordenlijst); als het blijft, een korte regel onder elke tegel ("A question without a type yet"). | 01 | jury / ontwerper-a | open |
| 6 | H | **Het tabblad Item in het rechterpaneel is vol vaktaal**: "Label", "Top heading level – Heading 1 is written as h2 / h1", "Adaptive", "More – changed" (wat is er veranderd?), "Stylesheets – This question has no stylesheets", "Title" staat leeg terwijl het tabblad een naam toont. | 42 | frontend-properties | open |
| 7 | H | **Preview is voor een docent te vol**: "Student needs", "Choose need by need", "Attempts", "Refuse an answer that is not valid", "Values from outside – Student / Test / Environment", terwijl hij alleen wil zien wat de leerling ziet. De standaardinstellingen kunnen dichtgeklapt onder één kop "Settings". Het kopje "This is one player: Citolab qti-components" noemt een productnaam. | 08 | frontend-overig (preview) | open |
| 8 | K | **"Save package" voor één vraag.** Een docent die één vraag opslaat, ziet "Save package", "Package (.zip)", "Package folder" en een naam "Untitled item" die niet de eerste regel van zijn tekst is. Voorstel: de naam vooraf invullen met de naam uit punt 1 en de eerste keuze uitleggen als "A file you can share (.zip)". | 10 | frontend-pakket-etiket | **opgelost** (naam volgt de vraag; dialoog heet Save; 'One file (.zip)', 'Folder of files', 'This question only (.xml)') |
| 9 | K | **Herstelkop "Recovered: Untitled item"** noemt de naam van de vraag niet, ook al staat er tekst in. "The editor closed unexpectedly" klopt ook niet na een gewoon herladen. | 22 | frontend-pakket-etiket | **opgelost** (koptekst met de naam van de vraag; tekst zegt niet meer 'closed unexpectedly') |
| 10 | K | **Chromium: Save opent de bestandskiezer van het systeem; er is geen melding vooraf** dat het bestand in een map van de docent komt, en na het opslaan blijft "Not saved yet" staan tot de statusregel bijwerkt. In headless niet te beoordelen. | 10, 11 | frontend-pakket-etiket | open, nakijken op een echt scherm |
| 11 | K | **"Good to know" begint met "standard QTI 3 files"**: voor een docent die niets van QTI weet is dat de eerste onbekende afkorting. Voorstel: "Your questions are saved as files that other test systems can read (QTI 3)." | 01 | ontwerper-a | **opgelost** ('files that other test systems can read (QTI 3)') |
| 12 | K | **Elke zes tegels hebben hetzelfde icoon.** Item, Test, Shared text en Empty package zijn op het oog alleen aan de naam te onderscheiden. | 01 | ontwerper-a | **opgelost** (eigen icoon per tegel) |
| 13 | K | **De werkbalkknop Save is een diskette zonder naam** en verandert in Safari en Firefox van betekenis (Download package). De tooltip noemt dat wel, maar het icoon niet. | 01, 31 | frontend-editor | **opgelost** (zichtbaar woord Save, in de download-modus Download; naam bleef Save / Download package (.zip)) |

## Opgelost in deze ronde

- **1**: tab, venstertitel en sluitvraag gebruiken dezelfde naam als de pakketlijst. Test:
  `apps/web/e2e/first-use-name.spec.ts` (tab en titel volgen de eerste regel; een lege vraag blijft
  "Untitled item").

- **Aanvulling (besluit lead)**: een nieuwe tabel begint zonder koprij, zoals in Word (de dialoog heeft
  "The first row names the columns" standaard uit; `insert.table` zet alleen een `thead` bij
  `header: true`). Zo geeft een nieuwe tabel geen drie AUTH-23-waarschuwingen; die komen pas als de docent
  zelf een koprij aanzet (Format › Table or Properties › Table › Header row) en leeg laat. Test:
  `apps/web/e2e/table-default.spec.ts`, `table.test.ts`.

- **K8, K9, K11, K12, K13** (ronde 2): zie de tabel. Test: `apps/web/e2e/first-use-start-save.spec.ts`
  (Chromium en WebKit) en `apps/web/src/shell/fileNameFrom.test.ts`. K10 bewust laten liggen.

## Schermafbeeldingen

Map `walkthrough-eerste-keer-2026-12-23/`.

| Nr | Wat |
|---|---|
| 01 | Start |
| 04 | Insert question: de lijst van 19 |
| 05 | Een nieuwe Multiple choice met vier To do-meldingen |
| 08 | Preview met het instellingenpaneel |
| 10 | Save package (Chromium) |
| 22 | Herstel na herladen |
| 31 | Download your package (WebKit) |
| 42 | Tabblad Item in het rechterpaneel |
