# Variant C (stap 6) — rationale: "Schrijf één voorbeeld, laat het daarna variëren"

Prototype: [index.html](index.html) · Kaart: [kaart.md](kaart.md) · Bron en tests:
[bron/](bron/README.md).

## De richting in drie zinnen

De docent schrijft de vraag met echte getallen ("7 rijen van 4 potloden"), selecteert een getal en
kiest *Make it vary*: het getal krijgt een naam en een bereik, en wat er stond blijft bewaard als
trekking 1, het eigen voorbeeld. Het vel toont daarna altijd een echte trekking, nooit `{a}`; het
juiste antwoord is `=a*b`, getypt zoals in een rekenblad, met de uitkomst van deze trekking
ernaast. Onder het vel staat de trekkingstabel: de waarden als kolommen met hun formule, de
trekkingen als rijen, erboven de voorwaarden; elke rij komt uit de echte engine en is op het vel
te zetten, te bewaren en te proberen.

## Voor wie, en waarom zo

**Een docent begint met een concrete som, niet met een variabele.** De gebruikelijke weg
(variabelen declareren, regels schrijven, plaatshouders in de tekst zetten) vraagt drie abstracties
voordat er iets te zien is. Hier is de eerste stap wat de docent al deed: de vraag opschrijven.
Variëren is één handeling op een getal dat er al staat, en de editor raadt de rest: `4` wordt een
geheel getal van 2 tot 9, `0.35` een getal met decimalen dat met twee decimalen wordt afgedrukt
(zoals getypt), een woord wordt een lijst.

**Altijd een echte trekking.** Tekst met plaatshouders lees je niet als leerling; je ziet niet dat
"1 rijen" lelijk is, of dat 9 × 9 te moeilijk is. Het eigen voorbeeld blijft trekking 1: de editor
zoekt de trekking van de engine die precies die getallen geeft en bewaart hem. Verandert een
voorwaarde zodat het voorbeeld niet meer kan, dan wordt dat gezegd.

**De tabel maakt de constraint zichtbaar.** "Only draws where a is not equal to b" is een zin
boven de tabel; de kolom *Tries* laat zien hoe vaak de engine opnieuw moest trekken. Een
onmogelijke voorwaarde staat er direct: "none fits" in elke rij, en Problems zegt wat een leerling
dan krijgt (ADR 0014). Kolommen zijn waarden, rijen zijn trekkingen: het is een rekenblad, en zo
ziet de werkmap van ADR 0034 er ook uit.

**Eén regel-editor.** De gewone taal schrijft template processing; de werkmap toont die regels in
de groep *Before the question*, in dezelfde formulenotatie (`RANDBETWEEN(2, 9)`, `a <> b`), met
een kolom per trekking in plaats van per voorbeeldleerling. Wat de gewone taal niet kan (else-if,
exit, elke expressie) is daar met dezelfde middelen te maken. Er is geen tweede editor.

**"Alleen als a even is" zonder identifier.** QTI kan alleen op een identifier-variabele tonen of
verbergen. De docent kiest op het antwoord *Only in some draws…* en vult een zin in; de editor
maakt de verborgen waarde, de regel en de attributen. De tabel zegt per trekking wat "alleen nu"
verschijnt.

**De engine is de enige rekenaar.** Elke trekking is `runTemplateProcessing` op de XML die de
editor schrijft, met een seed per trekking; Try it is `createItemSession` met de waarden van die
trekking. Het prototype heeft geen eigen evaluator. Twee dingen doet het zelf: het opmaken van een
afgedrukte waarde (`format`, `base`, …: dat is werk van de player en de engine heeft er geen
functie voor) en het aflezen of een `SHOW_`-waarde gelijk is aan de identifier.

**Zes paden in 68 toetsaanslagen** plus de pijltjes om twee getallen en een prijs te selecteren.

## Voorstellen voor de ADR

1. **Verborgen waarden voor zichtbaarheid:** per element één templatevariabele `SHOW_<id>`
   (identifier, single), gezet door `qti-template-condition`; het element krijgt
   `template-identifier="SHOW_<id>"` en `show-hide`. Herkenbaar bij openen; de auteur ziet ze niet
   in de tabel (wel in de werkmap).
2. **Vergelijken in formules:** `=` wordt `qti-match`, behalve als een kant een getal met
   decimalen is: dan `qti-equal` (EXPR-03), met `qti-integer-to-float` om de andere kant.
3. **Het eigen voorbeeld en bewaarde trekkingen** zijn seeds in de editor-opslag van het item,
   niet in de QTI (ADR 0014 punt "willekeur in preview").
4. **Het soort van het antwoordvak volgt de formule** van het juiste antwoord (TPL-01), met een
   melding; de scoringsregel wordt `qti-equal` bij decimalen.

## Wat het opoffert

- **Raden kan misgaan.** `4` wordt 2–9; wie 1–100 wil, past het aan in de zin die meteen opengaat.
  Het is één extra veld, maar het is een aanname.
- **De waarde zit vast aan een plek in de tekst.** Een hulpwaarde die nergens wordt afgedrukt
  (alleen in een formule) maak je door een getal te laten variëren en het daarna uit de tekst te
  halen, of in de werkmap. Een knop "nieuwe waarde zonder plek" ontbreekt.
- **Formules typen.** `=a*b` is voor wie een rekenblad kent vanzelfsprekend, voor anderen niet.
  De foutmeldingen zijn in gewone woorden, maar er is in dit scherm geen kiezer zoals in de
  werkmap.
- **De tabel wordt breed** bij veel waarden; de formule in de kolomkop wordt dan afgekapt. Niet
  uitgewerkt.
- **Het eigen voorbeeld bestaat alleen voor gehele getallen en lijsten.** Voor een getal met
  decimalen is er geen trekking die precies 0,35 geeft.

## Bewust niet gedaan

- De Rules-tab is alleen-lezen; regels bewerken, else-if, else en exit-template zijn ADR 0034.
- `qti-template-inline`, template-attributen op andere keuzes dan `qti-simple-choice`, waarden in
  MathML en in een PCI staan in de kaart, niet in het prototype.
- Het openen van bestaande template-items (herkennen van de vorm) is niet uitgewerkt.
- Eén undo-niveau; geen verplaatsen van waarden (de volgorde is die van het maken).

## QTI-spec-paragrafen

`info§2.7` (item templates), `info§5.151` (template declaration), `info§5.156`, `§6.50` (template
processing en regels), `info§5.150` (constraint), `info§5.145`, `§5.155` (template block/inline),
`info§7.30` (printed variable), `info§5.132.3` (template-identifier op keuzes), `info§2.3.3`
(MathML). ADR 0014, 0021, 0029, 0033, 0034. Regels: TPL-01, TPL-02, SHOW-01, SHOW-02, PV-01,
RP-03, EXPR-01, EXPR-02, EXPR-03, DECL-01.

## Hoe getest

- `bron/test-paths.mjs`: de zes paden met alleen het toetsenbord, in Chromium en WebKit; de focus
  valt nooit op `body`. Met de engine nagerekend: alle trekkingen 2–9 met het juiste antwoord
  a × b; 300 trekkingen met a ≠ b waarvan er 38 een tweede poging nodig hadden; de conditionele
  keuze verschijnt precies als a even is; de sessie geeft 1 van 1 bij het juiste product en 0 bij
  één ernaast, met dezelfde waarden na *Start again*.
- `bron/test-extra.mjs`: alle soorten waarden, formulefouten, hernoemen, een onmogelijke
  voorwaarde (de engine stopt na 100 pogingen), een voorwaarde als formule, tekst voor sommige
  trekkingen met `hide`, elke instelling van een afgedrukte waarde, een startwaarde per formule,
  de Rules-tab. axe-core 4.14 op 11 toestanden per engine: geen overtredingen.
- XML: 10 bestanden (5 toestanden × 2 engines) geldig met `spec/tools/validate.mjs` en
  `spec/tools/validate-xerces.mjs`. De validators vonden tijdens het bouwen een ontbrekend
  `identifier` op `qti-template-block`; dat is hersteld.
- Niet getest: een echte schermlezer; MathML met `math-variable`.
