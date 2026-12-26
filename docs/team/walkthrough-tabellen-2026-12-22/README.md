# Walkthrough tabellen als docent (ontwerper-a, 2026-12-22)

Basis: main b469f4d. Webbuild in Chromium, 1440×900. Script:
`/home/mark/qti3-work/ontwerper-a/walk/zz-table-walk.spec.ts` (niet in de repo). Klembord via
synthetische `copy`- en `paste`-gebeurtenissen, net als `table-clipboard.spec.ts`; een echte
spreadsheet is dus niet gebruikt, wel de HTML die Excel op het klembord zet.

Stand 26-12-2026 (ontwerper-a, main 387cc969): de open punten in de kolom Status zijn opnieuw nagelopen in de webbuild; de oude doorloopscripts bestaan niet meer. Punten die al als opgelost stonden, zijn niet opnieuw nagelopen.

## Wat de docent doet

1. Een nieuw item, een zin, dan **Insert › Table…** (3 × 3, met kopregel).
2. De tabel vullen met typen en Tab ("Planet, Moons, Distance", "Earth 1 150", "Mars 2 228"), en Tab in de laatste cel.
3. Een kolom invoegen via **Format › Table**, een rij via het blokmenu (**Shift+F10**), en rechtsklikken op een cel.
4. Een bijschrift en een kopkolom zetten in Properties, en het bijschrift op het vel aanvullen.
5. Twee cellen samenvoegen met Shift+pijl en Format › Table › Merge cells, en cellen selecteren met de muis.
6. Kopiëren naar een spreadsheet: een blok cellen, en Ctrl+A in een cel.
7. Plakken uit een spreadsheet: een Excel-blok in één cel, alleen tab-gescheiden tekst, een blok over een selectie die niet past, en een blok dat groter is dan de tabel.
8. Een tabel in een cel (Insert › Table… met de cursor in een cel).
9. Uit de tabel naar beneden, Enter in een cel, Esc, Delete op geselecteerde cellen, Ctrl+Z en Delete table.
10. Kijken naar de XML, Check (F7) en Preview.

Ernst: **B** blokkeert, **H** hinderlijk, **K** klein. De eigenaar is een voorstel; de lead verdeelt.

## Wat goed werkt

- **Insert › Table…** is een klein dialoogvenster zoals in Word: rijen, kolommen, "The first row names the columns" (standaard aan) en een bijschrift. De uitleg zegt in gewone woorden waarom een kopregel en een bijschrift helpen (02).
- Na OK staat de cursor in de eerste cel. Een schermlezer hoort "Table inserted, 3 rows and 3 columns."
- Tab en Shift+Tab gaan van cel naar cel. Tab in de laatste cel maakt een nieuwe rij, zoals in Word, met de melding "Row added." (04).
- **Format › Table** heeft alles bij elkaar: rijen en kolommen invoegen en verwijderen, samenvoegen, splitsen, een kopkolom en de tabel verwijderen. Een uitgeschakeld item zegt waarom ("Select two or more cells first: …", "This cell is not merged.") (05). Het blokmenu (Shift+F10) heeft dezelfde items (06).
- Elke handeling wordt aangekondigd: "Column added.", "Cells merged. …", "Text of 3 cells deleted.", "Table deleted."
- Een cel kan meer alinea's hebben: Enter in een cel maakt een nieuwe alinea in de cel, zoals in Word.
- Plakken uit Excel in een cel vult de cellen vanaf daar. Als het blok groter is, groeit de tabel met rijen en kolommen ("12 cells pasted.") (17). Dat is wat Word ook doet.
- Een blok dat niet in de selectie past, wordt geweigerd met de reden en wat de docent kan doen: "Nothing pasted: the copied block is 2 rows by 2 columns and the selection is 2 by 1. Select as many cells as you copied, or put the cursor in one cell."
- Kopiëren levert zowel een HTML-tabel als tab-gescheiden tekst op ("Planet\nEarth"), dus een spreadsheet kan het plakken.
- Een tabel in een cel werkt (18). De XML is XSD-geldig met beide validators uit `spec/tools`.
- De schermlezer krijgt een echte tabel met als naam het bijschrift, met columnheader en rowheader voor de kopcellen (log `ARIATABLE`).
- Ctrl+Z haalt een verwijdering van celtekst terug.

## Wat een docent hindert

Nagelopen op b03eb093 (2026-12-26, frontend-properties), webbuild in Chromium, met eigen
tijdelijke Playwright-scripts (niet in de repo; de scripts van ontwerper-a bestaan niet meer). Alle punten
hieronder zijn in de browser nagedaan. "Wat goed werkt" klopt nog (`table-edit`, `table-clipboard`,
`table-cells` en `table-keyboard` slagen), op één ding na: *The first row names the columns* staat
in het dialoogvenster nu standaard **uit** (besluit na dit verslag). Stap 8 (tabel in een cel) werkt nog.
De schermafbeeldingen zijn van b469f4d.

| # | Ernst | Wat | Waar (schermafbeelding) | Eigenaar | Status |
|---|---|---|---|---|---|
| 1 | B | **Onder een tabel aan het eind kun je niet verder typen.** Insert › Table… zet geen lege alinea na de tabel. Als de tabel het laatste blok is ("Table. Block 2 of 2"), blijft de cursor bij pijl omlaag in de laatste cel, en "After" komt in die cel terecht. Ctrl+End gaat ook naar de laatste cel. In Word staat er na een tabel altijd een alinea. De docent kan de vraag dus niet onder de tabel zetten. | 21 | ontwerper-d | opgelost (b03eb093): na een tabel staat een lege alinea; pijl omlaag in de laatste cel en typen komt onder de tabel |
| 2 | H | **De tabel heeft in de editor lijnen, maar de leerling ziet er geen.** Op het vel staan rasterlijnen. Look › Border staat standaard uit, en in Preview (Citolab) staat de tabel zonder één lijn (20). Wat de docent ziet, is niet wat de leerling krijgt. Word geeft een nieuwe tabel standaard randen. Voorstel: Border standaard aan bij Insert › Table…, of het vel tekent de lijnen pas als Border aan staat (bijvoorbeeld gestippeld zoals de hulplijnen in Word). | 12, 20 | ontwerper-d | opgelost (b03eb093): een nieuwe tabel heeft standaard lijnen (`qti-bordered`, *Lines around the cells* in Properties); Preview toont ze |
| 3 | H | **Rechtsklikken op een cel geeft geen tabelmenu.** Er verschijnt alleen het menu van de browser (`contextmenu` wordt niet afgevangen). In Word is rechtsklikken de gewone weg naar Insert, Delete en Merge Cells. Het blokmenu bestaat al (Shift+F10, 06); open dat ook bij rechtsklikken. | 06 | ontwerper-d | opgelost (b03eb093): rechtsklik geeft het blokmenu met Insert, Delete, Select, Merge en Split |
| 4 | H | **Het pad in Properties zegt "Table › Block › Block › Block".** In een cel staat bovenaan "Paragraph · Item text › Table › Block › Block › Block". De drie keer "Block" zijn de groep rijen, de rij en de cel. Docenttaal: "Table › Row 2 › Cell 3" (of "Header row" en "Header cell"). | 03, 05, 21 | frontend-properties | opgelost (b03eb093): "Item text › Table › Table body › Row 1 › Cell 2". Rest: na Esc (cel geselecteerd) heet de kop van het paneel "Block" |
| 5 | H | **Lege kopcellen worden niet gemeld.** Na het invoegen van een kolom en na een groot plakblok heeft de kopregel lege kopcellen. Ook de kopkolom heeft lege kopcellen (de lege rij). Check (F7) zegt "No problems". Een schermlezer leest bij die kolom dan geen naam voor. Een Tip of Warning ("This column has no name; a screen reader reads nothing with its cells") past hier, met een knop om de cel te vullen. | 17, log `ARIATABLE` | qti-spec-analist (eerst) | opgelost (b03eb093): Check geeft een Warning "This header cell is empty…" |
| 6 | K | **Meervoud in de meldingen.** "2 cells selected: 1 rows and 2 columns.", "The cell spans 2 columns and 1 rows.", "Pasted from plain text: 1 paragraphs, 0 lists (0 items), 0 tables." Gebruik de meervoudssleutels; "0 lists (0 items), 0 tables" kan weg. | 11, 12, 18 | ontwerper-d | opgelost (b03eb093): "2 cells selected: 1 row and 2 columns."; de balk zegt alleen "Pasted from plain text." |
| 7 | K | **Tab-gescheiden tekst wordt geen tabel en verliest de tabs.** Plakken van alleen `text/plain` "A\tB\n1\t2" (zoals uit een tekstbestand of een kale spreadsheet-export) levert "A B 1 2" in één cel op, met de balk "Pasted from plain text". Met de cursor in een tabel zou dit de cellen moeten vullen, net als de HTML uit Excel. | 18 | ontwerper-d | opgelost (b03eb093): tab-gescheiden tekst vult de cellen ("4 cells pasted.") |
| 8 | K | **Ctrl+A in een cel selecteert niets.** Er worden 0 cellen geselecteerd en kopiëren levert niets op. In Word selecteert Ctrl+A het hele document. Er is ook geen "Select table", "Select row" of "Select column" in Format › Table, zoals Word die in Table Layout › Select heeft. | 05 | ontwerper-d | opgelost (nagelopen op 387cc969, 26-12): Ctrl+A kiest de cel, nog eens de tabel |
| 9 | K | **Shift+pijl selecteert pas cellen aan de rand van een cel.** Shift+Right aan het begin van "Planet" selecteert eerst tekens; pas aan het eind gaat de selectie over naar cellen. Dat is zoals Word, maar de docent die een blok van 2×2 wil plakken, krijgt zo makkelijk een selectie van 2×1 en dan de weigering. De weigering legt het uit, dus het is klein. Een sneltoets om de huidige cel als cel te selecteren (Word: Shift+End aan het eind van de cel, of de muis links in de cel) zou helpen. | log `PASTEOVER` | ontwerper-d | blijft zo (zoals Word); *Select cell* staat in het menu |
| 10 | K | **"A cell cannot span past the last row of the header, the body or the footer."** Bij Merge cell with the cell below in de kopregel. "Header, body, footer" zijn de HTML-delen van een tabel; een docent kent alleen "de kopregel". Voorstel: "A header cell cannot be merged with a cell below the header row." | 05 | ontwerper-d | opgelost (b03eb093): "A cell cannot be merged with a cell in another part of the table: the header row, the body and the footer stay apart." |
| 11 | K | **Esc in een cel: de schermlezer hoort "Table", maar op het scherm verandert niets.** De live region zegt "Table. Block 2 of 2. Enter to edit, …". Op de schermafbeelding na Esc is de tabel niet gemarkeerd en zegt Properties nog "Paragraph" met de cel-instellingen. Een tweede Esc doet niets meer. Bovendien kiest Esc meteen de hele tabel. Voor een docent die met het toetsenbord een rij wil verplaatsen of verwijderen, zou cel › rij › tabel logischer zijn. | 22 | ontwerper-d | opgelost (b03eb093): Esc markeert de cel ("1 cell selected"), nog een Esc het tabelblok, met de melding erbij |

Niet als probleem opgenomen:
- De tabel in een cel kwam in een kopcel terecht, omdat de cursor daar stond. Dat is geldig QTI (XSD-geldig) en de keuze van de docent.
- Plakken over een selectie die niet past, wordt geweigerd waar Word het blok toch plakt. De weigering zegt waarom en wat de docent kan doen; dat is duidelijker dan wat Word doet.

## Schermafbeeldingen

Uitsneden als WebP; alleen wat een punt bewijst.

| Nr | Wat |
|---|---|
| 02 | opgelost (b03eb093): een nieuwe tabel heeft standaard lijnen (`qti-bordered`, *Lines around the cells* in Properties); Preview toont ze |
| 03 | opgelost (b03eb093): rechtsklik geeft het blokmenu met Insert, Delete, Select, Merge en Split |
| 04 | opgelost (b03eb093): "Item text › Table › Table body › Row 1 › Cell 2". Rest: na Esc (cel geselecteerd) heet de kop van het paneel "Block" |
| 05 | opgelost (b03eb093): Check geeft een Warning "This header cell is empty…" |
| 06 | opgelost (b03eb093): "2 cells selected: 1 row and 2 columns."; de balk zegt alleen "Pasted from plain text." |
| 09 | ongewijzigd (b03eb093): aan het eind van een cel selecteert Shift+pijl cellen, aan het begin tekens (zoals Word); *Select cell* in het menu helpt nu |
| 10 | opgelost (b03eb093): "A cell cannot be merged with a cell in another part of the table: the header row, the body and the footer stay apart." |
| 11 | opgelost (b03eb093): Esc markeert de cel ("1 cell selected"), nog een Esc het tabelblok, met de melding erbij |
| 12 | Samengevoegd; de tabel op het vel met lijnen terwijl Border uit staat |
| 17 | Een blok uit Excel dat groter is dan de tabel: de tabel groeit |
| 18 | Tabel in een cel; de balk "Pasted from plain text: 1 paragraphs, …" |
| 20 | Preview: de tabel zonder lijnen |
| 21 | Pijl omlaag in de laatste cel: "After" staat in de cel, er is geen alinea onder de tabel |
| 22 | Twee keer Esc in een cel: geen zichtbare markering, Properties zegt nog "Paragraph" |
