# 0052 — Preview en validatie (ontwerpstap 11)

Datum: 2026-12-05 · Status: besloten (team, op advies van de jury); aangevuld 2026-12-05 (extra tijd, lege score)

Audit 2026-12-26 (66da0455): geldt en is gebouwd; de player is nu Citolab 10.0.0-next.106, de verwijzingen naar 9.6.2 en de issues zijn historisch (zie de audit). Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Drie varianten, blind beoordeeld met spec-oordeel in Chromium en WebKit
(`docs/ontwerpen/11-preview-validatie/jury.md`): C "The margin" 69/75, B "Print Preview and the
spelling check" 54, A "Try it like a student, with the receipt beside it" 51. C volgt de spec en de
besluiten het nauwst (`show-feedback`, `lockedTemplateValues`, `checkResponses`) en heeft het beste
toetsenbordpad door de problemen; axe 0 in beide engines. B bouwde als enige de echte player in, maar
Enter op een melding gaf een TypeError met focusverlies. A verborg feedback tijdens de pogingen (C1) en
schreef bij 30 meldingen een item dat Xerces afkeurt (IDREF).

## Keuze
Variant C: **de kantlijn**. *Try it* (F5 heen en terug, Shift+F5 *Start again*) zet de vraag in het
midden met *What happened* in de kantlijn ernaast en *Properties of this sitting* rechts; bovenaan
een zin "You try this as [a student] with [1 attempt] …". Problemen staan als kaartjes in de kantlijn
naast de plek; F8 loopt door de errors, Tab naar de oplossing, Enter, en door naar de volgende.
*Checkup* toont het pakket per soort ("15 places in 10 questions") of per vraag.

Overnemen uit B:
- de inbouw van de **echte player** (`qti-components`, ADR 0001): events voor end attempt,
  `validate(true)` voor de eigen melding van de player, de regel "This is one player: Citolab
  qti-components 9.6.2";
- de FB-01-uitleg met de oorzaak ("When rule 1 runs, SCORE has no score yet …") en *Move rule 1 after
  rule 2*, naast *Show it when FEEDBACK is …*;
- *Show hidden* (¶, Ctrl+Shift+8): verborgen feedback gestippeld, zoals verborgen tekst in Word;
- *Try every question now* in de Checkup, in stukken, zodat de pagina bedienbaar blijft;
- de voorbeeldkandidaten bij de scoring ("right answer, no answer, “Spider” …").

Overnemen uit A:
- "The voice reads" als genummerde lijst in voorleesvolgorde, met "is read as" en "skipped";
- het glossariumwoord als knop die de definitie openklapt;
- de melding voor de student als `role=alert`;
- *Remove all n broken links* voor CAT-01.

## Herstellen in C
1. De echte player in plaats van de stand-in (zoals B en de bouw van ontwerper-c al doen).
   - *Players can differ* bij elk scoreverschil, ook NULL tegenover 0, samen met PREV-02 (aanvulling
     ADR 0018).
   - Niet bij `completionStatus` van een niet-adaptief item (aanvulling ADR 0033, punt 3).
   - Bij een adaptief item telt een verschil in `completed` wél, omdat dat de sessie sluit
     (`info§2.2.2.3`; aanvulling ADR 0033, punt 4). Dan wel *Players can differ*.
   - De preview vangt een fout van de player op, zoals de TypeError van `qti-components` 9.6.2 op
     QTI_CONTEXT (`citolab-issues.md`, issue 1). Ze toont de fout in de kantlijn ("The player stopped:
     …") en blijft zelf bedienbaar. De score van onze engine blijft staan. De spec eist dat QTI_CONTEXT
     geen "null pointer exception" geeft (`info§2.2.2.1`), dus dit is een fout van de player, geen
     verschil tussen players.
2. PNP via `readAs`, met de weergave op de plek in de tekst.
3. Volgorde van de oplossingen: de fix die bij het antwoordtype past eerst (MINMAX-01: "At least 1" bij
   een single response). Een fix die een nieuwe error maakt (BIND-03), staat nooit vooraan.
4. Een voorbeeld met een XSD-fout (laag 1) bij de voorbeelden, en de IDREF-controle uit punt 4 van het
   spec-oordeel (`checkSerializable`, `dangling-idref`).
   - De kantlijn en de Checkup tonen één melding per oorzaak, via `mergeProblems`
     (`packages/qti-model/src/validation/batch.ts`). Een hangende verwijzing of dubbel id die IDREF-01
     of CAT-01 al meldt (met fix), komt niet nog eens als `XSD.dangling-idref`/`XSD.duplicate-id`.
   - De XSD-problemen blijven de bewaking van de export.
5. Na een fix in de kantlijn gaat de focus naar de volgende melding, niet naar de werkbalk.

## Beslispunten
1. **Naam en toets:** *Try it*, F5 heen en terug, Shift+F5 *Start again*; Ctrl+F2 als tweede toets.
2. **Scenario-instellingen:** in *Properties of this sitting*, het belangrijkste als zin boven de
   vraag. Een wijziging start de sessie opnieuw en zegt dat. Per item onthouden mag, maar de zin toont
   het altijd.
3. **F8:** eerst door de errors, dan door de warnings, dan door de notes. Na een fix begint de volgende
   F8 bij de volgende melding, niet bij 1.
   - ADR 0005 legt alleen "F8 = volgende probleem" vast. Over de volgorde naar ernst en over notes zegt
     het niets.
   - De volgorde hier volgt de ernsten van de regelcatalogus (`spec/rules/catalog.json`, `severities`).
     Een note is een "hint … blokkeert niets" en komt daarom als laatste.
4. **Feedback-zichtbaarheid:** één functie in `packages/qti-model` volgens de aanvulling op ADR 0033
   §1–5; de vorm van C is het model.
5. **Lock values:** alleen `lockedTemplateValues`. De melding over een onhaalbare voorwaarde telt "the
   lock" niet.
6. **Problemen van toets en pakket:** dezelfde kaartjes, in de *Checkup* van C. Er komt geen apart
   paneel. De groepen:
   - **"The package"** bovenaan, voor meldingen over het pakket als geheel:
     - PKG-01: zip-root en organizations;
     - PKG-05: veilig importeren, ook in het aankomstverslag;
     - PKG-06: over de manifest-LOM.
   - **Toetsregels (TEST-*)** per plek in de Outline: de toets, een part, een sectie of een item-ref,
     met de sectie als groep. Zo staan TEST-04 (identifiers in de hele toets), TEST-07 (href van een
     item-ref) en TEST-09 (op een part of een test feedback) op hun eigen plek.
   - **Itemregels per vraag**, ook CAT-*: die gaan over de inhoud van een item en staan ook in de
     kantlijn van die vraag. Zo telt niets dubbel.
   - **Pakketregels per bestand** (resource):
     - PKG-01: een bestand buiten een resource, of een verwijzing die niet uitkomt;
     - PKG-02, PKG-03, PKG-04;
     - PKG-06: over de LOM van een resource;
     - PKG-07, STIM-01.

   De fixes:
   - ADR 0046 en 0051;
   - ADR 0025 (PKG-01: *Keep* en *Remove*, aanvulling);
   - ADR 0013 en 0051 (PKG-07 en ongeldig binnengekomen inhoud: *Remove*);
   - ADR 0050 (STIM-01: *Point to "…"* met de dependency).

   Errors blokkeren *Export* en *Check package*, *Save* niet (ADR 0013; `severities` in de catalogus).
   Warnings en notes blokkeren niets.
7. **Teksten van de preview:** één bron.
   - Wat de engine meldt, komt uit `previewMessagesEn` in `packages/qti-model`
     (`rp/preview-signals.ts`).
   - `apps/web` registreert die codes als i18n-sleutels, zoals `validationMessagesEn` in
     `apps/web/src/shell/editorTexts.ts`: `{x}` wordt `{{x}}`. De codes gaan niet rechtstreeks via
     `formatModelMessage` naar de tekst. Een vertaling werkt dan zonder dat de engine verandert.
   - De UI-teksten van de kantlijn zijn eigen i18n-sleutels in `apps/web`, die geen engine-melding
     herhalen.

## Gevolgen
- Bouw in `apps/web` op de preview-ombouw van ontwerper-c (Citolab als standaard, `PreviewResult`).
- Model: de functie voor feedback-zichtbaarheid (beslispunt 4) en de volgorde van fixes per
  antwoordtype (herstelpunt 3) in `packages/qti-model`.

## Aanvulling 2026-12-05: extra tijd uit de PNP en de melding bij een lege score
Besluit (lead, 2026-12-05), op advies van de spec-analist (spec-brief stap 11, §6.4 en §6.5).

**A. Extra tijd** (`additional-testing-time` in de AfA PNP 3.0, impl§5.2.4)
- Wat de spec zegt:
  - info§2.8.5: "the durations may be changed depending on the relevant accessibility values in
    the Personal Needs & Preferences settings";
  - impl§5.2.4 kent drie vormen: `time-multiplier`, `fixed-minutes` en `unlimited`. Het voorbeeld
    gaat over de toetstijd ("original testing time … 60 minutes … 90 minutes").
- **Open in de spec:** of de extra tijd ook geldt voor part, sectie en item, en of hij min-time
  verlengt.
- Besluit:
  1. **`time-multiplier`** schaalt alleen **max-time**, op alle niveaus (toets, part, sectie, item).
     Min-time blijft zoals gedeclareerd: langer moeten wachten is geen ondersteuning.
  2. **`unlimited`**: max-time wordt op geen enkel niveau afgedwongen. Min-time blijft.
  3. **`fixed-minutes`**: de minuten komen bij de max-time van de **toets**, alleen als de toets er
     een heeft. Part, sectie en item blijven zoals gedeclareerd.
  4. Zonder `additional-testing-time` in de PNP verandert er niets.
- De effectieve limieten staan naast de gedeclareerde. `position.timeLimits` houdt de gedeclareerde
  waarden, `time()` geeft de effectieve. De preview laat beide zien.
- Gevolg voor model-dev: `timeFactor` in `createTestSession` schaalt nu ook min-time. Dat wordt
  alleen max-time, en `unlimited` en `fixed-minutes` komen erbij. Op de 1EdTech-lijst.
  Gedaan: `TestSessionOptions.extraTime` (type `rp.ExtraTime`) vervangt `timeFactor`; tests in
  `packages/qti-model/test/test-time-limits.test.ts`.

**B. Lege score en *Players can differ*** (ADR 0018, aanvulling punt 2)
- Is de score van onze engine NULL en geeft de player 0, dan toont de kantlijn **één regel** met de
  fix: "With no answer the score is empty here; other players may give 0", met de vorm van het
  template (`qti-is-null` → 0) als oplossing.
- Er komen dus geen twee losse regels (de NULL-score van PREV-02 en *Players can differ*).
- In het verschillenlog blijft de score van de engine `null`, niet 0 (spec-brief stap 11, §6.4).

**C. Sneltoets van *Show hidden*: Ctrl+Shift+8 heeft één betekenis** (2026-12-11)
- Ctrl+Shift+8 stond in drie besluiten: voor de kantlijn (ADR 0019, punt 2; nooit gebonden), voor
  *Show settings* in de toetsweergave (ADR 0046; een eigen toetshandler buiten de sneltoetstabel)
  en voor *Show hidden* (dit besluit). Een sneltoets mag maar één ding doen.
- Besluit:
  1. **Ctrl+Shift+8 is *View › Show hidden*** op de pagina, zoals ¶ in Word. Het staat als
     `view.showHidden` in de sneltoetstabel (`packages/ui/src/keys/keymap.ts`), de enige plek waar
     een Ctrl-sneltoets hoort.
  2. ***Show settings* in de toetsweergave wordt Alt+Shift+S.** Het hoort daarmee bij de andere
     toetsen van het overzicht (Alt+Shift+1 alleen de koppen, Alt+Shift+A alles, Alt+Shift+pijlen
     verplaatsen), die net als in de overzichtsweergave van Word alleen in het overzicht werken.
     Dit vervangt de toets in ADR 0046.
  3. De kantlijn (*Margin*) houdt zijn vinkje naast *Show as* en krijgt geen sneltoets; de toets uit
     ADR 0019 punt 2 vervalt.

## Aanvulling 2026-12-19: preview van een toets, de kopie voor de player

Besluit van de lead, op review van de architect en het voorstel van ontwerper-a (ontwerpvraag 12.1,
`docs/ontwerpen/12-ontwerpvragen/variant-a/toets-preview/`).

**Aanleiding.** Preview van een toets zet de Citolab-player (`qti-test` 9.6.2) in het midden en de
route van `createTestSession` in de kantlijn. Ze moeten dezelfde vragen in dezelfde volgorde tonen.
- Dezelfde seed is daarvoor niet genoeg. `createTestSession` geeft per seed altijd hetzelfde plan,
  maar de player heeft een eigen random en een eigen manier van schudden.
- `qti-test` negeert `qti-selection` (spike ontwerper-a, 2026-12-19). Section-refs laadt hij via
  een URL, en die is er in het pakket niet.

**Besluit.**
1. **De player krijgt een kopie met het plan uitgeschreven**: `rp.resolvedTestForPlayer(session)`,
   uit dezelfde sessie die de kantlijn volgt. Nooit een tweede sessie met dezelfde seed.
   - Selectie (info§5.129) en ordening (info§5.98) zijn opgelost: alleen de gekozen onderdelen, in
     de geplande volgorde, zonder `qti-selection` en `qti-ordering`.
   - `qti-assessment-section-ref` staat ingevoegd (info§7.5) en `xi:include` is gevolgd, zoals de
     sessie dat deed. Een vraag die niet in het pakket staat, ontbreekt, net als in de sessie.
   - Een onzichtbare sectie met `keep-together="false"` die in het schudden opging (info§4.2.7),
     is in de kopie verdwenen. Melding `rp.player-section-dissolved`, als kaartje *Players can
     differ*: regels die de sectie noemen, zien haar in de player niet.
   - Een onderdeel dat met `with-replacement` vaker getrokken is (info§5.129.2), krijgt vanaf de
     tweede keer een eigen identifier (`a-2`). Dezelfde identifier twee keer is wel XSD-geldig
     (`IdentifierDType` is geen `xs:ID`), maar breekt TEST-04 (info§4.4.1, info§5.6: uniek in de
     toets), en een player bewaart zijn toestand per identifier. Branch rules (info§5.23) wijzen in
     de kopie naar de herhaling waar de sessie naartoe springt: de eerste na de regel. Melding
     `rp.player-occurrence-renamed`. `items` in het resultaat koppelt elke identifier van de kopie
     aan identifier en herhaling in het plan.
   - Al het andere (declaraties, tijdslimieten, item session control, regels, rubric blocks, test
     feedback, outcome processing) blijft zoals het is. Daar mogen players verschillen, en de
     kantlijn zegt het.
2. **Opnieuw beginnen** (Shift+F5) gebruikt dezelfde seed en geeft dezelfde kopie. Een nieuwe
   trekking is een nieuwe sessie met een nieuwe seed (*Preview settings*).
3. **Vaste regels *Players can differ*** (in de kantlijn, niet te verhelpen met de kopie):
   - template-items en het schudden van keuzes in een item: de player trekt eigen waarden, dus de
     punten in de kantlijn kunnen afwijken van wat de leerling ziet;
   - tijdslimieten: de player negeert ze, de klok van de kantlijn is leidend.
4. **Paden.** De `href` van een vraag in de kopie is relatief aan het toetsbestand. De preview lost
   die op tegen het pad van de toets in het pakket.

**De preview zelf** (ontwerpvraag 12.1, goedgekeurd door de lead op 2026-12-19 na de spike naar
`qti-test` 9.6.2; de gaten van Citolab staan als issues 7–12 in
`docs/ontwerpen/11-preview-validatie/citolab-issues.md`).

5. **Eén gebaar.** Preview (Ctrl+F2, en F5 in het overzicht) werkt in een toetstab zoals in een
   itemtab (woordenlijst W4). Dezelfde toets of *Back to editing* brengt je terug en Shift+F5 is
   *Start again*. De preview is een toestand van de toetstab (`TestDocState.preview`), geen eigen
   weergave. Zo blijven het overzicht, de selectie en de geschiedenis zoals ze waren.
6. **Midden: de Citolab-player, kantlijn: onze engine.**
   - De student antwoordt in `qti-test` (`packages/preview-citolab`, `mountPreviewTest`).
   - De editor laat `rp.createTestSession` met hetzelfde trekkingsnummer stap voor stap meelopen:
     *Submit*, *Next question*, *Previous question* en *End the test*.
   - Op de laatste vraag van het plan heet de knop *Finish test*; *Next question* valt dan weg.
     *Finish test* en *End the test* vragen eerst om bevestiging, zoals een player dat doet. De
     bevestiging noemt hoeveel vragen nog geen antwoord hebben. Na het einde staat de focus op
     *The test is over.*
   - *What happened* toont per vraag de punten volgens de editor. Elke sprong of voorwaarde staat
     er met de gelezen waarden bij, net als in de regelzinnen van het overzicht.
   - Aan het eind staan de uitkomsten in twee kolommen, *This editor* en *Citolab*, met de test
     feedback van `access="atEnd"`.
   - *Players can differ* staat bij elk verschil in score, route of uitkomst.
   - Na elk antwoord staat de test feedback met `access="during"` onder de vraag en in *What
     happened*: die van de toets en die van het part waarin de student zit (info§2.10,
     info§5.157.1), volgens beide engines. Bij de volgende vraag verdwijnt ze. In een part dat in
     één keer wordt ingeleverd is er geen (info§5.159.5).
   - Een vraag die vaker getrokken is (info§5.129.2), staat in de kantlijn met het hoeveelste keer
     erbij: "Question B (time 2)", ook in de regelzinnen en bij wat een sprong oversloeg.
   - Onder elke sprong of voorwaarde staat *Show the rule*. Dat gaat terug naar bewerken, op de
     rij van die regel in het overzicht (de ouders klappen open), zoals Afdrukvoorbeeld terug naar
     de pagina gaat. Een regel in een sectiebestand heeft de knop niet.
   - In een niet-lineair part (info§5.159.2) staan de vragen van het part als rij knoppen
     (*Questions in this part*), zoals een leerling ze in een player ziet. De huidige vraag is
     gemarkeerd en een ingeleverde vraag zegt "handed in". *Previous question* blijft binnen het
     part.
7. **Wat de host doet.** De editor stuurt de player met eigen knoppen, met i18n-teksten. Zo vangt
   hij issue 9 op: *Next* gaat ook naar het volgende part. Bij issue 11 roept de editor aan het eind
   `outcomeProcessing()` aan. Tijdslimieten (issue 8) houdt alleen onze engine bij: met *The clock ›
   Runs* staat de resterende tijd boven de vraag, en bij *Stands still* draait er geen klok.
8. **Try the test verdwijnt als tab.** Wat het deed, zit nu in *Preview settings*:
   - het trekkingsnummer;
   - *Answers*, met *I answer myself* als standaard;
   - *Run to the end* (`rp.runTest`), alleen met onze engine; het midden zegt dan "Answered by the
     preview, not by the player";
   - *Show*: punten per vraag en de vragen die niet getrokken zijn.
   - *Student needs*, zoals bij een item (ADR 0043): de keuzes komen uit alle vragen van de toets.
     Onder de vraag staat dan "What this student gets", blok voor blok, met wat de stem voorleest.
     Een andere keuze start de preview niet opnieuw, want de score verandert er niet door.

   Een run vult `tryRun`, dus de kolom *Try* op het blad Rules en "Last try" in het overzicht
   blijven werken.
9. **Bewust niet.** De antwoorden van *Run to the end* in de player zetten: dat kan Citolab niet.

**Gevolgen.**
- model (architect, patch `architect-player-test-copy.patch`): `resolvedTestForPlayer` in
  `packages/qti-model/src/rp/player-test.ts`, getest op volgorde, route met sprongregels,
  section-refs, opgeloste secties en XSD-geldigheid.
- UI (ontwerper-a): de toets-preview volgens ontwerpvraag 12.1, met de kopie als `testXML` van
  `qti-test` en `items` om antwoorden en uitkomsten van de player terug te vertalen naar het plan.
