# Variant C — "Pages and views"

## De richting in één zin

Het venster is één pakket: links de **pagina's** (vragen, genummerd zoals dia's), boven de
pagina een rij **weergaven** van de open vraag (*Write · Score · Try it*, de rest onder
"More views"), en geen documenttabs, geen lint en geen modusschakelaar.

## Voor wie

- **Docenten.** Zij kennen de indeling van PowerPoint: links de dia's, in het midden de dia
  waar je aan werkt, F5 om hem te "draaien". Een vraag is een pagina; een pakket is het
  bestand waar de pagina's in zitten. Drie weergaven volstaan voor het gewone pad: schrijven,
  punten geven, uitproberen.
- **Toetsconstructeurs.** Dezelfde schil, met alle acht weergaven als tab (*View › Show all
  views as tabs*), QTI-namen bij elk veld (*View › Show QTI names*), "More options" in
  Properties, en *Search commands* om elk commando op naam te vinden.

## Waarom zo

1. **Twee assen in plaats van één boom met tabs.** De voor de hand liggende schil (projectboom
   + documenttabs + lint + eigenschappenpaneel) laat de gebruiker op drie plekken zoeken naar
   "waar ben ik" en "wat kan ik hier". Hier zijn er twee vaste vragen met elk één plek:
   *welke vraag?* (links) en *welk aspect van die vraag?* (tabrij). Scoring, feedback,
   variabelen, toegankelijkheid, details en XML zijn geen panelen of dialogen die over de
   pagina heen vallen, maar volwaardige weergaven met de hele breedte.
2. **Weergaven lossen "eenvoudig versus expert" op zonder modus.** Er is één UI. Een docent
   ziet drie tabs en "More views"; wie een weergave uit dat menu kiest, krijgt hem als tab
   erbij. Niets is verborgen achter een instelling die je moet kennen, en de eenvoudige
   indeling wordt niet zwaarder van de volledigheid. De XML-weergave is standaard
   alleen-lezen; "Edit XML" past wijzigingen alleen toe als het resultaat geldig QTI 3 is.
3. **Preview is een weergave, geen apart venster.** *Try it* (F5) wisselt op dezelfde plek van
   schrijver naar leerling: antwoord geven, "Check answer", score, en uitklapbaar "How this
   score was worked out" met de variabelen. Het eigenschappenpaneel verdwijnt in die
   weergave, zodat duidelijk is dat je niets bewerkt. Naast elkaar of in een eigen venster
   kan via *View*, maar is niet de standaard: op een laptop is de breedte er niet.
4. **Menubalk + één werkbalk, geen lint.** Een lint past niet in de systeemmenubalk van macOS
   en dupliceert de menu's op Linux. De menubalk is hier het volledige register (negen menu's,
   alle functiegroepen), de werkbalk bevat alleen het gewone pad en verandert niet per
   weergave (opmaakknoppen worden buiten *Write* uitgeschakeld, ze verspringen niet).
   *Search commands* vervangt het bladeren door menu's: het toont elk commando met zijn
   menupad, zodat zoeken ook leert waar iets staat.
5. **Een los item is een pakket met één pagina.** Er is geen apart "los bestand"-concept om
   te leren. *New question* opent direct een lege pagina in een naamloos pakket. Een losse
   `.xml` openen kan ook: hij wordt als één pagina getoond en Save schrijft terug naar die
   `.xml`. Pas bij een tweede vraag of een afbeelding vraagt de editor om als pakket op te
   slaan. De keuze map / .zip / losse .xml valt bij het opslaan, niet bij het beginnen.
6. **De lege pagina is de handleiding.** Op een nieuwe pagina staat de cursor in "Type your
   question here" met daaronder één rij "How should students answer?" met de vier meest
   gebruikte antwoordtypen en "All answer types…". Geen illustratie, geen rondleiding.
7. **Opslagstatus is altijd zichtbaar en zegt wat waar is.** Desktop en Chrome/Edge: "Not
   saved yet" → "Saved" → "Unsaved changes". Firefox/Safari: de editor belooft geen Save die
   hij niet kan waarmaken. Ctrl+S opent "Download a copy", de statusbalk telt "3 changes
   since last download", het startscherm heet daar "Kept in this browser" en zegt erbij dat
   browsergegevens wissen die lijst leegt. De bestandsnaam van een download bevat datum en
   tijd, zodat de nieuwste kopie in de map Downloads te herkennen is. Sluiten met
   niet-gedownloade wijzigingen vraagt: Download… / Close, keep in browser / Cancel.
8. **Herstel na crash staat bovenaan het startscherm**, als melding met twee knoppen
   (Continue with this work / Discard it), niet als stille automatische heropening.
9. **Validatie zoals spellingcontrole.** De statusbalk toont altijd de stand; F8 opent de
   lijst, springt naar het veld en zegt wat er moet gebeuren; het object en de pagina in de
   lijst links dragen een foutvlag.

## Wat het opoffert

- **Eén document tegelijk per venster.** Zonder documenttabs kun je niet twee vragen naast
  elkaar zien; daarvoor is een tweede venster nodig. Voor wie veel kopieert tussen vragen is
  dat trager dan tabs.
- **De lijst links schaalt minder ver dan een boom.** Bij honderden vragen is een platte
  genummerde lijst lang. Er is dan een filter of groepering per map nodig; dat is niet
  uitgewerkt.
- **Weergaven versnipperen één vraag.** Feedback bij een keuze instellen betekent wisselen van
  *Write* naar *Feedback*. Snelkoppelingen in Properties ("Change in Score") verzachten dat,
  maar het blijft een stap meer dan een alles-in-één-paneel.
- **Geen lint betekent minder ontdekbaarheid met de muis.** Wie niet in menu's kijkt, ziet
  alleen de werkbalk. Dat wordt opgevangen door "More views", de snelrij op de lege pagina en
  *Search commands*, maar een lint toont meer zonder klikken.
- **F5 herlaadt in een browser de pagina.** De webversie vangt de toets af zolang de focus in
  de editor ligt; een gebruiker die de herlaadknop bedoelt, moet de knop van de browser
  gebruiken. Ctrl+N en Ctrl+W geeft een browser niet af; in de webversie hebben *New question*
  en *Close package* dus geen sneltoets.
- **Tijdstempel in de downloadnaam** geeft bij veel downloaden veel bestanden. Dat is de
  prijs voor nooit twijfelen over welke kopie de nieuwste is.

## Platformconventies

- **macOS:** de menubalk is de systeemmenubalk, met appmenu (About, Settings… ⌘,, Quit ⌘Q);
  in het venster staat geen menubalk. Sneltoetsen als ⌘S, ⇧⌘Z. Dialoogknoppen in
  macOS-volgorde (standaardknop rechts). Geen mnemonics.
- **Windows/Linux:** menubalk in het venster met Alt-mnemonics; Alt of F10 zet de focus op
  de balk, Alt+letter opent een menu. Settings onder Tools, About onder Help, Exit onder File.
- **Web:** menubalk in het venster op elk OS; sneltoetsen die de browser vasthoudt worden niet
  getoond.
- Bestandsdialogen zijn die van het OS of de browser; het prototype tekent een plaatsvervanger
  en zegt dat erbij.

## Wat bewust niet is gedaan

- **De inhoud van de weergaven Score, Feedback, Variables, Accessibility, Details en XML.**
  Ze tonen alleen wat erin komt (stappen 4–11). Ook de toets-samensteller is alleen in
  `kaart.md` en de menu's geplaatst, niet uitgetekend.
- **Tweede vraag, toets, shared text, bestanden, Open en Import** geven in het prototype een
  melding in de statusbalk in plaats van gedrag.
- **Naast-elkaar-preview, tweede venster, zoom, Settings, Help:** alleen als menu-item.
- **Submenu's.** De menu's zijn bewust vlak met tussenkopjes; of *Open recent* en *New* een
  submenu worden is een detail voor de bouw.
- **Slepen** (vragen ordenen, bestand op het venster laten vallen) is beschreven, niet gebouwd.
- **Smalle vensters** onder ongeveer 800 px: de panelen worden smaller, maar er is geen
  aparte indeling ontworpen.
- **Stijl:** niets nieuws. Het prototype gebruikt `../../00-visuele-richtlijn/definitief/tokens.css`.
  De iconen komen uit mijn stap-0-variant en zijn niet de definitieve set.
- **i18n:** de teksten staan hardcoded in het prototype.

## QTI-spec

Geen spec-gedrag ontworpen. De 22 interacties in "All answer types" volgen de startinventaris
in `docs/specs/04-qti3-scope.md`; de attributen onder "More options" zijn voorbeelden en zijn
niet tegen de XSD nagelopen. De gegenereerde XML in de XML-weergave is een schets.

## Hoe getest

Met Playwright (headless Chromium, 1280×800) het hele gewone pad doorlopen, grotendeels
**alleen met het toetsenbord**, met 60 controles, alle geslaagd, geen consolefouten:

- Tab vanaf het begin bereikt de menubalk en "New question"; Enter opent de editor met de
  cursor in de vraagtekst.
- Menubalk: Alt+I opent Insert en zet de focus op het eerste item; pijl omlaag, pijl
  rechts/links naar het buurmenu (ook met gesloten menu), Home/End, Enter, Escape terug naar
  de menutitel, letter springt naar een item.
- Multiple choice invoegen via het menu, prompt en keuzes typen met Tab ertussen, "Mark
  correct" met Enter.
- F8 opent Problems en zet de focus op de eerste "Mark correct"; statusbalk gaat van
  "1 error" naar "No problems".
- F5 naar Try it, keuze met spatie, "Check answer", score "1 of 1"; F5 terug.
- Tabrij met pijltjes; "More views" met toetsenbord openen, kiezen, Escape; F6 langs de regio's.
- Desktop: Ctrl+S opent Save, Enter slaat op, daarna slaat Ctrl+S zonder dialoog op;
  titel en statusbalk tonen gewijzigd/opgeslagen. Sluiten met wijzigingen vraagt om opslaan.
- Crash simuleren → herstelmelding → werk is terug.
- Firefox-flow: status "not downloaded yet", Ctrl+S opent Download, daarna telt de statusbalk
  wijzigingen; File-menu heeft Download en geen Save as; sluiten → "Kept in this browser".
- macOS-stand: appmenu vooraan, menu's met pijltjes.
- Met de muis: werkbalk *Insert question*, "Mark correct", Problems via de statusbalk.
- Schermafbeeldingen in licht, donker en 820 px breed nagekeken.

Niet getest: schermlezer, Firefox/Safari/WebKit zelf, echte Windows/macOS-weergave, forced
colors, en de dialogen zijn alleen met Enter/Escape en één muisklik bediend.
