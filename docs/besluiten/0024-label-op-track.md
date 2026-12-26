# 0024 — `label` op `track` is de naam van het tekstspoor

Datum: 2026-11-26 · Status: besloten (spec-analist, op vraag van de lead)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Regel LABEL-01 eist `tool-name` en `tool-version` op het item zodra een element in de item body
`label` heeft. Het officiële voorbeeld `qtiv3-examples/packaging/items/audio-video.xml` gaf
daardoor een fout: het zet `label="English"` en `label="Japanese"` op `track`, zonder
`tool-name`. De spec spreekt zichzelf hier tegen:

- **Information Model**: `Track` (§5.163) heeft zelf alleen `kind`, `src`, `srclang` en
  `default`. `label` erft het van `BaseSequenceEmpty` (§5.17.5): "provides authoring systems
  with a mechanism for labelling elements of the content model with application specific data.
  If an item uses labels then values for the associated toolName and toolVersion
  characteristics must also be provided."
- **XSD** (`imsqti_asiv3p0p1_v1p0.xsd`, `TrackDType`): breidt `BaseSequenceEmptyDType` uit en
  definieert geen eigen `label`. De documentatie noemt `track` "an HTML5 feature".
- **Implementation Guide** §3.7.9.3 (Audio and Video Tracks) raadt juist aan "the 'label'
  attribute of the track (label="English") to identify the captions for the different language
  versions. Typically, those language labels appear in a list when the user selects the Closed
  Caption (CC) icon." Dat is de HTML-betekenis: een naam die de kandidaat ziet. Het voorbeeld
  bij die paragraaf is `audio-video.xml`.

Letterlijk gelezen schendt het voorbeeld de spec. Maar dan zou elk item dat de Implementation
Guide volgt een fout geven, en een auteur moet een toolnaam invullen om een ondertitelspoor
een naam te geven. De spec beslist dit niet.

## Besluit
- Op `track` is `label` de zichtbare naam van het tekstspoor (HTML-betekenis, impl §3.7.9.3).
  LABEL-01 geldt niet voor `track`, net zoals de regel al niet gold voor `qti-printed-variable`.
  De specifieke aanwijzing voor dit element weegt zwaarder dan de algemene, geërfde definitie.
- Overal elders in de item body blijft `label` een auteurslabel met de eis van `tool-name` en
  `tool-version` (LABEL-01, error).
- De editor biedt `label` op `track` aan als naam van het spoor ("Track name"), niet als
  auteurslabel. Het wordt ongewijzigd weggeschreven.
- Het punt blijft op de 1EdTech-lijst (vraag 16 in `docs/specs/07-open-vragen.md`).

## Gevolgen
- `spec/rules/catalog.json`: LABEL-01 sluit `track` uit; specRef aangevuld met `info§5.17.5`
  en `impl§3.7.9.3`. `docs/validatieregels.md` is opnieuw gegenereerd.
- De implementatie (`packages/qti-model/src/validation/rules/structure.ts`) en de gegenereerde
  regeldefinitie moeten volgen, met een testgeval voor `track` met `label` zonder `tool-name`.
- In de validatie-baseline valt `audio-video.xml` weg bij LABEL-01. De twee overige
  bevindingen (`feedbackBlock-solution-random.xml` in de BPIG-voorbeelden, `media_coords.xml`)
  zijn echte schendingen: daar staat `label` op een interactie en een `object`, zonder
  `tool-name`.
