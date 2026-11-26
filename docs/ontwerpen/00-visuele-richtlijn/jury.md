# Jury — ontwerpstap 0: visuele richtlijn

Datum: 2026-11-26 · Jury: ux-jury · Beoordeeld: geanonimiseerde kopieën Ontwerp 1, 2 en 3
(elk `index.html` + `rationale.md`).

## Werkwijze

- Elk prototype gerenderd in headless Chromium (Playwright) op 1280 × 900, licht en donker
  (`prefers-color-scheme` geëmuleerd) en met `forced-colors: active`. Schermafbeeldingen in
  [jury-screenshots/](jury-screenshots/).
- Het gewone pad zelf doorlopen, alleen met het toetsenbord waar dat kon: (1) menu openen met
  Tab + Enter en pijltjes, (2) een interactie selecteren, (3) een eigenschap wijzigen,
  (4) een probleem aanklikken. Volledige tabvolgorde gelogd, met per focusstop de computed
  `outline`.
- Contrast zelf nagerekend: een script liep alle zichtbare tekst in elk venstermockup langs
  en berekende per tekstknoop de WCAG-ratio tegen de werkelijke (samengestelde)
  achtergrond. Daarnaast een twintigtal niet-tekstparen (veldranden, focusringen) uit de
  tokens nagerekend.
- Toetsing tegen 01 (geen AI-uiterlijk, Word als mentaal model, progressieve onthulling),
  de rubric in 03 en ADR 0002 punt 8 (typografie documentvlak = preview).

Brief voor deze stap (03, stap 0): kleur, typografie, iconen, dichtheid, componentstijl. Er
zijn in deze stap geen QTI-attributen die "bereikbaar" moeten zijn; ik heb Volledigheid
daarom gelezen als: dekt de richtlijn alle vijf onderwerpen, licht én donker, alle
componenttoestanden die latere stappen nodig hebben, platformconventies en de
toegankelijkheidsmodi (focus, forced colors, reduced motion), en schaalt hij aantoonbaar naar
een eigenschappen-UI met honderden QTI-opties.

## Eerste indruk

Ontwerp 2 en 3 delen dezelfde grondgedachte: warmgrijze werkbank, wit vel in Source Serif 4,
petrol als enige accent, een interactie als Word-inhoudsbesturingselement (tabje + kader).
Ze verschillen in uitwerking, niet in richting. Ontwerp 1 is wezenlijk anders: een
drukproef met een kantlijn naast de pagina die structuur, selectie en problemen draagt,
inktblauw accent en een lichte pagina in het donkere thema.

Geen van de drie heeft een AI-/SaaS-uiterlijk: geen gradiënten, geen kaarten met zachte
schaduw, geen sparkles, hoekradius 2–3 px, haarlijnen in plaats van vlakken.

## Wat ik tegenkwam op het gewone pad

| Stap | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Menu openen met toetsenbord | Insert in 8 Tabs, Enter opent. Daarna zijn de menu-items onbereikbaar: het zijn `li`'s zonder focus, en pijltjes doen niets. Tab springt naar *Format*. | Insert in 19 Tabs (eerst de sectienavigatie van de pagina). Enter opent en focust het eerste item, pijltjes werken, Escape zet de focus terug op *Insert*. | File in 8 Tabs (menubalk met roving tabindex). Enter opent en focust het eerste item, pijltjes en Escape werken. **Pijl-rechts naar Edit…Help werkt niet**; die menu's zijn met het toetsenbord onbereikbaar. |
| Interactie selecteren | Kantlijnlabel is een echte knop ("Select Choice 2, has an error"); Enter selecteert. Blauwe balk + kader + gevuld label. | Interactie is focusbaar (`role=group`), maar Enter/Spatie selecteren niet; alleen klikken. Klikken: inktkader, gevuld label. | Enter selecteert (ook de gap). **Focus ziet er hetzelfde uit als selectie**, zodat Tab door de pagina objecten "geselecteerd" laat lijken terwijl het eigenschappenpaneel niet meegaat. |
| Eigenschap wijzigen | Velden werken; label links, QTI-naam in mono eronder. Paneel volgt de selectie niet (zegt de rationale ook). | Velden werken; label **boven** het veld, QTI-term rechts. Paneel volgt de selectie niet. | Velden werken; label links, control rechts, rij 24 px. Paneel volgt de selectie niet (gap geselecteerd, paneel zegt "Multiple choice"). |
| Probleem aanklikken | Markeert alleen de regel als huidig; geen sprong naar de plek. Wel: rode kantlijnbalk + "1 problem" in dezelfde woorden als de lijst, F8 = volgend probleem. | Beste uitwerking: selecteert de interactie, klapt *More options* open en zet de focus in het foute veld (`min-choices`), met de melding "Must be 1 or less: only one answer is allowed." | Selecteert de plek op het vel en scrolt erheen (gap). Golflijn en rood kader op de pagina; fouten blokkeren export, waarschuwingen niet. |

Focus is in alle drie overal zichtbaar: een doorgetrokken lijn van 2 px in het accent
(`:focus-visible`), alleen Ontwerp 3 gebruikt op objecten 1 px zonder afstand (dan
samenvallend met het selectiekader).

### Contrast, nagerekend

- **Tekst**: alle zichtbare tekst in de drie mockups haalt AA, licht en donker. Laagste
  gemeten waarden: Ontwerp 1 5,15 (licht) / 5,02 (donker), QTI-namen van 10,5 px; Ontwerp 2
  5,74 / 5,66; Ontwerp 3 5,90 / 5,43. De tabellen in de rationales kloppen met mijn
  berekening.
- **Niet-tekst** (1.4.11, ≥ 3:1): veldrand op paneel Ontwerp 1 3,58; Ontwerp 2 **3,09** (licht)
  en **3,13** (donker), net aan; Ontwerp 3 3,71. Focusring op bureau/werkbalk: Ontwerp 1 8,45;
  Ontwerp 2 6,44; Ontwerp 3 4,69 (op het donkerste bureaugrijs) en 6,22 op de werkbalk.
- **Selectie zonder kleur**: de selectietint zelf is in alle drie bijna onzichtbaar tegen
  het paneel (1,16–1,18). Alle drie compenseren met een balk of kader, dus dat is in orde.
- **Forced colors** (Windows-contrastthema): alleen Ontwerp 1 houdt selectie zichtbaar
  (kaders en een omlijnde boomrij). In Ontwerp 2 verdwijnen de geselecteerde boomrij en het
  verschil tussen geselecteerde en niet-geselecteerde interactie. In Ontwerp 3 verdwijnen de
  geselecteerde boomrij en de actieve tab; de geselecteerde interactie blijft herkenbaar aan
  het dikkere, doorgetrokken kader. Zie `jury-screenshots/ontwerp-*-forced-colors.png`.

### Typografische gelijkheid met de preview (ADR 0002, punt 8)

De Citolab-renderer erft font-family en zet zelf `1rem` en `line-height: 1.5`; het
item-thema bepaalt dus de letter, voor documentvlak én preview.

- **Ontwerp 2 en 3** kiezen Source Serif 4 (OFL, mee te leveren), 16–17 px / 1,55. Dat is
  één bron, overal gelijk. In de prototypes komt de letter van de Google Fonts-CDN; in het
  product moet hij zelf gehost worden (offline Tauri, geen derde partij).
- **Ontwerp 1** gebruikt een lokale stack (Charter, Sitka, Cambria, Noto Serif). Op één
  machine blijven editor en preview gelijk, maar regelafbreking verschilt per platform. De
  rationale erkent zelf dat het product één open schreefletter moet meeleveren.

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 4 | 5 | 5 |
| Efficiëntie (2×) | 4 | 3 | 4 |
| Volledigheid (3×) | 4 | 4 | 4 |
| Consistentie (2×) | 3 | 4 | 5 |
| Foutpreventie (2×) | 4 | 5 | 4 |
| Toegankelijkheid (2×) | 3 | 3 | 3 |
| Uitstraling (1×) | 5 | 4 | 4 |
| **Gewogen totaal** | **57** | **61** | **63** |

### Bewijs per score

**Ontwerp 1 — drukproef met kantlijn**

- Leerbaarheid 4: "Mark correct" staat als knop op elke keuzerij en de antwoordtypen staan
  met tekstlabel in de werkbalk, maar kantlijnlabels met `RESPONSE_2` en QTI-namen die
  standaard aan staan, maken het beeld voor een docent drukker dan nodig.
- Efficiëntie 4: invoegen per antwoordtype kost één klik (Choice, Text entry, Order,
  Match), het juiste antwoord zet je op de pagina zelf, en er zijn sneltoetsen in het menu
  (Ctrl+Alt+C) en F8 voor het volgende probleem; QTI-namen onder elk label verdubbelen de
  rijhoogte in het paneel.
- Volledigheid 4: kleur (licht/donker met betekenistabel "use / never"), typografie,
  18 iconen, dichtheid, componenten, platformtabel en als enige forced colors en reduced
  motion; tabs, boom, tooltip en dialoog ontbreken als component.
- Consistentie 3: de kantlijn is een InDesign-/drukproefconventie, geen Word-conventie; een
  docent kent tabellen en inhoudsbesturingselementen, geen labels in de marge.
- Foutpreventie 4: rode kantlijnbalk + "1 problem" in dezelfde woorden als de lijst, ernst
  als vorm (achthoek/driehoek/cirkel) én woord, inline veldfout; klikken op een probleem
  springt in het prototype nergens heen.
- Toegankelijkheid 3: forced colors goed uitgewerkt en alle contrast ruim, maar de items
  van het geopende Insert-menu zijn met het toetsenbord niet te bereiken, en secundaire
  tekst is 10,5 px.
- Uitstraling 5: de meest eigen stem van de drie (inktblauw, harde 2 px-menuschaduw,
  boekletter), rustig en duidelijk vakgereedschap.

**Ontwerp 2 — werkbank en papier**

- Leerbaarheid 5: de interactie als object met stil label ("Multiple choice", "Short
  answer") plus een waarschuwingslabel rechtsboven ("No correct answer") is zonder uitleg
  te lezen, en de problemen zeggen ook hoe je ze oplost.
- Efficiëntie 3: labels staan boven hun veld, wat per eigenschap ongeveer twee keer zoveel
  hoogte kost als label-links; met honderden QTI-opties wordt dat veel scrollen. Invoegen
  gaat via een dropdown, en een interactie is niet met het toetsenbord te selecteren.
- Volledigheid 4: alle vijf onderwerpen, sectienavigatie, documentvlak geselecteerd/niet
  geselecteerd, een wel/niet-lijst en sneltoetslabels die per platform uit één
  toetsbindingstabel komen; forced colors en tabs ontbreken.
- Consistentie 4: Word-inhoudsbesturingselement, menubalk + één werkbalk, platformvolgorde
  van dialoogknoppen; de doorgetrokken dunne rand om een niet-geselecteerde interactie is
  iets formulierachtiger dan Word.
- Foutpreventie 5: probleem aanklikken selecteert het object, opent *More options* en zet
  de focus in het foute veld met een melding die zegt wat wél mag; dat is precies het
  spellingcontrolemodel uit 01.
- Toegankelijkheid 3: het menu is voorbeeldig met het toetsenbord, maar objecten zijn niet
  met Enter/Spatie te selecteren, selectie verdwijnt in forced colors, en veldranden halen
  3:1 maar net (3,09).
- Uitstraling 4: rustig en verzorgd, maar warmgrijs + petrol + Source Serif is ook bij
  Ontwerp 3 de keuze, dus minder onderscheidend dan Ontwerp 1.

**Ontwerp 3 — papier op het bureau**

- Leerbaarheid 5: het gestippelde kader met tabje is letterlijk een Word-inhoudsbesturingselement,
  en de voetregel van een geselecteerde vraag ("Correct answer set · 1 point" + "Add
  choice") zegt wat er al is en wat de volgende stap is.
- Efficiëntie 4: de dichtste eigenschappen-UI van de drie (label links, control rechts,
  rijen van 24 px), het juiste antwoord als keuzelijst in de standaard opengeklapte
  sectie *Scoring*, sneltoetsen en Alt-mnemonics; invoegen gaat via een dropdown.
- Volledigheid 4: alle vijf onderwerpen, plus tabs, projectboom met gedeeld materiaal,
  invalide/uitgeschakelde velden en een globale schakelaar *Show QTI names*; forced colors
  en reduced motion ontbreken in het prototype (genoemd als "in de echte build").
- Consistentie 5: menubalk, werkbalk, eigenschappenpaneel met tabs zoals "Afbeelding
  opmaken", vensterkaders per platform en Alt-mnemonics volgen Word en de platformen het
  dichtst.
- Foutpreventie 4: golflijn en rood kader op het vel, gewone zinnen met het waarom ("students
  can never score this point"), fouten blokkeren export; een probleem aanklikken selecteert
  de plek maar opent het bijbehorende veld niet, en "no answer set" staat als editortekst
  op de pagina.
- Toegankelijkheid 3: contrast ruim en focus overal zichtbaar, maar in de menubalk is alleen
  *File* bereikbaar, focus is niet te onderscheiden van selectie, en forced colors ontbreekt.
- Uitstraling 4: rustig en herkenbaar Office-achtig; de gevulde knop *Preview as student* in
  de werkbalk is het enige element dat richting SaaS-call-to-action neigt.

### Zwaar gewogen punten

- **Word als mentaal model**: Ontwerp 3 > Ontwerp 2 > Ontwerp 1. Ontwerp 3 bootst het
  inhoudsbesturingselement het trouwst na (gestippeld → doorgetrokken), Ontwerp 1 vraagt
  een nieuw begrip (de kantlijn).
- **Schalen naar een zeer dichte eigenschappen-UI**: Ontwerp 3 > Ontwerp 1 > Ontwerp 2.
  Ontwerp 3 heeft één regel per eigenschap en QTI-namen standaard uit. Ontwerp 1 heeft ook
  label-links, maar met QTI-naam eronder (twee regels). Ontwerp 2 zet het label boven het
  veld.
- **Geen AI-/SaaS-uiterlijk**: alle drie in orde; Ontwerp 1 het meest uitgesproken.

## Advies

**Winnaar: Ontwerp 3 (63).** **Nummer twee: Ontwerp 2 (61).** Ontwerp 1 (57) verliest op
Word-herkenbaarheid, maar levert de beste toegankelijkheidsregels en het sterkste antwoord op
de vraag over het donkere thema.

Het verschil tussen 3 en 2 is klein en zit in dichtheid en Word-trouw (voor 3) tegenover
foutnavigatie (voor 2). Omdat de stijl moet schalen naar honderden opties, geeft de
dichtheid de doorslag.

### Overnemen in de winnaar

Uit **Ontwerp 2**:
1. **Probleem → veld**: klikken op een probleem selecteert het object, klapt de sectie open
   en zet de focus in het foute veld, met een melding die zegt wat wél mag.
2. **Waarschuwingslabel op het object** (rechtsboven op het kader, icoon + woord) in plaats
   van editortekst als "no answer set" in de itemtekst; zo blijft het vel WYSIWYG.
3. **Sneltoetslabels uit één toetsbindingstabel** per platform, gekoppeld aan de i18n-sleutel.
4. **De wel/niet-lijst** als vast onderdeel van de richtlijn: een toetsbare lijst voor
   frontend-dev en review.
5. **Menu-toetsenbordgedrag**: Enter opent en focust het eerste item, Escape geeft de focus
   terug aan de menuknop.

Uit **Ontwerp 1**:
1. **Forced colors**: selectie en "aan"-toestanden houden een omlijning, niet alleen een
   tint. Overnemen als harde regel in de tokens.
2. **Betekenistabel per kleur ("use / never")**: per token waarvoor hij wel en nooit
   gebruikt mag worden.
3. **Ernst als vorm**: achthoek = fout, driehoek = waarschuwing, cirkel = opmerking, altijd met
   een woord erbij.
4. **F8 = volgend probleem** (Word gebruikt F7 voor spelling; F8 botst niet).
5. **"Mark correct" op de keuzerij** van een geselecteerde interactie als tweede weg naast
   de keuzelijst in het paneel (stap 3 beslist de definitieve vorm).
6. **Pagina licht in het donkere thema** (zie beslispunt 1).

Te herstellen in Ontwerp 3 zelf:
- Menubalk: pijl-links/rechts tussen de topmenu's (nu alleen *File* bereikbaar).
- Focus op een object visueel onderscheiden van selectie (bijv. focusring met 2 px afstand
  buiten het kader), of focus en selectie echt laten samenvallen inclusief het
  eigenschappenpaneel.
- Forced colors en `prefers-reduced-motion` in de richtlijn uitschrijven, niet alleen
  noemen.
- *Preview as student* niet gevuld in de werkbalk; gevulde knoppen alleen voor de
  standaardactie in dialogen (regel uit Ontwerp 2).
- Source Serif 4 zelf hosten, geen Google Fonts-CDN.

## De drie open beslispunten

1. **Pagina licht houden in het donkere thema?** Advies: **ja, standaard licht** (licht
   gedimd, zoals Ontwerp 1 met `#E9E6DF`), met een instelling *View › Dark page* voor wie dat
   wil. Reden: WYSIWYG (kandidaten zien vrijwel altijd een licht vel) en, zwaarder, de
   Citolab-componenten in node-views en preview zijn op een lichte ondergrond gemaakt. Een
   donker vel vraagt dat we elke `--qti-*`-kleur en de kleur-dragende
   shared-vocabulary-klassen in een tweede thema zetten, en de pariteitstest moet die dan ook
   dekken. Ontwerp 2 en 3 maken het vel nu donker; dat moet in de winnaar worden aangepast.
2. **Accentkleur vast of systeemkleur?** Advies: **vast** (alle drie kiezen dit). Het accent
   betekent "selectie/focus" en is in contrast nagerekend tegen elk vlak; een
   systeemaccent kan rood of groen zijn en botst dan met fout- en juist-antwoordkleuren.
   Systeemkleuren alleen in forced colors (`Highlight`, `ButtonText`).
3. **Meegeleverd schreeffont?** Advies: **ja, Source Serif 4 (OFL) meeleveren en zelf
   hosten** als standaardletter van het item-thema, voor documentvlak én preview. Zo is de
   regelafbreking op alle platformen en in de pariteitstest gelijk; een lokale stack zoals
   in Ontwerp 1 is dat niet. Het item-thema krijgt een instelling voor de letter (en
   een eigen stylesheet van het item wint altijd). Overweeg Source Sans 3 mee te leveren als
   schreefloos alternatief, omdat veel afnameplatforms schreefloos tonen. Dat laatste is
   een vraag voor de opdrachtgever.

## Bewust niet gedaan

- Niet gekeken in andere mappen onder `docs/ontwerpen/` en niet gezocht naar wie welk
  ontwerp maakte.
- Geen test met een echte schermlezer en geen WebKit-run; alleen Chromium.
- Geen gebruikerstest met docenten (zie 03, "met echte gebruikers").

## Schermafbeeldingen

In [jury-screenshots/](jury-screenshots/):

| Bestand | Wat |
|---|---|
| `ontwerp-{1,2,3}-licht.png`, `-donker.png` | Venster, licht en donker |
| `ontwerp-{1,2,3}-menu-toetsenbord.png` | Menu geopend met Tab + Enter (+ pijl-omlaag) |
| `ontwerp-{1,2,3}-forced-colors.png` | `forced-colors: active` |
| `ontwerp-1-selectie.png` | Choice 2 geselecteerd via kantlijnknop (Enter) |
| `ontwerp-1-probleem.png` | Na wijzigen van max-choices en klik op probleem |
| `ontwerp-2-probleem-naar-veld.png` | Probleem aangeklikt: focus in `min-choices` met melding |
| `ontwerp-2-focus-object.png` | Focus op niet-geselecteerde interactie |
| `ontwerp-3-selectie-gap.png` | Gap geselecteerd met Enter; paneel volgt niet |
| `ontwerp-3-probleem.png` | Waarschuwing aangeklikt |
| `ontwerp-3-focus-gelijk-aan-selectie.png` | Focus op niet-geselecteerd object = selectiebeeld |
