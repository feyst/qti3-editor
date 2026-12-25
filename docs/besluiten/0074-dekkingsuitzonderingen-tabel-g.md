# 0074: Dekkingsuitzonderingen voor geërfde attributen buiten de gedeelde dekking (tabel G)

Status: aangenomen (25 december 2026, spec-analist in opdracht van de lead). Vult [0008](0008-dekking-per-declaratie.md) aan.

## Context

ADR 0008 §1 laat één generiek control een geërfd attribuut dekken "voor alle elementen die het via dat type krijgen". De
`scope`-teksten van de gedeelde dekkingen in `spec/coverage/index.json` sluiten echter met "NOT …" elementen uit die het
attribuut wél erven. Het gaat om ongeveer 2.550 attribuutrijen op ongeveer 50 elementen. Die tellen in het rapport als
UI-gedekt, maar zijn nergens in de UI in te stellen. Hun enige test is de gegenereerde round trip.

De telling staat in `docs/team/spec-balans-2026-12-25.md`, tabel G, op afbfe5b2; op efb214ac is ze gelijk gebleven.

Dit ADR legt per groep en per soort attribuut vast wat we ermee doen:

- **(b)**: later bouwen. De afspraak met de gebruiker is dat "af" ook de (b)-punten omvat;
- **(c)**: niet bouwen. Lezen en verliesvrij bewaren is genoeg; de round trip bewijst dat.

Het rapport telt beide niet meer als UI-gedekt. Het toont ze apart, met dit ADR als reden.

## Eerst: de ARIA-subset die per groep instelbaar wordt

Dit is de opdracht voor de uitbreiding van Shared attributes (frontend-properties). De zes attributen van A-2a zijn
aria-describedby, aria-hidden, aria-label, aria-labelledby, aria-live en role (conf bijlage A.5).

| Groep | Elementen | Wordt instelbaar (b) | Blijft lezen en bewaren (c) |
|---|---|---|---|
| G1 | span (via de woordingang, Shift+F10) | alle zes | de overige aria-\* |
| G1 | a, abbr, acronym, b, big, cite, code, dfn, em, i, kbd, q, samp, small, strong, sub, sup, tt, var | geen | alle ARIA |
| G2 | qti-prompt, qti-simple-choice, qti-simple-associable-choice, qti-inline-choice, qti-gap-text, qti-gap-img, qti-gap, qti-hottext, qti-label, qti-hotspot-choice, qti-associable-hotspot | aria-label, aria-labelledby, aria-describedby, aria-hidden | role, aria-live en de overige aria-\* |
| G5 | qti-stimulus-body, qti-position-object-interaction | alle zes | de overige aria-\* |
| G3, G4, audio/video binnen een mediavraag | | geen | alle ARIA |

## Spec-grondslag

- **ARIA.** Het Conformance-document onderscheidt:
  - A-2a "ARIA Subset": aria-describedby, aria-hidden, aria-label, aria-labelledby, aria-live en role "for all content that could be delivered";
  - A-2b "ARIA Full": alle ARIA-attributen (conf, bijlage A.5).
  A-2a is een eis van Elevated Accessibility, en daar alleen "IMPORT and Delivery" (conf§3.3). A-2b is een keuzefeature. Voor een
  auteurssysteem volgt hieruit geen eis dat ARIA op elk element in te stellen is. Importeren betekent hier lezen en bewaren.
- **label.** info§5.20.5: "provides authoring systems with a mechanism for labelling elements of the content model with
  application specific data". Het attribuut is voor de eigen gegevens van een auteurssysteem. Deze editor heeft zulke
  gegevens niet nodig.
- **data-\*.** info§10.1 (Extensions): toepassingsspecifiek, zonder betekenis in QTI.
- **id.** info§5.20.1: "The unique identifier assigned to the HTML tag". Het heeft alleen betekenis als doel van een verwijzing.
- **class.** info§5.20.2 en de shared vocabulary (vocab§1.1.6.1 qti-hidden en qti-visually-hidden, vocab§1.1.2 tekststijlen).
  Een aantal klassen heeft ook op inline-elementen en keuzes een functie.
- **data-qti-suppress-tts.** info§5.20.9: "Sub-elements should NOT contradict" het voorouderelement.
- **xml:base.** Zoals ADR 0051: de editor schrijft het zelf niet.

## Besluit

Indeling per groep. De elementen staan in de `excludes` van de gedeelde dekking (zie Gevolgen). "Subset" betekent de zes
A-2a-attributen; "overige ARIA" betekent alle andere `aria-*` uit ARIABaseDType en ARIABaseEmptyDType.

| Groep | Elementen | Attributen | Indeling | Reden |
|---|---|---|---|---|
| G1 inline-opmaak | a, abbr, acronym, b, big, cite, code, dfn, em, i, kbd, q, samp, small, span, strong, sub, sup, tt, var | class | **b** | Klassen als qti-visually-hidden en qti-hidden (vocab§1.1.6.1) zijn op woorden zinvol; Format › Style classes werkt nu alleen op blokken |
| G1 | idem | subset op span | **b** | aria-label/aria-hidden op een woordgroep komt voor (symbolen, decoratieve tekens). De span-ingang (Shift+F10 op woorden) is de plek |
| G1 | idem | subset op de andere elementen, overige ARIA | **c** | A-2a/A-2b gelden voor import en levering (conf§3.3). Wie ARIA op woorden wil, gebruikt de span-ingang |
| G1 | idem | lang, dir, data-ssml, data-catalog-idref, data-qti-suppress-tts | **c** | Een span om de woorden (Language of…, How … sounds, glossary/alternatives, Reading choice) of bdi/bdo levert hetzelfde in de uitvoer. Op span zelf zijn lang, data-ssml, data-catalog-idref en data-qti-suppress-tts al gedekt via die woordingangen; die rijen krijgen geen uitzondering |
| G1 | idem | id, label, data-\*, xml:base | **c** | Zie de spec-grondslag |
| G2 delen van een vraag | qti-prompt, qti-simple-choice, qti-simple-associable-choice, qti-inline-choice, qti-gap-text, qti-gap-img, qti-gap, qti-hottext, qti-label, qti-hotspot-choice, qti-associable-hotspot | data-catalog-idref | **a** (buiten dit ADR) | Top 3 van de spec-balans, bij toegankelijkheid. Voor qti-prompt en qti-simple-choice is het al gedekt |
| G2 | idem | aria-label, aria-labelledby, aria-describedby, aria-hidden | **b** | Een naam of beschrijving voor een keuze die alleen uit een afbeelding of formule bestaat, of een verwijzing naar uitleg. Komt in Properties › Accessibility van de keuze |
| G2 | idem | role, aria-live, overige ARIA | **c** | De speler bepaalt de rol en de toestand van keuzes (aria-checked, aria-selected, enz.). Een rol van de auteur botst daarmee. Dit is onze inschatting; de spec zegt het niet met zoveel woorden |
| G2 | idem | class | **b** | Vocab-klassen zoals qti-hidden en qti-visually-hidden zijn ook op keuzes zinvol |
| G2 | idem | data-qti-suppress-tts | **b** | Voorlezen van één keuze overslaan, bijvoorbeeld als die decoratief is (info§5.20.9) |
| G2 | idem | lang, dir, data-ssml | **c** | Kan op de woorden in de keuze (span, bdi/bdo). Voorwaarde: de woordmenu's werken binnen een keuze. Dat wordt nagelopen in de (b)-ronde; werkt het niet, dan wordt dit (b) |
| G2 | idem | id, label, data-\*, xml:base | **c** | Zie de spec-grondslag. De identifier van een keuze is wél in te stellen; dat is een eigen attribuut |
| G3 ruby, bidi, label | rb, rp, rt, rtc, bdi, bdo, label | alle geërfde | **c** | Het element zelf is te maken (Format › More formatting). Op de delen van ruby, bidi en label hebben de geërfde attributen geen functie die de editor moet aanbieden |
| G4 lege elementen | br, source, track | ARIA en de overige geërfde zonder eigen UI | **c** | br heeft geen inhoud om te benoemen. Bij source en track draagt het audio/video-element de semantiek; de eigen attributen van source en track zijn wel in te stellen |
| G5 | qti-stimulus-body | subset | **b** | Een gedeelde tekst als gebied met een naam (aria-label) is zinvol voor schermlezers |
| G5 | qti-stimulus-body | lang, dir, class, overige ARIA, id, label, data-\*, data-qti-suppress-tts | **c** | De taal staat op qti-assessment-stimulus (xml:lang, ADR 0057); richting en klassen staan op de blokken van de tekst |
| G5 | qti-stimulus-body | data-catalog-idref | **a** (buiten dit ADR) | Top 3 |
| G5 | audio, video binnen een mediavraag | alle geërfde zonder eigen UI | **c** | De interactie draagt ARIA en klasse. Het mediaelement erin is van de speler |
| G5 | qti-position-object-interaction | subset | **b** | Elke andere interactie heeft ARIA via Properties › Attributes; deze niet, omdat het pagina-object de stage is. Gelijktrekken |
| G5 | qti-position-object-interaction | overige ARIA | **c** | Zoals bij de andere interacties: alleen de subset wordt een bedienelement |
| G6 losse rijen | div, pre, hr, qti-feedback-inline, qti-template-inline | data-catalog-idref | **b** | Andere blokken hebben het wel. Mee met top 3 als dat goedkoop is |
| G6 | div | data-ssml, xml:base, data-\* | **c** | data-ssml hoort bij woorden (span-ingang); xml:base zoals ADR 0051; data-\* zie de spec-grondslag |

## Gevolgen

- `spec/coverage/index.json`: een gedeelde dekking krijgt `excludes`. Dat is de lijst elementen die nu als "NOT …" in de
  scope staan (conformance-tester). Een rij op zo'n element telt niet meer via shared.
- De matrix: elke rij uit deze tabel met (c) krijgt `exception: { adr: "0074", scope: "ui", reason }`. Een rij met (b),
  en een (a)-rij die nog gebouwd moet worden, krijgt dezelfde exception met `pending: true`. Op f6789730 gaat het om
  2386 rijen: 2266 (c), 110 (b) en 10 (a). Het script is `apply-0074.py` van spec-analist; audio, video en object
  vallen erbuiten, omdat ze elders wél gedekt zijn. Het rapport toont pending-rijen apart als open en telt ze niet als
  gedekt. Komt er een bedienelement, dan vervalt de exception en krijgt de rij een eigen `uiLocation` en test.
  Spec-analist vult deze velden met een script.
- De round-trip-test blijft voor alle rijen verplicht.
- De (b)-punten komen op de lijst voor na de (a)-punten. Voorgestelde eigenaren:
  - G1 class en de subset op span: frontend-editor;
  - G2 ARIA, class en suppress-tts: frontend-properties met toegankelijkheid;
  - G5: frontend-properties;
  - G6: toegankelijkheid, samen met top 3.
- `docs/bekende-beperkingen.md` noemt de (c)-groepen in één zin met een verwijzing naar dit ADR.
