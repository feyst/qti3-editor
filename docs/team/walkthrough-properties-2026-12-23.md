# Doorloop Properties als docent (2026-12-23)

**Opdracht** (lead, 23 dec): kies per vraagsoort de 5 attributen die een docent of constructeur het
vaakst nodig heeft. Kijk in de app of je ze binnen 3 klikken vindt of via Alt+Q, en of de naam in
docenttaal is. Achtergrond: ADR 0008. Per rij heeft maar een klein deel van de attributen een
eigen bedieningselement; de rest loopt via gedeelde elementen (ARIA, `data-*`).

**Basis**: 7a33916. Gedraaid in Chromium (Playwright 1.65.1), web-build `--mode e2e`.
Script: `/home/mark/qti3-work/ontwerper-a/walk/zz-props-walk.spec.ts`. Dat script staat niet in
de repo. De ruwe uitkomst staat in `props-report-run1.json` en `props-report-run2.json`, met
schermafbeeldingen in `props-shots/`.

In de repo staat de meting als e2e: `apps/web/e2e/properties-reach.spec.ts`. Die eist dat elk van
de 100 attributen binnen 3 kliks te vinden is, of dat er een uitleg bij staat. Ook legt hij per
attribuut vast waar Alt+Q nu landt. Het doel is Alt+Q 100.
Stand van Alt+Q (goed met ten minste één van de twee zoekwoorden / met beide):
- 7a33916: 26 en 16 van de 100 (de eerste versie van de test);
- 04dd3b2: 32 en 19 van de 100.

De doorloop telde op 7a33916 25; waar dat ene attribuut verschil vandaan komt, is niet uitgezocht.
Als H1–H3 landen, zet frontend-properties de `alt`-waarden hoger. Met `PROPS_REACH_RECORD=1`
logt de test de stand zonder te controleren.

**Draait niet standaard (`@slow`).** Er zijn zo'n 200 Alt+Q-zoekvragen. Als een treffer niet getoond
kan worden (H2), zoekt de app tot 3 s naar het control. Een kortere wachttijd gaf bij hoge load
wisselende uitkomsten. Wel gedaan om hem sneller te maken:
- één pagina per vraagsoort (alleen de twee inline-soorten krijgen per zoekvraag een nieuwe vraag);
- alleen in Chromium;
- de vraagsoorten draaien parallel.

Met 2 workers bij load 20 duurt hij 7,5–8 minuten: twee keer groen, gelijk aan de opname.
Draaien:

```
cd apps/web
E2E_SLOW=1 pnpm exec playwright test e2e/properties-reach.spec.ts --project=chromium
```

## Hoe er is gemeten

- **Vraag maken**: Insert question › soort, in een nieuw item. Bij een vraag op een afbeelding
  vult het script de dialoog in. Voor een vraag met vlakken tekent het één vlak met het toetsenbord.
- **Kliks**: de eerste klik zet de cursor in de vraag. Elke klik daarna telt mee: een tab van het
  zijpaneel (Item, Accessibility) of een ingeklapte groep (More, Look). Eén klik op een antwoord
  of vlak telt ook als één klik.
  - Niet meegeteld: een instelling die pas verschijnt na een andere keuze, zoals "Up to…" kiezen
    voordat "At least" verschijnt. Die staat als "niet gevonden" in de tabel en wordt hieronder per
    geval uitgelegd.
  - Ook niet meegeteld: het objectmenu van een antwoord (rechtsklik).
- **Alt+Q**: een woord typen dat een docent zou gebruiken, en apart de QTI-naam van het attribuut.
  Daarna Enter op de eerste treffer, zoals een docent dat doet. "ja" betekent dat de focus op het
  bedieningselement van dat attribuut landt, in de vraag die open staat.
- **Koppeling attribuut → bedieningselement**: via `CONTROLS` (`xsdPath`). Waar een attribuut geen
  eigen control-id heeft, staat "niet gekoppeld"; dat kan door de meting komen en hoeft niet aan de
  app te liggen (zie ¹).

## Samenvatting

- **Vindbaar binnen 3 kliks**: 79 van de 100 attributen. Bijna alles staat op de Selection-tab,
  na 1 klik of na 1 groep openklappen (2 kliks).
- **De 21 andere** zijn er wel, maar pas na een andere keuze:
  - "Up to…" voor de minimale keuze;
  - het objectmenu van een antwoord, voor "vast bij schudden";
  - eerst het object tekenen, bij Place an object;
  - een punt zetten, voor de tolerantie.
  - Een paar zijn een gedeeld element (`class`, `data-*`, via More of Accessibility).
- **Alt+Q** brengt maar 25 van de 100 attributen goed: 17 via het docentwoord en 23 via de QTI-naam.
  - In 42 gevallen staat het goede label wel in de lijst, maar landt Enter op de instelling van een
    andere vraagsoort, of op niets.
  - Dat is de grootste bevinding (H1).
- **Docenttaal**: in orde. Geen QTI-woorden in de labels, op een paar constructeursvelden na (PCI).
  Wel zijn er inconsistenties tussen vraagsoorten (K-punten).

## H-punten (hoog)

**H1. Alt+Q toont de instellingen van alle vraagsoorten, met hetzelfde label en dezelfde plaats.**
Een voorbeeld: in een "Put in order"-vraag geeft `max-choices` als treffers "Students pick ·
Selection", "At most · Selection", "Students order · Selection" en "At most · Selection". Alleen de
derde hoort bij deze vraag, maar niets in de lijst zegt dat. Enter op de eerste treffer zet de
focus in de prompt van de vraag, zonder melding. Bij "shuffle" in Dropdown, Order, Match, Connect
pairs en Drag words gaat het net zo: vier tot zes keer "Shuffle … for each student · Selection".
In 42 van de 100 gevallen stond het goede label in de lijst, maar landde de docent ernaast.
- Voorstel: laat Alt+Q alleen de instellingen tonen van de vraagsoort die geselecteerd is. Of zet
  de vraagsoort in de detailregel ("Setting · Put in order") en zet die van de huidige vraag
  bovenaan. Een instelling van een andere vraagsoort kan uit, met een reden.

**H2. Alt+Q naar een instelling die nu niet getoond wordt, landt op niets.**
Dat geldt voor "At least" (`min-choices`) bij Multiple choice, Put in order, Select words en Put
areas in order. Die verschijnt pas als "Students pick" op "Up to…" staat. Bij Place an object
staan "How many", "Holding point" en "Tolerance" er pas als het object getekend is. Bij Long
answer verschijnt `min-strings` pas bij meer antwoorden. Alt+Q vindt het label, maar Enter doet
zichtbaar niets.
- Voorstel: zet de focus op de keuze die de instelling zichtbaar maakt ("Students pick"), en meld
  in de statusregel waarom ("At least appears with Up to…").

**H3. "Keep in place when shuffling" (`fixed`) is niet in Properties te vinden bij Multiple
choice, Put in order en Dropdown.** Het zit alleen in het objectmenu van een antwoord
(rechtsklik). Bij Match pairs staat het wel in Properties, bij het antwoord. Alt+Q vindt het
label, maar Enter zet de focus in de prompt en opent het menu niet. Voor een docent die schudt
en één antwoord ("All of the above") vast wil houden, is dit de instelling die ze zoeken.
- Voorstel: laat het bij een geselecteerd antwoord ook in Properties staan, zoals bij Match pairs.
  Laat Alt+Q dan het antwoord met de cursor erin selecteren.

## K-punten (klein)

- **K1.** Hetzelfde attribuut heet per vraagsoort anders:
  - `expected-length`: "Box length" bij Short answer, "Expected length" bij Long answer;
  - `match-max`: "Can be used … times (0 = any number)" bij Match en Connect pairs, "Can be used: at most (0 is no limit)" bij Connect areas, "Each picture" bij Drag pictures;
  - `max-associations`: "At most" en "Pairs students may make: at most".
  - Kies per attribuut één formulering.
- **K2.** Zoeken op een QTI-naam zet soms een ander attribuut met dezelfde naam bovenaan:
  - `lower-bound` → "Total at least (Scoring)" vóór "Runs from";
  - `title` bij de hintknop → de titel van het item in plaats van "Text on the button".
  - Een exacte treffer bij de huidige vraag hoort bovenaan.
- **K3.** Docentwoorden die niets of iets anders vinden: "minimum" (eerste treffer is "Lowest
  version"), "horizontal" (niets), "how many" ("How many" van PCI), "more than once" ("May choose
  the same one more than once", uit het toetsoverzicht). Met synoniemen in de zoekindex zou dat
  beter gaan: minimum → At least, horizontal → Answers go.
- **K4.** "File type" in Alt+Q bij File upload brengt de bestandstype-instelling van media of
  hulpmiddelen. Die van de upload staat alleen op de pagina zelf ("File types students may hand
  in"). Op de pagina is dat goed te vinden, maar de zoekfunctie wijst de verkeerde kant op.
- **K5.** `data-qte-keep-order` (Put areas in order) staat op de Accessibility-tab als "Keep it".
  Dat label zegt zonder context niet wat het doet.
- **K6.** De tolerantie bij Click a point en Place an object verschijnt pas als er een punt of
  object staat. Dat is logisch, maar in de lege vraag zegt niets dat die instelling bestaat.
- **K7.** Een paar PCI-labels zijn constructeurstaal, en dat is acceptabel: "It hands back"
  (`base-type`), "How many" (`cardinality`) en "Name (starts with data-)".
- **K8.** In `controls.ts` heeft elk control maar één `xsdPath`. Daardoor zijn
  qti-order-interaction/@orientation en qti-associable-hotspot/@shape aan geen enkel control
  gekoppeld, ook al zet hetzelfde control ze. Gemeld aan frontend-properties.

¹ Niet gekoppeld in `CONTROLS`. Beide staan in de app en in de dekkingsmatrix: "Put in order ›
Properties › Layout classes › Answers go" (`ixclass.orientation`) en "Properties › This area ›
Shape" (`graphic.area.shape`). Maar het control-id verwijst met zijn `xsdPath` alleen naar
choice of hotspot-choice. De e2e koppelt ze zelf via `ids` en vindt ze in 1 klik. De ontbrekende
koppeling in `controls.ts` is K8.
² Op de pagina, in de vraag zelf: geen klik nodig.

## Per vraagsoort

### Multiple choice

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-choice-interaction/@max-choices` | Selection, 1 klik | Students pick | nee: "answers" → Answers go (Selection) | ja: "max-choices" → Students pick (Selection) |
| `qti-choice-interaction/@min-choices` | niet gevonden | – | nee: "minimum" → Lowest version (Selection) | nee: "min-choices" → At least (Selection) |
| `qti-choice-interaction/@shuffle` | Selection, 1 klik | Shuffle answers for each student | ja: "shuffle" → Shuffle answers for each student (Selection) | (zelfde) |
| `qti-simple-choice/@fixed` | niet gevonden | – | nee: "keep in place" → Keep in place when shuffling (Selection) | nee: "fixed" → Keep in place when shuffling (Selection) |
| `qti-choice-interaction/@orientation` | Selection, 2 kliks | Answers go | nee: "horizontal" → niets | nee: "orientation" → Answers go (Selection) |

### Short answer

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-text-entry-interaction/@expected-length` | Selection, 1 klik | Box length | nee: "width" → Width in pixels (Selection) | ja: "expected-length" → Box length (Selection) |
| `qti-response-declaration/@base-type` | Selection, 1 klik | Answer is | nee: "number" → Number (Selection) | ja: "base-type" → Answer is (Selection) |
| `qti-map-entry/@case-sensitive` | Selection, 1 klik | Ignore capitals | ja: "capital" → Ignore capitals (Selection) | ja: "case-sensitive" → Ignore capitals (Selection) |
| `qti-text-entry-interaction/@pattern-mask` | Selection, 1 klik | Only allow | ja: "pattern" → Only allow (Selection) | ja: "pattern-mask" → Only allow (Selection) |
| `qti-text-entry-interaction/@placeholder-text` | Selection, 1 klik | Placeholder | ja: "placeholder" → Placeholder (Selection) | ja: "placeholder-text" → Placeholder (Selection) |

### Long answer

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-extended-text-interaction/@expected-lines` | Selection, 1 klik | Expected lines | ja: "lines" → Expected lines (Selection) | ja: "expected-lines" → Expected lines (Selection) |
| `qti-extended-text-interaction/@expected-length` | Selection, 1 klik | Expected length | nee: "length" → Box length (Selection) | nee: "expected-length" → Box length (Selection) |
| `qti-extended-text-interaction/@format` | Selection, 1 klik | Students write | nee: "format" → Format hint (Selection) | (zelfde) |
| `qti-extended-text-interaction/@placeholder-text` | Selection, 1 klik | Placeholder | nee: "placeholder" → Placeholder (Selection) | nee: "placeholder-text" → Placeholder (Selection) |
| `qti-extended-text-interaction/@min-strings` | niet gevonden | – | nee: "required" → Answer required (Selection) | nee: "min-strings" → At least … separate answers (Selection) |

### Dropdown in text

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-inline-choice-interaction/@shuffle` | Selection, 1 klik | Shuffle options for each student | nee: "shuffle" → Shuffle answers for each student (Selection) | (zelfde) |
| `qti-inline-choice-interaction/@required` | Selection, 1 klik | Answer required | ja: "required" → Answer required (Selection) | (zelfde) |
| `qti-inline-choice-interaction/@data-prompt` | Selection, 1 klik | Text before choosing | ja: "prompt" → Text before choosing (Selection) | ja: "data-prompt" → Text before choosing (Selection) |
| `qti-inline-choice/@fixed` | niet gevonden | – | nee: "keep in place" → Keep in place when shuffling (Selection) | nee: "fixed" → Keep in place when shuffling (Selection) |
| `qti-inline-choice-interaction/@class` | Selection, 2 kliks | Box width | nee: "width" → Width in pixels (Selection) | nee: "class" → Style names (Selection) |

### Put in order

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-order-interaction/@shuffle` | Selection, 1 klik | Shuffle answers for each student | nee: "shuffle" → Shuffle answers for each student (Selection) | (zelfde) |
| `qti-order-interaction/@max-choices` | Selection, 1 klik | Students order | nee: "how many" → How many (Selection) | nee: "max-choices" → Students pick (Selection) |
| `qti-order-interaction/@min-choices` | niet gevonden | – | nee: "minimum" → Lowest version (Selection) | nee: "min-choices" → At least (Selection) |
| `qti-order-interaction/@orientation` | niet gekoppeld¹ | – | nee: "horizontal" → niets | nee: "orientation" → Answers go (Selection) |
| `qti-simple-choice/@fixed` | niet gevonden | – | nee: "keep in place" → Keep in place when shuffling (Selection) | nee: "fixed" → Keep in place when shuffling (Selection) |

### Match pairs

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-match-interaction/@max-associations` | Selection, 1 klik | At most | nee: "pairs" → Pairs students may make: at most (Selection) | ja: "max-associations" → At most (Selection) |
| `qti-match-interaction/@min-associations` | Selection, 1 klik | At least | nee: "minimum" → Lowest version (Selection) | ja: "min-associations" → At least (Selection) |
| `qti-match-interaction/@shuffle` | Selection, 1 klik | Shuffle the options for each student | nee: "shuffle" → Shuffle answers for each student (Selection) | (zelfde) |
| `qti-simple-associable-choice/@match-max` | Selection, 1 klik | Can be used … times (0 = any number), right option C | nee: "more than once" → May choose the same one more than once (Test outline) | ja: "match-max" → Can be used … times (0 = any number) (Selection) |
| `qti-simple-associable-choice/@fixed` | Selection, 1 klik | Keep in place when shuffling, right option C | nee: "keep in place" → Keep in place when shuffling (Selection) | nee: "fixed" → Keep in place when shuffling (Selection) |

### Connect pairs

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-associate-interaction/@max-associations` | Selection, 1 klik | At most | nee: "pairs" → Pairs students may make: at most (Selection) | nee: "max-associations" → At most (Selection) |
| `qti-associate-interaction/@min-associations` | Selection, 1 klik | At least | nee: "minimum" → Lowest version (Selection) | nee: "min-associations" → At least (Selection) |
| `qti-associate-interaction/@shuffle` | Selection, 1 klik | Shuffle the options for each student | nee: "shuffle" → Shuffle answers for each student (Selection) | (zelfde) |
| `qti-simple-associable-choice/@match-max` | Selection, 1 klik | Can be used … times (0 = any number), option 4 | nee: "more than once" → May choose the same one more than once (Test outline) | nee: "match-max" → Can be used … times (0 = any number) (Selection) |
| `qti-simple-associable-choice/@match-min` | Selection, 1 klik | Must be used … times, option 4 | nee: "at least" → At least (Selection) | nee: "match-min" → Must be used … times (Selection) |

### Drag words into gaps

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-gap-match-interaction/@max-associations` | Selection, 1 klik | Gaps students fill (at most) | ja: "gaps" → Gaps students fill (at most) (Selection) | nee: "max-associations" → At most (Selection) |
| `qti-gap-match-interaction/@shuffle` | Selection, 1 klik | Shuffle answers for each student | nee: "shuffle" → Shuffle answers for each student (Selection) | (zelfde) |
| `qti-gap-text/@match-max` | Selection, 1 klik | A word can be used in more than one gap | nee: "more than once" → May choose the same one more than once (Test outline) | nee: "match-max" → Can be used … times (0 = any number) (Selection) |
| `qti-gap/@required` | Selection, 1 klik | Gap 1 | nee: "required" → Answer required (Selection) | (zelfde) |
| `qti-gap-match-interaction/@min-associations` | Selection, 1 klik | Gaps students must fill (at least) | nee: "minimum" → Lowest version (Selection) | nee: "min-associations" → At least (Selection) |

### Select words in a text

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-hottext-interaction/@max-choices` | Selection, 1 klik | Students pick | nee: "how many" → How many (Selection) | nee: "max-choices" → Students pick (Selection) |
| `qti-hottext-interaction/@min-choices` | niet gevonden | – | nee: "minimum" → Lowest version (Selection) | nee: "min-choices" → At least (Selection) |
| `qti-hottext-interaction/@data-max-selections-message` | Selection, 2 kliks | Message: too many chosen | nee: "message" → Error message (Selection) | nee: "data-max-selections-message" → Message: too many chosen (Selection) |
| `qti-hottext-interaction/@class` | Selection, 1 klik | Hide radio buttons and checkboxes | nee: "hide" → Show or hide (Selection) | nee: "class" → Style names (Selection) |
| `qti-hottext-interaction/@data-min-selections-message` | Selection, 2 kliks | Message: too few chosen | nee: "too few" → Message: too few chosen (Selection) | nee: "data-min-selections-message" → Message: nothing chosen (Selection) |

### Click areas on a picture

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-hotspot-interaction/@max-choices` | Selection, 1 klik | Students click | nee: "how many" → How many (Selection) | nee: "max-choices" → Students pick (Selection) |
| `qti-hotspot-interaction/@min-choices` | Selection, 1 klik | An answer is required | nee: "minimum" → Lowest version (Selection) | nee: "min-choices" → At least (Selection) |
| `qti-hotspot-choice/@shape` | Selection, 1 klik | Shape | ja: "shape" → Shape (Selection) | (zelfde) |
| `qti-hotspot-choice/@hotspot-label` | Selection, 1 klik | Name (read to students who cannot see it) | nee: "name" → Name (Selection) | ja: "hotspot-label" → Name (read to students who cannot see it) (Selection) |
| `img/@src` | Selection, 1 klik | Picture file or address | nee: "picture" → Stored as (Selection) | nee: "src" → File (Selection) |

### Click a point on a picture

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-select-point-interaction/@max-choices` | Selection, 1 klik | Students click | nee: "how many" → How many (Selection) | nee: "max-choices" → Students pick (Selection) |
| `qti-select-point-interaction/@min-choices` | Selection, 1 klik | An answer is required | nee: "minimum" → Lowest version (Selection) | nee: "min-choices" → At least (Selection) |
| `qti-area-map-entry/@coords` | niet gevonden | – | nee: "tolerance" → Margin size (Scoring) | nee: "coords" → Clickable part (Selection) |
| `img/@src` | Selection, 1 klik | Picture file or address | nee: "picture" → Stored as (Selection) | nee: "src" → File (Selection) |
| `qti-select-point-interaction/@aria-label` | Accessibility, 2 kliks | Screen reader label | nee: "description" → Description of the role (Selection) | nee: "aria-label" → Accessible name (Selection) |

### Place an object on a picture

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-position-object-interaction/@max-choices` | niet gevonden | – | nee: "how many" → How many (Selection) | nee: "max-choices" → Students pick (Selection) |
| `qti-position-object-interaction/@min-choices` | niet gevonden | – | nee: "minimum" → Lowest version (Selection) | nee: "min-choices" → At least (Selection) |
| `qti-position-object-interaction/@center-point` | niet gevonden | – | nee: "hold" → Placeholder (Selection) | nee: "center-point" → Holding point (Selection) |
| `qti-area-map-entry/@coords` | niet gevonden | – | nee: "tolerance" → Margin size (Scoring) | nee: "coords" → Clickable part (Selection) |
| `img/@src` | Selection, 1 klik | Picture file or address | nee: "picture" → Stored as (Selection) | nee: "src" → File (Selection) |

### Put areas of a picture in order

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-graphic-order-interaction/@max-choices` | Selection, 1 klik | Students order | nee: "how many" → How many (Selection) | nee: "max-choices" → Students pick (Selection) |
| `qti-graphic-order-interaction/@min-choices` | niet gevonden | – | nee: "minimum" → Lowest version (Selection) | nee: "min-choices" → At least (Selection) |
| `qti-hotspot-choice/@shape` | Selection, 1 klik | Shape | ja: "shape" → Shape (Selection) | (zelfde) |
| `qti-graphic-order-interaction/@data-qte-keep-order` | niet gevonden | – | nee: "keep order" → niets | nee: "data-qte-keep-order" → Keep it (Selection) |
| `img/@src` | Selection, 1 klik | Picture file or address | nee: "picture" → Stored as (Selection) | nee: "src" → File (Selection) |

### Connect areas of a picture

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-graphic-associate-interaction/@max-associations` | Selection, 1 klik | At most (0 is no limit) | nee: "pairs" → Pairs students may make: at most (Selection) | nee: "max-associations" → At most (Selection) |
| `qti-graphic-associate-interaction/@min-associations` | Selection, 1 klik | At least | nee: "minimum" → Lowest version (Selection) | nee: "min-associations" → At least (Selection) |
| `qti-associable-hotspot/@match-max` | Selection, 1 klik | Can be used: at most (0 is no limit) | nee: "more than once" → May choose the same one more than once (Test outline) | nee: "match-max" → Can be used … times (0 = any number) (Selection) |
| `qti-associable-hotspot/@shape` | niet gekoppeld¹ | – | nee: "shape" → Shape (Selection) | (zelfde) |
| `img/@src` | Selection, 1 klik | Picture file or address | nee: "picture" → Stored as (Selection) | nee: "src" → File (Selection) |

### Drag pictures onto a picture

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-graphic-gap-match-interaction/@max-associations` | Selection, 1 klik | Pairs students may make: at most | nee: "how many" → How many (Selection) | nee: "max-associations" → At most (Selection) |
| `qti-graphic-gap-match-interaction/@min-associations` | Selection, 1 klik | At least | nee: "minimum" → Lowest version (Selection) | nee: "min-associations" → At least (Selection) |
| `qti-gap-img/@match-max` | Selection, 1 klik | Each picture | nee: "more than once" → May choose the same one more than once (Test outline) | nee: "match-max" → Can be used … times (0 = any number) (Selection) |
| `qti-associable-hotspot/@match-max` | Selection, 1 klik | Each drop area | nee: "area" → Click a point on a picture Command · Insert › Question › Click a point on a picture | nee: "match-max" → Can be used … times (0 = any number) (Selection) |
| `img/@src` | Selection, 1 klik | Picture file or address | nee: "picture" → Stored as (Selection) | nee: "src" → File (Selection) |

### Custom question (PCI)

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-portable-custom-interaction/@module` | Selection, 1 klik | Module | ja: "module" → Module (Selection) | (zelfde) |
| `qti-portable-custom-interaction/@custom-interaction-type-identifier` | Selection, 1 klik | Question type | nee: "type" → Type of style sheet (Selection) | ja: "custom-interaction-type-identifier" → Question type (Selection) |
| `qti-response-declaration/@base-type` | Selection, 2 kliks | It hands back | nee: "answer is" → Answer is (Selection) | nee: "base-type" → Answer is (Selection) |
| `qti-response-declaration/@cardinality` | Selection, 2 kliks | How many | nee: "how many answers" → niets | nee: "cardinality" → How many (Selection) |
| `qti-portable-custom-interaction/@data-*` | niet gevonden | – | nee: "data" → File (path) (Selection) | nee: "data-*" → Name (starts with data-) (Selection) |

### Drawing on a picture

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `img/@src` | Selection, 2 kliks | Picture (file or address) | nee: "picture" → Stored as (Selection) | nee: "src" → File (Selection) |
| `img/@width` | Selection, 2 kliks | Width (pixels) | nee: "width" → Width in pixels (Selection) | (zelfde) |
| `img/@height` | Selection, 2 kliks | Height (pixels) | nee: "height" → Height in pixels (Selection) | (zelfde) |
| `qti-drawing-interaction/picture` | Selection, 2 kliks | Stored as | nee: "stored" → Stored as (Selection) | nee: "qti-drawing-interaction/picture" → Stored as (Selection) |
| `qti-drawing-interaction/@class` | geen eigen control | – | nee: "class" → Style names (Selection) | (zelfde) |

### File upload

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-upload-interaction/@type` | op de pagina, 0 kliks² | – | nee: "file type" → File type (Selection) | nee: "type" → Type of style sheet (Selection) |
| `qti-upload-interaction/@class` | geen eigen control | – | nee: "class" → Style names (Selection) | (zelfde) |
| `qti-upload-interaction/qti-prompt` | op de pagina, 0 kliks² | – | nee: "prompt" → Text before choosing (Selection) | nee: "qti-upload-interaction/qti-prompt" → niets |
| `qti-assessment-item/@time-dependent` | Item, 2 kliks | Time dependent | nee: "time" → Time dependent (Item) | nee: "time-dependent" → Time dependent (Item) |
| `qti-assessment-item/@title` | Item, 2 kliks | Title | ja: "title" → Title (Item) | (zelfde) |

### Slider

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-slider-interaction/@lower-bound` | Selection, 1 klik | Runs from | nee: "lowest" → Lowest value (Selection) | nee: "lower-bound" → Total at least (Scoring) |
| `qti-slider-interaction/@upper-bound` | Selection, 1 klik | Runs to | nee: "highest" → Highest value (Selection) | nee: "upper-bound" → Total at most (Scoring) |
| `qti-slider-interaction/@step` | Selection, 1 klik | Step | ja: "step" → Step (Selection) | (zelfde) |
| `qti-slider-interaction/@step-label` | Selection, 2 kliks | Write the value at each step | nee: "labels" → Answer labels (Selection) | nee: "step-label" → Write the value at each step (Selection) |
| `qti-slider-interaction/@reverse` | Selection, 2 kliks | Turn it round | nee: "reverse" → Turn it round (Selection) | (zelfde) |

### Hint button

| Attribuut | Waar en kliks | Naam in de app | Alt+Q docentwoord | Alt+Q QTI-naam |
|---|---|---|---|---|
| `qti-end-attempt-interaction/@title` | Selection, 1 klik | Text on the button | ja: "button text" → Text on the button (Selection) | nee: "title" → Title (Item) |
| `qti-end-attempt-interaction/@count-attempt` | Selection, 1 klik | Counts as an attempt | ja: "count" → Counts as an attempt (Selection) | ja: "count-attempt" → Counts as an attempt (Selection) |
| `qti-assessment-item/@adaptive` | Selection, 1 klik | Students can answer again (adaptive item) | ja: "adaptive" → Adaptive (Item) | (zelfde) |
| `qti-assessment-item/@time-dependent` | Item, 2 kliks | Time dependent | nee: "time" → Time dependent (Item) | nee: "time-dependent" → Time dependent (Item) |
| `qti-assessment-item/@title` | Item, 2 kliks | Title | ja: "title" → Title (Item) | (zelfde) |
