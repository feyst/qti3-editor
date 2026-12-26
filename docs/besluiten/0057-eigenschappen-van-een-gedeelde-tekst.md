# 0057 — Eigenschappen van een gedeelde tekst, zijn plek in de vraag, en File › New › Shared text

Datum: 2026-12-12 · Status: besloten (lead, 2026-12-12)

Audit 2026-12-26 (66da0455): geldt; in §3 vervangen door de eigen aanvulling 2026-12-19. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Triage van de laatste ontwerprijen (`scratchpad/spec-analist/ui-gaten.md`, groep 8; opdracht lead
2026-12-12): de gedeelde tekst zelf had geen eigenschappenpaneel. Zonder UI-plek waren
`qti-assessment-stimulus` met identifier, title, label, xml:lang, tool-name, tool-version en `data-*`
(info§4.3), `qti-assessment-stimulus-ref/@data-*` (info§7.6), de attributen van `qti-stimulus-body`
(info§5.137), en de plaatsing in de vraag (impl§3.7.7 Shared Stimulus: een element met
`data-stimulus-idref`, bij voorkeur met de klasse `qti-shared-stimulus`). Die plaatsing werd wel
gelezen (ADR 0040, `SharedHeads`), maar niet geschreven. *File › New › Shared text* stond in het
menu, maar had geen binding.

## Besluit

### 1. Het paneel staat in het pakketblad
Een gedeelde tekst is een ding van het pakket, niet van één vraag. Zijn eigenschappen staan daarom in
**Properties van het pakketblad** (ADR 0050, variant B met het blad uit D), als de cursor in de kolom
van die tekst staat:
- **Shared text**: *Title*, *Identifier*, *Label*, *Language*, *Made with (tool)* en *Tool version*.
  Tekstvelden schrijven bij Enter of bij verlaten; Esc zet de oude waarde terug. Een identifier die er
  geen is, blijft staan met de reden en schrijft niets. Title en identifier zijn verplicht, dus leeg
  maken verandert niets. De taal is een keuzelijst met dezelfde talen als die van het item, plus
  *Not set*.
- **Attributes of the shared text** (`XmlAttributes`): de vrije `data-*`. Wat hierboven al staat,
  komt niet nog een keer.
- **Attributes of the text** (`qti-stimulus-body`): de rijen uit de XSD. Daar bestaat `lang`, dus
  volgens ADR 0016 §1 en ADR 0056 §1 biedt de editor `lang` aan; `xml:lang` staat er alleen als het
  is ingelezen, en blijft dan te wijzigen.

Elke wijziging is één undo-stap van het blad. Ook de vragen die de tekst tonen veranderen niet: de
tekst staat in zijn eigen bestand.

### 2. De link in een vraag: *In \<vraag\>*
Staat de cursor op een cel waarin de vraag de tekst toont, dan komt erbij:
- **Where the question shows it**: *The player decides* (geen dock-element), *Above the question*
  (een `div class="qti-shared-stimulus" data-stimulus-idref="…"` als eerste in het item body), *Left
  of the question* en *Right of the question* (de vorm van impl§3.7.7 en ADR 0040 §1: een
  `qti-layout-row` met de tekstkolom en de vraagkolom). De breedtes die er al staan, blijven (ADR
  0040 §2); anders is het 6/6. Meer teksten in dezelfde kolom staan in de volgorde van de refs (ADR
  0040 §5). Een rij waarin alleen de vraag overblijft, wordt weer gewone inhoud. De platte vorm (de
  kolomklasse op het dock-element zelf) wordt pas bij een wijziging de geneste standaardvorm (ADR
  0040 §4). Een dock-element ergens anders in de vraag heet *Where it is now in the question* en
  blijft staan tot de auteur een plek kiest.
- **Attributes of the link** (`qti-assessment-stimulus-ref`): de vrije `data-*`. Identifier, href en
  title regelt de editor zelf.

Een vraag die in een tab openstaat, verandert het blad niet. Dat geldt al voor het blad (ADR 0050), en
het blad zegt het.

*Hier, op de plek van de cursor* (ADR 0040 §1) hoort bij de kop in de vraag (ADR 0050 stap 3b,
*Place…*), want alleen daar is een cursor.

### 3. File › New › Shared text
`file.new.stimulus` maakt in het open pakket `stimuli/new-shared-text.xml` (uniek), met als tekst een
lege alinea en een eigen resource van type `imsqti_stimulus_xmlv3p0`. Het blad opent op zijn kolom en
de focus gaat naar *Title* in Properties. Met Spatie in de kolom toont een vraag de tekst. Het is één
undo-stap van het blad. Zonder pakket zegt de editor dat er eerst een pakket open moet. Het menu-item
heet *Shared text*, net als in de rest van de UI (ADR 0050); daarvoor heette het *Stimulus*. De
starttegel *Stimulus* blijft uit: op het startscherm is er nog geen pakket.

### 4. Bestanden houden hun plek
`setPackageFiles` zette een gewijzigd bestand achteraan de bestandenlijst. De rijen van het blad
volgen die lijst, dus na een wijziging stond de cursor op een andere vraag. Een gewijzigd bestand
houdt nu zijn plek; nieuwe bestanden komen achteraan.

### 5. De taal van een tekst in de catalogus (aanvulling 2026-12-12, besluit lead)
`qti-html-content` heeft alleen `xml:lang` en geen `lang` (info§5.63.1). Daarom geldt ADR 0056 §1:
de editor biedt *Language (xml:lang)* aan. De uitzondering in ADR 0043 (aanvulling 2) is vervallen.
De plek is het vertaalvenster (Shift+F10 › *Translate…*), onder *Other settings of language n*, met
het label *Language of the text of translation n (xml:lang)*. *Not set* haalt de taal weg. Zolang de
auteur hier niets kiest, blijft een ingelezen waarde staan (`EntryInput.contentLang`: `undefined`
laat hem zoals hij is). De andere catalogusvensters (*Alternatives…* en *Add to the glossary…*) bieden
het op dezelfde manier aan (aanvulling 2026-12-25): onder *Other settings*, met het label *Language of
the text (xml:lang)*, voor de eigen tekst van een kaart (`CardInput.contentLang`) en voor de tekst van
elke versie. Een bestandskaart zonder tekst heeft geen `qti-html-content` en dus geen keuze.

## Gevolgen
- Control-ids `shared.title`, `shared.identifier`, `shared.label`, `shared.language`,
  `shared.toolName`, `shared.toolVersion` en `shared.place` (`where: 'package'`).
- Editorfuncties `sharedText.setStimulusAttributes`, `setStimulusBodyAttributes`,
  `setStimulusRefAttributes`, `placeOf`, `placeSharedText` en `newSharedText`.
- Matrixrijen met test: `asi-3.0.1:qti-assessment-stimulus/@…`,
  `asi-3.0.1:qti-assessment-stimulus-ref/@data-*`, `asi-3.0.1:qti-stimulus-body/@…`,
  `impl:data-stimulus-idref` en `impl:qti-shared-stimulus`.

## Aanvulling 2026-12-12: na de eerste opslag is het opgeslagen pakket het open pakket
Context: ux-jury P1-2 (punt 3) en fout 6 van ontwerper-a. Een nieuw item werd opgeslagen als pakket,
maar de editor bleef doen alsof er geen pakket open was. Het pakketblad zei "Open a package first",
*New › Shared text* deed niets en *Add questions…* van een nieuwe toets zag het item niet.
Besluit (lead, 2026-12-12):
- Na de eerste opslag van een item dat in geen pakket zit (Save as als zip of map, of de eerste
  download) is het opgeslagen pakket het open pakket. De boom, het pakketblad, de Packing list en
  *Add questions…* werken er meteen mee.
- **Meer dan één onopgeslagen item.** De boom toont alle open items die in geen pakket zitten als
  één onopgeslagen pakket. De eerste opslag van één ervan bewaart ze dus allemaal in dat ene pakket,
  elk met een eigen bestand. Daarna delen ze de opslag van het pakket, net als de items van een
  geopend pakket.
- **Pad en id.** Een nieuw item krijgt als id een vrij pakketpad: `qe-item.xml`, en anders
  `qe-item-2.xml`, `qe-item-3.xml`, enzovoort. Een item uit herstel krijgt er ook zo een. Daardoor
  verandert er bij de overname niets aan de tabs: de pagina, de undo-geschiedenis en de cursor
  blijven. De bestanden staan in de hoofdmap, dus de relatieve paden van gekozen afbeeldingen
  (`images/…`) blijven kloppen.
- **Manifest.** Het nieuwe pakket krijgt een manifest met een resource per item. `cp.toPackageData`
  maakt dat; de editor schrijft geen eigen manifestcode (ADR 0050).
- **Status en undo.** Na de overname zijn alle overgenomen items opgeslagen: ze zijn niet dirty en
  hebben 0 wijzigingen. De losse opslag van de andere items sluit. Ctrl+Z werkt daarna gewoon en
  maakt het item weer dirty.
- **Geen pakket.** Opslaan als los XML-bestand (*Save as › XML*) maakt geen pakket. Een nieuwe toets
  doet niet mee: die heeft zijn eigen opslag (`qe-test.xml`), zoals voorheen.
- **Herstel bij opslaan.** Elke opslag via de opslag van het open pakket maakt het open pakket
  gelijk aan wat is opgeslagen. Voorheen bleef het oud, en dan overschreef het opslaan van item B
  de net opgeslagen wijziging van item A.
- **Nieuw item bij een open pakket** (doorloop ontwerper-a, 2026-12-12). Een item dat gemaakt
  wordt terwijl er een pakket open is, hoort bij dat pakket. Dat geldt voor *New in this package* en
  ook voor *File › New*. Zijn bestand en resource gaan er meteen in (`cp.addItem`), en het item deelt
  de opslag van het pakket. Ctrl+S schrijft het daar weg zonder dialoog. Een los item (bijvoorbeeld
  uit herstel) neemt bij opslaan nooit de plaats in van een bestand van het open pakket: het krijgt
  zijn eigen vrije pad. Opslaan laat dus geen items uit het pakket vallen.
- **Nieuwe toets bij een open pakket** (doorloop 4.8). Voor een nieuwe toets geldt hetzelfde. Hij
  krijgt een vrij pad (`qe-test.xml`, `qe-test-2.xml` …), zijn bestand en resource gaan erin
  (`cp.addTest`), en Ctrl+S opent geen *Save package* meer. Een los toetsbestand overschrijft bij
  opslaan nooit de toets van het open pakket. Is het manifest van het pakket onleesbaar, dan gaat
  bij een nieuw item of een nieuwe toets alleen het bestand erin.
  Nu staat er nog de bestandsnaam ("Qe item").

## Aanvulling 2026-12-19 (walkthrough H6): een nieuwe gedeelde tekst opent als tekst
Besluit van de lead. Dit vervangt in §3 "Het blad opent op zijn kolom en de focus gaat naar *Title*".
- *File › New › Shared text* opent de nieuwe tekst op zijn eigen pagina (de weergave van ux P1-2),
  met de cursor in de tekst, zoals *New › Item* een leeg item opent. Het blad opent niet.
- De tab volgt de titel: elke wijziging van `title` in Properties staat meteen in de tab, de boom
  en het paneel.
- Zolang de tekst niet is opgeslagen, volgt de identifier de titel ("Whales and sharks" →
  `whales-and-sharks`, uniek onder de stimuli van het pakket). Dat gebeurt alleen zolang de
  identifier nog die van de vorige titel is: een eigen identifier blijft staan. Na opslaan
  verandert de identifier niet meer met de titel, want een opgeslagen tekst kan elders bekend zijn.
  Het bestandspad verandert niet mee.
- De taal (`xml:lang`, info§4.3) is die van de meeste vragen in het pakket, anders de eerste taal
  uit de LOM van het pakket. Zonder beide blijft hij leeg.

## Aanvulling 2026-12-19 (ux P1-2): het pakketblad van een pakket dat nog niet is opgeslagen
Context: de open items die nog in geen pakket zitten, vormen in de boom één onopgeslagen pakket (aanvulling
2026-12-12). Het pakketblad (Ctrl+Shift+K) zei toen alleen "Open a package first". Besluit (lead,
2026-12-19):
- Het blad opent als tab, ook voor het onopgeslagen pakket. Het toont wat erin zit: de items, de
  gedeelde teksten (nog geen, want die hebben de bestanden van een pakket nodig) en de toetsen. Alles
  staat op naam, zoals in de boom, zonder bestandspad.
- Een duidelijke knop *Save as…* (op het web *Download…*) slaat het eerste item op, en daarmee alle
  losse items in één pakket. Na de opslag wordt dezelfde tab het blad van dat pakket.
- Een toets gaat niet mee in het pakket. Het blad zegt dat erbij.
- Properties zegt dat de cellen pas na de opslag iets tonen. Zonder enig open item blijft het blad
  zeggen dat er geen pakket is.
- De Packing list (Ctrl+Shift+P) doet hetzelfde: dezelfde inhoud, dezelfde knop, en na de opslag
  wordt dezelfde tab de Packing list van het pakket.
- Een nieuw pakket (*File › New package*) heeft nog geen plek. Het paneel zegt dan "Not saved yet"
  en geen lege plek. Er is ook geen *Arrival report*, want het pakket kwam nergens vandaan.

## Aanvulling 2026-12-24: een los item slaat alleen zichzelf op
Besluit van de lead. Een nieuw item (of een nieuwe toets) dat in geen pakket zit, wordt opgeslagen zoals
Word een document opslaat: alleen zichzelf met zijn eigen bestanden, in zijn eigen nieuwe bestand. Een
pakket dat daarnaast open is, gaat nooit mee en verandert niet. Na de opslag als zip is het een eigen
pakket. Het item aan het open pakket toevoegen is een aparte actie, geen bijwerking van Ctrl+S.
- *Add to package…* houdt het tabblad met zijn undo-geschiedenis als alle namen blijven. Moet een
  naam of identifier veranderen, dan opent de vraag opnieuw en zegt de statusbalk dat undo niet tot
  vóór het toevoegen gaat: eerdere stappen zouden naar bestanden van anderen wijzen.

## Aanvulling 2026-12-26 (doorloop 2026-12-26c, M1): met niets open maakt *Shared text* een pakket
Context: de starttegel *Shared text* staat inmiddels wel op het startscherm (§3 zei nog dat hij uit
bleef). Met niets open deed een klik erop niets zichtbaars: alleen een schermlezer hoorde "Open a
package first: the sheet shows the items of a package.", een zin over het blad, niet over de tegel.
Besluit (ontwerper-b, M-punt binnen de opdracht van de lead): staat er niets open, dan maken de tegel en
*File › New › Shared text* eerst een nieuw, leeg pakket, zoals *File › New › Empty package*, en zetten
de gedeelde tekst daarin. De Packing list van het nieuwe pakket en de tekst openen elk als tab; de tekst
staat vooraan. Met losse, nog niet opgeslagen vragen blijft de aanvulling van 2026-12-19 gelden: eerst
opslaan.
