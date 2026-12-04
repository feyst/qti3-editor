# Jury — ontwerpstap 9: stimuli en companion materials

Datum: 2026-12-04 · Jury: ux-jury, met het spec-oordeel van de spec-analist
([jury-anon/spec-oordeel.md](jury-anon/spec-oordeel.md)) · Beoordeeld: de geanonimiseerde kopieën in
`jury-anon/ontwerp-1..3` (`index.html`, `kaart.md`, `rationale.md`). Niet gekeken in `variant-*`.

## Werkwijze

- **De zes paden uit de brief** in elk ontwerp zelf doorlopen, in headless Chromium (Playwright
  1.65.1), zoveel mogelijk met het toetsenbord. De knoppen *Do it for me* en *Fill in all six* heb ik
  niet gebruikt. Na elke stap zijn de focus en `role=status` gelogd.
- **WebKit** (Playwright WebKit 2388): alle zes paden in elk ontwerp nog een keer in één doorloop,
  plus axe in licht en donker. Schermafbeeldingen `wk-o<n>-*`.
- **XML** na de paden uit de XML-weergave gehaald: per ontwerp de items met links-plaatsing en met
  twee stimuli, het herstelde item, de stimuli, en in 1 en 3 het manifest. Gevalideerd met
  `spec/tools/validate.mjs` (libxml2) en `validate-xerces.mjs`.
- **axe-core 4.14** (WCAG 2.2 AA) getest op het item, de stimulus, de bewerkstand, de
  materiaaltabel en in donker.
- **Het spec-oordeel** van de spec-analist is verwerkt.

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/).

## De drie richtingen

| | Ontwerp 1 "The sharing sheet" | Ontwerp 2 "Gedeelde tekst als koptekst" | Ontwerp 3 "Gedeelde tekst als koptekst in Word" |
|---|---|---|---|
| Stimulus in het item | **gekoppeld object**: kader "Shared text · titel · used by n items", niet bewerkbaar; Enter opent de bron als eigen document | gedeeld gebied met de zin "Shown [where]" en de knoppen *Edit for all 4 questions*, *Use in more questions…*; Enter stapt erin | **grijs blok** zoals een koptekst; Enter stapt erin, de vraag wordt `inert` |
| Waarschuwing | dialoog bij de eerste toets: "in all 4 items" of **"only in wadden-n: make a copy"** | geen dialoog: de band en de status noemen de vragen | alertdialog bij de eerste toets: "Change it in all 4" |
| Koppelen | **pakketblad** (Ctrl+Shift+K): items × gedeelde teksten + materialen; Space koppelt | vinklijst *Use in more questions…* | vinklijst *Use in other questions…* (vanuit de stimulus) |
| Plaats | Properties: player decides / in the text / left / right | keuzelijst in de zin op het gebied | dialoog *Place…* met breedte |
| Materialen | kolommen in hetzelfde blad, "differs", Ctrl+D | tabel *Tools* voor een selectie, *Give it*, *Make the same* | dialoog voor een selectie: "Different — keep each", *Make the same* |
| Problemen | Problems met *Repair the link…*, *Add it to the manifest* | Problems met *Choose the shared text…* | Problems met *Point to “…”*, *Add the dependency*, *Explain “drone”…* |

## Wat ik tegenkwam, per pad

### Pad 1: van een leestekst een stimulus maken en in drie andere items gebruiken

- **Ontwerp 1.** Kop kiezen, 2× Shift+↓, **Ctrl+Shift+M**, Enter (titel voorgevuld). Een balk
  "now a shared text … used by 1 item" met *Use it in other items…*. Enter springt naar het blad, in de
  kolom van de nieuwe tekst; daar 3× ↓+Space: "Used by 4 items now". **Ongeveer tien toetsen.**
- **Ontwerp 2.** Alinea kiezen, Shift+↓, **Ctrl+Alt+H**, titel typen, Enter. Op het gebied
  *Use in more questions…*, drie vinkjes, *Use it there*.
  - De titel wordt voorgesteld uit de eerste woorden ("Twice a day"), niet uit een kop.
- **Ontwerp 3.** Blok kiezen, 3× Shift+↓, **Ctrl+Alt+S**, Enter. De dialoog zegt wat er meegaat:
  "The glossary for “pollen” moves along … The look (reading.css) is copied; it applies only to the
  shared text". Daarna moet je de stimulus in het pakket openen voor *Use in other questions…*.
  - De status zegt "Use it in more questions from Properties", maar Properties van de vraag heeft die
    knop niet; hij staat alleen in Properties van de stimulus.

### Pad 2: in één item de stimulus links van de vraag

- **Ontwerp 1.** In het blad Enter op de cel van wadden-2: het item opent met de focus op het
  kader; F6 naar Properties, *Left of the question*: "A player without the layout stylesheet shows
  the text above the question." XML: `qti-layout-row` met twee `qti-layout-col6`.
- **Ontwerp 2.** De keuzelijst "Shown [to the left of the question]" op het gebied zelf, met de
  terugvalzin in de status.
- **Ontwerp 3.** Properties › *Place…*: dialoog met *Left/Right/Above/Where the player decides* en
  een breedte (4–8 van 12).

### Pad 3: de stimulus bewerken en zien welke vier items geraakt worden

- **Ontwerp 1.** Enter op het kader opent de bron, met de regio *Used by 4 items* en een knop per
  item. Bij de eerste letter: dialoog "This text is used by 4 items" met de vier namen en de keuze
  "The text in all 4 items" of **"Only in wadden-n: make a copy for that item"**. *Go on*, typen;
  de wijziging staat in wadden-1.
- **Ontwerp 2.** Enter stapt erin; een notitie noemt de vier vragen ("What you change here changes
  in all of them"), de status herhaalt het bij de eerste toets. Geen bevestiging. Ctrl+Z draait terug.
- **Ontwerp 3.** Enter stapt erin; bij de eerste toets een alertdialog met de vier vragen, *Change it
  in all 4*. Daarna typen; de wijziging staat in q1 en q4. Per sessie één keer.

### Pad 4: een tweede stimulus (een tabel) aan één item

- **Ontwerp 1.** In het blad de kolom *Tide table*, Space op de rij: twee kaders in het item.
- **Ontwerp 2.** **Ctrl+Alt+I** › menu *Tide table*, Enter: "The question now has 2 shared texts."
- **Ontwerp 3.** *Insert shared text…*, *Insert*: "q3 now uses 2 shared texts".
  - Enter in deze dialoog drukt niet op *Insert*; ik moest klikken. Hetzelfde bij *Explain “drone”*.
  - Twee stimuli aan **dezelfde** kant kan niet (spec C3).

### Pad 5: vijf items dezelfde wetenschappelijke rekenmachine, één afwijkend gelijk trekken

- **Ontwerp 1.** In het blad: Enter op de cel *Calculator* van wadden-1, dialoog met *Scientific*,
  *Set*, en dan **↓ + Ctrl+D** per rij. De afwijkende seals-6 ("Basic · differs") krijgt met Ctrl+D
  dezelfde. De voet telt "5 × Scientific, 1 × Basic", daarna "6 × Scientific".
- **Ontwerp 2.** Vijf vragen kiezen in het pakket (Space, Shift+↓), **Ctrl+Alt+T**: tabel *Tools*.
  "Give all 5: a scientific calculator", *Give it*: "4 questions now have a scientific calculator.
  Tide 5 keeps its graphing calculator: nothing is overwritten without you." *Make the same* op die rij.
- **Ontwerp 3.** Vijf vragen kiezen, *Materials for 5 questions…*: *Calculator* staat op
  "Different — keep each", de tabel eronder wijst q4 (Basic) aan met *Make the same*. *Apply to 5
  questions*.

### Pad 6: een kapotte stimulusverwijzing vinden en herstellen

- **Ontwerp 1.** *2 problems*: STIM-01 met *Repair the link…* en PKG-03 met *Add it to the manifest*.
  De dialoog kiest standaard *Tide table*, terwijl de oude tekst "The Wadden Sea (old)" heette en
  "The Wadden Sea" de logische keuze is. Na *Repair* en *Add it to the manifest*: "0 problems left".
  - De regel-id's (STIM-01, PKG-03) staan niet in de lijst.
  - **Fout:** Enter op een cel in de kolom van het ontbrekende bestand bij een item dat er niet aan
    hangt geeft een `TypeError` ("reading 'id'"), in Chromium én WebKit.
- **Ontwerp 2.** F8 springt naar de melding: in het item zelf "Shared text · not found" met een
  keuzelijst *Use [Tides] instead, or remove the link*. Eén handeling; het pakket wordt bijgewerkt.
  - De ref behoudt zijn oude identifier (`old-text`) terwijl hij nu naar `tides.xml` wijst; de
  andere vier vragen gebruiken `tides`.
- **Ontwerp 3.** In het item een rood blok "Missing shared text" en in Problems **"Point to “The life
  of a bee”"**: het ontwerp raadt de juiste tekst (`bee-life-v1.xml`). Daarna verschijnt PKG-03 en is
  een tweede klik nodig (*Add the dependency*). Ook CAT-01 (*Explain “drone”…*, de uitleg komt in de
  stimulus) en CAT-03 (*Add formula-sheet.pdf…*) zijn hier op te lossen; daarna "No problems".

## Geldigheid en spec (spec-oordeel en eigen controle)

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| XSD (libxml2 + Xerces), items, stimuli, manifest | geldig (6 bestanden) | geldig (5 bestanden; manifest niet gevonden in de UI) | geldig (6 bestanden) |
| Links/rechts, breedtes, terugvalzin (ADR 0040) | juist | juist | juist |
| Meer stimuli in één zijkolom (ADR 0040 §5) | juist | juist | **nee** (C3) |
| Herkennen bij openen (ADR 0040 §4) | herkent beide vormen; schrijft altijd de geneste vorm terug (A1) | niet te beoordelen: leest geen XML (B2) | niet te beoordelen: leest geen XML (C2) |
| Taal (ADR 0038) | juist: taal van het item | **vast `en`** (B1) | **vast `en`** (C1) |
| Stylesheet en catalogus alleen voor de stimulus | juist (Properties › *Stylesheets of this text*) | juist (*Only for this text*) | juist; glossarium gaat mee bij *Make shared text* |
| Pakket | eigen manifestcode | `createPackage` … `finalizePackage` uit het model | eigen code; gedeelde media als `webcontent` |
| Verplichte delen companion materials | `qti-major-increment` kan wegvallen (A3) | juist | juist |

### Volledigheid tegen de brief

| Brief-eis | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| 1. stimulus maken/bewerken als eigen document; tekst uit een item verplaatsen | gebouwd | gebouwd; alleen alinea's en een vaste tabel, geen afbeeldingen/media/MathML | gebouwd, met afbeelding en tabel; Insert-menu in de kaart |
| 2. koppelen, plaats per item, twee stimuli | gebouwd | gebouwd | gebouwd; niet twee aan dezelfde kant |
| 3. samen zien, apart bewerken, "used by", waarschuwing | gebouwd, met kopie voor één item | gebouwd; waarschuwing alleen als band | gebouwd |
| 4. stylesheet en catalogus van de stimulus | gebouwd (catalogus-editor = stap 7) | gebouwd (stylesheet, gebarentaalvideo) | gebouwd; glossarium verhuist mee |
| 5. materialen over items heen | gebouwd, voor het hele pakket | gebouwd, voor een selectie | gebouwd, voor een selectie |
| 6. STIM-01, PKG-03, CAT-01, CAT-03 met oplossing | STIM-01, PKG-03 in de demo | STIM-01 in de demo | **alle vier** in de demo |
| TEST-07 | verwijzing naar stap 8 | verwijzing | verwijzing |

## WebKit

Alle drie werken in WebKit zoals in Chromium:
- **Ontwerp 1.** Alle paden; de waarschuwing bij de eerste toets werkt ook hier (`beforeinput`).
  Dezelfde `TypeError` bij Enter in de kolom van het ontbrekende bestand. axe: 0 meldingen.
- **Ontwerp 2.** Alle paden. axe: 0 meldingen (de `target-size`-melding uit Chromium kwam hier niet).
- **Ontwerp 3.** Alle paden, met de alertdialog bij de eerste toets. axe: 0 meldingen.

## Toegankelijkheid

- **Ontwerp 1.** axe schoon in alle toestanden en beide engines, ook donker. Het blad is een `grid`
  met roving focus, Space en Ctrl+D; elke handeling heeft een statuszin.
- **Ontwerp 2.** In Chromium een `target-size`-fout op de knoppen per vraag in de stimulus
  (`#q-u-q1`, 5 elementen). De menu's *File* en *View* toonden in mijn test geen menu (geen `role=menu` na een klik); dat heb ik niet verder uitgezocht.
- **Ontwerp 3.** axe schoon in alle toestanden en beide engines, ook in de bewerkstand (`inert`) en
  de materiaaldialoog. Enter drukt in twee dialogen niet op de hoofdknop.

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 4 | 5 | 5 |
| Efficiëntie (2×) | 5 | 4 | 4 |
| Volledigheid (3×) | 4 | 3 | 4 |
| Consistentie (2×) | 4 | 5 | 4 |
| Foutpreventie (2×) | 4 | 3 | 4 |
| Toegankelijkheid (2×) | 4 | 3 | 4 |
| Uitstraling (1×) | 4 | 4 | 4 |
| **Gewogen totaal** | **62** | **58** | **63** |

Per criterium één zin bewijs:
- **Leerbaarheid.**
  - 3: de grijze koptekst van Word, en een dialoog die zegt wat er meegaat (glossarium, stylesheet).
  - 2: dezelfde koptekst, met de knop *Edit for all 4 questions* en de plaats als zin op het gebied.
  - 1: het gekoppelde object is helder, maar het pakketblad is een extra plek; *Use it in other
    items…* springt onverwacht naar een rekenblad waar Space koppelt.
- **Efficiëntie.**
  - 1: tien toetsen voor pad 1, en materialen gelijk trekken met ↓ + Ctrl+D per rij.
  - 2 en 3: korte paden, maar in 3 moet je voor koppelen de stimulus openen, en herstel kost twee
    klikken; in 2 kiest het pakket per vraag met Space.
- **Volledigheid.**
  - 1: alles uit de brief gebouwd, ook een kopie voor één item; leest XML en herkent beide vormen.
  - 3: alles gebouwd en alle vier de regels in de demo, maar niet twee stimuli aan één kant (C3).
  - 2: alleen alinea's en een vaste tabel in een stimulus, geen kopie voor één vraag, en het
    prototype leest geen XML.
- **Consistentie.**
  - 2: het pakket komt uit `createPackage`/`finalizePackage` van het model, en de koptekst is
    consequent.
  - 1 en 3: eigen manifestcode; 3 heeft dialogen waar Enter niet werkt.
- **Foutpreventie.**
  - 1: in het kader typen kan niet, en de waarschuwing biedt een kopie; maar de herstelkeuze staat
    standaard verkeerd, en er is een onafgevangen fout.
  - 3: waarschuwing bij de eerste toets, het glossarium verhuist mee (geen CAT-01), en herstel raadt de
    juiste tekst; wel vast `en` (C1).
  - 2: geen bevestiging vóór een wijziging in vier vragen, vast `en` (B1), en een ref met een oude
    identifier na herstel.
- **Toegankelijkheid.**
  - 1 en 3: axe schoon in beide engines, ook in donker.
  - 2: een `target-size`-fout in Chromium.
- **Uitstraling.** Alle drie rustig. 1 heeft een kader met een linkteken, 2 een gebied met een zin,
  3 een grijs blok.

## Advies

**Winnaar: Ontwerp 3** ("Gedeelde tekst als koptekst in Word"), 63. **Nummer twee: Ontwerp 1** ("The
sharing sheet"), 62. Ontwerp 2 volgt met 58.

Het verschil tussen 3 en 1 is één punt. Het zijn twee goede, verschillende ontwerpen: 3 is het
sterkst in het item, 1 in het pakket.

Waarom ontwerp 3 wint:
- **De docent ziet de vraag zoals de leerling hem ziet**, met de gedeelde tekst grijs erbij, en kent
  het gedrag van de koptekst in Word.
- **Wat bij de tekst hoort, gaat vanzelf mee**: glossarium en stylesheet, met uitleg. Daardoor
  ontstaat CAT-01 niet.
- **Alle vier de regels uit de brief** staan in de demo, elk met een oplossing. STIM-01 raadt de
  juiste tekst.

### Herstellen in Ontwerp 3

1. **Meer stimuli aan dezelfde kant** (ADR 0040 §5, spec C3): de zijkolom houdt een lijst refs.
2. **Taal volgens ADR 0038** (spec C1): een nieuwe stimulus krijgt de taal van de vraag of van het
   pakket; zonder taal schrijft de editor er geen.
3. **STIM-01 herstellen in één handeling**: *Point to “…”* zet ook de dependency (PKG-03), zoals 1 en 2.
4. **Enter drukt op de hoofdknop** in elke dialoog (*Insert*, *Save*).
5. **Koppelen ook vanuit de vraag**: *Use in other questions…* in Properties van de gedeelde tekst
   in de vraag, zoals de status al belooft.
6. **XML lezen en de gelezen vorm bewaren** tot de plaatsing wijzigt (ADR 0040 §4 met de aanvulling).
7. **Het Insert-menu in een stimulus**: MathML, audio en video zoals in een item (stap 2).

### Overnemen in Ontwerp 3

Uit **Ontwerp 1**:
1. **Het pakketblad** (Ctrl+Shift+K) als tweede weergave: items × gedeelde teksten en materialen,
   met Space om te koppelen, **Ctrl+D** "gelijk aan erboven", "differs" en de telling in de voet.
   Dat is het overzicht voor de toetsredacteur met dertig items.
2. **"Only in this item: make a copy"** in de waarschuwing bij de eerste toets.
3. **Eén telling uit één functie** (`usedBy`) op elke plek: kader, balk, Properties, pakket, blad.
4. **Het lezen en herkennen van beide vormen** (genest en plat), zonder ze bij opslaan om te
   schrijven.

Uit **Ontwerp 2**:
1. **Het pakket uit het model**: `createPackage`, `addStimulus`, `addItem`, `finalizePackage` en
   `validatePackage`, geen eigen manifestcode.
2. **De knop *Edit for all 4 questions*** op de gedeelde tekst: het aantal staat in de handeling.
3. **De plaats als zin op de gedeelde tekst** ("Shown [to the left of the question]"), naast de
   dialoog *Place…*.
4. **"Give all … nothing is overwritten without you"**: een afwijkende waarde blijft staan tot
   *Make the same*.

## Beslispunten

### 1. Waarschuwen vóór een wijziging die alle items raakt

**Advies: een dialoog bij de eerste toets**, per tekst per sessie (1 en 3), met de keuze *Make a copy
for this item* (1). Een band alleen (2) is te makkelijk te missen.

### 2. In de gedeelde tekst typen vanuit het item?

**Advies: ja, na Enter** (3), met de waarschuwing van punt 1. Het kader van 1 dat alleen naar de bron
leidt, kost één stap meer zonder extra veiligheid.

### 3. Materialen over items heen

**Advies: beide ingangen.** De dialoog voor een selectie (3, "Different — keep each") voor het
gewone geval, en het pakketblad (1) als overzicht over alle items. Ze schrijven per item (ADR 0015).

### 4. Herstel van een kapotte verwijzing

**Advies:** de editor stelt de tekst voor die het meest lijkt op de oude naam of titel (3), en zet ref
en dependency in één handeling.

## Bewust niet gedaan

- Niet gekeken in `variant-*` en niet in de mapping van de lead (anonimiteit).
- De knoppen die een pad automatisch invullen niet gebruikt.
- Geen schermlezer; alleen toegankelijke namen, `role=status` en axe.
- Niet gecommit.
