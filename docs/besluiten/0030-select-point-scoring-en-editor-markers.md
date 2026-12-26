# 0030 — Select point: standaardscore en pixels; editor-markers `data-qte-*`

Datum: 2026-11-26 · Status: besloten (spec-analist, op vraag van de lead)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: open punten in `docs/ontwerpen/03-interactie-editors/3b/definitief/grafisch.md` §8.

## 1. Standaardscore van select point met meerdere punten

**Probleem.** `upper-bound` = k (het aantal juiste punten) met `mapped-value="1"` per gebied
geeft select point k punten. Alle andere soorten geven standaard 1 per interactie:
- `match_correct` geeft 1;
- text entry met mapping geeft 1 per goed antwoord (ADR 0020 §3);
- position object geeft 1.

Daardoor wordt MAXSCORE (ADR 0029) afhankelijk van het aantal gebieden.

**Spec.** `qti-map-response-point` telt de `mapped-value` van elk geraakt gebied één keer
(ADR 0018). `upper-bound` begrenst het totaal (info §5.5). Een alles-of-niets-variant zoals
`match_correct` bestaat voor punten niet: een gelijkheidstest op punten is zinloos.

**Besluit.** De standaard is **1 per interactie**, met deelscore:
- single (k = 1): `mapped-value="1"`, `upper-bound="1"`;
- multiple: k is het aantal waarden in `qti-correct-response`, dus `max-choices` of, bij "Any
  number", het aantal rijen. Bij k = 1 is het zoals single. Bij k ≥ 2 krijgt elk gebied
  `mapped-value` = (⌊10⁶/k⌋ + 1)/10⁶, met 6 decimalen geschreven (k = 3 geeft `0.333334`, k = 10
  geeft `0.100001`), plus `upper-bound="1"` en `default-value="0"`.
  - Waarom niet gewoon naar boven afronden: bij k = 10 (`0.1`) en k = 80 (`0.0125`) is de som
    van k waarden in double-rekenkunde 0,9999999999999999, en dat is nooit "volledig goed".
  - Met de vaste ophoging en de `upper-bound` als plafond geven k treffers precies 1. Nagerekend
    voor k = 2..1000 met optellen in doubles.
  - Deeltreffers wijken hoogstens k·10⁻⁶ af van de exacte breuk.
- Bij "Up to 2, drie rijen" is k = 2: elke twee van de drie gebieden geven samen 1.
- ADR 0029 rekent het maximum dan uit als `upper-bound` = 1.
- Stap 4 kan waarden en grenzen per gebied aanpassen. Dan geldt de berekening uit ADR 0029.

## 2. Pixels of procenten in `qti-area-map-entry`

**Spec.**
- `qti-area-map-entry/@coords` heeft type Coords; het XSD-patroon staat procenten toe (info §7.4.2,
  §7.9).
- Voor een hotspot is een percentage relatief aan de afbeelding van de interactie.
- Een area mapping hoort bij de declaratie, niet bij een afbeelding. De puntrespons is "an
  integer tuple corresponding to a graphic point" (info §8.13), in pixels.
- Waartegen een percentage in een area mapping geldt, laat de spec **open**.

**Besluit.**
- De editor schrijft in een area mapping **alleen pixels**.
- Bij lezen geeft een percentage een waarschuwing (COORDS-01). AUTH-13 slaat zo'n gebied over.
- Interpretatie voor onze RP-engine: een percentage geldt ten opzichte van `width`/`height` van de
  afbeelding van de gebonden interactie. Bij position object is dat de afbeelding van de stage.
  Zonder bekende maat is het gebied niet te evalueren, en dat wordt gemeld.
- **Uitwerking in de engine** (model-dev, `src/rp/geometry.ts` en `src/rp/image-size.ts`; specRef
  info§7.4.2 voor het Coords-patroon, info§8.13 voor de puntrespons in pixels; de spec zelf laat
  het open):
  - Afmetingen: `width` en `height` (pixels; een `px`-achtervoegsel mag) van de eerste
    `object`, `img` of `picture` (bij `picture`: de `img` erin) van de interactie met
    `response-identifier` gelijk aan de respons; eerst directe kinderen, dan dieper. Bij
    `qti-position-object-interaction` de afbeelding van de omliggende `qti-position-object-stage`.
    Ze staan in `RpContext.imageSizes` (per respons-identifier) en kunnen via
    `ProcessingOptions.imageSizes` worden meegegeven, bijvoorbeeld door een speler die de
    gerenderde maat kent.
  - Per as: x-waarden (rect x1 en x2, middelpunt-x, horizontale straal van een ellips, x van een
    poly-punt) zijn een percentage van de breedte; y-waarden en de verticale straal van een ellips
    van de hoogte; de straal van een circle van de **kleinste** van beide zijden. Dat laatste
    zegt de spec zelf bij Coords (info §7.9): "When the radius value is a percentage value, user
    agents should calculate the final radius value based on the associated object's width and
    height. The radius should be the smaller value of the two." Pixelwaarden en procenten mogen
    gemengd worden.
  - `qti-inside` kijkt naar de afbeelding van de respons in zijn eerste `qti-variable`.
  - Ontbreekt een maat, of is `width` of `height` zelf een percentage: het gebied is niet te
    evalueren. Melding `rp.coords-percent-no-size` (`element`, `response`, `entry`); een
    area-map-entry telt dan als "niet geraakt" en `qti-inside` geeft NULL (tenzij een ander punt
    wel binnen een pixelgebied valt). Nooit stil als pixels rekenen.
  - Status: bevestigd door de spec-analist.
    - De straal en de per-as-regel volgen info §7.9.
    - Bij een area mapping is "the associated object" de afbeelding van de gebonden interactie.
      Dat is onze interpretatie, omdat de spec die koppeling voor de declaratie niet legt (zie
      boven).
    - Een niet te evalueren gebied melden en niet als pixels rekenen is de veilige keuze. De spec
      zegt hier niets over.
- `parseCoords` bewaart `%` per waarde (`{ value, percent }`) in plaats van het weg te laten.
- Op de 1EdTech-lijst.

## 3. "Juist punt buiten zijn gebied" en "nog niet getekend"

- **Juist punt buiten zijn gebied** is uit de QTI af te leiden: `qti-correct-response` en
  `qti-area-mapping` staan in dezelfde declaratie. Dat wordt auteursregel **AUTH-13** (warning).
  - Het eerste gebied dat het punt bevat, moet een positieve `mapped-value` hebben (info §7.4).
  - Anders levert de getoonde oplossing geen punten op.
- **Nog niet getekend** is editorstaat, maar wordt in de QTI bewaard met een marker. Daarom is het
  net als ALT-01 een catalogusregel: **AUTH-14** (error; blokkeert export, opslaan gaat door). Zo
  ziet ook de validatielaag het bij een geopend bestand.

## 4. Editor-markers `data-qte-*`

`data-qte-` is het voorvoegsel van de editor. Zulke attributen voldoen aan EXT-01 (`data-`, kleine
letters), maar zijn alleen toegestaan op elementen met dataExtension. Getoetst met libxml2 en
Xerces:
- **toegestaan** op `qti-hotspot-choice`, `qti-associable-hotspot` en de interacties;
- **niet toegestaan** op `qti-area-map-entry` (XSD-fout).

| Marker | Waar | Soort | Bij export |
|---|---|---|---|
| `data-qte-needs-description="true"` | `img` | onvoltooid (ALT-01) | kan niet: export geblokkeerd tot opgelost |
| `data-qte-not-drawn="true"` | `qti-hotspot-choice`, `qti-associable-hotspot` | onvoltooid (AUTH-14) | idem |
| `data-qte-not-drawn="2 3"` | `qti-select-point-interaction`, `qti-position-object-interaction`: 1-gebaseerde posities van de plaatshouder-entries in de area mapping | onvoltooid (AUTH-14) | idem |
| `data-qte-keep-order="true"` | `qti-graphic-order-interaction`, `qti-order-interaction` | besluit van de auteur; AUTH-10 zwijgt | blijft staan |

- **Markers voor onvoltooid werk** hebben altijd een error-regel. Daardoor komen ze nooit in
  geëxporteerd materiaal; de editor haalt ze weg zodra het werk af is.
- **Besluitmarkers** mogen in de export blijven. Players negeren onbekende `data-*`, en zo
  overleeft het besluit een her-import (lossless round trip).
- Nieuwe markers volgen deze indeling, en worden hier of in een volgend ADR toegevoegd.

## Gevolgen
- `spec/rules/catalog.json`:
  - AUTH-13 en AUTH-14 zijn nieuw;
  - AUTH-10 meldt niets bij `data-qte-keep-order="true"`;
  - COORDS-01 waarschuwt bij procenten in een area mapping.

  `docs/validatieregels.md` is opnieuw gegenereerd.
- model-validatie: de regels implementeren.
- model-dev: de engine moet procenten in een area mapping omrekenen volgens §2.
- frontend-editor: de standaardscore volgens §1, en `data-qte-not-drawn` bij select point en
  position object op de interactie in plaats van op het gebied.
