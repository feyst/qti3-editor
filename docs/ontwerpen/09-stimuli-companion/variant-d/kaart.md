# Kaart — stap 9 stimuli en companion materials, variant D "The sharing sheet"

Waar elke optie uit de brief en de spec-brief zit. "Gebouwd" = klikbaar in `index.html` en getest
(`bron/run9*.mjs`); "beschreven" = plek vastgelegd, niet in het prototype; "verwijzing" = hoort bij een
andere stap, de ingang staat er wel.

## De twee plekken
1. **Het deelblad** (*Shared materials*, Ctrl+Shift+K, altijd het eerste documenttabblad): een kruistabel.
   Rijen = items van het pakket, kolommen = gedeelde teksten (stimuli) en companion materials. Een vinkje
   koppelt, Enter stelt in, Ctrl+D maakt gelijk aan de cel erboven, Shift+pijl neemt meer rijen mee.
2. **Het gekoppelde object** in een item: de gedeelde tekst staat op het vel waar de student hem ziet, in
   een kader "Shared text · titel · used by n items". Je bewerkt hem niet daar maar in de bron: Enter opent
   de stimulus als eigen document.

## De stimulus als document (spec-brief §1)

| Onderdeel | Waar | Stand |
|---|---|---|
| `qti-assessment-stimulus` maken uit bestaande tekst | item: alinea's selecteren (Shift+pijl) › **Ctrl+Shift+M** / knop *Share text* / Insert › *Shared text from the selected paragraphs…*; dialoog vraagt alleen een titel | gebouwd |
| lege stimulus maken | Insert › *New empty shared text…* (File › New, stap 1) | beschreven (menu-ingang met uitleg) |
| `identifier` | afgeleid van de titel, uniek in het pakket; Properties › *This text* › *Name in the package* | gebouwd (getoond) ; hernoemen beschreven |
| `title` | dialoog; Properties › *This text* › *Title*; een nieuwe titel wordt ook in de `title` van elke koppeling geschreven | gebouwd |
| `xml:lang` | Properties › *This text* › *Language* (overgenomen van het item bij maken) | gebouwd |
| `label`, `tool-name`, `tool-version`, `data-*` | Properties › *This text* › *More* (zelfde velden als bij het item, stap 2/10); tool-name/-version schrijft de editor zelf | beschreven |
| `qti-stimulus-body` bewerken | eigen documenttab, zelfde vel en blokken als het item (ADR 0019): koppen, alinea's, tabel met Tab van cel naar cel. Afbeeldingen, lijsten, media, MathML, `xi:include`: de invoegingen van stap 2 | gebouwd (kop, alinea, tabel); rest beschreven |
| geen interacties, feedback, template-content, printed variables, rubric blocks | het Insert-menu biedt ze in een stimulus niet aan; *Question…* is uitgeschakeld met de zin "A shared text has no questions and no scoring. Put the question in an item."; dezelfde zin staat onder het vel | gebouwd (menu + zin) |
| stimulus met interacties lezen (open punt 1, ADR 0015) | Problems: validatiefout uit de catalogus; inhoud blijft bewaard, niet bewerkbaar | beschreven |
| attributen op `qti-stimulus-body` (`id`, `class`, `xml:lang`, `dir`, `label`, ARIA, `data-*`, `data-catalog-idref`, `data-ssml`, `data-qti-suppress-tts`; nieuw in 3.0.1) | Properties › *This text* › *More* en › *Accessibility*, zelfde velden als het item body (ADR 0019 groep J, stap 7) | beschreven |
| `qti-stylesheet*` | Properties › *Stylesheets of this text*: lijst + *Add a stylesheet*; zin "styles this text only, not the questions of the items that use it" | gebouwd |
| `qti-catalog-info?` | Properties › *Alternatives for students*: zelfde catalogus-editor als het item (stap 7), opgeslagen bij de tekst; bestaande catalogus blijft bewaard | bewaren gebouwd; bewerken verwijzing (stap 7) |

## Koppelen (spec-brief §2)

| Onderdeel | Waar | Stand |
|---|---|---|
| `qti-assessment-stimulus-ref` toevoegen, één of veel items | deelblad: cel item × tekst, **Spatie**; met Shift+pijl meer rijen tegelijk | gebouwd |
| idem vanuit het item | Insert › *Existing shared text…*; Properties van het item › *Use an existing shared text…* | gebouwd |
| koppeling weghalen | deelblad: Spatie op een aangevinkte cel; in het item: Delete op het kader of *Remove from this item*. De tekst blijft in het pakket | gebouwd |
| `identifier` (van de ref) | gelijk aan de identifier van de stimulus (uniek in het item gemaakt); Properties van het kader › *Names in the QTI* | gebouwd (getoond) |
| `href` | relatief pad, door de editor geschreven; idem › *File* | gebouwd |
| `title` | idem › *Title* (volgt de titel van de tekst, mag per item afwijken) | gebouwd |
| item met twee stimuli | tweede kolom aanvinken; op het vel twee kaders | gebouwd |
| plaats: de player beslist | Properties van het kader › *Where does it go in this item?* › *The player decides* (standaard na koppelen); er wordt niets geschreven; het kader staat boven de vraag met de zin "the player decides where it goes" | gebouwd |
| plaats: hier (`data-stimulus-idref` + `class="qti-shared-stimulus"`, ADR 0015) | idem › *In the text, at a fixed spot*; Alt+↑/↓ verplaatst het kader tussen de alinea's. Een tekst die uit het item zelf komt (pad 1) blijft zo op zijn plek staan | gebouwd |
| plaats: links / rechts (`qti-layout-row`, `qti-layout-colN`, ADR 0040) | idem › *Left of the question* / *Right of the question*; *Width of the text*: 4, 5, 6, 7 of 8 van 12; zin over de terugval zonder lay-out-CSS | gebouwd |
| meer stimuli naast de vraag | één kolom met de docking-`div`'s in de volgorde van de refs (ADR 0040 punt 5); links en rechts mengen kan niet: de tweede volgt de eerste | gebouwd |
| herkennen bij openen (ADR 0040 punt 4) | precies één rij, twee kolommen samen twaalf, één met alleen docking-elementen (of de docking-`div` met de kolomklasse op hetzelfde element) → *Left*/*Right*; anders gewone lay-out met "hier" | gebouwd (round-trip getest) |
| samen zien | het item toont de tekst altijd op de gekozen plek; *As the student sees it* verbergt de editor-labels | gebouwd |
| apart bewerken | Enter op het kader, *Open the shared text*, kolomkop in het deelblad of het pakketpaneel → de stimulus als document | gebouwd |
| welke items gebruiken deze stimulus | altijd zichtbaar: in het kader ("used by 4 items"), in de balk boven de stimulus (met links naar de items), in Properties (met de plaats per item), in de voet van de kolom ("4 of 6") en in het pakketpaneel ("used by 4") | gebouwd |
| waarschuwing vóór een wijziging die alle items raakt | de eerste toets in een tekst die door 2 of meer items wordt gebruikt verandert niets en opent "This text is used by 4 items": de items bij naam, keuze *The text in all 4 items* of *Only in ‹item›: make a copy for that item*. Eén keer per tekst per sessie | gebouwd |
| kopie voor één item | die tweede keuze: nieuw bestand, de koppeling en de manifest-dependency van dat item gaan mee | gebouwd |
| tekst terug in het item zetten ("unshare") | Properties van het kader › *Make it this item's own text* | beschreven |
| resource + dependency in het manifest (PKG-03, stap 10) | de editor schrijft bij maken de stimulus-resource (`imsqti_stimulus_xmlv3p0`) en bij elke koppeling de `dependency`; nooit handwerk | gebouwd |
| items bij één stimulus bij elkaar houden in een toets | Properties van de stimulus › *Used by*: "Keeping these items together in a test is a section in the test (Test › Section › Keep together, step 8)" | verwijzing |
| rijen van een toets tonen | deelblad › *Show* › *Items of a test* | verwijzing (uitgeschakelde optie) |

## Companion materials (spec-brief §3)

Per item in QTI; in het deelblad één kolom per soort, dus over items heen te vergelijken.

| Onderdeel | Waar | Stand |
|---|---|---|
| `qti-calculator`: `qti-calculator-type` (basic, standard, scientific, graphing), `qti-description` (verplicht) | deelblad kolom *Calculator*, Enter: dialoog met vier soorten en een voorgestelde beschrijving; in het item: Properties › *Companion materials* › *Calculator* | gebouwd |
| `qti-calculator-info` (`qti-file-href`, `qti-resource-icon`, `@mime-type`, `@label`) | in het item: Properties › *Companion materials* › *Calculator* › *A file for a calculator of your own…*; bestand moet in het pakket (CAT-03) | beschreven; gelezen materiaal blijft bewaard |
| `qti-rule`: `qti-description`, `qti-rule-system-si` / `-us`, `qti-minimum-length` (zonder eenheid), `qti-minor-increment?`, `qti-major-increment` met verplichte `@unit` | kolom *Ruler*, dialoog: *Metric* / *US*, *At least this long*, *Large marks every* + eenheid, *Small marks every* + eenheid (leeg = geen), beschrijving. De eenhedenlijst volgt het stelsel | gebouwd |
| `qti-protractor`: `qti-description`, `qti-increment-us` (Degree) / `-si` (Radian), minor?/major | kolom *Protractor*, dialoog: *Degrees* / *Radians*, grote en kleine streepjes | gebouwd (Degree, Radian); Minute/Second als eenheid beschreven |
| `qti-physical-material` | kolom *Other material*, dialoog met één tekstveld | gebouwd |
| `qti-digital-material` (`qti-file-href`, `qti-resource-icon?`, `@mime-type`, `@label`) | in het item: Properties › *Companion materials* › *Add a file…*; de dialoog van *Other material* wijst ernaar | beschreven; gelezen materiaal blijft bewaard |
| eigen elementen (andere namespace), tweede rekenmachine | blijven bewaard en worden in de vaste volgorde teruggeschreven; Properties meldt "Also kept as they are: …" (EXT-01) | bewaren gebouwd |
| vaste volgorde van de onderdelen | de schrijver; de docent kan hem niet fout zetten | gebouwd |
| zelfde materiaal voor een reeks items | deelblad: Shift+pijl over de rijen, Enter, *Set for 5 items* (de dialoog zegt dat QTI het per item bewaart, ADR 0015) | gebouwd |
| zien waar ze afwijken | de cel die anders is dan de meeste krijgt het label *differs* en een kleur; de voet van de kolom telt "5 × Scientific, 1 × Basic"; Properties: "Differs from most items" | gebouwd |
| gelijk trekken | **Ctrl+D** (gelijk aan de cel erboven, of de bovenste van een selectie naar de rest); Properties › *Make it the same as most*; Delete maakt leeg | gebouwd |
| selectie uit het pakketpaneel of een toets | deelblad › *Filter items* (naam of titel) en *Show* (alle items / items die tekst X gebruiken / items van een toets) | filter en "uses" gebouwd; toets verwijzing |
| relatie met de PNP (`calculator-on-screen`, stap 7) | Properties › *Companion materials*: "Whether a student gets a calculator at all is in the student profile (step 7)" | verwijzing |
| companion materials in een stimulus of toets | bestaan niet; de kolommen staan alleen bij items, de dialoog zegt het | gebouwd (zin) |

## Controle (brief punt 6)

Problems (statusbalk *n problems*) is `validatePackage` van `packages/qti-model` op alle bestanden plus het
manifest. Elke melding noemt het bestand, heeft *Go to* en waar het kan een oplossing.

| Regel | Zichtbaar | Oplossing |
|---|---|---|
| STIM-01 (bestand ontbreekt, verkeerde root, geen stimulus-resource, dubbele identifier) | Problems; in het item een rood kader "Shared text not found"; in het deelblad een rode kolom met de bestandsnaam; in het pakketpaneel "problem" | *Repair the link…*: kies een gedeelde tekst uit het pakket (de plaats in het item blijft) of haal de koppeling weg — gebouwd voor "bestand ontbreekt" |
| PKG-03 (dependency ontbreekt) | Problems | *Add it to the manifest* — gebouwd |
| PKG-01 (bestand, bijv. stylesheet, niet in het pakket) | Problems | bestand toevoegen (stap 10) of de verwijzing weghalen — melding gebouwd |
| TEST-07 | Problems, bij de toets | stap 8 |
| CAT-01 (`data-catalog-idref` in de stimulus wijst naar een catalog in de stimulus) | Problems | stap 7; de catalogus van een stimulus wordt bij de stimulus bewaard |
| CAT-03 (bestanden van companion materials in het pakket) | Problems | *Add a file…* voegt het bestand en de dependency toe (beschreven) |
| EXT-01, IDREF-01 | Problems (catalogus) | — |

## Toetsen
Ctrl+Shift+K deelblad (vanuit een kader: op de kolom van die tekst) · in het blad: pijlen, Shift+pijl meer rijen,
Spatie koppelen, Enter instellen/openen, Ctrl+D gelijk aan erboven, Delete leeg, Home/End, Ctrl+Home/End ·
Ctrl+Shift+M gedeelde tekst van de selectie · op het vel: pijlen van blok naar blok, Enter bewerken of bron
openen, Delete koppeling weg, Alt+↑/↓ kader verplaatsen, Esc terug · F6 / Shift+F6 langs de gebieden ·
Alt+F/E/V/I menu · Ctrl+Z / Ctrl+Y · Ctrl+S toont de QTI van het bestand.
