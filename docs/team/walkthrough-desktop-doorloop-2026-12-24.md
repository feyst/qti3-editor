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

De CI-build controleert alleen dat de app daar bouwt.

**macOS, eerst (H3).** Telkens met onopgeslagen werk in twee vensters:

- Cmd+Q: het venster vraagt "Save changes?", daarna het andere; Cancel stopt; na "Don't save" in beide is het proces weg.
- "Quit QTI 3 Editor" in het appmenu: hetzelfde.
- "Quit" in het Dock, en afmelden of de computer uitzetten: deze vragen **niet** (bekende beperking, zie H3).
- Na "Quit" vanuit het Dock biedt de volgende start het werk aan onder "Recovered" (binnen ongeveer een halve minuut).
- Het appmenu: About, Settings, Services, Hide; Cmd+W sluit het tabblad; volledig scherm (View) en de open vensters in
  het Window-menu.

**macOS: systeemmenu (H4).**

- Dezelfde menu's en items als de menubalk op Windows; grijs waar een commando niet kan; vinkjes bij panelen en thema.
- Elke sneltoets werkt precies een keer (probeer Cmd+B, Cmd+S, Cmd+Z, Cmd+W): vet gaat niet aan en meteen weer uit.
- Cmd+C, Cmd+V, Cmd+X, Cmd+A en Cmd+Z in de tekst, in een veld van het eigenschappenpaneel en in een dialoog.
- Met een dialoog open staan de menu-items uit.
- Twee vensters: het menu volgt het voorste venster; ook na het sluiten van het eerste venster.

**Windows en macOS: PCI-preview (batch 31, ADR 0071).** Op Linux automatisch getest; WebView2 en WKWebView alleen met
de hand.

- Open een pakket met een PCI-vraag, bij voorkeur met een module die een buurbestand (`./lib/…`) laadt.
- Kies in Preview of "Try the test" "Run the module": de module draait zichtbaar, neemt antwoorden aan en het buurbestand
  laadt.
- Het frame is een vaste pagina op `qti-pci://localhost/` (Windows: `http://qti-pci.localhost/`) die zichzelf met
  `document.write` vult. Blijft het leeg, kijk dan in de console op CSP- of sandboxfouten (Windows: F12; macOS: Develop >
  Web Inspector, als die aan staat).
- Wissel naar een andere vraag en terug: de module draait telkens opnieuw, zonder fout.
- Lukt dit niet, dan blokkeert dat "Run the module" op dat platform: melden aan de lead en de architect.

Daarna met de hand, op elk platform:

1. Save, Save as en Open: alleen het venster van het systeem (geen eigen venster ervoor), titels ("Save as", "Open"),
   voorgestelde naam, bestandsfilter, vervangvraag, Cancel; een pad met spaties en accenten; "Save as folder…" en
   "Save as single question…"; de venstertitel is "<document> — QTI 3 Editor".
2. Recent na een herstart: openen werkt zonder opnieuw te kiezen.
3. Sluitknop van het venster, met en zonder wijzigingen en met twee vensters (zoals hierboven).
4. File > Exit met wijzigingen in twee vensters: elk vraagt, het gevraagde venster komt naar voren, Cancel stopt.
5. New window: even groot als het eerste, niet precies erbovenop.
6. Proces geforceerd beëindigen (Taakbeheer, Geforceerd stoppen), meteen opnieuw starten: binnen ongeveer een halve
   minuut staat het werk onder "Recovered".
7. Windows: Alt+F4, en afmelden of afsluiten van de computer met onopgeslagen werk.
8. macOS: rode sluitknop.

| # | Punt | Eigenaar | Stand |
|---|---|---|---|
| H3 | macOS (niet getest, afgeleid uit de broncode van Tauri 2.12.7): Tauri's standaardmenu heeft het systeemeigen Quit, dat geen sluitverzoek naar de vensters stuurt, dus Cmd+Q sloot zonder "Save changes?". De herstelkopie bleef bestaan. | ontwerper-d | Gebouwd: op macOS een eigen menu met een eigen Quit (Cmd+Q) dat de Exit van de app aanroept, en een exit zonder code wordt tegengehouden zolang er een venster is. Nog op een Mac te controleren. Gat: Quit in het Dock en afmelden lopen via `terminate:`, en tao 0.37.3 heeft geen `applicationShouldTerminate`, dus de app kan dat niet tegenhouden. Geaccepteerd (lead, 24-12): de herstelkopie wordt 0,5 s na de eerste wijziging sinds het opslaan geschreven (daarna uiterlijk na 5 s) en de volgende start biedt "Recovered" aan. Bekend bij Tauri: [tauri#9198](https://github.com/tauri-apps/tauri/issues/9198). |
| H4 | macOS (uit de code): de app verborg de eigen menubalk, maar de commando's stonden niet in het systeemmenu. | ontwerper-d | Gebouwd: het systeemmenu komt uit het commandomodel (ADR 0012, ADR 0004). Nog op een Mac te controleren. |

## Niet beoordeeld

- Slepen van bestanden, Windows en macOS.
- "Don't save" gevolgd door herstart en Exit zonder wijzigingen: die zitten in de rooktest van conformance-tester.
