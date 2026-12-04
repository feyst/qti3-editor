# Jury — ontwerpstap 6: template-items (variabele vragen)

Datum: 2026-12-04 · Jury: ux-jury, met het spec-oordeel van de spec-analist
([jury-anon/spec-oordeel.md](jury-anon/spec-oordeel.md)) · Beoordeeld: de geanonimiseerde kopieën in
`jury-anon/ontwerp-1..3` (`index.html`, `kaart.md`, `rationale.md`). Niet gekeken in `variant-*`.

## Werkwijze

- **De zes paden uit de brief** in elk ontwerp zelf doorlopen, in headless Chromium (Playwright
  1.65.1), met het toetsenbord waar het ontwerp dat aanbiedt. Na elke stap zijn de focus en
  `role=status` gelogd.
  - Woorden selecteren gaat in de prototypes niet altijd met de muis. Daarom staat de selectie in het
    script (Range API), en daarna gaat alles met de sneltoets van het ontwerp.
- **XML** na de paden uit de XML-weergave gehaald en gevalideerd met `spec/tools/validate.mjs`
  (libxml2) en `validate-xerces.mjs`.
- **Engine-controle:** de geëxporteerde XML in 300 sessies gedraaid met `createItemSession` uit
  `packages/qti-model`. Gecontroleerd: a ≠ b, juiste antwoord = a × b, en de zichtbaarheid van het
  voorwaardelijke antwoord volgt "a is even".
- **axe-core 4.14** (WCAG 2.2 AA) getest op het vel, de werkmap of het Variables-blad, Try it en in
  donker (`prefers-color-scheme`).
- **WebKit** (Playwright WebKit 2388): alle zes paden in elk ontwerp nog een keer in één doorloop, plus
  axe in licht en donker. Schermafbeeldingen `wk-o<n>-*`.
- **Het spec-oordeel** van de spec-analist is verwerkt, ook ADR 0029 §2d (float-sleutel afgerond) die
  vandaag naar aanleiding van ontwerp 2 is aangevuld.

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/) (`o1-*`, `o2-*`, `o3-*`).

## De drie richtingen

| | Ontwerp 1 "Schrijf één voorbeeld, laat het variëren" | Ontwerp 2 "Draws" (mail merge) | Ontwerp 3 "Velden, zoals in Word" |
|---|---|---|---|
| Variabele maken | Getal selecteren, **Ctrl+Alt+V** (*Make it vary*): een zin "[a] is [a random whole number] from [2] to [9]". Wat er stond blijft trekking 1, "your example". | **Alt+Shift+F** op de cursorplek: dialoog *Insert the value of a variable*, Enter voegt `«a»` in. Een getypt getal wordt **niet** omgezet (de 7 bleef staan naast `«a»`). | Woord selecteren, **Ctrl+F9** (*Make it a variable*), Enter. **Alt+F9** wisselt namen/waarden, **F9** trekt opnieuw. Het getypte voorbeeld gaat verloren. |
| Juiste antwoord | zin onder het antwoordvak: `=a*b` → "follows the draw" | Properties van het antwoordvak: `=a*b` | knop *Correct answer…* onder de vraag: *Calculated from the draw: a × b* ("Reads as: PRODUCT(a, b)") |
| Voorwaarde | *Only draws where…*: voorstel "a is not equal to b" in één handeling | knop *Condition*: voorstellen (a ≠ b, a + b < 20, a even) of eigen formule | Variables-blad › *Add a condition*: typ `a ≠ b` (ook `is even`, `and`) |
| Trekkingen | tabel onder het vel: rij = trekking, kolom = waarde met formule; *Tries*, *Kept*, ↑↓/Spatie/F9 | paneel onder het vel: kolom = trekking (seed, *Lock*), rij = waarde, *Tries*, **A right answer scores** | strook boven het vel: vijf kaarten met slot, *Draw again*, *Try draw n…*, *Show names* |
| Rules (ADR 0034) | groep *Before the question* in de werkmap, **alleen lezen** | **bewerkbare treegrid met formulebalk** en *Add a rule…* (alle regelsoorten) | Rules-blad met formule en zin, **alleen lezen** |

## Wat ik tegenkwam, per pad

### Pad 1: "Wat is a × b?" met het antwoord als formule

- **Ontwerp 1.** Getal selecteren, Ctrl+Alt+V, Enter: de waarde en het bereik zijn geraden uit het
  getal. Tweede waarde idem. In het antwoordvak `=a*b`: "The correct answer follows the draw: a * b".
  **Kortste en meest natuurlijke pad**: je schrijft een gewone vraag en maakt hem daarna variabel.
- **Ontwerp 2.** Alt+Shift+F, Enter: `«a»` op de cursorplek. Voor de tweede variabele een paar
  toetsen. Het juiste antwoord staat in Properties (`=a*b`), niet op het vel.
  - Wie eerst "What is 7 × 6?" typt, moet de getallen zelf weghalen: een geselecteerd getal wordt niet
    vervangen (`o2-p1-selected-number.png`).
- **Ontwerp 3.** Selectie, Ctrl+F9, Enter, twee keer. *Correct answer…* › *Calculated* › `a × b`,
  Enter. Rekentekens (×, ÷, ≠) en een leesbare canonieke vorm "Reads as: PRODUCT(a, b)".
  - **De statusmeldingen missen de waarde**: "In draw 1 it is empty" terwijl het veld 8 toont, en
    "In draw 1 that is ." na het juiste antwoord.
  - Het getypte voorbeeld (7 × 6) wordt meteen een willekeurige trekking (8 × 8).

### Pad 2: voorwaarde a ≠ b

- **Ontwerp 1.** *Only draws where…* stelt "a is not equal to b" voor; één Enter. De kolom *Tries*
  toont per trekking hoeveel pogingen nodig waren (bijv. 2).
- **Ontwerp 2.** Dialoog met voorstellen uit het item en een eigen formule, met de uitleg over 100
  pogingen. In Rules: `ONLY IF NOT(a = b)`.
- **Ontwerp 3.** *Add a condition*, typ `a ≠ b`, Enter: "Draw again until a ≠ b. All draws meet it."
  Ik heb ook `a + b < 4` getypt (onhaalbaar): de status zegt "5 draws could not meet it in 100 tries;
  they use the starting values" en de tabel toont `∅` (ADR 0014, ADR 0021). Goed gedaan.
  - `≠` moet je kunnen typen; er is geen voorstel en geen keuzelijst zoals in 1 en 2.

### Pad 3: printed-variable met 2 decimalen

- **Ontwerp 1.** 0.35 variabel maken geeft `c`, een willekeurig getal van 0 tot 1 met 2 decimalen, en
  "Here it is shown [with 2 decimals]". Trekking 1 is **niet** 0.35: het eigen voorbeeld werkt niet
  bij decimalen (het ontwerp zegt dat zelf, spec B2). Properties heeft alle attributen van
  `qti-printed-variable`.
- **Ontwerp 2.** `price` (2–9, 2 decimalen, `%.2f`). `price*3` geeft 19.169999999999998, en *A right
  answer scores* is 0 in 4 van de 5 trekkingen. Problems meldt de "rounding tail" en stelt ROUNDTO
  voor, maar zonder knop. **Dit is de enige van de drie die de float-staart vindt**; het spec-oordeel
  rekende het na, en het leidde tot ADR 0029 §2d.
- **Ontwerp 3.** `avg` als *calculated: (a + b) ÷ 2*, daarna Enter op het veld: Properties ›
  *Number format* met voorbeelden ("2 decimals (7.50)"), en onder *More* base, index, delimiter,
  field en mapping-indicator. Het vel toont 8.00 en 7.50 (`format="%.2f"`). De keuze "decimalen"
  zit niet in de dialoog, wel in Properties.

### Pad 4: een keuze die alleen verschijnt als a even is

- **Ontwerp 1.** *Only in some draws…* op het antwoord stelt "only when a is even" voor. XML:
  `SHOW_D` (identifier, single) in een `qti-template-condition` zonder else, dus NULL bij oneven —
  **de veiligste vorm** (spec B).
- **Ontwerp 2.** Properties › *When is this answer shown?*: Always / Only when a is even / odd /
  another condition. Eén gedeelde lijst `SHOWN` (multiple) met `qti-multiple(SHOWN, ODD)`. Engine:
  juist. Risico: bij dubbele keuze-identifiers over interacties heen toont "B" in vraag 1 ook B in
  vraag 2 (spec C1).
- **Ontwerp 3.** *Show only when…* › typ "a is even", Enter. De status legt SHOW-01 uit en de editor
  maakt `SHOW_D` = D of `NONE`. Per trekking klopt "hidden in this draw" (a = 7, 9, 3, 5 verborgen,
  a = 4 zichtbaar).
  - **Het Rules-blad toont `SET SHOW_D = "yes"` / `"no"`**, terwijl de XML D/NONE schrijft. Dat is
    precies de valkuil van SHOW-01, nu als verschil tussen weergave en bestand.
  - Een keuze of blok met identifier `NONE` zou altijd zichtbaar zijn bij "else" (spec D).
  - Ook `RANDOM_INTEGER(, min: 2, max: 9)` heeft een losse komma.

### Pad 5: vijf trekkingen naast elkaar, één vastzetten

- **Ontwerp 1.** ↑↓ kiest een rij (het vel toont die trekking en de waarden worden gezegd), Spatie
  bewaart, F9: "3 new, 2 kept". Volledig met het toetsenbord.
- **Ontwerp 2.** *Lock* in de kolomkop, *Draw again* trekt de rest. Seed per kolom.
  - **De eerste vijf trekkingen zijn slecht gespreid**: in multiply.xml a = 7, 7, 7, 9, 7, en
    trekking 1 en 3 waren gelijk (7 × 2). Dat oogt niet willekeurig en verbergt fouten.
- **Ontwerp 3.** Slot op trekking 2, F9 vanaf het vel: "Drew again; 1 locked draw kept." De kaarten
  tonen de waarden en het antwoord. Alt+F9 toont `{a} × {b}`.
  - Ook hier zijn de eerste trekkingen slecht gespreid (b = 8, 6, 6, 6, 6). Na F9 is het normaal.

### Pad 6: Try it op een trekking

- **Ontwerp 1.** Ctrl+Shift+F2 op een rij: dezelfde waarden als leerling. 30 scoort 1/1, 31 scoort
  0; *Start again* houdt de waarden (ADR 0033).
- **Ontwerp 2.** Ctrl+F2 op de getoonde trekking. 36 scoort 1; het paneel *Result* toont seed,
  waarden en juiste antwoord.
- **Ontwerp 3.** Kaart 2 kiezen, *Try draw 2…*: een strook met Q1 en Q2 (het verborgen antwoord D
  ontbreekt terecht). 54 → "Score 1 of 2", 55 → "Score 0 of 2", met het juiste antwoord in de status.
  - De score wordt **twee keer** aangekondigd: er zijn twee `role=status`.
  - Problems zegt "No problems in this item", terwijl vraag 2 ("Which number is a × b?") een vaste
    sleutel 42 heeft. De AUTH-waarschuwing uit de eigen kaart verschijnt niet.

## Geldigheid en spec (spec-oordeel en eigen controle)

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| XSD (libxml2 + Xerces), XML na de paden | geldig | geldig (3 voorbeelden) | geldig |
| Engine, 300 sessies (a ≠ b, sleutel, zichtbaarheid) | 0 afwijkingen | 0 afwijkingen | 0 afwijkingen |
| SHOW-01-vorm | `SHOW_<id>` = id of NULL (veiligst) | gedeelde lijst `SHOWN` (C1) | `SHOW_D` = D of `NONE`; Rules toont yes/no |
| Float-sleutel met staart | niet gezien | **gevonden** en getoond | niet gezien |
| `=` op decimalen | `qti-equal` exact (A1) | formuletaal stap 4 | `qti-equal` exact (A1) |
| Herkennen bij openen (ADR 0034) | niet uitgewerkt (B3) | letterlijk, zoals ADR 0029 §4 | herkenningsvorm |
| Kaartfouten | — | "record niet (XSD)" onjuist; `SHUFFLE` bestaat niet (C2, C3) | "record alleen in Rules" (A3) |

### Volledigheid tegen de brief

| Brief-eis | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| 1. Volledige template processing in de Rules-werkmap | leesbaar, niet bewerkbaar; else-if, else, exit en outcome-default alleen in de kaart | **gebouwd**: if, exit, set-default-value, constraint, wijzigen, verwijderen | leesbaar, niet bewerkbaar; else-if, exit, outcome-default alleen in de kaart |
| 2. printed-variable, alle attributen | gebouwd | gebouwd | gebouwd |
| 2. template-block | gebouwd (*Text for some draws*) | gebouwd | **alleen kaart** |
| 2. template-inline | kaart | kaart (menu-ingang met uitleg) | **alleen kaart** |
| 2. show-hide `hide` | gebouwd (*except when*) | gebouwd (*Turn it round*) | **alleen kaart** |
| 2. keuzes op andere interacties | kaart | kaart | kaart |
| 3. set-correct-response | gebouwd | gebouwd | gebouwd (tekstinvoer) |
| 3. set-default-value | respons gebouwd | respons én outcome gebouwd | respons gebouwd |
| 3. sleutel 3a/3b/3c als formule | kaart | kaart, typecontrole gebouwd | kaart |
| 4. constraint + 100 pogingen | gebouwd | gebouwd | gebouwd, met `∅` |
| 5. trekkingen, Draw again, Lock, Try it | gebouwd | gebouwd, met seed zichtbaar | gebouwd |
| `math-variable`, `param-variable`, default | gebouwd | gebouwd | gebouwd |

Ontwerp 3 laat de meeste QTI-opties alleen op papier: template-block, template-inline, `show-hide="hide"`,
else-if, exit-template en de outcome-default. Dat is de zware aftrek uit de rubric. Ontwerp 1 mist
vooral het bewerken in Rules. Ontwerp 2 is het meest volledig gebouwd.

## WebKit

Alle drie werken in WebKit zoals in Chromium; ik vond geen verschil in gedrag.
- **Ontwerp 1.** Ctrl+Alt+V, *Only draws where…*, *Only in some draws…*, Spatie/F9 in de tabel en
  Ctrl+Shift+F2 werken. De statusmeldingen zijn gelijk ("Drawn again: 3 new draws, 2 kept").
- **Ontwerp 2.** Alt+Shift+F, de voorwaarde-dialoog, *Lock*, *Draw again* en Ctrl+F2 werken. Na
  Ctrl+F2 staat de focus op *Submit answer*, niet in het antwoordveld.
- **Ontwerp 3.** Ctrl+F9, Alt+F9, F9, de voorwaarde, Number format en *Try draw n…* werken. Ook hier
  "In draw 1 that is ." en twee statussen bij Check.
- axe in WebKit: 0 meldingen in alle drie, licht en donker (beginstand), en in Try it.

## Toegankelijkheid

- **Ontwerp 1.** axe schoon op het vel, de werkmap en Try it. In donker één contrastfout op een
  printed-variable-label (`#pv-pv13`). De trekkingstabel is volledig met het toetsenbord te bedienen,
  en de waarden worden gezegd.
- **Ontwerp 2.** axe schoon op het vel, Try it, de werkmap en in donker. De treegrid met formulebalk
  is de enige bewerkbare regel-editor en is met F2/Enter/Delete te bedienen. Eén status.
- **Ontwerp 3.** axe schoon op het vel, het Variables-blad, Rules en in donker. Een veld is één
  tabstop met de naam in `aria-label` ("Field avg, now 8. Enter for its settings."). Twee
  `role=status` bij Check.

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 5 | 3 | 4 |
| Efficiëntie (2×) | 4 | 4 | 4 |
| Volledigheid (3×) | 3 | 5 | 2 |
| Consistentie (2×) | 4 | 5 | 4 |
| Foutpreventie (2×) | 4 | 4 | 3 |
| Toegankelijkheid (2×) | 4 | 5 | 4 |
| Uitstraling (1×) | 4 | 4 | 4 |
| **Gewogen totaal** | **60** | **64** | **52** |

Per criterium één zin bewijs:
- **Leerbaarheid.**
  - 1: je schrijft een gewone vraag en maakt het getal met Ctrl+Alt+V variabel; naam, soort en bereik
    worden geraden en je eigen voorbeeld blijft trekking 1.
  - 3: Word-velden (Ctrl+F9, Alt+F9, F9) en formules in rekentekens zijn herkenbaar, maar het getypte
    voorbeeld verdwijnt en de status noemt de waarde niet.
  - 2: invoegen op de cursorplek zoals mail merge; een getypt getal wordt niet omgezet, en het juiste
    antwoord staat in Properties in plaats van op het vel.
- **Efficiëntie.**
  - Alle drie: twee toetsen per variabele en één handeling voor de voorwaarde (1 en 2 met voorstel,
    3 door te typen).
  - 1 is het snelst bij de trekkingen (↑↓, Spatie, F9 in de tabel); 3 bij F9 en Alt+F9 vanaf het
    vel; 2 met Lock in de kolomkop.
- **Volledigheid.**
  - 2 bouwt de volledige template processing in de bewerkbare Rules-treegrid, plus template-block en
    outcome-defaults.
  - 1 heeft alles een plek, maar Rules is alleen-lezen.
  - 3 laat template-block/-inline, `hide`, else-if, exit en outcome-default alleen in de kaart (zware
    aftrek).
- **Consistentie.**
  - 2: één regel-editor met de formuletaal van stap 4, precies wat ADR 0034 en de brief vragen.
  - 1: de werkmap met een kolom per trekking, maar regels wijzigen kan alleen via de zinnen.
  - 3: het Word-veldmodel is consequent, maar Rules toont yes/no terwijl het bestand D/NONE heeft.
- **Foutpreventie.**
  - 2: de rij *A right answer scores* vond de float-staart die de andere twee missen; wel de gedeelde
    `SHOWN`-lijst (C1) en slecht gespreide eerste trekkingen.
  - 1: de veiligste SHOW-vorm (NULL), de kolom *Tries* en een waarschuwing voor een vaste sleutel.
  - 3: de onhaalbare voorwaarde wordt duidelijk gemeld met `∅`, maar `NONE` kan botsen en de
    AUTH-waarschuwing verschijnt niet.
- **Toegankelijkheid.**
  - 2: axe schoon in alle weergaven en in donker, met een treegrid die met het toetsenbord werkt.
  - 1: één contrastfout in donker.
  - 3: schoon, maar twee statussen bij Check.
- **Uitstraling.** Alle drie zijn rustig en Word-achtig; geen SaaS-kaarten. 1 met een stippellijn en
  de naam in klein, 2 met `«a»`, 3 met grijze velden.

## Advies

**Winnaar: Ontwerp 2** ("Draws"), 64. **Nummer twee: Ontwerp 1** ("Schrijf één voorbeeld, laat het
variëren"), 60. Ontwerp 3 volgt met 52.

Waarom ontwerp 2 wint:
- Het is het enige dat de eis van de brief invult: **de volledige template processing in dezelfde
  Rules-werkmap** als stap 4, bewerkbaar, met één regel-editor (ADR 0034).
- Het **controleert of een leerling de vraag goed kán hebben**: de rij *A right answer scores* speelt
  de sleutel van elke trekking door de RP. Zo kwam de float-staart boven, en daaruit volgde ADR 0029
  §2d.
- Het is het meest volledig gebouwd, en axe is overal schoon.

Ontwerp 1 heeft het beste gewone pad. Daarom komen de belangrijkste overnames daarvandaan: de docent
moet een vraag kunnen schrijven met echte getallen en die daarna variabel maken.

### Herstellen in Ontwerp 2

1. **Een geselecteerd getal of woord omzetten** in een variabele (zie overname 1 uit ontwerp 1). Nu
   blijft het getal staan naast `«a»`.
2. **Zichtbaarheid per keuze als `SHOW_<id>`** = id of NULL (vorm van ontwerp 1), in plaats van één
   gedeelde lijst `SHOWN`. Dat voorkomt C1 zonder uniekheidscontrole. Template-blokken idem.
3. **Seeds goed spreiden**: de vijf eerste trekkingen mogen niet gelijk zijn of op één waarde
   blijven hangen (een gehashte seed per trekking, en bij een dubbele trekking de volgende seed).
4. **Float-sleutel volgens ADR 0029 §2d**: de editor schrijft `qti-equal-rounded` en `qti-round-to`
   zelf. De rij *A right answer scores* blijft als controle; de Problems-tip "rond af" vervalt voor
   wat de editor zelf schrijft.
5. **Het juiste antwoord ook op het vel**, als zin onder het antwoordvak (zoals 1 en 3), met
   Properties als volledige plek.
6. **Kaart corrigeren**: `record` mag wel (A3: lezen en bewaren, tonen via `field`); `SHUFFLE(…)`
   eruit (C3).
7. **template-inline en hottext bouwen** zoals beschreven, met de hulptekst bij hottext
   (`info§5.65`).

### Overnemen in Ontwerp 2

Uit **Ontwerp 1**:
1. **"Make it vary"**: een getal of woord in de tekst selecteren en variabel maken, met naam, soort en
   bereik geraden uit wat er stond. Het eigen voorbeeld blijft trekking 1 (met de uitleg dat dit bij
   decimalen niet kan).
2. **Voorstellen in één handeling**: "Only draws where a is not equal to b" en "only when a is even"
   uit het item. Ontwerp 2 heeft ze al in de dialoog; neem de directe ingang op het antwoord over.
3. **De trekkingstabel met het toetsenbord**: ↑↓ kiest een trekking en het vel volgt, Spatie zet
   vast, F9 trekt opnieuw.
4. **De AUTH-waarschuwing voor een vaste sleutel** in een variërende vraag (spec A2; regel te
   besluiten door lead en model-validatie).
5. **Try it houdt de waarden bij *Start again*** en staat op Ctrl+Shift+F2 vanuit een rij.

Uit **Ontwerp 3**:
1. **Alt+F9 en F9 vanaf het vel**: namen of waarden tonen, en opnieuw trekken zonder naar het paneel
   te gaan.
2. **Voorwaarden typen in rekentekens** (`a ≠ b`, `is even`, `and`) met "Reads as" in de canonieke
   formule, naast de voorstellen.
3. **De melding bij een onhaalbare voorwaarde**: "n draws could not meet it in 100 tries; they use the
   starting values", met `∅` in de tabel.
4. **Number format met voorbeelden** ("2 decimals (7.50)", "Scientific (7.5e+0)") in Properties.
5. **Een veld als één tabstop** met de naam en waarde in de toegankelijke naam.

## Beslispunten

### 1. Hoe begint een docent: invoegen of omzetten?

**Advies: beide, omzetten voorop.** Een getal of woord selecteren en variabel maken (ontwerp 1) is het
gewone pad; invoegen op de cursorplek (Alt+Shift+F, ontwerp 2) blijft voor een nieuwe plek. Dezelfde
dialoog voor beide.

### 2. Welke vorm voor zichtbaarheid (SHOW-01)?

**Advies: per element `SHOW_<id>`** (identifier, single), gezet in een template-condition zonder else,
dus NULL als de voorwaarde onwaar is (ontwerp 1, spec B). Geen gedeelde lijst (C1) en geen `NONE`
(botsingsrisico, spec D). Bij het openen herkent de editor ook de lijstvorm en de else-vorm, en
laat ze ongemoeid.

### 3. Trekkingen als kolommen of als rijen?

**Advies: kolommen** (ontwerp 2), omdat de werkmap van ADR 0034 al een kolom per trekking heeft en
de rijen dan dezelfde zijn als de regels. De bediening van ontwerp 1 (↑↓ wordt ←→, Spatie, F9) gaat
mee.

### 4. Controle "kan een leerling dit goed hebben?"

**Advies: altijd aan**, als rij in het trekkingenpaneel. Met ADR 0029 §2d komt de staart niet meer uit
wat de editor zelf schrijft, maar wel uit eigen regels en uit items van elders.

### 5. Eerste trekkingen

**Advies:** de vijf vaste seeds moeten verschillende trekkingen geven; een dubbele trekking schuift
door naar de volgende seed. Seeds blijven buiten de QTI (ADR 0014).

## Bewust niet gedaan

- Niet gekeken in `variant-*` en niet in de mapping van de lead (anonimiteit).
- Geen geluid of schermlezer; alleen de toegankelijke namen, `role=status` en axe.
- Niet gecommit.
