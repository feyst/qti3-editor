# 0019 — Item-documentvlak (ontwerpstap 2)

Datum: 2026-11-26 · Status: besloten (team, op advies van de jury); aanvulling xi:include door de lead 2026-12-05

Audit 2026-12-26 (66da0455): deels vervangen: punt 2 (sneltoets van de kantlijn) vervalt door ADR 0052, aanvulling 2026-12-19. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Drie varianten, blind beoordeeld met spec-oordeel en a11y-check
(`docs/ontwerpen/02-item-documentvlak/jury.md`): A "Eén vel, drie brillen" 63/75,
C "Margin and situations" 57, B 52.

## Keuze
Variant A is de basis: één doorlopend ProseMirror-document; objecten met kader en tabje dat de
voorwaarde in gewone taal noemt; ongeldige invoegingen uitgeschakeld met reden.

Overnemen uit C: toetsenbord-blokmodel (Esc selecteert blok, pijltjes, Alt+Shift+↑/↓, Shift+F10),
Show-situaties afgeleid uit het item en gemeld via role=status, hoorbare bloklabels,
formuledialoog met knoppen en "Paste MathML/LaTeX", notitie per geplakte alinea, id ≠
response-identifier, strong/em.
Overnemen uit B: Accessibility-tab in Properties, Word-lijsten omzetten + meldbalk met aantallen,
Enter = nieuw antwoord / cursor naar prompt, klassenlijst met QTI-namen, "Insert after the quote"
als actie bij de reden.
Herstellen in A: ADR 0016 (strong/em), `track/@label` niet als zichtbare naam, geen `abbr title`,
vel niet als één role=textbox, Show-wissel aankondigen, afgesneden eigenschappenpaneel, plakken via
de schema-parser, en "nog niet beschreven" ≠ decoratief: opslaan als `alt=""` met een error (ALT-01)
die export blokkeert (ADR 0013).

## Beslispunten
1. **Show-standen:** bewerken gaat door; editorhulpen verdwijnen, verborgen blokken worden één
   knopregel, vaste aanduiding + role=status.
2. **Kantlijn (¶, Ctrl+Shift+8):** standaard uit, per gebruiker onthouden.
3. **Klassenkiezer:** ±14 gecureerde klassen per doel en per element (Look, Alignment, Indent,
   Reading); onderstrepen in werkbalk, lijstnummering in lijstmenu, kolommen via "Put side by
   side…"; volledige doorzoekbare lijst met QTI-naam; twijfeltokens alleen daar, gemarkeerd, nooit
   voorgesteld; eigen klassen uit de stylesheet.
4. **Plakken:** nooit vooraf vragen; ProseMirror parseDOM met vaste omzettabel (b→strong, i→em,
   u→qti-underline, sup/sub, mso-list→ul/ol, Google Docs-wrapper uitpakken, lang behouden);
   doorhalen/markering/kleur/fonts vervallen met melding, tekst en spaties blijven; alt nooit
   verzinnen. Meldbalk met aantallen, Details, Keep text only, Undo paste. Corpus van echte
   klembordopnames met eis "XSD-geldig na plakken" (conformance-tester).
5. **Formules:** lineair onder Alt+= als hoofdweg, kleine knoppenrij, Paste/Edit MathML; geen
   volledig palet tenzij een docententest erom vraagt. Uitspraak via aria-label/data-ssml op een
   omhullend element.
6. **Kopniveaus:** Heading 1–3 schrijft h2–h4; Properties toont het echte niveau; item-instelling
   "Top heading level" (standaard h2); bestaande niveaus blijven ongewijzigd. Productkeuze.

## Vervolg
Schermlezer-spike (NVDA, JAWS, VoiceOver) op een ProseMirror-vlak met interactieve objecten,
vóór de bouw van het documentvlak: eigenaar toegankelijkheid + een frontend-dev.

## Aanvulling 2026-12-05: `xi:include` (een ingevoegd fragment)

### Besluit (lead, 2026-12-05)
Een include krijgt een kleine UI en geen uitzondering in de matrix, omdat alles in de UI instelbaar
moet zijn. De bouw ligt bij frontend-editor.

**Spec**
- info§2.12:
  - een include "is treated as if it was actually an instance of the root element of the fragment
    referred to by the 'href'";
  - "the xpointer mechanism defined by the XInclude specification MUST NOT be used";
  - "all included fragments must be treated as parsed xml";
  - de inhoud moet in de context van het item kloppen. Een interactie uit een fragment hoort
    bijvoorbeeld bij een response die het item declareert.
- Waar een include mag staan: in inhoud (flow, inline, block en rubric), in response- en
  outcome-regels en als SectionPart in een toets (info§9.4.1, Include).
- XSD (`XInclude.xsd`, W3C 2001):
  - `href` is optioneel en van type `xs:anyURI`;
  - `parse` is `xml` of `text`, standaard `xml`;
  - `xpointer`, `encoding`, `accept` en `accept-language` zijn optioneel;
  - `xi:fallback` heeft gemengde inhoud en mag zelf weer een include bevatten.
- Verpakking: een fragment is een eigen resource (info§2.12), met type `imsqti_fragment_xmlv3p0`,
  "QTI 3 inclusion (XInclude)" (impl§6.2, CP 3.0.1-XSD).

**Properties van het include-blok**

1. ***Included file*** (`href`):
   - Keuzelijst met de bestanden van het pakket:
     - eerst de resources van type `imsqti_fragment_xmlv3p0`;
     - in een toets ook `imsqti_section_xmlv3p0`.
   - Geschreven als URI-referentie relatief aan het document, met `%20` voor een spatie (ADR 0051,
     beslispunt 4).
   - Een include zonder `href` krijgt een melding. De XSD staat dat toe, maar zonder xpointer
     verwijst zo'n include naar niets. Dit is een keuze van de editor, geen spec-regel.
   - Bij een keuze krijgt de resource van het document een dependency op de resource van het
     fragment (ADR 0015).
2. ***Fallback text*** (`xi:fallback`):
   - een tekstveld; leeg betekent dat er geen `xi:fallback` wordt geschreven;
   - bevat een gelezen fallback elementen, dan toont het veld "contains markup" alleen-lezen, en
     blijft de fallback zoals hij was (ADR 0013).
3. ***Open the included file*** opent het fragment in een eigen documenttab, net als een gedeelde
   tekst (ADR 0050).
   - **Gebouwd** (2026-12-25; info§2.12, impl§9.4.1): het fragment krijgt dezelfde pagina als een
     gedeelde tekst, met undo en opslaan via het tabmodel. Is de wortel een `div`, dan bewerkt de
     pagina de inhoud ervan; anders de wortel zelf. Komt er een tweede blok bij, dan komt er een
     `div` omheen, want een bestand heeft één wortel. Een sectiebestand opent als toetstab. Voor
     ander materiaal (regels, variabelen) toont de pagina wat ze niet kent ongemoeid; bewerken kan
     met *View › XML* (ADR 0059).
4. **Voorbeeld van de inhoud**:
   - de gevolgde inhoud, alleen-lezen, via `resolveIncludes` (`packages/qti-model/src/xinclude.ts`);
   - kan de editor de include niet volgen (onbekend bestand, kringverwijzing, `xpointer`,
     `parse="text"`), dan staat de melding van het model op die plek.
5. **Niet aangeboden, wel bewaard bij lezen (ADR 0013):**
   - `xpointer` is in QTI verboden (MUST NOT). Bij lezen volgt een opmerking met *Remove*.
   - `parse`: de editor schrijft het niet; de standaard is `xml`. Staat er `parse="text"`, dan
     volgt een opmerking ("QTI treats an included file as XML") met *Remove*.
   - `encoding`, `accept` en `accept-language` hebben alleen zin bij `parse="text"` of bij
     ophalen over HTTP. Ze zijn alleen te zien met *QTI names*.
6. **Controle in context:** Checkup controleert het item met de includes gevolgd, zodat een
   interactie uit een fragment bij een gedeclareerde response hoort (info§2.12).

**Invoegen: Insert › Include from file…** (besluit lead 2026-12-05; alles moet via de UI instelbaar zijn)
- Het menu-item staat aan op elke plek waar een include mag staan (info§9.4.1):
  - in de inhoud, als blok of in de tekst;
  - in de regels van de Scoring-werkmap en van de toets;
  - in een toetssectie, als SectionPart.

  Elders staat het uit, met de reden erbij, zoals bij de andere invoegregels.
- De dialoog heeft twee wegen:
  - **Kies een fragment** uit het pakket: resources van type `imsqti_fragment_xmlv3p0`, en in een
    toets ook `imsqti_section_xmlv3p0`;
  - **Importeer een bestand** via `cp.importFile`. Een XML-bestand in de QTI-namespace met een
    ander root-element dan item, stimulus, test of sectie wordt een resource van type
    `imsqti_fragment_xmlv3p0`. `cp.detectKind` herkent dat als `fragment`.
- De editor schrijft `<xi:include href="…"/>`, met `href` relatief aan het document. Hij schrijft
  geen `parse` en geen `xpointer`. De fallback is daarna in Properties in te vullen.
- De resource van het document krijgt een dependency op de resource van het fragment (ADR 0015).
  Undo haalt include en dependency samen weg.
- Het voorbeeld toont meteen de gevolgde inhoud. Past die niet in de context (info§2.12), dan
  toont Checkup dat op de include.
- Catalogusregel INC-01 (error, info§2.12) meldt een gelezen `xpointer` of `parse="text"`. De
  XSD keurt beide goed, dus zonder deze regel ziet Checkup ze niet.

## Aanvulling 2026-12-18: Include from file in een toetssectie (besluit lead, ontwerp model-pakket)

De toets-outline kan een include tonen, verplaatsen en verwijderen (rij "Fragment (include)"), maar nog
niet toevoegen. Het invoegen krijgt **geen eigen ingang**: het wordt een keuze in de bestaande dialoog
*Insert from file…* van de toets (ADR 0046 aanvulling 2026-12-05 §2).

- **Lijst:** de sectiebestanden (`imsqti_section_xmlv3p0`) en de fragmenten (`imsqti_fragment_xmlv3p0`)
  van het pakket, plus *Import a file…* (`cp.importFile`, zoals hierboven). Een fragment waarvan de root
  geen item-ref, sectie of section-ref is staat uit, met de reden van INC-03.
- **Insert as** (keuzerondjes): *Section (reference)* (`qti-assessment-section-ref`, het bestaande
  gedrag en de standaard) en *Fragment (include)* (`xi:include`, info§2.12). Een fragmentbestand biedt
  alleen *Fragment (include)* aan. *Identifier* hoort bij *Section (reference)*; bij *Fragment
  (include)* verdwijnt het veld, want een include heeft geen identifier.
- **Plek:** zoals bij een section ref: in een sectie, na de geselecteerde rij; op de toets of een testpart
  in de laatste sectie. Zonder sectie staat het commando uit, met reden (de XSD staat een include alleen in
  een sectie toe: AssessmentSectionDType).
- **Schrijven:** `testOutline.addInclude(doc, at, href)` naast `addSectionRef`; alleen `href`, nooit
  `xpointer` of `parse`; één undo-stap. De dependency van de toets op het fragment volgt uit
  `documentReferences` (ADR 0015); undo haalt beide weg.
- **Properties van de include-rij:** *File* wordt een keuzelijst met dezelfde bestanden, zodat de href te
  wijzigen is zonder opnieuw invoegen (`test.include.href`). Geen *Fallback text* in een sectie (ADR 0058
  punt 4).
- **Menu:** in de toets blijft *Insert from file…* het enige item; *Include from file…* blijft voor blokken
  in items en stimuli.

## Aanvulling 2026-12-26: knippen en plakken van wat geen HTML heeft

Een vraag, formule, feedback, video of inklapbare tekst heeft geen vorm in HTML. Op het klembord stond
alleen een leeg kader, dus wie een vraag knipte en ergens anders plakte, was de vraag kwijt.

- De app bewaart zelf wat er gekopieerd is, precies zoals het was (de laatste tien kopieën, tot de app
  sluit). De klembord-HTML krijgt het nummer van die kopie (`data-qe-copy`). Plakken van HTML met zo'n
  nummer neemt de bewaarde kopie. Andere programma's krijgen dezelfde HTML als voorheen.
- Dit gebeurt alleen als er iets in de selectie zit dat HTML niet kan bewaren. Gewone tekst gaat zoals
  altijd door de omzettabel van punt 4.
- Een vraag waarvan de antwoordvariabele al bestaat krijgt een vrije (info§2.2.2.2). Een `id` dat er al is
  vervalt. Antwoord en punten gaan mee.
- Kan het op die plek niet (een vraag in een vraag), dan verandert er niets en zegt de app dat.
- *Edit › Paste* gaat nu door dezelfde stappen als Ctrl+V, met dezelfde melding.
- **Nog niet:** cellen van een tabel (die gaan als HTML-tabel) en plakken in een tweede venster van de app.
