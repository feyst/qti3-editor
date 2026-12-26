# Doorloop testen.md 1–30 in WebKit (2026-12-26)

Op main 126eea37, als docent, met een tijdelijk Playwright-script dat elke stap in Chromium en WebKit
naast elkaar uitvoerde (plus de downloadmodus van Safari/Firefox en de Mac-toetsen). Alleen verschillen
tellen; Chromium zelf is door ontwerper-b doorlopen. Playwright-WebKit is niet de echte Safari of
Tauri-webview: native dialogen, het klembord en het schermtoetsenbord zijn hier niet beproefd.

## Bevindingen

| Stap | Wat | Zwaarte | Stand |
| --- | --- | --- | --- |
| 25 | Met de cursor in de pop-uptekst ging de eerste klik op "Alternatives for this paragraph…", "Delete" en "More" verloren. Bij het verlaten van de tekst verdwijnt een notitie in de marge, de pagina verspringt ongeveer 19 px en WebKit houdt de knop niet op zijn plaats (geen scroll anchoring). | M | Opgelost. Gezien bij "Alternatives" en "Delete"; "More" staat op dezelfde plek en is uit voorzorg meegenomen |
| 23 | Met de pseudo-taal ar-XA opent het menu van een toetsrij (Shift+F10) aan de verkeerde kant. Met he, ar en fa staat het goed; het raakt alleen de testtaal. | L | Niet aangepast |

Geen H-punten.

## Gelijk aan Chromium, of alleen een verschil in de meting

Stappen 1–22, 24 en 26–30, downloaden, afsluiten en de Mac-toetsen gedragen zich hetzelfde.

- Stap 14: alleen WebKit meldde "The import report is copied"; headless Chromium mag het klembord niet
  gebruiken.
- Stap 29: Tab komt in WebKit eerst langs "Read aloud" en "Change…" en dan bij het eerste woord. Pakken,
  verplaatsen en neerzetten werkt. Alleen met een pijltje en Spatie zonder enige tussentijd (een script,
  geen mens) legde WebKit het woord terug.

## Volledige e2e-suite in WebKit

Alle specs (niet alleen `@webkit`), op 66da0455: 129 geslaagd, 3 gezakt, 7,9 min.

- `popup-undo`: de echte fout van stap 25, nu opgelost.
- `rtl-matrix` (menu van een toetsrij): alleen de pseudo-taal, zie boven.
- `test-outline-toolbar`: slaagde bij herhaling op 126eea37 (wisselvallig).

Na de reparatie, op 126eea37: de `@webkit`-set 19 geslaagd in 1,2 min, binnen het budget.
