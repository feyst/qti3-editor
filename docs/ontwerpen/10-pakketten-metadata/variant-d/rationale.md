# Rationale — stap 10, variant D "The register"

## Het idee
Een pakket is een verzameling bestanden met bij elk bestand een etiket. Dat is een tabel. Dus is het
pakket één **register**: een rij per bestand, een rij voor het pakket zelf, en kolommen voor wat een
docent wil weten: naam, soort, titel, taal, trefwoorden, leerdoelen, wie het gebruikt, en of er iets
mis is. Je werkt erin als in een rekenblad: pijlen, Enter of F2 om een cel te wijzigen, Shift+pijl
voor meer rijen, Ctrl+D om de rij erboven over te nemen, Delete om weg te halen.

De manifest is geen rij en geen scherm. De editor schrijft hem. Wie hem wil zien, vraagt erom
(*View › Show the manifest*).

Het paneel links is geen bestandenlijst maar een lijst **weergaven** van het register: per soort, en
"Not used", "Missing", "With problems", "Added today", elk met een aantal. Wat openen en opslaan
deden staat op een eigen blad, het **verslag**.

## Voor wie
De docent met een pakket van acht items die een plaatje wil hernoemen, en de toetsredacteur met
tweehonderd items die de taal en de leerdoelen in orde moet maken voor hij het pakket levert.

## Waarom zo
- **Metadata is werk voor veel rijen tegelijk.** Een leerdoel hoort zelden bij één item. In een
  eigenschappenpaneel vul je het tweehonderd keer in; hier selecteer je de rijen en doe je het één
  keer, of je neemt de rij erboven over. Eén Ctrl+Z neemt het voor alle rijen terug.
- **Ongebruikt en ontbrekend zijn toestanden van een rij**, geen meldingen ver weg. "Not used yet"
  bij een net toegevoegd plaatje is gewoon een waarde in de kolom *Used by*. Een bestand dat er niet
  is, staat er als rode rij, met wie het nodig heeft. Enter lost het op.
- **Automatisch is zichtbaar anders.** Wat de editor uit het item afleidt staat in één grijs blok met
  het label "automatic", zonder invoervelden. De twee dingen die een mens moet zeggen (ook
  beoordeeld door een persoon of een ander programma, maker van de tool) staan eronder als gewone
  velden. Titel en taal zijn één ding: je wijzigt ze in het bestand, het etiket volgt.
- **Het verslag is een document, geen dialoog.** Na het openen van een 3.0.0-pakket wil je kunnen
  teruglezen wat er gebeurd is, ook na een uur werken. Vier rubrieken met een aantal: bijgewerkt,
  bewaard zonder scherm, kan niet worden opgeslagen, etiketten die iets anders zeggen dan het item;
  daarna de problemen. Na opslaan wordt het het opslagverslag.
- **Opslaan weigert niet, maar vraagt.** Met fouten is "Solve it first" de standaard en brengt je
  bij de eerste fout; "Save anyway" bewaart je werk en zet de fouten in het verslag.
- **Eén taal van werken met stap 9.** Het deelblad van stap 9 (variant D) is dezelfde vorm; het kan
  als extra kolommen of als tweede blad in dit register.

## Wat anders is dan een bestandsverkenner of een paklijst
Geen boom met mappen en geen controlelijst die je afloopt. De mappen zijn een deel van de naam; de
controle is een kolom. De nadruk ligt op bewerken in de breedte: dezelfde eigenschap voor veel
bestanden.

## Wat het kost
- **Mappen zijn minder zichtbaar.** Je ziet ze in de naam en verplaatst via F2; er is geen boom. Wie
  in mappen denkt, mist dat. Groeperen per map is beschreven, niet gebouwd.
- **Het paneel links wijkt af van ADR 0012**: daar is het een bestandenlijst. Hier staat die lijst in
  het register en bevat het paneel de weergaven. Het filterveld is gebleven.
- **Een cel wijzigen gaat via een kleine dialoog**, niet door in de cel te typen. Dat is één Enter
  meer, maar het geeft plek aan uitleg (wat is een CASE-adres) en werkt hetzelfde voor één rij en
  voor tweehonderd.
- **Acht kolommen zijn het maximum op een gewoon scherm.** Auteur, rechten, status en beschrijving
  staan alleen in Properties en zijn dus niet per kolom te vullen. Kolommen kiezen is beschreven.
- **Een item bewerk je hier niet.** Het prototype heeft geen item-editor; "Go to" bij de fout in
  pad 5 eindigt op de rij.

## Bevindingen bij het bouwen
1. **De engine dekt de brief.** Alles loopt via `packages/qti-model/src/cp`. Eigen code is er alleen
   voor verwijzingen in een document omzetten of weghalen bij "gebruik een ander plaatje" en "haal
   het uit het item"; daar is geen engine-functie voor. Voorstel aan model-pakket: `retargetReference`
   en `removeReferences`.
2. **De meldingen van het pakket (`cp.*`) hebben geen Engelse tekst in de engine**, anders dan de
   regelcatalogus. De zinnen in het verslag zijn nu van het prototype.
3. **`cp.variant-dropped` geeft alleen een aantal.** Voor het verslag (ADR 0015: de belangrijkste
   DRD-waarden noemen) leest het prototype de variant zelf uit vóór de upgrade. Dat hoort in de
   engine.
4. **Een etiket met een titel in een taal die het item niet (meer) heeft** geeft PKG-04. De editor
   moet bij een taalwissel van het item de titel in het etiket meeverhuizen; het prototype doet dat.
5. **Een los `webcontent`-bestand zonder gebruiker overleeft `finalizePackage`.** Daardoor kan
   "toegevoegd, nog niet gebruikt" een toestand zijn in plaats van een fout.
6. **PKG-01 voor een bestand dat geen resource noemt is een error.** Voor een docent is het een
   bestand dat over is. De oplossing is één toets; de ernst is hoog voor wat het is. Vraag aan
   spec-analist: warning?
7. **De XSD-controle draait niet in de browser.** Het prototype controleert met de regelcatalogus;
   de test haalt daarna elk geschreven bestand door libxml2 en Xerces. In de app hoort de
   XSD-controle bij opslaan in de platformlaag.
8. Het pakket van 200 items opent in ruim een halve seconde; een pijltoets kost 17 ms sinds een
   gewone verplaatsing alleen twee cellen en Properties bijwerkt.

## Niet gebouwd
Zie `kaart.md` ("beschreven"): keuzelijst voor de soort pakket, `setOfGUIDs`-attributen, groeperen
per map, kolommen kiezen, onleesbaar pakket, "Add as a catalog card…" voor een bestandsvariant, de
overige resource-typen, externe LOM-bestanden in het voorbeeld, QTI 2.x.

## Getest
`node bron/test.mjs`: de zes paden van de brief met alleen het toetsenbord, in Chromium en WebKit; axe
(WCAG 2.2 AA) op elke toestand, ook donker en forced colors; elk opgeslagen XML-bestand (manifesten,
items, gedeelde teksten) door libxml2 en Xerces. Aantallen staan in `bron/README.md`.
