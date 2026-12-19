# 0062 — Undo: één actie is één stap, in één geschiedenis

Datum: 2026-12-19 · Status: voorstel (architect, review op vraag van de lead). Nagelopen op main
7af396c.

## Context

De editor heeft inmiddels zeven geschiedenissen. Elke ADR koos voor zijn eigen deel een goede
regel ("één stap van de pagina", "één stap van het blad"). Samen geven ze gaten: één actie van de
docent kost soms twee keer Ctrl+Z, of de ene helft gaat terug en de andere helft niet.

| # | Geschiedenis | Waar | Wat erin zit |
|---|---|---|---|
| H1 | Pagina van een item | ProseMirror-history (`createPageEditor`), bewaard in `session.state` als de pagina niet getoond wordt | tekst, objecten, `ItemPartsStep` (declaraties, regels, catalogus) als de pagina gemount is |
| H2 | Item zonder pagina | `itemHistory` in `pageHost.ts` (`editItem`, `stepItem`) | wijzigingen buiten de body als de pagina niet gemount is (Scoring, XML) |
| H3 | Toets | `useTestStore` (`test/state.ts`), hele `TestDocument` per stap | overzicht, eigenschappen, en het stroomvlak als één stap bij sluiten |
| H4 | Stroomvlak van een toets | eigen ProseMirror-history zolang het vlak open is (ADR 0046) | tekst van instructies en test feedback |
| H5 | Pakketlijst | `package/history.ts`, bytes van bestanden voor en na | bewerkingen op rijen, etiket |
| H6 | Pakketblad (gedeelde teksten) | `shared/sheetDocs.ts`, bytes voor en na | eigenschappen van gedeelde teksten (ADR 0057) |
| H7 | Gedeelde tekst als tab of in de kop van een vraag | eigen ProseMirror-history zolang de editor gemount is | tekst van de stimulus |

Daarnaast zijn er schrijvers zonder geschiedenis: `controller.setPackageFiles` zelf, en de
`attrs` van een document in de shell-store (titel, label, taal van een item).

Wat de geschiedenis van een document niet terugdraait, blijft staan. De bestandsbytes waarop H5 en
H6 terugvallen, gaan bovendien niet langs open tabs.

## Besluit

### 1. De regel

1. **Eén actie is één stap.** Een actie is wat de docent als één ding doet: een Apply, een
   Replace All, een dialoog met OK, of een reeks tikken in één veld.
2. **De stap hoort bij de plek waar de actie begon.** Dat is de tab waarin de docent werkte. Ctrl+Z
   in die tab neemt de hele actie terug, ook wat ze in andere bestanden deed.
3. **Elk document heeft één geschiedenis.** Er is geen tweede geschiedenis voor hetzelfde document
   naast de eerste.
4. **Wat niet meer klopt, wordt niet blind teruggezet.** Is een ander bestand sinds de actie
   veranderd, dan wordt dat deel overgeslagen en zegt de editor welk bestand. Dat is dezelfde
   regel als `stale` bij vervangen (ADR 0061).

### 2. Het model

**a. Eén geschiedenis per item: de pagina (H1).** H2 verdwijnt.

- `editItem` zonder gemounte pagina past de `ItemPartsStep` toe op `session.state` met
  `closeHistory`, net zoals `replaceItem` dat voor de body al doet. Zo landt elke wijziging van het
  item in dezelfde ProseMirror-history, of de pagina nu getoond wordt of niet.
- De Scoring-weergave doet Ctrl+Z dan ook op `session.state`. `stepItem` en `itemHistory` vervallen.
- De attributen van het item zelf (titel, label, `xml:lang`, adaptive, time-dependent, tool,
  `data-*`) gaan mee in die history. Ze worden een derde zone van `ItemPartsStep` (`root`, naast
  `head` en `tail`), of attributen van de documentnode zoals de body-attributen in ADR 0056 §2.
  `doc.attrs` in de shell-store wordt een afgeleide voor de UI, geen eigen bron. Daarmee verdwijnt
  ook de fout dat een XML-Apply de titel verliest (ADR 0059, gevonden met de e2e van stap 5).

**b. Eén geschiedenis voor het pakket.** H5 en H6 worden één stapel. Beide werken op dezelfde
bestandsbytes. Met twee stapels kan Ctrl+Z in het blad een latere wijziging uit de lijst
overschrijven. De tabs blijven twee tabs; Ctrl+Z in elk van beide neemt de laatste pakketstap
terug, en de melding zegt welke het was.

**c. Bijwerkingen op andere bestanden: een `FilesPatch` aan de stap.** Een actie in een document
die ook andere bestanden van het pakket verandert, legt die verandering vast als
`FilesPatch { before, after: Map<path, bytes | null> }`. Voorbeelden zijn *Make shared text*,
*Copy for this question*, een fragment importeren voor een include, een afbeelding voor een
gedeelde tekst, en *New in this package*.

- De patch hangt aan de stap van de geschiedenis van dat document, bijgehouden in de shell
  (`undoJournal` per tab): `{ depth, patch }`. `depth` is de diepte van de geschiedenis na de
  actie: `undoDepth` van prosemirror-history voor H1, H4 en H7, en `undo.length` voor H3.
- Ctrl+Z in de tab doet eerst de undo van het document. Was de diepte vóór de undo gelijk aan die
  van de bovenste journaalregel, dan schrijft hij daarna `patch.before`. Bij redo gaat het
  andersom en schrijft hij `patch.after`.
- Bij het terugzetten geldt de controle uit §1.4: een bestand wordt alleen teruggezet als het nog
  `after` is (bij undo) of `before` is (bij redo). Anders wordt het overgeslagen, met een melding.

**d. Een actie op pakketniveau die open documenten raakt.** Voorbeelden zijn Replace All in het
pakket (ADR 0061 §5) en latere bulkbewerkingen.

- De pakketstap krijgt per open document een regel `{ docId, depth }`. Het open document krijgt de
  wijziging via zijn eigen sessie (`replaceItem` met `closeHistory`). Zo schrijft die tab bij
  opslaan geen oude kopie over de nieuwe bytes heen.
- Undo van de pakketstap zet de gesloten bestanden terug uit de bytes. Voor elk open document doet
  hij één undo in dat document, maar alleen als de diepte daar nog `depth` is; anders slaat hij
  het over, met een melding.
- Zolang dit niet gebouwd is, geldt de bestaande regel van `usePackageEdit`: een bulkbewerking
  laat open documenten met rust en zegt dat. Replace All in het pakket mag die regel pas loslaten
  als d. er is.

**e. Een stroomvlak en een tekst in de kop blijven een eigen geschiedenis zolang ze open zijn**
(ADR 0046, ADR 0050). Bij sluiten of terugschrijven worden ze één stap van het document eromheen:
H3 voor de toets en H1 voor een item. Voor de kop van een gedeelde tekst in een vraag is dat een
`FilesPatch` aan een stap van de pagina, zie gat G6.

### 3. Wat niet verandert

- Typen in één veld blijft één stap (change keys).
- Opslaan wist geen geschiedenis.
- De geschiedenis van de XML-weergave (CodeMirror) blijft een conceptgeschiedenis. Alleen Apply
  maakt een stap van het document (ADR 0059).

## Gaten

Gevonden door de code na te lopen op main 7af396c. De gaten met "nagelopen in code" zijn niet met
een test bewezen; de eigenaar schrijft eerst een falende e2e (zoals `test.fail` in
`xml-edit-examples.spec.ts`) en lost het dan op.

| # | Gat | Bewijs | Model | Eigenaar |
|---|---|---|---|---|
| G1 | Titel, label, taal en de andere attributen van het item hebben geen undo. `ItemProperties` schrijft `doc.attrs` via `store.update`, en geen geschiedenis ziet dat. Een XML-Apply verliest ze, omdat `currentItem` er `applyAttrs` overheen legt. | e2e (`xml-edit-examples.spec.ts`, titeltest op `test.fail`); nagelopen in code | §2a | frontend-editor (pageHost) met frontend-properties |
| G2 | Een item heeft twee geschiedenissen. Een wijziging in Scoring zonder gemounte pagina gaat naar `itemHistory` (H2). Ctrl+Z op de pagina ziet die niet, en Ctrl+Z in Scoring ziet de tekst niet. | nagelopen in code (`editItem`, `stepItem`) | §2a | frontend-editor |
| G3 | XML-Apply in de XML-weergave (pagina niet gemount) die body én declaraties verandert: de body wordt een stap op `session.state`, maar de delen erbuiten worden de nieuwe basis zonder stap. Ctrl+Z neemt dan alleen de body terug. Verandert alleen iets buiten de body, dan gaat het naar H2. | e2e `xml-edit-undo.spec.ts` (Chromium en WebKit, op `test.fail`) | §2a | frontend-editor; architect breidt de e2e uit met een wijziging buiten de body |
| G4 | Pakketlijst en pakketblad hebben twee stapels over dezelfde bytes. Undo in de ene kan een latere wijziging uit de andere overschrijven. | e2e `package-undo.spec.ts` faalt op 93909e9; opgelost (architect) | §2b | frontend-pakket-lijst; voor het blad wijst de lead een eigenaar aan |
| G5 | Een include met een geïmporteerd fragment: na Ctrl+Z is de include weg, maar het fragment blijft in het pakket. `IncludeDialog` schrijft het bestand met `setPackageFiles`, zonder stap. In een toetssectie (ADR 0058) is dit het "sectiebestand dat blijft" van de lead. | nagelopen in code | §2c | model-pakket (include) |
| G6 | Een gedeelde tekst bewerken in de kop van een vraag (`SharedHeads.writeBack`): de bytes gaan het pakket in zonder stap. Na het sluiten van de kop kan geen Ctrl+Z het terugnemen (ADR 0050: "nog niet"). *Copy for this question* zijn twee schrijvers: `editItem` en `setPackageFiles`. | nagelopen in code | §2c, §2e | frontend-editor (shared) |
| G7 | Een gedeelde tekst als tab (`SharedTextView`): de tekst heeft alleen een history zolang de editor gemount is. Wie de tab verlaat en terugkomt, kan het typen niet meer ongedaan maken. (Edit › Undo als commando werkt wel; de eerdere aanname dat het niets doet, klopte niet.) | e2e `shared-text-undo.spec.ts` (op `test.fail`) | §2a voor een stimulus (één history per document, bewaard in een sessie) | frontend-editor (shared) |
| G8 | *Make shared text*: de nieuwe stimulus blijft na Ctrl+Z in het pakket (bewust, ADR 0050). *New in this package* en een afbeelding voor een gedeelde tekst schrijven bestanden zonder stap. | ADR 0050; nagelopen in code | §2c; de keuze van ADR 0050 vervalt | frontend-editor (shared) en de eigenaar van `joinOpenPackage` (frontend-editor) |
| G9 | Undo van een pakketstap schrijft bytes van een bestand dat inmiddels in een tab open is. Bij opslaan schrijft die tab zijn eigen kopie eroverheen, en de undo is weg zonder melding. | e2e `package-undo.spec.ts` faalt op 93909e9; opgelost (architect) | §2d (diepte-controle, melding) | frontend-pakket-lijst |
| G10 | Replace All in het pakket als één stap (ADR 0061 §5) botst met de regel van `usePackageEdit` dat open documenten niet veranderen. | ADR 0061 | §2d; tot dan laat Replace All open documenten met rust en zegt dat | ontwerper-c (Find-UI), op het journaal van G5/G9 |

## Bouwplan

| Stap | Eigenaar | Wat | Klaar als |
|---|---|---|---|
| 1 | frontend-editor | G1, G2, G3: één history per item (§2a), attributen van het item in `ItemPartsStep` | `test.fail` uit de titeltest; nieuwe e2e: Scoring-wijziging en Ctrl+Z op de pagina, XML-Apply buiten de body en Ctrl+Z; Chromium en WebKit |
| 2 | frontend-editor | `undoJournal` per tab met `FilesPatch` (§2c), eerst voor G6 en G8 | e2e: *Copy for this question* en Ctrl+Z laat geen kopie achter; tekst in de kop, kop dicht, Ctrl+Z |
| 3 | model-pakket | G5 op het journaal van stap 2 | e2e: include met import, Ctrl+Z, het fragment is weg |
| 4 | frontend-pakket-lijst | G4 en G9: één pakketstapel, diepte-controle voor open documenten (§2b, §2d) | e2e: wijziging in blad, dan in lijst, Ctrl+Z twee keer geeft het begin; undo met het bestand open in een tab geeft een melding |
| 5 | ontwerper-c | G10: Replace All in het pakket op §2d | e2e uit ADR 0061, ook met een open document |
| 6 | architect | e2e voor G3 en G7, review van stap 1 en 2 | groen |

## Gevolgen en risico's

- Stap 1 raakt alles wat `doc.attrs` leest (tabtitel, Properties, opslaan). Het moet als afgeleide
  blijven werken, anders verandert de UI van gedrag zonder dat iemand het ziet.
- Het journaal leunt op `undoDepth`. Een transactie met `addToHistory: false` of een samengevoegde
  stap verschuift de diepte niet, en een stap die de history-plugin samenvoegt met de vorige zou
  een journaalregel kunnen "verliezen". Daarom begint elke actie met een `FilesPatch` met
  `closeHistory`. Een test bewaakt dat.
- Recovery (ADR 0017) bewaart geen geschiedenis. Na herstel is het journaal leeg, net als de
  history van ProseMirror. Dat is hetzelfde gedrag als nu.
- Webviews: geen verschil, alles is TypeScript in de app. Tauri en web gedragen zich gelijk.
