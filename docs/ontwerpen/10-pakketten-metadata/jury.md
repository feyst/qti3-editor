# Jury — ontwerpstap 10: pakketten en metadata

Datum: 2026-12-04 · Jury: ux-jury, met het spec-oordeel van de spec-analist
([jury-anon/spec-oordeel.md](jury-anon/spec-oordeel.md)) · Beoordeeld: de geanonimiseerde kopieën in
`jury-anon/ontwerp-1..3` (`index.html`, `kaart.md`, `rationale.md`). Niet gekeken in `variant-*`.

## Werkwijze

- **De zes paden uit de brief** in elk ontwerp zelf doorlopen, in headless Chromium (Playwright),
  zoveel mogelijk met het toetsenbord. *Do it for me* en *Fill in all six* (ontwerp 3) heb ik niet
  gebruikt. Na elke stap zijn de focus en `role=status` gelogd.
- **Schaal:** in elk ontwerp het pakket met 200 vragen, 10 gedeelde teksten en 150 mediabestanden
  geopend, gefilterd, en waar het kon een handeling op alle 200 vragen tegelijk gedaan.
- **WebKit** (Playwright WebKit): alle zes paden en de schaal nog een keer, plus axe in licht en
  donker. De schermafbeeldingen heten `wk-o<n>-*`.
- **Export:** de zip van ontwerp 1 en 3 is echt gedownload en uitgepakt. Ontwerp 2 schrijft in het
  geheugen; die bestanden heb ik via `window.qte.saved()` opgehaald. Per ontwerp heb ik het pakket na
  pad 5 en het pakket uit pad 6 gevalideerd: manifest, items, stimuli en toets, met
  `spec/tools/validate.mjs` (libxml2) en `validate-xerces.mjs`.
- **axe-core** (WCAG 2.2 AA): op het geopende 3.0.0-pakket, op het etiket of Properties van een
  vraag, op het pakket met 360 bestanden, en in donker.
- **Auditpunten 7 en 8** (dekkingsaudit, rij 8 en 9) heb ik apart nagelopen:
  - punt 7: `qtim` als alleen-lezen weergave, met `toolVendor` en `scoringMode` bewerkbaar;
  - punt 8: de volledige LOM-boom instelbaar.
- **Het spec-oordeel** is verwerkt.

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/).

## De drie richtingen

| | Ontwerp 1 "The packing list" | Ontwerp 2 "The register" | Ontwerp 3 "File › Info, as in Word" |
|---|---|---|---|
| Het pakket | een **eigen pagina** (eerste documenttab): aankomstverslag, etiket van het pakket, *Not right yet*, *Contents*, *Send it* | een **kruistabel**: één rij per bestand, kolommen Title/Language/Keywords/Learning goals/Used by/State; links weergaven met aantallen | **File › Info** (backstage) met tegels *Compatibility mode*, *Check package*, *Links to files*; rechts Properties |
| Openen van 3.0.0 | aankomstverslag bovenaan de pagina, drie klapkoppen | tab *Report* (Ctrl+Shift+R) | modale melding bij openen, daarna *Show what changes* op de tegel |
| Bestanden | regel per bestand: "used by 3 questions: …"; F2 hernoemt in de regel | rij per bestand; F2 opent een dialoog met naam en map | lijst links per groep; F2 opent een dialoog; tabel *Links to files* |
| Metadata van een vraag | de regel klapt open in het **etiket**: *You fill in* · *Filled in automatically* · *Learning goals* · *More lines* | cellen in de tabel; het hele etiket in Properties | Properties: 4 velden, *Show all properties*, *Automatic* |
| Rest van de LOM | *Add a line…*: menu met elke LOM-regel per rubriek, afgeraden velden gemarkeerd | niet instelbaar, alleen *Kept as it is* | niet instelbaar, alleen *Kept from the original* |
| Opslaan | *Check and save as zip…* (Ctrl+Shift+S): *Solve it first* / *Save anyway* + *Mark as a draft* | Ctrl+S: *Check before saving* → *Solve it first* / *Save anyway*; daarna een opslagverslag | *Save as*: "1 error in the package" → *Fix it first* / *Save anyway*; daarna een downloadlink |

## Wat ik tegenkwam, per pad

### Pad 1: een 3.0.0-pakket met 8 vragen openen en het verslag lezen

- **Ontwerp 1.**
  - De status zegt: "It could be read completely. The arrival report says what was adapted (7), what
    was kept as it arrived (4) and what is not right yet (3)." De focus staat op *Adapted (7)*.
  - Het verslag is concreet:
    - de AfA-variant met zijn waarden ("accessMode = visual; displayTransformability = font-size …
      it is lost when you save. Both files stay in the package");
    - de oude typenaam van de usage data;
    - het etiket van "Parts of a dike" dat iets anders zei dan de vraag;
    - een ontbrekende dependency die is aangevuld.
  - *Not right yet* springt naar de lijst met de oplossingen. Het verslag blijft op de pagina staan
    tot *Put the report away*.
- **Ontwerp 2.** Het verslag opent als tab, met vier rubrieken:
  - *Brought up to date (4)*;
  - *Kept as it is, without a screen for it (3)*;
  - *Cannot be stored in QTI 3.0.1 (1)*, met de AfA-waarden in woorden;
  - *Labels that say something else than the item*: een tabel met "Label said / Item says". Die tabel
    is het helderste van de drie.

  *Show the problems* opent Problems met de oplossingsknoppen. Eén melding is de modeltekst ("The
  correct response value "D" does not match the choices … or its parts are in the wrong order"), niet
  in gewone taal.
- **Ontwerp 3.**
  - De titelbalk zegt "[Compatibility Mode]".
  - Het verslag is een modale melding met vier rubrieken.
  - De AfA-variant staat er zonder waarden ("RES-q2 has 1 alternative version"), en met de
    resource-id in plaats van de titel.
  - Na *Close* blijft alleen *Show what changes* op de tegel in File › Info over.
  - De problemen staan in een lijst onder de pagina, met de regelcode erbij (PKG-01, PKG-04).

### Pad 2: een plaatje hernoemen dat drie vragen gebruiken

- **Ontwerp 1.** F2 op de regel opent een veld in de regel zelf. De extensie staat vast (".svg"
  ernaast).
  - "dike profile?" wordt geweigerd: "A file name cannot contain / \ : * ? " < > or |."
  - "Wadden-map" wordt geweigerd: "There is already a file named “wadden-map.svg”. On Windows and
    macOS that is the same name."
  - Enter op een geldige naam: "3 questions point to the new name: … Ctrl+Z undoes it." De focus
    blijft op de regel.
  - In de export staat de nieuwe naam in q2, q4 en q7 en in het manifest; nergens staat nog de oude.
- **Ontwerp 2.** F2 op de rij opent een dialoog met *New name* (extensie vast) en *Folder*, en de zin
  "3 files use this picture: cell-1.xml, cell-2.xml, cell-3.xml".
  - Botsing in hoofdletters en spaties worden geweigerd ("Use a name without spaces … Try a hyphen").
  - In de export verwijzen de drie items naar `plant-cell.png`.
- **Ontwerp 3.** F2 in de lijst links opent *Rename or move*, met naam en map en "3 questions use it:
  q1, q3, q5".
  - Botsing en verboden tekens worden geweigerd.
  - **De extensie mag mee veranderen:** `bee.png` werd zonder waarschuwing `worker-bee.jpg`, terwijl
    het nog een PNG is.
  - Na Ctrl+Z gaat de focus naar `BODY`.

### Pad 3: een ongebruikt en een ontbrekend bestand oplossen

- **Ontwerp 1.** Beide staan bovenaan onder *Not right yet*, elk met de oplossingen ernaast:
  - ongebruikt: *Remove it* · *Keep it in the package*;
  - ontbrekend: *Add the file…* · *Use a file from the package…* · *Take it out of the question*.

  *Remove it* is met Ctrl+Z terug te zetten. *Keep* maakt er "Not used yet" van, en de export heeft
  er een eigen `webcontent`-resource voor.

  **Fout:** *Use a file from the package…* is een gewone `select` die bij `change` meteen de fix
  uitvoert.
  - Eén keer ↓ op het toetsenbord zette in beide engines "Spring tide now shows dike-profile.svg"
    en haalde de focus weg (WCAG 3.2.2).
  - Bij 150 bestanden is het een lange lijst zonder voorstel op naam.
- **Ontwerp 2.** De weergaven *Not used* en *Missing* filteren de tabel. De rode rij "Missing · 1
  item needs it" opent met Enter een dialoog met drie keuzes en *Do it*.
  - Enter op de cel *State* van het ongebruikte bestand opent Problems, maar de focus staat op de tab,
  niet op de melding. Pas na Tab kom je bij *Keep it*.
  - Na *Do it* ging de focus in Chromium naar de werkbalk (*Open…*), in WebKit naar een rij.
- **Ontwerp 3.** *Links to files…* opent een tabel zoals Word's *Edit Links to Files*, met per bestand
  de knoppen.
  - *Point to another file…* zet **"images/Graph.png · same name, other capitals"** bovenaan en
    gekozen. Dat is het beste herstelvoorstel van de drie.
  - Bij het mp3-bestand staat "Was an alternative version of q2 (AfA), which QTI 3.0.1 cannot hold".
  - Enter in de dialoog *Point to* doet niets; je moet *Point to it* aanklikken. ADR 0050 vraagt dat
    al te herstellen.
  - Typfout in de dialoog: "1 question look for".

### Pad 4: titel, taal en een CASE-leerdoel op een vraag; zien wat automatisch is

- **Ontwerp 1.** Enter op de regel klapt het etiket open.
  - **Titel en taal:** *Title*: "The title is changed in the question itself; the label follows it."
    Daarna Tab naar *Language*.
  - **Leerdoel:** *Add a learning goal* geeft *Goal*, *Web address* en *Code*.
    - Een adres zonder `https://` geeft "starts with https:// and has no spaces", met
      `aria-invalid`.
    - Een geldig adres vult de code in ("Its code is 7b0e…").
    - *Whose list, region, version…* geeft `providerId`, `region` en `version`;
      *Goals for a part only…* geeft `resourceLabel` en `resourcePartId`.
  - ***Filled in automatically*** is een definitielijst met tien regels en de zin "To change one,
    change the question". Daarboven staan, bewerkbaar, *Scored by: a person / another system* en
    *Maker of the tool*. **Auditpunt 7: gehaald.**
  - ***Add a line…*** is een menu met 30 regels in negen rubrieken, van *Time, place or culture* tot
    *Subject or level in a list*. Elf daarvan dragen "not advised for QTI".
    - Ik heb *Subject or level in a list* (classification met purpose, taxonPath, taxon) en
      *Difficulty* toegevoegd. De status zei: "The QTI profile advises against this line; it is
      written all the same."
    - Beide staan geldig in de export. **Auditpunt 8: gehaald.**
- **Ontwerp 2.** Enter op de cel *Title* opent een dialoog met één veld; hetzelfde voor *Language* en
  *Learning goals*.
  - De dialoog van het leerdoel heeft *What it says*, *Web address of the goal* en *Whose curriculum*.
    Region, version en part ontbreken (B4).
  - **Ctrl+D** werkt zoals in Excel: drie rijen selecteren en Ctrl+D geeft "Keywords of 3 rows is
    now the same as cell-1.xml".
  - Properties toont:
    - het hele etiket: *About*, *Made by and rights* (status, version, kind of material, rights);
    - een grijs blok *automatic* met elf regels, en daaronder *Also scored by* en *Maker of the tool*.
      **Auditpunt 7: gehaald.**

    Voor de rest van de LOM is er geen veld. *Kept as it is* noemt alleen de namen ("LOM
    educational › typicalAgeRange"), niet de waarden. **Auditpunt 8: niet gehaald (B1).**
  - In de export staat bij seed-8 na het zetten op Dutch zowel `en` als `nl` in titel en taal. De
    oude Engelse waarde bleef staan.
- **Ontwerp 3.** In Properties staan *Title*, *Language*, *Keywords* en *Learning goals*.
  - *Show all properties* voegt *Description*, *Author*, *Copyright*, *Rights* en *In other
    languages* toe.
  - *Automatic* is een definitielijst. *Who made it, and other scoring* heeft *Made by
    (organisation)* en *Also scored by*. **Auditpunt 7: gehaald.**
  - Geen status, geen version, geen learningResourceType (alleen ontworpen), geen enkel ander
    LOM-veld. **Auditpunt 8: niet gehaald (C1).**
  - Na Tab in *Title* blijft de focus in het veld.
  - De GUID komt alleen uit het adres als het laatste deel een UUID is. Bij
    `…/uri/abc` volgde in WebKit "The goal needs an identifier (GUID)".

### Pad 5: opslaan met één fout en kiezen wat je doet

- **Ontwerp 1.** Ctrl+Shift+S toont een dialoog.
  - Bovenaan: "Checked: the list of the package and 10 documents, against the QTI 3.0.1 schema and
    the rules of QTI. 19 files go into the zip."
  - De fout met *Go to it*.
  - De PKG-06-warning, die ontstond omdat ik één vraag op Nederlands had gezet.
  - *Lost in this zip* met de AfA-beschrijving.
  - Het vinkje "Mark The flood of 1953 as a draft", standaard aan.

  De focus staat op *Solve it first*. Enter opent de vraag met de focus op de foute keuze. *Save
  anyway* schrijft een echte zip; `lom:lifeCycle/status = draft` staat erin.
- **Ontwerp 2.** Ctrl+S toont *Check before saving* met de fout bij naam. De focus staat op *Solve it
  first*. Enter: "Not saved. Problems lists the 1 error".
  - Na *Save anyway* volgt een opslagverslag: *Check*, *What the editor wrote for you* en *Not in
    the saved package*, met de AfA-waarden.
  - Er is geen optie om de vraag als concept te markeren.
  - "The package list was already complete" klopt niet helemaal: de taal van het pakket werd stil
    aangevuld (B2).
- **Ontwerp 3.** *File › Save as › Save* toont "1 error in the package", met de fout en de fixknop
  erbij. De focus staat op *Fix it first*.
  - Na *Save anyway* volgt een downloadlink.
  - De controle noemt niet dat de AfA-variant bij deze zip wegvalt; dat stond alleen in het verslag
    bij openen.

### Pad 6: een losse vraag openen en als pakket opslaan

- **Ontwerp 1.**
  - "salt-marsh.xml — not in a package", en een plaatje "found next to the question".
  - *Save as a package…* vraagt alleen de titel en zegt wat erin komt, met de mappen.
  - Daarna meteen de controle: "Nothing wrong … 3 files go into the zip".
  - In de export: `items/`, `images/`, en een `src` die is aangepast naar `../images/salt-marsh.svg`.
- **Ontwerp 2.** "moss-item.xml opened as a new package that is not saved yet". Het verslag legt uit
  wat dat betekent. Ctrl+S vraagt de bestandsnaam.
  - Het pakket heeft geen titel ("Untitled package").
  - Het item staat in de root.
  - Het voorbeeld heeft geen plaatje, dus het meenemen van media is niet getoond.
- **Ontwerp 3.** "[Single question]" in de titelbalk; File › Info zegt "Save it as a package".
  - *Save as package…* zet de focus op de navigatieknop *Save as*. Enter drukt die knop opnieuw in
    in plaats van op te slaan.
  - Ook hier geen plaatje in het voorbeeld.
  - Het manifest heeft geen pakket-LOM. Dat is juist: de inhoudstaal is niet ingesteld (ADR 0038).

### Schaal: 200 vragen, 10 gedeelde teksten, 150 media

- **Ontwerp 1.** In 1,9 s (WebKit 3,4 s) open, met dichte groepen.
  - De status zegt "type in “Find” or open a group".
  - *Find* "Soil" geeft 21 regels.
  - Drie vinkjes en *Label for these…* geven een dialoog "Label for 3 questions" (taal, auteur,
    rechten, status, leerdoel) met *Put it on 3 labels*.
  - Een bereik of "alles wat zichtbaar is" aanvinken kan niet: voor 200 vragen zijn dat 200 vinkjes.
  - De fix-select bij de ontbrekende figuur heeft 150 opties.
  - F8 leest in de status de hele lijst van 150 bestandsnamen voor (zie Toegankelijkheid).
- **Ontwerp 2.** Open in 2,2 s (WebKit 6–7 s), met aantallen per weergave.
  - Op de kolom Keywords selecteert Ctrl+Shift+End 200 rijen ("200 rows selected"); Enter geeft
    "Keywords of 200 rows" en *Set for 200 rows*.
  - Dit is de beste bediening voor veel tegelijk.
- **Ontwerp 3.** In 1,6 s (WebKit 3,5 s) open, met drie dichte groepen.
  - *Files* toont een tabel van 120 van de 360 rijen, met *Needs attention*.
  - Er is geen manier om metadata van meer vragen tegelijk te zetten.

## Geldigheid en spec (spec-oordeel en eigen controle)

**Eigen validatie.** Alle geëxporteerde XML is geldig in beide validators.

| Ontwerp | Pakket na pad 1–5 | Pakket uit pad 6 | Overgeslagen |
|---|---|---|---|
| 1 | manifest, 8 items, toets, stimulus, usage data | manifest en item | `q8-label.xml` (LOM in een eigen bestand, geen schema in de set) |
| 2 | manifest, 8 items, 2 stimuli | manifest en item | `usage/stats.xml`; het spec-oordeel noemt die fixture al ongeldig |
| 3 | manifest, 8 items, stimulus | manifest en item | — |

**Uit het spec-oordeel:**
- Auditpunt 7 is in alle drie juist.
- **Auditpunt 8 haalt alleen ontwerp 1.**
- `imscp:schema`: ontwerp 1 heeft alle zeven waarden. Ontwerp 2 en 3 hebben alleen "QTI Package"
  (B3, C4).
- CSM-attributen: ontwerp 1 volledig, 2 beschreven (B4), 3 alleen bewaard (C5).
- **Taal in de manifest-LOM:** alle drie wijken af van de aanvulling op ADR 0038.
  - Ontwerp 1 (A1) schrijft bij openen stil een manifest-LOM met de meest gebruikte taal, als het
    pakket er geen had.
  - Ontwerp 2 (B2) vult bij opslaan altijd stil aan.
  - Ontwerp 3 (C2) **overschrijft** de talenlijst met één taal. Dat is de enige afwijking die een
    spec-eis raakt (`md§2.7.1.3`).
- A2 (ontwerp 1, voor de bouw): een vreemd element in `file/metadata` blijft bij de round-trip staan
  en is dan XSD-ongeldig.

**Mijn eigen bevindingen in de export:**
- Ontwerp 1: in mijn pad (pakket mét manifest-LOM) zijn de talen van het pakket juist níet stil
  aangevuld. PKG-06 verscheen als warning in de controle.
- Ontwerp 2: bij seed-8 bleef een oude `en`-string naast de nieuwe `nl` staan.
- Ontwerp 3: een eigen element (`school:reviewStatus`) staat in de resource-LOM tussen
  `classification` en `technical`. Beide validators keuren dat goed.

### Volledigheid tegen de brief

| Brief | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| 3.0.0 en 3.0.1 openen, verslag | ja, drie rubrieken op de pagina | ja, tab met vier rubrieken | ja, modale melding, daarna alleen *Show what changes* |
| Hernoemen/verplaatsen met verwijzingen | ja (inline; verplaatsen apart) | ja (één dialoog) | ja, maar de extensie kan wijzigen |
| Ongebruikt (PKG-01) Keep/Remove | ja | ja | ja |
| Ontbrekend: toevoegen, ander bestand, weghalen | ja; plain select zonder voorstel | ja | ja, met voorstel op naam |
| Titel, taal, leerdoel | ja | ja | ja |
| CSM-attributen | **alle** | label, URI, providerId | label, URI, GUID |
| qtim alleen-lezen + toolVendor/scoringMode (audit 7) | ja | ja | ja |
| **Volledige LOM (audit 8)** | **ja, 30 regels, afgeraden gemarkeerd** | **nee** (B1) | **nee**, minder nog dan 2 (C1) |
| learningResourceType alleen exercise/questionnaire | ja | ja | alleen ontworpen |
| `imscp:schema` (7 waarden) | ja | alleen gelezen | nee |
| Meertalig etiket (ADR 0041) | ja (*Texts of this label in*) | ja (*Label in*) | ja (*In other languages*) |
| AfA melden bij openen én opslaan | ja, met waarden | ja, met waarden | alleen bij openen, zonder waarden |
| Opslaan met fout: keuze | ja + concept markeren | ja | ja |
| Los item → pakket, met media | ja, met plaatje | ja, zonder plaatje in het voorbeeld | ja, zonder plaatje in het voorbeeld |
| Schaal 200/10/150 | ja; geen bereikselectie | **ja, het beste** | open en filter; geen bulk |

## WebKit

- **Ontwerp 1.** Alle zes paden werken.
  - Het dropdownmenu *Add a line…* heeft pijlnavigatie, en Esc zet de focus terug op de knop.
  - Enter op *Solve it first* opent de vraag op de foute keuze.
  - De fix-select voert ook hier de fix uit bij één ↓.
  - axe: 0 in licht en donker; het contrastprobleem uit Chromium (zie hieronder) is er niet.
- **Ontwerp 2.** Alle paden werken, axe 0 in licht en donker. Na *Do it* gaat de focus naar een rij,
  niet naar de werkbalk. Het pakket met 360 bestanden opent in 6–7 s.
- **Ontwerp 3.** Alle paden werken, met dezelfde Enter-problemen als in Chromium (*Point to*,
  *Save as package…*). axe 0 op het Bees-pakket.

## Toegankelijkheid

- **Ontwerp 1.**
  - Licht: `target-size` op twee kleine linkknoppen in het etiket (21 px hoog).
  - **Donker (Chromium): contrast 1,12:1** op de `select`-elementen (*Show*, de fix-select) en op
    de `kbd` "F2" in de knop. Donkere tekst op een donkere achtergrond, dus onleesbaar.
  - De fix-select handelt bij `change` (3.2.2).
  - De statusregel bij F8 bevat de hele optielijst van de fix-select, zodat een schermlezer 150
    bestandsnamen voorleest.
  - De rest is goed:
    - elke handeling meldt zich in `role=status`, met Ctrl+Z erbij;
    - het menu heeft `menuitem`'s met pijlen;
    - fouten in velden hebben `aria-invalid` met `aria-describedby`.
- **Ontwerp 2.**
  - axe 0 in alle toestanden, beide engines.
  - Het register is een echte `grid` met `rowheader` en roving focus. Shift+pijl en Ctrl+Shift+End
    melden het aantal rijen.
  - Zwak:
    - Enter op *State* zet de focus op de tab Problems, niet op de melding;
    - de focus na *Do it* in Chromium.
- **Ontwerp 3.**
  - axe: `scrollable-region-focusable` in de weergave *Files*.
  - Focus:
    - na Ctrl+Z naar `BODY`;
    - na Esc naar het filterveld;
    - Tab blijft één keer in *Title* hangen.
  - Enter werkt niet in twee dialogen.
  - In de menubalk zijn *Edit View Insert Item Help* gewone tekst, geen menu's.

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 5 | 4 | 4 |
| Efficiëntie (2×) | 4 | 5 | 3 |
| Volledigheid (3×) | 5 | 3 | 2 |
| Consistentie (2×) | 4 | 5 | 3 |
| Foutpreventie (2×) | 4 | 4 | 3 |
| Toegankelijkheid (2×) | 3 | 4 | 3 |
| Uitstraling (1×) | 4 | 4 | 4 |
| **Gewogen totaal** | **64** | **61** | **46** |

Per criterium één zin bewijs:
- **Leerbaarheid.**
  - 1: één pagina die zegt wat er in de doos zit. Elk probleem staat bovenaan met de oplossing ernaast,
    en het etiket scheidt *You fill in* van *Filled in automatically*.
  - 2: een tabel is direct te lezen, maar wijzigen gaat via een dialoog per cel. Enter op *State*
    brengt je naar een tab, niet naar de oplossing.
  - 3: File › Info en *Edit Links to Files* zijn herkenbaar uit Word. Het verslag verdwijnt na
    *Close*, en vijf menu's in de balk doen niets.
- **Efficiëntie.**
  - 2: Ctrl+D, Shift+pijl en "Set for 200 rows" maken elke handeling op veel bestanden één handeling.
  - 1: hernoemen kost F2 + naam + Enter in de regel zelf, maar meer vragen tegelijk vraagt een vinkje
    per regel.
  - 3: alles per vraag, en twee dialogen waar Enter niet werkt.
- **Volledigheid.**
  - 1: alle LOM-velden via *Add a line* (auditpunt 8), alle CSM-attributen en alle zeven
    `imscp:schema`-waarden.
  - 2: haalt auditpunt 8 niet, CSM-attributen en schema zijn alleen beschreven.
  - 3: haalt auditpunt 8 ver niet (geen status, version of learningResourceType), en noemt bij
    opslaan de AfA niet.
- **Consistentie.**
  - 2: de rekenbladbediening is wat ADR 0050 voor het pakketblad koos ("deelt de rekenbladbediening
    met het pakketontwerp van stap 10"), en Problems en Solve-first werken zoals in stap 9.
  - 1: de eigen paklijstpagina is nieuw, maar F8, *QTI names*, de statusbalk en Ctrl+Z volgen ADR
    0012.
  - 3: de Word-metafoor klopt, maar de dode menubalk en Enter in dialogen herhalen een gebrek dat ADR
    0050 al laat herstellen.
- **Foutpreventie.**
  - 1:
    - de extensie staat vast, een botsing in hoofdletters wordt geweigerd;
    - Solve-first is de standaard, met een conceptmarkering;
    - maar de fix-select handelt bij één pijltoets, en er is A1.
  - 2: weigert spaties en botsingen, en Solve-first zet de focus op de fout; wel stil aanvullen bij
    opslaan (B2).
  - 3: de extensie kan veranderen (`.png` → `.jpg`), *Content language* overschrijft de talenlijst
    (C2), en de AfA ontbreekt in de controle.
- **Toegankelijkheid.**
  - 2: axe 0 overal, en een echte `grid` met gemelde selectie.
  - 1: contrast 1,12:1 in donker (Chromium), een select die handelt bij een pijl, en een statusregel
    met 150 bestandsnamen.
  - 3: verloren focus na undo en Esc, een niet-focusbare scrollregio, en Enter die niets doet.
- **Uitstraling.** Alle drie zijn rustig vakgereedschap zonder SaaS-trekjes.
  - 1 leest als een document.
  - 2 als een rekenblad.
  - 3 als Word's backstage.

## Advies

**Winnaar: ontwerp 1 ("The packing list"). Nummer twee: ontwerp 2 ("The register").**

Ontwerp 1 is het enige dat de hele metadata in de UI zet. Auditpunt 8 is een harde eis ("alles via de
UI instelbaar"), en het menu *Add a line…* met "not advised for QTI" is volgens het spec-oordeel "de
maat". Daarnaast is ontwerp 1 het helderst voor de docent:
- het aankomstverslag blijft staan;
- de problemen staan bovenaan met hun oplossing;
- het etiket zegt per veld of jij het invult of de editor.

Ontwerp 2 is sterker in efficiëntie en toegankelijkheid. Het past bij het pakketblad van ADR 0050,
maar mist een groot deel van de LOM. Ontwerp 3 heeft de beste herstelhulp en een herkenbare
Word-vorm, maar de grootste dekkingsgaten en de enige spec-fout (C2).

### Herstellen in ontwerp 1

1. **De fix-select:** geen `select` die bij `change` handelt.
   - Gebruik een keuzelijst met een knop (*Use this file*), of een dialoog zoals *Point to* van
     ontwerp 3.
   - Zet het bestand met dezelfde naam in andere hoofdletters, of de naam die er het meest op lijkt,
     bovenaan (zoals ADR 0050 al vraagt).
2. **Donkere modus:** de kleur van `select` en `kbd` (1,12:1), en de doelgrootte van de linkknoppen
   in het etiket (≥ 24 px).
3. **Statusregel bij F8:** alleen de tekst van de melding, niet de besturingselementen eromheen.
4. **Taal in de manifest-LOM (A1):** bij openen niets schrijven.
   - Zonder LOM-waarde is de inhoudstaal de taal die alle documenten delen, anders "Not set" (ADR 0038,
     aanvulling §4–5).
   - PKG-06 meldt wat ontbreekt, met de fix.
5. **A2:** een vreemd element in `file/metadata` melden en bij opslaan de normale XSD-foutroute volgen
   (ADR 0013), met *Remove*. Niet stil weggooien.
6. **Veel vragen tegelijk:**
   - Shift+↓ en Shift+Space voor een bereik;
   - *Tick all shown* na *Find* of *Show*;
   - het aantal in de knop (*Label for these 200…*).
7. Een resource-LOM die de editor bij opslaan aanmaakt, krijgt een regel in de controle (spec-oordeel,
   punt 5).

### Overnemen uit ontwerp 2

- **Het register als tweede weergave van *Contents*.** Dit is dezelfde tabel als het pakketblad van
  ADR 0050, met:
  - kolommen Title, Language, Keywords, Learning goals, Used by en State;
  - Ctrl+D (Excel-betekenis), Shift+pijl en Ctrl+Shift+End;
  - het aantal in de knop ("Set for 200 rows");
  - de weergaven met aantallen (*Not used*, *Missing*, *With problems*, *Added today*).
- **De tabel "Label said / Item says"** in het aankomstverslag.
- **Het opslagverslag** na opslaan: wat de controle vond, wat de editor schreef, en wat niet in de zip
  staat.
- *Folder* in dezelfde dialoog als de naam (hernoemen en verplaatsen in één).
- Spaties in een bestandsnaam: zie beslispunt 4.

### Overnemen uit ontwerp 3

- ***Point to another file…*** met "same name, other capitals" voorgekozen.
- **Bij het bestand van een AfA-variant** de zin "Was an alternative version of … (AfA), which QTI
  3.0.1 cannot hold", in de regel en in Properties.
- **"[Compatibility Mode]" in de titelbalk** zolang een 3.0.0-pakket niet als 3.0.1 is opgeslagen.
- **De samenvatting in één regel** ("1 file not found, 3 files not used") als kop van *Not right yet*.

## Beslispunten

### 1. Een eigen pagina of een tabel voor het pakket?

Beide, met de paklijst als standaard.
- De pagina is de plek voor verslag, problemen en etiket.
- De tabel is de tweede weergave voor werk aan veel bestanden tegelijk. Het is dezelfde
  rekenbladbediening als het pakketblad van ADR 0050 (Ctrl+Shift+K).

### 2. Hoe ver gaat de LOM in de UI?

Volledig (auditpunt 8):
- vaste velden voor wat docenten gebruiken;
- de rest via *Add a line…* per rubriek;
- afgeraden velden achteraan, met "not advised for QTI", wel schrijfbaar.

Een gelezen afgeraden veld staat als regel in het etiket, met dezelfde opmerking.

### 3. Taal van het pakket

De aanvulling op ADR 0038 volgen.
- Geen stille wijziging bij openen of opslaan.
- Instellen zet de inhoudstaal voorop, daarna de gebruikte talen, zonder iets weg te laten.
- Eén functie in `packages/qti-model` voor de talenlijst, gedeeld door etiket, PKG-06 en de fix.

### 4. Bestandsnamen

- **Extensie:** staat vast bij hernoemen.
- **Weigeren:** de verboden tekens en een naam die alleen in hoofdletters verschilt.
- **Spaties:** een waarschuwing met een voorstel (koppelteken), geen weigering. Ze zijn geldig in een
  zip, maar niet elke player kan ermee overweg.

### 5. Opslaan met fouten

- *Solve it first* is de standaard.
- *Save anyway* biedt "Mark … as a draft", standaard aan. Dat schrijft `lifeCycle/status = draft`, en
  de auteur ziet dat in de dialoog.
- De controle noemt ook wat er in deze zip verloren gaat (AfA).

## Bewust niet gedaan

- Geen echte zip ingelezen: alle drie bieden voorbeeldbestanden in plaats van de systeemdialoog.
- In ontwerp 2 geen zip gedownload: het prototype schrijft in het geheugen. Ik heb de bestanden uit
  `window.qte.saved()` gehaald.
- De interne LOM-volgorde en het eigen element in de export van ontwerp 3 niet verder uitgezocht. Beide
  validators keuren ze goed.
- De bron in `bron/` niet zelf gereviewd. Voor de code volg ik het spec-oordeel.
