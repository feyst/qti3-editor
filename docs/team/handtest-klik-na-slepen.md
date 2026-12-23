# Handtest: eerste klik na slepen of Ctrl+C in een tabel (desktop)

**Uitkomst (architect, 23 dec): gedaan met echte invoer, geen klikverlies. De vraag aan de gebruiker
vervalt.**
- Build van 71237db. De stappen hieronder als e2e `apps/web/e2e/click-after-drag.spec.ts`: muis
  omlaag, in 12 stappen naar `c2`, omhoog, dan één klik. Ctrl+C en Ctrl+V als echte toetsen.
- Playwright `page.mouse` in Chromium en WebKit: stap 1 tot en met 5 en twintig rondes slepen
  (om de andere ronde met Ctrl+C) plus één klik. Elke eerste klik zette de cursor in de goede cel;
  Ctrl+V plakte `c1` en `c2` in de bovenste tabel.
- Chromium ook met CDP `Input.dispatchMouseEvent` (pressed, moved, released): twintig rondes, geen
  verloren klik.
- Herhaald (`--repeat-each=3`): 15 van 15 groen.
- Het verlies uit de eerdere meting kwam uit Xvfb met XTest. Daar verloor ook een kaal GTK-venster
  klikken (zie het teamdoc van de architect, 22 dec). Die opzet test de muisinvoer niet betrouwbaar.


**Waarom.** In Xvfb met XTest leek na het slepen van een celselectie (en na Ctrl+C) de eerste klik
in een andere tabel genegeerd te worden. Metingen (architect, 22 dec) laten zien dat XTest in die
opzet ook in een kaal GTK-venster klikken verliest. Alleen een test met een echte muis zegt of de
fout in de app zit. Doe de test in de desktop-app op Linux, en als het kan ook op Windows en macOS.

**Voorbereiding.** Start de app, kies *New › Item*, typ een regel tekst en voeg met *Insert › Table…*
twee tabellen van 2 x 2 in, zonder kopregel. Typ in de onderste tabel `c1`, `c2`, `c3`, `c4`.

| Stap | Doe | Verwacht |
| --- | --- | --- |
| 1 | Sleep in de onderste tabel met de muis van `c1` naar `c2`. | Beide cellen zijn blauw gemarkeerd. |
| 2 | Druk Ctrl+C. | Er verandert niets zichtbaar; de cellen blijven gemarkeerd. |
| 3 | Klik één keer in de linkerbovencel van de bovenste tabel. | De markering verdwijnt en de cursor staat in die cel. Eén klik is genoeg. |
| 4 | Druk Ctrl+V. | `c1` en `c2` staan in de bovenste rij van de bovenste tabel; de onderste tabel is ongewijzigd. |
| 5 | Herhaal stap 1 en 3 zonder Ctrl+C, en klik daarna tien keer afwisselend in de twee tabellen. | Elke klik zet de cursor; geen klik wordt overgeslagen. |

**Hoort zo (geen fout).** Druk je in cellen die al gemarkeerd zijn en sleep je, dan verplaats je
hun inhoud, zoals in Word (besluit lead, 22 dec).

**Melden.** Bij een afwijking: welk systeem, welke stap, en of een tweede klik wel werkt. Het
gereedschap van de XTest-metingen staat in `/home/mark/qti3-work/architect/klik/` (niet in de repo).
