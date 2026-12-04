# Rationale — stap 6 template-items, variant D "Draws"

## Het idee
Een variabele vraag is een **samenvoegbrief**. In Word schrijf je één brief met velden (`«Voornaam»`) en
blader je daarna door de ontvangers om te zien wat ieder krijgt. Hier schrijft de docent één vraag met
velden (`«a»`, `«b»`) en zijn de "ontvangers" de **trekkingen**: vijf kolommen onder het vel, elk een
student met eigen waarden. Wat in een kolom staat komt uit de echte template processing met een seed, niet
uit een redenering van de editor.

De variabele ontstaat *op de plek waar je hem nodig hebt*: Alt+Shift+F in de zin (in Word de toets van
*Samenvoegveld invoegen*), Enter, en er staat een veld én een variabele "een geheel getal van 2 t/m 9". Er is
geen apart scherm waar je eerst variabelen declareert.

## Voor wie
Een docent rekenen, economie of natuurkunde die tien keer dezelfde som met andere getallen wil, en die
Word-samenvoegen of Excel kent. Hij hoeft niet te weten wat een declaratie, een base-type of een
template-regel is; hij moet wel kunnen zien dat elke student een maakbare vraag krijgt, en dat laat de tabel
zien. Wie regels schrijft, vindt ze in het Rules-blad van stap 4.

## Waarom zo
- **Eén handeling maakt drie dingen.** Alt+Shift+F + Enter levert de declaratie, de regel
  (`set-template-value` met `random-integer`) en het `printed-variable` op de cursorplek. De dialoog onthoudt
  de laatste soort en het bereik, dus de tweede variabele is twee toetsen. Pad 1 is dertien handelingen plus
  typen.
- **Soorten in gewone taal zijn alleen een begin.** "Een geheel getal van … t/m …", "een getal met n
  decimalen", "een van deze woorden", "uitgerekend". Elke soort is een startformule in de taal van stap 4; in
  Rules staat hij als `a := RANDBETWEEN(min: 2, max: 9)` met de zin ernaast. De docent leert de formuletaal
  dus door te lezen wat hij zelf maakte, niet vooraf.
- **Het antwoord als formule staat bij het antwoordvak.** `=a*b` in *Correct answer*, zoals een cel in Excel.
  Geen formule = een vaste waarde. Dat is het hele verschil tussen `qti-correct-response` en
  `qti-set-correct-response`, en de docent hoeft het niet te kennen.
- **De tabel is de controle.** Brief punt 5 vraagt trekkingen naast elkaar; hier is dat ook de plek waar je
  fouten ziet. De onderste rij, *A right answer scores*, speelt per trekking het juiste antwoord door de
  response processing. Geen antwoordformule: vijf keer 0, rood. Een voorwaarde die nooit lukt: "100, not met:
  defaults used". Een decimaal antwoord als 7.109999999999999 dat geen student kan typen: 0, met de uitweg
  (afronden) in Problems. Dat laatste vond ik pas doordat de tabel het liet zien; een docent overkomt
  hetzelfde.
- **Voorwaarden kiezen, niet schrijven.** *Condition* stelt voor wat bij de variabelen past ("a and b are
  different", "a + b is less than 20", "a is even"); een eigen formule kan ook. De melding over 100 pogingen
  staat in de dialoog, niet in een handleiding.
- **"Alleen als a even is" is één keuzerondje.** De spec maakt dit lastig: zichtbaarheid werkt alleen met
  een identifier-variabele die de *eigen naam* van de keuze bevat (SHOW-01, `info§5.132.4`). De editor houdt
  daarvoor één lijst bij (`SHOWN`) en schrijft de regel zelf. De docent ziet "only when a is even" bij het
  antwoord, en per trekking in Draws welke antwoorden er staan.
- **Geen tweede regel-editor.** Template processing staat in hetzelfde Rules-blad als response processing,
  erboven, onder een kop die zegt wanneer het gebeurt ("Before the student starts"). Zelfde formulebalk,
  zelfde zinnen, zelfde toetsen (ADR 0034).
- **Eigen regels worden nooit herschreven.** Herkenning is letterlijk: de standaardvorm opnieuw schrijven en
  vergelijken. Wat niet exact past, of een `If`/`Stop` die je zelf toevoegt, blijft staan zoals het is; het
  vel werkt dan door met regels erbij in plaats van een herschrijving.
- **Consistent met wat al besloten is.** Voorbeeldleerlingen als kolommen (ADR 0034, overgenomen uit C van
  stap 4) en de tabel "Who sees what" van mijn stap 5-variant hebben dezelfde vorm: kolomkop = toon het vel
  zo, rijkop = spring naar de bron. "Draw again" en "Lock" zijn de woorden van ADR 0014.

## Wat het opoffert
- **Geen overzicht van variabelen naast het vel.** Wie eerst zijn variabelen wil bedenken en daarna pas de
  tekst schrijft, moet toch een veld invoegen (of naar Scoring › Variables). De Draws-tabel is het overzicht,
  maar je bewerkt er niets in behalve via de rijkop.
- **De formuletaal komt vroeg in beeld.** `=a*b` is licht, een formule met een voorwaarde niet. Afronden hoeft
  de docent niet zelf te schrijven: bij een decimaal antwoord staat het veld *Decimals in the answer*
  (ADR 0029 §2d).
- **De lijst `SHOWN` is een uitvinding van de editor.** Een item van een ander pakket met een eigen
  identifier-variabele per keuze wordt wel gelezen en getoond ("X contains Y"), maar niet omgezet naar een
  voorwaarde in gewone taal.
- **Vijf trekkingen is geen bewijs.** Een voorwaarde die in 1 op de 500 gevallen faalt, zie je niet. De
  tests trekken er 300; in de app hoort een knop "Check 1000 draws" bij Problems (niet gebouwd).
- **Het paneel onder het vel kost hoogte.** Op een laag scherm is het vel klein; het paneel kan dicht (×) en
  terug via de statusbalk.

## Niet gebouwd, wel een plek (zie `kaart.md`)
`qti-template-inline`, een `else-if`/`else`-tak toevoegen, regels verplaatsen, cardinality/base-type zelf
kiezen in Variables, de overige keuze-elementen (zelfde Properties-sectie), MathML-voorbeeld met
`math-variable`, `qti-template-variable` in een PCI (3c), `qti-template-default` (stap 8).

## Bevindingen voor het team
1. **Zichtbaarheid van keuzes vraagt de identifier van de keuze zelf** in de templatevariabele
   (`info§5.132.4`). Een "schakelaar met de waarde YES" werkt wel voor een template-blok (dat heeft een eigen
   `identifier`), niet voor een keuze. De spec-brief zegt dit niet met zoveel woorden; het is een valkuil voor
   de bouw.
2. **Afrondingsstaart bij een float-antwoord.** `1.05 × 3` is als float `3.1500000000000004`; met
   `match_correct` scoort het goede antwoord dan 0. Dit is besloten in ADR 0029 §2d en hier gebouwd: een
   float-antwoord wordt gescoord met `qti-equal-rounded` (`decimalPlaces` uitgeschreven) en een berekende
   sleutel staat in `qti-round-to`. De docent ziet één veld, *Decimals in the answer* (standaard 2). Een
   bestand met `match_correct` op een float blijft zo tot de sleutel wijzigt (punt 7); EXPR-03 meldt het.
2a. **AUTH-17 (ADR 0044) meldt een vaste sleutel in een variërende vraag.** In pad 4 is dat de bedoeling
   ("It is a whole number" is altijd goed) en blijft de waarschuwing staan. De editor heeft geen manier om te
   zeggen "dit klopt in elke trekking". Vraag aan de jury of spec-analist: is dat nodig?
2b. **AUTH-18 (ADR 0044)**: de lijst `SHOWN` is hier één per item. Met twee interacties met dezelfde
   keuze-identifiers moet het één lijst per interactie worden; het prototype heeft per item één vraag.
3. **`qti-multiple` met de variabele zelf** (`SHOWN := SHOWN + naam`) werkt in onze engine ook als `SHOWN`
   nog NULL is; de catalogus geeft er geen melding op. Beide validators accepteren het.

## Getest
`node docs/ontwerpen/06-template-items/variant-d/bron/test.mjs`: Chromium en WebKit, alleen toetsenbord,
focus nooit op body, axe (WCAG 2.2 AA) per staat, ook donker en forced colors; alle geschreven XML geldig in
libxml2 en Xerces. Aantallen staan in `bron/README.md`.
