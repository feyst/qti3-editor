# Doorloop docs/testen.md, 25 december 2026, tweede ronde (main 364c580d)

H = moet opgelost zijn vóór de gebruikerstest, M = hinderlijk, L = klein. Niets is gerepareerd.

## Web (spec-analist)

Build: main 364c580d met `vite build --mode e2e`, Chromium via Playwright op 1366x800. Het testgeheugen speelt het
bestandssysteem (fs-access-modus, zoals Chrome/Edge) en de bestandsvensters worden met `nextPick` beantwoord.
Doorlopen: stap 1-20 als docent, de Firefox-modus (`?env=browser:firefox`, stap 11 en 20), de Mac-toetsen
(`?env=os:mac`, ⌘K) en daarna een ronde met de browser op `nl-NL`. De app staat dan in het Nederlands, net als
na Instellingen > Taal van de app > Nederlands (`e2e/language.spec.ts`). Het script was tijdelijk en is
opgeruimd. Plaatjes staan in `doorloop-2026-12-25b/`.

### Punten van de eerste ronde (doorloop-2026-12-25.md, web)

| Punt | Stand op 364c580d |
|---|---|
| M1 statusbalk van een toets zegt "No problems" | Opgelost. Met een niet-opgeslagen Short answer zonder antwoord zegt New test vóór Ctrl+S al "1 to do". |
| M2 Tab vanuit Find | Opgelost. Tab gaat van Find naar "Replace with". Replace all geeft "2 replaced. Ctrl+Z restores them.", het vinkje blijft staan en één Ctrl+Z zet beide terug. |
| L1 geen totaal bij Test als één item geen punten heeft | Staat nog open: Test toont "2 items" zonder totaal, het item zegt "no points set" (`web-toets-totaal.jpg`). |
| L2 testen.md stap 13 | De app en testen.md zeggen nu hetzelfde ("2 things were changed, 1 to check under Show details."). Er is nog een rest, zie L-d1. |
| L3 paneel Problems één rij hoog | Staat nog open: 74 px bij 800 px hoog. |
| L4 "Mark the correct answer." bij een Answer box | Staat nog open, in de marge, het paneel en de exportlijst. |
| L5 Alt+Q `Replace` | Staat nog open: de tweede treffer is "May choose the same one more than once · Setting · Test outline". |
| L6 Undo/Redo noemt het verkeerde blok | Staat nog open: na Replace all in tekstregels zegt Redo "Redone: change to Table.". |
| L7 "Adds the class qti-bordered…" | Staat nog open (Properties van een tabel, "Lines around the cells"). |
| L8 tegel Short answer heet anders dan het plusje | Opgelost: de tegel geeft nu ook "Short answer 1". |
| L9 testen.md stap 1 noemt de kolom "Properties" | Staat nog open: op het scherm heet de kolom "Selection". |
| L10 lege tabelrijen in de preview | Staat nog open: dunne dubbele strepen (`web-preview-tabel.jpg`). |
| K7 Esc na "Accepted answers" | In orde. Klik op Answer box, typ `Amsterdam`, Enter, Esc: de pop-up sluit, het kader toont "Amsterdam ✓", de focus staat op het kader en Properties toont "Correct answer Amsterdam". |

### In orde

- **Stap 1-2:** zes tegels en "Open a file or package…". Het tabblad volgt de eerste regel.
- **Stap 3:** Alt+Q `Multiple choice`. Na Mark correct staat er "1 correct · students pick one".
- **Stap 4:** het plusje (New in this package) > Short answer geeft "Short answer 1" en "1 to do".
- **Stap 5:** zonder beschrijving blijft het venster open; met beschrijving komt het plaatje op de pagina en onder Media.
- **Stap 6:** tabel met kopregel: eerst drie waarschuwingen, en geen meer als de kopcellen gevuld zijn.
- **Stap 7:** Scoring. Met 2 punten wordt Maximum points ook 2. De zin wordt "Standard scoring: rules the editor writes out from the points of each question."
- **Stap 8:** preview met 1 poging en Submit.
- **Stap 9-10:** toets. "in the test" staat bij een item dat al gekozen is.
- **Stap 11:** het venster Save met drie keuzes, daarna "Saved 14:00" en geen punten meer op de tabbladen.
- **Stap 12:** opnieuw openen geeft één tabblad "Packing list" met Items 2, Tests 1 en Media 1.
- **Stap 13-15:**
  - hottext.xml toont de balk met details.
  - Opslaan als .xml laat het origineel byte-gelijk.
  - Het CAT-pakket opent in 0,2 s als "Packing list · CAT-qti3" met 11 items en 1 toets.
- **Stap 16-17:** zie M2 hierboven. Redo zet de vervanging terug.
- **Stap 18:** Check toont "No problems in this item.".
- **Stap 19:**
  - Export blokkeert met "Fix these before exporting" en "To do: Mark the correct answer. Short answer 1".
  - Na het antwoord geeft Packing list > "Check and save as zip…" de melding "Rivers-delivery.zip is ready for delivery". Via File > Export for delivery… werkt het ook (los nagekeken).
- **Stap 20:**
  - Delete op het tabblad vraagt "Save changes? “Rivers of the Netherlands and Belgium” has changes that are not saved."
  - Na een crash staan op Start twee herstelkaarten (CAT-qti3, en Rivers … (in Rivers)).
  - Na "Open recovered version" hebben de tabbladen een punt.
- **Firefox-modus:**
  - "Download your package" met "Downloaded as: Rivers 2026-12-25 0209.zip".
  - De statusbalk zegt "Kept in this browser · downloaded 14:00".
  - Sluiten vraagt "Download before closing?" met Download…, "Close, keep in browser" en Cancel.
- **Mac:** ⌘K zet de focus in "Search commands and settings".

### H

Geen.

### M

**M1. Export for delivery gaat door terwijl de statusbalk "1 to do" zegt (item zonder toets).**
Eigenaar: model-validatie, met frontend-overig voor de tekst.
1. Start > Item, typ `Rivers`, Enter. Kies Alt+Q > Multiple choice, vul A, B en C in en klik Mark correct bij A.
2. Ctrl+S > Save (pakket `R.zip`).
3. Ctrl+End, Enter, Alt+Q > `Short answer`, Esc. De statusbalk zegt "1 to do"; de marge zegt "To do Mark the
   correct answer. In Short answer".
4. File > Export for delivery…: er komt geen "Fix these before exporting". Je kiest een bestand en krijgt
   "R-delivery.zip is ready for delivery". Ook na nog een Ctrl+S.

In de doorloop werd hetzelfde to-do wél tegengehouden, toen het item in een toets zat (stap 19). Volgens de
spec mag het: `qti-correct-response` is optioneel (`imsqti_asiv3p0p1_v1p0.xsd:30810`, `minOccurs="0"`). Een
pakket met zo'n item is dus geldig QTI. Maar de app noemt het "to do" en het venster zegt "this package cannot
be exported while they are open". Kies één regel: of to-do's houden de export altijd tegen, of de statusbalk en
de exporttekst zeggen dat een item buiten een toets niet meetelt.

**M2. Nederlands: het importrapport is Engels.** Eigenaar: model-pakket (`packages/qti-import`, teksten in
`plain.ts`). Plaatje `web-nl-importrapport.jpg`.
1. Zet de taal op Nederlands en open `hottext.xml`.
2. De balk is Nederlands ("Omgezet van QTI 2.2. 2 dingen zijn gewijzigd, 1 te controleren …"). Onder "Details
   tonen" staan de regels in het Engels: "Controleer dit: A block of instructions was missing a setting that QTI
   3.0.1 needs. … (regel 18)". Alleen het voorvoegsel en "regel" zijn vertaald.

Rapport kopiëren en Rapport opslaan… geven dan ook Engels.

**M3. Nederlands: de knoppen van de toetsopbouw zijn afgekapt.** Eigenaar: frontend-overig (werkbalk van
test-outline). Plaatje `web-nl-toets-knoppen.jpg`.
1. Taal Nederlands, Start > Toets, venster 1366 breed.
2. In de werkbalk staat "Toetsdeel toevoege", "Sectie toevoege", "Items toevoegen" en "Uit bestand invoegen"; de
   laatste letters vallen weg of de knoppen overlappen. In het Engels past alles.

**M4. Nederlands: een nieuw item krijgt de taal English (UK).** Eigenaar: frontend-overig, met architect als
het om de standaard gaat.
1. Taal Nederlands, Start > Item, typ `Welke rivier is de langste?`.
2. De statusbalk zegt "English (UK)" en Properties > Taal van deze tekst zegt "Zelfde als het item".

Een docent die in het Nederlands werkt, schrijft dus Nederlandse tekst onder `xml:lang="en-GB"`. Voorlezen en
schermlezers gebruiken dan een Engelse stem. Het taalattribuut staat in ASI 3.0.1 op `qti-assessment-item`.
Welke taal een nieuw item krijgt, zegt de spec niet; dat is een keuze van de app. Voorstel: de taal van de
app, of een instelling "Taal van nieuwe items".

### L

- **L-d1.** (testen.md, lead) Bij de documentatie:
  - Stap 13: testen.md zegt "saved as QTI 3.0". De Engelse app zegt "QTI 3.0.1", de Nederlandse "QTI 3.0". Kies één vorm, ook in de app.
  - Stap 15: testen.md verwacht bij CAT "… need your attention". De balk zegt "14 things were changed." Op de paklijst staan wel 16 waarschuwingen onder "Not right yet", terwijl de statusbalk van dat tabblad "No problems" zegt.
  - Stap 1: "kolom Properties", zie L9.
- **L-n1.** (frontend-overig) Bij een nieuwe toets in het Nederlands heet de sectie "Section A", terwijl het deel wel "Deel 1" heet. In het Engels: "Part 1" en "Section A".
- **L-n2.** (frontend-overig, scoring) Bij lege antwoorden staat in "Scoring uitproberen" "ChoiceA", "ChoiceB" en "ChoiceC" (`web-nl-scoring.jpg`). Properties zegt "A. (leeg antwoord)"; dat is ook hier beter.
- **L-n3.** (frontend-editor) De statusmelding van Controleren is "Controle klaar: Nog 2 te doen." Dat moet een kleine n zijn: "nog 2 te doen".
- **L-n4.** (frontend-properties) Bij Meerkeuze staat onder Goed antwoord en punten "Hetzelfde als Als goed markeren op de pagina". Met aanhalingstekens leest het beter: "Hetzelfde als ‘Als goed markeren’ op de pagina".
- **L-n5.** (frontend-overig, toetsopbouw) In de marge van een lege toets staat "In de marge 1 probleem" boven een "Nog te doen". Bij een item staat er "Nog 2 te doen".
  - Het paneel Problemen noemt de plaats "section section-1", de identifier.
  - De uitleg naast "Lege sectie verwijderen" zegt "Dit is hier het laatste onderdeel, en een toetsdeel heeft er een nodig." Dat loopt stroef.
- **L-n6.** (frontend-overig) Met één item in de toets zegt de statusbalk "Nog 4 te doen" (de to-do's van het item) en het paneel Problemen "Geen problemen in deze toets.". De bedoeling is te begrijpen, maar het staat naast elkaar.
- **L-n7.** (frontend-properties) Alt+Q `Kort` geeft "Korte vorm voor schermlezers · Instelling · Selectie" twee keer, bovenaan.
- **L-n8.** (frontend-editor) Na Controleren op het geïmporteerde item heet het paneel "Toegankelijkheidscontrole", bij een eigen item "Controleren". In beide gevallen gaat het om dezelfde knop.

Verder is de Nederlandse ronde in orde. Gecontroleerd zijn:
- Start, alle menu's en de werkbalk;
- het menu Vraag invoegen (groepen Kiezen, Schrijven, Ordenen en koppelen, Op een afbeelding, Overig);
- de vensters Afbeelding, Tabel, Opslaan, Wijzigingen opslaan? en Instellingen;
- Scoring, Voorbeeld ("Inleveren", "Wat er gebeurde") en de exportblokkade ("Los dit op vóór het exporteren").

Dat "Scoring" en "XML" Engels blijven, beschouw ik als vakterm.

### Niet beoordeeld (web)

- De echte bestandsvensters van Chrome; in plaats daarvan het testgeheugen.
- Edge, Firefox en Safari zelf; alleen de simulatie.
- Schermlezer en slepen.
- De Nederlandse ronde na een taalwissel in Instellingen zonder herladen. De app zegt zelf dat de wissel geldt "vanaf de volgende keer"; ik heb met `nl-NL` gestart.
- Hulp (F1) en de toegankelijkheidsvensters in het Nederlands.
