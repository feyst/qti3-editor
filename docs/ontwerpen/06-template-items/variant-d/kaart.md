# Kaart — stap 6 template-items, variant D "Draws"

Waar elke optie uit de brief en de spec-brief zit. "Gebouwd" = klikbaar in `index.html` en getest
(`bron/run6*.mjs`); "beschreven" = plek vastgelegd, niet in het prototype; "verwijzing" = hoort bij een
andere stap, de ingang staat er wel.

## Het gewone pad in één zin
Zet de cursor in de tekst waar het getal moet komen, druk **Alt+Shift+F** (Insert › *Value of a variable…*,
de knop *Insert value*; de toets van *Samenvoegveld invoegen* in Word), Enter: er staat een veld `«a»` en de
variabele bestaat ("een geheel getal van 2 t/m 9"). Typ het juiste antwoord bij het antwoordvak als
`=a*b`. De tabel **Draws** onder het vel toont meteen vijf trekkingen naast elkaar: de waarden, het juiste
antwoord, welke antwoorden zichtbaar zijn en wat een goed antwoord scoort — uitgerekend door de echte
template processing.

Pad 1 kost: ↓, Enter, Alt+Shift+F, Enter, ` × `, Alt+Shift+F, Enter, `?`, Esc, ↓, naar *Correct answer*,
`=a*b`, Enter.

## Templatedeclaraties (spec-brief §1)

| Onderdeel | Waar | Stand |
|---|---|---|
| `qti-template-declaration` maken | dialoog *Insert the value of a variable* › *A new variable*: naam + soort in gewone taal (geheel getal van–t/m in stappen, getal met n decimalen, een van deze woorden, uitgerekend uit andere waarden). Elke soort is alleen een startformule | gebouwd |
| `identifier` | veld *Name* in die dialoog; voorstel a, b, c…; dubbele naam geweigerd met DECL-01 | gebouwd |
| `base-type` | volgt uit de soort (integer, float, string) of uit het type van de formule; staat in Scoring › Variables, kolom *Kind* | gebouwd (afgeleid); zelf kiezen in Variables: beschreven |
| `cardinality` | single in het gewone pad; multiple/ordered ontstaat uit de formule (bijv. `LIST(…)`, `SHUFFLE(…)`), kolom *Kind*; record niet (XSD) | gelezen en getoond; kiezen beschreven |
| `qti-default-value` | Scoring › Variables, kolom *Default*; leeg = NULL (ADR 0021), met uitleg wanneer de default geldt (geen regel, of 100 mislukte pogingen) | gebouwd |
| `math-variable` | Scoring › Variables, vinkje *In formulas (MathML)*; Insert › *Value in a formula (MathML)…* wijst ernaar (formule-editor is stap 2) | gebouwd (vinkje) |
| `param-variable` | Scoring › Variables, vinkje *In object parameters*; niet in het gewone pad (ADR 0014 punt 3) | gebouwd (vinkje) |
| variabele verwijderen | Scoring › Rules, regel selecteren, Delete; geweigerd zolang de waarde nog in de tekst staat | gebouwd |

## Template processing (spec-brief §2)

Alle regels staan in **Scoring › Rules**, hetzelfde blad als response processing (ADR 0034), onder de kop
*Before the student starts — template processing*; daaronder *After the student answers — response
processing*. Formule links, de zin rechts, formulebalk erboven. Er is geen tweede regel-editor.

| Regel | Gewone pad | In Rules | Stand |
|---|---|---|---|
| `qti-set-template-value` | ontstaat met de variabele (Alt+Shift+F) | `a := RANDBETWEEN(min: 2, max: 9)`; *Add a rule…* › *Give a variable a value* | gebouwd |
| `qti-set-correct-response` | Properties van het antwoordvak › *Correct answer*: een waarde, of een formule die met `=` begint | `CORRECT(RESPONSE) := a * b`; *Add a rule…* › *Set the correct answer of a question* | gebouwd |
| `qti-set-default-value` (response of outcome) | — | *Add a rule…* › *Set the starting value of an answer or an outcome*; `DEFAULT(MAXSCORE) := 1` | gebouwd |
| `qti-template-constraint` | knop *Condition* (werkbalk, Draws-paneel, Insert-menu): voorstellen uit het item ("a and b are different", "a + b is less than 20", "a is even") of een eigen formule | `ONLY IF NOT(a = b)`; *Add a rule…* › *Only use draws where…* | gebouwd |
| `qti-template-condition`, `-if`, `-else-if`, `-else` | "shown only when" maakt er zelf een (zie hieronder) | `IF … / ELSE IF … / OTHERWISE` met ingesprongen regels; *Add a rule…* › *If … then give a variable a value* | gebouwd (if; else-if/else gelezen, getoond, formule bewerkbaar; toevoegen van een tak: beschreven, Ctrl+Shift+I van ADR 0034) |
| `qti-exit-template` | — | `EXIT`; *Add a rule…* › *Stop here* | gebouwd |
| expressies | — | formuletaal van stap 4 ongewijzigd (`fn.js`); `RANDBETWEEN`, `RAND`, `PICK` staan in de soorten van de dialoog | gebouwd |
| regel wijzigen / verwijderen | — | Enter of F2 → formulebalk; Delete of *Remove the rule* | gebouwd |
| volgorde van regels | vaste volgorde in de standaardvorm: variabelen, voorwaarden, "shown only when", juiste antwoorden, defaults | bij eigen regels komt een nieuwe regel na de geselecteerde; verplaatsen met Alt+↑/↓ | invoegen gebouwd; verplaatsen beschreven |

**Standaardvorm en eigen regels.** Wat de docent op het vel maakt, schrijft de editor in één vaste vorm.
Bij openen schrijft hij die vorm opnieuw voor wat hij las en vergelijkt letterlijk: alleen een exacte
match is "from the variables". Al het andere (en elke `If`- of `Stop`-regel die je toevoegt) is
"own rules": getoond, bewerkbaar per formule, nooit herschreven. De statusbalk zegt welke van de twee
geldt. Het vel blijft werken op eigen regels: een nieuwe variabele, voorwaarde of antwoordformule wordt
dan een regel erbij.

**De 100 pogingen (ADR 0014).** De dialoog *Condition* zegt het vooraf. Haalt een trekking de voorwaarden
niet binnen 100 pogingen, dan staat in Draws bij *Tries needed* "100, not met: defaults used", erboven
een waarschuwing, en in Problems een melding (`info§5.150`). De waarden in die kolom zijn de defaults
(of NULL).

## Templatewaarden in de inhoud (spec-brief §3)

| Element / attribuut | Waar | Stand |
|---|---|---|
| `qti-printed-variable` | Alt+Shift+F op de cursorplek; veld `«naam»` op het vel, bij *Show › Draw n* de waarde | gebouwd |
| `identifier` | de gekozen variabele in de dialoog | gebouwd |
| `format` | dialoog: *Show it with n decimals*; Properties › *Values in this text* › *Decimals* en *Format* (printf) | gebouwd |
| `base`, `index`, `delimiter`, `field`, `mapping-indicator` | Properties › *Values in this text* › *More* (*Number base*, *Item number*, *Separator*, *Field*, *Mapping sign*); een variabelenaam mag in `base`/`index` (TPL-02) | gebouwd |
| `power-form` | Properties › … › *More* › *Show powers as 10 to the power* | gebouwd |
| PV-01 (geen responses), NULL toont niets | de dialoog biedt alleen templatevariabelen aan (outcomes: stap 5-feedback, zelfde dialoog); een NULL-waarde is een leeg veld in de trekking | gebouwd (templatevariabelen) |
| `qti-template-block` | Insert › *Text shown only when…*: kader op het vel met de voorwaarde in de tab; Properties › *When is this text shown?* | gebouwd |
| `qti-template-inline` | Insert › *Words shown only when… (inside a sentence)* op een selectie; zelfde Properties | beschreven (menu-ingang met uitleg) |
| `template-identifier`, `identifier`, `show-hide` op blok/inline | Properties › *Names in the QTI*; `show-hide="hide"` = vinkje *Turn it round* | gebouwd |
| blok/inline binnen een rubric block | dezelfde invoeging in een rubric block (ADR 0019); zelfde lijstvariabele | beschreven |
| overige attributen van blok/inline (`id`, `class`, `xml:lang`, `dir`, `label`, `aria-*`, `data-*`, `data-catalog-idref`, `data-ssml`, `data-qti-suppress-tts`) | Properties › *Names in the QTI* en › *Accessibility*, zelfde velden als elk blok (ADR 0019 groep J, stap 7) | beschreven |
| `template-identifier` + `show-hide` op `qti-simple-choice` | antwoord selecteren › Properties › *When is this answer shown?*: *Always* / *Only when a is even* / *Only when a is odd* / *Only when another condition…*; label "only when a is even" bij het antwoord | gebouwd |
| idem op `qti-simple-associable-choice`, `qti-inline-choice`, `qti-gap-text`, `qti-gap-img`, `qti-gap`, `qti-hotspot-choice`, `qti-associable-hotspot` | dezelfde sectie in Properties van die keuze (ADR 0023/0027); rij *Answers shown* in Draws per interactie | beschreven |
| idem op `qti-hottext` | dezelfde sectie, met de zin "When hidden it stays in the text, but cannot be selected" (`info§5.65`) | beschreven |
| `qti-template-variable` in een PCI | Insert › *Template value in a PCI…* is uitgeschakeld met reden: Properties van de PCI (stap 3c); PCI-02 in Problems | verwijzing |
| variabele in operatorattributen (TPL-02) | in de formule: `RANDBETWEEN(min: a, max: b)`, `{naam}` in tekstattributen; typecontrole van `fn.js` en de catalogus | gebouwd (formuletaal) |
| `qti-template-default` (toets) | Scoring › Variables zegt onder de tabel: "A test can change the default per item (Test › Item › Values, step 8)" | verwijzing |

**Hoe "shown only when" in QTI staat.** Een keuze is zichtbaar als de templatevariabele haar *eigen
identifier* bevat (`info§5.132.4`), een template-blok als hij de identifier van het blok bevat
(`info§5.145`). De editor houdt daarom één lijstvariabele bij, `SHOWN` (multiple identifier, SHOW-01), en
schrijft per voorwaarde `IF <voorwaarde>` → `SHOWN := SHOWN + <naam>` (`qti-multiple` van de variabele en
de naam). De docent ziet alleen "only when a is even"; de lijst staat per trekking in Draws en als
ingebouwde rij in Variables. Gebruikt niets de lijst meer, dan verdwijnt hij.

## Voorbeeldweergave (brief punt 5, ADR 0014)

| Onderdeel | Waar | Stand |
|---|---|---|
| meerdere trekkingen naast elkaar | paneel **Draws** onder het vel: één kolom per trekking, rijen = variabelen (met de zin), lijst SHOWN, juiste antwoord, *Answers shown*, voorwaardelijke teksten, *Tries needed*, *A right answer scores* | gebouwd |
| "Draw again" | knop in het paneel en in de werkbalk; vergrendelde trekkingen blijven | gebouwd |
| "Lock values" | knop *Lock* in de kolomkop (aria-pressed); geen invloed op de QTI | gebouwd |
| seed vastleggen | onder elke kolomkop "seed n"; ook in de balk boven het vel en in Try it | gebouwd |
| Show per trekking | kolomkop *Draw n*, of *Show* + ◀ ▶ in de werkbalk: het vel met de waarden ingevuld, editor-labels weg, verborgen antwoorden als regel "Not in this draw…" | gebouwd |
| Try it per trekking | Ctrl+F2 / knop *Try it*: de getoonde trekking als student, *Submit*, SCORE en juiste antwoord in het paneel Result; *Next draw* = volgende student, *Start again* houdt de waarden (ADR 0033) | gebouwd |
| controle "kan een student dit goed hebben?" | rij *A right answer scores*: response processing met het juiste antwoord van die trekking zoals een student het typt; bij een bestand van elders met `match` op een float en een afrondingsstaart (7.109999999999999) scoort die 0 en is gemarkeerd | gebouwd |
| decimaal antwoord scoren (ADR 0029 §2d) | Properties van het antwoordvak › *Decimals in the answer* (standaard 2): `qti-equal-rounded rounding-mode="decimalPlaces"` in de response processing en `qti-round-to` om een berekende sleutel; de formule blijft zoals getypt | gebouwd |
| springen | rijkop van een variabele → haar regel in Rules; statusbalk *Variables: n* → Draws, *n problems* → Problems | gebouwd |

## Validatie (spec-brief, regels)

| Regel | Hoe voorkomen of getoond |
|---|---|
| TPL-01 | formule voor een antwoordvak, variabele of default wordt bij invoer op type gecontroleerd en geweigerd met de zin en een uitweg ("Round it…"); een kaal geheel getal voor een float-doel wordt een float |
| TPL-02 | typecontrole van de formuletaal; Problems (catalogus) |
| SHOW-01 | onmogelijk te maken: de editor gebruikt altijd zijn eigen identifier-lijst; uitleg in Properties |
| SHOW-02 | een voorwaardelijke tekst biedt geen vraag-invoeging aan; Properties zegt het; Problems (catalogus) |
| PV-01 | de dialoog biedt geen responses aan |
| RP-03 | een voorwaarde die geen ja/nee geeft wordt geweigerd in de dialoog |
| EXPR-01, EXPR-02, VAL-01 | parser en typecontrole van `fn.js`; Problems (catalogus) |
| DECL-01, DECL-02 | naamcontrole in de dialoog; Problems |
| PCI-02 | Problems (catalogus); bewerken in stap 3c |

Problems is de echte regelcatalogus van `packages/qti-model` op de geschreven QTI, plus twee meldingen
van de voorbeeldweergave (100 pogingen, afrondingsstaart).

## Toetsen
Alt+Shift+F waarde invoegen · pijlen van blok naar blok · Enter tekst bewerken, Esc terug · Ctrl+F2 Try it ·
F6 / Shift+F6 langs de gebieden · Alt+F/E/V/I menu · in Rules: pijlen, Enter/F2 formulebalk, Delete regel weg,
Ctrl+PageUp/PageDown blad · Ctrl+Z / Ctrl+Y.
