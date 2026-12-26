# 0061 — Zoeken en vervangen: het modeldeel

Datum: 2026-12-19 · Status: aanvaard (2026-12-25; gebouwd: Find and replace, ook over het pakket). Voorstel: architect, op vraag van de lead. Past bij het ontwerp van
ontwerper-c in `docs/ontwerpen/find-replace/` (`rationale.md`, `index.html`), dat zij nagelopen
heeft tegen dit besluit.

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context

- _Edit › Find_ staat in het menu (`edit.find`) zonder werking. Een editor "zoals Word" heeft Find
  (Ctrl+F) en Replace (Ctrl+H) nodig: in de vraag die open is, in een gedeelde tekst, en in alle
  vragen van een pakket ("vervang overal _leerling_ door _student_").
- Het model is UI-onafhankelijk (ADR 0002). Zoeken werkt daarom op de XML-boom van `qti-model`
  (`XmlDocument`), niet op het ProseMirror-document. Zo werkt het ook voor documenten die niet
  open zijn, en in een worker.
- De ADR beantwoordt drie vragen: wat doorzocht wordt, hoe een treffer eruitziet, en hoe vervangen
  één undo-stap per document blijft.

## Besluit

### 1. Wat doorzocht wordt

Alles wat de docent als tekst leest of zelf schreef. Er zijn drie soorten treffers (`kind`):

**a. Tekst (`text`)**: de tekstknopen (ook CDATA) in deze delen.

| Document        | Delen                                                                                                                                                                  | Spec                                                    |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Item            | `qti-item-body` met alles erin: prompt, keuzes, tabellen, `qti-feedback-block`, `qti-feedback-inline`, `qti-rubric-block`, `qti-template-block`, `qti-template-inline` | info§5.79, §5.109, §5.132, §5.49, §5.52, §5.120, §5.145 |
| Item            | `qti-modal-feedback`                                                                                                                                                   | info§5.93                                               |
| Item            | de kaarten van `qti-catalog-info` (alternatieven, glossarium: `qti-card`, `qti-html-content`)                                                                          | info§5.29, §5.26, §5.63                                 |
| Gedeelde tekst  | `qti-stimulus-body` en haar `qti-catalog-info`                                                                                                                         | info§5.137                                              |
| Toets en sectie | `qti-rubric-block`, `qti-test-feedback`                                                                                                                                | info§5.120, §5.157                                      |

**b. Tekstattribuut (`attribute`)**: attributen die een mens invult. Dit is een vaste lijst
`TEXT_ATTRIBUTES`:

- `alt`, `title`, `aria-label`, `label`, `placeholder-text` (info§5.162, §5.48);
- de berichten `data-patternmask-message`, `data-min-selections-message` en
  `data-max-selections-message`.

Ook `title` op `qti-assessment-item`, `qti-assessment-stimulus`, `qti-assessment-test`,
`qti-test-part` en `qti-assessment-section` (info§4.1, §4.4, §5.159, §4.2) valt hieronder. Een treffer
noemt het element en de attribuutnaam. De UI toont hem in Properties, niet op het vel. Vervangen
mag.

**c. Leesbaar, niet vervangbaar (`readonly`)**: correcte antwoorden die de docent typte, namelijk
de `qti-value` van een `qti-correct-response` en de `map-key` van een `qti-map-entry` met base-type
`string` (info§7.46, §7.21). Ze worden gevonden, maar `replaceMatches` slaat ze over met reden
`not-replaceable`: vervangen verandert de scoring.

Niet doorzocht:

- **Identifiers**, `class`, `href`, `src` en andere attributen buiten de lijst, en scoringwaarden
  buiten (c). Daarvoor zijn _Show QTI names_, hernoemen (`rename.ts`) en de XML-weergave (ADR 0059).
- **Declaraties en processing** (behalve c) en **MathML**: een formule is geen zin.
- **Metadata (LOM) en het manifest**: die hebben hun eigen panelen.
- **Een gedeelde tekst via het item.** Een gedeelde tekst is een eigen document. Een treffer erin
  hoort bij dat document, ook als de tekst naast het item staat. Vervangen erin is een undo-stap
  van de gedeelde tekst.

### 2. Een tekstblok en hoe een treffer over opmaak heen loopt

- **Blok.** Gezocht wordt per blok: het dichtstbijzijnde element met gemengde inhoud dat geen
  opmaak-element is (`p`, `li`, `td`, `th`, `h1`–`h6`, `dd`, `dt`, `caption`, `figcaption`,
  `qti-prompt`, `qti-simple-choice`, `qti-feedback-block` enzovoort). Een treffer loopt nooit over
  twee blokken.
- **Opmaak is doorzichtig.** Een treffer mag over opmaak heen lopen. "de **vraag**" vindt
  `de <strong>vraag</strong>`. Doorzichtig zijn dezelfde elementen die de pagina als markering
  toont (`MARK_BY_ELEMENT` in `packages/editor/src/page/mapping.ts`): `strong`, `em`, `b`, `i`,
  `sub`, `sup`, `code`, `kbd`, `samp`, `var`, `cite`, `dfn`, `abbr`, `acronym`, `q`, `small`, `big`,
  `tt`, `label`, `a`, `bdi`, `bdo`, `span`.
  - De lijst komt als `TRANSPARENT_INLINE` in qti-model.
  - De editor gebruikt die lijst daarna ook, zodat er één bron is.
- **Objecten breken een treffer.** Interacties, `qti-printed-variable`, `math`, `img`, `br`,
  `object`, `audio`, `video` en `xi:include` breken een treffer. Een tekst die eromheen loopt, wordt
  niet gevonden. Tekst _in_ een object met eigen tekst (een `qti-feedback-inline`, een
  `qti-template-inline`) is een eigen reeks.
- **Witruimte zoals de leerling haar ziet.** Een reeks XML-witruimte (spaties, tabs, regeleinden)
  telt als één spatie (HTML-weergave, info§5.79), behalve onder `xml:space="preserve"` en in `pre`.
  "de opties" vindt dus ook `de\n   opties`. Een spatie in de zoektekst vindt elke reeks witruimte,
  ook in `pre`. Het bereik verwijst naar de echte tekens.

### 3. Opties

`{ matchCase?: boolean; wholeWord?: boolean; regex?: boolean; kinds?: FindKind[] }`. De eerste drie
staan standaard uit.

- **Soort treffer** (`kinds`): `text`, `attribute` en `readonly` (§1). Zonder `kinds` komen alle
  soorten terug. Zo kiest de UI bijvoorbeeld "ook alternatieve teksten" zonder dat het model
  verandert (besluit van de lead). `index` telt alleen de treffers die terugkomen.

- **Hoofdletters**: zonder `matchCase` vergelijkt de Unicode-hoofdletterregel van JavaScript (vlag
  `iu`). Die regel hangt niet af van de taal. Regels per taal, zoals de Turkse i, komen pas als een
  gebruiker erom vraagt.
  - De taal van het blok (`xml:lang`, ADR 0016) staat al in het model.
  - Een losse `toLocaleLowerCase` verschuift de bereiken in sommige talen, omdat een teken dan
    twee tekens kan worden. Dat is de reden om het nu niet te doen.
- **Heel woord**: grenzen volgens Unicode (`\p{L}\p{N}_`). Een woord met een accent telt mee.
- **Regex** zit in de API, maar de eerste versie van de UI toont het niet (ontwerper-c: docenten).
  - Het is een JavaScript-`RegExp` met de vlag `u`.
  - Een ongeldige expressie geeft de code `find.bad-pattern`, geen exception.
  - Een lege treffer telt niet.

### 4. Een treffer

```ts
interface TextPoint {
  /** The element that holds the text node. */
  path: ModelPath;
  /** Index of the text node among the element's children. */
  child: number;
  /** UTF-16 offset in the node's value. */
  offset: number;
}
interface FindMatch {
  /** Position among all matches of the search, in document order: "3 of 12". */
  index: number;
  kind: 'text' | 'attribute' | 'readonly';
  /** Package path of the document; absent when searching one document. */
  href?: string;
  /** For `attribute` (and `readonly` on an attribute such as `map-key`): its name. */
  attribute?: string;
  /** The block the match is in (for F8-like jumping and the list). */
  block: ModelPath;
  part:
    | 'body'
    | 'modal-feedback'
    | 'catalog'
    | 'stimulus-body'
    | 'rubric'
    | 'test-feedback'
    | 'title'
    | 'scoring';
  /** In a text node; for an attribute `child` is -1 and `offset` counts in its value. */
  start: TextPoint;
  end: TextPoint;
  /** The text found, and some text around it for the list of results. */
  text: string;
  before: string;
  after: string;
}
```

- `ModelPath` is dezelfde als in de validatie (`validation/path.ts`). De UI vindt het element met
  `resolvePath`. In een open document zet de editor dat om naar een ProseMirror-positie, met dezelfde
  koppeling als _Go to_ van een probleem (ADR 0052).
- Een treffer hoort bij één versie van het document. Na een wijziging zoekt de UI opnieuw.
  - Opnieuw zoeken in één document is goedkoop (geen validatie, één doorloop). Daarmee telt de UI
    na elke bewerking opnieuw.
  - Vervangen controleert of de tekst op het bereik nog `text` is, en slaat de treffer anders over.
- `before` en `after` (ongeveer 40 tekens, op woordgrens) berekent het model, zonder editor. Zo kan
  de lijst van het pakket ze tonen voor documenten die niet open zijn.

### 5. Vervangen

- **`replaceMatches(doc, matches, replacement, query, options)`** geeft `{ doc, replaced, skipped }` terug.
  `skipped` is een lijst `{ match, reason }`, met als reden `not-replaceable` (soort c), `stale`
  (de tekst is veranderd) of `bad-character`. Of een bestand alleen-lezen is of buiten het pakket
  valt, weet het model niet. Dat meldt de laag die opslaat met dezelfde vorm.
  Het is een zuivere functie: een nieuw document, met dezelfde objecten voor alles wat niet
  verandert (zoals `reconcile` in ADR 0059).
  - De vervanging komt in de eerste tekstknoop van de treffer en krijgt dus de opmaak van het eerste
    teken, zoals in Word.
  - Wat de treffer verder besloeg, verdwijnt. Een opmaak-element dat daardoor leeg wordt, verdwijnt
    ook.
  - In regex-modus mag de vervanging `$1` en `$<naam>` bevatten. Daarvoor krijgt `replaceMatches`
    ook de zoektekst mee.
  - De treffers gaan van achter naar voor, zodat de bereiken kloppen.
- **Replace All in het pakket** vraagt in de UI eerst een bevestiging met aantallen per document.
  Die aantallen komen uit `findInPackage`, gegroepeerd op `href`.
- **Undo.**
  - _Replace en Replace All in één document_: één stap. Is het document open, dan gaat dat via
    `pageHost.replaceItem(docId, () => next, 'replace')`. Dat is één paginastap
    (`ItemPartsStep`), de body en de delen daarbuiten samen, zoals een Apply in ADR 0059. Voor een
    open gedeelde tekst of toets geldt hetzelfde via hun eigen `replace…`.
  - _Replace All in het pakket_: één stap voor de hele actie (besluit van de lead, naar het ontwerp
    van ontwerper-c). Ctrl+Z zet alle gewijzigde documenten terug, ook die niet open zijn.
    - `replaceInDocuments(documents, matches, replacement, query, options)` doet `replaceMatches`
      per `href`. Het geeft alleen de gewijzigde documenten terug, met `replaced` en `skipped` over
      alles.
    - De app maakt daarvan één stap in de geschiedenis van het pakket, met de bytes van alle
      gewijzigde bestanden ervoor en erna (`package/history.ts`, zoals bij andere bewerkingen op
      veel rijen).
    - Open documenten volgen ADR 0062 §2d. Elk krijgt de wijziging als stap in zijn eigen sessie,
      en de pakketstap onthoudt die. Undo van de pakketstap neemt ze mee, tenzij er in die tab
      intussen iets veranderd is; dan zegt de editor dat.
    - Tot §2d er is, laat Replace All open documenten met rust en zegt dat (de regel van
      `usePackageEdit`).
- **Geldigheid.** Vervangen raakt alleen tekst en tekstattributen van het type `xs:string`. Het
  document blijft dus XSD-geldig (ADR 0013).
  - Uitzondering: tekst in een element met een getypte inhoud. Die zitten niet in de doorzochte
    delen; een test bewaakt dat.
  - Een vervanging die tekens bevat die in XML niet mogen (production Char), wordt geweigerd met
    `find.bad-character`.

### 6. Pakket

`findInPackage(documents, query, options)` doorzoekt de items, gedeelde teksten en toetsen.

- `documents` is een `ReadonlyMap<href, XmlDocument>`: de documenten die open zijn, met hun huidige
  stand, en de rest uit het pakket (`cp.parsedDocuments`).
- De volgorde is die van het manifest.
- Treffers komen per document als iterator (`function*`), zodat de UI de eerste treffers toont
  terwijl de rest nog loopt. Een grote zoekopdracht kan zo ook in een worker.

### 7. API (qti-model, `src/find/`)

```ts
export function findInDocument(doc: XmlDocument, query: string, options?: FindOptions): FindResult;
export function* findInPackage(
  documents: ReadonlyMap<string, XmlDocument>, query: string, options?: FindOptions,
): Generator<FindMatch>;
export function replaceMatches<D extends XmlDocument>(
  doc: D, matches: readonly FindMatch[], replacement: string, query: string, options?: FindOptions,
): { doc: D; replaced: number; skipped: Array<{ match: FindMatch; reason: SkipReason }> };
export function replaceInDocuments(
  documents: ReadonlyMap<string, XmlDocument>, matches: readonly FindMatch[], replacement: string,
  query: string, options?: FindOptions,
): { documents: ReadonlyMap<string, XmlDocument>; replaced: number; skipped: /* as above */ };
export const TRANSPARENT_INLINE: ReadonlySet<string>;
export const TEXT_ATTRIBUTES: ReadonlySet<string>;
export const findMessagesEn: Readonly<Record<string, string>>;
// FindResult = { matches: FindMatch[]; messages: ModelMessage[] }
```

## Bouwplan

| Stap | Eigenaar           | Wat                                                                                                                                                                  | Klaar als                                                                                                                                                                                          |
| ---- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | architect          | `src/find/` met `findInDocument`, `findInPackage`, `replaceMatches`, `replaceInDocuments`, `TRANSPARENT_INLINE` en `TEXT_ATTRIBUTES`, met tests                      | tests per regel van dit besluit (opmaak, objecten, witruimte, attributen, niet vervangbaar, opties, regex), en op het corpus: vervangen en terug geeft hetzelfde document; XSD-geldig na vervangen |
| 2    | ontwerper-c        | de UI volgens het ontwerp van ontwerper-c: treffers in de pagina markeren, de lijst bij zoeken in het pakket, Replace en Replace All via `replaceItem` of het pakket | e2e in Chromium en WebKit; Ctrl+Z draait een Replace All in het pakket in één keer terug                                                                                                           |
| 3    | conformance-tester | corpustest: vervangen in alle officiële voorbeelden blijft XSD-geldig (xmllint)                                                                                      | groen                                                                                                                                                                                              |

## Gevolgen en risico's

- De lijst doorzichtige elementen staat op één plek. Wijkt de pagina daarvan af, dan vindt Find
  iets wat de docent niet als één stuk ziet. Daarom gebruikt de editor dezelfde lijst.
- Treffers in een open document komen uit het model. De editor moet `TextPoint` naar een
  PM-positie omzetten. Dat bestaat al voor problemen. Ontbreekt een element in de pagina (een
  `opaque`-node), dan springt de UI naar het blok eromheen.
- Vervangen in `title` of `label` kan een tekst leeg maken. Dat is XSD-geldig (`xs:string`), maar
  een lege titel is een probleem in de lijst, geen blokkade.
- Bij een groot pakket kan zoeken merkbaar duren. Daarom is `findInPackage` een iterator, en draait
  het in een worker als het nodig is.
