# 0050 — Gedeelde teksten en companion materials (ontwerpstap 9)

Datum: 2026-12-04 · Status: besloten (team, op advies van de jury)

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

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

## Aanvulling 2026-12-12 (ux P1-2): de gedeelde tekst in de boom en op een eigen pagina
- De pakketboom deelt de documenten in naar wat ze zijn: het root-element, of anders het
  resourcetype in het manifest (dezelfde indeling als de Packing list, ADR 0051). Dat geeft drie
  groepen: *Items*, *Shared texts* (woordenlijst W12) en *Tests*. Binnen een groep staan eerst de
  documenten zonder map en daarna een map per map; de gebruikelijke bovenmap (`items/`, `stimuli/`,
  `tests/`) telt niet als map. Secties, labelbestanden en media zijn geen documenten van de boom.
  De statusbalk telt binnen de eigen soort: *Shared text 1 of 2*.
- Een gedeelde tekst uit de boom opent op een **eigen pagina** (weergave `sharedText`). Die heeft geen
  onderdelen van een item: geen vragen, scoring, kantlijn of balk met hulpmiddelen. Boven de pagina
  staan de kop *Shared text · titel* en *Used by 2 items: q1, q2*. De pagina bewerkt
  `qti-stimulus-body` (`use: 'stimulus'`, §7), is het open stroomvlak (Insert, Format en Ctrl+Z gaan
  ernaartoe) en schrijft elke wijziging in het stimulusbestand van het open pakket. Properties toont
  de eigenschappen van de gedeelde tekst (ADR 0057). Opslaan gaat via de pakketopslag, zoals bij het
  pakketblad.
- Getypte tekst komt na 300 ms in het pakket, niet bij elke toets. Wat nog wacht, schrijft de shell
  weg vóór hij de bestanden voor opslaan leest (`pendingWrites`). Dat geldt ook voor de grijze kop
  in de vraag: Ctrl+S direct na het typen verloor daar het laatste stukje.
- Nog niet: de titel uit het document in de boom (woordenlijst regel 4). Die raakt elke boomnaam en
  de e2e die erop zoeken, en volgt apart.

## Aanvulling 2026-12-12 (stap 2b): gedeelde tekst vanuit het open item
- *Insert › Shared text…* toont de gedeelde teksten van het pakket die het item nog niet toont, elk
  met *used by n items* (`usedBy`). OK geeft het item een `qti-assessment-stimulus-ref` en de resource
  van het item de dependency (`cp.linkSharedText`, PKG-03).
- *Insert › Make shared text…* maakt van de blokken van de selectie een eigen
  `qti-assessment-stimulus` (`cp.makeSharedText`). De titel komt uit de eerste kop van de selectie.
  Een selectie die precies aan het begin van een blok eindigt, neemt dat blok niet mee. Een weigering
  van het model (interactie, plaatsing, id over de snede) of een lege selectie meldt de editor vóór
  de dialoog. De tekst krijgt geen plaatsing; de speler kiest de plek tot de docent hem plaatst (3b).
- Beide zijn één stap van de pagina: Ctrl+Z in het item neemt ze terug. Een gemaakte tekst blijft
  daarna in het pakket staan, als gedeelde tekst die geen item gebruikt.
- Geen sneltoetsen. Ctrl+Alt is AltGr op Windows en Linux (ADR 0043). Alt+I opent het Insert-menu.

## Aanvulling 2026-12-12 (stap 3b): plaatsen, formules en afbeeldingen in de gedeelde tekst
- *Place at the cursor* in Properties van de grijze kop zet de gedeelde tekst vóór het blok waar de
  cursor in het item staat (`sharedText.placeAtBlock`). Bij de plaatsing hoort een `div` met
  `data-stimulus-idref` (impl:qti-shared-stimulus). Een oude plaatsing van dezelfde tekst gaat weg.
  Het is één stap van de pagina, dus Ctrl+Z neemt het terug. Voor een tekst links of rechts naast de
  vraag (layout-rij) weigert de knop en zegt waarom, want daar bepaalt de rij de plek. Op dezelfde
  plek verandert er niets en de statusregel zegt dat.
- In de grijze kop werken *Insert › Formula…* en *Insert › Picture…* ook. Wie de kop bewerkt, ziet
  eerst de waarschuwing dat de tekst in alle items verandert; de dialoog komt pas daarna.
- Een afbeelding in een gedeelde tekst komt naast het stimulusbestand (`stimuli/images/…`), niet
  naast het item. Ze komt als `file` in de resource van de stimulus, en het manifest gaat dan
  meteen mee in de pakketbestanden (gefinaliseerd), zodat opslaan geen bestand zonder resource
  schrijft (asi-3.0.1:qti-stimulus-body, PKG-01).

## Aanvulling 2026-12-19 (walkthrough B1): koppelen aan een vraag die open is in een tab
Besluit van de lead. Een bewerking van het pakketblad of van *Use in other questions…* geldt ook
voor een vraag die als tab openstaat, zoals Word een wijziging in een geopend document laat doen.
- Het blad leest elke open vraag zoals haar tab haar nu heeft, ook met wat nog niet is opgeslagen.
- Verandert de bewerking een open vraag, dan krijgt die tab de nieuwe versie (de
  `qti-assessment-stimulus-ref`, een tool) als één undo-stap van die tab (`page.replaceItem`).
  Ctrl+Z in de tab neemt de wijziging terug.
- De andere bestanden (gesloten vragen en het manifest met de dependency, PKG-03) gaan zoals
  voorheen als één stap van het blad. Ctrl+Z op het blad neemt alleen die terug, niet de open tabs.
- De vinkjes zijn niet meer grijs, de melding "open in a tab" vervalt en de sleutels
  `sharedSheet.openInTab` en `sharedSheet.useIn.openInTab` zijn weg.
