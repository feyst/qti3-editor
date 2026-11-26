# Spec-brief ontwerpstap 9 — stimuli en companion materials

Spec-kant van de brief, door de `qti-spec-analist` (2026-11-26). Bron: ASI 3.0.1-XSD, Information
Model (`info`) en Implementation Guide (`impl` §3.7). Volledige lijst: `spec/coverage/stimulus.json`
(3 elementen, 67 attribuutrijen) en de companion materials in `catalog-toegankelijkheid.json`.
Regel-id's verwijzen naar [validatieregels.md](../../validatieregels.md).

## 1. De stimulus als eigen document

```
qti-assessment-stimulus  @identifier! @title! @xml:lang @label @tool-name @tool-version @data-*
  qti-stylesheet*
  qti-stimulus-body                      (+ ARIA en inhoudsattributen, nieuw in 3.0.1)
  qti-catalog-info?
```

specRef: `info§4.3#Root_AssessmentStimulus`, `info§5.137#Data_StimulusBody`.

**Inhoud van `qti-stimulus-body`** (content set `set-23`, 27 elementen): de HTML-blokken uit stap 2
(`p`, koppen, lijsten, tabellen, `div`, `figure`, `audio`, `video`, HTML5-secties …), MathML en
`xi:include`. **Geen** interacties, feedback, template-content, printed variables of rubric blocks,
en net als het item body geen losse tekst of inline-elementen op het hoogste niveau.

Valkuilen:
- Het Information Model zegt dat de stimulus body "interacties" bevat (`info§5.137`), maar de XSD
  staat dat niet toe. De XSD wint (open punt 1).
- Een stimulus heeft **geen eigen variabelen of scoring**; alles wat varieert of scoort hoort in de
  items.
- Stylesheets van de stimulus gelden alleen voor de stimulus, niet voor het item dat hem gebruikt,
  en omgekeerd (`impl` §3.7, best practice).
- Catalog-inhoud (stap 7) in de stimulus hoort bij de stimulus; `data-catalog-idref` in de
  stimulus wijst naar een catalog in de stimulus zelf (CAT-01).
- De gemeenschappelijke inhoudsattributen (`id`, `class`, ARIA, `data-*` …) op
  `qti-stimulus-body` zijn nieuw in 3.0.1; 3.0.0-materiaal heeft ze niet.

## 2. Een stimulus koppelen aan items

`qti-assessment-stimulus-ref` in het item, direct na de declaraties en template processing
(`info§7.6#Derived_AssessmentStimulusRef`): `@identifier`!, `@href`! (pad naar het
stimulusbestand), `@title`. Een item mag meerdere stimuli hebben; meerdere items mogen dezelfde
stimulus gebruiken (STIM-01).

**Waar de stimulus verschijnt** bepaalt standaard de player. Het Implementation Guide beschrijft
een manier om de plaats vast te leggen: een element in het item body (meestal een `div`) met
`data-stimulus-idref="<identifier van de stimulus-ref>"` en bij voorkeur
`class="qti-shared-stimulus"` (`impl` §3.7). Beide staan niet in de XSD of de Shared Vocabulary,
maar zijn geldig als vrij `data-*`-attribuut en klasse.

Valkuilen:
- In het pakket is de stimulus een eigen resource (`imsqti_stimulus_xmlv3p0`) en het item heeft
  er een dependency op (stap 10, PKG-03).
- De editor moet een stimulus samen met het item kunnen tonen (zoals de kandidaat het ziet) én
  apart bewerken; wijzigingen raken alle items die hem gebruiken. De editor moet dus kunnen
  laten zien welke items een stimulus gebruiken.
- Bij `href` naar een bestand buiten het pakket of zonder juiste root: fout (STIM-01, TEST-07).
- Er is geen QTI-mechanisme om in een toets "deze items horen bij deze stimulus samen" uit te
  drukken behalve via secties; dat is een ontwerpkeuze in stap 8 (bijv. een sectie per stimulus
  met `keep-together`).

## 3. Companion materials

`qti-companion-materials-info` (alleen in items, niet in stimuli of toetsen;
`info§5.33#Data_CompanionMaterialsInfo`). De volledige lijst staat in de brief van stap 7, §2:
rekenmachine (`basic`, `standard`, `scientific`, `graphing` + beschrijving + optioneel bestand),
liniaal (SI of US, minimumlengte, kleine en grote schaalverdeling met eenheid), gradenboog
(radialen of graden/minuten/seconden), digitaal materiaal (bestand + icoon), fysiek materiaal
(tekst) en eigen elementen in een andere namespace.

Aanvullend voor deze stap:
- De volgorde ligt vast: rekenmachines, linialen, gradenbogen, digitaal, fysiek, extensies.
- Bestanden (`qti-file-href`, `qti-resource-icon`) moeten in het pakket (CAT-03); de spec zegt niet
  welke resource-type ze krijgen. In de praktijk `webcontent` met een dependency vanuit het item.
- Companion materials zijn **per item**; een toets kan ze niet centraal instellen. Bij een toets met
  overal dezelfde rekenmachine moet de editor ze in elk item gelijk houden (of dat vereenvoudigen).
- `qti-calculator-type` staat in de XSD als element, niet als attribuut (`info§5.24.1`).
- Het PNP-support `calculator-on-screen` (stap 7) en `qti-calculator` horen bij elkaar: de PNP
  zegt of de kandidaat een rekenmachine krijgt, het item zegt welke.

## Validatieregels die deze stap raakt
STIM-01, TEST-07, PKG-03, CAT-01, CAT-03, EXT-01, IDREF-01.

## Open punten
Alle open punten hieronder zijn besloten volgens het advies in [ADR 0015](../../besluiten/0015-spec-onduidelijkheden-ronde-3.md).
1. **Interacties in een stimulus.** Information Model ja, XSD nee. Advies: de XSD volgen (geen
   interacties in stimuli), lezen van afwijkend materiaal geeft een validatiefout; op de
   vragenlijst voor 1EdTech.
2. **Plaatsing van de stimulus** (`data-stimulus-idref`, `qti-shared-stimulus`). Advies: de editor
   biedt "stimulus hier plaatsen" aan en schrijft beide, omdat het de enige gedocumenteerde manier
   is om de plaats vast te leggen; zonder plaatsing beslist de player.
3. **Companion materials op toetsniveau** bestaan niet in QTI 3. Advies: in de toets-samensteller
   een hulpfunctie "zelfde companion materials voor alle items", die het naar elk item schrijft.
