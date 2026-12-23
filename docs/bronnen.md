# Bronnen

Vastgelegd door de `qti-spec-analist` op 2026-11-26. Machineleesbare versie:
`spec/sources.json` (wat we ophalen) en `spec/sources.lock.json` (grootte, sha256 en
`Last-Modified` per bestand). Ophalen: `spec/fetch.sh`; controleren of 1EdTech iets
stilletjes heeft gewijzigd: `spec/fetch.sh --verify`.

## Licentie: niets wordt in de repo opgenomen

Alle 1EdTech-bestanden hieronder vallen onder de 1EdTech-specificatielicentie, niet onder
een open licentie:

- De XSD-headers zeggen: *"Copyright (c) 1EdTech Consortium 1999-2024. All Rights
  Reserved. Use of this specification to develop products or services is governed by the
  license with 1EdTech"* en verwijzen naar <https://www.1edtech.org/standards/specification-license>.
- Die licentie geeft een *"nontransferable, nonexclusive, nonsublicenseable license to
  download and utilize the Specification(s) for the purpose of developing … products that
  implement this Specification"* (§3) en zegt *"No right to create modifications or
  derivatives of 1EdTech documents is granted"* (§4). Attributie is verplicht (§2c).
- De voorbeeldrepo `1EdTech/qti-examples` heeft geen open-sourcelicentie (GitHub meldt
  `license: null`); het `NOTICE`-bestand zegt: *"IMS makes available the QTI v3.0 Examples
  to IMS Members for the sole purpose of developing end-user products … The license
  prohibits re-licensing any of the QTI examples to 3rd parties."*

Een MIT-repo herlicentieert alles wat erin staat. Dat mag hier niet, dus **de XSD's,
documenten en voorbeelden worden niet gecommit.** `spec/fetch.sh` haalt ze op naar
`spec/xsd/`, `spec/docs/` en `spec/examples/` (alle drie in `spec/.gitignore`). CI moet
dus `spec/fetch.sh` draaien voordat het valideert.

**QTI 2.1 en 2.2 (ADR 0063).** Voor de import haalt `spec/fetch-qti2.sh` de XSD's van 2.1, 2.2.0 en
2.2.4 (ASI, content packaging en metadata, plus wat ze importeren: MathML 2 en 3, SSML, APIP) op naar
`spec/xsd-qti2/` (in `spec/.gitignore`), met `spec/sources-qti2.json` als lijst en
`spec/sources-qti2.lock.json` voor de controlesommen. Wat wel gecommit wordt, is afgeleid en bevat
alleen namen, typen en inhoudsmodellen, geen documentatietekst: `spec/mapping/` (inventarissen en
`qti2-to-qti3.json`, gegenereerd door `spec/tools/inventory-qti2.mjs` en `spec/tools/mapping.mjs`).

**Voorbeelditems QTI 2.x.** De 2.2-voorbeelden komen uit de 1EdTech-repository `qti-examples`
(vastgepind op een commit, 1EdTech-copyright) naar `spec/examples-qti2/`. 1EdTech publiceert geen
2.1-voorbeelden; daarvoor haalt dezelfde fetch alleen de item-XML (39 bestanden) uit
`qtiworks-samples` van QTIWorks (University of Edinburgh, commit in `spec/sources-qti2.json`) naar
`spec/examples-qti21/`. De QTIWorks-code staat onder de 3-clause BSD-licentie (`LICENSE.txt` van de
repository, copyright 2014 University of Edinburgh); voor de samples zelf staat geen eigen
licentiebestand in de repository, en een deel is overgenomen uit 1EdTech- en PET-materiaal
(University of Cambridge ESOL Examinations). Daarom worden ze alleen opgehaald voor de tests, nooit
in de repo opgenomen of meegeleverd.

De W3C-schema's die de ASI-XSD importeert (MathML 3, SSML 1.1, XInclude, `xml.xsd`,
XLink) staan onder de W3C Software and Document License en mógen met copyrightvermelding
worden meegeleverd. We halen ze toch op met hetzelfde script, omdat we de kopieën van
`purl.imsglobal.org` gebruiken waar de ASI-XSD naar verwijst, en één route eenvoudiger is.

**Wat wél in de repo staat** en waarom dat volgens ons mag: `spec/coverage/` (index + categoriebestanden) is
een lijst van element- en attribuutnamen, typen, enumeraties en verwijzingen (anchors) naar
de spec. Dat is de interface die je nodig hebt om de spec te implementeren, wat §3 toestaat.
Er staat geen documentatietekst uit de XSD of de spec-HTML in. Zie twijfelpunt 1 in
[spec-inventaris.md](spec-inventaris.md#twijfelpunten): dit is onze lezing, geen juridisch
advies.

## XSD's

Alle URL's zijn `https://purl.imsglobal.org/spec/…`. De directory-index van
<https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/> is de bron voor "recentste versie".

| Id | Bestand | Versie (attribuut `version`) | Datum in header / Last-Modified | Rol |
|---|---|---|---|---|
| `asi-3.0.1` | `qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd` | IMS QTI ASI 3.0.1, "1EdTech Final Release" | 1 sep 2024 / 19 nov 2024 | **Primair**: items, toetsen, secties, stimuli, RP-templates |
| `asi-3.0.0` | `qti/v3p0/schema/xsd/imsqti_asiv3p0_v1p0.xsd` | IMS QTI ASI 3.0.0 | 1 mei 2022 / 7 apr 2022 | Vergelijking; de meeste officiële voorbeelden verwijzen hiernaar |
| `cp-3.0.1` | `qti/v3p0/schema/xsd/imsqtiv3p0p1_imscpv1p2_v1p0.xsd` | IMS CP 1.2 QTI 3.0.1, status **"Candidate Final"** | 1 nov 2024 / 23 jul 2024 | **Primair**: `imsmanifest.xml` |
| `cp-3.0.0` | `qti/v3p0/schema/xsd/imsqtiv3p0_imscpv1p2_v1p0.xsd` | IMS CP 1.2 QTI 3.0 | 14 mrt 2019 / 6 apr 2022 | Vergelijking |
| `md-3.0` | `qti/v3p0/schema/xsd/imsqti_metadatav3p0_v1p0.xsd` | IMS QTI MD 3.0.0 | 1 mei 2022 / 31 mrt 2022 | **Primair** (via CP) |
| (import) | `md/v1p3/schema/xsd/imsmd_loose_v1p3p2.xsd` | IMS MD (IEEE LOM) 1.3.2 | 8 jan 2019 | LOM-metadata in het manifest |
| (import) | `qti/v3p0/schema/xsd/imsqtiv3p0p1_csmv1p1_v1p0.xsd` | IMS CSM QTI 3.0.1 | 23 jul 2024 | Curriculum-standards-metadata |
| (import) | `qti/v3p0/schema/xsd/imsqtiv3p0p1_cpextv1p2_v1p0.xsd` | IMS CPX 1.2 QTI 3.0.1 | 23 jul 2024 | CP-extensies (`variant`, metadata) |
| (import) | `qti/v3p0/schema/xsd/imsqtiv3p0p1_afa3p0drd_v1p0.xsd` | IMS AfA DRD 3.0 QTI 3.0.1 | 23 jul 2024 | AfA Digital Resource Description in CP |
| `pnp-3.0` | `qti/v3p0/schema/xsd/imsqtiv3p0_afa3p0pnp_v1p0.xsd` | IMS AfA PNP QTI 3.0 | 14 jan 2021 | Referentie; PNP is kandidaat-gedrag, geen auteursformaat |
| `result-3.0` | `qti/v3p0/schema/xsd/imsqti_resultv3p0_v1p0.xsd` | 1EdTech QTI Result Report 3.0.0 | 29 mei 2025 | Referentie (niet in de editor-scope) |
| `usagedata-3.0` | `qti/v3p0/schema/xsd/imsqti_usagedatav3p0_v1p0.xsd` | IMS QTI Usage Data 3.0.0 | 16 nov 2021 | Referentie (niet in de editor-scope) |
| (import) | `mathml/v3p0/schema/xsd/mathml3*.xsd` (5 bestanden) | W3C MathML 3 | 4 mrt 2019 | Door ASI geïmporteerd |
| (import) | `ssml/v1p1/schema/xsd/ssmlv1p1-core.xsd`, `synthesis-nonamespace.xsd` | W3C SSML 1.1 | 9 mrt 2020 | Door ASI geïmporteerd |
| (import) | `w3/2001/schema/xsd/XInclude.xsd`, `xml.xsd`; `w3/1999/schema/xsd/xlink.xsd` | W3C | 2020 | Door ASI/LOM geïmporteerd; `XInclude.xsd` is UTF-16 |

De 3.0.0-varianten van CSM, CPX en AfA DRD worden ook opgehaald, omdat `cp-3.0.0` ze
importeert. In totaal 25 XSD-bestanden.

Niet beschikbaar: een aparte PCI-XSD bestaat niet (PCI zit in de ASI-XSD plus het
Implementation Guide); de *conformance test packages* staan in de 1EdTech-memberrepo
`qti-conformance` en zijn voor ons niet toegankelijk.

## Specdocumenten (HTML)

| Id | URL | Versie / datum | Gebruik |
|---|---|---|---|
| `info` | <https://www.imsglobal.org/spec/qti/v3p0/info/> | ASI Information Model **3.0**, Final Release 1.0, 1 mei 2022 | Hoofdbron van `specRef`; anchors per klasse en attribuut |
| `info-3.0.1` | <https://www.imsglobal.org/sites/default/files/spec/qti/v3/info/imsqti_asi_v3p0p1_infomodel_v1p0.html> | ASI Information Model **3.0.1**, 1 sep 2024 | **Leidend** voor wat de spec zegt; nummering en `specRef`-anchors gelijk aan `info` |
| `bind-3.0.1` | <https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.html> | ASI 3.0.1 Data Model (XSD) checklist, 19 nov 2024 | Fallback-`specRef`, Schematron-regels |
| `impl` | <https://www.imsglobal.org/spec/qti/v3p0/impl/> | Best Practices and Implementation Guide **3.0.1**, document 2.0, 1 okt 2024 | Packaging, PCI-API, PNP-profiel, `format` van printed variable |
| `vocab` | <https://www.imsglobal.org/spec/qti/v3p0/vocab/> | Shared Vocabulary and CSS Classes 3.0, Final Release | `qti-*`-klassen en `data-*`-attributen |
| `conf` | <https://www.imsglobal.org/spec/qti/v3p0/conf/> | Conformance and Certification 3.0, document 2.0, 15 mrt 2022 | Certificeringsniveaus, featurelijst (bijlage A) |
| `oview` | <https://www.imsglobal.org/spec/qti/v3p0/oview/> | Overview 3.0, 1 mei 2022 | Overzicht documentset |
| `md-bind` | <https://www.imsglobal.org/spec/qti/v3p0/md-bind/> | QTI Metadata 3.0, Final Release 1.0 | `specRef` voor QTI-metadata en LOM-profiel |
| `migr` | <https://www.imsglobal.org/spec/qti/v3p0/migr/> | Migration Guide 2.x → 3.0 | Import van QTI 2.x (later) |
| `guide` | <https://www.imsglobal.org/spec/qti/v3p0/guide/> | Beginner's Guide 3.0 | Informatief |
| `data-ssml` | <https://www.imsglobal.org/sites/default/files/spec/qti/v3/data-ssml_infobind/imsqtiv3p0_datassml_v1p0_InfoBind.html> | Support for SSML using the 'data-ssml' Property 1.0, Final Release, 1 juli 2024 | JSON-model van `data-ssml` (normatief via `impl` §5, toegevoegd in ronde 3) |

Er is wel een Information Model 3.0.1 (gevonden 2026-12-23). Eerder stond hier dat het niet bestond,
omdat de URL's `…/v3p0p1/info` 404 geven. Het staat op een ander pad, en de QTI-pagina van 1EdTech
linkt ernaar. Vanaf 2026-12-23 is `info-3.0.1` leidend voor wat de spec zegt. `info` (3.0) blijft de basis
van de `specRef`-anchors in de matrix:
- de paragraafnummers zijn gelijk;
- de 24 anchors die in 3.0.1 zijn vervallen (o.a. `*_DLSelection_*`, `*_SelectStimulusBody_*`,
  `DataAttribute_Table_tbody|tr`) worden in de repo niet gebruikt.

§1.2 van 3.0.1 somt de correcties op, met issuenummers uit de repo `github.com/1EdTech/QTI` (alleen voor
leden). Een paar ervan raken ons:
- #135: `view` is een spatie-gescheiden lijst, geen komma-lijst (§9.2.2);
- #142: `ContextVariable/@identifier` is een open string;
- #131: `ModalFeedback/qti-content-body` is verplicht;
- #102/#104: de toegestane inhoud van `table` en `dl`.
De andere verschillen tussen 3.0.0 en 3.0.1 staan in
[spec-inventaris.md](spec-inventaris.md#300-versus-301).

## Standaard-RP-templates

Normatief: een item met `qti-response-processing template="…"` verwijst naar deze URL's.
Opgehaald naar `spec/rptemplates/` (1EdTech-copyright, niet in de repo).

| URL (`https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/…`) | Opmerking |
|---|---|
| `match_correct.xml`, `map_response.xml`, `map_response_point.xml` | De drie QTI 3-standaardtemplates (Information Model §2.5.1) |
| `CC2_match.xml`, `CC2_match_basic.xml`, `CC2_map_response.xml` | Common Cartridge-varianten; staan in dezelfde map |

Alle zes zijn geldig tegen `asi-3.0.0` (waar hun `schemaLocation` naar wijst).

## Voorbeelden

| Bron | Versie | Licentie |
|---|---|---|
| <https://github.com/1EdTech/qti-examples>, mappen `qtiv3-examples`, `QTI3_BPIG_Examples`, `QTI3_BeginnersGuide_Examples`, `PCI_ImplementationGuide_Examples` | commit `7cde716e59319d1a65e23a8ca5ed48dbf4ea4c00` (25 nov 2026) | 1EdTech Specification License + `NOTICE` (geen herlicentiëring); niet in de repo |

De tarball komt van `codeload.github.com`. GitHub garandeert niet dat die byte-identiek
blijft, dus een checksumverschil bij `--verify` op alleen de voorbeelden is eerst een
reden om te kijken, niet meteen een inhoudelijke wijziging.
