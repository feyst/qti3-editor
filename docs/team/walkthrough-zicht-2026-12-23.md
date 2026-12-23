# Doorloop eerste gebruik voor een docent die slecht ziet (23 dec 2026)

frontend-overig, op 04dd3b2, web-build (`vite --mode e2e`), Chromium met Playwright. Route: Start, nieuw
item, Multiple choice, vraag en drie antwoorden, goed antwoord, Scoring, Structure, XML, Preview, feedback-dialoog,
opdrachtzoeker, opslaan, paklijst. Per stap en per instelling gemeten (horizontaal scrollen buiten tabellen en
editorpagina, afgekapte tekst) en een schermafbeelding bekeken (werkmap `e2e/vis-*.png`, `e2e/fc-*.png`, niet
ingecheckt). Regressietest: `apps/web/e2e/vision-first-use.spec.ts`.

## 1. Zoom 200% (640x360) en 400% (320x256), WCAG 1.4.10

Geen horizontale schuifbalk op de pagina in een van de tien stappen en geen element dat buiten het venster
valt buiten een scrollcontainer; menubalk wordt één Menu-knop, dialogen blijven binnen het scherm, de
Preview-balk breekt zijn knoppen af.

- H1 Paklijst op 400%: "in no test" stond als kolom van losse letters (de tweede kolom van de regel kreeg 0
  breedte tussen `minmax(10rem, ...)` en de rest). Gedaan: onder 30rem staat het gebruik onder de naam
  (`package.css`, `.qe-pkg-lrow`).
- K1 Scoring op 200%: de puntentabel loopt horizontaal door ("Po..."); dat mag (tabel), maar de tabel heeft
  geen zichtbare aanwijzing dat er meer is. Niet veranderd.
- K2 400% met 256 pixels hoogte laat van de editorpagina maar een strook zien (menu, werkbalk en
  paginabalk nemen de ruimte); het bestaande reflow-criterium (document minstens half het venster) houdt dat in
  de hand. De vaste "Read aloud"-balk kost daar het meeste; voorstel voor de ontwerper: laat hem meescrollen.

- H1b Antwoorden op 400%: het invoerveld kreeg 20 px tussen letter en knoppen (axe `target-size` in WebKit op
  "Answer B"). Gedaan: onder 30rem staan "Picture" en "Mark correct" onder het veld (`app.css`,
  `.qe-ix-row`); het veld is dan 183 px.

## 2. Forced colors (Windows hoog contrast)

Alles blijft zichtbaar: focusring (dubbele zwarte ring, ook op invoervelden en de vraag), de actieve tab en
weergaveknop (dikke rand), keuzevakjes en het vinkje in de eigenschappen, "Mark correct" (met "✓" in de tekst
en `aria-pressed`, dus niet alleen kleur), geselecteerde tabelcellen (dikke rand), tekstselectie (systeemkleur)
en de dialoog. Plaatshouders staan in GrayText.
- K3 De gekleurde rand rond een geselecteerd tabelblok is dikker maar niet anders van kleur: wie alleen de
  rand ziet moet de dikte onderscheiden. Voldoet, geen actie.

## 3. Dark mode

axe (WCAG 2.2 AA) vond een fout.
- H2 De regel "Not right yet" in de paklijst: `#F1707B` op de hoverkleur `#303540` haalde 4,29:1. Gedaan:
  `--qe-error` in dark is nu `#F57F89` (4,84:1 op die achtergrond; hoger overal elders), in
  `tokens.css` en `tokens.json`.
- De afbeeldingen: de pagina blijft ook in dark een lichte "papieren" pagina, dus plaatjes met witte of
  transparante achtergrond blijven leesbaar; er is niets dat ze omkeert of dimt. Geen actie.

## 4. Tekstafstand (WCAG 1.4.12)

Waarden: regelhoogte 1,5, letterafstand 0,12em, woordafstand 0,16em, alinea-afstand 2em, via een toegevoegde
stylesheet. Niets valt weg, geen overlap, geen horizontaal scrollen.
- K4 In het paneel Properties wordt de waarde van de keuzelijst "Scoring" afgekapt ("Scored automatic"): de
  kolom is 165 px breed en een `select` kan niet afbreken. Alleen met deze tekstafstand zichtbaar. Voorstel:
  bij keuzelijsten label boven de lijst zetten (volle paneelbreedte). Niet gedaan: dat is een
  ontwerpkeuze voor alle paneel-eigenschappen.
- K5 Het zoekveld "Find a title or a file name" verliest bij deze afstand zijn plaatshouder-einde; de tekst is
  een hint, het veld heeft een label, dus geen verlies.

## Overig opgemerkt

- K6 In de margekolom blijft "To do: Mark the correct answer · in scoring rules" nog even staan nadat het
  goede antwoord gemarkeerd is (statusbalk ook: "1 to do"). Valt buiten dit onderzoek; wel verwarrend voor wie
  met een vergroter kijkt. Naar de eigenaar van de margekolom.
