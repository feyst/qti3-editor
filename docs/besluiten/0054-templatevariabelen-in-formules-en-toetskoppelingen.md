# 0054 — Templatevariabelen in formules en objecten, koppelingen op de item-ref, groepen in de toetsscore

Datum: 2026-12-11 · Status: besloten (lead, 2026-12-11); aanvulling 2026-12-11 (fragment als groep)

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Spec-analist vond in de dekkingsmatrix (main abc1503) UI-gaten zonder ontwerpbesluit. Dit besluit
behandelt drie groepen:
- **Groep 11:** `qti-template-declaration/@param-variable` en `@math-variable`.
- **Groep 23:** `qti-template-default` en `qti-variable-mapping` op `qti-assessment-item-ref`.
- **Groep 24:** `qti-outcome-processing-fragment`.

De groepnummers komen uit `scratchpad/spec-analist/ui-gaten.md`.

Er bestond al meer ontwerp dan de lijst aangaf:
- De kaart van de scoring-editor (ADR 0034, `docs/ontwerpen/04-scoring/definitief/kaart.md`, regel
  56) zet beide vinkjes bij een templatewaarde in Variables. ADR 0014 nr. 6 zegt over
  param-variable: "Instelbaar, niet in het gewone pad".
- De kaart van de gekozen toetsvariant A (ADR 0046, `08-toets-samensteller/variant-a/kaart.md` §7)
  heeft **Variable names…** en **Template values…** in Properties van een item in de toets.
- ADR 0046 bp 5 zegt dat het outcome-processing-fragment bewerkbaar wordt "zoals in stap 4 (groep
  met een naam)". De kaart van A had nog een vergrendelde rij.

Dit besluit maakt die ontwerpen af. Het legt vast wat de auteur ziet, wat de editor schrijft en wat
hij nooit zelf doet. Groep 11 hoort op de Variables-tab van de scoring-editor (ADR 0034 §4), waar ook
de conversietabel en de record-velden staan.

### Wat de spec zegt
- **param-variable** (info§5.151.4, boolean, default false): "whether or not the template variable's
  value should be substituted for object parameter values that match its name". De vervanging
  staat bij `param/@value` (info§7.29.2), met de omzetting per base-type: numeriek via "%i"/"%G",
  boolean als "true"/"false", file niet.
- **math-variable** (info§5.151.5, boolean, default false): "all instances of 'mi' and 'ci' that
  match the name of the template variable must be replaced by 'mn' and 'cn' respectively"
  (info§2.3.3).
- **qti-template-default** (info§5.152, info§5.6.14, [0..*] op de item-ref): overschrijft de
  beginwaarde van een templatevariabele van het item met een expressie op toetsniveau.
  - Het tijdstip hangt af van de navigatie. In linear wordt de expressie vlak voor de eerste poging
    geëvalueerd, na de pre-conditions en vóór de template processing van het item. In nonlinear
    gebeurt het bij de start van het test part.
  - "Care needs to be taken to ensure that values of response variables are not used before they
    have been submitted".
- **qti-variable-mapping** (info§7.48, info§5.6.12, [0..*]): een outcome `source-identifier` van
  het item telt in de outcome processing als `target-identifier`.
- **qti-outcome-processing-fragment** (info§5.103): "a simple group of outcomeRules which are
  grouped together in order to allow them to be managed as a separate resource. It should not be
  used for any other purpose."

## Besluit

### 1. param-variable en math-variable: twee vinkjes bij een templatewaarde, nooit automatisch
**Plek.** Scoring › Variables. Een variabele van het soort *Template value* krijgt onder *Starts
at* een blok **Fill in the value**. Het blok is ingeklapt (ADR 0014 nr. 6: niet in het gewone pad)
en heeft twee vinkjes:
- ☐ **In formulas**, voor `math-variable="true"`. Hint: "Where a formula has the letter «a», the
  student sees the drawn number."
- ☐ **In object settings**, voor `param-variable="true"`. Hint: "Where an embedded object has a
  setting whose value is «a», it gets the drawn value."

Bij elk vinkje telt de editor de plekken op het vel waar de naam staat:
- in MathML: `mi` of `ci` met precies die tekst;
- in een `param`: `value` gelijk aan de naam.

Het blok zegt bijvoorbeeld: "In 2 formulas on the page" of "No formula on the page has «a»". Klikken
op de telling selecteert de eerste plek op het vel, net als *Go to the page* bij Points.

**Waarom de editor het niet automatisch zet** (spec-analist stelde dat voor). Met het vinkje geldt
de vervanging voor *elke* `mi` met die naam in het hele item. In een meetkundevraag is «A» vaak
een hoekpunt in een formule. Een templatevariabele A zou die letter dan stil vervangen door een
getal.

Daarom doet de editor een voorstel en neemt niet zelf het besluit:
- Maakt *Insert › Variable* (Ctrl+F9, ADR 0045) of *omzetten* (ADR 0045 herstelpunt 1) een variabele
  in een formule, dan zet die handeling het vinkje wel. De auteur heeft de plek dan zelf gekozen; dat
  is één handeling en één undo-stap.
- Wordt het vinkje gezet terwijl dezelfde naam ook als gewone letter in een *andere* formule
  staat, dan noemt het blok die: "Also replaces «A» in formula 3." Dat is een melding naast het
  vinkje, geen validatieregel.

**Op het vel.** Een `mi`/`ci` die vervangen wordt, krijgt een stippellijn met de variabelenaam in
de tooltip. Dat stond al in de kaart van stap 2, regel 106. In Draws (ADR 0045) en de preview
(ADR 0052) staat de getrokken waarde als `mn`/`cn`. Een `param` toont de getrokken waarde in de
samenvatting van het object, met de omzetting van info§7.29.2.

**Wat hier niet onder valt.**
- Het bewerken van `param` zelf (spec-analist groep 29: lezen en bewaren).
- `printed-variable`, die zijn eigen opmaak heeft (ADR 0035).

### 2. Variable names… en Template values… op een item in de toets (variant A, kaart §7)
**Plek.** Toets › Outline › Properties van een item › blok *Item*. Daar staan twee knoppen met
een samenvatting ernaast:
- **Variable names…**, met als samenvatting bijvoorbeeld "SCORE counts as SCORE_A".
- **Template values…**, met als samenvatting bijvoorbeeld "«n» from the test".

Zonder koppelingen staat er "None". In de Outline krijgt het item een klein merkteken (⇄) met
dezelfde samenvatting als toegankelijke naam.

**Variable names…** is een dialoog met een tabel. Per rij staan:
- *In the item*: een keuzelijst met de outcome-declaraties van het item, met hun type;
- *In the test*: een identifier, met voorstellen uit de outcomes van de toets en de namen die andere
  items al gebruiken.

Verder:
- **Add**, **Remove** en een zin per rij, bijvoorbeeld "The test reads SCORE of this question as
  SCORE_A."
- Wat er niet geschreven wordt, met de reden naast het veld (zoals bij de Variables-tab):
  - een bron die niet in het item staat (TEST-07);
  - een doel dat geen geldige identifier is;
  - dezelfde bron twee keer.
- Een melding, geen blokkade: het doel is ook de naam van een *andere* outcome van hetzelfde item.
  Dan leest TESTVARIABLES die naam dubbel.
- Er staat één zin over het gevolg: "Sums over the test (TESTVARIABLES) use the new name for this
  question."

**Template values…** is een dialoog met een tabel. Per rij staan:
- *Variable*: een keuzelijst met de templatedeclaraties van het item, met hun type;
- *Value*: een formule in de notatie van stap 4, met "Reads as" en dezelfde typecheck tegen het type
  van de templatevariabele.

In de formule mogen staan:
- outcomes van de toets;
- variabelen van andere items in de vorm `ITEM.VAR`;
- de functies van groep F (EXPR-02).

Onder de tabel staat één zin over het tijdstip, afgeleid van de navigatie van het part:
- linear: "Worked out just before the question starts, after its pre-conditions."
- nonlinear: "Worked out when the part starts: answers given in this part are not there yet."

Een melding, geen blokkade, als de formule leest:
- een response van een item dat in dat part pas ná dit item komt (linear);
- een response uit hetzelfde part (nonlinear).

Die waarde is dan nog leeg (NULL). Dat is de "care needs to be taken" van info§5.152.

**Try the test** (ADR 0046 bp 1) gebruikt `createTestSession`, dat beide al uitvoert. Wat er niet
nieuw is:
- Draws van het item zelf toont de beginwaarde uit het item. Een regel zegt dat de toets hem
  overschrijft: "In the test «n» starts from a formula (Template values…)."
- Hernoemen past `source-identifier` en `template-identifier` al aan (`qti-model/rename.ts`).

### 3. Outcome-processing-fragment: Group of rules, zoals in het item
**Blad Rules van de toets, na *Edit rules myself…*.** Daar komt dezelfde groep als op Rules van de
scoring-editor (ADR 0034, `scoring.md` §3 en regel 358):
- *Insert › Group of rules*;
- de naam in het naamvak, bewaard als `<!--qte-label: … -->` als eerste kind;
- inklappen;
- Alt+Shift+→ en ← om rijen in en uit de groep te zetten.

Het model doet dit al: `ownRules.ts` leest en schrijft `frag` via de scoring-lezer. De vergrendelde
sectiescores van ADR 0037 §2 mogen niet in een groep. Een groep die een vergrendelde regel zou
bevatten, wordt geweigerd met de bestaande melding "locked".

**Over "should not be used for any other purpose".** De spec bedoelt het fragment voor regels die
als aparte resource worden beheerd. Dat is het `xi:include`-pad van ADR 0019, aanvulling
2026-12-05 (*Insert › Shared fragment*): dat blijft de plek om een fragment uit het pakket op te
nemen, ook in de toets.

Een groep met een naam *in* de outcome processing gebruikt het fragment ook om regels bij elkaar te
houden. Zo deed ADR 0034 het al in het item, en een groep uit een gelezen bestand moet hoe dan ook
als groep getoond worden. Toets en item doen het dus hetzelfde.

Of een nieuwe groep zonder `xi:include` binnen de bedoeling van de spec valt, is beantwoord in de
aanvulling hieronder.

## Gevolgen
- **Bouw, Variables (frontend):**
  - het blok *Fill in the value* bij een templatewaarde;
  - de telling van de plekken en het vinkje vanuit Ctrl+F9 en omzetten;
  - de stippellijn op `mi`/`ci`.
  - Model: `writeDeclaration` schrijft beide al (`packages/editor/src/scoring/outcomes.ts`).
- **Bouw, preview en Draws:**
  - mi/ci → mn/cn vervangen voor math-variable (info§2.3.3);
  - param-waarden vervangen (info§7.29.2).
  - De preview doet dat nu niet. Als de Citolab-player het niet doet, zegt de preview "not
    simulated" (ADR 0015).
- **Bouw, toets (frontend):**
  - de twee dialogen en het merkteken in de Outline;
  - model-functies in `packages/editor/src/test-outline` om `qti-variable-mapping` en
    `qti-template-default` te schrijven, in XSD-volgorde: `qti-variable-mapping` vóór `qti-weight`, `qti-template-default` erna;
  - *Insert › Group of rules* op het blad Rules.
- **Matrix (spec-analist):**
  - groep 11, 23 en 24 gaan naar **B** met dit ADR;
  - `uiLocation` volgt bij de bouw.
  - In ui-gaten.md staat "info§5.150"; dat moet info§5.151 zijn.
- **Tests:**
  - spec-gedragstests met de paragrafen hierboven;
  - XSD-geldigheid van een toets met mapping en template-default;
  - `createTestSession` met een template-default in linear en in nonlinear (tijdstip, info§5.152).

## Aanvulling 2026-12-11: een fragment als groep is een bewuste afwijking van de best practice

### Vraag
*Group of rules* schrijft een `qti-response-processing-fragment` (ADR 0034, in het item) of een
`qti-outcome-processing-fragment` (§3 hierboven, in de toets) inline in de processing, met de naam
als `<!--qte-label: … -->`. De spec zegt over beide: "an outcomeProcessingFragment [responseProcessingFragment]
is a simple group of outcomeRules [responseRules] which are grouped together in order to allow them
to be managed as a separate resource. **It should not be used for any other purpose.**" (info§5.103,
info§5.118; ook in de rijen info§6.32.2 en §6.39.3). Mag een inline fragment dat alleen groepeert?

### Antwoord (spec-analist)
- **Conformiteit:** ja.
  - Het voorwoord van het informatiemodel koppelt RFC 2119 aan de woorden in hoofdletters. Over SHOULD
    zegt het: "constitute a best practice; ignoring a best practice does not violate conformance".
  - Hier staat het zelfs in kleine letters. Het is hooguit een best practice en geen eis.
- **XSD:** beide fragmenten zijn een gewone keuze binnen de regels, op elke plek waar een regel mag
  staan, ook genest. Inline is dus geldig.
- **Uitvoering:** de regels van een fragment worden in volgorde uitgevoerd (info§5.103.1). Inline of
  als aparte resource maakt voor de uitkomst geen verschil. Een engine moet fragmenten toch al
  verwerken (info§5.118).

### Besluit
Voor beide fragmenten, in item en toets:
- **Gelezen fragmenten** blijven staan zoals ze zijn.
- **Nieuwe groepen** worden een inline fragment met de label-comment als eerste kind.
- **Een gedeeld fragment** uit het pakket blijft `xi:include` (ADR 0019, aanvulling 2026-12-05). Dat
  is het gebruik dat de spec bedoelt.

Dit is een **bewuste afwijking van de best practice** van info§5.103 en §5.118. De reden: de groep
moet een round trip overleven, ook door andere tools.
- Alleen een label-comment met losse regels kan dat niet. Daaraan is het einde van de groep niet te
  zien, en andere tools gooien comments vaak weg.
- Een fragment houdt de regels bij elkaar, ook als de naam verloren gaat.

### Gevolgen
- **Matrix:** de rijen van beide fragmenten krijgen in de design-noot een verwijzing naar deze
  aanvulling.
- **Help-tekst:** de help van *Group of rules* zegt niets over "resource". De afwijking staat alleen
  hier en in de matrix.
- **Tests:** geen nieuwe gedragsregel. De bestaande round trip van een groep (ADR 0034) geldt ook voor
  de toets: een `qti-outcome-processing-fragment` met label, XSD-geldig, en dezelfde uitkomst als
  zonder fragment (info§5.103.1).

