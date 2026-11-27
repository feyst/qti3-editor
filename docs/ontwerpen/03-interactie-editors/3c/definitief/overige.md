# Overige interacties — bouwspecificatie (stap 3c, definitief)

Datum: 2026-11-27 · Besluit: [ADR 0032](../../../../besluiten/0032-overige-interacties.md) · Jury:
[../jury.md](../jury.md) · Prototype: [index.html](index.html) · Kaart: [kaart.md](kaart.md) ·
Bron en tests: [bron/](bron/README.md).

Dit document is voor frontend-dev. Het bouwt voort op het patroon van 3a
([interacties.md](../../definitief/interacties.md), §1 en §4), op 3b
([grafisch.md](../../3b/definitief/grafisch.md)) en op het vlak
([vlak.md](../../../02-item-documentvlak/definitief/vlak.md)). Wat daar staat, wordt hier niet
herhaald. Stijl: ADR 0031. Waar dit document en het prototype verschillen, wint dit document (§10).

Soorten: slider, media, drawing, upload, end attempt, portable custom interaction (PCI) en de
verouderde custom interaction.

## 1. De zin (ADR 0032 punt 5)

Onder de rijen van elk object staat één zin die zegt wat de leerling overkomt. De woorden die de
auteur kan wijzigen zijn echte velden (model C: `input`, `select`), geen tekst die een veld wordt
als je erop klikt. De zin vervangt de samenvattingsregel uit 3a.

### 1.1 Regels
1. **Eén i18n-sleutel per hele zin**, met benoemde plaatshouders. De velden zijn componenten die
   op de plaatshouders komen (i18next `Trans` met `components`). Nooit zinsdelen aan elkaar
   plakken: een vertaler moet de volgorde kunnen omgooien.
2. Verandert de zin van bouw door een keuze (bijvoorbeeld "at most [n] times" tegenover "as often
   as they like"), dan is dat **een andere sleutel**, geen voorwaardelijk fragment.
3. **Hoogstens zes velden** per zin. Wat niet past, staat in Properties of op het object zelf
   (de grenzen van het bereik staan op de slider).
4. Elk veld heeft een eigen `aria-label` (de naam van de plaatshouder in gewone taal); de zin is
   een `role="group"` met de naam "What happens, as a sentence with fields".
5. Vaste woorden die een waarde tonen (antwoordnaam, outcome) zijn plaatshouders zonder veld.
6. **Terugval per locale**: een locale mag voor een sleutel de waarde `null` geven. Dan toont de
   component dezelfde velden als een gelabeld lijstje (label = het `aria-label`), in de volgorde
   van de plaatshouders. Zo is een taal waarin de zin niet loopt nooit geblokkeerd.
7. **Properties blijft het volledige, gelabelde formulier.** Alles uit de zin staat daar ook; de
   zin is de snelle weg, niet de enige.
8. Een veld past zijn waarde toe bij `change` (verlaten of Enter). De DOM-knopen blijven staan:
   de focus die met Tab onderweg is naar het volgende veld komt daar aan (herstelpunt uit de
   jury; in React vanzelf als de velden stabiele `key`s hebben). Een `select` verplaatst de focus
   niet. Een geweigerde waarde: `aria-invalid`, focus blijft, melding in de statusregel.

### 1.2 De sleutels

| Sleutel | Engelse tekst |
|---|---|
| `ix.slider.sentence` | A slider from {lowest} to {highest} in steps of {step}. The correct value is {correct}, and {counts} counts. |
| `ix.slider.sentence.range` | A slider from {lowest} to {highest} in steps of {step}. The correct value is {correct}, and {counts} counts: {rangeFrom} to {rangeTo}, the green band on the slider. |
| `ix.media.sentence.unlimited` | Students can play this {howOften} and must play it at least {minPlays} times. It starts {start} and at the end it {atEnd}. The item records how often it was played ({answerName}). |
| `ix.media.sentence.limited` | Students can play this {howOften} {maxPlays} times and must play it at least {minPlays} times. It starts {start} and at the end it {atEnd}. The item records how often it was played ({answerName}). |
| `ix.drawing.sentence` | Students draw on this picture with the drawing tools of the test and hand in the result as a picture. This answer is {scoring}. |
| `ix.drawing.sentence.points` | … This answer is {scoring}, for at most {points} points ({scoreName}). |
| `ix.upload.sentence.any` / `.any.points` | Students hand in one file of any type. This answer is {scoring}[, for at most {points} points ({scoreName})]. |
| `ix.upload.sentence.listed` / `.listed.points` | Students hand in one file of a type listed above. This answer is {scoring}[, …]. |
| `ix.endAttempt.sentence` | A button with the text {buttonText} that {purpose}. Pressing it {countsAsAttempt} as an attempt. |
| `ix.pci.sentence.module` | This question is a {typeName}. It is run by the module {module} and gets the settings above. It hands back {answerShape} ({answerName}). |
| `ix.pci.sentence.modules` | This question is a {typeName}. It is run by {moduleCount} modules ({moduleNames}) and gets the settings above. It hands back {answerShape} ({answerName}). |

De keuzelijsten hebben eigen sleutels per optie (`ix.slider.counts.exact` = "only that value",
`ix.slider.counts.range` = "a range", `ix.scoring.auto|human|externalMachine|none`, enzovoort).
De optieteksten moeten grammaticaal in de zin passen; de vertaler ziet ze naast de zin (context
in de i18n-bestanden). `{points}` gebruikt de meervoudsvormen van i18next.

Plaatshouders en velden:

| Plaatshouder | Veld | Model |
|---|---|---|
| `lowest`, `highest`, `step`, `correct` | getal | `lower-bound`, `upper-bound`, `step`, sleutel |
| `counts` | keuze: only that value / a range | regelvorm match of bereik |
| `rangeFrom`, `rangeTo` | tekst (geen veld; de duimen op de slider) | bereik lo, hi |
| `howOften` | keuze: as often as they like / at most | `max-plays` 0 of ≥ 1 |
| `maxPlays`, `minPlays` | getal | `max-plays`, `min-plays` |
| `start` | keuze: when they press play / by itself | `autostart` |
| `atEnd` | keuze: stops / starts again | `loop` |
| `scoring` | keuze: de vier woorden van §3 | zie §3 |
| `points` | getal (stap 0,5) | `normal-maximum` |
| `buttonText` | tekst | `title` |
| `purpose` | keuze: shows a hint / finishes the question | wel of geen feedbackblok |
| `countsAsAttempt` | keuze: does not count / counts | `count-attempt` |
| `module` | keuze uit de modules van het pakket | `module` |
| `answerName`, `scoreName`, `typeName`, `answerShape`, `moduleCount`, `moduleNames` | tekst | — |

## 2. Per interactie

Gemeenschappelijk (prompt, `response-identifier`, `id`, `label`, `class`, `data-*`, ARIA, Try it,
Problems, F8): zie interacties.md §1. De afgeleide declaratie:

| Soort | base-type | cardinality |
|---|---|---|
| slider | `integer`, of `float` als de auteur dat kiest of de stap decimalen heeft | single |
| media | `integer` | single |
| drawing, upload | `file` | single |
| end attempt | `boolean` | single |
| PCI | nieuw: keuze van de auteur (standaard `string`/single); geopend: wat er staat | |

De toegankelijke naam van het object is "soort, prompt. feiten." De feiten zijn een eigen
i18n-sleutel per soort en eindigen met wie scoort (overname uit B). Voorbeeld: "Slider, How many
percent…. From 0 to 100, step 5, correct from 80 to 90, scored automatically."

### 2.1 Slider
- **Leerlingbeeld**: de slider zelf. Eén duim (`role="slider"`, naam "Correct value on the
  slider") zet de sleutel: pijltjes één stap, `Page Up`/`Page Down` tien stappen, `Home`/`End`,
  `Delete` = geen sleutel; slepen of klikken op de lijn.
- **Bereik** (overname uit A, ADR 0032 punt 2): kiest de auteur "a range", dan komen er twee
  kleinere duimen bij ("Range from", "Range up to"), elk `role="slider"`, met dezelfde toetsen en
  sleepbaar, en een groene band ertussen. Tabvolgorde: van, tot, sleutel. Begin: sleutel ± één
  stap. Zet de auteur de sleutel buiten het bereik, dan groeit het bereik mee; trekt hij een
  grens voorbij de sleutel, dan blijft de sleutel staan, komt er een waarschuwing en schrijft de
  editor het midden als `qti-correct-response` (§5.2).
- **Rijen**: geen. **Zin**: `ix.slider.sentence[.range]`.
- **Properties**: 1 *Runs* (from/to), *Step*, *Answer is*, *Starts at* · 2 *Correct value*,
  *Counts as correct*, *Range* (from/to, alleen bij bereik), scoringsblok · 3 *Direction*,
  *Turn it round*, *Write the value at each step*.
- **Regels**: MINMAX-05 (het andere eind schuift mee, met melding); grenzen ≥ 0 (ADR 0011); stap
  > 0; een stap met decimalen maakt het antwoord `float` (melding); de sleutel en de
  bereikgrenzen klikken op de dichtstbijzijnde stap.
- **Try it**: de slider van de leerling; *Check answer*, *Fill in the correct answer*.

### 2.2 Media
- **Invoegen**: dialoog met de audio- en videobestanden van het pakket of *From disk…*; andere
  formaten van dezelfde opname gaan mee als extra `source`.
- **Rijen**: *Subtitles and other text tracks* (naam in de rij, sleutelknop **Shown by default**,
  `Ctrl+Enter`; één default per soort) en *Files* (de laatste kan niet weg).
- **Zin**: `ix.media.sentence.unlimited|limited`.
- **Properties**: 1 *Plays* (at least / at most; 0 = geen limiet), *Starts by itself*, *Starts
  again at the end* · 2 *What it gives*, scoringsblok · 3 *Shown as*, *Size*, *Show play, pause
  and volume*, *Clickable part* (`coords`), en de groep **Player of the test (uncertain)**:

  | Veld | Attribuut | Invoer |
  |---|---|---|
  | *Player buttons* | `data-qti-media-player-controls` | as the player shows them (weglaten) / shown (`true`) / hidden (`false`) |
  | *Pauses allowed* | `data-qti-media-player-pause-count` | geheel getal ≥ 0, leeg = weglaten |
  | *Pause possible after* | `data-qti-media-player-pause-delay` | seconden ≥ 0, leeg = weglaten |
  | *A pause lasts at most* | `data-qti-media-player-pause-duration` | seconden ≥ 0, leeg = weglaten |

  De groep heeft één hulptekst: gedeelde woordenschat, niet in het schema, de spec is onduidelijk
  over de namen en waarden; de waarde gaat door zoals getypt. De spec-analist bevestigt het
  waardebereik (§9). Een onbekende waarde uit een geopend bestand blijft staan.
- *This text track* (bij een gekozen rij): *Name* (`label`, ADR 0024), *Kind*, *Language*,
  *File*, *Shown by default*.
- **Try it**: speler met een teller; de limiet wordt afgedwongen; *Check answer* toont het getal.

### 2.3 Drawing
- **Invoegen**: dialoog met de afbeelding en een verplichte beschrijving (ALT-01; geen
  "decoratief", zoals ADR 0027).
- **Zin**: `ix.drawing.sentence[.points]`. **Rijen**: geen.
- **Properties**: 1 uitleg dat de player de tekenhulpmiddelen bepaalt · 2 scoringsblok ·
  3 *Picture*, *Description*, *Stored as* (`img`/`picture`/`object`).
- **Try it**: tekenen met muis of pen; *Hand in*.
- Tab *Accessibility* zegt dat er geen niet-visuele weg is en biedt *Alternative for this
  question…* (stap 7); hint in Problems.

### 2.4 Upload
- **Rijen**: *File types students may hand in*; *Add a file type* (menu: zeven gangbare typen,
  *Another type…* met controle op de MIME-vorm). Geen rijen = elk bestand.
- **Zin**: `ix.upload.sentence.any|listed[.points]`.
- **Properties**: 1 de lijst (alleen-lezen spiegel) · 2 scoringsblok.
- **Try it**: drie voorbeeldbestanden; een niet-vermeld type geeft een waarschuwing.

### 2.5 End attempt (hintknop) — ADR 0032 punt 3
- **Inline atoom** in de regel tekst, zoals de dropdown in 3a (vlak.md §5): één Tab-stop,
  `role="button"`, `aria-haspopup="dialog"`, de feiten in de naam. `Enter`/spatie opent de
  popover onder de alinea; `Esc` of *Done* sluit en zet de focus terug op de knop; `Delete`
  verwijdert knop en feedbackblok.
- **Invoegen is één stap**, met één undo-punt:
  1. de knop komt op de cursor in de alinea;
  2. er komt een feedbackblok onder de alinea (`HINT_<antwoordnaam>`);
  3. het item wordt `adaptive="true"`, als het dat niet was;
  4. de scoring gaat naar de adaptief-veilige vorm (§5.3).

  De melding zegt alle vier, en noemt het gevolg voor de andere vragen: "Hint button inserted in
  the text, with a feedback block below it. The item is now adaptive, so students can answer
  again after the hint. The other questions in this item now behave adaptively too: … Ctrl+Z
  undoes all of it."
- **Popover**: de zin `ix.endAttempt.sentence`, het vinkje *Students can answer again after the
  hint (makes the whole item adaptive)* (standaard aan), de regel "The hint itself is the feedback
  block under this paragraph", en *Go to the hint* · *Feedback… (step 5)* · *Try it* · *Done*.
- Vinkje uit: `adaptive="false"`, waarschuwing in Problems ("…students get only one attempt…").
- *finishes the question* in plaats van *shows a hint*: het feedbackblok verdwijnt; het item
  blijft adaptief tot de auteur het vinkje uitzet.
- De **laatste** hintknop weg: de editor biedt aan terug te gaan naar `adaptive="false"` en de
  gewone standaardvorm (ADR 0029 §2a), als melding met de knop *Make the item non-adaptive*.
- **Properties**: 1 *Text on the button*, *The button*, *Counts as an attempt*, *Students can
  answer again (adaptive item)* · 2 *What it gives*, *After it*.
- **Try it**: de knop, en daarnaast *Hand in the answers (without the button)*. De uitslag zegt
  wat de regel doet: na de knop is het item niet af en telt de score nog niet; een gewone
  inzending rondt af (`completionStatus = completed`).

### 2.6 PCI — ADR 0032 punt 4
- **Eerlijk atoom, geen sandbox.** Een kaart met: naam van de soort, type-aanduiding, module(s)
  met de status van het bestand (§6.4), "The editor cannot show this question type itself: the
  module draws it", en in een geopend bestand de uitkomst van de openingscontrole (§6.2).
- **Markup als inert voorbeeld** (overname uit A): onder de kaart, met het opschrift "Markup the
  module starts from · shown, not run". De inhoud wordt geparset in een losstaand document;
  `script`, `style`, `iframe`, `object`, `embed`, `link`, `template` en alle `on*`-, `id`-,
  `style`-, `src`- en `href`-attributen gaan eruit; de container is `inert` en
  `aria-hidden="true"`. Er wordt niets geladen of uitgevoerd.
- **Rijen** *Settings the module receives*: naam (zonder `data-`) en waarde. Onder de waarde het
  geraden soort (text / number / colour / yes or no / empty; alleen een hulp, niets wordt
  afgedwongen) en in een geopend bestand **"was …"** of **"new"** bij wat veranderd is sinds
  openen (overname uit B). Naamregels: begint met een kleine letter, daarna kleine letters,
  cijfers, `_ . -`; uniek.
- **Zin**: `ix.pci.sentence.module|modules`.
- **Properties**: 1 *Question type*, *Module*, *Settings* (spiegel) · 2 *Correct answer*,
  scoringsblok · 3 *Classes*, *Style sheets* · 4 *Modules* (*Configuration*, *Fallback
  configuration*, *Module list* met per pad de status), *Markup*, *Template variables*, *Context
  variables*, *Catalog*, en de antwoordvariabele.
- **Invoegen**: dialoog met de modules van het pakket; *Add a module to the package…* (stap 10).
- **Try it** in de bouw: de player (Citolab) laadt de module. Tot die er is: wat de module zou
  ontvangen (properties, variabelen).

### 2.7 Custom interaction (verouderd)
Alleen lezen, tonen (kaart + de XML) en ongewijzigd terugschrijven, met alles uit andere
namespaces. Niet in de galerij. Notitie in Problems.

## 3. De scoringskeuze (ADR 0032 punt 1, overname uit B)

Eén component `ScoringChoice`, bij **elke** interactiesoort (ook 3a en 3b), met dezelfde vier
woorden:

| Waarde | Tekst in de zin | Tekst in Properties | Gevolg |
|---|---|---|---|
| `auto` | scored automatically | Scored automatically | sleutel + regel (ADR 0029 §2) |
| `human` | scored by a person | Scored by a person | `external-scored="human"` |
| `externalMachine` | scored by another system | Scored by another system | `external-scored="externalMachine"` |
| `none` | not scored | Not scored | geen outcome, geen regel |

- De keuze staat in Properties › 2 *Correct answer › Scoring* bij alle soorten, en in de zin waar
  ze het hoofdpunt is (drawing, upload; extended text in 3a).
- Een keuze die niet kan, blijft zichtbaar en uitgeschakeld; de hulptekst geeft de reden:

  | Soort | Niet mogelijk | Reden |
  |---|---|---|
  | drawing, upload | auto | "a drawing/file cannot be checked by a rule" |
  | media | auto (hier) | "needs a rule on the number of plays: Scoring (step 4)" |
  | nieuwe PCI | auto (hier) | "needs a correct answer: Scoring (step 4)" |
  | end attempt | alles behalve none | "a button has no answer to score" |

- Standaard: slider auto; drawing en upload human; media, knop en nieuwe PCI none. Een geopende
  PCI toont wat het bestand doet en wijzigt het niet.
- Bij `human` en `externalMachine`: *Highest score* (`normal-maximum`, stap 0,5, ≥ 0) en *Stored
  in* (alleen-lezen, met uitleg). Bij `human` ook *For the scorer* → rubric (AUTH-12).
- **Welke outcome** (ADR 0029 §5):
  - scoort niets automatisch: `SCORE` zelf, `normal-maximum` = de som van de punten van alle
    extern gescoorde vragen, geen default; `MAXSCORE` = dezelfde som. `human` zodra één vraag
    door een mens wordt gescoord, anders `externalMachine`;
  - gemengd: per vraag `SCORE_<antwoordnaam>` (bij een botsing `_2`, `_3`, …); `SCORE` en
    `MAXSCORE` dekken het automatische deel;
  - nooit `external-scored` op een outcome die de regels zetten.
- **Verhuist een outcome**, dan zegt de melding van de handeling dat erbij (ook bij verwijderen):
  - "The score of “…” is now stored in SCORE_RESPONSE_3, a score of its own, because SCORE is now
    the automatically scored part."
  - "The score of “…” and “…” now goes into SCORE, the score of the item, because nothing in the
    item is scored automatically any more. The split per question is gone."

  `Ctrl+Z` draait handeling en verhuizing samen terug.

## 4. Adaptief door de hintknop: wat de auteur ziet

| Moment | Zichtbaar |
|---|---|
| Invoegen | melding (§2.5), vinkje aan in de popover, `adaptive` aangevinkt bij Item |
| Daarna | het vinkje in de popover en in Properties; de regel in XML-weergave |
| Vinkje uit | waarschuwing in Problems met F8 naar het vinkje |
| Try it | "The item is not finished: the student can answer again, and the score does not count yet." |

## 5. Scoring in XML (ADR 0029, met ADR 0032)

De editor schrijft de vorm van ADR 0029; hier alleen wat 3c raakt. De spec-analist beheert de
exacte tekst in de ADR; bij verschil wint de ADR.

### 5.1 Eén slider, exacte sleutel, niet adaptief → template
```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer">
  <qti-correct-response><qti-value>85</qti-value></qti-correct-response>
</qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
…
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
```
Voorwaarden: precies één interactie, met de naam `RESPONSE`, geen bereik, geen feedback, niet
adaptief.

### 5.2 Regelvorm "bereik" (slider, ADR 0029 §2)
```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer">
  <qti-correct-response><qti-value>85</qti-value></qti-correct-response>
</qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1">
  <qti-default-value><qti-value>0</qti-value></qti-default-value>
</qti-outcome-declaration>
<qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float">
  <qti-default-value><qti-value>1</qti-value></qti-default-value>
</qti-outcome-declaration>
…
<qti-response-processing>
  <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value>
  <qti-response-condition>
    <qti-response-if>
      <qti-and>
        <qti-gte><qti-variable identifier="RESPONSE"/><qti-base-value base-type="integer">80</qti-base-value></qti-gte>
        <qti-lte><qti-variable identifier="RESPONSE"/><qti-base-value base-type="integer">90</qti-base-value></qti-lte>
      </qti-and>
      <qti-set-outcome-value identifier="SCORE">
        <qti-sum><qti-variable identifier="SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-sum>
      </qti-set-outcome-value>
    </qti-response-if>
  </qti-response-condition>
</qti-response-processing>
```
- De `base-type` van beide grenzen is die van de respons (`integer` of `float`); lo ≤ hi; de
  grenzen tellen mee.
- `qti-correct-response` = de sleutel van de auteur als die in [lo, hi] ligt, anders het midden,
  naar beneden afgerond op een stap. Die waarde is voor de getoonde oplossing en AUTH-01.
- Het bereik staat alleen in de regel; de editor herkent lo en hi bij openen uit de regel.
- Een bereik kan nooit via de template: een item met alleen deze slider krijgt de standaardvorm.

### 5.3 Adaptief-veilige vorm met hintknop (ADR 0029 §2a)
```xml
<qti-assessment-item … adaptive="true" …>
  <qti-response-declaration identifier="HINTREQUEST" cardinality="single" base-type="boolean"/>
  …
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"/>
  <qti-item-body>
    <p>Stuck on the floor plan? <qti-end-attempt-interaction response-identifier="HINTREQUEST"
        title="Show hint" count-attempt="false"/></p>
    <qti-feedback-block identifier="HINT_HINTREQUEST" outcome-identifier="FEEDBACK" show-hide="show">
      <qti-content-body>Think of where the windows are.</qti-content-body>
    </qti-feedback-block>
    …
  </qti-item-body>
  <qti-response-processing>
    <!-- 1. SCORE naar 0 en de scoringsregels, ongewijzigd (alleen als er iets automatisch scoort) -->
    <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value>
    <qti-response-condition>…</qti-response-condition>
    <!-- 2. per hintknop: de hint komt bij FEEDBACK en blijft zichtbaar -->
    <qti-response-condition>
      <qti-response-if>
        <qti-variable identifier="HINTREQUEST"/>
        <qti-set-outcome-value identifier="FEEDBACK">
          <qti-multiple><qti-variable identifier="FEEDBACK"/><qti-base-value base-type="identifier">HINT_HINTREQUEST</qti-base-value></qti-multiple>
        </qti-set-outcome-value>
      </qti-response-if>
    </qti-response-condition>
    <!-- 3. afronding: een inzending zonder hintknop maakt het item af -->
    <qti-response-condition>
      <qti-response-if>
        <qti-or>
          <qti-is-null><qti-variable identifier="HINTREQUEST"/></qti-is-null>
          <qti-not><qti-variable identifier="HINTREQUEST"/></qti-not>
        </qti-or>
        <qti-set-outcome-value identifier="completionStatus"><qti-base-value base-type="identifier">completed</qti-base-value></qti-set-outcome-value>
      </qti-response-if>
    </qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>
```
- `count-attempt="false"` is de standaard van een nieuwe hintknop (een hint kost geen poging).
- Bij meer hintknoppen: één regel 2 per knop; regel 3 is een `qti-and` van de `qti-or`'s.
- `completionStatus` is ingebouwd en wordt niet gedeclareerd.
- Scoort niets automatisch, dan vervalt blok 1 en zet de regel `SCORE` niet (§5.4).
- Een knop met *finishes the question* heeft geen regel 2; regel 3 blijft.

### 5.4 Externe scoring
Niets automatisch (drawing 3 punten, upload 10 punten):
```xml
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" external-scored="human" normal-maximum="13"/>
<qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float">
  <qti-default-value><qti-value>13</qti-value></qti-default-value>
</qti-outcome-declaration>
```
Gemengd (er is een automatisch gescoorde slider):
```xml
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1">…0…</qti-outcome-declaration>
<qti-outcome-declaration identifier="MAXSCORE" …>…1…</qti-outcome-declaration>
<qti-outcome-declaration identifier="SCORE_RESPONSE_3" cardinality="single" base-type="float" external-scored="human" normal-maximum="3"/>
<qti-outcome-declaration identifier="SCORE_RESPONSE_4" cardinality="single" base-type="float" external-scored="human" normal-maximum="10"/>
```
Rubric (AUTH-12), direct na de interactie:
```xml
<qti-rubric-block use="scoring" view="scorer"><qti-content-body><p>…</p></qti-content-body></qti-rubric-block>
```

## 6. PCI lossless (ADR 0032 punt 4)

### 6.1 Uitgangspunt
De PCI is geen getypeerd model dat opnieuw wordt uitgeschreven. `packages/qti-model` bewaart het
element met alles erin (commentaar, witruimte, aanhalingstekens, onbekende attributen en
elementen, volgorde) en de editor **wijzigt ter plekke**: een gewijzigde attribuutwaarde vervangt
alleen die waarde; een nieuw attribuut komt achteraan; een verwijderd attribuut verdwijnt met
zijn witruimte. Alleen als de auteur de volgorde van instellingen wijzigt, wordt de begintag
opnieuw geschreven; alleen als een kind verandert (prompt, modules, markup, variabelen), dat
kind.

### 6.2 Controle bij openen
Bij het openen van elk bestand met een PCI serialiseert de editor het ongewijzigde model en
vergelijkt met wat er op schijf stond.
- Gelijk (C14N-gelijk is de eis; byte-gelijk het doel): op de kaart "Checked on opening: written
  back unchanged", en in de melding bij openen.
- Niet gelijk: een **waarschuwing in Problems** ("The editor cannot write this file back exactly;
  N places differ") met de verschillen, vóór de auteur iets wijzigt. Opslaan blijft mogelijk
  (ADR 0013); het opslaandialoog toont dan ook die verschillen.

### 6.3 Diff bij opslaan
`Ctrl+S` op een geopend bestand met een PCI opent eerst een dialoog (focus op *Save*; `Esc`
annuleert en zet de focus terug):
- kop: "N lines change; the other K lines stay exactly as they were, comments and spacing
  included";
- een lijst per wijziging in gewone taal: `data-selected_color: “green” → “blue”`,
  `secondary-configuration="…" added`, "the text in qti-prompt";
- de gewijzigde regels zelf, oud (−) en nieuw (+).

Is er niets gewijzigd, dan geen dialoog: "Nothing to save: … is exactly as it was opened." Na
opslaan herhaalt de statusregel de wijzigingen. De vergelijking is altijd met het bestand zoals
het geopend is (of het laatst is opgeslagen).

### 6.4 Status van modulebestanden (overname uit B)
Per `primary-path`, `fallback-path` en per `module` uit de configuratie:

| Status | Wanneer | Waar | Problems |
|---|---|---|---|
| *in the package* | het pad bestaat in het pakket (ook zonder `.js`) | kaart en modulelijst, groen | — |
| *from the internet* | het pad is een `http(s)`-URL | idem, met waarschuwingskleur | waarschuwing (primary), hint (fallback): "needs a connection during the test" |
| *not in the package* | anders | idem, foutkleur | fout: "The question cannot load" |

De status is tekst, niet alleen kleur.

### 6.5 ADR 0010: `fallback-configuration`
- Een geopend bestand met `fallback-configuration` op `qti-interaction-modules` blijft zo staan
  tot de auteur kiest. Problems geeft een fout (het bestand is zo niet XSD-geldig; export is
  geblokkeerd, opslaan niet).
- **Eén gedrag** (overname uit A): de fout in Problems en `F8` leiden naar dezelfde knop in
  Properties › *Modules*: *Change into secondary-configuration…*. De knop opent een bevestiging:
  wat er staat, wat de editor ervoor schrijft, "This changes your file; nothing else in it is
  touched. Ctrl+Z puts it back." *Change it* / *Cancel*.
- Na bevestiging: `secondary-configuration="<waarde>"` op dezelfde plek, het oude attribuut weg,
  focus op *Fallback configuration*.
- Staat er al een andere `secondary-configuration`, dan geen omzetting: de melding vraagt de
  auteur te kiezen welke blijft.
- De editor schrijft zelf alleen `secondary-configuration`.

## 7. Per instelling de XML

### 7.1 Slider
| Instelling | XML |
|---|---|
| Runs from/to | `lower-bound="0" upper-bound="100"` (verplicht) |
| Step | `step="5"`; weggelaten bij 1 |
| Write the value at each step | `step-label="true"`; anders weggelaten |
| Direction | `orientation="horizontal"` / `"vertical"`; "as the player shows it" = weggelaten |
| Turn it round | `reverse="true"`; anders weggelaten |
| Answer is | `base-type="integer"` / `"float"` op de declaratie |
| Starts at | `<qti-default-value><qti-value>20</qti-value></qti-default-value>` in de declaratie |
| Correct value | `<qti-correct-response><qti-value>85</qti-value></qti-correct-response>` |
| A range | §5.2 |

### 7.2 Media
```xml
<qti-media-interaction response-identifier="RESPONSE" autostart="false" min-plays="1" max-plays="2"
    loop="true" coords="10,10,200,120" data-qti-media-player-controls="false"
    data-qti-media-player-pause-count="2" data-qti-media-player-pause-delay="5"
    data-qti-media-player-pause-duration="30">
  <qti-prompt>Listen to the explanation.</qti-prompt>
  <video width="320" height="180" controls="controls">
    <source src="media/rainforest.mp4" type="video/mp4"/>
    <source src="media/rainforest.webm" type="video/webm"/>
    <track kind="subtitles" src="media/rainforest.en.vtt" srclang="en" label="English" default="default"/>
  </video>
</qti-media-interaction>
```
| Instelling | XML |
|---|---|
| It starts | `autostart` altijd geschreven |
| at least / at most | `min-plays`, `max-plays`; 0 = weggelaten |
| at the end | `loop="true"`; anders weggelaten |
| Shown as | `audio` / `video` / `object` (`data`, `type`) |
| Show play, pause and volume | `controls="controls"` op het element |
| Size | `width`, `height` (video) |
| Tekstspoor | `track` met `kind`, `src`, `srclang`, `label` (weg als leeg), `default="default"` |
| Player of the test | de vier `data-qti-media-player-*`, elk weggelaten als leeg |

### 7.3 Drawing
```xml
<qti-drawing-interaction response-identifier="RESPONSE">
  <qti-prompt>…</qti-prompt>
  <img src="images/floorplan.svg" alt="Floor plan of a flat with five rooms." width="560" height="320"/>
</qti-drawing-interaction>
```
*Stored as* `picture`: `<picture><source srcset="…" type="…"/><img …/></picture>`; `object`:
`<object data="…" type="…" width="…" height="…">beschrijving</object>`.

### 7.4 Upload
`<qti-upload-interaction response-identifier="RESPONSE" type="application/pdf image/png">`; geen
rijen = geen `type`.

### 7.5 End attempt
`<qti-end-attempt-interaction response-identifier="HINTREQUEST" title="Show hint"
count-attempt="false"/>` binnen een alinea; `count-attempt` wordt altijd geschreven. Rest: §5.3.

### 7.6 PCI (nieuw)
```xml
<qti-portable-custom-interaction response-identifier="RESPONSE" module="exampleLikertScale"
    custom-interaction-type-identifier="urn:fdc:example.com:202308:pci:likertScale"
    data-label-min="Very poorly" data-label-max="Very well">
  <qti-prompt>How well do you know this?</qti-prompt>
  <qti-interaction-modules primary-configuration="modules/module_resolution.js"
      secondary-configuration="modules/fallback_module_resolution.js">
    <qti-interaction-module id="likert" primary-path="modules/likert.js" fallback-path="…"/>
  </qti-interaction-modules>
  <qti-interaction-markup>…</qti-interaction-markup>
  <qti-template-variable template-identifier="PRICE"/>
  <qti-context-variable identifier="QTI_CONTEXT"/>
</qti-portable-custom-interaction>
```
Volgorde van de kinderen volgt de XSD: prompt, modules, markup, template-variabelen,
context-variabelen, stylesheets, catalog-info. Een instelling = `data-<naam>="<waarde>"`.

## 8. Regels en hoe de UI ze toont
Zie de tabel onderaan [kaart.md](kaart.md). Nieuw ten opzichte van de variant: sleutel buiten het
bereik (waarschuwing), modulebestand niet in het pakket (fout) of van internet (waarschuwing),
hintknop in een niet-adaptief item (waarschuwing met F8 naar het vinkje in de popover), de
laatste hintknop weg (aanbod om niet-adaptief te worden).

## 9. Open punten voor andere teamleden
- **qti-spec-analist**: het waardebereik van de vier `data-qti-media-player-*`-attributen (de
  dekkingsmatrix noemt alleen de namen); tot dan vrije invoer met de aanduiding "uncertain".
- **model-dev**: ter plekke wijzigen van een PCI-element met behoud van de brontekst (§6.1), de
  openingscontrole (§6.2) en de herkenning van de regelvormen bereik en §2a bij openen.
- **conformance-tester**: de C14N-test voor PCI-round-trip (ADR 0032 punt 4) in CI; `xmllint`
  staat niet op de ontwikkelmachine, het prototype test met byte- en boomvergelijking.
- **Stap 4/8**: hoe het automatische en het extern gescoorde deel één itemscore worden.
- **Stap 5**: meer feedback dan het ene hintblok; de herkenbare feedbackvorm (ADR 0014).
- **Stap 7**: alternatief voor drawing en PCI. **Stap 10**: modules aan het pakket toevoegen.

## 10. Waar het prototype afwijkt van deze spec
- Statisch en zonder i18n-bibliotheek: de sleutels van §1.2 staan in `SENT` in `bron/app.js` en
  worden met één functie gevuld. De terugval per locale (§1.1 punt 6) zit er niet in.
- De pagina wordt bijgewerkt met een eigen morph-functie; in de bouw doet React dat.
- Eén undo-niveau.
- De openingscontrole draait op het ene voorbeeldbestand; het geval "niet gelijk" (§6.2) is niet
  te zien. De vergelijking is byte- en boomgelijkheid, geen C14N.
- Wijzigt een kind van de PCI, dan schrijft het prototype de hele inhoud van het element opnieuw
  (de begintag blijft); de bouw schrijft alleen dat kind (§6.1).
- De laatste hintknop weg: het prototype zet het item direct terug naar niet-adaptief, met een
  melding en `Ctrl+Z`; de spec vraagt een aanbod (§2.5).
- Geen player: Try it van media, drawing en PCI is nagebootst.
- De scoringskeuze *automatically* voor media en een nieuwe PCI is uitgeschakeld met een
  verwijzing naar stap 4.
- Invoegen gebeurt na het laatst bewerkte blok; de hintknop komt aan het eind van die alinea, niet
  op de cursor.
- De melding over afwijkende `loop` op het media-element ontbreekt.

## 11. Hoe getest (prototype)
`bron/test-paths.mjs` (zes paden, alleen toetsenbord) en `bron/test-extra.mjs` (zeldzame opties,
muis, axe), elk in Chromium en WebKit; zie [bron/README.md](bron/README.md).

- Toetsenbord: 543 toetsaanslagen per engine, de focus valt nooit op `body` en verlaat het veld
  nooit tijdens een wijziging (herstelpunt: Tab uit een gewijzigd zinsveld gaat naar het volgende
  veld).
- axe-core 4.14 op 29 toestanden per engine: geen overtredingen.
- XML: 22 bestanden (elf toestanden × twee engines) geldig met `spec/tools/validate.mjs`
  (libxml2) en `spec/tools/validate-xerces.mjs`.
- PCI: het opgeslagen bestand is byte voor byte het geopende bestand met alleen de gewijzigde
  waarde vervangen (de eigen aanhalingstekens blijven).
- De hintregel is vergeleken met `docs/besluiten/voorbeelden/0029-adaptief-bereik-extern.xml`.

### 11.1 Eisen aan de tests in de bouw (CI)
| Test | Spec |
|---|---|
| Elke instelling uit §7 → XML, XSD-geldig met beide validators | QTI 3.0.1 XSD; ADR 0013 |
| Bereik: regelvorm, grenzen in het base-type, sleutel in het bereik, herkenning bij openen | ADR 0029 §2, §4 |
| Hintknop: één undo-punt; RP volgens §2a; RP-engine: hint → geen `completed`, gewone inzending → `completed`, SCORE loopt niet op over pogingen | ADR 0029 §2a; info §2.2.2.3, §2.5 |
| Externe scoring: beide gevallen, de verhuizing en de melding; nooit `external-scored` op een outcome die de RP zet | ADR 0029 §5; Implementation Guide, External Scoring |
| PCI: openen → opslaan zonder wijziging is C14N-gelijk voor elk officieel PCI-voorbeeld | ADR 0032 punt 4 |
| PCI: één instelling wijzigen → alleen die waarde verschilt | ADR 0032 punt 4 |
| `fallback-configuration`: blijft staan tot bevestiging; daarna `secondary-configuration` | ADR 0010 |
| MINMAX-04/05, PCI-01/02/03, ALT-01, AUTH-01/08/12, LABEL-01 | regelcatalogus |
| Elke zin: één sleutel, alle plaatshouders gevuld, hoogstens zes velden; terugval bij `null` | ADR 0032 punt 5 |
| Tab uit een gewijzigd zinsveld komt op het volgende veld (Chromium en WebKit) | jury 3c, herstelpunt |
| axe op elke toestand; alleen-toetsenbord-paden | WCAG 2.2 AA |
