# Desktop-doorloop als docent (Linux, echte Tauri-app), 24 december 2026

Build: conformance-testers debug-build van batch 30 (24-12 10:45), onder `xvfb-run` met tauri-driver; de GTK-vensters
bediend met xdotool. Zonder windowmanager: plaats en volgorde van vensters zijn niet beoordeeld.

## Doorlopen en in orde

- Save en Save as met het echte bestandsvenster: voorgestelde naam uit de vraag of het bestand, bestandsfilter,
  vervangvraag bij een bestaand bestand, Cancel laat alles staan ("Not saved yet", geen bestand).
- Open met het echte venster (ook na Cancel), Recent na een herstart en openen vanuit Recent.
- File > New window: tweede venster met eigen tabs.
- Exit met wijzigingen in twee vensters: elk venster vraagt, het gevraagde venster komt naar voren, Cancel houdt de
  app open; Save zonder plek opent Save as, Cancel daar houdt de app open.
- `kill -9` met onopgeslagen werk (nieuw, en opgeslagen met wijzigingen, met en zonder tweede vraag): na een latere
  herstart staat "Recovered: ..." op Start.

## Punten

| # | Punt | Eigenaar | Stand |
|---|---|---|---|
| H1 | Wie binnen ongeveer 20 s na een crash opnieuw start, ziet niets onder "Recovered" en het venster kijkt niet meer: het werk lijkt weg. | ontwerper-d | Opgelost: Start kijkt na 25 s nog een keer (`lateRecovery.ts`). |
| H2 | Na "Don't save" in het venster van waaruit Exit gekozen is, bleef dat venster bewerkbaar terwijl het andere nog vroeg. | ontwerper-d | Opgelost (review-delta): dat venster vraagt als laatste. |
| K1 | Een nieuw venster opent 800x600: werkbalk op twee regels, panelen dicht. | ontwerper-d | Opgelost: even groot als het venster waar het vandaan komt. |
| K2 | De vraag bij Exit zei niet om welke documenten het ging. | ontwerper-d | Opgelost: één naam in de zin, anders hooguit drie namen en "and N more". |
| K3 | Het venster van File > Open heette "Open package", ook bij een losse vraag; opslaan van een losse vraag heette "Save package". | ontwerper-d | Opgelost: "Open" en "Save as". |

Nagelopen in een nieuwe echte build (24-12 12:49): H1, H2, K1, K2 en K3. H2: bij Exit vanuit venster 1 vraagt venster 2
eerst en sluit na "Don't save"; venster 1 vraagt als laatste, typen komt tijdens die vraag niet in de tekst, en na het
antwoord eindigt het proces; de volgende start biedt niets "Recovered" aan.

## Sluitkruisje (echte app, 24-12)

Nagebootst met `WM_DELETE_WINDOW`, het bericht dat een windowmanager bij een klik op het kruisje stuurt. Alles in orde:

- Zonder wijzigingen: het venster sluit meteen en het proces eindigt.
- Met wijzigingen: "Save changes?"; nog eens op het kruisje klikken verandert niets; Cancel houdt het venster; "Don't
  save" sluit af en de volgende start biedt niets "Recovered" aan; Save opent "Save as" en sluit na het opslaan.
- Twee vensters: alleen het aangeklikte venster vraagt en sluit, het andere blijft ongemoeid. Ook het eerste venster kan
  dicht terwijl het tweede openblijft; met het laatste venster eindigt het proces.

## Nog met de hand op Windows en macOS

De CI-build controleert alleen dat de app daar bouwt. Met de hand, op elk platform:

1. Save, Save as en Open: titels ("Save as", "Open"), voorgestelde naam, bestandsfilter, vervangvraag, Cancel; een pad
   met spaties en accenten; "Folder of files".
2. Recent na een herstart: openen werkt zonder opnieuw te kiezen.
3. Sluitknop van het venster, met en zonder wijzigingen en met twee vensters (zoals hierboven).
4. File > Exit met wijzigingen in twee vensters: elk vraagt, het gevraagde venster komt naar voren, Cancel stopt.
5. New window: even groot als het eerste, niet precies erbovenop.
6. Proces geforceerd beëindigen (Taakbeheer, Geforceerd stoppen), meteen opnieuw starten: binnen ongeveer een halve
   minuut staat het werk onder "Recovered".
7. Windows: Alt+F4, en afmelden of afsluiten van de computer met onopgeslagen werk.
8. macOS: Cmd+Q, "Quit" in het appmenu en in het Dock (zie H3); Cmd+C, Cmd+V, Cmd+Z in de tekst; rode sluitknop.

| # | Punt | Eigenaar | Stand |
|---|---|---|---|
| H3 | macOS (niet getest, afgeleid uit de broncode van Tauri 2.12.7): de app houdt Tauri's standaardmenu, met het systeemeigen Quit. Dat stuurt geen sluitverzoek naar de vensters, dus Cmd+Q sluit waarschijnlijk zonder "Save changes?". De herstelkopie blijft wel bestaan. | ontwerper-d | Open. Voorstel: op macOS een eigen menu (standaardmenu met een eigen Quit-item dat de Exit van de app aanroept); vraagt een Mac om te testen. |

## Niet beoordeeld

- Slepen van bestanden, Windows en macOS.
- "Don't save" gevolgd door herstart en Exit zonder wijzigingen: die zitten in de rooktest van conformance-tester.
