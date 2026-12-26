# 0065 — `target-value` van een match table: geen nieuwe tabellen, geen gerichte XSD-uitzondering

Datum: 2026-12-19 · Status: aanvaard (lead, op advies van de spec-analist). Bevestigt en vult aan:
ADR 0014, rij "Match table"; raakt ADR 0063 (import van QTI 2.x).

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Vraag
Model-pakket meldt dat de ASI 3.0.1-XSD voor `qti-match-table-entry/@target-value` alleen
basistype-namen toestaat (`boolean`, `float`, …). Een echte waarde zoals `10` is daardoor
XSD-ongeldig. De lead vraagt drie dingen:
1. Wat doet de editor nu met een match table?
2. Welke regel volgen we voor "elke uitvoer XSD-geldig"?
3. Zijn voorstel: schrijven wat de tekst bedoelt, en het attribuut op één lijst zetten die de
   XSD-validatie gericht negeert.

## Spec
- **XSD.** In ASI 3.0.1 en 3.0.0 (`MatchTableEntryDType`) is `target-value` een opsomming van
  base-type-namen. De documentatie bij dat type is die van BaseType. `source-value` is `xs:int`.
  `qti-interpolation-table-entry/@target-value` is gewoon `xs:string`, net als `default-value`
  van beide tabellen.
- **Information Model.**
  - De tabel van `target-value` (info§7.23.2) zegt hetzelfde als de XSD: data type
    BaseTypeEnum, met de opsomming als value space.
  - De beschrijving zegt iets anders: "The target value that is used to set the outcome when a
    match is found."
  - info§5.90 en info§5.90.1: een match table zoekt een exacte overeenkomst. Zonder
    overeenkomst geeft hij `default-value`, en zonder `default-value` NULL.
  - Bij de interpolation table is `target-value` een String (info§7.18.3).
  - De tekst bedoelt dus een waarde. Het datatype is een fout in het model, en de XSD is daaruit
    gegenereerd.
- **Geschiedenis.**
  - In 2.1 heet het attribuut in de XSD zelfs `targetType` (`xs:string`), terwijl de infotekst
    `targetValue [1]: valueType` zegt.
  - In de 2.2.4-XSD heet het `targetValue`, maar met dezelfde opsomming als in 3.0.
  - De fout zit er dus al sinds 2.1 in en is door 1EdTech nooit hersteld.
- **Erratum.** Er is geen erratum dat we kunnen vinden. De errata-URL van 1EdTech
  (`imsglobal.org/spec/qti/v3p0/errata/`) geeft een 404. In onze bronnen staat niets. **De spec
  laat dus open wat een geldige match table is.** Een tabel die iets doet, is volgens de XSD
  ongeldig. Een geldige tabel zet een outcome op het woord `float`.
- In de officiële voorbeelden komt geen `qti-match-table` voor.

## Stand van de editor (vraag 1)
Ingevoerd volgens ADR 0014. Gecontroleerd op 844930b:
- `packages/editor/src/scoring/outcomes.ts`:
  - `readTable` leest beide soorten tabellen.
  - `tableElement` schrijft een match table alleen terug met de items die gelezen zijn,
    ongewijzigd.
- `apps/web/src/shell/scoring/ConversionTable.tsx`:
  - Een match table wordt alleen getoond, met de tekst `scoringView.vars.table.matchKept`: "kept as
    it is; the editor does not change it".
  - De knop om een tabel toe te voegen maakt altijd een interpolation table.
  - Een match table kan de auteur niet maken en niet bewerken.
- De engine (`qti-model` rp) gebruikt `target-value` als waarde, zoals de tekst bedoelt. Dat staat
  in de conformance-gevallen `qti-lookup-outcome-value > match-*`.
- Daaruit volgt: de editor maakt nooit zelf een ongeldige match table. Ongeldige XML ontstaat
  alleen als het binnengekomen bestand al een ongeldige tabel had. In dat geval blijft hij
  ongewijzigd staan. ADR 0013 (`newInvalidQti`) telt zo'n fout als "kwam ongeldig binnen" en niet
  als fout van de auteur.

## Besluit
1. **We houden ADR 0014 aan: geen nieuwe match tables.**
   - Een omzetting van een geheel getal naar een waarde schrijft de editor als interpolation
     table. Die is XSD-geldig (info§5.78, info§7.18).
   - Een exacte omzetting kan daar ook mee, op voorwaarde dat er een `default-value` is. Zet per
     bron `k`, van hoog naar laag, eerst een item met `source-value="k+1"` en de default als
     doel, en daarna een item met `source-value="k"` en de waarde. Een default NULL is zo niet uit
     te drukken.
   - Als de vraag naar een echte match-editor komt, is dit de route, niet een ongeldige
     match table.
2. **Gelezen match tables blijven ongewijzigd.** Dat geldt ook als ze ongeldig binnenkwamen. De
   engine rekent met de bedoelde waarde (info§7.23.2, beschrijving), zodat preview en "Try it"
   kloppen met wat de auteur bedoelde.
3. **Geen gerichte uitzondering in de XSD-validatie.** De regel "elke uitvoer XSD-geldig" blijft
   streng, zonder lijst met uitzonderingen.
   - De uitvoer gaat naar systemen die tegen dezelfde XSD valideren. Een pakket dat wij "geldig"
     noemen, mag daar niet geweigerd worden.
   - Een tabel die al ongeldig binnenkwam, blijft ongewijzigd staan. ADR 0013 vangt dat: de
     auteur krijgt er geen nieuwe fout door, en de melding bij het openen noemt het bestaande
     probleem.
   - Het alternatief is afgewezen: schrijven wat de tekst bedoelt en het attribuut gericht
     negeren in de validatie.
4. **Import van een 2.x-`matchTable` (ADR 0063).**
   - **Waar het exact kan,** namelijk als de tabel een `defaultValue` heeft, schrijft de import
     een `qti-interpolation-table` met dezelfde uitkomst:
     - per bron `k`, van hoog naar laag, eerst een item `source-value="k+1"` met de default als
       doel, en daarna een item `source-value="k"` met de waarde. Elk item heeft
       `include-boundary="true"`;
     - het item `k+1` vervalt als `k+1` zelf een bron is;
     - de tabel krijgt dezelfde `default-value`.
     Het importrapport meldt dit als omzetting met een vormwijziging (niveau info, ADR 0063 §5),
     met de naam van de outcome.
   - **Zonder `defaultValue`** geeft de tabel NULL voor een bron zonder item, ook boven de
     grootste bron. Een interpolation table kan NULL niet als doel uitdrukken. De tabel is dan
     klasse C: hij wordt niet omgezet, het item krijgt een markering, en het rapport geeft een
     fout met code `import.*`.
   - Een 2.x-tabel die al een base-type-naam als `targetValue` heeft (geldig in 2.2, betekenisloos)
     valt onder hetzelfde: omzetten waar het exact kan, met die naam als waarde.
   - In `spec/mapping/qti2-to-qti3.json` krijgt `matchTable` (en `matchTableEntry`) klasse B met
     deze regel en een verwijzing naar deze ADR, met het C-geval als `reason`.
5. **Melden bij 1EdTech.** Dit staat al op de lijst in `docs/specs/07-open-vragen.md`, punt 16.
   Melden is externe communicatie; de lead legt het voor aan de gebruiker. Wat we melden:
   - het datatype van `target-value` in info§7.23.2 en in de XSD;
   - de naam `targetType` in de 2.1-XSD, als bewijs dat de fout oud is.

## Gevolgen
- In de editor verandert geen code. De matrixrijen `asi-3.0.1:qti-match-table*` houden hun
  uitzondering (ADR 0014, scope ui); bij de volgende matrix-sync komt 0065 bij de reden.
- Model-pakket en model-dev (eigenaar van `mapping.mjs`) bouwen punt 4: de omzetting, het rapport,
  de mappingrij en tests met de vorm `[import:<row-id> | info§5.78 | info§5.90]`.
- Een unit-test op `ConversionTable` (geen knop voor een match table) is gewenst; de e2e van de
  conversietabel maakt al een interpolation table.
