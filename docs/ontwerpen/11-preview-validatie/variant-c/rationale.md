# Variant C (stap 11) — rationale: de kantlijn

Prototype: [index.html](index.html). Kaart: [kaart.md](kaart.md). Bron: [bron/](bron/README.md).

## Richting

Een docent kent geen problemenpaneel en geen debugger, maar wel **opmerkingen in de kantlijn**: wat
een collega bij je tekst schrijft, naast de plek waar het over gaat. Alles wat de editor over een
vraag te zeggen heeft, staat daarom op één plek: rechts naast de pagina.

- **Terwijl je schrijft (Page)** staat er wat niet klopt. In de pagina een golflijntje onder het ding
  zelf, zoals de spellingcontrole (ADR 0005); in de kantlijn een kaartje met de zin, de oplossing als
  knop, *Show where* en *Why*. `F8` loopt de errors af in de volgorde van de pagina.
- **Terwijl je de vraag probeert (Try it, `F5`)** staat er wat er gebeurde. Elke poging wordt een
  kaartje: wat je antwoordde, de score, welke feedback verscheen en welke niet, telkens met de reden.
  Daaronder, ingeklapt, *Details for the test constructor*: de outcomes voor en na, en de regels die
  liepen.

Het is dezelfde kantlijn met dezelfde kaartjes. Een feedback die nooit verschijnt, zie je in Page als
waarschuwing en in Try it als "Not shown … It never will", met dezelfde reparatieknop.

Het scenario staat als één zin boven de pagina ("You try this as a student with 1 attempt · feedback
stays after the last attempt · no support") en volledig in Properties. Het pakket heeft een tab
*Checkup*.

## Voor wie en waarom zo

- **De docent** hoeft niet te weten wat response processing is. "Not shown: pop-up “The moon pulls…”
  — FEEDBACK is “wrong”, not “right”" is het antwoord op "waarom zag ik dat niet". De regels zelf
  zitten één klik dieper, in de notatie van ADR 0034.
- **De toetsconstructeur** vindt in *Details* wat de engine deed, uit de trace van het model, en met
  *QTI names* de paden en elementnamen.
- **Voorkomen gaat voor melden** (spec-brief §5): de kantlijn is voor wat overblijft en voor
  geïmporteerd materiaal. Daarom staat de oplossing ín het kaartje en niet in een aparte dialoog. Een
  afbeelding zonder beschrijving los je op door de beschrijving in het kaartje te typen.
- **Het standaardpad is leeg.** Een vraag proberen is `F5`, antwoorden, `Ctrl+Enter`. De zin zegt
  welke regels gelden; wie iets anders wil, verandert het in de zin (wie kijkt, hoeveel pogingen) of
  in Properties (de rest). Properties toont alleen wat deze vraag heeft: geen blok voor getallen als
  er niets getrokken wordt, alleen de supports waar de vraag iets voor heeft.
- **Eén player.** Bovenaan het verslag staat dat dit de weergave van één player is en dat scores en
  regels van onze eigen engine komen. Wat geen player kan uitvoeren, is een melding en geen stille
  nul.
- **Schaal.** Boven 12 meldingen staan dezelfde soort bij elkaar: 32 meldingen worden 16 kaartjes, en
  zeven afbeeldingen zonder beschrijving één kaartje met "It is decoration, all 7". De Checkup doet
  hetzelfde voor het pakket: 208 vragen geven één rij per soort.

## Wat het kost

- De kantlijn neemt 320 px naast de pagina; op een smal scherm is dat veel. Ze kan niet dicht in het
  prototype.
- Het verslag van een afname groeit naar beneden; na tien pogingen is het lang. De laatste poging
  staat onderaan en wordt in beeld geschoven.
- Het scenario staat op twee plekken (de zin en Properties). De zin is bewust kort; wie *validate
  responses* zoekt, moet weten dat het in Properties staat. De zin zegt "the rest is in Properties".
- Een melding over iets dat niet op de pagina staat (een declaratie, een regel) wijst naar een regel
  in *Behind the page*. Dat is een opsomming in woorden, geen editor.
- `F5` is in een browser "herladen". In de app (Tauri) is hij vrij; in de webversie vangt de editor
  hem af zolang de focus in het venster staat.

## Niet gedaan

- De echte `qti-components`-player (ADR 0001). De vraag is getekend door een stand-in; alles wat
  rekent komt wel uit het model.
- Toetspreview (ADR 0015, spec-brief §3) en de toestand *suspended*.
- De melding bij een score die afwijkt van die van de player (open punt 3): er is hier geen tweede
  score om mee te vergelijken. De plek staat in de kaart.
- Oplossingen voor alle regels van de catalogus: het prototype heeft er elf; de rest heeft *Show where* en *Why*.
- De pagina is in Page alleen-lezen, op de oplossingen en *Valid answer* na.

## Bevindingen voor het model en de spec

Het prototype gebruikt `parseItem`, `serializeItem`, `asiVersionOf`, `validate`, `checkSerializable`,
`formatMessage`, `buildPaths`, `createItemSession` (met trace), `previewSignals`, `readDeclarations`
en `seededRandom`.

**model-dev**

1. *(Achterhaald: het model heeft sinds 2026-12-04 `checkResponses`; het prototype gebruikt nog het
   eigen voorstel.)* Er is niets dat zegt of een antwoord geldig is (`validate-responses`, `info§7.19.7`). Voorstel
   `responseValidity(item, responses)` met signatuur en gedrag in `bron/engine-entry.ts`; `match-min`
   en `min-plays` ontbreken er nog in.
2. Er is geen optie om één templatewaarde vast te zetten (ADR 0014 "Lock values"). Het prototype
   schrijft in een kopie van de vraag de regel van die waarde om naar een vaste waarde en laat de
   engine de rest trekken. Een optie `lockedTemplateValues` op `createItemSession` zou dat netter
   doen.
3. `previewSignals` heeft geen Engelse teksten in het model (de validatielaag wel); de zinnen staan
   nu in `bron/core.js`. De code van een niet-getoonde feedback draagt de reden als achtervoegsel
   (`preview.feedback-not-shown.outcome-null`); dat staat niet in de beschrijving.
4. Bij een onhaalbare constraint zegt de melding 100 pogingen en `detail.constraints[].failures` 99.
5. Na een mislukte constraint geeft de sessie de standaardwaarden terug, ook voor een waarde die
   vast stond. De kop van `preview-signals.ts` zegt dat ook; het commentaar bij `constraintsFailed`
   in `processing.ts` zegt "the values are those of the last attempt".
6. `previewSignals` meldt met één lege poging elke feedback voor het goede antwoord als "niet
   getoond". Voor de achtergrondcontrole draait het prototype daarom meerdere afnames (leeg, goed,
   elke losse keuze) en telt alleen wat in alle voorkomt. Zo'n "nooit in welke afname ook" hoort in
   het model.

**model-validatie / conformance**

7. Een `data-catalog-idref` naar een catalog die niet bestaat is volgens Xerces XSD-ongeldig (IDREF
   zonder ID). `checkSerializable` en de libxml2-validator melden niets; CAT-01 meldt het als regel.
   De editor zou zo'n bestand dus "geldig" opslaan. De voorbeeldvraag heeft die fout daarom niet.
8. ALT-01 hangt aan het merkteken `data-qte-needs-description`. Een geïmporteerde vraag met `alt=""`
   krijgt de melding pas als de import dat merkteken zet; dat moet de import dus doen.
9. Het model biedt geen oplossingen aan bij een regel. Het prototype heeft er elf in `bron/core.js`
   (tabel in de kaart); in de bouw horen ze bij de regel of bij de editor van dat onderdeel.

**spec-analist**

10. *(Beantwoord.)* De regelaantallen zijn gelijkgetrokken in de brief en de spec-brief; de kaart
    verwijst naar `docs/validatieregels.md` in plaats van een getal te noemen.
11. *(Beantwoord: ADR 0033, aanvulling 2026-12-04, en zo gebouwd.)* `show-feedback` uit zegt niets
    over de pogingen vóór de laatste. Na de laatste komt er geen pop-up en staat de tekst zoals bij
    het begin van een poging. Bij één poging ziet de kandidaat nooit feedback, en de preview zegt
    dat. Bij een adaptieve vraag met review aan wordt het genegeerd.

## Spec-paragrafen

Zoals in de spec-brief: `info§2.2.1#Lifecycle` (itemsessie), `info§2.2.2`–`§2.2.2.3` (built-in
variabelen, outcomes), `info§2.5` (response processing), `info§2.7.3` en `info§5.150` (template
processing, constraint), `info§5.45` (end attempt), `info§5.49`, `§5.52`, `§5.93` (feedback),
`info§7.19#Derived_ItemSessionControl` en `§7.19.7` (session control, validate-responses),
`info§2.11.3.2` en `§5.37` (custom operator), `impl` §4–5 (PNP, catalogs); de regelcatalogus
(`spec/rules/catalog.json`) en ASI 3.0.1 (XSD). ADR 0001, 0005, 0006, 0007, 0012, 0013, 0014, 0015,
0031, 0033, 0034.

## Getest

- `test-paths.mjs`: de zes paden alleen met het toetsenbord, in Chromium en WebKit; na elke toets
  staat de focus op een element, nooit op de body.
- `test-extra.mjs`: axe (WCAG 2.2 AA) op 17 toestanden in beide engines, licht en donker, zonder
  bevindingen; plus filters, *Why*, *Show where*, alle van één soort met undo, QTI names, *Valid
  answer* in Properties, XML, de scorer-weergave, feedback uit, review uit, overslaan uit, schudden,
  de adaptieve vraag met hintknop, de custom operator, een patroon, een waarde van buiten, de Checkup
  (per soort, per vraag, alles oplossen over het pakket), opslaan, het filter van het pakket, `F8`
  over vragen heen en `F6`.
- De XML van de vragen (begin, na de paden, na de extra's): geldig volgens `validate.mjs` en
  `validate-xerces.mjs`.
