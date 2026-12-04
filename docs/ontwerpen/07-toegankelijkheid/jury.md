# Jury — ontwerpstap 7: toegankelijkheid en catalogus

Datum: 2026-12-04 · Jury: ux-jury, met het spec-oordeel van de spec-analist
([jury-anon/spec-oordeel.md](jury-anon/spec-oordeel.md)) · Beoordeeld: de geanonimiseerde kopieën in
`jury-anon/ontwerp-1..3` (`index.html`, `kaart.md`, `rationale.md`). Niet gekeken in `variant-*`.

## Werkwijze

- **De zes paden uit de brief** in elk ontwerp zelf doorlopen, in headless Chromium (Playwright
  1.65.1). De knoppen *Do it for me* en *Fill in all six* heb ik niet gebruikt.
  - De handelingen gingen met het toetsenbord: sneltoets, Shift+F10, Tab, Enter en Esc.
  - Woorden selecteren kan in geen van de prototypes echt: de tekst is niet bewerkbaar. Daarom heb ik
    de selectie in het script gezet, of in ontwerp 2 via *Find* (Ctrl+F).
  - Na elke stap zijn de focus en `role=status` gelogd.
- **Luisteren** is gecontroleerd op de tekst die naar `speechSynthesis.speak` gaat, niet op geluid.
- **XML** na de zes paden uit de XML-weergave gehaald en gevalideerd met `spec/tools/validate.mjs`
  (libxml2) en `validate-xerces.mjs`.
- **axe-core 4.14** (WCAG 2.2 AA) getest:
  - op het vel;
  - in de menu's en dialogen;
  - in de PNP-weergave;
  - in donker, via `prefers-color-scheme`.
- **Het spec-oordeel** van de spec-analist is verwerkt.

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/).

## De drie richtingen

| | Ontwerp 1 "De kantlijn" | Ontwerp 2 "Review, as in Word" | Ontwerp 3 "Controleren, zoals in Word" |
|---|---|---|---|
| Alternatief toevoegen | **Ctrl+Alt+M** (*Add alternative*) op een blok of op geselecteerde woorden. Een menu met 15 supports + *ext:*. De notitie staat **bewerkbaar in de kantlijn** (geen dialoog). | Werkbalk *Review* (Alternative…, Glossary…, Translate word…, Pronunciation…, Do not read aloud…). Elk opent een dialoog, met de ballon in de kantlijn. | **Shift+F10 op de selectie**: glossary, translate, how it sounds, don't read aloud, emphasise, language. Ctrl+Alt+M voor de alinea opent een dialoog, met de ballon in de kantlijn. |
| Meerdere plekken | één catalog per plek; "ook voor de andere voorkomens" ontbreekt | glossary: "Every place this word appears"; uitspraak alleen op de selectie | glossary: "Also link the other 2 places" (**één catalog**); uitspraak: "The same for the other 3 places" |
| Uitspraak | dialoog als zin: "Say “km/h” [as these words] … and then [no pause]" + Listen | dialoog: say instead / read as / sounds like (IPA/X-SAMPA), speed, pause + Listen / Listen as written | dialoog: these words / read as / sounding like, short pause, speed + Listen; "Will say" live |
| Controle | tab *Accessibility check*: `validate` + `checkSerializable` uit het model op de geschreven XML; export geblokkeerd bij ALT-01 | zijpaneel *Accessibility check* zoals Word: fouten, waarschuwingen en tips met de fix, plus de tabel *Alternatives in this item* | paneel *Accessibility check* met de fix per melding (*Mark as decorative*, *Set language*), plus een LANG-voorstel |
| Simulatie | **Read as**: knoppen per support (meerdere tegelijk). De kantlijn toont per blok "the voice reads …", met Listen. Lijst *What changes*. | **Preview as a student** met presets en vinkjes; de video speelt echt; knoppen *Read aloud* per blok; *What changes for this student* | **Simulate PNP** met presets en vinkjes; *What changes for this student*; een genummerde voorleeslijst met Play |

## Wat ik tegenkwam, per pad

### Pad 1: gebarentaalvideo bij een alinea

- **Ontwerp 1.** Ctrl+Alt+M en Enter: de notitie staat in de kantlijn, met het eerste passende
  bestand (`media/p1-ngt.mp4`) al gekozen. **Twee toetsen.**
- **Ontwerp 2.** Alt+F2 op de alinea opent de dialoog *Alternatives for Paragraph 1*, met de soorten
  als listbox. Daarna Tab, ↓ (bestand), 3× Tab, Enter.
  - Er zijn velden voor een bijschrift en een taal.
- **Ontwerp 3.** Ctrl+Alt+M opent een dialoog met het bestand voorgekozen. 3× Tab en Enter.
  - De focus gaat daarna naar de ballon in de kantlijn.

### Pad 2: een woord in de glossary

- **Ontwerp 1.** Woorden selecteren, Ctrl+Alt+M, ↓ (*A definition*), Enter, typen, Esc.
  - Ook voor woorden staat gebarentaal bovenaan het menu, niet de glossary.
  - Er komt **één catalog per plek** (spec B2).
- **Ontwerp 2.** Woord selecteren (*Find*), werkbalk *Glossary…*, Tab, typen, Tab, Enter.
  - De focus begint in het veld *Word* in plaats van *Meaning*.
  - "Every place this word appears" staat standaard aan.
- **Ontwerp 3.** Selectie, Shift+F10: het menu begint met **"Add “average speed” to the glossary…
  Ctrl+Alt+G"**. Enter, typen, Tab, Enter.
  - De status zegt: "in 3 places".
  - De XML heeft één catalog `glossary-average-speed` met drie verwijzingen (`impl` §3.7.10.2).

### Pad 3: uitspraak van "km/h" en beluisteren

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Openen | Ctrl+Alt+P op de selectie | werkbalk *Pronunciation…* | Shift+F10 › *How “km/h” sounds…* |
| Getypt | "kilometres per hour" | idem | idem |
| Live voorbeeld | "The voice says: “km/h”" werd na het typen **niet bijgewerkt** | "Will be read as: “kilometres per hour”" | "Will say: “kilometres per hour”" (als `role=status`; daarmee spreken er twee statussen tegelijk) |
| Listen stuurt naar de stem | "kilometres per hour" | "kilometres per hour" | "kilometres per hour" |
| Aantal plekken in de XML | 1 | 1 (de antwoorden "75 km/h" … niet) | **4** (prompt + drie antwoorden) |
| `data-ssml` | vorm 2 (`&quot;`) | vorm 2 | vorm 1 (enkele aanhalingstekens) |

### Pad 4: decoratief plaatje, formule niet voorlezen

- **Alle drie**:
  - Het plaatje wordt `alt=""`. In 1 komt er ook `role="presentation"` bij.
  - De formule krijgt `data-qti-suppress-tts="computer-read-aloud"` op een **omhullende** `div` (1)
    of `span` (2 en 3). Dat is de enige XSD-geldige weg (spec-oordeel A).
  - Een schermlezer leest de formule in alle drie nog wel, en dat wordt ook gezegd.
- **Ontwerp 1**: knop *Decoration* bij het plaatje, en Ctrl+Alt+R op de formule.
  - In Properties staat de keuze voluit, met "What is inside follows: a part cannot be read if the
    whole is not".
- **Ontwerp 2**: *Mark as decorative* en *Do not read aloud* in de check.
  - **Na elke fix springt de focus naar *Materials…*** bovenaan het item, niet naar het plaatje of de
    volgende melding.
- **Ontwerp 3**: dezelfde fixes vanuit de check.
  - Na *Mark as decorative* gaat de focus naar het vinkje *Decorative* in Properties, dus naar het
    resultaat.
  - Het tegenspreken van de ouder is uitgeschakeld, met de reden (spec D: juist).

### Pad 5: rekenmachine (basis)

- **Ontwerp 1.** Knop *Tool* in de regel "With this question the student may use:", met een menu van
  alle soorten (vier rekenmachines, liniaal, gradenboog, bestand, iets op tafel). Enter, Enter.
  - In Properties: kind, beschrijving, eigen calculatorbestand, icoon en label
    (`qti-calculator-info`).
- **Ontwerp 2.** *Materials…*: dialoog met Add [Calculator], Kind, Description, en 3× Tab naar Add.
  - Geen `qti-calculator-info` (spec C1).
- **Ontwerp 3.** *Materials…*: dialoog met een vinkje *A calculator*, Kind en Description, daarna
  **8× Tab naar OK**.
  - Een liniaal van [30] cm en een gradenboog staan in hetzelfde scherm.

### Pad 6: Simulate PNP, gebarentaal + voorlezen

- **Ontwerp 1.** Twee knoppen aanzetten ("read-aloud voice", "sign-language video"). Er is geen
  preset.
  - De kantlijn toont per blok wat de stem zegt ("… 12.5 kilometres per hour"; formule: "(nothing)"),
    met Listen.
  - *What changes (4)* som op: video, km/h, plaatje overgeslagen, formule overgeslagen.
  - De video is een bestandsnaam, geen speler.
  - De naam "Read as" wijkt af van "Simulate PNP" in ADR 0014.
- **Ontwerp 2.** Preset *Sign language + text-to-speech*.
  - **De video speelt echt** in de pagina, met een knop *Read aloud* en een transcript per blok.
  - *What changes for this student* geeft 3 regels. Het plaatje ontbreekt in die lijst: dat is al
    decoratief in de bewerkweergave.
- **Ontwerp 3.** Preset *Sign language + text-to-speech*.
  - *What changes* noemt de video, en "4 parts read, 1 skipped" met de onderdelen (plaatje, formule,
    km/h).
  - Een genummerde voorleeslijst met Play.
  - De video is een knop met de bestandsnaam.

## Geldigheid en spec (spec-oordeel en eigen controle)

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| XSD (libxml2 + Xerces), XML na de zes paden | geldig | geldig | geldig |
| Catalogus, CAT-02/03 | juist, voorkomen | juist, voorkomen | juist, voorkomen |
| Eén catalog voor alle voorkomens (`impl` §3.7.10.2) | **nee**, per plek (B2) | ja, met een checkbox | ja, standaard |
| Kind spreekt ouder niet tegen (`info§5.20.9`) | niet beschreven volgens het spec-oordeel; Properties zegt wel "a part cannot be read if the whole is not" | niet behandeld (C2) | uitgeschakeld met de reden |
| Dekking (eis 2) | **alles heeft een plek**, en het meeste is gebouwd (`ext:`, card-entry-`data-*`, `qti-calculator-info`, SI/US, alle ARIA, `data-qti-aria-*`) | **gaten**: `ext:`-supports en `qti-calculator-info` worden alleen bewaard (C1) | alles heeft een plek, maar veel staat alleen in de kaart (US-liniaal, radialen, digital material, calculator-info, 42 ARIA-attributen, `data-qti-aria-*`) |
| Id's uit woorden | `cat1`, `cat2` | `glossary-<a-z0-9>`: botst bij niet-Latijns schrift (A1) | `glossary-average-speed`; voor niet-Latijns schrift idem te borgen (A1) |
| Overig | — | — | `data-ssml` vorm 1 (D1, geldig); uitspraak via `data-ssml` op een formule (D2, afgeraden); "Set language: English" raadt (D4) |

## Toegankelijkheid van de editor

- **axe**: schoon in alle drie op het vel, in de menu's, in de dialogen, in de simulatie en in
  donker.
  - Uitzondering: ontwerp 2 heeft **`target-size`** op de knoppen *Edit*/*Go to* in de kantlijn
  (WCAG 2.5.8), in de normale stand.
- **Focus op `body`**: in geen van de drie.
- **Focus na een handeling**:
  - In ontwerp 2 springt de focus na een fix uit de check naar *Materials…*. Je bent dan je plek in
    de check kwijt.
  - Ontwerp 1 en 3 houden de focus bij het object of het resultaat.
- **Live regions**: ontwerp 3 heeft in de uitspraakdialoog een tweede `role=status` ("Will say"),
  naast de app-status. Ontwerp 1 en 2 houden het bij één.
- **Sneltoetsen**:
  - 1 en 3 gebruiken Ctrl+Alt+M, de Word-toets voor een opmerking.
  - 3 voegt Shift+F10 en Ctrl+Alt+Space (*Read aloud*) toe.
  - 2 heeft Alt+F2 en Ctrl+Alt+Space, maar geen sneltoets voor *Glossary…* of *Pronunciation…*.

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 4 | 5 | 4 |
| Efficiëntie (2×) | 4 | 3 | 5 |
| Volledigheid (3×) | 5 | 3 | 4 |
| Consistentie (2×) | 4 | 5 | 5 |
| Foutpreventie (2×) | 4 | 3 | 4 |
| Toegankelijkheid (2×) | 4 | 3 | 4 |
| Uitstraling (1×) | 4 | 4 | 4 |
| **Gewogen totaal** | **63** | **56** | **64** |

Per criterium één zin bewijs:
- **Leerbaarheid.**
  - 2: elke handeling is een benoemde knop op een Review-werkbalk zoals in Word.
  - 1: drie benoemde knoppen voor "de plek van de cursor", met notities die je in de kantlijn invult.
  - 3: het kortste pad zit in een contextmenu (Shift+F10). De werkbalk en de fixes in de check vangen
    dat deels op.
- **Efficiëntie.**
  - 3: één handeling voor alle vier de "km/h" en alle drie de "average speed".
  - 1: de alinea-video kost twee toetsen, maar elk voorkomen van een woord kost de handeling opnieuw.
  - 2: een dialoog per handeling, uitspraak alleen op de selectie, en geen sneltoets voor glossary of
    uitspraak.
- **Volledigheid.**
  - 1 bouwt bijna alles wat de spec-brief noemt, ook calculator-info, SI/US en alle ARIA.
  - 3 heeft voor alles een plek, maar een deel bestaat alleen in de kaart.
  - 2 biedt `ext:`-supports en `qti-calculator-info` niet aan (zware aftrek).
- **Consistentie.**
  - 2 en 3: het Review-tabblad van Word (ballonnen, *Show markup* of *Show only*, de checker met
    aanbevolen acties, Ctrl+Alt+Space) en de naam Simulate PNP uit ADR 0014.
  - 1 noemt het "Read as".
- **Foutpreventie.**
  - 1: de check draait op de geschreven XML met de regels van het model, en de export is geblokkeerd
    bij ALT-01; maar per plek een catalog loopt uiteen.
  - 3: één catalog en de regel "kind spreekt ouder niet tegen" afgedwongen, maar "Set language:
    English" raadt de taal.
  - 2: id's uit woorden kunnen botsen bij niet-Latijns schrift (A1), en kind/ouder is niet bewaakt.
- **Toegankelijkheid.**
  - 1 en 3: axe schoon, en de focus blijft bij het resultaat (3 heeft wel twee statussen in één
    dialoog).
  - 2: een `target-size`-fout en de focus die na een fix wegspringt.
- **Uitstraling.** Alle drie zijn rustig.
  - 1 en 3 hebben pillen voor supports en presets.
  - 2 heeft een vinkjeslijst.

## Advies

**Winnaar: Ontwerp 3** ("Controleren, zoals in Word"), 64. **Nummer twee: Ontwerp 1** ("De
kantlijn"), 63. Ontwerp 2 volgt met 56.

Het verschil tussen 3 en 1 is één punt.

Waarom ontwerp 3 wint:
- Het werkt **per stuk inhoud**: één glossary-catalog voor alle voorkomens, en uitspraak in één keer
  op alle plekken. In echte items komt "km/h" of een kernwoord vaak voor, en per plek een kopie loopt
  uiteen.
- Het volgt **Word en ADR 0014** het dichtst.
- Het bewaakt de regel **"kind spreekt ouder niet tegen"**.

Ontwerp 1 is vollediger gebouwd en heeft de sterkste controle. Daarom komen de meeste overnames
daarvandaan.

### Herstellen in Ontwerp 3

1. **`data-ssml` schrijven in vorm 2** (`&quot;`), zoals 1 en 2. Lezen in alle vier de vormen
   (SSML-01, spec D1).
2. **Uitspraak van een formule** via de kaart `spoken` ("Add a spoken text…", ontwerp 2), niet via
   `data-ssml` op de span om de `math` (data-ssml 1.0 §4.1, spec D2). *Read as* met `aria-label` op
   die span laat de agent `toegankelijkheid` controleren (D3).
3. **"Set language" raadt niet.** De fix biedt de taal van de tekst als voorstel aan, met een keuze,
   volgens het ADR-concept over taal (D4).
4. **Pauze**: de vijf sterktes van `break` (none … x-strong, of een tijd), niet alleen "short pause
   before it". De extra waarden staan achter *More*.
5. **Eén `role=status`**: "Will say" in de dialoog wordt een gewone tekst met `aria-describedby`.
6. **Wat nu alleen in de kaart staat, moet in de bouw een plek in de UI krijgen**:
   - US-liniaal en radialen;
   - digital material;
   - `qti-calculator-info`;
   - de algemene ARIA-lijst met `data-qti-aria-*`;
   - vrije `data-*` op card-entries;
   - meer bestanden per kaart.

   Het voorbeeld is ontwerp 1.
7. **Id's uit woorden**: NCName met Unicode-letters, en uniek gemaakt (spec A1).
8. **De Materials-dialoog** wordt korter: na het vinkje *A calculator* moet de focus snel bij OK
   kunnen. Nu is dat 8× Tab. Enter in een veld drukt op OK.

### Overnemen in Ontwerp 3

Uit **Ontwerp 1**:
1. **De check op de geschreven XML**: `validate` + `checkSerializable` uit `packages/qti-model`, met
   de meldingsteksten van het model. Bij ALT-01 is de export geblokkeerd. Eén bron, geen eigen
   checker.
2. **De simulatie leest de geparste XML.** Wat Simulate PNP toont, staat in het bestand. De logica
   "wat krijgt een kandidaat met deze supports" en "wat zegt de stem" hoort in een gedeelde functie in
   `packages/qti-model` of in de preview van stap 11 (bevinding 3 van ontwerp 1; voor model-dev).
3. **"The voice reads …" per blok in de kantlijn**, in de simulatie. Dat is duidelijker dan alleen de
   genummerde lijst, omdat je het naast de inhoud ziet.
4. **Bewerken in de ballon**: een definitie of bestand kies je direct in de kantlijn. De dialoog is er
   alleen voor wat niet in een regel past.
5. **De regel met hulpmiddelen** boven de vraag: "With this question the student may use: a basic
   calculator [+ Tool]". Dat is sneller en beter zichtbaar dan een dialoog. Laat *Materials…* staan
   voor alles tegelijk.
6. **De volledige Properties** van een rekenmachine (eigen bestand, icoon, label) en de lijst met alle
   ARIA-attributen.

Uit **Ontwerp 2**:
1. **De video speelt echt** in de studentweergave, met een knop *Read aloud* en een transcript per
   blok.
2. **De tabel *Alternatives in this item*** in de check, en het filter *View › Show only: <support>*
   (zoals "opmerkingen van één persoon" in Word).
3. **"Listen as written"** naast Listen in de uitspraakdialoog. Zo hoor je het verschil.
4. **"Add a spoken text…"** als fix bij een formule (zie herstelpunt 2).

## Beslispunten

### 1. Eén catalog per stuk inhoud of per plek?

**Advies: per stuk inhoud** (ontwerp 3, `impl` §3.7.10.2).
- Bij een woord dat vaker voorkomt staat "ook de andere n plekken" standaard aan.
- Ontkoppelen kan per plek, in de ballon.
- Een kaart van een andere support op hetzelfde woord komt in dezelfde catalog.

### 2. Welke waarde schrijft "niet voorlezen"?

**Advies: `computer-read-aloud`**, zoals alle drie doen.
- Een schermlezer houdt de inhoud. Daarmee verliest een blinde kandidaat niets.
- `screen-reader` en `all` staan voluit in Properties.
- "Kind spreekt ouder niet tegen" is afgedwongen, zoals in ontwerp 3.

### 3. Hoe schrijven we `data-ssml`?

**Advies: vorm 2** (dubbele aanhalingstekens, `&quot;` in de JSON). Lezen in alle vier de vormen.
Dat garandeert de serializer het makkelijkst (spec D1).

### 4. Hoe stel je de uitspraak van een formule in?

**Advies: met een kaart `spoken`** ("Add a spoken text…") of met de `alttext` van MathML. Voor de
aanbeveling van data-ssml 1.0 §4.1 zorgt de spec-analist; voor de rol van `aria-label` op de span de
agent `toegankelijkheid`. Niet met `data-ssml` op de omhullende span.

### 5. Simulate PNP: presets of losse supports?

**Advies: allebei** (ontwerp 2 en 3).
- Presets voor de gewone profielen.
- Vinkjes voor de rest.
- Altijd de lijst *What changes*, ook als die "Nothing" zegt (dat vertelt dat er voor die support
  niets is).
- Eén rekenfunctie, gedeeld met de preview van stap 11 (overname 2).

### 6. Een item zonder taal

**Advies: een waarschuwing**, en als fix een keuze uit de talen, met de taal van de tekst als
voorstel. Niet automatisch "English". Volgens de spec-analist is dit een voorstel zonder regel
(LANG-01 gaat over iets anders). Het ADR-concept over taal beslist.

## Bewust niet gedaan

- Geen WebKit of Firefox, en geen echte schermlezer. Luisteren is getest op de tekst die naar
  `speechSynthesis` gaat, niet op geluid.
- Woorden selecteren met het toetsenbord kon in geen van de prototypes echt, want de tekst is niet
  bewerkbaar. Die selectie heb ik in het script gezet; het menu en de dialogen daarna zijn met het
  toetsenbord bediend.
- Translate (keyword translation met card-entries per taal) en ARIA niet zelf doorlopen. Die zitten
  niet in de zes paden; de dekking komt uit het spec-oordeel en de kaarten.
