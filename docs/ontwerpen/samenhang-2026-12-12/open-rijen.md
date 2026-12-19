# De 25 matrixrijen zonder UI ("ontwerp")

Stand: main 7af396c, model-validatie. Bron: `spec/coverage/*.json`, rijen met `status: ontwerp` (25 van 8166;
alle andere rijen zijn `getest`). Spec-teksten uit `spec/docs/info.html`. "Plek" is wat er op 7af396c
al in Properties staat (`apps/web/src/shell/interactionProps/`, `controls.ts`). Alle 25 zijn attributen van
interacties of hun keuzes, behalve één (`track`). Elk heeft al een ADR-verwijzing (0023, 0027 of 0019): er is
geen nieuw besluit nodig, wel een plek en een bouwer.

Zelfde patroon voor alle clusters: de rij blijft `ontwerp` tot er een control-id in `controls.ts` en een test is
(UI naar XML). Het model leest en schrijft al al deze attributen (round trip, XSD); alleen de UI ontbreekt.

## Cluster A · Berichten bij te weinig/te veel gekozen (10 rijen)

| Rij | Spec |
|---|---|
| `qti-choice-interaction/@data-min-selections-message`, `@data-max-selections-message` | info§5.30.5, §5.30.6: "Custom message to be rendered by the delivery platform upon violation of the min-choices / max-choices constraint." |
| `qti-order-interaction/@data-min-selections-message`, `@data-max-selections-message` | info§5.97.5, §5.97.6: idem (min-choices, max-choices). |
| `qti-hottext-interaction/@data-min-selections-message`, `@data-max-selections-message` | info§5.66.3, §5.66.4: idem. |
| `qti-match-interaction/@data-min-selections-message`, `@data-max-selections-message` | info§5.89.4, §5.89.5: bij min-/max-associations. |
| `qti-gap-match-interaction/@data-min-selections-message`, `@data-max-selections-message` | info§5.57.4, §5.57.5: idem. |

- **Nu al een plek:** ja, het patroon bestaat: de dropdown (`inlineChoice.message`, "message when nothing is chosen")
  en de graphic-interacties (`graphicShared.tsx`: min/max-bericht) hebben deze velden al. De vijf interacties hier
  hebben wel de tellers ("At least / At most", `choice.tsx`, `hottext.tsx`, `match.tsx`) maar niet het bericht.
- **Voorstel:** direct onder elke teller in dezelfde sectie een tekstveld "Message when fewer are chosen" /
  "when more are chosen", alleen zichtbaar als de bijbehorende grens is gezet (min > 0, max beperkt), zodat geen
  lege velden staan. Eén gedeeld onderdeel in `propsParts.tsx` dat de graphic-interacties dan ook gebruiken.
  Hint-tekst: het bericht toont de speler (deliveryplatform); de Try-it-preview van de editor kan het tonen als de
  speler het ondersteunt (te testen).
- **Omvang:** S–M, één gedeeld onderdeel + 5 aanroepen + 10 control-ids. Eigenaar: frontend-properties.

## Cluster B · Volgorde: vastzetten en schudden (3 rijen)

| Rij | Spec |
|---|---|
| `qti-inline-choice/@fixed` | info§5.73.2: blijft op zijn plek ook als de interactie schudt; zonder waarde mag hij schudden. |
| `qti-inline-choice-interaction/@shuffle` | info§5.74.1: bij true moet de speler de volgorde van de keuzes willekeurig maken, behalve keuzes met `fixed`. Default false. |
| `qti-simple-associable-choice/@fixed` | info§5.131.2: zelfde als hierboven voor keuzes van match en associate. |

- **Nu al een plek:** voor Multiple choice wel (`choice.shuffle`, `choice.keepInPlace` = simple-choice/@fixed),
  ook "Shuffle" bij match, associate en gap match. Niet voor de dropdown (opties-lijst heeft alleen tekst en
  "correct") en niet bij de keuzes van match/associate (alleen `match-max`, `match-min`, `match-group` per keuze).
- **Voorstel:** dropdown: "Show the options in random order" in de sectie van de dropdown plus "Keep in place" per optie
  in de optielijst (zelfde formulering als bij Multiple choice). Match/associate: "Keep in place" per keuze naast
  "Can be used n times". Het model kent `fixed` al voor deze keuzes (`CHOICE_ELEMENTS` in `rules/interactions.ts`).
- **Omvang:** S. Eigenaar: frontend-properties.

## Cluster C · Indeling: richting en breedte van het keuzevak (4 rijen)

| Rij | Spec |
|---|---|
| `qti-choice-interaction/@orientation` | info§5.30.4: hint dat de keuzes een verticale of horizontale lezing hebben. Default vertical. |
| `qti-order-interaction/@orientation` | info§5.97.4: idem voor de ordening. |
| `qti-gap-match-interaction/@data-choices-container-width` | info§5.57.6: breedte van het vak met keuzes in pixels (voorbeeld 100). |
| `qti-order-interaction/@data-choices-container-width` | info§5.97.7: idem. |

- **Nu al een plek:** richting: ja, maar als klasse: "Answers go: Side by side / Under each other"
  (`ixclass.orientation`, `qti-orientation-*`). Het attribuut `orientation` wordt niet gezet. ADR 0011 (en
  spec-brief punt 1) besloot: bij schrijven beide gelijk houden, bij lezen wint het attribuut, afwijkende klasse
  melden. Dat is nog niet gebouwd (geen code zet `orientation` op choice/order; alleen op slider). Breedte: bij
  graphic gap match staat het veld (`graphicGapMatch.tsx`), bij gap match en order niet.
- **Voorstel:** richting blijft één keuze in de UI ("Answers go", bestaande plek); bij kiezen schrijft de
  editor klasse én attribuut (model-dev: `setClassOf` voor `orientation` koppelen, plus lees-melding bij
  tegenspraak, een regel in model-validatie). Breedte: veld "Width of the answer box (pixels)" in de sectie
  met de indeling van gap match en order, hetzelfde als bij graphic gap match.
- **Omvang:** M (richting raakt model en editor), breedte S. Eigenaar: model-dev (synchronisatie) en
  frontend-properties (veld); model-validatie meldt de tegenspraak.

## Cluster D · Koppelen: hoe vaak en met wat (3 rijen)

| Rij | Spec |
|---|---|
| `qti-gap/@match-group` | info§5.55.4: lijst identifiers van de objecten (tekst en afbeeldingen) die aan dit gat gekoppeld mogen worden; begrenst de keuzes per gat. |
| `qti-gap-text/@match-min` | info§5.58.6: minimum aantal gaten waaraan de keuze gekoppeld moet zijn voor een geldig antwoord; 0 = niet verplicht; ≤ match-max. |
| `qti-gap-img/@match-min` | info§5.56.6: idem voor afbeeldingskeuzes. |

- **Nu al een plek:** match en associate hebben `match-min` en `match-group` per keuze (`match.tsx`,
  `associate.tsx`); de graphic-gap-match heeft `match-group` op `gap-img` en hotspot. Gap match heeft per keuze
  alleen `match-max` ("Can be used n times"); geen `match-min`, en het gat zelf heeft geen `match-group`.
- **Voorstel:** per keuze naast "Can be used n times" een veld "Must be used at least n times" (de controle
  `match-min ≤ match-max` bestaat al in `rules/authoring.ts`, AUTH-11). `match-group` is een
  uitzondering voor gevorderde auteurs: in de sectie "More" van het gat, een meerkeuzelijst van de keuzes die
  in dit gat mogen ("Only these answers fit here"). De antwoordsleutel moet het respecteren (AUTH-11 dekt het
  nog niet voor `match-group` van een gat; model-validatie voegt dat toe als het gebouwd wordt).
- **Omvang:** M. Eigenaar: ontwerper-b (heeft 3b gedaan, kent de graphic-varianten), daarna frontend-properties.

## Cluster E · Open antwoord met getal en tekstpatroon (4 rijen)

| Rij | Spec |
|---|---|
| `qti-extended-text-interaction/@base` | info§5.48.1: bij een numerieke responsevariabele de getalbasis waarin de invoer wordt gelezen (default 10). |
| `qti-extended-text-interaction/@string-identifier` | info§5.48.2: bij een numerieke variabele kan de ingevoerde tekst ook gebonden worden aan een tweede variabele (base-type string). |
| `qti-extended-text-interaction/@min-strings` | info§5.48.7: minimum aantal losse niet-lege teksten voor een geldig antwoord; 0 = geen eis; ≤ max-strings. Default 0. |
| `qti-extended-text-interaction/@data-patternmask-message` | info§5.48.10: bericht bij schending van het patroon. |

- **Nu al een plek:** voor text entry staan `base`, `string-identifier` en het patroonbericht al in Properties
  (`textEntry.tsx`, `textEntry.base`, `textEntry.patternMessage`). De lange-antwoord-sectie heeft `pattern-mask` en
  "separate answers" (`max-strings`), maar niet de vier hier. `min-strings` wordt nu alleen leeggemaakt als het
  aantal onder 2 komt (`extendedText.tsx`), er is geen veld.
- **Voorstel:** hergebruik de rijen van text entry: patroonbericht onder het patroon; `min-strings` als "At least"
  naast het aantal losse antwoorden (alleen bij > 1); `base` en `string-identifier` alleen zichtbaar als het
  antwoordtype een getal is (zoals bij text entry). Het getal-type bij een lang antwoord is zeldzaam: zet ze
  onder "More".
- **Omvang:** S. Eigenaar: frontend-properties (hergebruik).

## Cluster F · Eigen kenmerken op een ondertitelspoor (1 rij)

| Rij | Spec |
|---|---|
| `track/@data-*` | info§10.1 (de matrix verwijst hiernaar): de spec staat uitbreiding toe op een beperkt aantal plaatsen; `data-*`-attributen op `track` volgen uit de HTML-uitbreiding van de XSD (ADR 0019). |

- **Nu al een plek:** de tekstsporen van audio en video staan in Media Properties (`media.tsx`, "Subtitles":
  label, taal, bronbestand). Eigen attributen (ADR 0055, `OwnAttributes`) hebben geen kaart per spoor; ze
  gelden voor elementen op de pagina, niet voor de sporen in een medium-knoop.
- **Voorstel:** in de kaart van elk spoor één rij "Own attributes" met dezelfde component als bij andere
  elementen (naam en waarde, `data-` verplicht). Laagste prioriteit: lezen, bewaren en tonen is genoeg; het
  model bewaart ze al (round trip).
- **Omvang:** S. Eigenaar: ontwerper-d (eigen attributen).

## Overzicht voor de lead

| Cluster | Rijen | Omvang | Voorstel eigenaar | Volgorde |
|---|---:|---|---|---|
| A · Berichten min/max | 10 | S–M | frontend-properties | 1 (grootste winst, bestaand patroon) |
| B · Vastzetten en schudden | 3 | S | frontend-properties | 2 |
| E · Open antwoord | 4 | S | frontend-properties | 3 |
| C · Richting en breedte | 4 | M | model-dev (synchronisatie), frontend-properties (veld), model-validatie (melding) | 4 |
| D · Koppelen | 3 | M | ontwerper-b, daarna frontend-properties | 5 |
| F · Track | 1 | S | ontwerper-d | 6 |

A, B en E zijn één ronde voor frontend-properties (17 rijen): dezelfde bestanden (`interactionProps/*`, `controls.ts`,
`editorTexts.ts`) en hetzelfde onderdeel. C en D hebben eerst modelwerk of ontwerp nodig.
Elke rij krijgt: control-id in `controls.ts`, UI-naar-XML-test en daarna de matrixrij op `getest`.
