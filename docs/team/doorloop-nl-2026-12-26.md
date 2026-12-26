# Doorloop docs/testen.md stap 1-30 in het Nederlands, 26 december 2026 (66da0455)

**Doel:** lezen als een docent. Is elke knop, melding en uitleg natuurlijk Nederlands, volgt hij de woordenlijst (`docs/specs/woordenlijst.md`, §Nederlands; `docs/vertalen.md`) en is hij niet te technisch?

**Opstelling:**
- Build `vite build --mode e2e` van 66da0455.
- Chromium met browsertaal `nl-NL`, 1280x800, bestuurd met een tijdelijk Playwright-script.
- Per stap zijn vastgelegd: dialogen, meldingen voor de schermlezer, statusbalk, Eigenschappen, pagina en het paneel Problemen. Daarbij een plaatje.
- Het pakket "rivieren" is nagemaakt zoals het er na stap 1-12 uitziet.

De plaatjes in `doorloop-nl-2026-12-26/` zijn gemaakt vóór de tekstverbeteringen; ze laten de oude teksten zien.

## Indruk

De Nederlandse interface leest grotendeels als gewone software:
- menu's zoals in Word (Bestand, Bewerken, Beeld, Invoegen, Opmaak);
- "leerling" in plaats van student, "je" als aanspreekvorm;
- meldingen in hele zinnen.

Wat stoort, zit in vier hoeken:
- **Eén begrip met twee woorden:** "Maximum" naast "Hoogste aantal punten" in dezelfde weergave.
- **"Vraag" waar het item bedoeld is (W1):** zoeken in "Deze vraag", "Taal van de vraag", "Elke vraag de identificatie…".
- **Losse woorden die net niet kloppen:** "goedgekeurde antwoorden", "0 erin", "Zoveel als gewenst", "Aandacht nodig: …" midden in een zin.
- **QTI-taal in gewone meldingen:** identificaties en `item-ref` in de waarschuwingen na een import. Die moeten ook in het Engels anders.

## In nl aangepast (deze patch)

| Waar | Was | Nu | Waarom |
|---|---|---|---|
| Scoring, Eigenschappen, Scoring uitproberen, toets (6 sleutels, zoals `scoringView.points.highest`) | Hoogste aantal punten | Maximum aantal punten | W17c: één woord. In dezelfde tabel stond de kolom al "Maximum". |
| `scoringView.vars.maxscoreNote` | Het hoogste aantal punten van dit item… | Het maximum aantal punten van dit item… | idem |
| Antwoordvak (11 sleutels: kader, venster, uitproberen, omzetten) | goedgekeurd(e) antwoord(en) | goed gerekend(e) antwoord(en) | "Goedgekeurd" klinkt als toestemming geven, niet als goed rekenen. |
| Voorbeeld, Pogingen (`tryView.props.attemptsAny`) | Zoveel als gewenst | Onbeperkt | Gewoon Nederlands voor een keuzelijst. |
| Toetsoverzicht, sectie (`testView.sel.children`) | 0 erin | inhoud: 0 | "0 erin" is geen Nederlands. |
| Paklijst, herstelknoppen | Voeg toe aan de toets… / Verwijder uit het pakket | Aan de toets toevoegen… / Uit het pakket verwijderen | De andere knoppen ernaast staan in de infinitief ("Het item openen"). |
| Importbalk (`importReport.bar.open`) | …gewijzigd, Aandacht nodig: 16 waarschuwingen. | …gewijzigd, 16 waarschuwingen vragen aandacht. | Een hoofdletter midden in een zin. |
| Herstelknop PKG-08 | Elke vraag de identificatie van zijn verwijzing geven | Elk item de identificatie geven die de toets gebruikt | W1, en de zin zegt nu wat er gebeurt. |
| Herstelknop TEST-10 (3 sleutels) | De identificatie van de vraag gebruiken… | …van het item… | W1 |
| Tip taal en de melding daarna (3 sleutels) | Taal van de vraag | Taal van het item | W1: de instelling geldt voor het item ("In: item" staat erboven). |
| Zoekbalk (`find.scope.item`) | Zoeken in: Deze vraag | Zoeken in: Dit item | W1 |
| Scoring uitproberen | Deze antwoorden als voorbeeldleerling opslaan | Deze antwoorden opslaan als voorbeeldleerling | Woordvolgorde. |
| Opslaan (`dialog.save.singleHelp`) | …Kan alleen bij één vraag. | …Alleen mogelijk bij één vraag. | Loopt beter. |
| Uit bestand invoegen, melding | Ingevoegd bestand toegevoegd. | Bestand ingevoegd. | Dubbelop. |
| Feedback toevoegen (`feedback.add.hint`) | De feedback wordt geschreven met een regel die die toont. | De editor schrijft de feedback met een regel die haar toont. | "die die" |
| Venster na het inleveren (`feedback.modal.textHelp`) | De tekst van de pop-up. | De tekst van het venster. | Overal elders heet het "venster". |
| Problemen, pakket (3 sleutels) | Naar Nog niet in orde / onder Nog niet in orde | Naar ‘Nog niet in orde’ / onder ‘Nog niet in orde’ | De naam van het kopje moet als naam herkenbaar zijn. |
| Tabel (2 sleutels) | De eerste rij benoemt de kolommen | De eerste rij bevat de kolomnamen | "Benoemt" is stijf. |

**Bewaking:** `vocabulary.translations.test.ts` weigert in nl nu "hoogste aantal punten" en "goedgekeurd". Op de oude vertaling was die test rood, op de nieuwe is hij groen.

## Ook in het Engels beter (niet aangepast)

**M, gedrag**
- **M1. Check zegt "geen problemen" terwijl er 16 waarschuwingen zijn.** Op de paklijst van het CAT-pakket (stap 15) zegt Controleren "Controle klaar: geen problemen." De statusbalk zegt "16 waarschuwingen" en het paneel Problemen zegt "16 dingen in dit pakket zijn nog niet in orde". In het Engels geldt hetzelfde ("Check done: no problems.").
- **M2. Alles vervangen maakt een fout die het exporteren blokkeert.** Stap 16 vervangt "Nederland" ook in de eerste regel; daardoor verandert de titel van het item. Daarna staat op de paklijst een **Fout**: "De naam in de paklijst ("Rivieren van Nederland") verschilt van de titel van het bestand ("Rivieren van Holland")."
  - Een docent heeft alleen tekst vervangen en kan nu niet exporteren.
  - Voorstel: de naam in de paklijst laten volgen, of hooguit een waarschuwing.
- **M3. Kapotte zin in de marge.** "Tip: Vraag het antwoord heeft nog geen scoringsregel." De invulling `{{rid}}` krijgt de docentnaam van de antwoordvariabele ("het antwoord") in plaats van een vraagnaam. Het Engels heeft dezelfde vorm ("Question {{rid}} has no scoring rule yet."). Gezien in stap 23.
- **M4. Identificaties in een gewone melding.** Na de import van het CAT-pakket staan op de paklijst 16 waarschuwingen als: 'De toets noemt het item "CAT02" "i15211315856879705", maar het item noemt zichzelf "i15211305971467662"… (item-ref i15211315856879705)'.
  - Regel 3 van de woordenlijst: identifiers en QTI-namen alleen met QTI-namen tonen.
  - Voorstel: "De toets en het item CAT02 gebruiken een andere naam voor het item; resultaten komen daardoor misschien niet bij het item terecht." De identificaties en `item-ref` alleen met QTI-namen tonen.

**L, woorden**
- **L1.** In het venster Items toevoegen staan bestandsnamen naast de titels ("Rivieren van Nederland question.xml", "Kort antwoord 1 kort-antwoord-1.xml"). Volgens W1 hoort dat alleen met QTI-namen. Het eerste item heet als bestand ook nog `question.xml`, terwijl het tweede een naam naar zijn titel kreeg.
- **L2.** "Insert from file": "Kind: Fragment (include)" is QTI-taal. Het besluit van de lead noemt die naam; een docent zou "Tekst uit een ander bestand" beter begrijpen.
- **L3.** Het blok "Vensters na het inleveren" eindigt met "Feedbackvariabele" en "Attributen". Die horen onder Meer of achter QTI-namen tonen.
- **L4.** "This question only (.xml)" en "Opslaan als losse vraag…" gaan over het bestand, dus volgens W1 over het item.
- **L5.** "Best for version control" (Map met bestanden): versiebeheer is ontwikkelaarstaal. Voorstel: "Handig als je de bestanden los wilt beheren."
- **L6.** De statusbalk noemt de taal in de taal van de app ("Engels (Verenigd Koninkrijk)"); de keuzelijst in Eigenschappen noemt dezelfde taal "English (UK)". Dat volgt ADR 0038, maar naast elkaar valt het op.
- **L7.** In het toetsoverzicht staat "lineair, per item". Docenten zeggen eerder "vaste volgorde, per item inleveren".
- **L8.** Toegankelijkheid › Schermlezer › Rol toont de kale ARIA-rollen ("alertdialog", "complementary", …). Dat is bedoeld voor kenners, maar staat open voor iedereen.
- **L9.** Ongeveer 340 nl-meldingen zetten invullingen tussen rechte aanhalingstekens (`"{{identifier}}"`), terwijl de rest van de app “x” gebruikt. Het Engels doet hetzelfde. Niet in één keer aangepast: een deel noemt XML-waarden, en daar horen rechte aanhalingstekens.

**Afgehandeld (patch L1–L8, zelfde dag):** L1 bestandsnaam alleen met Show QTI names (de naam
`question.xml` van een item zonder titel blijft, ADR 0057); L2 "Kind: Text from another file"; L3
variabele en attributen onder More; L4 "item" voor het bestand in Save, menu en Recent; L5 "Handy if
you want to manage the files yourself"; L6 statusbalk en alle taallijsten noemen een taal in de taal
van de app (`languageTagName`), de sleutels `props.languageOption.*` zijn weg; L7 "no going back,
submitted per item"; L8 rollen in woorden, de ARIA-naam tussen haakjes met Show QTI names; L9 alleen
`xmlEdit.closeText` via `quoted()`. De andere ~340 teksten noemen identifiers, paden en XML-waarden
uit `qti-model`; daar is het niet mechanisch.

## Per stap

| Stap | Indruk in het Nederlands |
|---|---|
| 1 Start | Goed: "Een lege pagina voor een of meer vragen", "Goed om te weten …". |
| 2-3 Item, meerkeuze | Goed. "Als goed markeren", "Meerkeuze, 1 goed · keuzes per leerling: één", "Nog 2 te doen". "Antwoorden per leerling husselen" is informeel, maar gangbaar. |
| 4 Kort antwoord | Goed: "Antwoordvak toegevoegd. Typ de vraag in de regel erboven." |
| 5 Afbeelding | Goed: "Beschrijf de afbeelding, of markeer haar als decoratief." |
| 6 Tabel | Kolomkop aangepast. De waarschuwing over een lege kopcel is helder. |
| 7 Scoring | "Maximum" naast "Hoogste aantal punten": aangepast. "Deze antwoorden … voorbeeldleerling": aangepast. |
| 8 Voorbeeld | Goed: "Je bekijkt dit als leerling met 1 poging, met feedback.", "Wat er gebeurde". "Zoveel als gewenst": aangepast. |
| 9-10 Toets | "0 erin": aangepast. Bestandsnamen in Items toevoegen: zie L1. "Voeg een vraag toe aan deze sectie." is W1 in het Engels en in het Nederlands; niet aangepast, want het Engels zegt het ook. |
| 11-12 Opslaan, sluiten | Goed. "Kan alleen bij één vraag": aangepast. Versiebeheer: zie L5. |
| 13-15 QTI 2.x | Het rapport is in gewone woorden ("Voor de leerling verandert er niets."). "Aandacht nodig:" midden in een zin: aangepast. Identificaties: zie M4. |
| 16-17 Zoeken, ongedaan maken | Goed: "2 vervangen. Ctrl+Z zet ze terug.", "Opnieuw uitgevoerd: Alles vervangen.". "Deze vraag": aangepast. Zie M2. |
| 18 Controleren | Op een item goed ("Geen problemen in dit item."). Op de paklijst: zie M1. |
| 19 Exporteren | Goed: "Los dit op vóór het exporteren", "Rond eerst de punten bij ‘nog te doen’ af …". "Goedgekeurde antwoorden": aangepast. |
| 20 Afsluiten | "Wijzigingen opslaan?" met Opslaan, Niet opslaan, Annuleren; "Herstelde versie openen". Goed. |
| 21 Uit bestand invoegen | "Ingevoegd bestand toegevoegd": aangepast. "Soort: fragment (include)": zie L2. |
| 22 Paklijst | Goed: "river.png is verwijderd en uit 1 document gehaald. Ctrl+Z zet alles terug." |
| 23 Rechts naar links | Zie M3. |
| 24-25 Alternatieven, venster | Goed: "Wordt alleen getoond aan leerlingen van wie het profiel erom vraagt …". "die die" en "pop-up": aangepast. Zie L3. |
| 26 Taal | Goed: de talen staan in hun eigen naam met de Nederlandse erachter ("Deutsch — Duits"). |
| 27 Export wacht | Goed, zie stap 19. |
| 28-29 Uitproberen | Goed: "winter opgepakt.", "winter in Gat 1 gezet.". De melding bij een los geopend bestand is helder. De tekst over de speler is ingekort in de patch voor batch 61. |
| 30 F6 | Geen teksten nagekeken buiten de gebieden. |
