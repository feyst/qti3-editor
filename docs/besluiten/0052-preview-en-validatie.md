# 0052 — Preview en validatie (ontwerpstap 11)

Datum: 2026-12-05 · Status: besloten (team, op advies van de jury); aangevuld 2026-12-05 (extra tijd, lege score)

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
