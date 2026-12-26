# Corpus 2.x: andere score of alleen cosmetisch, en het CAT-pakket (ontwerper-a, 26-12, main 387cc969)

## De 136 items waarvan de scoring-XML verschilt

Script: `ontwerper-a/corpus/score2.entry.ts` (uitkomst `corpus/out/score2.json`). De 2.x-bron is alleen in
namen omgezet naar QTI 3 (camelCase naar `qti-`kebab-case, niets gerepareerd) en draait naast de geïmporteerde
versie in de engine van de editor, met dezelfde antwoorden: de sleutel, elke waarde uit mapping en sleutel,
fout, leeg en vaste willekeurige mengsels (samen 11148 runs). Alle uitkomsten zijn vergeleken, niet alleen
`SCORE`. Er is geen echte 2.x-engine. "Soepel" is de bron met `integer` gelezen als `float`, zoals een speler
die het type niet controleert.

| Verschil in de XML | Items | Zelfde uitkomst | Alleen anders bij een strikte speler | Andere uitkomst |
|---|---|---|---|---|
| `integer` wordt `float` | 99 | 66 | 33 | 0 |
| hernoemde identifiers (`1` wordt `id_1`) | 23 | 21 | 2 | 0 |
| hele regel weggelaten (met waarschuwing) | 2 | 0 | 0 | **2** |
| `responseElse` zonder `responseIf` uitgepakt | 3 | 3 | 0 | 0 |
| `value` op `customOperator` weg | 2 | 2 | 0 | 0 |
| `durationLT` wordt `qti-duration-lt` | 1 | 1 | 0 | 0 |
| `matchTable` wordt `qti-interpolation-table` | 1 | 1 | 0 | 0 |
| overig (ongeldig attribuut weg, lege `defaultValue`, volgorde) | 5 | 5 | 0 | 0 |
| **totaal** | **136** | **99** | **35** | **2** |

- **Andere uitkomst (2):**
  - `onyx/text-entry-3-8.xml`: `mapTolResponse` is geen QTI; de `responseCondition` valt weg. `SCORE` wordt 0
    en de feedbackvariabele blijft leeg.
  - `responseProcessing_containerSize_index/item.xml` (pie-fixture, `index` met een kind in plaats van `n`):
    `FIRST` en `FOURTH_IS_NULL` worden niet meer gezet. `SCORE` speelt niet mee.
- **Strikte speler (35):** de bron zet een float (vaak via `match_correct`) in een `integer` `SCORE`. Dat is een
  typefout: een strikte speler geeft 0, de geïmporteerde versie geeft de bedoelde punten. Een soepele speler
  geeft op beide hetzelfde.
- Niet in de tabel als verschil: de pie-fixture met `patternMatch` zonder `pattern` verliest ook zijn regels,
  maar de bron scoort zonder `pattern` zelf ook niet.
- Grens: 4 pie-fixtures met `integerDivide`, `gcd` of template-tellers zijn alleen strikt vergeleken (daar
  gelijk), omdat "soepel" die bewerkingen zelf breekt.

## Het CAT-voorbeeld (`examples-qti2/qtiv2p2-examples/CAT`, CitoCat en EchoAdapt)

Webbuild in Chromium, met een tijdelijk playwright-script (niet in de repo): openen, rapport, elk van de 12
documenten, de meldingen, preview van de toets en opslaan.

| Wat | CitoCat | EchoAdapt |
|---|---|---|
| Openen | 0,45 s, 11 items en 1 toets, titels CAT00–CAT99 | gelijk |
| Items openen | alle 11 "No problems" | gelijk |
| Waarschuwingen | 16: de items in de bron hebben bijna allemaal dezelfde identifier; elk geval staat bij de toets en bij het item | gelijk |
| *Give each question the identifier of its reference* | 16 naar "No problems" | gelijk |
| Opslaan | zelfde bestanden als de bron, 13 documenten XSD-geldig, CAT-bestanden byte-gelijk | gelijk |
| Adaptieve selectie | omgezet naar `qti-adaptive-selection` | blijft in de tijdelijke namespace `ais_v1p0p0` in `qti-selection` |
| Preview van de toets | zegt dat de adaptieve selectie niet wordt nagebootst | **speelt Section 2 als gewone selectie van 1 vraag, zonder die melding** (klein; eigenaar test-preview) |

De punten 8 (titels) en 12 (*Open item*) uit de import-doorloop zijn hiermee ook op CAT opgelost. De scoring van
de CAT-items is niet apart vergeleken.
