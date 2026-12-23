# Opbouw van Properties en het patroon voor toegankelijkheid

**Status:** besloten (lead, 2026-12-12). Voorstel van samenhang-ux op main `37755ad`; het werk wordt verdeeld volgens de bouwvolgorde.

**Bronnen:**
- `docs/ontwerpen/samenhang-2026-12-12/ux-jury.md`, P2-3 (Properties per soort) en P2-7 (bedieningsmodel per ontwerp);
- `toegankelijkheid.md` in dezelfde map: P2-4 (menu's met "later") en P2-5 (drie patronen voor toegankelijkheid);
- `docs/specs/woordenlijst.md` voor de termen, vooral W26 en V3 tot en met V8.

Dit is een bedieningsmodel, geen schermontwerp. Wat per soort in een sectie staat, blijft zoals de ADR's het besloten. Alleen de plek, de naam en de volgorde veranderen.

## 1 · Het paneel

- **Tabs.** Er zijn drie tabs, altijd in deze volgorde: **Selection** · **Item** (bij een toets **Test**, bij een gedeelde tekst **Shared text**) · **Accessibility**.
  - Nu heet de eerste tab "Properties", in een paneel dat ook "Properties" heet (`props.tabs.properties`).
  - Bij een toets staat er nu "Properties | Try the test" (`testView.side.try`). Try the test gaat naar Preview (woordenlijst W4).
- **Kop.** Bovenaan de tab staat de naam van de soort, zoals het kader op het vel hem noemt (woordenlijst W2). Daaronder staat het pad, klikbaar, voor wie naar de ouder wil.
  - Voorbeelden: **Picture** met pad "Item text › Paragraph"; **Match pairs** met "Item text"; **Feedback** met "Item text".
  - Nu staat er "Paragraph › Block" bij een plaatje en "Question" bij elke interactie.
- **Geen tellers in kopjes.** Nu staan er getallen achter de kopjes ("Look and classes 0", "Correct answer 4"); die verdwijnen.
  - Een sectie met een niet-standaardwaarde krijgt het woord "changed" in grijs. Dat telt niets en is voor een schermlezer een gewoon woord.
- **Openklappen.** Secties 1 tot en met 3 staan standaard open. Look en More staan dicht. Het paneel onthoudt per sectie (niet per soort) wat open stond.
- **Leeg.** Zonder selectie staat er "Nothing selected." en daaronder de knop **Item properties**. Een lege tab Accessibility zegt wat je kunt toevoegen, en verwijst niet naar een andere tab.

## 2 · Vaste secties van de tab Selection

Elke soort gebruikt deze secties, in deze volgorde. Een sectie die voor een soort niets heeft, ontbreekt. Een sectie komt nooit twee keer voor.

| # | Sectie (kop) | Wat erin staat | Voor |
|---|---|---|---|
| 1 | **General** | Wat het ding *is*: bestand, maat, titel, alineastijl, taal van de tekst, en bij feedback Where en When (als zin, zoals in Add feedback). | elke soort |
| 2 | **How students answer** | Aantallen (at most, at least), schudden, beperkingen ("Only allow …"), woordenteller, verwachte lengte, en hoe paren of gebieden gekozen worden. | vragen |
| 3 | **Correct answer and points** | Het goede antwoord (gelijk aan Mark correct op het vel), hoe punten worden gegeven, punten, maximum, Instructions for the scorer, en "Correct answer from the drawn values". | vragen; ook een antwoordveld en een getrokken waarde |
| 4 | **Selected part** | Instellingen van één deel van een vraag: een gebied, sleepgebied, sleepplaatje, object, punt of optie. De kop noemt het deel ("Area 2", "Left option 1"). | samengestelde vragen |
| 5 | **Look** | Stijlklassen, opmaakklassen, uitlijning, insprong, boxed, kaderhoogte, en "All styles and classes…". | elke soort |
| 6 | **More** | Namen voor de XML (Answer name, identifier), technische vlaggen (adaptive, time dependent, tool name), en als laatste het blok **Attributes** (gedeelde en eigen attributen). | elke soort |

Toegankelijkheid hoort niet in Selection. Ze staat altijd op de eigen tab (§T). Het gaat om de beschrijving, de leesvolgorde, de uitspraak, de alternatieven en ARIA.

### Vormregels binnen een sectie
- **Eén keuze uit een rij** (uitlijning Left/Centre/Right, insprong A little/More/Much) is een groep keuzerondjes of een knoppengroep met `aria-pressed`. Het is geen rij selectievakjes.
- **Labels** staan links en velden rechts, met één kolombreedte voor alle secties. Hulptekst staat onder het veld, in grijs, in de taal van de woordenlijst. Er staan geen regelcodes in (geen "TEST-04" en geen "XML Schema pattern"; die gaan naar de tooltip, zie woordenlijst regel 3).
- **Vrije tekstvelden voor identifiers** staan alleen in More. Een verwijzing naar iets anders (outcome, voorwaarde, variabele) is altijd een keuzelijst met gewone namen. Nu zijn Outcome "FEEDBACK" en Condition "RESPONSE_RIGHT" bij feedback nog vrije tekst.

## 3 · Toevoegen, verwijderen en bevestigen (alle panelen en vellen)

Dit geldt voor Properties, maar ook voor lijsten op het vel (antwoorden, opties, gebieden), voor de outline, de regelbladen en het pakketblad. Zo heeft de app één bedieningsmodel.

1. **Toevoegen.**
   - Een knop **Add …** (woordenlijst V3) staat onder de lijst of tabel waaraan iets wordt toegevoegd, links uitgelijnd.
   - Na het toevoegen staat de focus in het eerste veld van het nieuwe ding, en een melding zegt "<Ding> added."
   - Moet het nieuwe ding eerst iets weten, dan opent **Add …** een dialoog met het beletselteken (…).
   - Insert (V2) alleen voor de cursorplek; New (V1) alleen voor documenten.
2. **Verwijderen.**
   - Elke rij heeft een knop **Delete** met de naam van de rij in het toegankelijke label ("Delete area 2"). Die staat rechts in de rij, of in het rijmenu "⋯" als er meer acties zijn.
   - De Delete-toets doet hetzelfde op een rij of object met focus.
   - Er volgt geen bevestigingsvenster. Een melding zegt "<Ding> deleted. Ctrl+Z restores it." en Ctrl+Z herstelt het.
   - De focus gaat naar de volgende rij, of anders de vorige, of anders naar Add ….
   - **Uitzondering:** raakt het verwijderen andere documenten (een gedeelde tekst of mediabestand dat elders gebruikt wordt, een bestand uit het pakket), dan noemt een dialoog wat er elders verandert. De standaardknop is de veilige keuze.
3. **Ontkoppelen** heet **Remove … from …** (V5) en volgt dezelfde regels als verwijderen.
4. **Ongedaan maken en meldingen.**
   - Elke wijziging in Properties is één stap in de undo van het document.
   - Undo en redo melden zich: "Undone: <stap>." (toegankelijkheid.md P2-1).
5. **Dialogen.**
   - De bevestigknop noemt de handeling, en de andere knop heet Cancel.
   - Esc = Cancel. Na sluiten gaat de focus terug naar de opener.
   - Een dialoog *bewerkt*; Properties *toont* het resultaat als samenvatting met een knop "Edit…".
6. **Rijmenu en Shift+F10.**
   - Hetzelfde menu verschijnt op een object op het vel, een rij in een lijst, een knoop in de pakketboom en een rij in de outline.
   - De vaste volgorde: Edit/Open · Move up · Move down · Delete · Properties · Accessibility. Soortspecifieke acties staan tussen Edit en Move.
   - Rechtsklik opent hetzelfde menu. Nu gebeurt er bij rechtsklik niets, en Shift+F10 op de boom opent het menu van het vel (ux-jury P2-5).
7. **Verplaatsen.** Overal **Alt+Shift+↑/↓**, ook in het Edit-menu, dat nu Alt+↑ zegt.

## T · Eén patroon voor de toegankelijkheidsfuncties

**Keuze: Properties › Accessibility is de plek voor elke toegankelijkheidsinstelling.** Een dialoog alleen om één ding te schrijven dat meer ruimte nodig heeft. Een inline balk alleen voor een tijdelijke modus die op het vel werkt.

Waarom niet alles modaal of alles inline:
- Een modaal venster verbergt waar het ding staat. De docent wil zien welke alinea of welk plaatje hij beschrijft.
- Een inline balk duwt het vel weg; op 720 px hoogte staan er nu al drie stroken boven het vel.
- Properties volgt de selectie, net als Word's Format-paneel, en is met F6 bereikbaar.

### T1 · De tab Accessibility (altijd dezelfde vijf secties, in deze volgorde)

| # | Sectie | Wat | Bewerken |
|---|---|---|---|
| 1 | **Description** | Description (alt), "Decorative only", Long description | Velden in de tab; Long description via een dialoog "Edit…" |
| 2 | **Alternatives** | Gesproken tekst, vertaling, eenvoudiger tekst, gebarentaal, braille, … (catalog-kaarten van dit object) | Lijst met Add an alternative… (dialoog) en per rij Edit… en Delete |
| 3 | **Speech** | Uitspraak, pauzes en nadruk van woorden in dit object, Do not read aloud, leesvolgorde (graphic) | Lijst met Add pronunciation… (dialoog) en per rij Delete |
| 4 | **Glossary** | Woorden van dit object in het glossarium | Lijst met Add to the glossary… (dialoog) en per rij Remove from the glossary |
| 5 | **Screen reader** | Alle ARIA-eigenschappen van dit object (label, role description, live, …) | Velden in de tab |

Een sectie zonder inhoud zegt in één zin wat erin kan, met de Add-knop. Er staat nooit "The ARIA attributes of this object are in Properties › Attributes".

### T2 · Op itemniveau (tab Item, sectie "Accessibility and tools")
- **Tools for students.** Rekenmachine, liniaal en andere tools (woordenlijst W13): een lijst met Add a tool… (dialoog) en Delete. Dit vervangt "+ Tool" boven het vel.
- **All alternatives in this item…** opent het overzicht (de huidige catalogustabel). Een overzicht is een dialoog, omdat het het hele item beslaat.

### T3 · Tijdelijke modi (inline balk boven het vel)
- **Read aloud.** De balk sluit met Esc, staat in de F6-ring en zet de focus terug op de opener (toegankelijkheid.md P2-5).
- **Student needs** komt in Preview (woordenlijst W18). Het is één keuzelijst bovenaan de Preview settings; wat de student dan krijgt staat in Try it ("What this student gets"). Dit vervangt de link "Simulate PNP" in de statusbalk, het venster "Preview with student needs…" en "Supports the student asks for" in het paneel.

### T4 · Toegang
- Shift+F10 op een object heeft altijd **Accessibility**, dat naar T1 gaat met de focus op de eerste sectie.
- Snelkoppelingen in het objectmenu, zoals Edit description… en Add to the glossary…, openen hetzelfde als de Add-knop in T1.
- Het menu Format › Accessibility (nu Speech, Screen-reader label en Language of selection, met "later") en Item › Accessibility… gaan naar T1 en T2. Er staat geen "later" meer (toegankelijkheid.md P2-4).
- De bovenbalk van het vel houdt alleen "Show as", "Paragraph marks" en de knop Read aloud. "With this question the student may use" en "Alternatives…" verdwijnen naar T2 en T1.

## 4 · Per soort: de nieuwe opbouw en de afwijkingen nu

**Lezen van de tabel.**
- *Nu* = de kopjes zoals de app ze op `0e0e00e` en `37755ad` toont.
- *Plek* = het bestand dat de secties tekent; alle paden onder `apps/web/src/shell/`.
- *Wordt* = de secties uit §2.
- Sleutels staan in de woordenlijst onder W26.

| Soort | Nu | Plek | Wordt | Afwijkingen die weg moeten |
|---|---|---|---|---|
| Alinea, kop, lijst | Paragraph · Language of this text · Look and classes · Advanced · Attributes | `PageProperties.tsx` (`page.props.look`, `page.props.advanced`) | General (stijl, taal) · Look · More | "Look and classes" en "Advanced" hernoemen. Uitlijning en insprong zijn nu selectievakjes. |
| Plaatje | Paragraph › Block · Advanced · Attributes | `PageProperties.tsx`, `a11y/AltTextPanel.tsx` | General (bestand, Change picture…, breedte, hoogte, proporties) · Look · More | Er zijn geen eigen secties. Bestand en maat zijn nu niet te zien. De beschrijving zit alleen in Shift+F10 en in Accessibility. |
| Formule (equation) | Paragraph › Block | `PageProperties.tsx`, `PageDialogs.tsx` | General (Edit equation…, read aloud as) · Look · More | Er zijn geen eigen secties (ontwerper-a b4). |
| Getrokken waarde | Paragraph › Block, of "Value in this text" · More | `template/FieldProperties.tsx` (`template.field.title`, `template.field.more`) | General (welke waarde, hoe getrokken, "Use in equations") · Look · More | Het vinkje "In formulas" zit nu onder Scoring › Variables (ontwerper-a b3). |
| Feedback (blok, inline) | Feedback: Show or hide · Outcome · Condition (vrije tekst) · Look and classes · Advanced · Attributes | `PageProperties.tsx` (r. 404–440 in de ontwerptrouwronde) | General (Where en When als zin, zoals Add feedback) · Look · More | Outcome en Condition zijn kale identifiers (ADR 0042, herstelpunt 3). |
| Pop-up feedback | Niet als selectie; alleen in Structure | `feedback/` | Zelfde als feedback | Er is nu geen Properties. |
| Instructions (rubric) | Alinea-properties | `PageProperties.tsx` | General (voor welke rol: student, scorer, …) · Look · More | De rol is nu niet zichtbaar in Properties. |
| Multiple choice, Put in order | How students answer · Correct answer · Answer variable and more · Scoring · Attributes | `interactionProps/choice.tsx`, `interactionProps/index.tsx` (`page.props.scoring.mode`) | How students answer · Correct answer and points · Look · More | Scoring staat als losse sectie na "Answer variable and more". |
| Long answer | How students answer · Correct answer (met Scoring erin) · Look · Restrict the answer · Answer variable and more · Attributes | `interactionProps/extendedText.tsx` | How students answer (met Only allow) · Correct answer and points (met Instructions for the scorer) · Look · More | "Restrict the answer" is nu een eigen sectie. Scoring staat elders dan bij meerkeuze. "For the scorer" is een vinkje zonder uitleg. |
| Short answer | How students answer · Restrict the answer · Look | `interactionProps/textEntry.tsx` | How students answer · Correct answer and points (Accepted answers, ook in Properties) · Look · More | Goede antwoorden zitten nu alleen in de popover op het vel. |
| Dropdown in text, Slider, PCI | How students answer · Correct answer · Look | `inlineChoice.tsx`, `slider.tsx`, `pci.tsx` | How students answer · Correct answer and points · Look · More | Scoring en More ontbreken of verschillen per soort. |
| Match pairs | Pairs students may make · Look · This item · Attributes · Answer variable and more · Scoring · Attributes | `interactionProps/match.tsx` (`page.props.pairs.*`) | How students answer · Correct answer and points · Selected part (Left option 1) · Look · More | Attributes staat er twee keer. "This item" botst met W1. De volgorde wijkt af. |
| Connect pairs, Drag words into gaps, Select words | How students answer · Correct answer | `associate.tsx`, `gapMatch.tsx`, `hottext.tsx` | Als Match pairs | Look, Selected part en More ontbreken. |
| Click areas, Put areas in order, Connect areas | How students click / How students order / How students connect · Correct areas · This area · This picture · Reading order | `graphicHotspot.tsx`, `graphicOrder.tsx`, `graphicAssociate.tsx`, `graphicShared.tsx` | How students answer · Correct answer and points · Selected part (Area 2) · General (het plaatje) · Look · More | Er zijn drie namen voor How students answer. "This picture" hoort in General. Reading order hoort in Accessibility › Speech. "This area" staat dubbel in `graphicShared.tsx`. |
| Drag pictures onto a picture | How students answer · Correct pairs · Pictures and labels · Drop areas · This area · This picture · Look · Look · Answer variable and more · Scoring · Attributes | `graphicGapMatch.tsx`, `graphicShared.tsx` | Als hierboven | Look staat er twee keer. Correct pairs en Scoring staan apart. |
| Click a point, Place an object | How students click · Correct point · This object · Accessibility | `graphicSelectPoint.tsx`, `graphicPosition.tsx`, `graphicPointA11y.tsx` | Als hierboven | De sectie Accessibility hoort niet in Selection; die verhuist naar T1. |
| Media, Upload, Drawing, Hint button | How students answer · Correct answer · Look · "The file as the page loads it" | `media.tsx`, `upload.tsx`, `drawing.tsx`, `endAttempt.tsx` | General (bestand) · How students answer · Correct answer and points · Look · More | De bestandssectie heeft een eigen naam (`page.own.mediaFile`). |
| Embedded object, Included file, Custom question (old style) | Embedded object · Included file · Custom question (old style) | `ObjectProperties.tsx`, `include/IncludeProperties.tsx`, `custom.tsx` | General · Look · More | Elke soort heeft nu een eigen kopnaam. |
| Item (tab) | General (Title, Label, Language, Adaptive) · More options | `PropertiesPanel.tsx` (`props.section.general`, `props.section.moreOptions`) | General · Accessibility and tools (T2) · More | "More options" wordt More. Het Item-menu (Item properties…) opent deze tab. |
| Toets: test, part, section, item-verwijzing | General · Section file · Selection · In section above · Time · Session · Links · Rules · More at this level · In file · Rule | `test/TestProperties.tsx` (`testView.props.*`) | Tabs **Selection** (wat in de outline gekozen is) · **Test** (de toets als geheel: dezelfde secties voor het hoofdknooppunt) · **Accessibility** (overzicht). Secties: General · Selection and order · Time · Attempts and review (nu "Session") · Conditions and jumps (nu "Links", "Rules", "Rule") · Look · More | "More at this level" wordt More. "Try the test" verdwijnt als tab. Het identifierveld met "(TEST-04)" verhuist naar More. |
| Gedeelde tekst | Eén weergave zonder tabs | `shared/StimulusProperties.tsx`, `PropertiesPanel.tsx` | Tabs **Selection** (wat in de tekst gekozen is, zoals bij een vraag) · **Shared text** (General: titel, taal · Look: stylesheets · More: identifier, label, tool, Attributes) · **Accessibility** (de vijf secties van T1 voor het gekozen deel van de tekst) | Een gedeelde tekst in het pakketblad (`doc.view==='shared'`) houdt de weergave zonder tabs. |
| Pakket (tab Package) | Eigen weergave | `package/PackageProperties.tsx` (`PackageWhole`) | Tabs **Selection** (de regel met de focus in de pakketlijst) · **Package** (General · **Metadata** · More) · **Accessibility** (overzicht, zie hieronder) | Metadata is het label van het manifest (LOM: titel, beschrijving, trefwoorden, status), hetzelfde `Label` als de knop "Edit the label" in de pakketlijst; dezelfde velden en dezelfde undo. |

#### Aanvulling: Accessibility bij een toets en een pakket (stap B)
Op het niveau van een toets of een pakket valt in QTI weinig toegankelijkheid in te stellen. Een lege staat met "toevoegen" zou misleiden. De tab Accessibility toont daarom een **overzicht van de onderdelen** (`a11y/PartsOverview.tsx`, `a11y/partsOverview.ts`):
- één rij per vraag en gedeelde tekst: naam, soort, het aantal problemen uit Accessibility problems (de regels van `A11Y_RULES`, zoals de pakketcontrole ze vindt) of "No problems";
- bij een toets de onderdelen die de toets bereikt (via secties en de gedeelde tekst van een vraag), bij een pakket alle;
- per rij de knop "Open", met de naam van het onderdeel in de toegankelijke naam. Die opent het onderdeel op zijn tab Accessibility (`controller.openProperties('accessibility')`).
Een gedeelde tekst heeft wel iets in te stellen en krijgt dus de vijf secties van T1.

### Wat buiten Properties al een afwijkend model heeft (§3 en §T toepassen)
- **Bovenbalk van het vel.** "+ Tool", "Alternatives…", "Read aloud" en "With this question the student may use" (`a11y/MaterialsLine.tsx`, `a11y/CatalogDialog.tsx`, `a11y/ReadAloud.tsx`) gaan naar T1, T2 en T3.
- **Statusbalk.** "Simulate PNP" (`a11y/SimulateButton.tsx`) gaat naar T3.
- **Preview.** "Supports the student asks for" en "Properties of this sitting" (`preview/`, `a11y/SittingSupports.tsx`) worden Preview settings, met één keuze voor Student needs.
- **Toetsoutline.** 13 omkaderde knoppen in vier rijen (`test/TestView.tsx`) worden een werkbalk zoals die van het vel, met een overloopmenu. Add en Delete volgen §3.
- **Kaders op het vel.**
  - "+ Left item", "+ Right item", "Add label", "Add picture" (zonder Choose file…), "Add area", "Done" en "Remove" volgen §3 en V3 tot en met V7.
  - Picture… gebruikt overal dezelfde dialoog met Choose file… (ux-jury P1-1).
- **Pakketboom.** Hij krijgt het rijmenu van §3.6.

## Volgorde van bouwen (voorstel)

1. **De paneelvorm.** Tabs, kop, geen tellers, de vaste sectievolgorde en More met Attributes als laatste. Dat is één component voor alle soorten; omvang M.
2. **§3 Add, Delete en meldingen** in alle lijsten; omvang M.
3. **De tab Accessibility (T1) en de bovenbalk (T2 en T3)**; omvang M.
4. **Per soort de secties verhuizen**, volgens de tabel in §4. Dat kan per eigenaar van de interactie-editors, parallel; omvang S per soort.

Elke stap krijgt een test die per soort de kopjes en hun volgorde controleert. Zo'n test is eerst rood en voorkomt dat een nieuwe soort weer een eigen opbouw krijgt.
