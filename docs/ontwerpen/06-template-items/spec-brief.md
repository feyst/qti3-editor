# Spec-brief ontwerpstap 6 — template-items

Spec-kant van de brief, door de `qti-spec-analist` (2026-11-26). Bron: ASI 3.0.1-XSD en
Information Model (`info`). Volledige lijst: `spec/coverage/templates.json` (18 elementen) plus de
template-attributen op keuzes in `interacties.json`. Regel-id's verwijzen naar
[validatieregels.md](../../validatieregels.md).

## Wat een template-item is

Een item is een template-item als het templatedeclaraties en template processing heeft
(`info§2.7#Main2p7`). Bij het begin van een sessie (of door een cloning engine vooraf) krijgen de
templatevariabelen een waarde, bijvoorbeeld willekeurige getallen. Die waarden worden gebruikt in
de tekst (printed variables, template-blocks), voor zichtbaarheid van keuzes, in formules
(MathML), in parameters van objecten en in de scoring. Een clone hoort een eigen identifier te
krijgen en de gebruikte waarden worden in de resultaten vastgelegd (`info§2.7`).

## 1. Templatedeclaraties
`qti-template-declaration` (`info§5.151#Data_TemplateDeclaration`): `identifier`!,
`cardinality`!, `base-type` (behalve record), `param-variable` (false), `math-variable` (false),
optioneel `qti-default-value`.

- `math-variable="true"`: in MathML worden `mi`/`ci` met de naam van de variabele vervangen door
  `mn`/`cn` met de waarde (`info§2.3.3#MathML`). Dit is de **enige** manier om templatewaarden in
  formules te krijgen: `qti-printed-variable` kan niet in MathML.
- `param-variable="true"`: waarden van `param`-elementen van een `object` met dezelfde naam
  worden vervangen (`info§5.151.4`).
- Templatevariabelen krijgen alleen een waarde in template processing (en via `qti-template-default`
  vanuit een toets); response processing kan ze lezen, niet zetten.
- Dezelfde naamruimte als alle andere variabelen (DECL-01).

## 2. Template processing
`qti-template-processing` (`info§5.156#Data_TemplateProcessing`) bevat een of meer regels. Het
werkt als response processing, met eigen regels (`info§6.50#Abstract_TemplateRuleGroup`):

| Regel | Wat | Doel |
|---|---|---|
| `qti-set-template-value` | `identifier`! + expressie | een templatevariabele |
| `qti-set-correct-response` | `identifier`! + expressie | het juiste antwoord van een **responsevariabele** |
| `qti-set-default-value` | `identifier`! + expressie | de default van een **response- of outcomevariabele** |
| `qti-template-condition` | `qti-template-if` (expressie + regels), `qti-template-else-if*`, `qti-template-else?` | voorwaardelijk |
| `qti-template-constraint` | één boolean-expressie | voorwaarde waaraan de waarden moeten voldoen |
| `qti-exit-template` | — | stopt template processing direct |

Expressies: de volledige taal uit stap 4 (§4), met als belangrijkste hier `qti-random-integer`,
`qti-random-float` en `qti-random`. Toetsexpressies niet (EXPR-02). Typen moeten exact passen
(TPL-01).

**`qti-template-constraint`** (`info§5.150#Data_TemplateConstraint`): is de expressie onwaar (of
NULL), dan worden de templatevariabelen teruggezet naar hun default en begint template processing
opnieuw. De spec gaat uit van hoogstens ongeveer 100 herhalingen; daarna gelden de defaults.
Gebruik: "a en b willekeurig, maar a ≠ b".

## 3. Templatewaarden in de inhoud
| Element / attribuut | Werking | specRef |
|---|---|---|
| `qti-template-block`, `qti-template-inline` | `template-identifier`!, `identifier`!, `show-hide` (show); zichtbaarheid als bij feedback, maar op een templatevariabele | `info§5.145#Data_TemplateBlock`, `info§5.155#Data_TemplateInline` |
| varianten binnen een rubric block | `qti-template-block`/`-inline` met dezelfde attributen (`RubricBlockTemplate*`) | `info§5.122`, `info§5.124` |
| `qti-printed-variable` | `identifier`!, `format`, `base`, `index`, `power-form`, `field`, `delimiter`, `mapping-indicator` (zie stap 2, groep H) | `info§7.30#Derived_PrintedVariable` |
| `template-identifier` + `show-hide` op keuzes | op `qti-simple-choice`, `qti-simple-associable-choice`, `qti-inline-choice`, `qti-gap-text`, `qti-gap-img`, `qti-gap`, `qti-hottext`, `qti-hotspot-choice`, `qti-associable-hotspot` | `info§5.132.3#DataCharacteristic_SimpleChoice.Attr_template-identifier` |
| `qti-template-variable` in een PCI | geeft een templatevariabele door aan de PCI-module (`template-identifier`!) | `info§7.38#Derived_TemplateUniqueIDRef` |
| variabele in operatorattributen | getal-attributen accepteren een variabelenaam, string-attributen `{naam}` (TPL-02) | `info§2.7#Main2p7` |
| `qti-template-default` (in `qti-assessment-item-ref`, stap 8) | overschrijft de default van een templatevariabele vanuit de toets: `template-identifier`! + expressie | `info§5.152#Data_TemplateDefault` |

Valkuilen:
- Zichtbaarheid via `template-identifier` werkt alleen met een templatevariabele van base-type
  **identifier**, single of multiple (SHOW-01). Getallen kun je dus niet direct gebruiken om iets te
  tonen; daarvoor zet je in template processing een identifier-variabele.
- **Valkuil voor de bouw (aangevuld 2026-12-04): bij een keuze moet de templatevariabele de
  identifier van de keuze zelf bevatten.** Met `show-hide="show"` is een keuze zichtbaar als de
  variabele "matches, or contains, the identifier of the choice" (`info§5.132.4`; zelfde tekst
  voor de andere keuze-elementen, bv. `info§5.55.3` voor `qti-gap`). Een schakelaar met een vaste
  waarde als `YES`/`SHOW` toont de keuze dus **nooit** (en verbergt hem nooit bij `hide`); de
  XSD en SHOW-01 vangen dat niet, want het type klopt.
  - Een `qti-template-block`/`-inline` heeft wel een eigen `identifier` (`info§5.145.3`,
    `info§5.155`): daar is de waarde die identifier, niet die van iets erbinnen.
  - Juiste vormen: per element een variabele die de identifier krijgt of NULL blijft
    (`If cond: SHOW_D := D`), of één `multiple`-variabele waar de identifiers aan worden
    toegevoegd (`qti-multiple` negeert NULL, `info§2.11.3.8`). Een "else"-waarde als `NONE` mag,
    zolang geen keuze of blok die identifier heeft.
  - **Eén gedeelde lijst over interacties heen** is alleen veilig als keuze-identifiers in het hele
    item uniek zijn. De spec eist dat ("must not be used by any other choice or item variable",
    `info§5.132.1`), maar de XSD niet, ID-01 controleert het alleen binnen één interactie, en items
    van elders hergebruiken vaak `A`, `B`, `C` per interactie. Dan toont "B alleen als a even is"
    in vraag 1 ook B in vraag 2. De editor maakt per interactie een eigen variabele, of controleert
    die uniekheid voordat hij een gedeelde lijst gebruikt.
  - De naam van de hulpvariabele (`SHOW_D`) deelt de naamruimte met alle identifiers (DECL-01).
- **Berekende sleutel bij een float-respons (aangevuld 2026-12-04).** `1.05 × 3` is als float
  `3.1500000000000004`; `match`/`match_correct` geeft dan 0 voor het goede antwoord `3.15`.
  `qti-match` hoort niet op floats (`info§2.11.3.28`, EXPR-03). De editor scoort een float-respons
  met `qti-equal-rounded` (`rounding-mode="decimalPlaces"` expliciet, want de default is
  `significantFigures`) en rondt de berekende sleutel af met `qti-round-to`: ADR 0029 §2d.
  `qti-equal` zonder tolerantie lost het niet op (mode `exact`).
- `qti-template-block`/`-inline` mogen **geen interacties** bevatten (SHOW-02).
- Een verborgen hottext blijft als gewone tekst zichtbaar, alleen niet selecteerbaar
  (`info§5.65#Data_HotText`); andere verborgen keuzes verdwijnen.
- `qti-printed-variable` toont outcome- en templatevariabelen, geen responses (PV-01); NULL wordt
  niets.
- Als de clone ook anders gescoord moet worden, zet de template processing het juiste antwoord
  (`qti-set-correct-response`) of de scoring leest templatevariabelen; een vast `qti-correct-response`
  past dan niet meer bij de clone.
- De auteur moet een clone kunnen **voorvertonen** met concrete waarden, en meerdere keren opnieuw
  kunnen trekken; zonder dat zie je niet of de constraint werkt.

## 4. Spec-toets per regel voor plak 3 (2026-12-05)
Per regel: wat de XSD eist (ASI 3.0.1, `TemplateProcessingDType` e.v.), wat de spec daarbovenop
eist, en wat de huidige code (werkmap *Before the question*, `scoring/ruleOps.ts`,
`template/rules.ts`) daar al mee doet. De XSD-proeven c1–c8 zijn nagerekend met
`spec/tools/validate.mjs` (libxml2).

**Voor alle regels**
- XSD: `qti-template-processing` heeft 1..n regels uit precies zes soorten:
  - `qti-set-template-value`, `qti-set-correct-response` en `qti-set-default-value`;
  - `qti-template-condition`;
  - `qti-template-constraint`;
  - `qti-exit-template`.

  Er is geen fragment, lookup of `xi:include` zoals in response processing: de werkmap mag in
  dialect `template` dus nooit *Group*, *Look up* of een include aanbieden of schrijven. Een lege
  `qti-template-processing` is ongeldig (c2); `withTemplateRules` laat het element dan al weg.
- Een expressie in een templateregel "must not refer to the value of a response variable or outcome
  variable. It may only refer to the values of the template variables" (`info§6.50`). De XSD dwingt
  dat niet af: c6 (`qti-variable identifier="RESPONSE"` in `qti-set-template-value`) is geldig.
  - Nu geeft `envOf(root)` de formule alle declaraties. In template-formules horen alleen
    templatevariabelen en vaste waarden.
  - **Open in de spec**: `qti-correct`/`qti-default` (lezen de sleutel of default van een response,
    niet "the value") en contextvariabelen zoals `QTI_CONTEXT`. Advies: niet aanbieden, wel bewaren
    bij lezen.
  - Toetsexpressies nooit (EXPR-02).
- De regels lopen in volgorde; een gewijzigde variabele heeft in de volgende regels de nieuwe waarde
  (`info§6.50`). Template processing draait één keer, vlak voor de eerste poging (impl§3.7.4).

**If / Otherwise if / Otherwise** (`qti-template-condition`, `info§5.149`, `§5.154`, `§5.153`)
- XSD:
  - precies één `qti-template-if` als eerste, dan `qti-template-else-if` 0..n, dan
    `qti-template-else` 0..1 als laatste. Een Otherwise zonder If is ongeldig (c4);
  - in een If of Otherwise if staat eerst precies één expressie en dan 0..n regels. Lege takken zijn
    geldig (c3);
  - Otherwise bevat alleen regels (0..n).
- Spec: de expressie is boolean en single (RP-03). NULL telt als niet-waar: dan door naar de
  volgende tak. Nesten mag onbeperkt.
- UI-eisen:
  - Otherwise alleen aanbieden als er nog geen is;
  - Otherwise if nooit na Otherwise;
  - een If met een conceptvoorwaarde schrijft de hele condition niet (`ruleOk`).

  `moveRule` en `deleteRows` bewaken dit al (`branchCannotMove`, `useIfRow`).

**Draw again** (`qti-template-constraint`, `info§5.150`, impl§3.7.4, ADR 0014 punt 6)
- XSD: precies één expressie; een lege constraint is ongeldig (c7). Een concept wordt dus niet
  geschreven (`ruleOk` doet dat al).
- Spec:
  - de expressie is boolean en single;
  - bij onwaar of NULL krijgen de templatevariabelen hun default en begint template processing
    opnieuw. Dat herhaalt zich tot de expressie waar is of het maximum is bereikt (100, ADR 0014);
  - **na het maximum** gelden de defaults uit de declaraties, en daarna "processing then continues
    with the next rule after the constraint". Regels ná de constraint draaien dus wél, met de
    defaults. De ∅-melding moet dat zeggen, niet "niets gaat door";
  - "It is the responsibility of the author to provide default values for any variables assigned
    under a qti-template-constraint". Voorstel: een waarschuwing als een templatevariabele vóór een
    constraint wordt gezet en geen `qti-default-value` heeft.
- **Alleen direct in `qti-template-processing`**: "may occur anywhere as a child of
  qti-template-processing. It may not be used as a child of any other element" (`info§5.150`).
  - De XSD staat hem ook in een If of Otherwise toe (c1 is geldig). Hier is de spec dus strenger,
    en de editor volgt de spec.
  - Nu kan de werkmap een constraint in een tak zetten: `insertRule` met de cursor in een tak, en
    `moveRule 'in'`. Eis:
    - *Draw again* met de cursor in een tak komt direct ná de buitenste condition op het topniveau,
      met een melding;
    - *Move in* weigert met een reden;
    - een gelezen geneste constraint blijft staan (ADR 0013) en krijgt een melding. Daarvoor is een
      catalogusregel nodig (voorstel TPL-03, error).
- Meerdere constraints mogen. Twee achter elkaar zijn gelijk aan één met `and`.

**Set correct answer** (`qti-set-correct-response`, `info§6.50.5`, `§5.130`)
- XSD: `identifier` is verplicht, en er volgt precies één expressie.
- Spec:
  - het doel is een **responsevariabele** (TPL-01);
  - de expressie heeft hetzelfde base-type en dezelfde cardinality als de declaratie (`§5.130.2`).
    Integer en float worden niet stil omgezet; dat moet met `qti-truncate`, `qti-round` of
    `qti-integer-to-float` (`§5.130`);
  - de nieuwe sleutel vervangt voor deze clone `qti-correct-response`, en `qti-correct` in de
    scoring leest hem (impl§3.7.4).
- Hoort bij: AUTH-17 (vaste sleutel in een variërende vraag) en, bij een float-sleutel, ADR 0029 §2d.
- Nu controleert `checkValueText` de formule niet tegen het type van het doel. TPL-01 vangt dat pas
  in de problemenlijst. Eis: bij invoer toetsen tegen base-type en cardinality van het gekozen doel,
  met de reden.

**Set starting value** (`qti-set-default-value`, `info§6.50.4`, `§5.130`)
- XSD: zoals hierboven.
- Spec:
  - het doel is een **response- of outcomevariabele**, géén templatevariabele (TPL-01). De default
    van een templatevariabele staat in de declaratie, of in `qti-template-default` op de item-ref;
  - typeregel als hierboven.
- Wat het doet:
  - bij een outcome is dit de waarde waarop hij vóór elke response processing wordt teruggezet bij
    een niet-adaptief item (`info§2.5`, `§2.2.2.3`). Bij een adaptief item is het alleen de
    beginwaarde;
  - bij een response is het de beginwaarde van de interactie.
  - Meer zegt de spec niet.
- `templateTargets(…, 'default')` geeft response en outcome: dat klopt.

**Stop** (`qti-exit-template`, `info§6.50.2`)
- XSD: leeg element zonder inhoud (c8). Het mag overal staan waar een regel mag: op het topniveau,
  in een If, Otherwise if of Otherwise.
- Spec: "terminates template processing immediately". Regels erna draaien niet, ook geen constraint
  erna: die wordt dan niet getoetst.
- Voorstel (keuze, geen spec-eis): een opmerking op de rij als een Stop op het topniveau staat en er
  nog regels volgen ("Rules after Stop never run").

**Codecommentaar**
- De paragraafnummers in de kop van `packages/editor/src/template/rules.ts` kloppen niet; die
  nummers horen bij andere klassen. Juist zijn:
  - `qti-template-processing` `§5.156`;
  - `qti-template-condition` `§5.149`;
  - `qti-template-constraint` `§5.150`;
  - `qti-set-template-value` `§5.130`/`§6.50.1`;
  - `qti-set-correct-response` `§6.50.5`;
  - `qti-set-default-value` `§6.50.4`;
  - `qti-exit-template` `§6.50.2`.
- In `scoring/rules.ts:27` moet "info 5.110 and 5.131" worden: "info §4.6 (ResponseProcessing) en §5.156 (TemplateProcessing)".

## Validatieregels die deze stap raakt
TPL-01, TPL-02, SHOW-01, SHOW-02, PV-01, RP-03 (voorwaarden boolean), EXPR-01, EXPR-02, DECL-01,
DECL-02, VAL-01, PCI-02.

## Open punten
Alle open punten hieronder zijn besloten volgens het advies in [ADR 0014](../../besluiten/0014-spec-onduidelijkheden-ronde-2.md).
1. **Maximum aantal herhalingen bij template-constraint.** De spec noemt 100 als verwachting en
   zegt dat het eindig moet zijn. Advies: de preview-engine gebruikt 100 en meldt het als de
   constraint daarbinnen niet waar werd (dan gelden de defaults), zodat de auteur het ziet.
2. **Willekeur in de preview** (seed): de spec legt niets vast. Advies: de preview toont de gebruikte
   waarden en laat "opnieuw trekken" en "deze waarden vastzetten" toe; geen invloed op de QTI.
3. **`param-variable`** wordt in de praktijk nauwelijks gebruikt en vraagt `object`/`param`.
   Advies: wel instelbaar (volledigheid), niet in het gewone pad.
