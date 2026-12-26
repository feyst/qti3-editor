# ADR 0070: Zinnen van een gap match of hottext in een citaat of div

- Status: aanvaard
- Datum: 2026-12-24
- Eigenaar: architect
- Raakt: ADR 0026 (gap match), interacties.md 2.5, `packages/editor/src/page/mapping.ts`
- Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig; de e2e-verwijzing is gesnoeid (081abdda). Zie `docs/team/adr-audit-2026-12-26.md`.

## Context

Een gap match of hottext staat in de pagina als tekst: de vraag, de woorden en de zinnen met hun
gaten of selecteerbare woorden (`gm_paragraph`, `ht_paragraph`). Dat lukte alleen als elke zin een
`<p>` direct in de interactie was. Al het andere werd het generieke object "kept as it is; the
editor for this layout comes later": de docent kon niets aan de vraag veranderen.

De spec laat block-inhoud rond de gaten en woorden toe (info§5.57#Data_GapMatchInteraction,
info§5.66#Data_HotTextInteraction). In het corpus bleven zo 18 interacties generiek, in twee vormen:

- gap match met de zinnen in een `<blockquote>`: 12 in de QTI 3-voorbeelden en alle 5 gap matches
  uit QTI 2.x en 2.1;
- hottext met een `<div>` als zin: 1 (het Saksen-item).

Tabellen, lijsten, `qti-gap-img` en opmaak in `qti-gap-text` komen in het corpus niet voor.

Drie van de 12 (in Gap_Match_03) staan bovendien zelf in een `div` van de body (een rasterlayout).
Een gap match of hottext werd alleen direct in de body als tekst gelezen; in elk ander blok werd
hij het generieke object, ook al laat het schema van de pagina hem daar toe.

## Opties

1. **Blokweergave van de hele XML** met bewerkbare tekstdelen; de rest byte voor byte gelijk. Dekt
   elke layout, maar is een tweede editor naast de pagina, met eigen selectie, undo, toetsenbord en
   toegankelijkheid, voor layouts die we niet tegenkomen.
2. **De tekstvorm verruimen.** Een zin krijgt twee attributen: `tag` (`p`, of `div` met tekst) en
   `wrap`, de omhullende `blockquote`/`div`-elementen van buiten naar binnen, elk met zijn
   attributen en een groeps-id. Het schema blijft plat: typen, Enter, gaten en woorden werken zoals
   nu. Bij schrijven gaan opeenvolgende zinnen met dezelfde groep weer in één element.
3. **Niets bouwen**, alleen de melding laten verwijzen naar de XML-editor.

## Besluit

Optie 2, met optie 3 voor wat overblijft.

- Lezen: een `blockquote` of `div` met alleen zinnen (op elke diepte) wordt `wrap` van die zinnen;
  een `div` zonder blokken erin is zelf een zin (`tag: 'div'`). Een lege wrapper, losse tekst naast
  blokken of elk ander element houdt de interactie generiek.
- Een gap match of hottext is tekst overal waar een vraag als object mag staan: in de body en in
  zijn blokken (een `div` van een raster, een lijstitem, een tabelcel). Alleen in inhoud die
  html-only is (een `blockquote`, `details`, de body van feedback) blijft hij wat hij was.
- Groeps-id's tellen per interactie vanaf `w1`, zodat opnieuw lezen hetzelfde document geeft.
- Schrijven: wrappers worden geopend en gesloten op de grenzen van de groepen; witruimte tussen
  blokken valt weg, net als tussen `<p>`'s nu.
- Enter in een zin met `wrap` of `tag: 'div'` maakt een nieuwe zin in dezelfde wrapper met hetzelfde
  element, maar zonder `id` of andere attributen (anders twee keer hetzelfde id).
- Wat generiek blijft, zegt nu "kept as it is; change it with Edit › Edit XML of selection".
- In de pagina is een zin in een citaat te zien aan `qe-in-quote`; de stijl volgt die van een
  gewoon citaat op het blad.

## Waarom

Optie 2 dekt alle 18 gevallen uit het corpus, met een paar tientallen regels, zonder nieuwe
editorvorm. Het QTI-model blijft UI-onafhankelijk (alleen de pagina-mapping verandert) en de
round-trip blijft verliesvrij: de corpus-round-trip (`packages/editor/test/roundtrip.test.ts`) dekt
deze items nu via de tekstvorm in plaats van via het opgeslagen XML-object.

## Gevolgen

- Haalt de docent het laatste gat of woord weg, dan worden de zinnen gewone alinea's
  (interacties.md 2.5); de `blockquote` gaat dan verloren. Bewust: de vraag bestaat dan niet meer.
- Plakken of slepen van een zin naar een andere wrapper neemt `wrap` mee; de groeps-id kan dan
  samenvallen met een groep die er al staat, en dan delen ze één wrapper. Dat is wat de docent ziet.
- Tabellen blijven generiek tot ze gebouwd zijn (lead, 24-12: de tabel volgt). Lijsten en
  plaatjes als woord: zie hieronder.

## Aanvulling: lijsten (24-12)

Op verzoek van de lead (tabellen, lijsten en plaatjes in gap match en hottext) zijn lijsten de
eerste. Het corpus heeft er geen; het gaat om wat docenten zelf maken of importeren.

- **Lezen.** Eén niveau `ul`/`ol` als wrapper. Een `li` met tekst is zelf een zin (`tag: 'li'`);
  een `li` met blokken is een wrapper rond zijn zinnen (`<li><p>…</p></li>`). Een lijst in een
  lijst, iets anders dan `li` in een lijst, of een `li` buiten een lijst houdt de interactie
  generiek.
- **Wat de editor maakt: `<li><p>…</p></li>`.** De XSD laat `qti-gap` toe in een `p`
  (HTMLTextDType), niet direct in een `li` (LIDType). Bij hottext mag het allebei; een `li` met
  tekst die we lezen, blijft zo.
- **Commando's.** Bulleted list en Numbered list (knop, Format › Style) werken ook in de zinnen:
  - zinnen worden elk een item, en sluiten aan bij een lijst van dezelfde soort ervoor of erna;
  - een lijst van de andere soort wisselt in zijn geheel;
  - alles al een item van die soort: de zinnen gaan uit de lijst.
  Eén undo-stap, met de aankondigingen van de gewone lijsten.
- **Enter.** In een item maakt Enter het volgende item, zonder de attributen van dit item. In een
  leeg item gaat de zin uit de lijst, zoals in Word.
- **Weergave.** Een item toont een opsommingsteken of zijn nummer (CSS-teller). Waar een lijst
  begint en welke zin de tweede van een item is, zijn decoraties: een node ziet zijn buren niet.
  Een tweede zin in hetzelfde item krijgt geen eigen teken.
- **Lijsten in lijsten (aanvulling 24-12).** Een `li` bevat flow-inhoud (LIDType), dus ook een
  `ul`/`ol`; dat geldt voor gap match en hottext allebei. Lijsten nesten zonder grens bij het
  lezen. Tekst vóór de eerste blok in een item (`<li>Fruit<ul>…</ul></li>`) is een zin zonder
  eigen element (`tag: 'inline'`). Die wordt zo teruggeschreven zolang hij alleen op zijn plek
  staat. Met een gap wordt het een `p`, want een gap mag niet direct in een `li`. Tekst ná een
  blok in een item houdt de interactie generiek.
- **Inspringen zoals in Word.** Tab aan het begin van een item maakt het een subitem van het item
  ervoor, in een lijst van dezelfde soort. Staat er aan het eind van dat item al een sublijst,
  dan sluit het daarbij aan. De subitems van het item gaan mee. Shift+Tab zet het een niveau
  terug, direct na zijn ouder; de items erna in zijn lijst worden zijn subitems. Op het bovenste
  niveau haalt Shift+Tab het uit de lijst. Ctrl+] / Ctrl+[ en Format › Indent/Outdent doen
  hetzelfde, ook bij een selectie over meer items. Het maximum is negen niveaus.
  Waar het niet kan (het eerste item heeft geen item ervoor), houdt Tab zijn eigen betekenis:
  de volgende cel of het volgende object. Midden in een zin springt Tab ook niet in. Een item dat
  als `li` met tekst geschreven was, krijgt een `li` om zijn zin zodra er een subitem onder
  komt; zijn attributen gaan naar die `li`.
- **Nummers.** Elk item krijgt zijn nummer als decoratie (`data-li-n`); de CSS toont
  `attr(data-li-n)`. Een geneste lijst telt apart, en de ouderlijst telt na de sublijst door. Elk
  niveau springt verder in en heeft een eigen opsommingsteken (•, ◦, ▪).
- **`start`.** `start` staat niet in OULDType, maar de XSD laat via `extensionAnyTypeLax.Attr`
  (`anyAttribute ##any lax`) elk attribuut toe; een item met `start` is dus geldig. We schrijven
  het terug zoals het was, en de pagina telt er nu vanaf: in de zinnen via `data-li-n`, op het
  blad via het `start`-attribuut van de `ol`. Zo toont de pagina het nummer dat een HTML-speler
  toont. `start` *zetten* kan niet: QTI kent het niet, dus het is geen eigenschap die we
  aanbieden.
- **Een lijst in twee delen.** Haalt een commando een item midden uit een lijst, dan schrijft de
  writer het tweede deel zonder de `id` van de lijst. Anders staat dezelfde id er twee keer in.

## Aanvulling: tabellen tussen de zinnen (24-12)

Een gap match en een hottext mogen blokinhoud hebben, ook `table` (info§5.57, §5.66, §5.142). Een
cel (`td`/`th`, TDHDType) bevat flow-inhoud. Een hottext mag direct in een cel staan, een gap
alleen in een `p` (HTMLTextDType). Voorstel M uit de teamnotitie was eigen nodes
`gm_table`/`gm_row`/`gm_cell`. Gekozen is het hergebruik van de tabelnode van het blad.

- **Opties.**
  - A. Platte zinnen met de tabel in `wrap`, zoals bij lijsten. Weergave met CSS-grid lukt niet:
    de woordjes staan in dezelfde container, en een cel met meer zinnen of een `rowspan` past er
    niet in.
  - B. Eigen tabelnodes per interactie. Dat is een tweede tabeleditor: rij- en
    kolomcommando's, spans, kop en bijschrift opnieuw bouwen.
  - C. De tabelnode van het blad, met zinnen in de cellen.
- **Keuze: C.** Alle tabelcommando's, Tab tussen cellen, spans, kop, bijschrift en lijnen werken
  meteen. De browser tekent de tabel zelf.
- **Model.** De inhoud van gap match is `qti_prompt? (gap_text | gap_img)+ (gm_paragraph |
  table)+`; voor hottext geldt hetzelfde met `ht_paragraph`. Een cel mag `(flow | sentence)+`
  bevatten. Een tabel tussen de zinnen heeft een eigen `wrap` (bijv. in een citaat).
- **Lezen.** Een tabel wordt gelezen zoals het blad hem leest, met zinnen in de cellen. Een cel met
  alleen tekst is één zin zonder element (`tag: 'inline'`). Een lege cel is een lege zin. Een cel
  met blokken krijgt zinnen per blok; ook lijsten in een cel kunnen. Generiek blijven: een tabel
  in een cel, een gap of woord in een `caption`, een ander blok in een cel (kop, plaatjesblok),
  en een gap direct in een cel (ongeldige QTI).
- **Bewerken.** Insert › Table in de zinnen zet de tabel na de zin, met zinnen in de cellen. Een
  plugin houdt dat zo na elke wijziging. Wat een commando of plakken in zo'n cel zet, wordt een
  zin. Een zin die in een tabel op het blad terechtkomt, wordt weer een alinea. Enter in de kale
  tekst van een cel geeft twee `p`'s. Een gap maken in een cel schrijft een `p`. Gaat de laatste
  gap weg, dan wordt de tabel een gewone tabel op het blad, met het woord terug in de zin.
- **Gap in een `div`- of `li`-zin.** Een gap in een zin die als `div` of `li` geschreven was, maakt
  er een `p` in dat element van. De XSD laat een gap alleen in een `p` toe. Dit gat bestond al
  sinds C2 en is hiermee dicht.
- **Focus na een dialoog.** Werd de interactie opnieuw getekend terwijl het blad geen focus had,
  dan bleef de browser zonder selectie en ging typen verloren. `focusSelection` zet daarom de
  selectie van de editor terug in de DOM als die er niet meer is.

## Aanvulling: plaatjes in de woordenbank (24-12)

Een gap match mag naast `qti-gap-text` ook `qti-gap-img` als woord hebben
(info§5.57#Data_GapMatchInteraction, info§5.56 GapImg). Daarvoor was er geen andere route dan
de XML.

- **Model.** Een nieuwe node `gap_img` (atom) in de woordenbank, naast `gap_text`, met de
  attributen van het element en het opgeslagen `img` of `object` (verliesvrij). Een
  `qti-gap-img` met iets anders dan precies één `img` of `object` (een `picture`, twee plaatjes,
  tekst) houdt de interactie generiek.
- **Woord als elk ander.** Een plaatjeswoord kan het juiste woord van een gap zijn; `match-max`
  en de sleutel volgen zoals bij woorden. In de pagina, de keuzelijst van een gap en Properties
  heet het "picture: <beschrijving>".
- **Maken en wijzigen.** Add picture onderaan de vraag opent de Picture-dialoog; het plaatje gaat
  het pakket in en de woordenbank in (`GI1`, ...). Klikken op het plaatje opent dezelfde dialoog
  om het te wijzigen; de identifier blijft. Een beschrijving is verplicht (een decoratief
  plaatje kan een student niet herkennen bij het slepen).
- **Verwijderen.** Het kruisje verwijdert het plaatje, zoals bij een woord (gaps die het hadden,
  verliezen hun juiste woord). Een gap verwijderen laat het plaatje in de woordenbank staan; een
  woord gaat in dat geval terug in de zin, een plaatje niet.
- **Validatie.** De paarcontrole van gap match (`positions` in qti-model) telt nu ook de
  identifiers van `qti-gap-img` als woord.
- **Bewust niet:** `object` en `picture` maken (lezen kan voor `object`), `object-label` zetten,
  en `top`/`left` (alleen voor graphic gap match).

## Tests

- `packages/editor/test/interactions/sentenceLayout.test.ts`: lezen en schrijven met `blockquote`,
  `div` als zin, geneste en opeenvolgende wrappers (zelfde betekenis, stabiel, XSD-geldig); Enter
  aan het eind en in het midden; wat generiek blijft; een gap match in een `div` van de body; alle corpusinteracties openen als tekst.
- `packages/editor/test/roundtrip.test.ts` (corpus) blijft groen.
- e2e `apps/web/e2e/sentence-layout.spec.ts` (gesnoeid in 081abdda): het corpusitem gap_match.xml openen, een woord aan een
  gat geven, opslaan; de XML houdt het citaat en is XSD-geldig.
- Tabellen: `packages/editor/test/interactions/sentenceTable.test.ts`:
  - lezen en schrijven met caption, colgroup, thead, lege en kale cellen, rijen direct onder
    `table`, een tabel in een citaat en een lijst in een cel (zelfde betekenis, stabiel,
    XSD-geldig);
  - wat generiek blijft;
  - Insert table, rij en kolom erbij, Enter in een kale cel;
  - een gap in een `li`-zin;
  - de laatste gap weg.
  e2e `apps/web/e2e/sentence-table.spec.ts` (Chromium): tabel invoegen via de dialoog, typen, Tab
  en een rij erbij, een gap maken in een cel, XML, XSD en axe.
- Geneste lijsten en `start`: in `sentenceList.test.ts`:
  - lezen en schrijven;
  - de getoonde nummers en diepten;
  - Tab en Shift+Tab, ook uit de lijst en bij een `li` met tekst.
  e2e in `sentence-list.spec.ts`: de nummers zoals de pagina ze toont (`::before`, vanaf `start`,
  ook op het blad), inspringen met Tab en terug met Shift+Tab, XSD en axe.
- Lijsten: `packages/editor/test/interactions/sentenceList.test.ts`:
  - lezen en schrijven van `ol`/`ul` met `li` en `li>p`, in een citaat, twee lijsten na elkaar
    (zelfde betekenis, stabiel, XSD-geldig);
  - wat generiek blijft;
  - de decoraties;
  - Bulleted en Numbered aan, wisselen en uit;
  - aansluiten bij een lijst ernaast;
  - Enter en Enter in een leeg item.

  e2e `apps/web/e2e/sentence-list.spec.ts` (Chromium en WebKit): zinnen van een gap match worden
  een lijst, genummerd, het volgende item en weer uit de lijst; een hottext met een lijst opent
  als tekst. Axe en XSD.
- Plaatjes: `packages/editor/test/interactions/gapImg.test.ts`:
  - lezen en schrijven, stabiel en XSD-geldig;
  - wat generiek blijft;
  - de naam;
  - juist woord en `match-max`, zonder validatiefout;
  - Add picture en wijzigen;
  - gap verwijderen en plaatje verwijderen.

  e2e `apps/web/e2e/gap-img.spec.ts` (Chromium en WebKit): Add picture met de dialoog, juist woord
  van gap 1, wijzigen; axe en beide XSD-validators.
