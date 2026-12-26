# 0046 — Toets-samensteller (ontwerpstap 8)

Datum: 2026-12-04 · Status: besloten (team, op advies van de jury); aanvulling bp 5 besloten door de lead 2026-12-05; correctie bp 3 (printed variable in de tekst) door de lead 2026-12-05; aanvulling standaard toetsscore door de lead 2026-12-12

Audit 2026-12-26 (66da0455): deels vervangen: de sneltoets van *Show settings* is Alt+Shift+S (ADR 0052, aanvulling 2026-12-19). Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Drie varianten, blind beoordeeld met spec-oordeel in Chromium en WebKit
(`docs/ontwerpen/08-toets-samensteller/jury.md`): A "The test as an outline" 67/75, B "De toets als
overzicht" 58, C "Het draaiboek" 53. C telde overgeslagen vragen niet mee in het maximum (in strijd
met ADR 0036); B schreef `SCORE_<S>` zonder NULL-guard en gewicht en bood EXIT_SECTION aan op een
sectie direct in het part (TEST-02).

## Keuze
Variant A: de toets als **overzicht** (treegrid zoals de overzichtsweergave van Word) met parts,
secties en items en kolommen voor selectie, pogingen, tijd en punten; geërfde waarden grijs met hun
bron ("from section A"), in Properties "Same as above"; sprongen en voorwaarden als eigen regels in
het overzicht (zin, formule, wat ze overslaan); bladen Outline · Test score · Rules (werkmap van ADR
0034, outcome processing bewerkbaar); Try the test met één kandidaat en een seed via
`createTestSession`. Volgt ADR 0036 en 0037 exact.

Overnemen uit B: *Show settings* (Alt+Shift+S; eerst Ctrl+Shift+8, gewijzigd in
ADR 0052 aanvulling C), Alt+Shift+1 voor alleen de koppen, de uitslag van
een doorloop op de regels.
Overnemen uit C: afnamekolommen in het overzicht (optioneel, uit dezelfde `createTestSession`), een
kolom per afname op het Rules-blad, "Add the next n unused questions".

## Herstellen in A
1. Het doel van een sprong in gewone taal ("skip Section B").
2. De kolom "in words" op Rules in gewone zinnen, geen attribuutnamen.
3. Toegankelijke naam gelijk aan het zichtbare label ("At least", WCAG 2.5.3).
4. Een bereik kiezen in het pakket met Shift+↓.

## Beslispunten
1. **Eén verloop** voor editor en preview: altijd `createTestSession`, geen eigen simulatie.
2. **Sprong op de bron** ("after Section A, if … skip Section B"); *Only if…* blijft de
   pre-condition op het doel.
3. **Sectiescore:** de standaardvorm van ADR 0037 §2, met hetzelfde gewicht als de toetsscore.
4. **Afnamekolommen** standaard uit, met één klik aan.
5. **Dekking (dekkingsaudit):** `qti-outcome-processing-fragment` en `xi:include` in een toets worden
   bewerkbaar zoals in stap 4 (groep met een naam; gedeeld fragment), niet vergrendeld. Wat in A
   alleen geschetst is — rubric blocks en stylesheets op toetsniveau, adaptive selection en
   section-ref, test feedback *during* en op een part, eigen declaraties op toetsniveau — wordt bij de
   bouw uitgewerkt op de plek die `kaart.md` aanwijst (onder *More at this level*).

## Gevolgen
- Bouw na stap 6 in `packages/editor`/`apps/web`; toetspreview (stap 11) gebruikt hetzelfde verloop.

## Aanvulling 2026-12-05: plekken voor wat in A alleen geschetst was (bp 5)

### Besluit (lead, 2026-12-05)
Per onderdeel de plek, uitgaande van `docs/ontwerpen/08-toets-samensteller/variant-a/kaart.md` (§1, §2,
§6, §8). De afstemming met ontwerper-b (bouwt de Outline) staat onder elk punt. Voor alle punten geldt:
wat de editor alleen-lezen of "not simulated" toont, krijgt in Properties een zin die zegt waarom.

**1. Adaptive selection** (`qti-adaptive-selection` met `qti-adaptive-engine-ref`, `-settings-ref`,
`qti-usagedata-ref`, `qti-metadata-ref`; info§5.3, info§7.3).
- Spec:
  - de container levert gegevens aan een externe CAT-engine (IMS CAT 1.0), die bepaalt welke items
    volgen;
  - engine-ref is verplicht [1], de andere drie zijn optioneel [0..1], elk met `identifier` en `href`;
  - in een sectie is het in de XSD een keuze: óf adaptive selection, óf `qti-selection`/`qti-ordering`;
  - info§5.3: "implementation issues … MUST be addressed to ensure consistent behavior with other QTI
    features such as Selection, Ordering, Branching".
- Plek: Properties van een sectie › *Selection and order*, een keuzelijst met drie waarden:
  - *All*;
  - *Choose n of m*;
  - *Chosen by an adaptive engine*. Daarbij vervallen *Choose n* en *Shuffle* (XSD-keuze). In hetzelfde
    blok komen vier rijen: *Engine* (verplicht), *Settings*, *Usage data* en *Metadata*. Elke rij heeft
    *File…* (een bestand uit het pakket, of importeren) en een identifier die de editor uit de
    bestandsnaam voorstelt.
- Outline: in de kolom *Selection and order* staat "adaptive engine".
- Try the test:
  - createTestSession meldt `rp.adaptive-selection-unsupported` en neemt geen items uit de sectie op;
  - Try the test toont die melding ("not simulated", ADR 0015) en slaat de sectie over;
  - de kolom Points en MAXSCORE kennen de sectie dus niet. Daar staat "—" met "chosen during the test".
    De spec laat open hoe een maximum over een adaptieve sectie bepaald wordt; dat hoort bij de engine.
- Sprongen: een sprong náár of over een adaptieve sectie blijft kiesbaar; de spec verbiedt dat niet.
  Properties zegt dat de engine bepaalt wat er in de sectie gebeurt. De spec eist alleen dat de
  implementatie de samenhang "addresses", niet hoe.
- Bestanden:
  - de engine-, settings- en metadata-bestanden worden een `file` van de toets-resource (ADR 0015,
    punt 10 "Media als file of als eigen resource");
  - usage data krijgt het resourcetype `qtiusagedata/xml` volgens de XSD (ADR 0015, punt 10).
- Afstemming ontwerper-b: past zo.

**2. Section-ref** (`qti-assessment-section-ref`, `identifier`, `href`; info§7.5).
- Spec:
  - verwijst naar een XML-document met één `qti-assessment-section` als root (resourcetype
    `imsqti_section_xmlv3p0`, impl§6.2.8);
  - het geheel gedraagt zich als dezelfde toets met de sectie erin ("facade");
  - branch rules mogen naar de ref springen, niet naar secties daarbinnen ("treat referred sections as
    leaf nodes");
  - hetzelfde bestand mag vaker gebruikt worden, met een eigen identifier per ref (TEST-04, TEST-07).
- Plek:
  - Test › *Insert section from file…*: een sectiebestand uit het pakket, of importeren;
  - in de Outline een rij "Section file: <titel uit het bestand>" met een eigen soortlabel;
  - opengeklapt zijn de kinderen alleen-lezen rijen. Verplaatsen, Delete en Insert geven daar een
    melding;
  - geërfde instellingen (bijv. item-session-control van het part) staan grijs met hun bron, volgens de
    facade-regel;
  - Properties: *Identifier* en *File* zijn bewerkbaar, de rest is alleen-lezen. *Copy into this test*
    vervangt de ref door een gewone sectie, met nieuwe identifiers bij een botsing (TEST-04/07); het
    bestand blijft.
- Sprongdoelen: in de dialoog is de ref één doel en de secties erbinnen staan er niet in. `jumpTargets`
  in het model (model-dev) moet dat net zo doen.
- Verloop: createTestSession lost refs op via `options.sections`, die de app uit het pakket meegeeft.
- Opslaan: het pakket krijgt een dependency van de toets op de sectie-resource (ADR 0051, model).
- Afstemming ontwerper-b: past.

**3. Rubric block op toets, part en sectie, en stylesheet op toetsniveau** (`qti-rubric-block` van type
TestRubricBlockDType, info§5.160; `qti-stylesheet`, info§7.36).
- Spec:
  - `view` is verplicht: een lijst uit author, candidate, proctor, scorer, testConstructor en tutor;
  - `use` is optioneel: instructions, scoring, navigation of `ext:…`. Op itemniveau is `use` wél
    verplicht;
  - inhoud: `qti-stylesheet*`, `qti-content-body`, `qti-catalog-info?`, `qti-printed-variable?`. De
    printed variable is hier één los kind ná de tekst, niet in de tekst;
  - **Correctie (lead, 2026-12-05)** op de vorige regel: die was te stellig. Naast het losse kind ná
    de tekst mag `qti-printed-variable` ook ín de tekst staan, binnen een `<p>`, `<span>` of ander
    HTML-element (HTMLTextDType/DivDType; voorbeeld impl§4.8.4 "Your score is …"). Alleen direct in
    `qti-content-body` mag hij niet (TestRubricBlockContentBodyDType; daarop doelt info§5.161). Besluit:
    de rubric-pagina en test feedback staan een printed variable in de tekst toe, met een keuzelijst
    van de toets-outcomes. Een alinea met een printed variable wordt altijd als expliciete `<p>`
    geschreven;
  - rubric blocks mogen niet genest worden;
  - de plaats in de XSD-volgorde: bij de toets na `qti-stylesheet` en vóór de parts; bij een part of
    sectie na tijd en selectie, vóór de kinderen.
- Plek:
  - Test › Insert › *Instructions…* op het geselecteerde niveau;
  - in de Outline een rij "Instructions" bovenaan dat niveau, met als titel de eerste regel tekst en
    "For: …" in de instellingenkolom;
  - Properties: *For* (view, meerdere vinkjes, minstens één), *Use* (keuzelijst, mag leeg), *Show a test
    value after the text* (de printed variable: keuzelijst van toets-outcomes, formaat zoals stap 2,
    ADR 0035), *Style sheets…* en Accessibility (catalog, stap 7).
- De tekst bewerken in een **eigen documenttab**, zoals een gedeelde tekst (ADR 0050):
  - Enter op de rij opent de rubric als pagina met het documentvlak van stap 2, met een schema zonder
    interacties (de content-body van een toetsrubric kent ze niet);
  - Ctrl+W of de tab sluiten brengt je terug op de rij.
- Stylesheet op de toets: Test › *Style sheets…* (href, type, media, title) als dialoog, zoals Format ›
  *Item stylesheets…* (ADR 0019). Properties van de toetsrij toont "Style sheets: n".
- Afstemming ontwerper-b: rij en documenttab komen van ontwerper-b. Een dialoog of het zijpaneel is te
  smal voor opgemaakte tekst.

**4. Test feedback "during" en op een part** (`qti-test-feedback`, info§5.157).
- Spec:
  - `access` is atEnd of during: "directly following outcome processing (during the test) or at the end
    of the qti-test-part or qti-assessment-test";
  - de feedback staat in `qti-assessment-test` of in `qti-test-part`;
  - `outcome-identifier` wijst naar een outcome met base-type identifier, single of multiple;
  - `show-hide` werkt zoals bij feedback block.
- Plek: blad Test score › tabel *Feedback* met de kolommen:
  - *When*: At the end / After each answer;
  - *For*: The test / Part n;
  - *Show or hide*: zoals stap 5, ADR 0042;
  - *Title*;
  - de drempel of eigen voorwaarde.
- De inhoud bewerken in dezelfde documenttab als bij 3, zonder interacties (TestFeedbackFlowContentBody),
  net als modal feedback (ADR 0042).
- In de Outline staat alleen een rij "Feedback (n)" onder de toets of het part. Enter gaat naar Test
  score.
- Bij de standaard Test score schrijft de editor de regel die de outcome zet (ADR 0046 §6). Met *Edit
  rules myself* kiest de auteur de outcome.
- Simultaneous part:
  - de spec zegt: "response processing cannot take place until the testPart is complete … feedback
    cannot be seen during the test" (info§5.159.5);
  - daarom biedt *When* bij feedback op een simultaneous part *After each answer* niet aan, met die
    zin als uitleg. Op toetsniveau blijft de keuze bestaan: bij meer parts kan outcome processing tussen
    de parts lopen (spec-correctie bij het schrijven van TEST-09, 2026-12-05);
  - gelezen `access="during"` in zo'n part blijft staan, met een waarschuwing: TEST-09
    variant `during-feedback` in de regelcatalogus.
- Afstemming ontwerper-b: past op Test score, niet in de Outline.

**5. Eigen declaraties op toetsniveau** (`qti-outcome-declaration`, `qti-context-declaration` in
`qti-assessment-test`; info§4.5, info§5.34).
- Plek: blad Rules › *Variables*, hetzelfde onderdeel als *Variables* in de scoring-editor
  (ADR 0034 §1), met alle attributen van de outcome-declaratie:
  - interpretation, long-interpretation;
  - normal-min/-max, mastery-value;
  - view, external-scored, variable-identifier-ref;
  - interpolation table.

  `qti-match-table` blijft de uitzondering van ADR 0014.
- Variabelen die de editor zelf maakt (SCORE, MAXSCORE, PERCENT, `SCORE_<sectie>`, FEEDBACK), staan in
  dezelfde lijst met "written by the editor".
- In de Outline geen rijen. Properties van de toetsrij toont "Variables: n — Edit on Rules".
- Afstemming ontwerper-b: akkoord.

## Aanvulling 2026-12-05: tekst van instructies en test feedback bewerken

Punt 3 en 4 hierboven noemen een "eigen documenttab". Besluit (lead): de tekst wordt bewerkt
**binnen de testtab**, zoals een gedeelde tekst in ADR 0050 ook ter plekke bewerkt wordt.
- Enter op de rij *Instructions* of *Feedback* vervangt het blad door het documentvlak van stap 2, met
  een kop ("Text of Instructions — Section A") en *Back to the outline* (Esc).
- Interacties staan in Insert uitgeschakeld en gemarkeerd, met de reden; plakken met een interactie
  erin zegt hetzelfde (TestRubricBlock en TestFeedbackFlowContentBody kennen geen interacties).
- Zolang het vlak open is, heeft het een eigen undo. Esc schrijft terug als één undo-stap van de toets
  en zet de focus op de rij. Ctrl+W sluit de hele testtab met de gewone vraag om op te slaan.
- Reden: een echte shelltab zou een nieuw soort document vragen in opslaan, sluiten, undo, recovery en
  focus van de shell, terwijl de tekst altijd bij één toets hoort.

### Aanvulling 2026-12-11 (3c-2): Esc in het vlak, en de feedbacktekst

Gebouwd in 3c-2; besluit lead op voorstel van ontwerper-b.
- Esc in het vlak volgt de regel van de pagina (stap 2): in de tekst selecteert Esc het blok rond de
  cursor, en Esc op een geselecteerd blok gaat terug naar het overzicht (de rij, of Test score bij
  feedback). Kortom: Esc, Esc gaat terug. Esc buiten de pagina (op de kop of de knop) gaat direct
  terug. Enter brengt van een geselecteerd blok terug in de tekst. Reden: één Esc die altijd sluit,
  zou de blokselectie van de pagina onbereikbaar maken.
- Elke wijziging wordt meteen teruggeschreven onder één change key, zodat één opening één undo-stap
  van de toets is en Opslaan altijd de actuele tekst ziet.
- De tekst van feedback opent met *Text…* per rij in de tabel *Feedback* op Test score (de rij
  "Feedback (n)" in de Outline gaat daar nog steeds heen); instructies ook met *Edit text…* in
  Properties.
- Dezelfde regel geldt voor een gedeelde tekst die vanuit de vraag bewerkt wordt (ADR 0050 stap 3).

## Aanvulling 2026-12-12: een nieuwe toets telt meteen

Besluit van de lead, op voorstel van ontwerper-a (doorloop "punten geven",
`docs/ontwerpen/samenhang-2026-12-12/doorloop-punten.md` punt 4.5).

- Een nieuwe toets krijgt meteen de standaard toetsscore "Sum of the item scores" (§6, `rp.writeTestScore`):
  - SCORE wordt de som van de SCORE van de items;
  - MAXSCORE wordt de som van hun maximum (`qti-outcome-maximum`);
  - geen gewichten, categorieën of feedback.

  Dat geldt voor een toets vanaf Start en via File › New.
- Het Test score-blad toont die keuze dan al aangevinkt. De docent kan overstappen naar
  "Percentage of the maximum" of naar *Edit rules myself…*.
- Een geopende of geïmporteerde toets blijft zoals hij is (byte-gelijk). Zonder regels houdt hij de
  tekst "The test has no score yet".
- Reden: wie punten op de items zet, verwacht een totaal, net als de somregel onder een tabel in Word.
  Zonder die regels gaf Try the test geen score en wist de docent niet waarom.
- Gevolg: heeft een item geen maximum, dan is MAXSCORE NULL (info§2.11.2.7). Het blad toont dat
  als "unknown".

## Aanvulling 2026-12-19: de werkbalk van de outline (properties-opbouw.md §4, rij Toetsoutline)

Besluit lead (opdracht 2026-12-19), ontwerp model-pakket. De 13 omkaderde knoppen in vier rijen
(`apps/web/src/shell/test/TestView.tsx`, `qe-to-bar`) worden één werkbalk zoals die van het vel
(`packages/ui/src/components/Toolbar.tsx`: `ToolBar`, `ToolButton`, `ToolSeparator`), met een
overloopmenu. Wat de knoppen doen, de sneltoetsen en de commando-id's veranderen niet; alleen vorm,
volgorde en gedrag bij gebrek aan ruimte. Het volgt `docs/specs/properties-opbouw.md` §3 en
woordenlijst V2 tot en met V7.

**Groepen** (met een `ToolSeparator` ertussen, altijd in deze volgorde; naam van de werkbalk blijft
`testView.toolbar`, "Outline"):
1. **Add:** Add test part · Add section · Add items… · Insert from file… (de naam die woordenlijst d
   vastlegt; V2 omdat de plek de geselecteerde rij is).
2. **Move:** Move up · Move down · Into section above · Out of section · Delete. Het tooltip noemt
   de sneltoets (Alt+Shift+pijlen, Delete).
3. **Rules:** Jump after this… · Only show this if… · Add instructions · Style sheets…
4. **View:** *Show* (nu een select; wordt een menuknop "Show" met twee keuzerondjes *Everything* en
   *Parts and sections only*, Alt+Shift+A en Alt+Shift+1) · *Show settings* (schakelknop,
   `aria-pressed`, Alt+Shift+S).
Elke knop heeft tekst (richtlijn §12: een knop met een tekstlabel krijgt een rand) en houdt zijn
`data-test-action` en een control-id; icoon mag, nooit in plaats van het woord (V3).

**Toetsenbord:** één tabstop voor de werkbalk, pijltjes Links/Rechts lopen erlangs (zoals de
vel-werkbalk), Home/End naar de eerste en laatste knop. Een uitgeschakelde knop blijft bereikbaar met
de pijltjes en noemt waarom in zijn tooltip/beschrijving (bestaande reden bij de insertregels).

**Overloop:** past de werkbalk niet, dan gaan hele knoppen, van rechts naar links, naar een knop *More
actions* (⋯, `hasMenu`) aan het eind; zij staan er in dezelfde volgorde, met dezelfde uitgeschakelde
staat en sneltoets. Volgorde van wijken: View, dan Rules, dan Into/Out of section. **Add en Delete
wijken nooit.** *More actions* is een laatste stop van de werkbalk; Esc sluit hem en geeft de focus
terug. Alles wat in de overloop staat is ook te bereiken met het rijmenu en de sneltoetsen, de overloop
is nergens de enige weg.

**§3 toegepast op de outline:**
- *Add…* met beletselteken opent een dialoog (Add items…, Insert from file…); Add test part en Add
  section voegen direct toe. Na het toevoegen staat de focus op de nieuwe rij en een melding zegt
  "<Ding> added." (nu: de bestaande melding per bewerking).
- *Delete* zonder bevestiging; melding "<Ding> deleted. Ctrl+Z restores it."; de focus gaat naar de
  volgende rij, anders de vorige, anders naar Add test part. Raakt het verwijderen andere documenten,
  dan staat er een dialoog; een outline-rij raakt alleen dit document (een section ref of include laat
  het bestand staan), dus daar volgt er geen dialoog. De bestaande weigeringen blijven (laatste part,
  laatste sectie).
- **Rijmenu** (rechtsklik, Shift+F10, ook op het "⋯" van een rij): Edit/Open · soortspecifiek (Jump
  after this…, Only show this if…, Add instructions) · Move up · Move down · Delete · Properties ·
  Accessibility. Soortspecifiek staat tussen Edit en Move (§3.6).
- Verplaatsen blijft Alt+Shift+↑/↓ (ook in het Edit-menu, §3.7); Alt+Shift+←/→ voor Out of / Into section.

**Niet veranderd:** de bladen Outline · Test score · Rules en hun sneltoetsen (Ctrl+PageDown/Up), de
rijen en kolommen, Try the test (gaat naar Preview, woordenlijst W4).

**Tests** (eerst rood): unit op de volgorde en groepen van de werkbalk (naam, volgorde, welke knoppen
nooit wijken); e2e in een eigen bestand `test-outline-toolbar.spec.ts`: één tabstop en pijltjes, een
smal paneel zet View en Rules in *More actions* met dezelfde werking, Delete meldt en zet de focus
volgens §3, het rijmenu heeft de vaste volgorde; axe schoon in Chromium en WebKit. `test-outline.spec.ts`
selecteert knoppen via hun naam (`data-test-action`) en blijft werken zolang die namen blijven; wijzigt
een naam door woordenlijst d, dan past de eigenaar van die wijziging die test aan.
