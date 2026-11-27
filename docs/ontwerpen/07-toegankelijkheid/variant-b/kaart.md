# Variant B (stap 7) — kaart: waar zit elk element en attribuut

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron en tests:
[bron/](bron/). Volledigheid volgt [spec-brief.md](../spec-brief.md)
(`spec/coverage/catalog-toegankelijkheid.json`).

**Klikbaar** = zit in het prototype en is getest in `bron/paths.mjs`. **Ontwerp** = de plek staat
vast in dit ontwerp, maar is niet uitgewerkt in het prototype.

## Leeswijzer

Het model is het tabblad **Controleren** van Word: opmerkingen in de kantlijn, Toegankelijkheid
controleren, Voorlezen, en het deelvenster Alternatieve tekst.

| Waar | Wat |
|---|---|
| Selectie + **Shift+F10** (of rechtsklik) | Menu op de geselecteerde woorden: *Add to the glossary…*, *Translate…*, *How … sounds…*, *Don’t read … aloud*, *Emphasise … for key-word emphasis*, *Language of …*, *Alternatives for paragraph n…*. Zonder selectie geldt het woord onder de cursor (zoals Word) |
| Shift+F10 op een plaatje of formule | *Edit alt text*, *Mark as decorative*, *Long description…*; *Say how it sounds…*, *Don’t read aloud* |
| Werkbalk | *Alternatives…* (Ctrl+Alt+M), *Read aloud* (Ctrl+Alt+Space, als in Word), *Materials…*, *Show markup*, *QTI names* |
| Kantlijn (**markeringen**) | Ballonnen per alinea: elke alternatieve inhoud, elke uitspraak, elk "not read aloud"; Enter op een ballon bewerkt hem. *Show markup* zet ze uit |
| Op het vel | Dubbel onderstreept = alternatieve inhoud (catalogus); gestippeld groen = uitspraak; gearceerd = niet voorlezen; ballonicoon links = alinea met alternatieven |
| Properties › *Accessibility* | Per gekozen ding: alinea, woord, plaatje (alt-tekstpaneel), formule, of de vraag zelf |
| **Accessibility check** (dock) | Fouten, waarschuwingen en tips, elk met een **aanbevolen actie** als knop |
| *Read aloud*-balk | Wat een stem zegt, per stuk, als voorleestool of als schermlezer; Play/Stop met de stem van de browser |
| Statusbalk › *Simulate PNP* | Een profiel aanvinken (of kiezen) en zien wat er verandert: lijst + studentweergave + voorleeslijst |
| Statusbalk › *XML* | Alleen-lezen |

## Catalogus (`info§5.26`–`§5.29`, `§5.63`, `§7.15`)

Elke alternatieve inhoud is een kaart in een catalogus die bij één stuk inhoud hoort. De docent kiest
alleen **wat voor alternatief** en levert tekst of een bestand; de editor maakt catalogus, id,
kaart en verwijzing.

| Spec | Waar | Status |
|---|---|---|
| `qti-catalog-info` | Gemaakt zodra er een kaart is; leeg = weggelaten | Klikbaar |
| `qti-catalog` `id`! | Gemaakt: `alt-p1` (alinea), `glossary-average-speed` (woord); *QTI names* toont het | Klikbaar |
| `data-catalog-idref` | Gemaakt op de alinea (`p`) of op een `span` rond de woorden | Klikbaar |
| Meerdere verwijzingen naar één catalog | *Also link the other 2 places where “average speed” appears* (glossary) en de tip in de check *Link every “…”* | Klikbaar |
| `qti-card` `support`! | *Alternative for … › Kind*, gegroepeerd: Watch or listen (sign-language, audio-description, transcript), Read (simplified-language-portions, additional-directions, keyboard-directions, linguistic-guidance, long-description, spoken), Words (glossary-on-screen, keyword-translation), Other formats (braille, tactile, high-contrast, simplified-graphics). Al toegevoegde soorten zijn uitgeschakeld (CAT-02) | Klikbaar |
| ↳ eigen support `ext:naam` | *Kind › Own support…* + naam | Klikbaar |
| ↳ `xml:lang` op de kaart | *Language of this alternative* | Klikbaar |
| `qti-html-content` | *Text* (platte tekst; opmaak en MathML met de editor van stap 2) | Klikbaar (tekst) |
| `qti-file-href` `mime-type`! | *File*: keuze uit het pakket, type ingevuld uit het bestand. Een nieuw bestand toevoegen is stap 10 | Klikbaar |
| ↳ meer bestanden op één kaart | *Add another file* (bijv. mp4 + webm) | Ontwerp |
| `qti-card-entry` | *Translate “…”*: één rij per taal | Klikbaar |
| ↳ `xml:lang` | Taalkeuze per rij | Klikbaar |
| ↳ `default` | Keuzerondje *Default* per rij (één tegelijk, CAT-02) | Klikbaar |
| ↳ vrije `data-*` | *More › Labels for players* als naam-waardelijst (bijv. `data-video-label`) — ADR 0014 | Ontwerp |
| ↳ card-entries voor andere supports | *Alternative › Add a language version* (bijv. twee gebarentalen) | Ontwerp |
| Catalog in stimulus, feedback, template-block, rubric block, PCI, test feedback | Dezelfde opdrachten in die inhoud; de catalog hoort bij dat document | Ontwerp |
| Bewerken / verwijderen | Enter op de ballon → dezelfde dialoog met *Remove this alternative* / *Remove from the glossary*; de laatste kaart weg = catalog en verwijzing weg | Klikbaar |

### De gewone handelingen

| Handeling | Wat de editor schrijft | Status |
|---|---|---|
| Glossary op een woord | `span data-catalog-idref` + kaart `glossary-on-screen` | Klikbaar |
| Vertaling van een woord | kaart `keyword-translation` met entries per `xml:lang`, in dezelfde catalog als de glossary | Klikbaar |
| Gebarentaalvideo bij een alinea | kaart `sign-language` met `qti-file-href` video/mp4 | Klikbaar |
| Vereenvoudigde tekst, extra instructies, lange beschrijving, … | kaart met `qti-html-content` | Klikbaar |
| Voorleestekst in plaats van de tekst | kaart `spoken` (Read: *Text to read aloud instead*); Read aloud en Simulate PNP gebruiken hem | Klikbaar |

## Companion materials (`info§5.33`, *Materials…*)

| Spec | Waar | Status |
|---|---|---|
| `qti-companion-materials-info` | *Materials…*; op het vel "Students may use: …" | Klikbaar |
| `qti-calculator` › `qti-calculator-type` | *A calculator › Kind*: Basic (+ − × ÷) / Standard / Scientific / Graphing | Klikbaar |
| ↳ `qti-description`! | *Description* (leeg: "Basic calculator") | Klikbaar |
| ↳ `qti-calculator-info` (`qti-file-href`, `qti-resource-icon`, `mime-type`, `label`) | *More › Calculator from a file* | Ontwerp |
| `qti-rule` › `qti-description`, `qti-rule-system-si` | *A ruler of [30] cm, marks every [1 mm]*: `qti-minimum-length` 30 (geen unit), `qti-major-increment unit="Centimeter"` 1, `qti-minor-increment unit="Millimeter"` 1 | Klikbaar (XSD-gevalideerd in `materials.xml`) |
| ↳ `qti-rule-system-us` (Inch, Foot, Yard, Mile) | *More › Inches* | Ontwerp |
| `qti-protractor` › `qti-increment-us` (Degree) | *A protractor, marks every 1°* | Klikbaar |
| ↳ `qti-increment-si` (Radian), Minute/Second | *More* | Ontwerp |
| `qti-digital-material` (`qti-file-href`, `qti-resource-icon`, `mime-type`, `label`) | *Insert › File for students* (stap 9); model en XML staan klaar | Ontwerp (XSD-gevalideerd) |
| `qti-physical-material` | *Things on the table (one per line)* | Klikbaar |
| Eigen elementen (andere namespace) | Gelezen en bewaard | Ontwerp |
| Volgorde | De editor schrijft altijd calculator, rule, protractor, digital, physical | Klikbaar |

## Voorlezen (`impl` §5, `info§5.20.9`, `§5.20.10`, data-ssml 1.0)

| Spec | Waar | Status |
|---|---|---|
| `data-qti-suppress-tts` | *Don’t read “…” aloud* (menu) en *Reading aloud* in Properties: Read aloud / **Not by read-aloud tools** (`computer-read-aloud`) / Not by screen readers (`screen-reader`) / Never (`all`). Het menu kiest `computer-read-aloud`, zodat blinde kandidaten de formule wel houden | Klikbaar |
| ↳ op een formule | Een `span` rond de `math` (ADR 0019 §5) | Klikbaar |
| ↳ op een alinea | Properties van de alinea | Klikbaar |
| ↳ kinderen niet tegenspreken | Een woord in een "never"-alinea kan niet "read aloud" krijgen (ontwerp: keuze uitgeschakeld met reden) | Ontwerp |
| `data-ssml` `sub` (`alias`!) | *How “km/h” sounds › as these words* | Klikbaar |
| ↳ `say-as` `interpret-as` | *as separate letters / a number / an ordinal / a date / a time / a phone number* | Klikbaar |
| ↳ `phoneme` (`ph`, `alphabet` ipa/x-sampa) | *sounding like … [IPA/X-SAMPA]*; de dialoog zegt dat browserstemmen het negeren | Klikbaar |
| ↳ `phoneme` `type` (ruby) | *More* | Ontwerp |
| ↳ `break` (`strength`, `time`) | *Short pause before it* (medium); sterkte/tijd onder *More* | Klikbaar (medium) |
| ↳ `prosody` `rate` | *Speed*: very slow … very fast; percentage onder *More* | Klikbaar (woorden) |
| Escapen (SSML-01) | De editor schrijft één vorm: enkele aanhalingstekens rond het attribuut, JSON binnenin; lezen accepteert alle vier | Klikbaar (schrijven) |
| Alle plekken tegelijk | *The same for the other 3 places where “km/h” appears* | Klikbaar |
| Beluisteren | *Listen* in de dialoog en *Read aloud*-balk (Web Speech API van browser/OS) + altijd de tekst "Will say: …" | Klikbaar |
| SSML-elementen (`speak`, `p`, `s`, `say-as`, `phoneme`, `sub`, `voice`, `emphasis`, `break`, `prosody`, `mark`, `audio`) | Gelezen, bewaard, getoond als gestippeld woord met ballon "SSML: …"; bewerken alleen via More options / Alt+Q (ADR 0014) | Ontwerp |
| Kaart `spoken` | Zie catalogus | Klikbaar |

## ARIA (`info§5.2`, `vocab§1.1.1.4–5`)

| Spec | Waar | Status |
|---|---|---|
| `aria-label` | *For screen readers (ARIA) › Label*; op een formule *Read as* | Klikbaar |
| `aria-describedby` | *Described by*: keuze uit inhoud met een id (IDREF-01 kan niet ontstaan) | Klikbaar |
| `aria-live` | *Announce changes*: no / when idle (polite) / at once (assertive) | Klikbaar |
| `aria-hidden` | *Hide from screen readers* | Klikbaar |
| `role` | *All ARIA attributes › Role* (met suggesties) | Klikbaar |
| Overige 42 `aria-*` (`aria-labelledby`, `-controls`, `-owns`, `-flowto`, `-details`, `-errormessage`, …) | Algemene attributenlijst, één control per attribuut (ADR 0008); IDREF(S) met een keuzelijst | Ontwerp |
| `aria-keyshorts` | Niet aangeboden (ADR 0011) | — |
| `data-qti-aria-*` | Algemene lijst: een ARIA-attribuut dat QTI op dat element niet kent, wordt `data-qti-aria-<naam>` | Ontwerp |
| `data-qti-a11y-content-role` | *This text is*: normal / orientation for screen-reader users / a long description | Klikbaar |
| ARIA-01 / ARIA-02 | Rol-keuze toont alleen toegestane rollen per element | Ontwerp |

## Overige haken

| Spec | Waar | Status |
|---|---|---|
| `img` `alt` | Alt-tekstpaneel: *Description* | Klikbaar |
| Decoratief (`alt=""`) | *Mark as decorative* (paneel, menu en aanbevolen actie in de check) | Klikbaar |
| "nog niet beschreven" | `alt=""` + `data-qte-needs-description` = ALT-01 (ADR 0019) | Klikbaar |
| `longdesc` / kaart `long-description` | *Long description…* opent een kaart `long-description` | Klikbaar |
| `hotspot-label`, `object-label`, `track` | In de editors van stap 3b/2; AUTH-09 komt in dezelfde check met *Describe this area* | Ontwerp |
| `qti-keyword-emphasis` | *Emphasise … for key-word emphasis*; op het vel gestippeld kader | Klikbaar |
| `qti-visually-hidden` | Properties › *Only for screen readers* (klassenkiezer stap 2) | Ontwerp |
| `lang` (inhoud) / `xml:lang` (item, kaart, entry) | *Language of “…”*, alinea-taal, *Language of the question* (ADR 0016) | Klikbaar |
| `dir`, ruby | Stap 2 | Ontwerp |

## Accessibility check

| Bevinding | Ernst | Aanbevolen actie |
|---|---|---|
| ALT-01 plaatje zonder beschrijving | error | *Add a description* · *Mark as decorative* |
| Taal van de vraag ontbreekt (voorstel) | warning | *Set language: English* |
| CAT-01 verwijzing zonder catalog | error | *Remove the link* |
| Catalog zonder kaart, bestandskaart zonder bestand (voorstel) | warning | — (dialoog opent bij klik) |
| CAT-02 twee defaults | error | Kan in de dialoog niet ontstaan |
| CAT-03 bestand niet in het pakket | error | Alleen bij geïmporteerd werk |
| Vertaling zonder taal (voorstel) | warning | — |
| IDREF-01 `aria-describedby` wijst naar niets | error | — |
| Formule zonder voorleestekst | tip | *Say how it sounds* · *Don’t read it aloud* |
| Glossary-woord elders niet gekoppeld | tip | *Link every “…”* |
| AUTH-09, SSML-01, ARIA-01/02, LABEL-01 | uit de regelcatalogus, in dezelfde lijst | Ontwerp |

## Simulate PNP (ADR 0014, spec-brief §6)

| PNP-support | Wat de simulatie laat zien | Status |
|---|---|---|
| sign-language | Videoblok onder de alinea | Klikbaar |
| spoken (read-aloud tool / screen reader) | Voorleeslijst met overgeslagen delen en uitspraak; Play | Klikbaar |
| glossary-on-screen | Woord gemarkeerd met de definitie | Klikbaar |
| keyword-translation (taal) | Vertaling tussen haakjes; default als de taal ontbreekt | Klikbaar |
| simplified-language-portions, additional-directions, long-description, audio-description | De kaartinhoud in de tekst | Klikbaar |
| high-contrast | De high-contrastversie van het plaatje | Klikbaar |
| keyword-emphasis | De woorden benadrukt | Klikbaar |
| calculator-on-screen | De rekenmachine in de werkbalk van de student, of "this question offers none" | Klikbaar |
| braille, tactile, transcript, linguistic-guidance, keyboard-directions, eigen `ext:` | In de lijst *What changes* | Ontwerp (alleen lijst) |
| magnification, answer-masking, line-reader, extra tijd, … | "need nothing from the author" | Klikbaar (tekst) |
| Presets | Nothing · Sign language + text-to-speech · Screen reader · Second language (Spanish) · Dyslexia | Klikbaar |
