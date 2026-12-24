# Doorloop: het QTI 2.x-corpus openen als docent (24 december 2026)

Ontwerper-a, opdracht van de lead. Basis: main 173ca68 met de stapel van ontwerper-a (1–5). Die
stapel raakt de import niet.

Het hele 2.x-corpus is geopend via *Open*, zoals een docent dat doet:

- `items.zip`: 57 vragen, QTI 2.2;
- de twee CAT-pakketten, CitoCat en EchoAdapt: elk 11 vragen en een adaptieve toets;
- de 39 losse QTI 2.1-vragen uit `spec/examples-qti21`, één voor één.

Per pakket is gekeken naar drie dingen: de importmelding (met *Show details*), de Problems-lijst en
de preview. Per vraag ook naar de importmelding van die vraag, de tellers in de statusbalk, de
Problems van de vraag en *Preview* (Ctrl+F2).

Het script is `walk/zz-qti2-walk.spec.ts` in de werkmap van ontwerper-a. De uitkomst per vraag
staat in `walk/qti2-report.json`.

## Oordeel per pakket

| Pakket | Importmelding | Problems | Preview |
| --- | --- | --- | --- |
| items.zip (57) | Leesbaar, maar lang: 94 wijzigingen, 28 fouten, 108 waarschuwingen. Wat telt, verdrinkt in ruis (H4, H6) | Op pakketniveau één zin met een knop naar *Not right yet* (goed). Per vraag vaak technisch (H3) | 52 vragen starten. **5 vragen laten de app crashen bij openen (B1)**. 3 grafische vragen geven een stille fout in de speler (H1) |
| CAT CitoCat | Duidelijk; de bestanden voor adaptieve selectie zijn netjes benoemd | 16 waarschuwingen over identifiers, onleesbaar voor een docent (H3) | De toets start. De adaptieve sectie valt weg en de marge zegt dat (K1) |
| CAT EchoAdapt | Idem; 1 fout die nergens in beeld komt (H2) | Idem | Idem, met "Not drawn: CAT01 … CAT09" |
| 2.1, los (39) | Per vraag duidelijk | Bij een los bestand heet een ontbrekende afbeelding "not in the package" (K3) | Alle 39 starten. 3 grafische vragen geven dezelfde stille fout (H1) |

## B-punten (blokkerend)

- **B1. XML-commentaar in de tekst van een vraag laat de app crashen.** Het scherm wordt wit en er
  is niets meer te doen ([01](walkthrough-qti2-corpus-2026-12-24/01-wit-scherm.webp)). Dit gebeurt
  bij 5 corpusvragen: Example02, beide Example03's, Example05 en "Find side…". Een QTI 3-item met
  `<!-- … -->` in een alinea doet het ook. Het gaat dus niet alleen om de import.
  - Oorzaak: in `packages/editor/src/page/feedbackQuestions.ts:25` staat
    `xml?.attributes['response-identifier']`. Voor een commentaar maakt `mapping.ts:164` een
    `opaque_inline`/`opaque_block` waarvan `xml` een commentaarnode is, zonder `attributes`.
  - Aangeroepen vanuit `ModalFeedbackPanel.tsx:30`.
  - Eigenaar: **frontend-editor** (gemeld 24-12).
- **B2. Eén vraag haalt de hele app onderuit, en daarna is het pakket weg.** Er is geen vangnet
  rond een document. Na herladen staat er "Nothing open", hoewel de statusbalk vlak daarvoor
  "Unsaved changes · kept for recovery" zei. Dat is gezien in de browseromgeving van de e2e; de
  desktop is niet nagegaan. Eigenaar: wijst de lead toe (gemeld 24-12).

## H-punten (hoog)

- **H1. Een grafische vraag geeft in de preview een fout die de docent niet ziet.** Het gaat om
  *Airport Locations* (position object), *Low-cost Flying* (graphic associate) en *UK Airports*
  (hotspot); van de 2.1-vragen om `graphic_associate`, `hotspot` en `position_object`. De preview
  zegt "The preview started" en "Answer the question", maar de speler gooit fouten: `img` is
  null in `positionShapes`/`graphicSize` en in `QtiPositionObjectInteraction.firstUpdated`
  ([03](walkthrough-qti2-corpus-2026-12-24/03-stille-spelerfout.webp)).
  - Citolab 9.6.2 zoekt alleen naar `<img>`. De geconverteerde vragen hebben de afbeelding als
    `<object type="image/…">`, en QTI 3.0 staat dat toe.
  - De vraag ziet er goed uit, maar de hotspots of het sleepbare object werken niet.
  - Eigenaar: **ontwerper-a** (Citolab-adapter).
  - *Opgelost*: in de kopie voor de speler wordt de afbeelding van een grafische interactie een
    `img`, met hetzelfde bestand, dezelfde maat en de tekst als `alt` (`adaptForPlayer`, stap 4).
    De notitie boven de vraag zegt dat. Issue 23 in `citolab-issues.md`; e2e
    `preview-graphic-object.spec.ts`.
- **H2. De tellingen in de pakketmelding en in de vraag kloppen niet met elkaar.**
  - Bij CAT02–CAT09 zegt de pakketmelding "1 changed, 1 needs attention". Open je de vraag, dan
    staat er "nothing is left to look at" en zijn er geen tellers.
  - *Chocolate Milk* "3 need attention" wordt in de vraag "2 warnings".
  - EchoAdapt zegt "1 error". Die fout staat niet in de lijst van de toets en niet bij een vraag.
  - Een docent die zoekt wat er mis is, vindt het niet.
  - Eigenaar: **frontend-overig** (importbalk).
- **H3. Problems-meldingen in technische taal.** Voorbeelden uit het corpus, met hoe vaak ze
  voorkomen:
  - "The identifier "i15211315856879705" differs from the identifier "i15211305971467662" of
    the item it points to." (16×, CAT). Een docent kent geen identifiers. De vraag heeft een
    naam (CAT03) en de melding zou moeten zeggen wat er gebeurt en wat te doen.
  - "The correct answer value "C1 circle" does not match the answers of this question (Drag
    words into gaps), or its parts are in the wrong order." (12×)
  - "The variable "the answer" holds single float, but the formula gives single integer."
  - "Input 1 of member must be single any type, found multiple identifier." en "Input 2 of
    member must be multiple/ordered any type, found single identifier."
  - "The result "Feedback" holds multiple identifier, but the formula gives single identifier."
  - "match compares numbers with decimals exactly, which is unreliable: use equal or
    equal-rounded."
  - Eigenaar: **model-validatie**. Dit hoort bij de lopende audit van de regels in
    `spec/rules/catalog.json`.
- **H4. "This document has no language" staat bij 88 van de 108 geopende vragen.**
  - Het is de meest voorkomende waarschuwing en de enige bij de meeste vragen. Wat er echt mis
    is, raakt erdoor ondergesneeuwd: de items.zip-melding telt 108 waarschuwingen.
  - Voorstel: neem bij import de taal van het pakket of van de app over en meld dat als
    "Changed". Of geef op pakketniveau één handeling: "Set the language of 57 questions".
  - Kleiner punt: "This document" is hier een vraag.
  - Eigenaar: **model-validatie** (regel en tekst) en **frontend-overig** (import). De lead
    verdeelt.
- **H5. Problems voegt herhaalde meldingen niet samen.** *Charting Data* heeft 16 fouten, maar dat
  zijn 5 verschillende: "C1 circle" staat er 3 keer, "C3 star" 4 keer. De to-do's worden sinds
  173ca68 samengevoegd, Problems nog niet. Eigenaar: **frontend-overig**.
- **H6. De lijst Items in de pakketmelding helpt niet bij kiezen.**
  ([02](walkthrough-qti2-corpus-2026-12-24/02-pakketmelding.webp))
  - De volgorde is die van het manifest, niet het alfabet van de boom ernaast.
  - Twee vragen met dezelfde titel (*Unattended Luggage*, *Composition of Water*, *Writing a
    Postcard*, *Chocolate Factory*) zijn niet uit elkaar te houden.
  - Fouten en waarschuwingen staan samen onder "need attention". Daardoor zie je niet welke
    vragen Export tegenhouden.
  - "Changed: The standard scoring is now named the way QTI 3.0 names it. Nothing changes for
    the student." staat er 76 keer.
  - Voorstel:
    - eerst de vragen met fouten, dan die met waarschuwingen, dan de rest;
    - bij dubbele titels de bestandsnaam erbij;
    - wijzigingen die voor de leerling niets veranderen, samenvoegen tot één regel.
  - Eigenaar: **frontend-overig**.
- **H7. Bij veel open vragen loopt de tabbalk over zes regels.** Na het openen van een pakket
  en zijn vragen staan de tabs over zes regels en duwen ze de pagina naar beneden
  ([04](walkthrough-qti2-corpus-2026-12-24/04-toets-cat.webp)). Twee pakketten geven twee tabs
  "Packing list" die niet van elkaar te onderscheiden zijn. Word houdt één regel aan. Eigenaar:
  wijst de lead toe (shell).

## K-punten (klein)

- **K1.** In *Try the test* van de CAT-toets staat "Adaptive selection in section
  "assessmentSection-2" is not simulated". Dat is de identifier; de sectie heet "Section 2".
  Eigenaar: ontwerper-a. *Opgelost*: een sectie in een melding heet naar haar titel
  (`plainValue`, sleutel `section`); met *Show QTI names* staat de identifier erachter.
- **K2.** De CAT-toets toont "Players can differ: The player does not keep time limits", maar de
  toets heeft geen `max-time`: alleen lege `timeLimits`. De opmerking hoort er alleen bij een
  echte tijdsgrens. Eigenaar: ontwerper-a. *Opgelost*: alleen `qti-time-limits` met `max-time`
  telt (`fixedDiffers` in TestPreview).
- **K3.** Bij een los geopend bestand heet een ontbrekende afbeelding "not in the package". De
  docent opende geen pakket. Beter: "is not next to this file". Eigenaar: model-validatie.
- **K4.** Na het openen van items.zip toont *Selection* rechts `airport.png` ("Uses nothing").
  De docent heeft dat niet gekozen. Eigenaar: frontend-overig.
- **K5.** Bij een vraag met alleen de taalwaarschuwing zegt de importbalk "1 warning needs your
  attention". *Show details* toont dan alleen "Changed: …". Waar die waarschuwing staat, zegt de
  balk alleen als er niets veranderd is ("Warnings about the content are in the margin and in
  Problems"). Eigenaar: frontend-overig.

## Wat goed ging

- De importmelding zegt altijd in één zin wat er gebeurde en dat het origineel blijft zoals het
  is.
- De pakket-Problems wijst met één knop naar *Not right yet*.
- Alle 106 vragen die niet crashen, starten in de preview.
- Vragen voor beoordelaars zeggen in de marge waarom iets niet getoond wordt.
- De bestanden voor adaptieve selectie in de CAT-pakketten zijn in gewone woorden benoemd ("kept
  as it is").

## Niet gedaan

- Niet geantwoord in elke vraag; alleen gestart. Scoringsverschillen tussen de editor en de
  speler zijn hier dus niet gezien.
- WebKit en de desktop zijn niet doorlopen.
