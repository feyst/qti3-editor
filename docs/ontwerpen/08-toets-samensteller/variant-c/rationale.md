# Variant C (stap 8) — rationale: "Het draaiboek"

Prototype: [index.html](index.html) · Kaart: [kaart.md](kaart.md) · Bron en tests:
[bron/](bron/README.md).

## De richting in drie zinnen

De toets is één tabel: de rijen zijn parts, secties en vragen, de kolommen zijn de regels (kiezen,
volgorde, tijd, pogingen, gewicht, pad), zodat je per regel van boven naar beneden leest welk
niveau hem bepaalt en een geërfde waarde ziet staan met een pijl naar waar ze vandaan komt.
Rechts staat per gesimuleerde afname een kolom: welke vraag die leerling als hoeveelste krijgt,
wat niet gekozen of overgeslagen is en door welke regel, en onderaan de toetsscore. Vertakkingen
en de toetsscore zijn zinnen met velden ("After this, if the score of Section A is less than 3:
skip Section B"); de formules staan eronder in de werkmap van stap 4.

## Voor wie, en waarom zo

**"Welk niveau bepaalt wat" is een kolomvraag.** In een boom met een eigenschappenpaneel zie je de
regels van één knoop tegelijk; of sectie A twee pogingen krijgt van zichzelf of van de part weet
je pas na drie klikken. Hier staat *Tries* als kolom: de 2 op Section A is ingevuld, de 2 op haar
vragen is cursief met `↑ from Section A`, de 1 op de vragen van B is `↑ the default`. Eén vraag
die zelf 1 zegt valt op. Hetzelfde geldt voor tijd, kiezen en volgorde.

**Het pad is geen diagram maar een uitkomst.** Een stroomschema van een toets met selectie en
vertakkingen wordt snel groot en zegt niet wat een leerling meemaakt. De afnamekolommen doen dat
wel: "4 · 1", "not picked", "skipped by the rule on Section A". Twee afnames naast elkaar (alles
goed, om en om goed) laten de vertakking zien zonder dat de docent de regel hoeft te lezen. Een
andere seed geeft een andere greep.

**De gewone gevallen zijn één handeling.** "Kies 3 van 5, gehusseld" is een getal en een
keuzelijst in de rij van de sectie. "Sla B over als A onder de 3 blijft" is *Path › After this,
if…*: de zin staat er al zo, met het doel in gewone taal ("skip Section B"); welk `target` daarbij
hoort rekent de editor uit. De toetsscore is een keuze tussen som en percentage; een bericht is
een zin.

**Schaal door inklappen.** Zestig vragen in zes secties zijn zes rijen met "10 questions" en per
afname "8 of 10". De regels staan op de sectierij, dus ingeklapt lees je de hele opzet.

**Word-toetsen voor structuur.** `Alt+Shift+↑/↓` verplaatst en `Alt+Shift+←/→` springt een niveau
in of uit, zoals in de overzichtsweergave van Word. Slepen kan ook.

**De engine rekent.** Elke vraag in een afname is een item-sessie van `packages/qti-model` (met
de effectieve `max-attempts`: de leerling "goed bij de tweede poging" scoort pas als het niveau
erboven twee pogingen geeft). Elke voorwaarde is `evaluateRuleCondition`, de toetsscore
`runOutcomeProcessing` met `createTestEnvironment`, de problemen `validate` en
`checkSerializable`. Zes paden in 84 toetsaanslagen.

## Bevindingen en voorstellen

1. **Toetsfuncties mogen niet in een padregel (EXPR-02).** Mijn eerste vorm voor "de score van
   sectie A" was `qti-test-variables` in de `qti-branch-rule`; het model wees dat af. De vorm is
   nu: de outcome-regels houden per gebruikte sectie een outcome `SCORE_<sectie>` bij
   (`SUM(TESTVARIABLES(SCORE, section: S1))`), en de padregel leest die met `qti-variable`.
   Outcome processing draait na elk antwoord, dus de waarde is actueel. **Voorstel voor de ADR:**
   deze hulp-outcomes zijn de standaardvorm; de editor maakt en ruimt ze op.
2. **Er is geen toets-sessie in het package.** Kiezen, husselen, pre-conditions en vertakken
   (ongeveer veertig regels, `simulate` in `bron/app.js`) doet het prototype zelf, met
   `seededRandom` van de engine. Dat hoort in `packages/qti-model` naast `createItemSession`,
   zodat editor, preview (stap 11) en conformance hetzelfde verloop geven. (model-dev)
3. **Het percentage telt over de afgenomen vragen.** `qti-outcome-maximum` ziet alleen vragen met
   een sessie; een leerling die sectie B overslaat krijgt 2 van 4 = 50%, niet 2 van 7. Dat is
   verdedigbaar, maar een docent verwacht misschien het andere. **Beslispunt:** het zo laten en
   het in de zin zeggen, of het maximum over alle gekozen vragen rekenen. (spec-analist)
4. **`EXIT_SECTION` op een sectie** lees ik als "verlaat de sectie waar deze in zit". De spec zegt
   niet uitdrukkelijk welke. (spec-analist)

## Wat het opoffert

- **De tabel is breed.** Zes regelkolommen plus afnames passen op een gewoon scherm met twee
  afnames; bij meer scrolt de tabel horizontaal (de kop blijft staan). Kolommen verbergen is niet
  uitgewerkt.
- **Niet elke regel is een kolom.** Zes van de zeven instellingen van item session control, min-time,
  categorieën en mappings staan in Properties; daar zie je de overerving per instelling, maar niet
  in één blik over de hele toets.
- **Padregels kennen alleen scores.** Een voorwaarde op iets anders (aantal goed, een categorie,
  tijd) is een formule in de werkmap; de zin kan die alleen tonen.
- **De afname is een model van een leerling**, geen echte: vijf vaste soorten. Zelf per vraag goed
  of fout kiezen kan niet.
- **Een grote verplaatsing met het toetsenbord kost veel aanslagen**; knippen en plakken van rijen
  ontbreekt.

## Bewust niet gedaan

- De Rules-tab is alleen-lezen; bewerken is ADR 0034. `qti-assessment-section-ref`, `xi:include`,
  de drie overige CAT-verwijzingen, `hide` en een bericht op een test part: alleen in de kaart.
- Companion materials op toetsniveau (ADR 0015) is genoemd, niet gebouwd.
- De vragen in het pakket zijn zestig gelijke proefvragen (één keuze, 1 punt); adaptieve of
  variërende vragen in een toets zijn niet gesimuleerd.
- Tijd wordt niet gesimuleerd. Eén undo-niveau.

## QTI-spec-paragrafen

`info§2.8`–`§2.10`, `§4.4` (assessment test), `§5.159` (test part), `§4.2` (section), `§5.6`
(item ref), `§5.129`, `§5.98`, `§5.3` (selection, ordering, adaptive selection), `§5.23` (branch
rule), `§7.40` (time limits), `§7.19` (item session control), `§7.50`, `§7.48`, `§5.152` (weight,
variable mapping, template default), `§5.102` (outcome processing), `§5.157`, `§5.160` (test
feedback, rubric). ADR 0015, 0021, 0029, 0033, 0034. Regels: TEST-01 t/m TEST-08, EXPR-02,
TPL-01, AUTH-08.

## Hoe getest

- `bron/test-paths.mjs`: de zes paden met alleen het toetsenbord, in Chromium en WebKit; de focus
  valt nooit op `body`. Met de engine nagerekend: 8 van 8; 3 van 5 gekozen; de vertakking (3 van 3
  gaat door, 2 van 3 slaat B over); 7 van 7 = 100% met het bericht tegenover 2 van 4 = 50% zonder;
  dezelfde seed geeft dezelfde afname.
- `bron/test-extra.mjs`: zestig vragen (44 afgenomen), verplaatsen, inspringen en slepen, TEST-03,
  TEST-01, TEST-06, TEST-04 en TPL-01 uit het model, pre-condition, pogingen per niveau, alle
  instellingen per niveau, tweede part, CAT-verwijzing. axe-core 4.14 op 9 toestanden per engine:
  geen overtredingen.
- XML: 8 bestanden (4 toestanden × 2 engines) geldig met `spec/tools/validate.mjs` en
  `spec/tools/validate-xerces.mjs`.
- Niet getest: een echte schermlezer op de treegrid; tijdslimieten in een afname.
