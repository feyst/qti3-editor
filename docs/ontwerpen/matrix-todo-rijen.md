# De 40 todo-rijen van de dekkingsmatrix

Stand: main fbd506f, 2026-12-11, spec-analist (opdracht van de lead). Per rij: wat de spec zegt, welk
besluit er al ligt en wat nog nodig is. De lead beslist wie het oppakt.

## Samenvatting

Alle 40 rijen hebben al een besluit met scope `ui` (`exception` in de matrix): ADR 0011/0047, 0014,
0015 of 0051. Daarmee is "geen bewerkbare UI" al besloten. Er is dus geen nieuw ontwerp nodig, met
twee uitzonderingen in groep D (§D):
- `qtim:interactionKind` is niet uit het item af te leiden. Daarvoor is een kleine aanvulling op
  ADR 0051 nodig.
- Er zit een fout in de afleiding van `customTypeIdentifier`.

`todo` betekent bij deze rijen dus niet "nog te ontwerpen". Het betekent: geen test gekoppeld, of de
gekoppelde test bewijst niet wat de uitzondering belooft.

**Voorstel voor de status van rijen met een UI-uitzondering.** `docs/specs/04-qti3-scope.md` kent
alleen todo/ontwerp/gebouwd/getest. Ik stel voor:
- `getest` zodra een test bewijst wat de uitzondering belooft (lezen en bewaren, of lezen en het
  verlies melden);
- `gebouwd` als het model het doet maar die test er nog niet is (zo staan de 8 andere qtim-rijen er al);
- `todo` alleen als ook het model het nog niet doet.

Dit is een afspraak over de matrix, geen spec-punt.

| Groep | Rijen | Besluit | Nog nodig | Wie (voorstel) |
|---|---:|---|---|---|
| A · `aria-keyshorts` | 11 | ADR 0011, 0047 §3 | alleen tests koppelen (bestaan al) | spec-analist (matrix) |
| B · `qti-match-table` | 5 | ADR 0014 | alleen tests koppelen (bestaan al) | spec-analist (matrix) |
| C · AfA DRD + `cpext:metadata` | 19 | ADR 0015 punt 10 + aanvulling 2026-12-04 | reden in de matrix corrigeren; leestest uitbreiden naar alle DRD-velden | model-pakket (test), spec-analist (matrix) |
| D · `qtim` PCI-context | 3 | ADR 0051 rij 8 | fout in de afleiding herstellen; besluit over `interactionKind`; test | model-pakket; besluit: lead |
| E · `##other` op selectie/ordening | 2 | ADR 0015, 0047 §2 | round-trip-test met een vreemd attribuut | model-dev of conformance |

---

## A · `aria-keyshorts` op lege elementen (11 rijen)

Rijen: `br`, `col`, `hr`, `img`, `source`, `track`, `qti-associable-hotspot`,
`qti-end-attempt-interaction`, `qti-gap`, `qti-hotspot-choice` en `qti-text-entry-interaction`, elk
`/@aria-keyshorts`.

- **Spec.** info§7.1.44 (`DerivedCharacteristic_ARIABaseEmpty.Attr_aria-keyshorts`). Het attribuut
  staat zo in de XSD (`ARIABaseEmptyDType`). Het is een typfout voor `aria-keyshortcuts`, dat de andere
  ARIA-basistypen wel hebben.
- **Besluit.** ADR 0011 en ADR 0047 §3: niet aanbieden. Bij lezen bewaren en in Properties tonen
  (alleen als het gelezen is). Een sneltoets op een leeg element gaat naar
  `data-qti-aria-keyshortcuts`.
- **Gebouwd.** Model `attributes.ts#sharedAttributesOf`. UI `apps/web/src/shell/attributes/SharedAttributes.tsx`:
  de rij verschijnt alleen als het attribuut gelezen is.
- **Tests die al bestaan.**
  - `packages/qti-model/test/attributes.test.ts` ("[ADR 0011] empty elements have the typo
    aria-keyshorts: listed, never offered; …");
  - `packages/editor/test/sharedAttributes.test.ts` (een gelezen `aria-keyshorts` blijft staan en
    wordt getoond, nooit aangeboden);
  - `apps/web/src/shell/attributes/SharedAttributes.test.tsx`.
- **Voorstel.** Tests en uiLocation (Properties › Attributes, alleen-lezen rij) koppelen; status
  `getest`. Geen nieuw ontwerp.

## B · `qti-match-table` (5 rijen)

Rijen: `qti-match-table`, `qti-match-table/@default-value`, `qti-match-table-entry`,
`qti-match-table-entry/@source-value`, `qti-match-table-entry/@target-value`.

- **Spec.** info§5.90 (`Data_MatchTable`), §5.90.1 (`default-value`), §7.23 (`Derived_MatchTableEntry`),
  §7.23.1/7.23.2 (`source-value`, `target-value`).
- **Besluit.** ADR 0014 (scope ui). Nagerekend op 2026-12-11: in de 3.0.1-XSD is `target-value` een
  enumeratie van base-type-namen (`boolean` … `string`, `MatchTableEntryDType`). Een tabel die een
  getal op een score afbeeldt, is dus niet XSD-geldig te schrijven. Wel geldig: een string-outcome
  met base-type-namen als waarden. Het besluit blijft staan (staat op de 1EdTech-lijst).
- **Tests die al bestaan.**
  - `packages/conformance/rp-cases/qti-lookup-outcome-value.json`, de gevallen `match-*`
    (9 stuks, specRef info§5.90 en §5.90.1/§7.23.1). Ze gebruiken precies die geldige vorm en
    draaien via `runRpCases`.
  - De elementen en de verplichte attributen zitten in het synthetische corpus (round trip).
- **Voorstel.** Tests koppelen (rp-cases voor alle vijf; synthetic voor `source-value` en
  `target-value`); status `getest`. Geen nieuw ontwerp.

## C · AfA DRD en `cpext:metadata` (19 rijen)

Rijen: `cpext:metadata` en `afa:accessForAllResource`, `accessMode`, `accessModeAdapted`,
`adaptationDetail`, `adaptationMediaType`, `adaptationType`, `apiInteroperable`, `atInteroperable`,
`controlFlexibility`, `displayTransformability`, `educationalComplexityOfAdaptation`,
`educationalLevelOfAdaptation`, `hasAdaptation`, `hazard`, `isAdaptationOf`, `isFullAdaptationOf`,
`isPartialAdaptationOf` en `languageOfAdaptation`.

- **Spec.** impl§5 en impl§6 (`h.gio2zmx6d5zb`, `h.5esb962k7g83`); impl§6.6 beschrijft DRD alleen in
  `cpext:variant/cpext:metadata`. CP 3.0.1 staat `cpext:variant` niet toe (`maxOccurs="0"`).
- **Besluit.** ADR 0015 punt 10 en de aanvulling van 2026-12-04, samen met ADR 0009:
  - lezen uit 3.0.0;
  - bij openen een melding;
  - in het geheugen houden zolang het document open is;
  - niet schrijven in 3.0.1, en het verlies in het opslagverslag zetten.
- **Fout in de matrix.** De reden bij deze 19 rijen zegt nog "lezen en bewaren (round-trip-test
  blijft verplicht)". Dat is de oude tekst van punt 10, van vóór de aanvulling. Een round trip kan
  in 3.0.1 niet. Wat bewezen moet worden: lezen, de melding en de regel in het opslagverslag.
- **Tests die al bestaan.**
  - `packages/qti-model/test/package-api.test.ts` ("carries the variant ids, what they are a variant
    of, and the AfA DRD values");
  - `packages/qti-model/test/package-report.test.ts` (verslag).
  - Beide gebruiken alleen `languageOfAdaptation` en `isAdaptationOf`. Het model leest generiek alle
    bladeren (`manifest.ts`, `leaves`), maar geen test bewijst dat voor de andere 16 elementen.
- **Voorstel.**
  - model-pakket breidt de leestest uit met een 3.0.0-manifest dat alle DRD-elementen bevat, en
    toetst de verslagregel.
  - Ik zet daarna de reden goed, koppel de tests en zet de status op `getest`.
  - Geen nieuw ontwerp.

## D · `qtim:portableCustomInteractionContext` (3 rijen)

Rijen: `qtim:portableCustomInteractionContext`, `qtim:customTypeIdentifier`, `qtim:interactionKind`.

- **Spec.** md§2.3.1.5 (`RootAttribute_QTIMetadata_portableCustomInteractionContext`), md§2.4.1
  (`Data_PCIContext`), md§2.4.1.1 (`DataAttribute_PCIContext_customTypeIdentifier`: "to disambiguate
  which class of PCI is in use"), md§2.4.1.2 (`DataAttribute_PCIContext_interactionKind`: "insight
  into the nature of the PCI e.g. … 'authoring'"). Beide [0..1].
- **Besluit.** ADR 0051 rij 8 (en ADR 0015 punt 10): qtim wordt bij export uit het item afgeleid en
  alleen-lezen getoond. Alleen toolVendor en scoringMode zijn met de hand in te stellen.
- **Fout in het model.** `packages/qti-model/src/cp/qti-metadata.ts` (r. 86–90) leest
  `pci.attributes['custom-type-identifier']`. Dat attribuut bestaat niet. De XSD en info§5.106.1
  noemen het `custom-interaction-type-identifier` (verplicht, anyURI). Daardoor wordt
  `customTypeIdentifier` nooit afgeleid.
  - Dat het uit dat attribuut komt, is een lezing. md§2.4.1.1 noemt de bron niet letterlijk, maar
    het is de enige plek in het item die "the particular custom interaction type" identificeert
    (info§5.106.1).
- **Open: `interactionKind`.** Dit is een vrije beschrijving die nergens in het item staat. Afleiden
  kan dus niet, en volgens ADR 0051 is het veld niet met de hand in te stellen. Twee opties:
  1. In ADR 0051 toevoegen aan de handmatige velden, alleen zichtbaar bij een item met een PCI. Het
     gaat om één tekstveld op de kaart (ADR 0051 §3), naast toolVendor.
  2. Alleen bewaren wat gelezen is, en het in de uitzondering vastleggen.

  **Mijn advies: 1.** De spec bedoelt het veld voor psychometrici. Bij optie 2 komt het er bij een
  nieuw PCI-item nooit in. Dit besluit ligt bij de lead.
- **Tests.** Er is geen test van de PCI-context. Nodig: afleiden van een PCI-item, schrijven, opnieuw
  lezen, XSD-geldig.
- **Voorstel.**
  - model-pakket herstelt de attribuutnaam en schrijft de test.
  - Na het besluit over `interactionKind` het veld (of de uitzondering) bouwen.
  - Status `gebouwd`, en na de test `getest`.

## E · Vreemde attributen op `qti-selection` en `qti-ordering` (2 rijen)

Rijen: `qti-selection/@{##other}*`, `qti-ordering/@{##other}*`.

- **Spec.** info§10.1 (`Extensions`), §10.1.2 en §10.1.3: extensie van Selection en Ordering "is
  permitted for the child contents and the characteristics of the class", voor eigen selectie- en
  volgordealgoritmen.
- **XSD.** `extensionNamespaceStrict.Attr`: processContents `strict`. Een attribuut uit een
  namespace zonder bekend schema is dus XSD-ongeldig. Nagerekend met libxml2: `v:algo` in
  `urn:x-vendor` geeft een fout, `xml:base` is geldig. De inhoud-wildcard (`grpLax.any`) is lax en heeft geen eigen rij.
- **Besluit.** ADR 0015 en ADR 0047 §2: geen QTI-feature. Lezen en bewaren, niet bewerkbaar. De
  test-sessie negeert ze (`createTestSession`).
- **Tests.** Geen test die een vreemd attribuut op deze twee elementen laat overleven.
- **Voorstel.**
  - Eén round-trip-test (conformance) met een vreemd attribuut en vreemde inhoud op beide
    elementen. De test bewijst parse → serialize zonder verlies en dat `createTestSession` ze
    negeert.
  - XSD-geldigheid alleen met een namespace waarvoor een schema is te laden, bijvoorbeeld
    `xml:base`. Anders verwacht de test de XSD-fout en blijft het document toch verliesvrij.
  - Status daarna `getest`. Geen nieuw ontwerp.
