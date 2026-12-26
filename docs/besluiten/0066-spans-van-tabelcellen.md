# 0066 — Spans van tabelcellen: 0 of negatief telt als 1, met een waarschuwing; hoogstens 12 bij het maken

Datum: 2026-12-22 · Status: aanvaard (lead, 2026-12-22, op advies van de spec-analist; punt 5 aangevuld en na een correctie van de spec-analist teruggedraaid naar error, dezelfde dag). Vult aan:
ADR 0055 (rij `colspan`/`rowspan`), regel TABLE-01.

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Vraag
Uit de spec-review van de tabelketen (spec-analist, 2026-12-22): een cel met `colspan="0"`,
`colspan="-1"` of `rowspan="0"` komt zonder melding door. De editor bewaart de waarde, maar rekent er
in zijn raster mee alsof hij 1 is. Daarnaast weigert de editor spans boven 12 (`TABLE_MAX_SPAN`); dat
staat nergens als besluit.

## Wat de spec zegt
- **XSD:** `td/@colspan`, `td/@rowspan`, `th/@colspan` en `th/@rowspan` zijn `xs:int` (ASI 3.0.1-XSD,
  `TDHDType`). Elke gehele waarde, ook 0 en negatief, is XSD-geldig.
- **Informatiemodel:** info§5.140.5 (rowspan) en info§5.140.6 (colspan): datatype Int, met als
  beschrijving alleen "The number of rows/columns that the cell is to span". **De spec laat open** wat
  0 of een negatief getal betekent. Er is ook geen bovengrens.
- **col en colgroup:** `col/@span` en `colgroup/@span` zijn ook `xs:int` (ASI 3.0.1-XSD, `ColDType` en
  `ColGroupDType`), zonder Schematron-regel in de XSD. Het informatiemodel verbiedt het wel: de
  Description van info§5.31 (col) en info§5.32 (colgroup) zegt "may have a span content attribute
  specified, whose value must be a valid non-negative integer greater than zero". De attribuutrijen
  info§5.31.1 en info§5.32.1 zeggen alleen "the number of columns spanned". TABLE-01 meldt een span ≤ 0
  daar als fout (`span-not-positive`).
- **HTML (buiten spec/docs, niet lokaal gecontroleerd):** in de HTML Living Standard moet colspan groter
  dan 0 zijn, en betekent rowspan="0" dat de cel doorloopt tot het einde van zijn rijgroep. Een browser,
  en dus elke player die HTML toont, kan zo'n cel daardoor anders tonen dan de editor hem rekent.

## Besluit
1. **Lezen en bewaren:** een gelezen waarde blijft zoals hij is (verliesvrij, ADR 0013). De editor
   schrijft hem ongewijzigd terug zolang de auteur de cel niet aanraakt.
2. **Rekenen:** in het raster van de editor (`spanNumber`, tableGrid.ts) telt een waarde die geen
   geheel getal ≥ 1 is als 1. Zo werkt het al.
3. **Melden:** TABLE-01 krijgt een variant voor cellen, met niveau **warning** (niet error, want de
   waarde is XSD-geldig):
   - `cell-span-not-positive`: `td` of `th` met `colspan` < 1 of `rowspan` < 1. Tekst (Engels, de
     woordenlijst volgend): "This cell spans {value} {columns|rows}. It is shown as a cell of one
     {column|row}, and a player may show it differently."
   - Fix `fix.TABLE-01.span-one`, die al bestaat ("Make the span 1"): de waarde wordt `1`. Beter is
     het attribuut weg te halen, want 1 is de standaardwaarde; dat kiest de bouwer.
   - Spec-refs van TABLE-01 aanvullen met info§5.140.5 en info§5.140.6.
4. **Maken:** de commando's die spans zetten (Merge cells, Merge right/below, de velden Spans columns
   en Spans rows) gaan hoogstens tot **12** (`TABLE_MAX_SPAN`). Dat is een eigen keuze, geen spec-regel.
   Het past bij de grens van 12 kolommen in Insert › Table (`TABLE_MAX_COLUMNS`; voor rijen is die 30)
   en houdt het raster te overzien. De melding `editor.page.cmd.table.spanTooBig` noemt het getal al. Een
   gelezen span boven 12 wordt bewaard en **niet** gemeld, want hij is geldig.
5. **col en colgroup:** `span-not-positive` blijft een **error**. De XSD staat een span ≤ 0 toe
   (`xs:int`), maar info§5.31 en info§5.32 verbieden het met "must". Dat is dezelfde grond als bij
   `col-and-colgroup` (info§5.142.3/.4, XSD-geldig, error). Daarin verschillen col en colgroup van cellen:
   voor `td`/`th` zegt het informatiemodel niets over de waarde (zie "Wat de spec zegt"), dus daar is het een
   warning. Een eerdere versie van dit punt (dezelfde dag) maakte er een warning van, op grond van alleen
   de attribuutrijen §5.31.1/§5.32.1. Dat was een onjuiste lezing (spec-analist) en is teruggedraaid.

## Gevolgen
- **model-validatie:** `span-not-positive` blijft een error, en daarvoor hoeft niets te veranderen. De variant `cell-span-not-positive` in `rules/markup.ts`, de tekst in
  `messages.en.ts`, de fix in `fixes-more.ts`, de spec-refs in de regelbron (`spec/rules`, daarna
  `generated/rules.ts`). Test met titel `[asi-3.0.1:td/@colspan | asi-3.0.1:td/@rowspan] … (info§5.140.5,
  info§5.140.6, ADR 0066)` voor de waarden 0, -1, 1 en 13. `col span="0"` blijft een error, en de
  bestaande test daarvoor blijft staan.
- **frontend:** geen wijziging.
- **Matrix:** geen nieuwe rijen. De test hierboven komt bij de bestaande rijen `td|th/@colspan` en
  `td|th/@rowspan`.
