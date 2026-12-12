# 0050 — Gedeelde teksten en companion materials (ontwerpstap 9)

Datum: 2026-12-04 · Status: besloten (team, op advies van de jury)

## Context
Drie varianten, blind beoordeeld met spec-oordeel in Chromium en WebKit
(`docs/ontwerpen/09-stimuli-companion/jury.md`): B "Gedeelde tekst als koptekst in Word" 63/75,
D "The sharing sheet" 62, C "Gedeelde tekst als koptekst" 58. D was het sterkst op pakketniveau en het
meest spec-juist (leest XML, taal van het item), maar gaf een TypeError op de cel van een ontbrekend
bestand. C vroeg geen bevestiging vóór een wijziging in alle vragen, kende in een stimulus alleen
alinea's en een tabel, en schreef een vaste taal `en`.

## Keuze
Variant B: de gedeelde tekst staat **grijs in de vraag, zoals een koptekst in Word**; de docent ziet de
vraag zoals de leerling hem ziet. Enter stapt erin (de vraag wordt `inert`), met een waarschuwing bij
de eerste toets per tekst per sessie. *Make shared text* neemt glossarium en stylesheet mee, zodat
CAT-01 niet ontstaat. STIM-01, PKG-03, CAT-01 en CAT-03 hebben elk een oplossing; bij een kapotte
verwijzing stelt de editor de tekst voor die het meest op de oude naam of titel lijkt.

Overnemen uit D:
- het **pakketblad** (Ctrl+Shift+K) als tweede weergave: items × gedeelde teksten en materialen, Space
  om te koppelen, Ctrl+D "gelijk aan erboven", "differs" en de telling in de voet;
- *Only in this item: make a copy* in de waarschuwing;
- één telling uit één functie (`usedBy`) op elke plek;
- het lezen en herkennen van beide vormen (genest en plat) zonder ze bij opslaan om te schrijven.

Overnemen uit C:
- het pakket uit het model (`createPackage`, `addStimulus`, `addItem`, `finalizePackage`,
  `validatePackage`), geen eigen manifestcode;
- de knop *Edit for all 4 questions* (het aantal in de handeling);
- de plaats als zin op de gedeelde tekst ("Shown to the left of the question") naast *Place…*;
- "nothing is overwritten without you": een afwijkende materialenwaarde blijft tot *Make the same*.

## Herstellen in B
1. Meer stimuli aan dezelfde kant: de zijkolom houdt een lijst refs (ADR 0040 §5).
2. Taal volgens ADR 0038: een nieuwe stimulus krijgt de taal van de vraag of het pakket; zonder taal
   schrijft de editor er geen (en bewaart een gelezen `xml:lang=""`).
3. STIM-01 in één handeling: *Point to "…"* zet ook de dependency (PKG-03).
4. Enter drukt op de hoofdknop in elke dialoog.
5. *Use in other questions…* ook vanuit Properties van de gedeelde tekst in de vraag.
6. XML lezen en de gelezen vorm bewaren tot de plaatsing wijzigt (ADR 0040 §4 met aanvulling).
7. Het Insert-menu in een stimulus gelijk aan dat in een item (MathML, audio, video; stap 2), maar
   alleen met wat `qti-stimulus-body` toelaat: HTML-blokken, MathML, `audio`, `video` en
   `xi:include` (ASI 3.0.1-XSD, `StimulusBodyDType`). Interacties (ADR 0015), feedback-, template- en
   rubric-blokken horen er niet in.

## Beslispunten
1. **Waarschuwen vóór een wijziging in alle items:** een dialoog bij de eerste toets, per tekst per
   sessie, met *Make a copy for this item*.
2. **Typen in de gedeelde tekst vanuit het item:** ja, na Enter, met de waarschuwing van punt 1.
3. **Materialen over items heen:** beide ingangen — de dialoog voor een selectie ("Different — keep
   each") en het pakketblad; ze schrijven per item (ADR 0015).
4. **Herstel van een kapotte verwijzing:** voorstel op naam/titel, ref en dependency in één handeling.

## Gevolgen
- Bouw in `packages/editor`/`apps/web` na de toets-samensteller (ADR 0046); het pakketblad deelt de
  rekenbladbediening met het pakketontwerp van stap 10.
- Model: `usedBy` als functie in `packages/qti-model/src/cp`, gedeeld door alle weergaven.

## Aanvulling 2026-12-12 (stap 3b): de gedeelde tekst in de vraag in Properties
- Heeft de grijze kop de focus (Tab, of klikken), dan toont Properties **Shared text in this
  question**: welke vragen de tekst gebruiken (*Used by: q1, q2*, één telling uit `usedBy`), *Where the
  question shows it* (zoals in het pakketblad, ADR 0057 §2), en de knoppen *Edit the text*, *Use in other
  questions…* (herstelpunt 5: het pakketblad opent op die kolom met zijn dialoog) en *Remove from this
  question* (`cp.unlinkSharedText`: de ref en zijn plaatsingen; de tekst blijft in het pakket).
- Een andere plaats is één stap van de pagina: Ctrl+Z in de vraag neemt hem terug. Hetzelfde geldt
  voor *Remove from this question*.
- De kop zegt waar de tekst staat, als zin uit variant C: *Shown above / to the left of / to the right
  of the question*, *Shown where the question places it*, of *The player decides where it shows*.
  De kop zelf blijft boven de vraag staan. Een kolomweergave naast de vraag laat ik weg: de speler
  bepaalt de breedte, en de zin zegt het al.
- Nog niet: *Hier, op de cursor* als plek, de formule- en afbeeldingsdialogen in de kop (die wachten
  op `DialogTarget` uit 0046 3c-2), en undo van de tekstbytes vanuit de vraag (binnen de kop werkt
  undo wel).
