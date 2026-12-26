# 0062 — Undo: één actie is één stap, in één geschiedenis

Datum: 2026-12-19 · Status: aanvaard (2026-12-25; gebouwd: één geschiedenis, ook over bestanden). Voorstel: architect, review op vraag van de lead. Nagelopen op main
7af396c.

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig; vier e2e-verwijzingen zijn gesnoeid (081abdda). Zie `docs/team/adr-audit-2026-12-26.md`.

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
`xml-edit-examples.spec.ts` (gesnoeid in 081abdda)) en lost het dan op.

| # | Gat | Bewijs | Model | Eigenaar |
|---|---|---|---|---|
| G1 | Titel, label, taal en de andere attributen van het item hebben geen undo. `ItemProperties` schrijft `doc.attrs` via `store.update`, en geen geschiedenis ziet dat. Een XML-Apply verliest ze, omdat `currentItem` er `applyAttrs` overheen legt. | e2e (`xml-edit-examples.spec.ts`, titeltest op `test.fail`); nagelopen in code | §2a | frontend-editor (pageHost) met frontend-properties |
| G2 | Een item heeft twee geschiedenissen. Een wijziging in Scoring zonder gemounte pagina gaat naar `itemHistory` (H2). Ctrl+Z op de pagina ziet die niet, en Ctrl+Z in Scoring ziet de tekst niet. | nagelopen in code (`editItem`, `stepItem`) | §2a | frontend-editor |
| G3 | XML-Apply in de XML-weergave (pagina niet gemount) die body én declaraties verandert: de body wordt een stap op `session.state`, maar de delen erbuiten worden de nieuwe basis zonder stap. Ctrl+Z neemt dan alleen de body terug. Verandert alleen iets buiten de body, dan gaat het naar H2. | e2e `xml-edit-undo.spec.ts` (gesnoeid in 081abdda; Chromium en WebKit, op `test.fail`) | §2a | frontend-editor; architect breidt de e2e uit met een wijziging buiten de body |
| G4 | Pakketlijst en pakketblad hebben twee stapels over dezelfde bytes. Undo in de ene kan een latere wijziging uit de andere overschrijven. | e2e `package-undo.spec.ts` faalt op 93909e9; opgelost (architect) | §2b | frontend-pakket-lijst; voor het blad wijst de lead een eigenaar aan |
| G5 | Een include met een geïmporteerd fragment: na Ctrl+Z is de include weg, maar het fragment blijft in het pakket. `IncludeDialog` schrijft het bestand met `setPackageFiles`, zonder stap. In een toetssectie (ADR 0058) is dit het "sectiebestand dat blijft" van de lead. | nagelopen in code | §2c | model-pakket (include) |
| G6 | Een gedeelde tekst bewerken in de kop van een vraag (`SharedHeads.writeBack`): de bytes gaan het pakket in zonder stap. Na het sluiten van de kop kan geen Ctrl+Z het terugnemen (ADR 0050: "nog niet"). *Copy for this question* zijn twee schrijvers: `editItem` en `setPackageFiles`. | nagelopen in code | §2c, §2e | frontend-editor (shared) |
| G7 | Een gedeelde tekst als tab (`SharedTextView`): de tekst heeft alleen een history zolang de editor gemount is. Wie de tab verlaat en terugkomt, kan het typen niet meer ongedaan maken. (Edit › Undo als commando werkt wel; de eerdere aanname dat het niets doet, klopte niet.) | e2e `shared-text-undo.spec.ts` (gesnoeid in 081abdda; op `test.fail`) | §2a voor een stimulus (één history per document, bewaard in een sessie) | frontend-editor (shared) |
| G8 | *Make shared text*: de nieuwe stimulus blijft na Ctrl+Z in het pakket (bewust, ADR 0050). *New in this package* en een afbeelding voor een gedeelde tekst schrijven bestanden zonder stap. | ADR 0050; nagelopen in code | §2c; de keuze van ADR 0050 vervalt | ontwerper-b: gebouwd in `ontwerper-b-undo-g6-g8.patch` (journaal, *New in this package* als pakketstap, afbeelding als `FilesPatch`); reviewpunten verwerkt. De stap wordt herkend aan `JournalMarkStep(id)` (aanvulling 1), nagelopen door architect op 11c2263: unit 29 en e2e 56 groen. Gesloten |
| G9 | Undo van een pakketstap schrijft bytes van een bestand dat inmiddels in een tab open is. Bij opslaan schrijft die tab zijn eigen kopie eroverheen, en de undo is weg zonder melding. | e2e `package-undo.spec.ts` faalt op 93909e9; opgelost (architect) | §2d (diepte-controle, melding) | frontend-pakket-lijst |
| G10 | Replace All in het pakket als één stap (ADR 0061 §5) botst met de regel van `usePackageEdit` dat open documenten niet veranderen. | ADR 0061 | §2d, gebouwd (aanvulling 1): open vragen doen mee via `usePackageEdit` | ontwerper-c (Find-UI), op §2d |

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

## Aanvulling 1: een stap herkennen zonder diepte, en §2d gebouwd (2026-12-19)

**De diepte klopt niet na 100 stappen.**
- `history()` van ProseMirror bewaart 100 events, met een overloop van 20. Bij 120 events gooit hij
  de oudste 20 weg.
- `undoDepth` loopt daardoor niet gelijk op met de stappen. Gemeten met 160 losse stappen:
  10, 20, …, 100, 110, 120, 109, 119, 108, 118.
- Een regel `{ depth }` wijst daarna naar een andere stap. In een probe met het journaal van G6/G8
  zette een gewone Ctrl+Z het bestand van een actie terug, 20 stappen te vroeg. Het nieuwe bestand
  verdween terwijl de vraag er nog naar verwees.
- De risicoregel hierboven ("een test bewaakt dat") dekte dit niet.

**Besluit: een stap wordt herkend aan zichzelf, niet aan de diepte.**
- §2c (het journaal): de stap van een actie draagt een no-op-step met een id (`JournalMarkStep`).
  Undo en redo van de pagina vinden de regel van het journaal aan dat id. Het afkappen laat hooguit
  een regel achter die nooit meer bereikt wordt; de lijst per tab is begrensd. Eigenaar: ontwerper-b
  (journaal).
- §2d (pakketstap op open vragen): de pakketstap bewaart per open vraag de history-state van de
  pagina direct na de wijziging (`historyMark`). ProseMirror vervangt dat object bij elke stap, undo
  en redo, en houdt het bij alleen een selectie. Zolang het hetzelfde object is, is er op die pagina
  niets gebeurd en is de bovenste stap die van het pakket. Een unittest bewaakt dat, ook na 130
  stappen en over verbergen en tonen van de pagina heen.

**§2d zoals gebouwd.**
- `packageEditOf` (paklijst) en `applySheetEdit` (pakketblad) werken op het pakket met de open
  vragen zoals hun tab ze nu heeft, dus met wat daar getypt is.
- Een open vraag die verandert, krijgt de wijziging als één stap van haar pagina (`replaceItem`). Haar
  bestand komt niet in `before`/`after` van de pakketstap. In plaats daarvan krijgt de stap een regel
  `OpenDocChange { docId, path, before, after, mark }`.
- Undo van de pakketstap, per open vraag, alleen als haar bestand nog `after` is (§1.4):
  - de bovenste stap van de pagina is nog die van het pakket (`mark`): één undo van die pagina;
  - anders: het bestand wordt als nieuwe wijziging teruggezet;
  - de tab is intussen gesloten: het bestand in het pakket wordt teruggezet, met dezelfde controle;
  - de vraag veranderde sinds de stap: die vraag blijft zoals ze is, de rest van de stap gaat door,
    en de melding noemt de vraag (`packageList.undo.docChangedSince`).
- Redo gaat net zo, de andere kant op.
- Een pakketstap met open vragen wordt nooit samengevoegd met de vorige stap.
- Een gedeelde tekst in een tab doet mee met haar bestand; de tab leest haar pagina daarna opnieuw.
- Een toets in een tab doet mee (2026-12-25): de wijziging is één stap in de geschiedenis van de
  toets. Ligt die stap bij undo nog bovenop, dan is het één undo daar. Test:
  `package/openTestStep.test.ts`.
- Niet in §2d, en dus met de oude regel (niets veranderen en het zeggen): een vraag waarvan de
  pagina nooit getoond is (die heeft geen geschiedenis) en een toets waarvan een tekst openstaat in
  het tekstvlak (dat vlak houdt de boom vast).
- Een open bestand kan niet worden hernoemd of verplaatst. Het pad is de sleutel van de tab, van
  haar geschiedenis en van haar journaal; een pakketstap weigert daarom al vóór er iets verandert,
  en er is dus nooit een undo die een tab naar een nieuw pad moet brengen. Test:
  `package/openDocStep.test.ts` (‘a file that is open cannot be renamed’).
- Op B2 (§2a, G1–G3 gebouwd): een vraag heeft één geschiedenis, ook als Scoring of XML vooraan
  staat, en attributen zitten erin. Undo van de pagina gaat daarom via `stepItem`, en een vraag doet
  mee zodra haar pagina een state heeft (`takesPackageChange`).
- Het pakketblad (`applySheetEdit`) is aangesloten: een open vraag gaat via `prepareOpenChange`
  en de bladstap krijgt haar `OpenDocChange`. Een vraag waarvan de pagina nog geen state heeft,
  krijgt de wijziging van het blad zoals voorheen (walkthrough B1), buiten de pakketstap: die
  wijziging gaat niet terug met Ctrl+Z in het blad. e2e: `package-undo.spec.ts`, de test
  `[ADR 0062 §2d] a change of the sheet …`.
- Replace All in het pakket (G10) kan nu via `usePackageEdit`; de regel "open documenten met rust
  laten" vervalt daarvoor.

## Aanvulling 2: bestanden aan stappen, na Save en in het tekstvlak (2026-12-22)

Twee mechanismen hangen bestanden aan een stap. Ze zijn gelijkwaardig: beide herkennen de stap
aan zichzelf (aanvulling 1), en beide zetten terug via `restoreFiles` met dezelfde controle (§1.4).
- Een pagina: een `JournalMarkStep` in de transactie, het journaal per tab (§2c).
- De toets: de boom die de actie maakte, als sleutel van een `WeakMap` (`tieToTestStep`).

**Regel: een stap met bestanden wordt niet samengevoegd met een latere wijziging.**
- Toets: `tieToTestStep` zet de laatste sleutel van de toets op `null`
  (`ontwerper-b-test-step-files-no-merge`). Een latere commit begint dus altijd een eigen stap,
  welke sleutel hij ook heeft. Zou hij ermee samenvallen, dan stond er een andere boom op die plek,
  en hingen de bestanden aan een boom die op geen stapel meer staat. Ze gingen dan niet mee met
  Ctrl+Z.
- Pagina: ProseMirror voegt transacties binnen `newGroupDelay` samen. Dat mag: de mark gaat mee in
  het samengevoegde event, en Ctrl+Z neemt de bestanden dan met dat hele event terug.

**Na Save.** Een gekozen afbeelding staat tot Save op de mediaplank van de tab. Na elke Save in het
open pakket is ze een bestand van het pakket en gaat ze van de plank (`savedInPackage`, zoals
`adoptPackage`). Ctrl+Z van haar stap haalt haar dan uit het pakket. Een geheugen van de plank zou
haar alleen van de plank halen; het pakket zou haar ongebruikt houden.

**Het tekstvlak van een toets.** Eén opening van het vlak is één stap van de toets. Zolang het vlak
open is, volgen de bestanden de geschiedenis van het vlak (journaal). Bij het sluiten gaan de
bestanden van de marks die nog gelden over naar de boom die de laatste wijziging van het vlak maakte
(`undoJournal.take` en `tieToTestStep`). Ctrl+Z in de outline neemt dan tekst en afbeelding samen
terug, ook na Save.

Tests: `picture-undo.spec.ts` (gesnoeid in 081abdda) ("Ctrl+Z after Save …"), `test-outline.spec.ts` ("[ADR 0062 §2c] a
picture in the text of instructions leaves the package …"); beide rood zonder de wijziging.
`undoJournal.test.ts` (`take`).
