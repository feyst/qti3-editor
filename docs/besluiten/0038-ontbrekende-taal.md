# 0038 — Ontbrekende taal (`xml:lang`) op item en stimulus

Datum: 2026-12-04 · Status: besloten (2026-12-04) (spec-analist, op vraag van de lead)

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
