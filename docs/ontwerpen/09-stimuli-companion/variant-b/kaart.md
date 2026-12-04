# Variant B (stap 9) — kaart: waar zit elk element en attribuut

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron en tests:
[bron/](bron/). Volledigheid volgt [spec-brief.md](../spec-brief.md) (`spec/coverage/stimulus.json`:
3 elementen, 67 attribuutrijen; companion materials uit `catalog-toegankelijkheid.json`).

**Klikbaar** = zit in het prototype en is getest in `bron/paths.mjs`. **Ontwerp** = de plek staat
vast in dit ontwerp, maar is niet uitgewerkt in het prototype.

## Leeswijzer

Een gedeelde tekst (stimulus) werkt als een **koptekst in Word**: hij staat grijs op het vel van
de vraag, op de plek waar de kandidaat hem ziet, en je bewerkt hem pas als je erin stapt (Enter of
dubbelklik). Dan wordt de vraag grijs en inactief, en een balk zegt welke vragen de tekst
gebruiken. De eerste toetsaanslag wordt tegengehouden: "It is used by 4 questions: q1, q2, q3, q4.
The change appears in all of them." Na *Change it in all 4* typ je door. Esc of een klik in de
vraag brengt je terug, zoals in Word.

| Waar | Wat |
|---|---|
| Werkbalk | *Make shared text…* (Ctrl+Alt+S), *Insert shared text…* (Ctrl+Alt+T), *Materials…*, *QTI names* |
| Links: *Package* | Twee lijsten: *Questions* (meervoudige selectie: Space, Shift+↓, Ctrl+klik) en *Shared texts* ("used by n questions"). Onder elke vraag: rekenmachine en gedeelde teksten; een kapotte verwijzing in rood. *Materials for n questions…* onderaan |
| Midden: het vel | Blokken als opties (↑↓, Shift+↓ selecteert). Een gedeelde tekst is een grijs blok met een label: "Shared text · The life of a bee · used by 4 questions", rechts waar hij staat |
| Midden: eigen tab | Een gedeelde tekst als eigen document: "Shared text (stimulus) · no questions, no scoring · used by n questions"; *Insert › Question* staat uit |
| Rechts: Properties | Bij een vraag: *Shared texts* (met *Place…*, *Remove*), *Materials*. Bij een gedeelde tekst: *Used by* (met *Remove* per vraag en *Use in other questions…*), *Look*, *Alternatives*, *More* |
| Problems | Alles uit `validatePackage`, met een knop als er een oplossing is |
| Statusbalk | *Page* / *XML* (van het open document) / *Package* (het manifest) |

## `qti-assessment-stimulus` (`info§4.3`)

| Spec | Waar | Status |
|---|---|---|
| `identifier`! | *More › Name*; bij maken afgeleid van de titel (`the-life-of-a-bee`), alleen-lezen | Klikbaar |
| `title`! | Properties › *Title*; wijzigt ook de `title` van elke `qti-assessment-stimulus-ref` | Klikbaar |
| `label` | *More › Label* | Klikbaar |
| `xml:lang` | *More › Language*; bij maken overgenomen van de vraag | Klikbaar |
| `tool-name`, `tool-version` | Door de editor geschreven, niet zichtbaar | Klikbaar (in XML) |
| `data-*` | Gelezen en bewaard (EXT-01) | Ontwerp |
| `qti-stylesheet`* | *Look*: "Styled with reading.css. It applies only to this shared text, not to the questions around it." Bij *Make shared text* gekopieerd van de vraag (href opnieuw berekend) | Klikbaar |
| `qti-stimulus-body` | Het vel van de tab; zelfde blokken als een item (ADR 0019) | Klikbaar (tekst, kop, afbeelding, tabel) |
| ↳ MathML, `audio`, `video`, lijsten, `figure`, HTML5-secties, `xi:include` | *Insert* zoals in een item (stap 2), zonder *Question* | Ontwerp |
| ↳ geen interacties, feedback, template content, printed variables, rubric blocks | *Insert › Question* uit; *Make shared text* weigert een selectie met een vraag: "A question cannot go into a shared text (ADR 0015)" | Klikbaar |
| `qti-catalog-info` | *Alternatives*; het glossarium gaat mee bij *Make shared text* ("The glossary for “pollen” moves along: it only works inside the shared text") | Klikbaar |

## `qti-stimulus-body` (`info§5.137`, attributen nieuw in 3.0.1)

| Spec | Waar | Status |
|---|---|---|
| `data-catalog-idref` (op inhoud) | Een glossariumwoord (stippellijn), zoals in stap 7; verwijst naar een catalog in de stimulus zelf (CAT-01) | Klikbaar |
| `data-qti-suppress-tts`, `lang`, `xml:lang`, `dir` op inhoud | Zoals in een item (stap 7, stap 2) | Ontwerp |
| `id`, `class`, `label`, `lang`, `xml:lang`, `dir` op `qti-stimulus-body` zelf | Niet getoond; de taal staat op de root. Gelezen en bewaard | Ontwerp |
| `role`, 47 `aria-*` op `qti-stimulus-body` | Niet getoond (een docent zet geen ARIA op de hele tekst). Gelezen en bewaard; bij 3.0.0-materiaal ontbreken ze | Ontwerp |
| `data-*` | Gelezen en bewaard | Ontwerp |

## `qti-assessment-stimulus-ref` (`info§7.6`) en de plaats in het item

| Spec | Waar | Status |
|---|---|---|
| element, na de declaraties | Geschreven door *Make shared text*, *Insert shared text*, *Use in other questions* | Klikbaar |
| `identifier`! | Door de editor (`STIM-BEES`, uniek per item: `-2`, `-3`) | Klikbaar |
| `href`! | Door de editor, relatief vanaf het item (`../stimuli/the-life-of-a-bee.xml`) | Klikbaar |
| `title` | De titel van de stimulus; gaat mee bij hernoemen | Klikbaar |
| `data-*` | Gelezen en bewaard | Ontwerp |
| Meerdere per item | Pad 4: *Bee facts* naast *The life of a bee* in q3 | Klikbaar |
| `data-stimulus-idref` + `class="qti-shared-stimulus"` (`impl` §3.7) | *Place…* › *Above the question*, of *Show it here* bij maken: een lege `div` op die plek | Klikbaar |
| Naast de vraag (ADR 0040) | *Place…* › *Left/Right of the question*: `qti-layout-row` met twee kolommen; de docking-`div` alleen in de stimuluskolom. *Width of the shared text*: 4/8, 5/7, 6/6 (standaard), 7/5, 8/4, altijd samen 12, geen offsets. Dialoog en Properties zeggen dat een player zonder lay-out-CSS links boven en rechts onder de vraag zet | Klikbaar |
| Zonder plaats | *Where the player decides*: alleen de ref, geen `div`; het vel toont hem bovenaan met dat label | Klikbaar |

## Companion materials (`info§5.33`), voor één of meer vragen

*Materials…* werkt op de selectie in het pakket (of op de open vraag). Bij verschil zegt een veld
"Different — keep each", zoals Word bij gemengde lettertypen; de tabel eronder markeert de
afwijkende vraag met *Make the same* (neemt de waarden van de meerderheid over).

| Spec | Waar | Status |
|---|---|---|
| `qti-companion-materials-info` | *Materials…*; per vraag geschreven (QTI kent geen toetsniveau, ADR 0015 punt 3) | Klikbaar |
| `qti-calculator` › `qti-calculator-type` | *Calculator*: Basic / Standard / Scientific / Graphing | Klikbaar |
| ↳ `qti-description`! | Afgeleid ("Scientific calculator") | Klikbaar |
| ↳ `qti-calculator-info` | Per vraag, stap 7 (*More › Calculator from a file*) | Ontwerp |
| `qti-rule` › `qti-rule-system-si` | *Ruler › 30 cm, millimetres* | Klikbaar |
| `qti-rule` › `qti-rule-system-us` | *Ruler › 12 inches, 1/16 inch* | Klikbaar |
| ↳ andere lengtes en schaalverdelingen | Per vraag, stap 7 | Ontwerp |
| `qti-protractor` › `qti-increment-us` (Degree) | *Protractor › Degrees* | Klikbaar |
| `qti-protractor` › `qti-increment-si` (Radian) | *Protractor › Radians* | Klikbaar |
| `qti-digital-material` (`qti-file-href`, `mime-type`, `label`) | Per vraag (*Properties › Materials*); in de tabel onder *Other*; CAT-03 als het bestand ontbreekt | Klikbaar (in model, XML en controle) |
| ↳ `qti-resource-icon` | Per vraag, stap 7 | Ontwerp |
| `qti-physical-material` | *On the table* (tekst) | Klikbaar |
| Eigen elementen (andere namespace) | Gelezen en bewaard; in de tabel onder *Other* | Ontwerp |
| Volgorde | Altijd calculator, rule, protractor, digital, physical (XSD) | Klikbaar |
| PNP `calculator-on-screen` | Niet hier: de PNP zegt óf een kandidaat een rekenmachine krijgt, het item welke (stap 7) | Ontwerp |

## Het pakket

| Spec | Waar | Status |
|---|---|---|
| Stimulus als resource `imsqti_stimulus_xmlv3p0` | Gemaakt bij *Make shared text*; zichtbaar in *Package* (statusbalk) | Klikbaar |
| `dependency` van item naar stimulus | Geschreven bij elk gebruik; bij een geïmporteerd item met een gat: PKG-03 met *Add the dependency* | Klikbaar |
| Gedeelde media (`webcontent` + dependencies) | Een bestand dat twee documenten gebruiken (`reading.css`) wordt een eigen resource | Klikbaar |
| Een sectie per stimulus met `keep-together` | Hint bij *Used by*: "In a test, these questions stay together when you put them in one section with *Keep together* (step 8)" | Ontwerp (stap 8) |

## Controle (Problems; alles uit `validatePackage`)

| Regel | Wat de docent ziet | Oplossing | Status |
|---|---|---|---|
| STIM-01 | "The stimulus file “../stimuli/bee-life-v1.xml” is not in the package." en op het vel een rood blok "Missing shared text" | *Point to “The life of a bee”* (een stimulus met dezelfde titel) of *Remove the reference* | Klikbaar |
| TEST-07 | Dezelfde melding voor een `qti-assessment-stimulus-ref` in een toets | Zelfde knoppen | Ontwerp (geen toets in dit pakket; stap 8) |
| PKG-03 | "The resource “RES-q6” uses “../stimuli/…”, which is not one of its files or dependencies." Getoond bij q6 | *Add the dependency* | Klikbaar |
| CAT-01 (+ IDREF-01) | "There is no catalog with the id “glossary-drone”." Eén regel met beide regel-id's | *Explain “drone”…* (uitleg in de stimulus zelf) of *Remove the glossary mark* | Klikbaar |
| CAT-03 | "The file “../files/formula-sheet.pdf” is not in the package." | *Add formula-sheet.pdf to the package…* | Klikbaar |
| EXT-01, IDREF-01 | Zoals overal | — | Klikbaar (via `validatePackage`) |

## Sneltoetsen

| Toets | Doet |
|---|---|
| ↑ ↓, Shift+↓, Space | Door de blokken; selecteren |
| Ctrl+Alt+S | *Make shared text* van de selectie |
| Ctrl+Alt+T | *Insert shared text* |
| Enter / dubbelklik op een gedeelde tekst | Bewerken (Word: dubbelklik op een koptekst) |
| Esc | Gedeelde tekst sluiten |
| F6 | Pakket → vel → Problems → Properties |
| Ctrl+Z | Ongedaan maken |
