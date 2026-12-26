# 0059 — XML bewerken: de XML-weergave en Edit XML of selection

Datum: 2026-12-19 · Status: aanvaard (2026-12-25; gebouwd: XML-weergave en Edit XML of selection). Voorstel: architect, op vraag van de lead

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig; de toegankelijkheidstest van stap 6 staat niet in de repo. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
- ADR 0012 §3 maakte de XML-weergave alleen-lezen. `XmlView` in `apps/web/src/shell/OtherViews.tsx`
  is een `<textarea readOnly>` met `prettyXml(itemToXml(item))`. Het menu-item `edit.editXml`
  ("Edit XML of selection…") is weggehaald; de i18n-sleutel `menu.edit.editXml` bestaat nog.
  De gebruikerstest van 2026-12-04 (#17) noemde het "later".
- Een editor die werkt "zoals Word" en de hele QTI 3-spec dekt, heeft een uitweg nodig voor wat
  de UI (nog) niet kan:
  - `opaque`-nodes (ADR 0002 §2) zijn nu niet te bewerken;
  - ervaren constructeurs willen een attribuut of een declaratie direct kunnen aanpassen.
- De visie blijft gelden: "Kan alleen via de XML-weergave" telt niet als ondersteund
  (`docs/specs/01-visie-en-uitgangspunten.md` §2). XML bewerken vult de UI aan, maar vervangt geen
  enkele rij in de dekkingsmatrix.
- Randvoorwaarden:
  - Het model is altijd XSD-geldig. Save wordt nooit geblokkeerd. Ongeldige inhoud van elders
    blijft bewaard (ADR 0013 en de aanvulling van 2026-12-05).
  - Er is één undo-geschiedenis per item (ADR 0002 §5). Sinds de undo-item-parts-patch is
    `pageHost.replaceItem` één paginastap over de body en de delen daarbuiten (`ItemPartsStep`).
  - De round-trip is verliesvrij.
  - Web en Tauri gebruiken dezelfde code (ADR 0004).

Spec: de XSD van ASI 3.0.1 is de maat voor geldigheid. Volgens conf§4.2 gelden instanties met
fouten niet als geldig voor uitwisseling. Het gaat om de root `qti-assessment-item` (info§4.1) en
alles daaronder, ook `qti-item-body` (info§5.79). De witruimte volgt XML 1.0 §2.10 (`xml:space`),
de regeleinden XML 1.0 §2.11.

## Vraag 1 — Bewerk je de hele XML of de selectie?

Opties:
- **a. Alleen het hele document.** Met de XML-weergave als bewerker kom je overal bij, ook bij
  declaraties, response processing, modal feedback en stylesheets. Voor één attribuut moet je wel
  door honderden regels zoeken.
- **b. Alleen de selectie.** Een dialoog met het kleinste element rond de selectie (variant A en B
  van stap 1 hadden dit allebei). Dit is gericht en Word-achtig. Delen buiten de body kun je zo
  niet bereiken, en ook geen wijziging die over delen heen gaat, zoals een response-identifier
  hernoemen in de declaratie en in de interactie samen.
- **c. Allebei, op één kern.**

**Keuze: c.**
1. **View › XML wordt bewerkbaar** voor het hele item.
2. **Edit › Edit XML of selection…** komt terug in het menu, met de bestaande sleutel. Het opent
   een dialoog met de XML van het *doel*:
   - een interactie, `opaque`-node, include of formule die geselecteerd is of de selectie bevat:
     dat element;
   - anders het dichtstbijzijnde blokelement in de body rond de selectie (`p`, `li`, `td`,
     `qti-feedback-block` enzovoort);
   - in het scoring- of eigenschappenpaneel het object van dat paneel, bijvoorbeeld een
     `qti-response-declaration`.

   Het resultaat vervangt het doel en mag 0..n knopen zijn: een fragment. Het moet passen in het
   content model van de ouder. De sneltoets volgt de toetsbindingstabel van ADR 0012.
3. **Beide wegen gebruiken dezelfde kern** (zie het bouwplan): tekst → controleren → verzoenen met
   het model → één paginastap.

## Vraag 2 — Welke tekst ziet de auteur, en blijft de round-trip verliesvrij?

- **De weergave toont de leesvorm** (`prettyXml`). `prettyXml` voegt alleen witruimte toe in
  element-only inhoud.
  - Die functie gaat naar `packages/qti-model/src/xml/pretty.ts`, op de eigen XML-knopen zonder
    DOM, zodat ze ook in Node en workers draait.
  - Er komt een inverse bij: `unprettyXml(doc)`. Die haalt alleen witruimte-tekst weg in elementen
    waarvan het complexe type niet `mixed` is (volgens de schematabellen in
    `generated/schema`). Binnen `xml:space="preserve"` blijft alles staan, en `prettyXml` springt
    daar ook niet in.
- **Verzoenen in plaats van vervangen**: `reconcile(oud, nieuw)` loopt beide bomen af. Een
  subboom die gelijk is in canonieke vorm (`canonicalForm`, met witruimte in element-only inhoud
  genegeerd) houdt de *oude* knoop, als hetzelfde object.
  - Wat de auteur niet aanraakte, behoudt daardoor de oorspronkelijke witruimte, de volgorde van
    attributen, de namespace-prefixen, het commentaar, de PI's en de CDATA.
  - Hetzelfde geldt voor ongeldige inhoud van elders: die blijft byte-gelijk.
  - Een Apply zonder wijziging geeft hetzelfde documentobject terug. Er komt dan geen undo-stap en
    Save schrijft precies dezelfde bytes.
- **Fragmenten** (selectiemodus) worden geparsed met de namespaces die bij de ouder gelden
  (`parseXmlFragment(text, scope)`). De dialoog toont geen `xmlns` die al geërfd wordt, en de
  serialisatie voegt er ook geen toe.
- **Onbekende elementen en attributen** staan in de XML zoals ze zijn en zijn hier te bewerken.
  Na Apply worden ze weer `opaque`-nodes of `extraAttributes`, via de bestaande mapping.
- Een wijziging van de root-identifier gaat via dezelfde route als het identifier-veld in
  Properties (`rename.ts`), zodat verwijzingen in het pakket kloppen.

## Vraag 3 — Niet-welgevormde of XSD-ongeldige tussenstanden

De tekst in de bewerker is een **concept**. Het concept is niet het model: het model blijft altijd
XSD-geldig. Na elke pauze in het typen (300 ms) loopt `checkXmlEdit` en volgt één van vier
uitkomsten:

| Toestand | Apply | Melding |
|---|---|---|
| Niet welgevormd (`QtiParseError`, met regel/kolom) | **geblokkeerd** | error op de regel |
| Welgevormd, met **nieuwe** XSD-fouten (`ruleId: 'XSD'` uit `checkSerializable`, gefilterd met `newInvalidQti` tegen `session.inherited`) | **geblokkeerd** | error op de regel |
| Root-element of namespace veranderd, of in selectiemodus past het fragment niet in de ouder | **geblokkeerd** | error op regel 1 / het fragment |
| XSD-geldig, met regel-errors of warnings (spec-regels, AUTH-*) | **toegestaan** | gewone problemen in de lijst (ADR 0013, 0022) |

- **Geërfde ongeldigheid blokkeert niet.** De basislijn is `session.inherited`
  (`invalidQtiBaseline` van het document zoals het binnenkwam), dezelfde als in
  `pageHost.newInvalid`. Alleen fouten die de auteur zelf maakt tellen. Dit volgt ADR 0013 §4:
  wat de editor maakt, is geldig.
- **Wat in de XML getypt is, telt als "door de editor gemaakt"**, ook als het geplakt is. Wie
  ongeldige inhoud wil binnenhalen, opent het bestand via File › Open; daar geldt de aanvulling van
  ADR 0013.
- **Apply is een expliciete handeling**: Ctrl/Cmd+Enter of de knop *Apply*. Een geldig concept
  wordt ook toegepast als de auteur de XML-weergave verlaat.
  - Afgewezen: elke geldige tussenstand live toepassen. Elke tussenstand zou een undo-stap worden,
    de pagina en de problemenlijst zouden verspringen, en tijdens het typen kom je door geldige
    standen die iets anders betekenen (een element weg en weer terug).
- **Save blokkeert nooit** (ADR 0013).
  - Een concept dat niet toe te passen is, blijft per document in de herstelopslag.
  - Save schrijft het laatste model; de statusbalk zegt "XML changes not applied".
  - Een document sluiten met zo'n concept vraagt Apply / Discard / Cancel, zoals bij niet-opgeslagen
    werk. Apply is dan alleen beschikbaar als het concept geldig is.
- **Conflict.** Een concept onthoudt het model waarop het gebaseerd is. Is het model sindsdien
  veranderd (via de pagina, Undo of een fix), dan toont de weergave een balk: "The question has
  changed since you started editing the XML", met *Apply mine* (vervangt die wijzigingen, één
  undo-stap) en *Reload XML* (gooit het concept weg). Samenvoegen in drie richtingen is bewust
  niet gekozen; het gebeurt zelden en de undo-stap maakt het herstelbaar.
- In de selectiedialoog blijft *Apply* bereikbaar met `aria-disabled` en een reden ("Fix 2 errors
  first"), net als de uitgeschakelde invoegingen van ADR 0019.

## Vraag 4 — Undo-geschiedenis

- **In de bewerker** heeft de buffer een eigen geschiedenis: die van CodeMirror (zie vraag 5).
  Ctrl+Z tijdens het typen draait het typen terug.
- **Apply is één paginastap**: `pageHost.replaceItem(docId, () => next, 'xml')`. Die stap omvat de
  body en de delen daarbuiten (`ItemPartsStep`). Ctrl+Z op de pagina draait de hele XML-wijziging
  in één keer terug, en Redo zet haar terug.
- **De kleinste vervanging.** `replaceItem` vervangt nu de hele inhoud van de body. Voor XML wordt
  dat het kleinste bereik: `Fragment.findDiffStart` / `findDiffEnd` tussen het oude en het nieuwe
  PM-document, met `closeHistory`. Zo blijven de selectie, de scrollpositie en de decoraties buiten
  de wijziging staan. Dit is ook voor de fixes van ADR 0052 een verbetering.
- **Na Apply** zet de bewerker zichzelf opnieuw op uit het model (`prettyXml` van het nieuwe
  model) en leegt hij de buffergeschiedenis. Een oude buffer-undo zou anders tekst maken die bij
  een ouder model hoort.
- **Routering van Undo en Redo**, en ook van Cut, Copy, Paste, Select All, Find en F8:
  - staat de focus in de buffer en heeft de buffer geschiedenis, dan gaat de opdracht naar de
    buffer;
  - anders naar de pagina.

  Na een Apply gaat Ctrl+Z in de XML-weergave dus naar de pagina-undo, en daarna toont de
  weergave het teruggedraaide model. Dit loopt via `bindCommands.ts`, zodat ook de menu-events van
  Tauri (zie vraag 6) dezelfde weg gaan.

## Vraag 5 — Toegankelijkheid en de bewerkercomponent

Opties voor de component:
- **`<textarea>`**:
  - de beste toegankelijkheid zonder moeite, nul afhankelijkheden;
  - geen kleuring, geen foutmarkering op de regel, geen inklappen;
  - regelnummers alleen via eigen code.
- **CodeMirror 6** (MIT, modulair, ±150 kB gz met lang-xml, lint en search):
  - contenteditable met aandacht voor schermlezers;
  - draait in Chromium, WebKit en Firefox, dus ook in WebView2, WKWebView en WebKitGTK;
  - de lint-API levert markering in de goot, onderstreping en F8.
- **Monaco** (MIT, 2–5 MB):
  - goede toegankelijkheid;
  - maar AMD-loader en web workers maken de inbouw in Vite en het custom protocol van Tauri
    lastig;
  - in WebKitGTK weinig beproefd.

**Keuze: CodeMirror 6.** Nieuwe afhankelijkheden in `packages/editor`, met vaste versies:
`@codemirror/state`, `view`, `commands`, `language`, `lang-xml`, `lint` en `search`. Het
inhoudsgebied van CodeMirror krijgt `aria-multiline` en `aria-label` "XML of <titel>". Daarnaast
geldt `lang="und"` (toegankelijkheidsreview stap 1).

Toetsenbord (WCAG 2.1.1, 2.1.2):
- **Geen toetsenbordval.** `indentWithTab` staat uit, dus Tab verplaatst de focus.
- Inspringen gaat met Ctrl+] en Ctrl+[ (de standaard van CodeMirror) en automatisch bij Enter.
- Ctrl/Cmd+Enter is Apply. Escape in de dialoog is Cancel, met de vraag "Discard changes?" als er
  een concept is.
- **F8 / Shift+F8** gaat naar de volgende of vorige fout in de buffer, net als op de pagina
  (ADR 0052 §3). Ctrl+G is "Go to line".

Regelfouten met regelnummer:
- **Posities uit de parser.** `parseXml(text, { positions: true })` geeft per element en per
  attribuut het begin en eind in de tekst.
- Een probleem uit `validate` of `checkSerializable` heeft een `location.path`. Die wordt via
  `resolvePath` op het concept omgezet naar een knoop, dan naar een positie, en zo naar regel en
  kolom.
- Elke melding begint met "Line 12, column 5:". De tekst is dezelfde als in de problemenlijst
  (`formatMessage` en `messageKey`, i18n).
- **De goot is `aria-hidden`.** Het regelnummer staat daarom ook in de tekst van de melding. De
  statusbalk toont "Line 12, column 5" van de cursor.
- **Lijst onder de bewerker**, met hetzelfde component als de problemenlijst. Enter springt naar
  de plek.
- Na een controle meldt een `aria-live="polite"`-gebied het aantal ("2 errors"), alleen als dat
  aantal verandert en dus niet bij elke toets.

Weergave:
- **Terugloop staat standaard aan** (`EditorView.lineWrapping`). Gebruikerstest #17: lange regels
  liepen het vak uit. Dit helpt ook bij reflow op 400 % (WCAG 1.4.10).
- **Kleuring** haalt een contrast van ten minste 4,5:1 in het lichte, het donkere en het
  hoog-contrastthema. In `forced-colors` hangt niets alleen aan kleur: fouten hebben een icoon en
  een eigen onderstreping.

Acceptatie:
- **Echte schermlezertest**: NVDA met Edge (WebView2), VoiceOver met WKWebView en Orca met
  WebKitGTK. Die gaat mee in de openstaande schermlezertest bij de opdrachtgever.
- Valt CodeMirror daar af, dan komt er een instelling "Plain text XML editor": een `<textarea>`
  met dezelfde kern en de foutenlijst, met de regel en kolom in de statusbalk.

## Vraag 6 — Web en Tauri

- **Alleen frontend.** Er is geen Rust-code nodig en geen nieuwe capability of fs-scope. Web en de
  drie webviews draaien dezelfde code.
- **Native menu-sneltoetsen** komen in Tauri binnen als menu-event en niet als keydown. Op macOS
  vangt het systeemmenu Cmd+Z, Cmd+F, Cmd+A, Cmd+X/C/V eerst af. Daarom de focusroutering van
  vraag 4 in `bindCommands.ts`. Zonder die routering doet Cmd+Z in de XML-weergave een pagina-undo,
  ook als de buffer nog getypte tekst heeft.
- **Klembord.** Knippen en plakken gaat via de contenteditable van de webview zelf. Er is geen
  clipboard-plugin nodig.
- **IME en dode toetsen.** De compositie van CodeMirror werkt in WebKit. De e2e draait in
  Chromium en WebKit; Playwright-WebKit staat het dichtst bij WKWebView en WebKitGTK.
- **Prestaties.**
  - Parsen en controleren gebeurt na 300 ms in de hoofdthread. Items zijn klein.
  - Boven 200 kB tekst gebeurt het in een Web Worker. `qti-model` gebruikt geen DOM en draait daar
    ongewijzigd.
  - Vite levert de worker als eigen bestand. Controleer `worker-src 'self'` in de CSP van
    `tauri.conf.json`.
- **Firefox en Safari (web)**: CodeMirror 6 wordt daar ondersteund. Het concept staat in de
  herstelopslag (IndexedDB), net als ander onopgeslagen werk.

## Bouwplan

| Stap | Eigenaar | Wat | Bestanden | Klaar als |
|---|---|---|---|---|
| 1 | model-dev | `prettyXml` zonder DOM en `unprettyXml`; `parseXml(src, { positions })`; `parseXmlFragment(text, scope)`; `reconcile(old, next)` | `packages/qti-model/src/xml/pretty.ts`, `parse.ts`, `reconcile.ts`, export via `index.ts` | corpustest: voor elk voorbeeld (1EdTech + `validation-baseline`) geeft `reconcile(doc, unpretty(parse(pretty(serialize(doc)))))` `doc` zelf terug, en zijn de Save-bytes gelijk; eigenschapstest: in `mixed`-elementen en in `xml:space="preserve"` verandert nooit witruimte; positietest |
| 2 | model-validatie | `checkXmlEdit(current, text, { target?: ModelPath, baseline })` → `{ doc?, problems: XmlEditProblem[] }` met `line`, `column`, `severity` en `blocking`; blokkerend zijn een parsefout, een nieuwe `XSD`-fout, een veranderde root en een fragment dat niet in de ouder past; berichtsleutels `xmlEdit.*` | `packages/qti-model/src/validation/xml-edit.ts`, `messages.en.ts` | tests per rij van de tabel van vraag 3, ook met geërfde ongeldigheid (ADR 0013-aanvulling) en het hernoemen van een identifier |
| 3 | frontend-editor | `XmlEditor` (CodeMirror 6: lint-bron uit stap 2, keymap, i18n, `lang="und"`); `XmlView` bewerkbaar met een conceptstore per document en herstelopslag; Apply via `replaceItem` met het kleinste bereik; focusroutering van Undo, Redo, klembord, Find en F8; statusbalk en sluitvraag | `packages/editor/src/xml/`, `apps/web/src/shell/OtherViews.tsx`, `pageHost.ts`, `bindCommands.ts`, `menus.ts`, locales | e2e in Chromium en WebKit: fout getypt → melding met regel, F8, Apply geblokkeerd; gerepareerd → Apply → pagina bijgewerkt → Ctrl+Z op de pagina draait alles terug; Apply zonder wijziging laat het document "niet gewijzigd"; axe zonder bevindingen |
| 4 | frontend-editor | *Edit › Edit XML of selection…* terug in het menu; dialoog; doel bepalen van PM-selectie naar `ModelPath` | `apps/web/src/shell/xml/EditXmlDialog.tsx`, `menus.ts` | e2e: attribuut van een interactie wijzigen; `opaque`-node bewerken; fragment dat niet past → geblokkeerd met reden |
| 5 | conformance-tester | conformiteitstests: no-op round-trip op het corpus; na Apply geldig in Xerces (`xmllint-runner`); geërfde ongeldigheid blijft byte-gelijk | `packages/conformance/src/xml-edit.test.ts` | groen, met verwijzing naar conf§4.2 en ADR 0013 |
| 6 | frontend-editor met toegankelijkheid | toetsenbordtest (geen val, Tab eruit), live-gebied, contrast van de kleuring; daarna de echte schermlezertest | e2e `xml-edit.spec.ts` (2.1.1, 2.1.2, 1.4.10, 4.1.3) en `a11y-sweep.spec.ts` (1.4.3, axe op de XML-weergave in licht en donker) | WCAG 2.1.1, 2.1.2, 1.4.3, 1.4.10 en 4.1.3 aangetoond |
| 7 | frontend-editor | dezelfde kern voor gedeelde tekst, toets en sectie (aanvulling 2026-12-25); niet voor het manifest (dat is pakketniveau, ADR 0051) | `apps/web/src/shell/xml/source.ts` | `xml/otherDocs.test.tsx` |

Stap 1 en 2 kunnen tegelijk; 2 heeft `positions` uit 1 nodig, en die API komt eerst. Stap 3 heeft 1
en 2 nodig, stap 4 heeft 3 nodig, en 5 kan beginnen na 1 en 2.

## Gevolgen en risico's
- **ADR 0012 §3** verandert: "XML (alleen-lezen)" wordt "XML (bewerkbaar, ADR 0059)".
- **De visie §2 blijft gelden.** Wat de auteur alleen via XML kan, blijft een UI-gat in de
  dekkingsmatrix.
- **Risico: toegankelijkheid van CodeMirror in WebKitGTK met Orca en in WKWebView met VoiceOver.**
  Nog niet aangetoond. De terugvaloptie is de textarea-instelling uit vraag 5.
- **Risico: menu-sneltoetsen in Tauri op macOS.** Zonder focusroutering gaan Undo en Find naar de
  verkeerde plek. Die routering hoort bij stap 3 en wordt getest in een desktop-smoketest.
- **Risico: een fout in `unprettyXml`** zou stil witruimte in gemengde inhoud veranderen, en dus de
  tekst van de vraag. Daarom de eigenschapstest in stap 1, als voorwaarde voor stap 3.
- **Risico: conflict tussen concept en model.** Dat is opgevangen met de balk; het is één
  undo-stap en dus herstelbaar.
- **Risico: CSP en de worker in Tauri** (alleen boven 200 kB). Te controleren in stap 3.
- **Bundel:** +±150 kB gz, lui geladen bij de eerste keer XML-weergave of de dialoog.
- **Licentie:** CodeMirror 6 is MIT en past bij ADR 0003.

## Aanvulling 1 (2026-12-19) — Onder welke sleutel een concept bewaard blijft

**Aanleiding.** In de desktop-rooktest werd een concept in een opgeslagen pakket na een crash niet
meer aangeboden. De sleutel was `<storage-id>:<docId>`, en de storage-id is bij elke keer openen
nieuw. Het concept bleef dus op schijf staan zonder dat iets het nog vond. Dat geldt ook op het web.

**Besluit.**
- De sleutel is `t:<targetRef>:<docId>` zodra het pakket ergens is opgeslagen. `targetRef` staat nu
  op `StorageDocument` en blijft gelijk als hetzelfde bestand opnieuw wordt geopend: op de desktop
  het pad, in de browser de id van de handle.
- Daarvóór is de sleutel `r:<storage-id>:<docId>`. Een herstelkopie wordt onder dezelfde id
  hersteld, dus ook dan wordt het concept gevonden. Zonder storage is de sleutel `n:<docId>`.
- Na de eerste opslag verhuist een concept naar de nieuwe sleutel.
- Bij het zoeken geldt eerst `t:`, dan `r:`, dan de oude vorm zonder voorvoegsel.
- **Opruimen.** Bij de start en bij het openen van een pakket verdwijnen de concepten die niemand
  meer kan vinden:
  - `n:`;
  - `r:` en de oude vorm zonder herstelkopie;
  - `t:` ouder dan 30 dagen.

  Concepten van dit venster blijven altijd staan. Wie een herstelkopie weggooit, gooit ook de
  concepten ervan weg.

**Bestandsnaam op de desktop.** Een concept staat in `recovery-drafts/<sha256 van de sleutel>.json`.
De sleutel zelf staat in het bestand. Met de oude naam (de sleutel in hex, drie tekens per teken)
werd de naam met een `t:`-sleutel al bij een kort pad langer dan 255 bytes, en ging het schrijven
stil mis. Gevonden in de tweede desktop-rooktest. Bestanden met de oude naam worden nog gelezen en
verwijderd.

**Bewust niet.** Kan een herstelkopie haar doel na een herstart niet meer bereiken (geen rechten op
het pad), dan zoekt de app het `t:`-concept niet via de `targetRef` uit de kopie. Dat komt zelden
voor, en het concept blijft dan 30 dagen bewaard.

**Tussenstanden in een herstelkopie.** `RecoverySnapshot.intermediates` (ADR 0013) levert de app
niet aan. Het veld is altijd leeg en bij herstel gaat er langs die weg niets verloren. Concepten
lopen via het eigen kanaal hierboven. Bij het nakijken bleek wel dat een herstelkopie alleen het
document bevatte dat als laatste aan het pakket was gekoppeld. Niet-opgeslagen wijzigingen in een
ander tabblad van hetzelfde pakket gingen bij een crash verloren. De kopie neemt nu elke open vraag
van het pakket mee, zoals Export for delivery dat al deed.

## Aanvulling 2026-12-25: gedeelde tekst, toets en sectie

XML bewerken werkt ook buiten een vraag (info§4.3 gedeelde tekst, info§7 toets en sectie).

- **Waar.** *Edit › Edit XML of selection…* en *View › XML* openen de dialoog. Een toets en een
  gedeelde tekst krijgen geen eigen XML-weergave: hun tab blijft wat hij is, er is geen concept om
  te bewaren. *View › XML* geeft het hele document; *Edit XML of selection* op een toets geeft de
  geselecteerde rij (deel, sectie, verwijzing), op de wortelrij de hele toets. In een
  sectiebestand is de wortel de sectie zelf, niet de omhulling van de editor.
- **Controle.** Dezelfde `checkXmlEdit` met de XSD-tabellen. De basislijn is het document zoals
  het bij het openen van de dialoog is: wat al ongeldig was, blokkeert niet.
- **Eén undo-stap.** Toets: één `commit` in de geschiedenis van de toets. Gedeelde tekst: één
  stap van haar pagina met een journaalmarkering (ADR 0062 §2c), zodat Ctrl+Z ook het bestand
  (titel, taal en wat niet in de tekst staat) terugzet.

## Aanvulling 2026-12-26: *Show in XML view* bij een pakketmelding

**Context.** Een regel van "Not right yet" op de pakbon had geen knop naar de XML. In de
Problems-lijst van een toets (`TestProblems`) en in de kantlijn van een vraag is die knop er wel.
De lead vroeg om die knop bij de pakketmeldingen (PKG-03, PKG-05). Daarbij spelen twee dingen.
Een pakketregel meldt soms in het manifest en soms in een vraag of toets. Bij PKG-03 hangt de
melding van een ontbrekende dependency aan het `img` van de vraag, maar die van een
`identifierref` naar niets hangt aan het manifest. Beide staan op de pakbon onder dezelfde
vraag. Verder kent de XML-check van de view (`checkXmlEdit`) de pakketregels niet: hij vindt de
plek dus niet in zijn eigen lijst.

**Opties.**

1. De knop in `PackageProblemsNote` (het Problems-paneel bij de pakbon), met een eigen lijst van
   de meldingen.
2. De knop op de regel zelf in "Not right yet".
3. Ook het manifest een XML-view geven.

**Keuze: 2.**

- De meldingen staan al in "Not right yet". Een tweede lijst in het paneel zou dezelfde
  meldingen herhalen. `PackageProblemsNote` blijft daarom het aantal en de knop naar de pakbon.
- Een regel krijgt de knop alleen als de melding in een vraag, toets of gedeelde tekst zit. Dat
  zegt `Attention.inXmlOf`, dat uit `CheckupProblem.documentPath` komt; bij het manifest is het
  leeg. Het manifest krijgt geen XML-view: rij 7 hierboven blijft staan (pakketniveau, ADR 0051).
- De knop opent het bestand en zet de cursor op het element of attribuut. Daarvoor krijgt
  `checkXmlEdit` de optie `locate` (een `ModelPath`) en geeft het `located` terug. Dat is
  dezelfde plaatsbepaling die de check voor zijn eigen problemen gebruikt.
- PKG-05 (een onveilig pad, een tweede manifest) gaat over bestanden die niet zijn ingelezen.
  Daar is geen XML, dus ook geen knop. PKG-05 `doctype` zit in een vraag en krijgt de knop wel.

**Getest.**
- `apps/web/src/shell/package/showInXml.test.tsx`: een melding in een vraag heeft de knop, een
  melding in het manifest niet.
- `packages/qti-model/test/validation/xml-edit.test.ts`: `locate` op een attribuut, op een
  element en op een plek die er niet is.
- `apps/web/e2e/package-list.spec.ts`: een klik opent q3 in de XML-view, met de cursor op de
  regel met het plaatje.
