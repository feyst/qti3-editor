# Variant C (stap 6) — kaart: waar zit elk element en attribuut van template-items

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron voor volledigheid:
[../spec-brief.md](../spec-brief.md).

## Leeswijzer

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Het vel** | midden | toont altijd een echte trekking. Een waarde die varieert staat in de tekst als getal met een stippellijn en zijn naam in klein (`7 b`). |
| **Make it vary** | werkbalk, `Ctrl+Alt+V` | maakt van het geselecteerde getal (of woord) een waarde: naam, soort en bereik worden geraden uit wat er stond; wat er stond blijft trekking 1, "your own example" |
| **De zin van een waarde** | popover onder de alinea (`Enter` op de waarde) | "[a] is [a random whole number] from [2] to [9]." en "Here it is shown [with 2 decimals]." |
| **De zin van het antwoord** | onder het antwoordvak | "The correct answer is [=a*b] → 28 in this draw." |
| **Draws** | dock onder het vel | de waarden als kolommen (met hun formule), de trekkingen als rijen; daarboven de voorwaarden ("Only use draws where [a] [is not equal to] [b]"), *Draw again* (`F9`) en *+ Draw*; per rij *keep* |
| **Scoring › Rules** | weergave *Scoring* (werkmap van ADR 0034) | groep *Before the question* (template processing) vóór de scoring, in de formulenotatie van de werkmap, met één kolom per trekking |
| **Try it** | werkbalk, `Ctrl+Shift+F2` | de trekking waarop je staat als leerling, met de score |
| **Properties** | rechts | het volledige formulier van de gekozen waarde, de afgedrukte plek, de vraag of het tekstblok |

Alle trekkingen en scores komen uit de engine van `packages/qti-model` (`runTemplateProcessing`,
`createItemSession`), uitgevoerd op de XML die de editor schrijft.

## 1. Templatedeclaraties (spec-brief §1)

| Spec | Waar |
|---|---|
| `qti-template-declaration` | ontstaat met *Make it vary*; alle waarden staan als kolomkop in *Draws* (klik of Enter = Properties) |
| `identifier` (DECL-01) | de naam in de zin; hernoemen werkt door in formules, voorwaarden en de tekst; een bestaande of gereserveerde naam wordt geweigerd |
| `base-type`, `cardinality` | volgen uit de soort en de formule; Properties › *In the file* toont ze. Een lijst is `multiple` binnen `qti-random`; de waarde zelf is `single`. |
| `qti-default-value` | Properties › *Starting value*, met de uitleg wanneer hij geldt (geen trekking past; overschreven vanuit een toets) |
| `math-variable` | Properties › *Also fill it in inside formulas on the page (MathML)* |
| `param-variable` | Properties › *Pass it to embedded objects (rare)* (ADR 0014: niet in het gewone pad) |
| Zonder default blijft de waarde NULL (ADR 0021) | hulptekst bij *Starting value*; de trekkingstabel toont "–" |

## 2. Template processing (spec-brief §2)

| Spec | Waar in gewone taal | In de werkmap (Rules) |
|---|---|---|
| `qti-set-template-value` | de zin van de waarde: soort *a random whole number* / *a random number with decimals* / *one of a list* / *worked out from other values* / *always the same* | **Set a** · `RANDBETWEEN(2, 9)` |
| – `qti-random-integer` (`min`, `max`, `step`) | *from [2] to [9]*; Properties › *In steps of* | `RANDBETWEEN(min, max, step)` |
| – `qti-random-float` (`min`, `max`) | idem | `RANDFLOAT(min, max)` |
| – `qti-random` over `qti-multiple` | *one of a list: [2; 4; 6]* | `RANDOMOF(2, 4, 6)` |
| – elke andere expressie | *worked out from other values: = [formule]* | de formule |
| – variabele in een attribuut (TPL-02) | *from* en *to* nemen een getal of de naam van een andere waarde | idem |
| `qti-set-correct-response` | de zin onder het antwoordvak: `=` en een formule; Properties › *Correct answer* | **Correct answer of RESPONSE** · `a * b` |
| `qti-set-default-value` (respons) | Properties van de vraag › *Filled in beforehand*: `=` en een formule | **Start value of RESPONSE** |
| `qti-set-default-value` (outcome) | — | Variables-tab van de werkmap (ADR 0034): *Starts at* neemt een formule |
| `qti-template-constraint` | *Draws › Only draws where…*: "[a] [is not equal to] [b]", of *fits the formula* `= a + b < 20` | **Only if** · `a <> b` |
| – 100 pogingen (ADR 0014) | kolom *Tries* per trekking; "none fits" in de rij; waarschuwing in Problems met wat de leerling dan krijgt | kolom per trekking: "yes, try 3" / "never" |
| `qti-template-condition`, `qti-template-if` | ontstaat bij "alleen in sommige trekkingen" (§3) | **If** · `MOD(a, 2) = 0` met **Set SHOW_…** eronder |
| `qti-template-else-if`, `qti-template-else` | — | regelsoorten *Otherwise, if* en *Otherwise* van de werkmap (ADR 0034) |
| `qti-exit-template` | — | regelsoort *Stop making values* van de werkmap |
| Volgorde | een waarde kan alleen waarden gebruiken die erboven staan; de foutmelding zegt dat | de volgorde van de rijen; verplaatsen in de werkmap |
| Typen passen exact (TPL-01) | het antwoordvak volgt het soort van de formule (geheel getal of met decimalen) en zegt dat; een formule die ja/nee geeft wordt geweigerd | fout in Problems |
| Toetsexpressies niet (EXPR-02) | niet in de formulelijst | uitgeschakeld (ADR 0034) |

Formules: de notatie van de werkmap (`+ - * /`, `= <> < <= > >=`, `AND OR NOT`, `MOD DIV ROUND
TRUNC ROUNDTO TOFLOAT MIN MAX ABS POWER`, `RANDBETWEEN RANDFLOAT RANDOMOF`, `#naam`, `"tekst"`).
De volledige taal van stap 4 is er via de formulebalk en *Insert function* van de werkmap.

## 3. Templatewaarden in de inhoud (spec-brief §3)

| Spec | Waar |
|---|---|
| `qti-printed-variable` `identifier` | de waarde in de tekst (*Make it vary*) |
| – `format` | in de zin: *Here it is shown [with 2 decimals]*; Properties › *Decimals* en *Own format* (`%.2f`, `%d`, `%e`, …) |
| – `base` | Properties › *Number base* (getal of naam van een waarde) |
| – `index` | Properties › *Which one of a list* |
| – `power-form` | Properties › *Write large numbers as × 10ⁿ* |
| – `field` | Properties › *Field of a record* |
| – `delimiter` | Properties › *Between the values of a list* |
| – `mapping-indicator` | Properties › *Between name and value of a field* |
| – PV-01 (geen respons) | alleen waarden en uitkomsten zijn te kiezen |
| `template-identifier` + `show-hide` op `qti-simple-choice` | sleutelknop op de rij van het antwoord: *Only in some draws…* → de zin "Show this answer [only when / except when] [a] [is even]" |
| – op `qti-simple-associable-choice`, `qti-inline-choice`, `qti-gap-text`, `qti-gap-img`, `qti-gap`, `qti-hottext`, `qti-hotspot-choice`, `qti-associable-hotspot` | dezelfde knop in het rijmenu van die keuzes (3a/3b); Properties noemt de lijst. Een verborgen hottext blijft als gewone tekst staan; die hulptekst hoort er in de bouw bij (niet in het prototype). |
| – SHOW-01 (alleen een identifier-variabele) | de editor maakt per element een verborgen waarde `SHOW_<id>` (identifier) en de regel `If voorwaarde: SHOW_<id> := #<id>`; de auteur ziet alleen de voorwaarde |
| `qti-template-block` (`template-identifier`, `identifier`, `show-hide`) | werkbalk › *Text for some draws*: een blok met dezelfde zin erboven |
| `qti-template-inline` | hetzelfde binnen een regel tekst (via het vlak, ADR 0019); niet in het prototype |
| – binnen een rubric block | zelfde blok in de aanwijzing voor de beoordelaar |
| – geen interacties erin (SHOW-02) | het vlak biedt ze daar niet aan; Properties zegt het |
| `qti-template-variable` in een PCI | Properties van de PCI (3c); Properties van de waarde verwijst ernaar |
| `qti-template-default` (stap 8) | Properties van de waarde en van het item verwijzen naar de toets |
| Vast `qti-correct-response` in een variërende vraag | waarschuwing: "The correct answer … is 28 in every draw, while the numbers in the text change. Type = and a formula." |

## 4. Voorbeeldweergave (brief punt 5)

| Wat | Waar |
|---|---|
| Meerdere trekkingen naast elkaar | *Draws*: vijf rijen (meer met *+ Draw*), per rij de waarden, het juiste antwoord, wat alleen nu verschijnt en het aantal pogingen |
| Een trekking bekijken | `↑` `↓` in de tabel: het vel toont die trekking, en de waarden worden gezegd |
| Draw again | knop en `F9`: alle niet-bewaarde trekkingen opnieuw |
| Lock values | *keep* per rij (`Spatie`); het eigen voorbeeld is vanzelf bewaard |
| Seed | per trekking opgeslagen bij het item in de editor, niet in de QTI (ADR 0014); zelfde seed = zelfde trekking |
| Try it per trekking | het vel als leerling met de waarden van die trekking; de item-sessie geeft de score; *Start again* houdt dezelfde waarden (ADR 0033) |
| Per regel wat er gebeurt | Scoring › Rules: één kolom per trekking |

## 5. Grenzen (brief punt 6)

| Wat | Waar |
|---|---|
| Template-defaults en variable-mapping op toetsniveau | stap 8; genoemd in Properties van het item en van de waarde |
| Templatewaarden in een PCI | stap 3c; verwijzing in Properties |
| Clones met een eigen identifier | Properties van het item › *Copies* |

## Regels: voorkomen of tonen

| Regel | Voorkomen | In Problems |
|---|---|---|
| DECL-01 | naamveld weigert | — |
| TPL-01 | het antwoordvak volgt het soort van de formule | fout als ze toch verschillen |
| TPL-02 | *from*/*to*/*step* nemen een getal of een bestaande waarde | — |
| EXPR-01 | een formule die niet klopt wordt geweigerd met de reden; de oude blijft | fout "draft" als een gebruikte waarde verdwijnt |
| RP-03 (voorwaarde = ja/nee) | een formule die geen ja/nee geeft wordt geweigerd, met een voorbeeld | fout |
| SHOW-01 | de editor maakt de identifier-waarde | — |
| SHOW-02 | geen interacties in tekst voor sommige trekkingen | — |
| PV-01 | alleen waarden en uitkomsten | — |
| ADR 0014 (100 pogingen) | — | waarschuwing met het aantal trekkingen waar niets past |
| Ongebruikte waarde · eind vóór begin | — | hint · fout |
