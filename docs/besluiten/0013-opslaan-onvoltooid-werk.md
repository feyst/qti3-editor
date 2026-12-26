# 0013 — Opslaan van onvoltooid werk

Datum: 2026-11-26 · Status: besloten (team, op advies van de jury)

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

**Onvoltooid is niet ongeldig.**
- Het model is altijd XSD-geldig. "Geen juist antwoord" of "lege keuze" zijn geldige QTI en
  dus gewone problemen in de problemenlijst.
- Save wordt nooit geblokkeerd en schrijft altijd XSD-geldige QTI. Geen conceptmarkering in het
  manifest, geen aparte conceptopslag; problemen worden bij openen opnieuw berekend.
- Fouten blokkeren alleen "Export for delivery" en "Check package".
- Tussentoestanden die nog geen QTI kunnen zijn (half getypte XML, onvolledige regel) blijven in
  de herstelopslag; Save schrijft dan de laatste geldige versie en meldt dat in de statusbalk.
- Een auteur kan een item expliciet als "nog niet af" markeren via LOM lifeCycle/status = draft.

**Test:** conformiteitstest "opslaan met open problemen geeft XSD-geldige output"
(eigenaar: conformance-tester).

## Aanvulling 2026-12-05: inhoud die al ongeldig binnenkwam

Besluit van de lead, op voorstel van de spec-analist (review van ADR 0051, herstelpunt 4).

**Aanleiding.** Een pakket of item van elders kan bij binnenkomst al XSD-ongeldig zijn, terwijl de
editor de inhoud wel kan lezen. Een voorbeeld is een element uit een andere namespace in
`imscp:file/imscp:metadata`. De CP 3.0.1-XSD heeft daar `##other` met `processContents="strict"`
("the schema must be imported"). Zonder het schema van dat element is het bestand ongeldig.
Verliesvrij bewaren en "Save schrijft altijd XSD-geldige QTI" gaan dan niet samen.

**Besluit (optie a).**
1. **Verliesvrij.** Inhoud die al ongeldig binnenkwam, blijft bewaard en Save schrijft haar terug
   zoals ze was. De editor gooit niets stil weg.
2. **Duidelijk gemeld.**
   - Het aankomstverslag noemt het bij openen.
   - De problemenlijst toont het als **XSD-fout**, op het element, met de oplossing *Remove*.
   - Na een Save met zo'n fout zegt de statusbalk dat het bestand ongeldige inhoud van elders
     bevat.
3. **Export geblokkeerd.** "Export for delivery" en "Check package" blijven geblokkeerd tot het is
   opgelost, zoals bij elke fout.
4. **Alleen voor inhoud van elders.**
   - Wat de editor zelf maakt of wijzigt, moet altijd XSD-geldig zijn. Daar geldt deze uitzondering
     nooit voor.
   - Ook als de auteur een element bewerkt dat ongeldige inhoud van elders bevat: de editor schrijft
     de bewerking zelf geldig. Alleen het ongewijzigde, ongeldige deel blijft zoals het was.
5. **De regel hierboven blijft staan voor alles wat de editor zelf maakt:** "Save wordt nooit
   geblokkeerd en schrijft altijd XSD-geldige QTI".

**Gevolgen.**
- model-dev: het model moet ongeldige inhoud van elders kunnen dragen en terugschrijven, met een
  markering "van elders, ongeldig", zodat de validatie het als XSD-fout met *Remove* meldt.
- conformance-tester: de test "opslaan met open problemen geeft XSD-geldige output" geldt voor
  inhoud die de editor maakt. Een tweede test: een ongeldig binnengekomen bestand komt na openen en
  Save inhoudelijk gelijk terug (gelijk na c14n), en het ongeldige deel staat als XSD-fout in de lijst.

## Aanvulling (2026-12-19) — Een export schrijft nooit over een werkpakket

*Export for delivery* schrijft altijd een nieuw bestand (`StorageDocument.exportCopy`). Het
werkpakket wordt niet geschreven, niet omgekoppeld en niet als opgeslagen gemarkeerd. In de tweede
desktop-rooktest bleek dat de auteur in de opslagdialoog toch het eigen pakketbestand kon kiezen. Het
werkpakket werd dan overschreven, terwijl de melding zei dat het niet veranderd was.

Besluit: kiest de auteur het bestand van een pakket dat open is (dit pakket of een ander), dan
schrijft `exportCopy` niets. De uitkomst is dan `in-use`, en de app zegt in een melding dat een
export altijd een nieuw bestand is en dat er niets is geschreven. Het platform vergelijkt de
`targetRef`s, dus het werkt voor een pad op de desktop en voor een handle in de browser.

## Aanvulling (2026-12-24) — Onvoltooid werk heet altijd "To do"

Besluit van de lead, op voorstel van model-validatie (desktopdoorloop 24-12, punt L3).

**Aanleiding.** Een ontbrekend goed antwoord heette in een nieuw item "To do" en na de eerste
opslag "1 error", bij het item, de toets en de paklijst. Een docent die opslaat is niet ineens fout.

**Besluit.**
1. Onvoltooid werk (de varianten die een regel als `unfinished` noemt, ADR 0022) heet overal en
   altijd **"To do"**: in het item, de marge, de statusbalk, de toets en de paklijst. Ook na
   opslaan en ook bij geopende en geïmporteerde bestanden. Het telt niet als error of warning.
2. *Export for delivery* en *Check package* blijven blokkeren waar de regel een error is (RPT-01,
   TEST-08 en andere), en noemen het ook daar "To do".
3. Dit vervangt het onderscheid tussen een nieuw, nooit opgeslagen item en een opgeslagen item:
   de eerste opslag verandert niets aan de meldingen. Opslaan wordt nooit geblokkeerd.
4. Gelijke to-do's van één blok worden overal samengevoegd ("3 answers are empty").

## Aanvulling 2026-12-25: een open to-do houdt elke export tegen

Besluit van de lead na de doorloop (M1): er is één regel. Een open to-do houdt *Export for delivery* en *Check and save as
zip* tegen, ook bij een vraag die geen toets gebruikt en ook als de specificatie de inhoud goedkeurt
(`qti-correct-response` is optioneel, info§5.35). Het is een regel van de editor; "Why" bij de to-do zegt dat en zegt dat
de export erop wacht. *Export item* deed dit al. Opslaan wordt nooit tegengehouden.
