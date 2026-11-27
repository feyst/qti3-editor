# Variant C (stap 7) — kaart: waar zit elk element en attribuut van toegankelijkheid

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron voor volledigheid:
[../spec-brief.md](../spec-brief.md).

## Leeswijzer

| Deel | Waar | Wat erin zit |
|---|---|---|
| **De kantlijn** | rechts van de tekst, op het vel | per alinea, plaatje, formule of gemarkeerd woord de **notities**: alternatieve inhoud voor leerlingen met een bepaalde ondersteuning. Zoals een opmerking in Word. |
| **Add alternative** | werkbalk, `Ctrl+Alt+M` | op een blok, of met woorden geselecteerd: menu met de vijftien ondersteuningen in gewone taal (+ een eigen) |
| **Say it differently** | werkbalk, `Ctrl+Alt+P` | op geselecteerde woorden: de zin "Say “km/h” [as these words] [kilometres per hour] and then [no pause]", met *Listen* |
| **Do not read aloud** | werkbalk, `Ctrl+Alt+R` | op een blok of op woorden |
| **De regel hulpmiddelen** | boven de tekst | "With this question the student may use: [a basic calculator] [+ Tool]" |
| **Read as a student with …** | balk boven het vel | Simulate PNP: één of meer ondersteuningen aan; het vel toont wat die leerling krijgt, de kantlijn wat verschijnt en wat de stem zegt |
| **Dock** | onder het vel | *Accessibility check* (de regels van het model) · *What changes* (bij Read as) · *All alternatives* (welke inhoud heeft wat) |
| **Properties › Accessibility** | rechts | het volledige formulier van wat geselecteerd is: blok of woord, notitie, hulpmiddel, item |

De controle is `validate` (87 regels) en `checkSerializable` van `packages/qti-model` op de XML die
de editor schrijft, met de bestandslijst van het pakket. "Read as" leest de geparste boom van
diezelfde XML.

## 1. Catalogus (spec-brief §1)

| Spec | Waar |
|---|---|
| `qti-catalog-info`, `qti-catalog` (`id`) | Ontstaan vanzelf bij de eerste notitie op een plek. Properties van de notitie › *In the file* toont het id. Niemand typt het. |
| `data-catalog-idref` (CAT-01, IDREF-01) | Op het blok, of op een `span` om de geselecteerde woorden. Properties › *2 · Alternatives*. Verdwijnt als de laatste notitie weg is. |
| Meerdere plekken naar één catalog | Het model kan het (Properties zegt het); een knop "ook voor elk ander voorkomen van dit woord" is niet in het prototype |
| `qti-card` `support` (15 vaste waarden) | De keuzelijst op de notitie ("For students who use [a sign-language video]"); het menu van *Add alternative* |
| – eigen support `ext:naam` | Menu › *A support of your own…*; Properties › *For students who use* (controle op de vorm) |
| – één kaart per support (CAT-02) | Een support die de plek al heeft staat niet in de lijst; in Properties geweigerd met de regel |
| `qti-card` `xml:lang` | Properties van de notitie › *Language of the note* |
| `qti-html-content` | Het tekstvak van de notitie; Properties › *Text*. Alleen tekst en formules. |
| `qti-file-href` + `mime-type` (CAT-03) | De bestandskeuze op de notitie (uit het pakket, gefilterd op soort); Properties › *File*, *Kind of file*. Een bestand buiten het pakket: fout van het model. |
| `qti-card-entry` (`xml:lang`, `default`) | Bij *a translation of the word*: een rij per taal met het keuzerondje *default*; *+ Language* |
| – hoogstens één default (CAT-02) | keuzerondjes |
| – vrije `data-*` (EXT-01, ADR 0014) | Properties van de notitie › *Own data*: één `naam=waarde` per regel |
| Plekken: item, feedback, modal feedback, template-block, rubric block, stimulus, PCI, test feedback | Elk van die blokken heeft zijn eigen kantlijn; het prototype toont het item. Properties van het item noemt het. |
| Inhoud is sluimerend | De notities staan altijd in de kantlijn (auteur); *Read as* toont per ondersteuning wat verschijnt |

Toepassingen: **glossary** = woord selecteren → *a definition*; **keyword translation** = woord →
*a translation of the word*; **gebarentaal, audiodescriptie** = blok → bestand; **transcript,
lange beschrijving, eenvoudiger taal, extra aanwijzingen, toetsenbordaanwijzingen, hulp bij de
taal, braille, voorleestekst (`spoken`), hoog contrast, eenvoudiger plaatje, voelbare versie** =
dezelfde handeling met een andere soort.

## 2. Companion materials (spec-brief §2)

| Spec | Waar |
|---|---|
| `qti-companion-materials-info` | de regel boven de tekst; *+ Tool* |
| `qti-calculator` · `qti-calculator-type` | *+ Tool › A basic / standard / scientific / graphing calculator*; Properties › *Kind* |
| – `qti-description` (verplicht) | Properties › *Description* (vooringevuld; leeg wordt geweigerd) |
| – `qti-calculator-info` (`qti-file-href`, `qti-resource-icon`, `mime-type`, `label`) | Properties › *Own calculator (file)*, *Icon*, *Kind of file*, *Name students see* |
| `qti-rule` · `qti-rule-system-si` / `-us` | *+ Tool › A ruler*; Properties › *Units* |
| – `qti-minimum-length`, `qti-minor-increment`, `qti-major-increment` (+ `unit`) | Properties › *Shortest length*, *Small marks every*, *Large marks every*, *Unit* |
| `qti-protractor` · `qti-increment-si` / `-us` | *+ Tool › A protractor*; dezelfde velden |
| `qti-digital-material` | *+ Tool › A file*; Properties › *File*, *Name students see*, *Icon*, *Kind of file* |
| `qti-physical-material` | *+ Tool › A thing on the desk*; Properties › *What* |
| Eigen elementen (andere namespace) | gelezen en bewaard; niet te maken |
| Vaste volgorde | de editor sorteert bij het schrijven; Properties › *Order* zegt het |

## 3. ARIA (spec-brief §3)

| Spec | Waar |
|---|---|
| `aria-label` | Properties › *3 · Name* |
| `aria-describedby` (IDREF-01) | Properties › *Described by*: kies het blok; de editor maakt het `id` |
| `aria-live` | Properties › *Announce changes* |
| `aria-hidden` | Properties › *Hide from assistive technology* |
| `role` (ARIA-01, ARIA-02) | Properties › *Role* (gangbare rollen; alle 74 in de algemene lijst) |
| de overige `aria-*`, `data-qti-aria-*` | Properties › *All ARIA attributes…*: de algemene attributenlaag van stap 2 (ADR 0008) |
| `aria-keyshorts` (ADR 0011) | niet aangeboden, wel bewaard |
| `data-qti-a11y-content-role` | Properties › *Kind of accessibility text* |

## 4. Voorlezen (spec-brief §4)

| Spec | Waar |
|---|---|
| `data-qti-suppress-tts` (`computer-read-aloud`, `screen-reader`, `all`) | *Do not read aloud* zet `computer-read-aloud` en zegt wat dat betekent; de keuzelijst op het blok en Properties › *Read aloud* hebben alle drie |
| `data-ssml` · `sub` (`alias`) | *Say it differently* › *as these words* |
| – `say-as` (`interpret-as`: characters, cardinal, ordinal, date, time, telephone) | › *letter by letter*, *as a number*, *as a position*, *as a date*, *as a time*, *as a phone number* (een getal of afkorting wordt voorgesteld) |
| – `prosody` (`rate`) | › *at another speed* |
| – `phoneme` (`ph`, `alphabet`) | › *in these sounds (IPA)* |
| – `break` (`strength`) | het tweede veld van de zin: *and then [a pause]* |
| – `break` `time`, `phoneme` `type`, x-sampa, `rate` als percentage | algemene attributenlaag (JSON als tekst); niet in het prototype |
| SSML-01 (JSON, vier manieren van escapen) | de editor schrijft één vorm; het model controleert |
| SSML-elementen (`ssml:…`) | gelezen, getoond en bewaard; bewerken via More options (ADR 0014) |
| Voorleestekst via een kaart `spoken` | *Add alternative › other words to read aloud* |
| Hoe het klinkt | *Listen* in de zin en per blok in *Read as*: de stem van de browser of het systeem krijgt precies de tekst die de regel "the voice reads" toont |

## 5. Overige haken (spec-brief §5)

| Spec | Waar |
|---|---|
| `alt` (ALT-01) | het veld op het plaatje ("Described as …"); Properties › *Description* |
| Decoratief | knop **Decoration** op het plaatje: `alt=""` + `role="presentation"` |
| `longdesc` | Properties van het plaatje › *Long description (web address)*; of de notitie *a long description* |
| `hotspot-label` (AUTH-09), `object-label`, `track` | op de interacties (3b/3c); de check meldt ze hier |
| `qti-keyword-emphasis` | Properties van een woord › *Emphasise for students with keyword emphasis* |
| `qti-visually-hidden` | Properties › *Not shown, but read by assistive technology* |
| `lang` (ADR 0016) | Properties › *Language*; van het item: *Language of the item* (`xml:lang`) |
| `dir`, ruby | algemene attributenlaag en het vlak (stap 2) |

## 6. PNP (spec-brief §6) — "Read as a student with …"

| Ondersteuning | In de balk | Wat het vel toont |
|---|---|---|
| de 15 kaart-supports en `ext:` | een knop per soort die in het item voorkomt (gebarentaal altijd) | de notities van die soort, naast hun inhoud |
| keyword-translation met taal | keuzelijst *Language of the student* | de entry van die taal, anders de default |
| spoken · computer-read-aloud | *read-aloud voice* | per blok "the voice reads …" met *Listen* |
| spoken · screen-reader | *screen reader* | idem, met `screen-reader`/`all` als stil |
| keyword-emphasis | *keyword emphasis* | de woorden benadrukt |
| calculator-on-screen | *calculator on screen* | genoemd in *What changes* |
| answer-masking, magnification, extra tijd, … | — | niets van de auteur; Properties van het item zegt het |

*What changes* somt in gewone zinnen op wat anders is, afgeleid uit het bestand.

## 7. Controle (brief punt 6)

| Regel | Voorkomen | In *Accessibility check* (tekst van het model) |
|---|---|---|
| ALT-01 | *Decoration* of een beschrijving | fout tot het plaatje beschreven of decoratief is |
| CAT-01, IDREF-01 | de editor maakt en ruimt verwijzingen op | fout bij een verwijzing uit een geopend bestand |
| CAT-02 | lijst en keuzerondjes | idem |
| CAT-03 | bestandskeuze uit het pakket | fout bij een pad buiten het pakket |
| SSML-01 | de zin schrijft geldige JSON | fout bij handwerk |
| ARIA-01/02, LANG-01, AUTH-09, EXT-01, LABEL-01 | — | van het model |
| Lege notitie · notitie zonder bestand · hulpmiddel zonder beschrijving | — | van de editor (kolom "editor") |

`F8` loopt de fouten en waarschuwingen af en zet de focus op het blok of de notitie.
