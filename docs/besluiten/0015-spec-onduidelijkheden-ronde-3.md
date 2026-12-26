# 0015 — Spec-onduidelijkheden, ronde 3 (stap 8–11)

Datum: 2026-11-26 · Status: besloten (team, op advies van de spec-analist); gecorrigeerd 2026-12-05 (punt 9 van stap 9)

Audit 2026-12-26 (66da0455): geldt; punt 11 is herzien in de eigen aanvulling (XSD in de app). Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: open punten in `docs/ontwerpen/{08,09,10,11}-*/spec-brief.md`.

| Stap | Punt | Besluit |
|---|---|---|
| 8 | Identifier van een item-ref: Information Model eist op één plek gelijkheid met het item-identifier, elders een eigen identifier per verwijzing | Bij toevoegen het item-identifier voorstellen; afwijken toegestaan met waarschuwing; bij een tweede opname van hetzelfde item een eigen identifier. Op de 1EdTech-lijst (vraag 16). |
| 8 | Lege sectie: XSD staat het toe, Information Model niet | Fout in de validatielaag (regel TEST-08); tijdelijk toegestaan in het model, nooit in de output. |
| 8 | Adaptive selection (CAT) | Lezen, bewaren en de vier verwijzingen bewerkbaar maken; geen simulatie. |
| 8 | Extensies in `qti-selection`/`qti-ordering` | Lezen en bewaren, niet bewerkbaar. |
| 9 | Stimulus body met interacties: Information Model ja, XSD nee | De XSD volgen: geen interacties in stimuli; afwijkend materiaal geeft een validatiefout. Op de 1EdTech-lijst. *Gecorrigeerd 2026-12-05, zie onder.* |
| 9 | Plaatsing van de stimulus in het item | "Place stimulus here" schrijft `data-stimulus-idref` en `class="qti-shared-stimulus"` (`impl` §3.7); zonder plaatsing beslist de player. |
| 9 | Companion materials op toetsniveau bestaan niet | Hulpfunctie in de toets-samensteller die dezelfde companion materials naar elk item schrijft. |
| 10 | AfA DRD alleen via `cpext:variant`, dat CP 3.0.1 verbiedt | Lezen uit 3.0.0-pakketten en **in het geheugen** bewaren (niet in 3.0.1-output; zie de aanvulling hieronder), niet aanbieden in de UI. Uitzondering op "feature-compleet", vastgelegd in de dekkingsmatrix met deze ADR als reden. Op de 1EdTech-lijst. |
| 10 | `schemaversion`: Implementation Guide eist 3.0.0, CP 3.0.1-XSD alleen 3.0.1 | 3.0.1 schrijven (ADR 0006); bij lezen beide accepteren. Op de 1EdTech-lijst. |
| 10 | Resource-typenamen: `imsqti_responseprocessing_xmlv3p0`/`imsqti_usagedata_xmlv3p0` (Implementation Guide) vs `imsqti_resprocessing_xmlv3p0`/`qtiusagedata/xml` (XSD) | Schrijven volgens de XSD, beide herkennen bij lezen (regel PKG-02). Op de 1EdTech-lijst. |
| 10 | QTI-metadata: genereren of bewerken | Genereren bij elke export uit het item (alleen `toolVendor` en `scoringMode` human/externalmachine handmatig); afwijkingen bij import als waarschuwing. |
| 10 | QTI 2.x-inventaris | Pas toevoegen als de import aan de beurt is (2.2-XSD's in `spec/sources.json`, inventaris en mappingtabel 2.2 → 3.0); nu het model zo houden dat een vertaallaag mogelijk blijft. |
| 10 | Media als `file` of als eigen resource | Gedeelde media (meer dan één item) als eigen `webcontent`-resource met dependencies, overige als `file` van het item. |
| 11 | Standaardscenario voor een los item (geen item-session-control) | Preview start met de spec-defaults, maar met show-feedback, allow-review en show-solution aan; dat wordt getoond en is per instelling om te zetten. |
| 11 | Toetspreview | Niet in stap 11; vervolg na stap 8, zonder CAT. |
| 11 | Verschillen tussen `qti-components` en onze engine | Preview toont de score van onze engine; bij afwijking een melding "players can differ" en het verschil wordt gelogd voor de conformance-tester. |
| 11 | Valideren tijdens typen of bij opslaan | XSD en regelcatalogus doorlopend op de achtergrond (F8 uit ADR 0005), volledige run bij opslaan en export. |

## Aanvulling 2026-12-04: AfA DRD wordt niet geschreven, de editor meldt het verlies

Ontwerper-c (stap 10, variant C, bevinding 10) wees erop dat "bewaren" hierboven te ruim is.
**Dat klopt.**

**Wat de spec zegt.**
- In de 3.0.1-schema's staat `drd:accessForAllResource` alleen in `cpx:variant/cpx:metadata`
  (`imsqtiv3p0p1_cpextv1p2_v1p0.xsd`, `Metadata.Type`).
- `imscp:resource` staat `cpx:variant` toe met `maxOccurs="0"`
  (`imsqtiv3p0p1_imscpv1p2_v1p0.xsd`).
- `impl§6.6` beschrijft DRD alleen in die vorm.
- Nagerekend: een manifest met `cpx:variant` in een resource is ongeldig in libxml2 en Xerces.

**Eén plek die technisch wel kan.** `file/metadata` heeft een strikte `##other`-wildcard
(`FileMetadataDType`, groep `grpStrict.any`). Een `drd:accessForAllResource` daarin, met de
drd-XSD in `xsi:schemaLocation`, is geldig in beide validators (nagerekend). De spec beschrijft die
plek niet, dus een player of afnamesysteem zoekt er niet. Bovendien hoort de variant-relatie zelf
bij `cpx:variant`, en die gaat dan toch verloren. Die uitwijkplek gebruiken we daarom **niet**: het
zou een eigen vorm zijn die er geldig uitziet, maar die niemand leest.

**Besluit.** Dit vult ADR 0009 aan.
1. **Lezen**: DRD en de variant-relatie uit een 3.0.0-pakket komen in het model. De
   variant-resources en hun bestanden blijven gewone resources (ADR 0009).
2. **Bij openen**: per betrokken resource een melding in Problems, soort "upgrade" (stap 11):
   - "This package has a language/accessibility variant (AfA DRD). QTI 3.0.1 cannot store it;
     it is lost when you save."
   - Er staat geen spec-paragraaf in die melding als regel. De reden is deze ADR en ADR 0009.
3. **Bij opslaan/export als 3.0.1**: de editor schrijft geen `cpx:variant` en geen DRD. In het
   opslagverslag staat per resource wat vervalt: de relatie en de DRD-velden, met de
   belangrijkste waarden zoals `languageOfAdaptation` en `isAdaptationOf`. Zo kan de auteur het
   elders vastleggen.
4. **Geen stille uitwijk**: niet naar `file/metadata`, niet naar LOM en niet naar `data-*`.
5. **Zolang het document open is**, blijft de DRD in het geheugen. Ctrl+Z en "opnieuw openen
   zonder opslaan" verliezen dus niets.
6. Als 1EdTech `cpx:variant` in 3.0.1 weer toestaat, schrijft de editor de bewaarde relatie en de
   DRD terug (ADR 0009, Gevolgen). De vraag staat op de 1EdTech-lijst.


## Aanvulling 2026-12-04 (2): een AfA-variant niet omzetten naar een catalogus

Vraag van ontwerper-b (stap 10, variant B, bevinding 7): moet de editor een AfA-variant bij het
opslaan omzetten naar een toegankelijkheidscatalogus (`qti-catalog`), in plaats van hem te laten
wegvallen?

**Wat de spec zegt.**
- Een variant is "a different version of what is essentially equivalent content (the same item)
  but in a different representation", meestal een andere taal. De variant is een **volledige
  eigen resource** met eigen toegankelijkheid. De player kiest de variant, of laat de kandidaat
  wisselen (`impl§6.6`).
- Een catalogus hangt aan een element van de item body, of aan `qti-item-body` zelf
  (`data-catalog-idref`, `impl§3.7.10.2`). Elke `qti-card` heeft één `support` uit een vaste lijst
  (`impl§3.7.10.1`) of een eigen `ext:`-support (`impl§3.7.10.3`). De inhoud is `qti-html-content`
  of `qti-file-href` (XSD `CardDType`). `qti-html-content` kan geen interacties bevatten (XSD
  `HTMLContentDType`).
- Er bestaat geen predefined support voor "dit hele item in een andere taal".
  `keyword-translation` geldt per trefwoord.
- De spec beschrijft geen overgang van DRD naar catalogus.

Er is dus een ander verschil in betekenis: de variant **vervangt** de resource, een kaart **vult
een element aan** voor een kandidaat met die support.

**Besluit** (komt overeen met de voorkeur van de lead):
1. **Niet automatisch omzetten.** Bij het opslaan blijft het zoals in de vorige aanvulling (punt 3).
2. **Taalvariant, of variant die zelf een QTI-item is** (het gewone geval): **geen omzetting
   aanbieden.** Een volledig item met interacties past niet in een kaart, en een support voor een
   heel item in een andere taal bestaat niet. Het variant-item blijft een gewoon item in het
   pakket (vorige aanvulling, punt 1). Het verslag zegt dat alleen de relatie verloren gaat.
3. **Variant als bestand zonder interacties** (audio, video, braille- of tactiel bestand,
   webcontent): het opslagverslag **mag** de handmatige stap "Add as a catalog card…" aanbieden.
   Dat levert een `qti-catalog` met een kaart met `qti-file-href` naar het bestand op, aan
   `qti-item-body` van het originele item. `mime-type` is verplicht. Die vorm is geldig in
   libxml2 en Xerces (nagerekend). Voorwaarden:
   - De auteur kiest de `support`. De DRD-waarden mogen een voorstel geven, gemarkeerd als
     voorstel: de koppeling van DRD-velden aan supports staat niet in de spec. De keuze hangt af
     van wat het bestand werkelijk is (bijvoorbeeld `spoken`, `sign-language`, `braille`,
     `audio-description`).
   - Het verslag zegt erbij dat dit iets anders betekent: het bestand vervangt het item niet meer,
     het wordt alleen aangeboden aan een kandidaat met die support in de PNP.
   - Na de stap gelden de gewone regels voor catalogi (ADR 0043).
4. Wat niet in punt 3 past, valt weg zoals in de vorige aanvulling, met de waarden in het verslag.

## Correctie (lead, 2026-12-05): vraagelementen in een stimulus
Punt 9 van stap 9 ging uit van een onjuiste lezing van de XSD.

- `StimulusBodyDType` weigert interacties, feedback, template-elementen en printed variables
  **alleen op het hoogste niveau**. Genest in een `div` of `p` zijn ze XSD-geldig (nagerekend met
  `spec/tools/validate.mjs`, proeven s1, s2 en s6 in de spec-brief van stap 9, §4.2).
  info§5.137 noemt interacties in de stimulus body zelfs uitdrukkelijk.
- De spec zegt niet waar zulke elementen hun variabelen vandaan halen; een stimulus declareert niets.
- **Beleid:**
  - de editor biedt ze in een gedeelde tekst niet aan (ADR 0050 herstel 7);
  - gelezen materiaal met zulke elementen wordt bewaard;
  - het krijgt een **warning** en geen validatiefout: regel AUTH-20 "Vraagelementen in een
    gedeelde tekst".
- Daarnaast meldt STIM-02 (warning, impl§3.7.7) een `data-stimulus-idref` zonder bijbehorende
  stimulus-ref.
- Het punt blijft op de 1EdTech-lijst: waarom noemt het Information Model interacties, en waaraan
  binden ze?


## Aanvulling 2026-12-25: geen XSD-validator in de app (punt 11, architect)

**Context.** Punt 11 zegt: "XSD en regelcatalogus doorlopend op de achtergrond, volledige run bij
opslaan en export". De app draait echter geen XSD-validator. In de plaats daarvan gebruikt ze:
- `checkSerializable`: tabellen die uit de ASI 3.0.1-XSD gegenereerd zijn (ADR 0013);
- de regelcatalogus.

De echte XSD draait alleen in CI en in de conformancetests (xmllint, libxml2). De vraag uit de
C-triage was of de app zelf een echte XSD-run nodig heeft, met xmllint-wasm in een worker.

**Gemeten op 286a6cf3.**
- *Overeenkomst.* Alle officiële items, stimuli, toetsen en secties gingen door beide controles,
  plus vaste, kleine beschadigingen per document (een attribuutwaarde, een weggehaald attribuut,
  een verdubbeld, weggehaald of verplaatst element, losse tekst). Dat zijn 4366 gevallen, en
  4280 daarvan (98,0%) krijgen hetzelfde oordeel.
  - *Gemist* (XSD ongeldig, de app ziet niets): 69 gevallen, in vijf groepen:
    - MathML: 30. Binnen `math` controleert de app niets, ook niet een QTI-element dat erin is
      gezet;
    - de lexicale ruimte van `xs:anyURI`: 26;
    - pattern-facetten van attribuuttypen, zoals `height` en `width` van img en object, en
      `coords`: 8;
    - een `xs:list` van een enumeratie (`view`): 3;
    - union-typen (`support`): 2.

    Elke fout in het QTI-contentmodel ving de app wel. Daaronder vallen een element op de
    verkeerde plek, een ontbrekend of verdubbeld kind, tekst in element-only-inhoud, onbekende of
    ontbrekende attributen en enumeraties.
  - *Strenger dan de XSD*: 17 gevallen. 11 daarvan zijn een IDREF zonder doel; die controleert
    libxml2 niet, de app wel (docs/validatieregels.md). De andere 6 zijn voorbeelden die als 3.0.0
    zijn gedeclareerd: die worden tegen de 3.0.0-XSD gelegd, terwijl de tabellen van 3.0.1 komen.
  - Elk officieel voorbeeld dat XSD-ongeldig is, keurt de app ook af.
- *Kosten van xmllint-wasm 5.3.0 in de app.*
  - Downloadgrootte: de wasm is 760 KiB (266 KiB gzip). De schemaset voor ASI 3.0.1 bestaat uit
    10 bestanden, samen 18,5 MB UTF-8 (1,3 MiB gzip, 131 KiB brotli).
  - Rekentijd: xmllint-wasm compileert het schema bij elke run opnieuw. Op de ontwikkelmachine
    kostte dat 3,8–5,3 s per run; op een docentenlaptop is dat eerder meer.
  - Geheugen: de ASI-XSD compileert pas met een wasm-geheugen van 256 MiB. Met de standaardwaarde
    faalt het met "failed to compile".
  - Gevolg: doorlopend op de achtergrond valideren gaat niet, en bij elk opslaan kost het
    seconden.
- *Licentie.* De 1EdTech-XSD's zitten niet in de repo. Ze mogen ook niet in de app zolang
  vraag 15 (`docs/specs/07-open-vragen.md`) open is.

**Opties.**
1. *xmllint-wasm in een worker, met de XSD's in de app.* Geblokkeerd door vraag 15, en het kost
   seconden en 256 MiB per run.
2. *De XSD's op verzoek van purl.imsglobal.org halen* en daarna in een worker valideren, achter een
   expliciete knop "Check against the official XSD". De app verspreidt de XSD's dan niet zelf. Wel
   zijn er nadelen:
   - het vraagt netwerk;
   - de CSP moet een host toelaten (`connect-src`, web en desktop);
   - het is onbekend of purl CORS toestaat;
   - het blijft seconden per run kosten.
3. *De controle met tabellen houden,* de gemeten gaten daarin dichten en de overeenkomst met een
   test bewaken.

**Besluit: optie 3.**
- Punt 11 wordt hiermee herzien. "XSD" betekent in de app voortaan `checkSerializable` plus de
  regelcatalogus:
  - doorlopend tijdens het werk, zoals nu;
  - een volledige run bij opslaan en export.
- De echte XSD-run blijft in CI en de conformancetests. Daar wordt elke uitvoer van de editor
  gevalideerd.
- Er komt nu geen xmllint-wasm in de app. Optie 2 gaat naar de B-lijst, samen met vraag 15. Hij
  komt alleen terug als de opdrachtgever een expliciete controle tegen de officiële XSD wil,
  bijvoorbeeld voor een levering aan derden.
- **Te dichten gaten** (model-dev; elk een kleine uitbreiding van de generator of van
  `serializable.ts`):
  - `xs:anyURI` lexicaal;
  - pattern-facetten van attribuuttypen;
  - `xs:list` van een enumeratie;
  - union-typen;
  - MathML. Daarvoor zijn tabellen uit `mathml3-presentation.xsd` en `mathml3-content.xsd` nodig,
    of een smallere structuurcontrole.
- Tot die gaten dicht zijn, zit het risico vooral in ingelezen materiaal en in *Edit XML*. Ingelezen
  materiaal schrijft de editor verliesvrij terug zoals het binnenkwam (ADR 0013).
- **Bewaking.** `packages/conformance/src/xsd-parity.test.ts` (conf§4.2) legt beide controles naast
  elkaar. De test faalt in twee gevallen:
  - bij elke misser buiten de lijst `KNOWN_GAPS`;
  - bij een gat dat niet meer voorkomt. Dan is het gedicht, en gaat het van de lijst.

  De test duurt ongeveer 4 s.

**Waarom.**
- De controle met tabellen vangt elke fout in het QTI-contentmodel.
- De gaten zijn klein, benoemd en goedkoop te dichten.
- Een echte XSD-run in de app is geblokkeerd door de licentievraag, en zou bij elk opslaan
  seconden en honderden MiB kosten.
- CI bewijst al dat alles wat de editor zelf schrijft XSD-geldig is.

**Risico's.**
- De beschadigingen zijn een steekproef en geen bewijs.
- libxml2 en Xerces verschillen op details (zie `serializable-unknown-attributes.test.ts`).
- MathML is het grootste gat.

**MathML gedicht (2026-12-25, model-validatie).** Geen tabellen maar een smalle structuurcontrole (`validation/mathml.ts`):
elementnamen van MathML 3, alleen MathML binnen `math` (behalve in `annotation-xml`), tekst alleen in tokens, het aantal
delen van breuken en scripts, rijen en cellen van een tabel, en `display`. Andere attributen en inhoudsmathematica worden
niet verder gecontroleerd; de pariteitstest is een steekproef, geen bewijs.

**Attributen gedicht (2026-12-25).** `xs:anyURI`, patronen met XSD-klassen (`\i`, `\c`, klassenaftrek), `view` en unions:
unions krijgen de facetten van hun leden uit de generator. `KNOWN_GAPS` is daarmee leeg.

**Toets achteraf (2026-12-25, spec-analist).** 246 waarden en fragmenten door libxml2 (xmllint-wasm 5.3.0) en Xerces
(JDK 21) tegen de ASI-XSD gehaald en naast `checkSerializable` gelegd. Gerepareerd, met een test die eerst rood was:
- Witruimte: de check knipte elke waarde bij. Typen op `xs:string`/`xs:normalizedString` (alle enums en patronen van de
  ASI-XSD) houden hun spaties (XML Schema 1.0 deel 2 §4.3.6), dus `width=" 10"`, `dir="ltr "` en `support=" braille"`
  zijn ongeldig. Een union normaliseert per lid: `figures=" 2"` en `xml:lang=" en"` blijven geldig.
- `xml:lang`: het lid `xs:language` had geen patroon; nu dat van deel 2 §3.3.3 (`en_GB`, `en GB` zijn fout).
- `xs:anyURI`: gelijk aan libxml2 op alle geteste waarden; nog twee gaten dicht (`//a@b@c/`, een poort boven 2147483647).
- `\i`/`\c` in patronen: `\p{N}` liet `x²` door en `·` (U+0387) en `〇` werden geweigerd; nu dichter bij XML 1.0 bijlage B.
- MathML: de smalle controle liet 35 van de 93 geteste structuurfouten en -gevallen anders uitkomen dan de XSD (annotaties buiten `semantics`, `none`/`mprescripts`
  buiten `mmultiscripts`, `mspace` met inhoud, lege `apply`, `math` in `math`, ...). De regels komen nu uit de MathML 3-XSD
  (`scripts/generate-mathml.ts` → `generated/mathml.ts`, staleness-test in `schema.test.ts`): welke kinderen, hoeveel,
  tekst ja/nee. Volgorde alleen voor `semantics` en de paren van `mmultiscripts` (MathML 3 §3.4.7).

Bewust open (geen fout van de app, of de spec laat het open):
- MathML-attributen komen sinds 2026-12-25 uit dezelfde generator (model-validatie): naam, verplicht, vaste waarde en
  waardetype per element, met dezelfde uitkomst als libxml2 (een lege `class` gaat door, al heeft `xs:NMTOKENS` minstens
  één item). QTI-elementen in `annotation-xml` (lax) worden niet nagelopen.
- Letters van na Unicode 2.0 (CJK Extension A) in `\i`/`\c`-patronen gaan door; libxml2 en Xerces weigeren ze.
- libxml2 en Xerces zijn het over `xs:anyURI` oneens, en geen van beide omvat de ander. XML Schema 1.0 deel 2 §3.2.17 verwijst
  naar RFC 2396/2732 (Xerces); libxml2 leest RFC 3986. Xerces neemt `a?b[]=1`, `mailto:a[1]`, `http://h:/x` en een poort
  boven 2^31 aan en weigert `//`, `x:` en `http://[]/`; libxml2 precies andersom. De check volgt libxml2, de validator
  van onze CI. Of de check ook moet weigeren wat alleen Xerces weigert, laat de spec open; voorstel: niet, tot een
  gebruiker erover struikelt.
