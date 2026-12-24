# Desktopdoorloop toetsdeel als docent (Linux, echte Tauri-app), 24 december 2026

Ontwerper-a, op c570300. Build: `tauri build --debug --no-bundle` via `heavy.sh`, gestart onder `xvfb-run` met
tauri-driver (smoke-recept van conformance-tester, `apps/desktop/smoke/`). De GTK-vensters zijn met xdotool bediend.
Het sluitkruisje is nagebootst met `WM_DELETE_WINDOW`. Er draait geen windowmanager, dus de plaats van vensters is
niet beoordeeld. Het venster is 1280 breed.

Doorlopen: `docs/testen.md` stap 9 tot en met 12 (een toets met twee items, opslaan, opnieuw openen). Daarnaast
Try the test, en waar web en desktop verschillen: opslaan, Exit, herstel en PCI. De eerdere desktopdoorloop van
vandaag (`walkthrough-desktop-doorloop-2026-12-24.md`) staat hier niet opnieuw in.

Script en logs: `/home/mark/qti3-work/ontwerper-a/walk-desktop/` (`walk.mjs`, scenario's `toets`, `exit`,
`herstel`, `typing` en `pci`; `wmclose.py`; `run*.log`).

## Doorlopen en in orde

- **Toets maken** (stap 9 en 10). Tegel Test, dan "Add items…", beide items aanvinken, Add. Onder Section A
  staan beide items, met punten. Zie `walkthrough-desktop-toets-2026-12-24/07-test-with-items.png`.
- **Opslaan** (stap 11). Ctrl+S in het eerste item opent het Save-venster van de app en daarna het GTK-venster
  "Save as". In de zip zitten `imsmanifest.xml`, beide items en `qe-test.xml`. Na het opslaan hebben alle tabs
  geen punt meer, en de statusbalk zegt "Saved 17:05".
- **Opnieuw openen** (stap 12). Het sluitkruisje zonder wijzigingen sluit meteen. Na een herstart opent Ctrl+O
  de zip met Items 2 en Tests 1. Het pakket had een fout (de kortantwoordvraag had nog geen goed antwoord), dus
  de pakbon opende met de fout erin.
- **Exit en sluitkruisje** met onbewaard werk. Beide vragen "Save changes?". Cancel houdt de app open, en
  "Don't save" sluit af.
- **Herstel na `kill -9`.**
  - De eerste kopie komt na 0,5 s; tijdens doorlopend typen komt er elke 5 s een nieuwe. Gemeten: kopieën op
    0,6 s, 5,7 s en 10,8 s, en na het stoppen nog één. Dat klopt met `RECOVERY_FIRST_DELAY_MS` en
    `RECOVERY_DELAY_MS`. Wie binnen 5 s na de laatste wijziging crasht, verliest die laatste seconden.
  - Na een herstart staat "Recovered: …" na ongeveer 25 s op Start (`lateRecovery.ts`). "Open recovered version"
    geeft het item terug met de vraag en het goede antwoord.
- **PCI.** De desktopapp draait geen modules (ADR 0071, stap 2 volgt nog). Try it zegt dat duidelijk: "The desktop
  app does not run modules. The web version can." en "This custom question is not shown: its module has not been
  run." Er is geen knop "Run the module". De opslag van de app blijft ongemoeid.

## Punten

| # | Punt | Web of desktop | Voorstel |
|---|---|---|---|
| H1 | **Try the test werkt niet op desktop.** De toets toont: "The player could not show this test: The player showed no question." Oorzaak: `qti-test` haalt elk item op van een `blob:`-adres, en de CSP van de app staat in `connect-src` alleen `ipc:` en `http://ipc.localhost` toe (`apps/desktop/src-tauri/tauri.conf.json`). De pagina meldt `connect-src blob` (`h1-try-the-test-desktop.png`). In een proefbuild met `blob:` in `connect-src` werkt Try the test: "Part 1 · Section “Section A” · Question 1 of 2", met de vraag en de knoppen (`h1-met-blob-in-connect-src.png`). De rooktest dekt alleen Try it voor één item, niet de toets. | desktop | `blob:` toevoegen aan `connect-src`: dat zijn alleen adressen die de pagina zelf maakt. Een rooktestscenario `test-preview` erbij. Eigenaar: wie de CSP beheert (architect of conformance-tester). |
| K1 | **Opslaan vraagt twee keer naar naam en plaats.** Eerst het Save-venster van de app (Name "Rivers of the Netherlands", Where "Documents", Save as), dan het GTK-venster "Save as", dat opnieuw om naam en map vraagt. De naam uit het tweede venster wint: het pakket heet "rivers", niet wat in het eerste venster stond. In Word is er één venster. | desktop | Op desktop in het eerste venster alleen de vorm (zip, map, losse vraag) laten kiezen, en de naam uit dat venster als voorstel aan het GTK-venster meegeven. Of de vorm als bestandstype in het GTK-venster zetten. |
| K2 | **De opbouw van de toets breekt woorden af** bij een venster van 1280 breed: "Netherla nds", "unknow n" (`07-test-with-items.png`). Ook is "unknown" als punten voor een vraag zonder goed antwoord onduidelijk. | beide | Afbreken op woorden; de kolom Part, section, item breder. Bij de punten "no correct answer yet" of "–" met een uitleg. |
| K3 | **De statusbalk telt de toets als item:** op het tabblad van de toets staat vóór het opslaan "Item 3 of 3". Na het opslaan staat er "Test 1 of 1" en in het item "Item 1 of 2". | beide | Ook vóór het opslaan "Test 1 of 1". |
| K4 | **De venstertitel noemt alleen het document** ("• Unsaved work of a teacher.", "New test"). In de taakbalk en bij Alt+Tab is niet te zien dat het de QTI-editor is. | desktop | "New test – QTI 3 Editor", zoals Word dat doet. |
| K5 | **"Save changes?" zet de naam zonder aanhalingstekens:** "Unsaved work of a teacher. has changes that are not saved." Bij een naam die op een punt eindigt, leest dat als twee zinnen. | beide | De naam tussen aanhalingstekens: “…” has changes that are not saved. |
| K6 | **Herstel zegt 25 s niets.** Wie direct na een crash opnieuw start, ziet onder Recent "Nothing opened recently" en nog geen "Recovered". Na 25 s verschijnt het alsnog. Dat is opgelost als H1 van de vorige doorloop, maar in die 25 s kan de docent al denken dat het werk weg is, en opnieuw beginnen. | desktop | Zolang er een venster van een vorige sessie kan zijn: "Looking for work that was not saved…". Of kijken of het proces uit de levensteken-file nog bestaat, zodat het niet nodig is 20 s te wachten. |
| K7 | **`docs/testen.md` stap 3 klopt niet meer.** Alt+Q, "Multiple choice", Enter kiest de eerste optie "File › New › Multiple choice": een nieuw item, geen vraag in het huidige item. De vraag zelf staat als tweede optie, "Insert › Question › Multiple choice" (Ctrl+Shift+M). | beide | In testen.md "Ctrl+Shift+M" of de tweede optie noemen. Of in de zoeklijst Insert vóór File New zetten wanneer de cursor in een item staat. |

## Niet doorlopen

- Een tweede venster en Exit met twee vensters: dat stond al in de vorige doorloop.
- Try the test met tijdslimieten op desktop: geblokkeerd door H1.
- Windows en macOS: de checklist van de vorige doorloop blijft gelden. Voeg Try the test eraan toe, zodra H1
  opgelost is.
