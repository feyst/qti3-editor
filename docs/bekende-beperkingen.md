# Bekende beperkingen

Wat de editor van QTI 3.0 bewust níet doet of niet kan, met de reden en het besluit erachter. Dit document
staat naast de visie: "exact en volledig geldige QTI 3.0, geen subset" (`docs/specs/01-visie-en-uitgangspunten.md`).

Voor alles hieronder geldt:

- **Niets gaat verloren.** Wat de editor leest maar niet laat instellen, komt bij het opslaan ongewijzigd terug. Dat
  is per attribuut getest met de round trip (`packages/conformance`).
- **De uitvoer blijft geldig.** Elk opgeslagen document is XSD-geldig. De controle in de app geeft dezelfde uitkomst als libxml2 met de
  officiële XSD's (`packages/conformance/src/xsd-parity.test.ts`), op het randgeval met CJK-tekens in punt 6 na.

Opgesteld door spec-analist op 25 december 2026, naar aanleiding van de spec-balans
(`docs/team/spec-balans-2026-12-25.md`). Nagelopen op main f6789730 met batch 49 en 50 en de geleverde patches op
f6789730 (25 december 2026).

## 1. Fouten en onduidelijkheden in de spec zelf

| Wat | Gevolg in de editor | Besluit |
|---|---|---|
| `aria-keyshorts` staat in de XSD (ARIABaseEmptyDType); bedoeld is `aria-keyshortcuts` | Niet aangeboden; wel gelezen en bewaard | [ADR 0011](besluiten/0011-spec-onduidelijkheden-ronde-1.md) |
| `target-value` van `qti-match-table-entry` is in XSD en Information Model een base-type-naam in plaats van een waarde, zodat een zinvolle match table niet geldig te schrijven is | `qti-match-table` is niet te maken. Een gelezen tabel blijft bewaard. Een QTI 2.x-matchTable met defaultValue wordt bij import een `qti-interpolation-table` | [ADR 0014](besluiten/0014-spec-onduidelijkheden-ronde-2.md), [ADR 0065](besluiten/0065-target-value-van-een-match-table.md) |
| 18 klassen in de shared vocabulary staan maar in één van de twee lijsten of spreken elkaar tegen (onder andere `qti-writing-mode-horizontal-tb`/`-vertical-tb`, een aantal `qti-list-style-type-*`, de patroonnotatie `qti-layout-col-*`) | Niet aangeboden. Wie ze in XML gebruikt, houdt ze | `spec/coverage`, veld `doubt`; `docs/specs/04-qti3-scope.md` |
| AfA DRD-metadata kan in een CP 3.0.1-manifest alleen in een variant staan, en CP 3.0.1 verbiedt varianten | Gelezen uit 3.0.0-pakketten en getoond. Bij opslaan in 3.0.1 vervalt het, en dat staat in het opslagverslag | [ADR 0009](besluiten/0009-cp-varianten.md), [ADR 0015](besluiten/0015-spec-onduidelijkheden-ronde-3.md) |

De meldingen bij 1EdTech liggen klaar; de opdrachtgever dient ze in (`docs/specs/07-open-vragen.md`, vraag 16).

## 2. Bewust niet in de UI (lezen en bewaren is genoeg)

| Wat | Reden | Besluit |
|---|---|---|
| `xml:lang` naast `lang` | `xml:lang` is "deprecated" (info§5.20.4). De editor schrijft `lang` en toont een gelezen `xml:lang` alleen-lezen | [ADR 0016](besluiten/0016-taalattributen-en-nadruk.md) |
| SSML-elementen (`ssml:*`) | Ze worden getoond en zijn te verwijderen. Als bewerkvorm biedt de editor `data-ssml` (info§2.13.2) | [ADR 0043](besluiten/0043-toegankelijkheid-editor.md) |
| `xml:base` en de andere attributen van de manifest | De editor gebruikt ze om paden op te lossen, maar schrijft ze zelf niet | [ADR 0051](besluiten/0051-pakketten-en-metadata.md) |
| QTI-metadata (`qtim:*`) | De editor leidt die bij export af uit het item en toont ze alleen-lezen. Alleen toolVendor en scoringMode zijn met de hand in te stellen | [ADR 0051](besluiten/0051-pakketten-en-metadata.md) |
| De overige attributen van `col`/`colgroup` | Kolomgroepen, span en breedte zijn in te stellen; de rest is zeldzaam | [ADR 0055](besluiten/0055-eigen-attributen-en-meer-opmaak.md) |
| Geërfde attributen op elementen die geen eigenschappenpaneel krijgen: de delen van ruby, bdi/bdo en label, br/source/track, audio/video binnen een mediavraag, ARIA anders dan de A-2a-subset op keuzes en inline-opmaak | Ze hebben daar geen functie die een auteur nodig heeft, of de speler bepaalt ze. Wie taal, richting of uitspraak voor een paar woorden wil vastleggen, doet dat met een span om die woorden of met bdi/bdo | [ADR 0074](besluiten/0074-dekkingsuitzonderingen-tabel-g.md), de (c)-regels |

## 3. Nog niet in de UI, wel gepland

Dit staat in [ADR 0074](besluiten/0074-dekkingsuitzonderingen-tabel-g.md) als (b) en in de spec-balans als top 3–5.
Zodra een punt gebouwd is, verdwijnt het hier.

| Wat | Wie |
|---|---|
| Catalog (`data-catalog-idref`) op keuzes anders dan `qti-simple-choice`, en op `qti-stimulus-body` | toegankelijkheid |
| De ARIA-subset (aria-label, aria-labelledby, aria-describedby, aria-hidden) op keuzes, op `qti-stimulus-body` en op `qti-position-object-interaction` | frontend-properties |
| De ARIA-subset en vocab-klassen op een span om woorden | frontend-editor |
| Vocab-klassen en `data-qti-suppress-tts` op keuzes | frontend-properties, met toegankelijkheid |
| Een invoegpad voor `figure`, `address`, `tfoot` en inline `code`; nu ontstaan ze alleen door plakken | frontend-overig |

De sectie-elementen (`section`, `article`, `aside`, `header`, `footer`, `nav`, `div`) blijven bewust alleen gelezen en
bewaard.

## 4. Import van QTI 2.x

67 van de 2787 regels uit de importmatrix zijn niet om te zetten, omdat QTI 3.0 de constructie niet kent (ADR 0063,
klasse C). De editor meldt elk geval in het importverslag:

- 19 attributen zonder tegenhanger in 3.0, zoals `title` op een aantal HTML-elementen;
- `fixed` op `gapText` (vervallen na 2.1);
- negatieve grenzen van een slider (3.0 en 2.2 staan alleen 0 of meer toe);
- 45 structuren die in 3.0 niet meer mogen, zoals een vraag of feedback in een `blockquote` of `caption`.

## 5. Certificering (Conformance and Certification, bijlage A)

`spec/coverage/conf-features.json` koppelt de 150 features uit bijlage A aan de matrix:

- **107 gedekt**;
- **7 deels** (I-8, I-14, A-2a, A-2b, A-16, A-21, P-12; zie de notitie per feature);
- **31 alleen voor de levering**, zoals PNP-instellingen, vergroting en pauzes. Een auteurssysteem maakt daar geen inhoud voor (conf§2.2);
- **5 zonder element in de 3.0.1-XSD's**: Q-32 LTI-interactie, A-35 PLS, P-3 itembank, P-9 externe metadata en P-10 LTI.

Wat er bij "deels" ontbreekt, staat in punt 1 tot en met 3.

De editor is niet bij 1EdTech gecertificeerd. De conformance-testpakketten zijn alleen voor leden beschikbaar.

## 6. Validatie

- **`xs:anyURI`.** libxml2 (RFC 3986) en Xerces (RFC 2396/2732) keuren een paar randgevallen verschillend. Geen van
  beide is een superset van de ander. De editor volgt libxml2, net als xmllint in CI ([ADR 0015](besluiten/0015-spec-onduidelijkheden-ronde-3.md), aanvulling
  25-12).
- **Zeldzame CJK-tekens in identifiers.** In de XSD-patronen `\i` en `\c` (XML 1.0 bijlage B) worden die benaderd met
  Unicode-klassen. Tekens uit CJK Extension A in een identifier kunnen daardoor anders beoordeeld worden dan door
  libxml2. In gewone inhoud speelt dit niet.

## 7. Weergave in de preview (Citolab qti-components)

De preview gebruikt Citolab qti-components (latest 9.6.2, next 10.0.0-next.106; nog geen stabiele 10.0.0). Waar de
speler een QTI-feature anders of niet toont, gebruikt de editor een omweg of geeft hij een waarschuwing. Dat raakt
alleen de weergave, niet de XML. De lijst met meldingen en omwegen staat in de externe meldingen en in de
Citolab-overstap (`docs/team/citolab-10-2026-12-25.md`).
