# Variant B (stap 7) — rationale: "Controleren, zoals in Word"

Prototype: [index.html](index.html). Waar elk element zit: [kaart.md](kaart.md). Bouwen en testen:
[bron/](bron/) (zie `bron/README.md`).

## De richting

Toegankelijkheid is in Word geen apart programma, maar het tabblad **Controleren**. Daar staan
opmerkingen in de kantlijn, *Toegankelijkheid controleren* met aanbevolen acties, *Voorlezen*, en het
deelvenster *Alternatieve tekst* met "Markeren als decoratief". Deze variant gebruikt dat model:

- **Je werkt op de tekst zelf.** Selecteer woorden en druk Shift+F10: *Add to the glossary*,
  *Translate*, *How it sounds*, *Don’t read aloud*, *Emphasise*, *Language*. Zonder selectie geldt het
  woord onder de cursor. Op een plaatje of formule biedt hetzelfde menu wat daar past.
- **Alternatieven zijn opmerkingen in de kantlijn.** Elke alinea toont rechts haar
  ballonnen: "Sign language video · media/anna-ngt.mp4", "“average speed” · glossary definition,
  translation", "“km/h” read as ‘kilometres per hour’". *Show markup* zet ze uit, net als in Word.
  Wat voor welke ondersteuning een alternatief heeft, zie je zo in één oogopslag. Dat vraagt de brief.
- **De catalogus blijft onzichtbaar.** De docent kiest *wat voor alternatief* (in gewone woorden,
  gegroepeerd) en levert tekst of een bestand. De editor maakt `qti-catalog`, `id`, `qti-card` en
  `data-catalog-idref`.
- **Horen wat het zegt.** *Read aloud* (Ctrl+Alt+Space, de Word-toets) geeft per stuk wat een stem
  zegt, als voorleestool of als schermlezer, met de stem van de browser. Elke uitspraakdialoog toont
  "Will say: …". Zo test je ook zonder geluid of stem, en ook als docent die slecht hoort.
- **De check stelt de fix voor.** De *Accessibility check* geeft fouten, waarschuwingen en tips. Elk
  heeft een knop met de aanbevolen actie: *Mark as decorative*, *Set language: English*,
  *Link every “average speed”*.
- **Simulate PNP** is een weergave: vink aan wat een kandidaat nodig heeft (of kies "Sign language
  + text-to-speech"). Je ziet de lijst *What changes for this student*, de voorleeslijst en de
  pagina zoals de kandidaat haar krijgt.

## Voor wie

- **De docent.** Zet de cursor in de eerste alinea en kiest *Alternatives… › Sign language video ›
  media/anna-ngt.mp4*. Selecteert "average speed", kiest *Add to the glossary* en typt de definitie;
  de editor koppelt de twee andere plekken mee. Klikt in de check op *Mark as decorative*. Heeft geen
  catalogus, card of idref gezien.
- **De taalcoördinator of RT'er.** Vertaalt kernwoorden in het Spaans en Arabisch. Laat "km/h"
  uitspreken als "kilometres per hour" op alle vier de plekken. Laat de formule overslaan door
  voorleestools en hoort in *Read aloud* als schermlezer dat blinde kandidaten haar wel houden.
- **De expert.** Gebruikt *For screen readers (ARIA)* voor label, describedby, live en hidden, en
  `data-qti-a11y-content-role`. Kiest een eigen support `ext:…`. Zet *QTI names* aan en leest de XML.

## Waarom zo

1. **Een menu op de selectie, geen formulier.** Glossary en keyword translation zijn in de brief
   "gewone handelingen op een geselecteerd woord". In Word doe je dat met rechtsklik, en met het
   toetsenbord met Shift+F10. Dat is het kortste pad, en het werkt overal waar tekst staat: alinea's,
   prompt en antwoorden.

2. **Kantlijnballonnen maken sluimerende inhoud zichtbaar.** Catalog-inhoud ziet niemand in een
   gewone preview (`info§5.29`). Zonder markering vergeet een auteur wat erin staat, of zet hij het
   dubbel. Ballonnen naast de tekst zijn het Word-antwoord op "inhoud die bij een plek hoort maar
   niet in de tekst staat". Op het vel blijft het rustig: een dubbele onderstreping, een gestippelde
   lijn of een arcering, en een icoon links van een alinea met alternatieven.

3. **Eén catalog per stuk inhoud, meerdere kaarten.** Glossary en vertaling van "average speed"
   komen in dezelfde catalog (`glossary-average-speed`), met een kaart per support. Alle plekken van
   het woord wijzen ernaar (`impl` §3.7.10.2). De dialoog schakelt een support uit die er al is, dus
   CAT-02 kan niet ontstaan.

4. **`data-ssml`, en tonen wat het doet.** Volgens ADR 0014 biedt de UI `data-ssml` aan. De dialoog
   heeft de vijf functies in docentwoorden: *as these words* (sub), *as separate letters / a number /
   …* (say-as), *sounding like* (phoneme), *short pause before it* (break), *speed* (prosody). Een
   browserstem kent geen IPA. De dialoog zegt dat eerlijk ("browser voices ignore it, players with
   SSML voices use it") en speelt de tekst toch af. *Will say* rekent het voor alle vijf uit, ook
   zonder stem.

5. **"Don’t read aloud" kiest de veilige waarde.** `data-qti-suppress-tts` heeft drie waarden. Het
   menu kiest `computer-read-aloud`: de voorleestool slaat de formule over, maar een schermlezer
   leest haar wel. Anders verliest een blinde kandidaat de inhoud. De andere waarden staan in
   Properties, voluit beschreven ("Not by screen readers (read-aloud tools still read it)").

6. **De check werkt zoals in Word.** ALT-01 en "taal ontbreekt" zijn de twee meest gemaakte fouten,
   en de oplossing is één klik. Tips (formule zonder voorleestekst, glossary-woord niet overal
   gekoppeld) staan apart en tellen niet mee voor "Accessible" in de statusbalk.

7. **Simulate PNP laat het verschil zien, niet alleen het resultaat.** Een docent ziet aan een
   pagina niet wat er veranderde. De lijst *What changes* noemt het: "paragraph 1: sign language
   video shown", "“km/h” is read as ‘kilometres per hour’", "the formula is skipped". Met presets
   (gebarentaal + TTS, schermlezer, tweede taal, dyslexie) is het één keuze.

## Wat het opoffert

- **Ballonnen kosten breedte.** Het vel wordt smaller (720 + 250 px) en een alinea met veel
  ballonnen maakt een lege strook op het vel. *Show markup* uit lost dat op, ten koste van het
  overzicht.
- **Het menu is verborgen voor wie Shift+F10 en rechtsklik niet kent.** De werkbalk heeft daarom
  *Alternatives…* en *Read aloud*, en Properties biedt dezelfde opdrachten voor het gekozen woord. De
  eerste gebruikerstest moet uitwijzen of docenten het contextmenu vinden.
- **Phoneme klinkt in de browser niet.** Wie IPA typt, hoort de gewone tekst. De dialoog en de
  voorleeslijst zeggen dat.
- **SSML-elementen zijn niet bewerkbaar.** Ze worden gelezen, bewaard en getoond (ADR 0014); alleen
  via More options / Alt+Q.
- **Niet klikbaar** (wel in de kaart): vrije `data-*` op card-entries, meer bestanden op één kaart,
  calculator-info, US-liniaal en radialen, digital material (stap 9), de 42 overige ARIA-attributen
  in de algemene lijst, `data-qti-aria-*`, catalogs buiten het item, SSML-elementen. De tekst zelf
  is in dit prototype niet bewerkbaar (stap 2).

## Bevindingen voor anderen

1. **Een regel "taal ontbreekt".** De brief noemt "ontbrekende taal" als check. De regelcatalogus
   heeft daar geen regel voor (LANG-01 gaat over `lang` ≠ `xml:lang`). Voorstel voor de
   spec-analist: een authoring-warning bij een item zonder `xml:lang`, en een kaartentry of
   keyword-translation zonder taal. Nu gemeld als "LANG (proposal)".
2. **CAT-03 op een los item.** De catalogus geeft terecht een warning op `media/anna-ngt.mp4`,
   omdat een los item geen pakket heeft. In de app verdwijnt die zodra het item in een pakket zit.
   De UI biedt alleen bestanden uit het pakket aan.
3. **Formules en `data-qti-suppress-tts`.** MathML staat geen `data-*` toe. De editor zet het daarom
   op een `span` rond de `math` (zoals ADR 0019 §5 voor uitspraak). Players moeten het van de ouder
   erven; `impl` §5 zegt dat kinderen de ouder niet mogen tegenspreken, dus dat klopt met de spec.

## Hoe getest

- `bron/paths.mjs` loopt de zes paden door, met het toetsenbord waar het telt: woorden selecteren
  met Shift+pijlen, Shift+F10, het menu met pijlen en Enter, Escape terug. Het zijn 41 controles,
  **0 fouten in Chromium en WebKit**. Het controleert UI, XML en wat er wordt gezegd:
  - de glossary staat op 3 plekken met 1 catalog;
  - `data-ssml` staat op 4 plekken;
  - de voorleestool slaat de formule over, de schermlezer niet;
  - de PNP-presets tonen de juiste verschillen.
- `bron/axe.mjs`: axe op 16 toestanden (start, alle paden ingevuld, contextmenu, vijf dialogen (alternatief, materialen, uitspraak, vertaling, glossary), eigenschappen van
  woord, alinea met ARIA, plaatje en formule, Read aloud, twee PNP-profielen, XML), licht en donker:
  **schoon in Chromium en WebKit**.
- XML (begin, eind in beide engines, en `materials.xml` met alle soorten materiaal, een eigen
  support en ARIA) is XSD-geldig in libxml2 en Xerces. De regelcatalogus geeft ALT-01 op de
  beginstand (net als de UI) en CAT-03 als warning op de losse items (zie bevinding 2).
