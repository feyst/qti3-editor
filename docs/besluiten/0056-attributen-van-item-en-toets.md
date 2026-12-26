# 0056 — Attributen van item en toets: Item › Attributes, xml:lang en class/data-* in de toets

Datum: 2026-12-12 · Status: besloten (lead, 2026-12-12)

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Spec-analist vond drie groepen zonder UI-plek (`scratchpad/spec-analist/ui-gaten.md`):
- **20 (6 rijen):** `qti-item-body` met `id`, `class`, `label`, `dir`, `data-catalog-idref`;
  `qti-assessment-item/@data-*`.
- **2 (5 rijen):** `xml:lang` op elementen zonder `lang`: `qti-item-body`, `qti-assessment-stimulus`,
  `qti-stimulus-body`, `qti-printed-variable`, `qti-html-content`.
- **22 (11 rijen):** `class` en `data-*` op `qti-assessment-test`, `qti-test-part`,
  `qti-assessment-section`, `qti-assessment-section-ref`, `qti-assessment-item-ref`, en
  `qti-test-feedback/@data-*`.

Wat er al was: *Properties › Attributes* (`XmlAttributes` in `apps/web/src/shell/attributes/`, ADR 0055)
toont de attributen van een element uit de XSD. `xml:lang` stond daar alleen als het was ingelezen:
ADR 0016 §1 zegt dat de editor `lang` schrijft waar dat kan.

## Besluit

### 1. `xml:lang` wordt aangeboden waar het element geen `lang` kent
Het filter in `attributeSection` (`packages/editor/src/page/sharedAttributes.ts`) biedt `xml:lang` nu aan
als de XSD het element geen `lang` geeft. Waar wél `lang` bestaat, blijft het zoals ADR 0016 §1 zegt:
`lang` aangeboden, `xml:lang` alleen als het is ingelezen. Het label wordt **Language (xml:lang)**.
Dit geldt vanzelf voor elk element met een Attributes-sectie, ook `qti-printed-variable`; er is geen
lijst van onze kant.

### 2. Item › Attributes
Op het tabblad **Item** van Properties komen onder General twee secties:
- **Attributes of the item** (`qti-assessment-item`): alleen de vrije `data-*`. Titel, label en taal
  staan al in General en krijgen hier geen tweede rij.
- **Attributes of the item body** (`qti-item-body`): `id`, `class`, `label`, `xml:lang`, `dir`,
  `data-catalog-idref`, uit de XSD. De waarden staan op de documentnode van de pagina, dus een
  wijziging is één stap op de undo-stapel van de pagina.

De taal van het item (General, `qti-assessment-item/@xml:lang`, ADR 0038) blijft de taal waarmee de
auteur werkt. `xml:lang` op de body is voor de zeldzame body die in een andere taal is dan het item;
de spec (info§5.20.3/§5.20.4) staat het per element toe en zegt niets over erven, dus de editor vult
het niet zelf in.

### 3. Attributes in de toets-samensteller
In Properties van de toets staat onderaan een sectie **Attributes** voor de geselecteerde rij in de
Outline: test, part, section, section ref en item ref. De rijen komen uit de XSD (`class` en vrije
`data-*`). Een wijziging is één undo-stap van de toets (`testOutline.setNodeAttributes`, sleutel per
rij). Rijen uit een sectiebestand blijven alleen-lezen (ADR 0046 aanvulling §2).

### 4. Wat nog niet in dit besluit zit
- `qti-test-feedback/@data-*`: de feedback heeft geen eigen Properties-selectie; komt bij de
  feedbacktabel van de toets (ADR 0046 3c).
- `qti-assessment-stimulus`, `qti-stimulus-body` en `qti-html-content`: krijgen de sectie in het
  gedeelde-tekstblad (ADR 0050 stap 2b/3b); punt 1 geldt daar dan vanzelf. Let op: volgens de XSD
  kent `qti-stimulus-body` wél `lang` (gemeten met `attributeSection`); daar biedt de editor dus `lang`
  aan, zoals ADR 0016 §1 zegt, en blijft `xml:lang` alleen staan als het is ingelezen.

## Gevolgen
- Rij-ids in de testtitels: `asi-3.0.1:qti-item-body/@…`, `asi-3.0.1:qti-assessment-item/@data-*`,
  `asi-3.0.1:<toetselement>/@class` en `/@data-*`.
- Alle uitvoer wordt tegen de ASI 3.0.1-XSD gevalideerd (vitest en e2e).
