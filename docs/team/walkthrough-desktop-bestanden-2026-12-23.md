# Walkthrough: bestanden op de desktop (ontwerper-d, 2026-12-23)

Basis: 0dc1772. Chromium 1440×900 via Playwright, e2e-build met het geheugenplatform in de desktopstand
(`os:linux,runtime:tauri`: Save/Save as met paden, "Open package folder…", Recent met paden). **Niet
beoordeeld:** de echte Tauri-bestandskiezers van het besturingssysteem en het echte schrijven naar schijf
(`atomic_write.rs`, `granted_paths.rs`); die vragen een handtest op een echte desktop. Het script staat
buiten de repo. De rol: een docent die een toets als map én als zip bewaart, bewerkt, sluit, weer opent en
na een gedwongen afsluiting herstelt.

## Wat de docent doet en ziet

1. **Opslaan als zip** (01, 02): Ctrl+S op een nieuwe vraag toont "Save" met Name, Where, Save as (One file
   (.zip) / Folder of files / This question only (.xml)). Na het opslaan staat links de naam van het pakket
   ("plants"), het pad (`/home/teacher/Toets/plants.zip`) en onderin "Saved 14:00".
2. **Opslaan als map**: File › Save as… met "Folder of files" schrijft `imsmanifest.xml` en `qe-item.xml` in
   `plants-folder`; het pakket heet daarna "plants-folder".
3. **Sluiten** (05): File › Close document sluit het tabblad; het pakketpaneel links blijft staan; Start
   zegt rechts bij Recent "Nothing opened recently."
4. **Zip weer openen en bewerken**: File › Open… met het pad opent de vraag, de statusbalk zegt "Saved"; typen
   geeft "Unsaved changes · kept for recovery"; Ctrl+S schrijft in het bestand ("Saved 14:00"), zonder dialoog.
5. **Map openen**: File › Open package folder… opent de map; de wijzigingen van de zip staan er niet in (het
   is een ander pakket). Open recent noemt "plants" en "plants-folder", op Start met het pad erachter.
6. **Gedwongen afsluiting** (12): na een onopgeslagen wijziging en een herstart staat op Start "Recovered:
   plants-folder … A recovered copy is available." met Open recovered version en Discard. Het herstelde
   pakket opent met de onopgeslagen tekst en het oude pad.
7. **Opslaan na herstel** (14): Ctrl+S toont "Name this item – Title" met een leeg veld, terwijl de vraag in de
   pakketboom al een naam heeft.

## Wat goed werkt

- Zip en map zijn twee gelijkwaardige keuzes met uitleg; een pakket onthoudt zijn pad en vorm, zodat Ctrl+S
  zonder dialoog in hetzelfde bestand of dezelfde map schrijft.
- Recent en herstel noemen het pad, dus de twee pakketten zijn uit elkaar te houden.
- Herstel na een gedwongen afsluiting zet de tekst terug, met het doel (pad) waar het naartoe terug moet.

## Wat de docent hindert

| # | Ernst | Wat | Waar | Eigenaar | Status |
|---|---|---|---|---|---|
| 1 | H | **Start zegt "Nothing opened recently." direct na opslaan en sluiten**, terwijl het pakket net is opgeslagen; Recent is pas na een herstart gevuld. De docent die zijn bestand wil terugvinden, ziet het niet. | 05 | ontwerper-d | **opgelost** (Recent wordt na elke opslag ververst) |
| 2 | H | **Het eerste Ctrl+S van een vraag in een open pakket toont een leeg veld "Title"** terwijl de pakketboom de vraag al bij zijn eerste regel noemt; Save blijft grijs tot de docent iets typt. Hetzelfde geldt voor Export. | 14 | ontwerper-d | **opgelost** (het veld begint met de naam uit de boom; leeg laten kan niet) |
| 3 | K | **Close document sluit het tabblad, niet het pakket**: het pakketpaneel links blijft staan en Start zegt "Nothing open" rechts. Een docent die "dicht" bedoelt, ziet nog zijn pakket. Er is geen "Close package". | 05 | ontwerper-d | **opgelost** (File › Close package sluit het pakket met alle tabbladen; bij onopgeslagen wijzigingen Save / Don't save / Cancel voor het hele pakket) |
| 4 | K | **Zip en map hebben op Start geen verschil**: "plants" en "plants-folder" staan onder elkaar; alleen de naam en het pad zeggen dat het een map is. | 12 | ontwerper-d | **opgelost** (icoon plus "Zip file" / "Folder" bij elke Recent-regel, ook in de toegankelijke naam) |
| 5 | K | **Herstelkop "Recovered: plants-folder"** noemt het pakket, niet de vraag die onopgeslagen is. | 12 | ontwerper-d | **opgelost** (kop "Recovered: <vraag> (in <pakket>)") |
| 6 | K | **De twee pakketten van de zip en de map zijn in dezelfde sessie niet te onderscheiden in het paneel** (alleen het pad onder de naam). | 02, 04 | ontwerper-d | **opgelost** (de map staat onder de naam, in het midden ingekort, volledig als tooltip en voor de schermlezer) |

## Opgelost in deze ronde

- 1 en 2: `apps/web/e2e/desktop-files.spec.ts` (2 tests); `open-like-word.spec.ts` verwacht nu het
  voorgevulde veld. Punt 2 komt alleen voor bij een vraag zonder titel in een open pakket, zoals na herstel.
- `status-per-tab.spec.ts` zocht het menu-item "Short answer" met exacte naam; sinds de beschrijvingen in
  het menu "New in this package" (ontwerper-b) is de naam langer. Aangepast aan de beginletters.
- `import-qti2.spec.ts` verwachtte "1 warning needs your attention"; sinds de melding "Picture not found"
  (ontwerper-b-testen-fixes) is dat "1 error and 1 warning". Aangepast.

- 3 t/m 6: `apps/web/e2e/close-package.spec.ts` (6 tests).

## Schermafbeeldingen

Map `walkthrough-desktop-bestanden-2026-12-23/`: 02 (opgeslagen als zip), 05 (gesloten, Recent leeg), 12 (na
de gedwongen afsluiting), 14 (Name this item, leeg veld).
