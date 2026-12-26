# 0041 — Meertalige LOM-metadata: één record, per veld een string per taal

Datum: 2026-12-04 · Status: besloten (2026-12-04) (spec-analist, op vraag van ontwerper-c, stap 10)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Wat de spec zegt
- CP 3.0.1 staat per resource en per manifest **één** `lom:lom` toe (XSD
  `imsqtiv3p0p1_imscpv1p2_v1p0.xsd`: `ResourceMetadata.Type` en `ManifestMetadata.Type`, `lom:lom`
  `maxOccurs="1"`).
- Het QTI-metadataprofiel noemt twee manieren voor meertalige LOM: per veld meerdere strings met
  elk een taal, of meerdere gelijkwaardige records met elk een `metaMetadata/language`. "This
  profile prefers the latter approach, metadata records conforming to this profile should not
  provide multilingual values to individual fields within the record" (`md§2.7.3.4`).
- `general/language` heeft één waarde per taal die het item gebruikt (`md§2.7.1.3`).
- Resource-metadata mag ook in een eigen bestand (`resourcemetadata/xml`, root `lom`, via een
  dependency), maar "it is recommended that only one of the approaches be used for any one
  resource" (`impl` §6.3).

De voorkeur van het profiel botst dus met het CP-schema: in het manifest past maar één record. Een
record per taal kan alleen met externe bestanden, en voor manifest-metadata bestaat geen externe
variant.

## Besluit
1. **Schrijven**: één `lom:lom`; elk tekstveld (`langstring`) krijgt een `string` per taal met
   `language`. `general/language` krijgt één waarde per taal van het item. De UI toont het als één
   label per taal. Dit wijkt bewust af van de SHOULD NOT in `md§2.7.3.4`; de XSD laat geen andere
   vorm toe die ook voor het manifest werkt.
2. **Niet**: de eerste taal in het manifest en de rest in externe bestanden. Dat mengt beide
   manieren per resource, tegen de aanbeveling in `impl` §6.3.
3. **Lezen**: ook resources met een of meer `resourcemetadata/xml`-bestanden, elk één record met
   `metaMetadata/language`, worden geopend en per taal getoond. Bij opslaan blijven ze in die vorm
   (verliesvrij); de editor zet ze niet stil om.
4. Eén taal (het gewone geval): één string per veld, met `language` gelijk aan `xml:lang` van het
   item. Dan is er geen afwijking van het profiel.
