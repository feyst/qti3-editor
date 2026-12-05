# 0052 — Preview en validatie (ontwerpstap 11)

Datum: 2026-12-05 · Status: besloten (team, op advies van de jury)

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
   *Players can differ* bij elk scoreverschil, ook NULL tegenover 0, samen met PREV-02 (aanvulling
   ADR 0018); niet bij `completionStatus` (aanvulling ADR 0033).
2. PNP via `readAs`, met de weergave op de plek in de tekst.
3. Volgorde van de oplossingen: de fix die bij het antwoordtype past eerst (MINMAX-01: "At least 1" bij
   een single response). Een fix die een nieuwe error maakt (BIND-03), staat nooit vooraan.
4. Een voorbeeld met een XSD-fout (laag 1) bij de voorbeelden, en de IDREF-controle uit punt 4 van het
   spec-oordeel (`checkSerializable`, `dangling-idref`).
5. Na een fix in de kantlijn gaat de focus naar de volgende melding, niet naar de werkbalk.

## Beslispunten
1. **Naam en toets:** *Try it*, F5 heen en terug, Shift+F5 *Start again*; Ctrl+F2 als tweede toets.
2. **Scenario-instellingen:** in *Properties of this sitting*, het belangrijkste als zin boven de
   vraag. Een wijziging start de sessie opnieuw en zegt dat. Per item onthouden mag, maar de zin toont
   het altijd.
3. **F8:** eerst door de errors, daarna door de warnings (ADR 0005). Na een fix begint de volgende F8
   bij de volgende melding, niet bij 1.
4. **Feedback-zichtbaarheid:** één functie in `packages/qti-model` volgens de aanvulling op ADR 0033
   §1–5; de vorm van C is het model.
5. **Lock values:** alleen `lockedTemplateValues`. De melding over een onhaalbare voorwaarde telt "the
   lock" niet.
6. **Problemen van toets en pakket:** dezelfde kaartjes, in de *Checkup* van C. Toetsregels (TEST-*)
   staan per sectie, pakketregels (PKG-*, CAT-*) per bestand; de fixes zijn die van ADR 0046 en 0051.
   Er komt geen apart paneel.
7. **Teksten van de preview:** één bron. Wat de engine meldt, komt uit `previewMessagesEn` in
   `packages/qti-model` (`rp/preview-signals.ts`); de UI-teksten van de kantlijn zijn eigen
   i18n-sleutels in `apps/web`, die geen engine-melding herhalen.

## Gevolgen
- Bouw in `apps/web` op de preview-ombouw van ontwerper-c (Citolab als standaard, `PreviewResult`).
- Model: de functie voor feedback-zichtbaarheid (beslispunt 4) en de volgorde van fixes per
  antwoordtype (herstelpunt 3) in `packages/qti-model`.
