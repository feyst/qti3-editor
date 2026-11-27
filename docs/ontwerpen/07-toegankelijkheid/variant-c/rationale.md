# Variant C (stap 7) — rationale: "De kantlijn"

Prototype: [index.html](index.html) · Kaart: [kaart.md](kaart.md) · Bron en tests:
[bron/](bron/README.md).

## De richting in drie zinnen

Alternatieve inhoud is een notitie in de kantlijn, naast de inhoud waar ze bij hoort, zoals een
opmerking in Word: je staat op een alinea of selecteert een woord, kiest *Add alternative* en een
soort (gebarentaalvideo, definitie, vertaling), en de notitie staat ernaast. Het catalogusmodel
(catalog, kaart, entry, verwijzing) ziet de docent niet; de editor maakt en ruimt het op. Boven
het vel staat *Read as a student with …*: zet één of meer ondersteuningen aan en het vel toont wat
die leerling krijgt, inclusief de woorden die de stem zegt, met een lijst van wat er verandert.

## Voor wie, en waarom zo

**Sluimerende inhoud heeft een plek nodig waar je haar ziet.** Catalogusinhoud verschijnt alleen
voor wie erom vraagt; in een eigenschappenpaneel verdwijnt ze achter een tabblad, en in de tekst
zelf hoort ze niet. De kantlijn is de plek die een Word-gebruiker al kent voor "dit hoort bij dat
stuk, maar staat er niet in". Je ziet in één blik welke alinea's een video hebben en welke niet.

**Eén handeling voor vijftien soorten.** Glossary, keyword translation, gebarentaal en lange
beschrijving zijn in QTI hetzelfde mechanisme; hier ook: *Add alternative* op een blok of op
geselecteerde woorden. De soort bepaalt wat de notitie vraagt: een bestand uit het pakket (het
eerste passende is al gekozen), tekst, of een rij per taal.

**Uitspraak als zin.** "Say “km/h” as these words: kilometres per hour, and then no pause." De
vijf functies van `data-ssml` zijn keuzes in die zin; een getal of afkorting krijgt een voorstel.
*Listen* geeft de stem van de computer precies de tekst die de regel toont.

**Read as is geen eindcontrole maar een stand van het vel.** De auteur schakelt tussen "alles"
(alle notities) en "deze leerling". Meerdere ondersteuningen tegelijk, zoals een echt profiel.
*What changes* zegt in gewone zinnen wat anders is: dat is ook de snelste manier om te zien dat
er voor een ondersteuning níets is.

**De packages zijn de scheidsrechter.** De check is `validate` en `checkSerializable` uit
`packages/qti-model`, op de XML die de editor schrijft en met de bestandslijst van het pakket; de
meldingen zijn de teksten van het model. *Read as* leest de geparste boom van die XML, niet het
geheugen van de editor: wat de simulatie toont, staat in het bestand. Het prototype voegt alleen
auteurshints toe die het model niet kent (lege notitie), herkenbaar aan "editor".

**Zes paden in 74 toetsaanslagen**, plus de pijltjes om twee woorden te selecteren.

## Bevindingen voor anderen

1. **`qti-minimum-length` heeft geen `unit`.** De spec-brief zegt dat elke increment een `unit`
   heeft; volgens de XSD geldt dat voor `qti-minor-increment` en `qti-major-increment`, niet voor
   `qti-minimum-length`. Beide XSD-validators wezen het af. (spec-analist)
2. **`checkSerializable` zag die fout niet.** Het model meldde niets voor
   `<qti-minimum-length unit="…">`; alleen `spec/tools/validate.mjs` en `validate-xerces.mjs`
   vonden het. De check in de editor is dus nog geen volledige XSD-controle. (model-dev)
3. **Er is geen PNP- of voorleesfunctie in de packages.** "Wat krijgt een leerling met deze
   supports" en "welke tekst wordt gezegd" (suppress-tts, data-ssml, kaart `spoken`) staan nu in
   het prototype (`readAs` in `bron/app.js`, ± 30 regels op de geparste boom). Dat hoort in
   `packages/qti-model` of de preview (stap 11), zodat editor en preview hetzelfde zeggen.

## Wat het opoffert

- **De kantlijn kost breedte.** 320 px naast het vel; op een smal scherm moet ze inklappen tot
  tekens bij de alinea. Niet uitgewerkt.
- **Veel notities op één alinea** (zes soorten) maken de kantlijn langer dan de alinea. Dan is
  *All alternatives* het overzicht; de notities zelf zouden moeten kunnen inklappen.
- **Eén catalog per plek.** Hetzelfde woord op drie plaatsen krijgt nu drie catalogs. Het model
  kan delen; de handeling "ook voor de andere voorkomens" ontbreekt.
- **De voorleesregel is een benadering.** Hoe een echte stem een formule of een getal uitspreekt
  bepaalt de player; de regel toont wat de auteur heeft vastgelegd, niet wat een bepaalde stem
  ervan maakt.
- **ARIA blijft een formulier.** Naam, beschreven door, aankondigen en verbergen staan in
  Properties; de rest zit achter de algemene lijst. Daar is de kantlijn-metafoor niet voor.

## Bewust niet gedaan

- Het vel is geen echte teksteditor (vaste blokken); een notitie in feedback, rubric, stimulus of
  PCI werkt hetzelfde maar staat niet in het prototype.
- SSML-elementen, `break` met tijd, `phoneme` met x-sampa en `rate` als percentage: alleen in de
  kaart.
- AfA-metadata in het manifest (ADR 0015) is stap 10; een PNP-bestand maakt de editor niet.
- Eén undo-niveau.

## QTI-spec-paragrafen

`info§5.26`–`§5.29` (card, card entry, catalog, catalog info), `info§5.63` (HTML content),
`info§7.15` (file href), `info§5.33`, `§5.24`, `§5.126`, `§5.110`, `§5.80` (companion materials),
`info§5.2`, `§2.13.3` (ARIA), `info§5.20.9`, `§5.20.10`, `§2.13.2` (suppress-tts, data-ssml, SSML),
`vocab§1.1.1.1`–`1.1.1.5`, `impl` §3.7.10, §5 en bijlage A, data-ssml 1.0 §2. ADR 0008, 0014,
0015, 0016, 0019. Regels: CAT-01/02/03, SSML-01, ARIA-01/02, IDREF-01, ALT-01, LANG-01, AUTH-09,
EXT-01.

## Hoe getest

- `bron/test-paths.mjs`: de zes paden met alleen het toetsenbord, in Chromium en WebKit; de focus
  valt nooit op `body`. Het model meldt ALT-01 aan het begin en niets meer na pad 4.
- `bron/test-extra.mjs`: vertaling met talen en default, twee notities op één woord, eigen
  support, CAT-02 en CAT-03 (tekst van het model), alle manieren van zeggen, pauze, woorden niet
  voorlezen, nadruk, taal, ARIA met een `id` dat de editor maakt, alle vijf hulpmiddelen,
  Read as met taal, schermlezer en voorleesstem, het overzicht. axe-core 4.14 op 9 toestanden per
  engine: geen overtredingen.
- XML: 6 bestanden (3 toestanden × 2 engines) geldig met `spec/tools/validate.mjs` en
  `spec/tools/validate-xerces.mjs`.
- *Listen* is getest op de tekst die de stem krijgt, niet op geluid. Geen echte schermlezer.
