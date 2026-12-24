# ADR 0070: Zinnen van een gap match of hottext in een citaat of div

- Status: aanvaard
- Datum: 2026-12-24
- Eigenaar: architect
- Raakt: ADR 0026 (gap match), interacties.md 2.5, `packages/editor/src/page/mapping.ts`

## Context

Een gap match of hottext staat in de pagina als tekst: de vraag, de woorden en de zinnen met hun
gaten of selecteerbare woorden (`gm_paragraph`, `ht_paragraph`). Dat lukte alleen als elke zin een
`<p>` direct in de interactie was. Al het andere werd het generieke object "kept as it is; the
editor for this layout comes later": de docent kon niets aan de vraag veranderen.

De spec laat block-inhoud rond de gaten en woorden toe (info§5.57#Data_GapMatchInteraction,
info§5.66#Data_HotTextInteraction). In het corpus bleven zo 18 interacties generiek, in twee vormen:

- gap match met de zinnen in een `<blockquote>`: 12 in de QTI 3-voorbeelden en alle 5 gap matches
  uit QTI 2.x en 2.1;
- hottext met een `<div>` als zin: 1 (het Saksen-item).

Tabellen, lijsten, `qti-gap-img` en opmaak in `qti-gap-text` komen in het corpus niet voor.

Drie van de 12 (in Gap_Match_03) staan bovendien zelf in een `div` van de body (een rasterlayout).
Een gap match of hottext werd alleen direct in de body als tekst gelezen; in elk ander blok werd
hij het generieke object, ook al laat het schema van de pagina hem daar toe.

## Opties

1. **Blokweergave van de hele XML** met bewerkbare tekstdelen; de rest byte voor byte gelijk. Dekt
   elke layout, maar is een tweede editor naast de pagina, met eigen selectie, undo, toetsenbord en
   toegankelijkheid, voor layouts die we niet tegenkomen.
2. **De tekstvorm verruimen.** Een zin krijgt twee attributen: `tag` (`p`, of `div` met tekst) en
   `wrap`, de omhullende `blockquote`/`div`-elementen van buiten naar binnen, elk met zijn
   attributen en een groeps-id. Het schema blijft plat: typen, Enter, gaten en woorden werken zoals
   nu. Bij schrijven gaan opeenvolgende zinnen met dezelfde groep weer in één element.
3. **Niets bouwen**, alleen de melding laten verwijzen naar de XML-editor.

## Besluit

Optie 2, met optie 3 voor wat overblijft.

- Lezen: een `blockquote` of `div` met alleen zinnen (op elke diepte) wordt `wrap` van die zinnen;
  een `div` zonder blokken erin is zelf een zin (`tag: 'div'`). Een lege wrapper, losse tekst naast
  blokken of elk ander element houdt de interactie generiek.
- Een gap match of hottext is tekst overal waar een vraag als object mag staan: in de body en in
  zijn blokken (een `div` van een raster, een lijstitem, een tabelcel). Alleen in inhoud die
  html-only is (een `blockquote`, `details`, de body van feedback) blijft hij wat hij was.
- Groeps-id's tellen per interactie vanaf `w1`, zodat opnieuw lezen hetzelfde document geeft.
- Schrijven: wrappers worden geopend en gesloten op de grenzen van de groepen; witruimte tussen
  blokken valt weg, net als tussen `<p>`'s nu.
- Enter in een zin met `wrap` of `tag: 'div'` maakt een nieuwe zin in dezelfde wrapper met hetzelfde
  element, maar zonder `id` of andere attributen (anders twee keer hetzelfde id).
- Wat generiek blijft, zegt nu "kept as it is; change it with Edit › Edit XML of selection".
- In de pagina is een zin in een citaat te zien aan `qe-in-quote`; de stijl volgt die van een
  gewoon citaat op het blad.

## Waarom

Optie 2 dekt alle 18 gevallen uit het corpus, met een paar tientallen regels, zonder nieuwe
editorvorm. Het QTI-model blijft UI-onafhankelijk (alleen de pagina-mapping verandert) en de
round-trip blijft verliesvrij: de corpus-round-trip (`packages/editor/test/roundtrip.test.ts`) dekt
deze items nu via de tekstvorm in plaats van via het opgeslagen XML-object.

## Gevolgen

- Haalt de docent het laatste gat of woord weg, dan worden de zinnen gewone alinea's
  (interacties.md 2.5); de `blockquote` gaat dan verloren. Bewust: de vraag bestaat dan niet meer.
- Plakken of slepen van een zin naar een andere wrapper neemt `wrap` mee; de groeps-id kan dan
  samenvallen met een groep die er al staat, en dan delen ze één wrapper. Dat is wat de docent ziet.
- Tabellen en plaatjes als woorden blijven generiek tot ze gebouwd zijn (lead, 24-12: tabel en
  `qti-gap-img` volgen). Lijsten: zie hieronder.

## Aanvulling: lijsten (24-12)

Op verzoek van de lead (tabellen, lijsten en plaatjes in gap match en hottext) zijn lijsten de
eerste. Het corpus heeft er geen; het gaat om wat docenten zelf maken of importeren.

- **Lezen.** Eén niveau `ul`/`ol` als wrapper. Een `li` met tekst is zelf een zin (`tag: 'li'`);
  een `li` met blokken is een wrapper rond zijn zinnen (`<li><p>…</p></li>`). Een lijst in een
  lijst, iets anders dan `li` in een lijst, of een `li` buiten een lijst houdt de interactie
  generiek.
- **Wat de editor maakt: `<li><p>…</p></li>`.** De XSD laat `qti-gap` toe in een `p`
  (HTMLTextDType), niet direct in een `li` (LIDType). Bij hottext mag het allebei; een `li` met
  tekst die we lezen, blijft zo.
- **Commando's.** Bulleted list en Numbered list (knop, Format › Style) werken ook in de zinnen:
  - zinnen worden elk een item, en sluiten aan bij een lijst van dezelfde soort ervoor of erna;
  - een lijst van de andere soort wisselt in zijn geheel;
  - alles al een item van die soort: de zinnen gaan uit de lijst.
  Eén undo-stap, met de aankondigingen van de gewone lijsten.
- **Enter.** In een item maakt Enter het volgende item, zonder de attributen van dit item. In een
  leeg item gaat de zin uit de lijst, zoals in Word.
- **Weergave.** Een item toont een opsommingsteken of zijn nummer (CSS-teller). Waar een lijst
  begint en welke zin de tweede van een item is, zijn decoraties: een node ziet zijn buren niet.
  Een tweede zin in hetzelfde item krijgt geen eigen teken.
- **Bewust niet:** geneste lijsten, Tab/Ctrl+] om in te springen, en het attribuut `start`
  zetten (we schrijven het wel terug als het er stond; de nummering in de pagina begint dan
  toch bij 1).

## Tests

- `packages/editor/test/interactions/sentenceLayout.test.ts`: lezen en schrijven met `blockquote`,
  `div` als zin, geneste en opeenvolgende wrappers (zelfde betekenis, stabiel, XSD-geldig); Enter
  aan het eind en in het midden; wat generiek blijft; een gap match in een `div` van de body; alle corpusinteracties openen als tekst.
- `packages/editor/test/roundtrip.test.ts` (corpus) blijft groen.
- e2e `apps/web/e2e/sentence-layout.spec.ts`: het corpusitem gap_match.xml openen, een woord aan een
  gat geven, opslaan; de XML houdt het citaat en is XSD-geldig.
- Lijsten: `packages/editor/test/interactions/sentenceList.test.ts`:
  - lezen en schrijven van `ol`/`ul` met `li` en `li>p`, in een citaat, twee lijsten na elkaar
    (zelfde betekenis, stabiel, XSD-geldig);
  - wat generiek blijft;
  - de decoraties;
  - Bulleted en Numbered aan, wisselen en uit;
  - aansluiten bij een lijst ernaast;
  - Enter en Enter in een leeg item.

  e2e `apps/web/e2e/sentence-list.spec.ts` (Chromium en WebKit): zinnen van een gap match worden
  een lijst, genummerd, het volgende item en weer uit de lijst; een hottext met een lijst opent
  als tekst. Axe en XSD.
