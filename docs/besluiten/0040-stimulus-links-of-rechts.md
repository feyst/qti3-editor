# 0040 — Stimulus links of rechts van de vraag: `qti-layout-row` en `qti-layout-col*`

Datum: 2026-12-04 · Status: besloten (2026-12-04) (spec-analist, op vraag van de lead)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: stap 9, variant C (bevinding 1, "links/rechts plaatsen"); ADR 0015 nr. 9 (plaatsing met
`data-stimulus-idref`); ADR 0019 (*Put side by side…*).

## Wat de spec zegt
- **Plaatsing van een stimulus** (`impl` §3.7.7, Shared Stimulus): zonder aanwijzing bepaalt de
  player waar de stimulus komt. Om de plaats vast te leggen zet de auteur in het item body een
  element (meestal een `div`) met `data-stimulus-idref="<identifier van de
  qti-assessment-stimulus-ref>"`; "best practice is to add a class="qti-shared-stimulus"". Beide
  staan niet in de XSD of de Shared Vocabulary, maar zijn geldig als vrij `data-*`-attribuut en
  klasse (ADR 0015).
- **Hetzelfde voorbeeld in `impl` §3.7.7** is precies links/rechts: `div.qti-layout-row` met twee
  `div.qti-layout-col6`; in de linker staat de lege docking-`div`, in de rechter de vraag. Het
  officiële voorbeeld `packaging/sharedStimulus/exemplar05.xml` en het BPIG-voorbeeld
  `unbelievable_night_item2.xml` doen hetzelfde.
- **Lay-outklassen** (`vocab§1.1.3`): rijen met twaalf kolommen, "specified on <div> elements in
  the qti-item-body". `qti-layout-row`, `qti-layout-col1` t/m `col12`, `qti-layout-offset1` t/m
  `offset11`. Een rij hoort niet meer dan twaalf kolommen (plus offsets) te bevatten. Rijen mogen
  in kolommen genest worden.
- **Schrijfwijze is onduidelijk in de spec.** De kop van `vocab§1.1.3.2` schrijft
  `qti-layout-col-*`, maar alle voorbeelden in `vocab`, `impl` en het voorbeeldcorpus en de
  officiële `layout-styles.css` gebruiken `qti-layout-col6` (zonder streepje). De stylesheet is wat
  players toepassen; daarom zonder streepje. Dit staat ook al in de stap 2-kaart: de patroonnotatie
  wordt niet aangeboden.
- XSD: een `div` met deze klassen mag interacties bevatten; nagerekend met libxml2 en Xerces.

## Voorstel
1. **Drie plekken plus "de player beslist"**, als zin op de stimulus (variant C):
   - *De player beslist*: geen docking-element.
   - *Hier*: een lege `div class="qti-shared-stimulus" data-stimulus-idref="S"` op de plek van de
     cursor (ADR 0015).
   - *Links* / *Rechts*: de vorm van `impl` §3.7.7:
     ```xml
     <div class="qti-layout-row">
       <div class="qti-layout-col6">
         <div class="qti-shared-stimulus" data-stimulus-idref="S"/>
       </div>
       <div class="qti-layout-col6">
         <!-- de rest van het item body -->
       </div>
     </div>
     ```
     Bij *Rechts* staan de twee kolommen omgekeerd. De docking-`div` staat **in** de kolom, niet
     als dezelfde `div` met beide klassen (zoals variant C voorstelt): zo is het gelijk aan het
     voorbeeld uit `impl`, en een player die de docking-`div` vervangt of opmaakt, raakt de kolom
     niet.
2. **Breedte**: standaard 6/6; in Properties ook 4/8, 5/7, 7/5 en 8/4. Altijd samen twaalf, geen
   offsets.
3. **Schrijfwijze**: altijd `qti-layout-colN` zonder streepje. Gelezen `qti-layout-col-N` blijft
   bewaard en telt niet als herkende vorm.
4. **Herkennen bij openen**: het item body bestaat uit precies één `div.qti-layout-row` met precies
   twee kolom-`div`'s die samen twaalf zijn, en één van de twee bevat alleen docking-elementen
   (een element met `data-stimulus-idref`, met of zonder `qti-shared-stimulus`). Dan toont de editor
   *Links* of *Rechts*. Ook herkend: de docking-`div` met de kolomklasse op hetzelfde element
   (aangevuld 2026-12-04, besluit lead: de editor bewaart de gelezen vorm van links/rechts, ook
   deze platte vorm, zolang de auteur de plaatsing (plek of breedte) niet wijzigt: lossless
   round-trip, geen stille herschrijving bij opslaan. Pas bij een wijziging schrijft hij de
   geneste standaardvorm). Al
   het andere is gewone lay-out (stap 2) met een of meer docking-elementen ("hier").
5. **Meer stimuli**: de stimuluskolom mag meerdere docking-elementen bevatten, in de volgorde van
   de `qti-assessment-stimulus-ref`'s.
6. **Zonder lay-out-CSS** valt de vorm terug op onder elkaar: *Links* wordt "stimulus boven de
   vraag", *Rechts* "stimulus onder de vraag". Properties zegt dat.
7. **Wisselen** tussen de plekken herschrijft alleen de wrapper-`div`'s; de inhoud van de vraag
   blijft dezelfde nodes (Ctrl+Z werkt).

## Open
- Of een smalle weergave (mobiel) de kolommen stapelt, is aan de player en de CSS; de spec zegt
  "responsive" maar legt geen breekpunt vast.
