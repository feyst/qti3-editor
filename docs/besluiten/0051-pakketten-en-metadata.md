# 0051 — Pakketten en metadata (ontwerpstap 10)

Datum: 2026-12-05 · Status: besloten (team, op advies van de jury); aanvulling CSM besloten door de lead 2026-12-05; aanvulling interactionKind besloten door de lead 2026-12-11; aanvulling xml:base besloten door de lead 2026-12-24

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Drie varianten, blind beoordeeld met spec-oordeel in Chromium en WebKit
(`docs/ontwerpen/10-pakketten-metadata/jury.md`): C "De paklijst" 64/75, D "The register" 61, B "File ›
Info, zoals in Word" 46. Alleen C zet de volledige LOM in de UI (dekkingsaudit rij 9); alle drie tonen
de QTI-metadata alleen-lezen met toolVendor en scoringMode bewerkbaar (rij 8). B mist een groot deel
van de LOM (ook status, version, learningResourceType) en vervangt de talenlijst door één waarde, in
strijd met md§2.7.1.3 en PKG-06.

## Keuze
Variant C: het pakket als **paklijst** — een eigen pagina met het aankomstverslag dat blijft staan,
de problemen bovenaan met hun oplossing, en per bestand een etiket dat per veld zegt of de auteur het
invult of de editor. De volledige LOM: vaste velden voor wat docenten gebruiken, de rest via
*Add a line…* per rubriek; afgeraden velden achteraan met "not advised for QTI", wel schrijfbaar.

Overnemen uit D:
- het **register** als tweede weergave (tabel met een rij per bestand, Ctrl+D, Ctrl+Shift+End,
  "Set for 200 rows", weergaven met aantallen), met dezelfde rekenbladbediening als het pakketblad van
  ADR 0050 (Ctrl+Shift+K);
- de tabel "Label said / Item says" en het opslagverslag.

Overnemen uit B:
- *Point to* met "same name, other capitals" voorgekozen;
- de AfA-zin bij het bestand van een variant;
- "[Compatibility Mode]" in de titelbalk bij een 3.0.0-pakket.

## Herstellen in C
1. De fix-keuzelijst voert pas uit na Enter, niet bij een pijltoets (WCAG 3.2.2).
2. Contrast van keuzelijst en toetsaanduiding in donker (nu 1,12:1).
3. De statusregel bij F8 leest één melding voor, niet 150 bestandsnamen.
4. Bij openen geen stille manifest-LOM en geen geraden taal (spec-oordeel A1, ADR 0038).
   Een vreemd element in `imscp:file/imscp:metadata` (A2):
   - het blijft bewaard en staat in het aankomstverslag;
   - bewaren en geldig blijven gaan niet altijd samen. De CP-XSD heeft daar `##other` met
     `processContents="strict"`, dus de output is alleen geldig als het schema van dat element
     beschikbaar is;
   - is het schema niet beschikbaar, dan meldt de editor een XSD-fout met *Remove*, en is de export
     geblokkeerd tot het weg is (ADR 0013);
   - de editor gooit het element nooit stil weg.
5. Een bereik van vragen in één keer selecteren (Shift+pijl, Ctrl+A in de lijst).

## Beslispunten
1. **Pagina én tabel:** de paklijst is de standaard, het register de tweede weergave voor werk aan
   veel bestanden.
2. **LOM:** volledig instelbaar zoals hierboven; een gelezen afgeraden veld staat als regel in het
   etiket met dezelfde opmerking.
3. **Taal van het pakket:** volgens de aanvulling op ADR 0038 — nooit stil wijzigen bij openen of
   opslaan; instellen zet de inhoudstaal voorop en daarna de gebruikte talen, zonder iets weg te laten.
   Eén functie in `packages/qti-model` voor de talenlijst, gedeeld door etiket, PKG-06 en de fix.
4. **Bestandsnamen:**
   - de extensie staat vast bij hernoemen;
   - verboden tekens worden geweigerd, net als een naam die alleen in hoofdletters verschilt;
   - een spatie geeft een waarschuwing met een voorstel (koppelteken);
   - houdt de auteur de spatie, dan schrijft de editor elke verwijzing als URI-referentie met `%20`
     (`file/@href` en de verwijzingen in de documenten zijn `xs:anyURI`). In de zip blijft de naam
     met een spatie.
5. **Opslaan met fouten:** *Solve it first* is de standaard; *Save anyway* biedt "Mark … as a draft"
   (standaard aan, schrijft `lifeCycle/status = draft`). De controle noemt ook wat in de zip verloren
   gaat (AfA DRD, ADR 0015).
6. **PKG-01** blijft een error (aanvulling ADR 0025); de paklijst noemt het "a file that is left over"
   met *Keep* en *Remove*.

## Gevolgen
- Model: een functie voor de talenlijst van het pakket; `usedBy`, `retargetReference` en
  `removeReferences` in `packages/qti-model/src/cp` voor de herstelacties.
- Bouw in `apps/web` na de toets-samensteller (ADR 0046) en samen met het pakketblad van ADR 0050.

## Aanvulling 2026-12-05: leerdoelen (CSM/CASE) in het etiket

### Besluit (lead, 2026-12-05)
Het besluit hierboven noemt de curriculum-standaarden (`csm:*`, 7 elementen; spec-brief 10 §4) niet.
De plek uit de kaart van variant C (§4) wordt overgenomen, met de grenzen die de XSD stelt.

**Spec.** Curriculum Standards Metadata koppelt leerdoelen en CASE-identifiers aan een toets of item
(impl§2.1.3, impl§6.4). In CP 3.0.1 mag `csmd:curriculumStandardsMetadataSet` hoogstens één keer
voorkomen in `manifest/metadata` en in `resource/metadata`: na `schema`/`schemaversion`
respectievelijk `qtiMetadata`, vóór `lom` (`ManifestMetadataDType`, `ResourceMetadataDType`).
Binnen de set (CSM 1.1-XSD):
- `curriculumStandardsMetadata+` met `@providerId?`;
- daarin `setOfGUIDs+` met `@region?` en `@version?`;
- daarin `labelledGUID+` met `label?`, `caseItemURI?` (xs:anyURI) en `GUID` (verplicht);
- op de set zelf `@resourceLabel?` en `@resourcePartId?` ("identify the resource part e.g. a QTI-Item
  within a QTI-Assessment").

| Spec | Plek |
|---|---|
| `curriculumStandardsMetadataSet` | Etiket › sectie *Learning goals*, voor het pakket (manifest) en voor elke regel (resource) |
| `labelledGUID` | één doel: *Add a learning goal*, *Remove this goal* |
| – `label` | *Goal* |
| – `caseItemURI` | *Web address*; moet een geldige URI zijn |
| – `GUID` | *Code*, verplicht. Leeg gelaten stelt de editor het laatste padsegment van het adres voor, zichtbaar in het veld en te wijzigen (zo staat het in het CASE-voorbeeld van impl§6.4). Zonder adres en zonder code wordt het doel niet geschreven en volgt een melding. |
| `curriculumStandardsMetadata/@providerId` | per doel *Whose list, region, version…* › *Whose list* |
| `setOfGUIDs/@region`, `@version` | daar ook: *Country or region*, *Version of the list*. Doelen met dezelfde drie waarden komen in één `setOfGUIDs` onder één `curriculumStandardsMetadata`. |
| `@resourceLabel`, `@resourcePartId` | *Goals for a part only…* › *Goals are about* (vrije tekst) en *Part* (keuzelijst met de identifiers uit het document: item-refs en outcome-declaraties bij een toets, outcome-declaraties bij een item; vrije invoer mag ook) |

Grenzen en gedrag:
1. **Eén set per etiket.** De XSD staat één set per `metadata` toe, dus *Part* geldt voor alle doelen
   van dat etiket. Een tweede deel kiezen kan niet. De UI zegt dat bij *Goals for a part only…* en
   biedt geen tweede set aan. Doelen per item in een toets horen op het etiket van het item zelf.
2. **Gelezen vorm bewaren.** Een gelezen indeling (volgorde, sets met dezelfde provider/region/version
   apart) blijft staan tot de auteur een doel toevoegt of wijzigt. Daarna schrijft de editor de
   samengevoegde vorm (zoals ADR 0040 §4).
3. **Niet aangeboden, wel bewaard:**
   - CSM in `file/metadata`: geldig, want de CSM-namespace is geïmporteerd in `grpStrict.any`;
   - CSM in een extern LOM-bestand (impl§6.3);
   - een outcome-declaratie als eigen resource `imsqti_outcomes_xmlv3p0` met CSM (impl§6.4).

   Het aankomstverslag noemt ze onder *Kept as it arrived*. Een plek in de UI voor outcomes-resources
   laat ik open: de spec geeft alleen een voorbeeld, geen eis.
4. **Meerdere vragen tegelijk:** *Label for these n…* kan een doel aan alle gekozen etiketten
   toevoegen. Het voegt toe en vervangt niets ("nothing is overwritten without you", ADR 0050).
5. **Model:** de csm-lezer en -schrijver in `packages/qti-model/src/cp/metadata.ts` bestaan. Matrix:
   de 7 csm-rijen hebben `design` ADR 0051 (aanvulling CSM).

Open in de spec: de betekenis van `providerId`, `region` en `version` is alleen in de XSD-annotaties
beschreven ("originator of the GUID scheme", "geographical/socio-political/etc. region", "any
relevant versioning information"). Er is geen vocabulaire. De editor biedt daarom vrije tekst, met
de waarden die al in het pakket staan als suggestie.

## Aanvulling 2026-12-11: `interactionKind` met de hand, `customTypeIdentifier` afgeleid

Bron: notitie `docs/ontwerpen/matrix-todo-rijen.md` §D. Besluit van de lead: optie 1.

**Wat de spec zegt.**
- `qtim:portableCustomInteractionContext` [0..1] heeft twee velden, beide [0..1] (md§2.3.1.5, §2.4.1).
- `customTypeIdentifier` dient "to disambiguate which class of PCI is in use" (md§2.4.1.1).
- `interactionKind` geeft "insight into the nature of the PCI", bijvoorbeeld "authoring" voor een PCI
  waarmee de kandidaat muziek op een notenbalk schrijft (md§2.4.1.2). Het is een vrije tekst
  (normalizedString) voor psychometrici.

**Besluit.**
1. **`interactionKind`** is, naast toolVendor en scoringMode, met de hand in te stellen op het
   etiket (§3, rubriek QTI-metadata).
   - Het is één tekstveld, alleen zichtbaar als het item een `qti-portable-custom-interaction` bevat.
   - Er is geen vocabulaire: de spec geeft er geen. De waarden die al in het pakket staan, komen als
     suggestie.
   - Een gelezen waarde blijft staan.
   - Bevat het item geen PCI meer, dan blijft een gelezen waarde bewaard en geeft het etiket een
     opmerking met Remove. De editor verwijdert het veld niet stil (ADR 0013).
2. **`customTypeIdentifier`** blijft afgeleid. De waarde komt uit
   `qti-portable-custom-interaction/@custom-interaction-type-identifier` (info§5.106.1: "identifies
   the particular custom interaction type"). Dat is een lezing: md§2.4.1.1 noemt de bron niet
   letterlijk, maar dit is de enige plek in het item die het PCI-type identificeert.
   - Heeft het item meer dan één PCI, dan komt de waarde van de eerste. Daarover zegt de spec niets:
     het element is [0..1].
   - De afleiding leest nu een attribuut dat niet bestaat (`custom-type-identifier`). Dat herstelt
     model-pakket.
3. **Matrix.**
   - `qtim:interactionKind` heeft geen UI-uitzondering meer, maar `design` ADR 0051.
   - `customTypeIdentifier` en `portableCustomInteractionContext` houden de uitzondering (afgeleid,
     alleen-lezen).

## Aanvulling 2026-12-11: dependency, `xml:base` en vreemde LOM-attributen beheert de editor

Besluit van de lead, via model-pakket. Vastgelegd door spec-analist.

**Wat de spec zegt.**
- `imscp:dependency` (met `@identifierref`) zegt dat een resource een andere nodig heeft. Impl§6
  gebruikt het bijvoorbeeld voor items die een gedeelde stimulus delen (`<dependency
  identifierref="Stimulus1"/>`). De CP 3.0.1-XSD maakt `identifierref` een IDREF.
- `xml:base` is optioneel op `imscp:manifest`, `imscp:resources` en `imscp:resource` (CP 3.0.1-XSD).
  Impl§6 en het info-model zeggen er niets over. De waarde geldt als basis voor de `href`'s eronder.
- Elk LOM-element staat attributen uit een andere namespace toe (`xs:anyAttribute
  namespace="##other" processContents="lax"` in `imsmd_loose_v1p3p2.xsd`). LOM en het QTI-profiel
  (md§2.7) geven ze geen betekenis.

**Besluit.**
1. **Dependency.** De editor beheert `imscp:dependency` en `@identifierref` zelf. `finalizePackage`
   leidt ze af uit de verwijzingen in het document: `qti-assessment-*-ref`, `template-location`,
   media en `xi:include`. Verdwijnt de verwijzing, dan verdwijnt de dependency ook.
   *Use in other questions…* (ADR 0050) schrijft er een als gevolg van de verwijzing. In de paklijst
   ziet de auteur een ontbrekende dependency en herstelt die met *Complete the list of the package*
   (`package.fix.dependencies`).
2. **`xml:base`** op manifest, resources en resource wordt gelezen en verliesvrij bewaard, en
   meegenomen bij het oplossen van bestandspaden. Er is geen bedienelement. De editor schrijft zelf
   geen `xml:base`.
3. **Vreemde attributen op LOM-elementen** (`@{##other}*`) worden gelezen en verliesvrij bewaard,
   ook als de auteur de regel in het etiket bewerkt. Er is geen bedienelement (besluit lead).
4. In de matrix houden de twee dependency-rijen hun UI-plek in de paklijst; ze krijgen geen
   uitzondering. `package-dependency.test.ts` bewijst dat de dependency de verwijzingen volgt, met
   de verwijzing verdwijnt en XSD-geldig is.
5. De drie `xml:base`-rijen en de 64 `@{##other}*`-rijen op LOM-elementen krijgen een
   UI-uitzondering met scope `ui`, net als `xml:lang` in ADR 0016 §1. Ze staan op getest omdat een
   test de belofte bewijst:
   - `package-matrix-rows.test.ts`: `xml:base` blijft na opslaan staan en de bestanden blijven
     vindbaar, en een vreemd attribuut op elk LOM-element komt ongewijzigd terug.
6. `imscp:file/imscp:metadata` valt hier buiten. Die rij krijgt UI in het etiket (frontend-overig, met
   model-pakket).

**Daarbij gerepareerd (model-pakket):** een manifest zonder `metadata`, `schema` of `schemaversion`
werd zo ook weer geschreven, en was dan XSD-ongeldig tegen CP 3.0.1. De editor vult het nu aan, met
de info-melding `cp.upgraded.metadata-added` (impl§6.1, ADR 0006).

## Aanvulling 2026-12-24: hoe `xml:base` gelezen wordt (besluit lead, na spec-review)

`xml:base` op `imscp:manifest`, `imscp:resources` en `imscp:resource` wordt gelezen zoals XML Base het
voorschrijft, dus volgens RFC 3986 §5.2.3 (de enige bron is de CP 3.0.1-XSD; impl§6 en het
informatiemodel zeggen er niets over). Elke base wordt opgelost tegen de vorige, met de paklijst zelf
als eerste document. Een base zonder slash aan het eind verliest zijn laatste segment: `pack` met
`q1.xml` geeft `q1.xml`, en `pack/` met `items` geeft `pack/q1.xml`. Een absolute base
(`http://…`, `//host/…`) is geen map van het pakket: de bestanden eronder worden niet uit het pakket
gelezen en PKG-01 geeft de waarschuwing `external-base`. De editor schrijft zelf nooit een `xml:base`;
een bestaande blijft behouden en nieuwe verwijzingen worden relatief eraan geschreven
(`cp/xml-base.ts`, `hrefIn`). Rijen: `cp-3.0.1:imscp:manifest/@xml:base`,
`cp-3.0.1:imscp:resources/@xml:base`, `cp-3.0.1:imscp:resource/@xml:base`; tests
`xmlbase-rfc.test.ts` en `xmlbase-matrix.test.ts`.
