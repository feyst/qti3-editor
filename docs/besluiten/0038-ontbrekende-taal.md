# 0038 — Ontbrekende taal (`xml:lang`) op item en stimulus

Datum: 2026-12-04 · Status: besloten (2026-12-04) (spec-analist, op vraag van de lead)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: stap 7, ontwerp 3 bevinding 1 ("taal ontbreekt" heeft geen regel); ontwerp 2 meldt het ook.
Zie `docs/ontwerpen/07-toegankelijkheid/jury-anon/spec-oordeel.md` A2.

## Wat de spec zegt
- `xml:lang` op `qti-assessment-item` is optioneel: `language` [0..1], "The default language for
  the Item. Natural language identifiers as defined by [BCP 47]" (`info§4.1.4`; XSD
  `AssessmentItemDType`, `use="optional"`). Hetzelfde voor `qti-assessment-stimulus`
  (`info§4.3.4`). `qti-assessment-test` heeft geen `xml:lang` (XSD `AssessmentTestDType`).
- De spec geeft **geen default** en zegt niet waar een player de taal anders vandaan haalt. Een item
  is een eigen document; het erft niets van de toets of het manifest.
- Een lege waarde is toegestaan en betekent "taal onbekend" (`info§5.20.3`/`§5.20.4` voor inhoud;
  `xml:lang=""` is geldig volgens de XSD, ook op het item).
- Kaartentries onderscheiden zich met `xml:lang` of eigen `data-*` (`info§5.27`); voor
  `keyword-translation` is de taal de enige gangbare sleutel.

Dat een item zonder taal een probleem is, staat dus **niet** in QTI. Het volgt uit wat de taal
aanstuurt: voorlezen, schermlezers, afbreken en de keuze van een vertaling (stap 7). Dit is een
editorkeuze.

## Voorstel
1. **Nieuw item of nieuwe stimulus**: de editor schrijft altijd `xml:lang`. De waarde is de
   inhoudstaal van het pakket (instelling in stap 10); zonder pakket de laatst gebruikte
   inhoudstaal. De allereerste keer staat de taal als zichtbaar veld in de dialoog *New item*,
   voorgesteld uit de taal van het besturingssysteem. Niet de UI-taal van de editor stil
   overnemen: die zegt niets over de taal van de toets.
2. **Geopend item of stimulus zonder `xml:lang`**: de editor voegt niets stil toe (verliesvrij
   lezen). Er komt een nieuwe authoring-regel, voorstel **AUTH-16** "The item has no language"
   (warning, blokkeert export niet, ADR 0022). Snelle oplossing *Set language: <taal>*, met als
   voorstel in deze volgorde: de inhoudstaal van het pakket, de taal van een gekoppelde stimulus,
   de laatst gebruikte inhoudstaal. Geen taaldetectie op de tekst als feit; hoogstens als derde
   suggestie, gemarkeerd als gok.
3. **`xml:lang=""`** is een bewuste keuze "Unknown" (ADR 0016): geen melding.
4. **Elementen in het item** zonder `lang` erven de taal van het item; geen melding.
5. **Kaartentry zonder taal** in een kaart `keyword-translation`: warning (zelfde regel, andere
   melding: "This translation has no language"), want de player kan hem niet kiezen. Bij andere
   supports niet, want daar mogen `data-*`-attributen het onderscheid maken.
6. Een stimulus en een item met verschillende talen zijn toegestaan (een Engelse tekst bij een
   Nederlandse vraag); geen melding.

## Open
- De naam en plaats van de pakketinstelling "inhoudstaal" (stap 10, samen met de LOM-taal in het
  manifest).
- AUTH-16 staat in `spec/rules/catalog.json` (2026-12-04); implementatie bij model-validatie.

## Aanvulling 2026-12-04: inhoudstaal van het pakket in de manifest-LOM

Vraag van ontwerper-b (stap 10, variant B, bevinding 6): de inhoudstaal van het pakket
(*File › Info › Content language*) opslaan als `general/language` van de LOM van het manifest.
Dat sluit het open punt hierboven.

**Wat de spec zegt.**
- `general/language` in een LOM-record heeft "one value for each of the languages referred to by
  the language attributes on the associated assessmentItem, test or object bank and its
  'bodyElements'" (`md§2.7.1.3`). Voor de manifest-LOM is dat het pakket: de verzameling niet-lege
  `xml:lang`-waarden van alle items en stimuli (PKG-06). Het is dus een afgeleide lijst, geen vrije
  instelling.
- De spec zegt niets over de volgorde van die waarden en kent geen "hoofdtaal" van een pakket.
- Of een waarde mag staan voor een taal die (nog) geen document gebruikt, zegt de spec niet
  expliciet: de zin eist een waarde per gebruikte taal en verbiedt extra waarden niet. **Dat laat
  de spec open**; PKG-06 controleert alleen ontbrekende talen.
- De manifest-LOM is optioneel (één `lom:lom` per manifest, ADR 0041).

**Besluit.** Ja, met deze invulling:
1. **Bestemming**: de inhoudstaal staat als **eerste** waarde van `general/language` in de
   manifest-LOM. Daarna volgen de andere talen die de documenten in het pakket gebruiken, zodat de
   lijst aan `md§2.7.1.3` voldoet. Dat de eerste waarde de inhoudstaal is, is een editorconventie;
   voor een ander programma is het gewoon de talenlijst.
2. **Instellen** is een bewuste handeling van de auteur. Daarbij maakt de editor zo nodig de
   manifest-LOM aan. Vanaf dan houdt hij `general/language` bij elke opslag bij: inhoudstaal
   voorop, dan de gebruikte talen.
3. **Wijzigen** van de inhoudstaal verandert geen `xml:lang` van bestaande items of stimuli. Hij
   geldt voor nieuwe documenten (§1 hierboven) en is het eerste voorstel bij *Set language* van
   AUTH-16.
4. **Lezen** (pakket van elders): de inhoudstaal is de eerste waarde van `general/language` in de
   manifest-LOM. Zonder die waarde: de taal die alle items en stimuli delen, als ze er één delen.
   Anders "Not set". Dan vraagt de dialoog *New item* de taal zoals in §1.
5. **Niet stil invullen**: in een geopend pakket waarvan de auteur de inhoudstaal niet instelt,
   past de editor de manifest-LOM niet aan (verliesvrij). Ontbreekt daar een gebruikte taal, dan
   meldt PKG-06 dat, met de snelle oplossing "Add the languages the package uses".
6. Een pakket zonder items, met alleen de inhoudstaal in `general/language`, is toegestaan (zie
   het open punt hierboven). Geen melding.

## Aanvulling 2026-12-24: tip in plaats van waarschuwing, en één knop voor het pakket

Na het omzetten van QTI 2.x had bijna elk bestand deze melding (88 van de 108 in het corpus), en
ze overstemde de rest (doorloop `walkthrough-qti2-corpus-2026-12-24`, H4). Besluit lead:

- `no-language` is een **note** (tip). `translation-without-language` blijft een waarschuwing.
- Hebben twee of meer bestanden van een pakket geen taal, dan toont *Not right yet* één melding met
  *Set the language of all of them*, in plaats van één per bestand. Voorgesteld, en te wijzigen: de
  taal van de pakketbeschrijving, anders die van de bestanden, anders die van de computer. Eén stap
  voor undo.
- Er wordt nog steeds niets stil ingevuld.
