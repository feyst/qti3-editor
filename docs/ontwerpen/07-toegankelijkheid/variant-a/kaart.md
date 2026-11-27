# Kaart — stap 7 toegankelijkheid en catalogus, variant A "Review, as in Word"

Waar elk onderdeel uit `spec-brief.md` in de UI zit. Alles staat op vier plekken, zoals in Word:
- de **Review**-groep (werkbalk en menu Review);
- de **kantlijn** met ballonnen (alternatieven, zoals opmerkingen);
- de **Accessibility-tab** in Properties (per element; bestaat sinds ADR 0019);
- drie **taakvensters**: Accessibility check, Read aloud en Student profile.

Het model is de XML-DOM van het item zelf. Elke handeling is een kleine wijziging daarin; wat de editor niet
kent, blijft staan. Getest met C14N in `bron/run7c.mjs`.

## 1. Catalogus (spec-brief §1)

| Spec | UI | Gedrag |
|---|---|---|
| `qti-catalog-info` | ontstaat vanzelf bij het eerste alternatief, ná `qti-item-body` | verdwijnt als de laatste catalog leeg is |
| `qti-catalog/@id` | niet zichtbaar; de editor maakt `cat-<id van het element>` of `glossary-<woord>` | uniek; botst niet met element-id's |
| `data-catalog-idref` | Review › **Alternative…** (Alt+F2) op het blok of het geselecteerde woord; Glossary…; Translate word… | links in de kantlijn een balk bij het blok, een stippellijn onder een woord; CAT-01 in de check bij een verwijzing zonder catalog, met de oplossing "Remove the reference" |
| Meerdere stukken naar één catalog | Glossary/Translate: vinkje **Every place this word appears** | de ballon zegt "(2×)"; de bewerkdialoog zegt "Used in 2 places" |
| `qti-card/@support` (15 vaste) | in de dialoog Alternatives een lijst in gewone woorden: Sign language video, Text to read aloud, Simplified text, Extra instructions, Keyboard instructions, Language help, Long description, Transcript, Audio description, Braille, Tactile graphic, Simplified picture, High-contrast version, Glossary meaning, Word translation | ↑/↓ kiest; wat er al is staat erbij met "✓ added"; per catalog één kaart per support (CAT-02, de UI kan geen tweede maken) |
| `ext:naam` | gelezen en bewaard, getoond als "Other: naam" | geen invoer in het gewone pad (zelden nodig) |
| `qti-card/@xml:lang` | **Language** in de dialoog ("Same as the item" = weggelaten) | |
| `qti-html-content` | **Text** / **Caption (optional)**; een lege regel = nieuwe alinea (`<p>`) | alleen tekst; nooit interacties of printed variables (spec) |
| `qti-file-href` + `@mime-type` | **File**: keuze uit de bestanden in het pakket, gefilterd op soort (video, audio, beeld); mime-type volgt uit de extensie | CAT-03 in de check als het bestand niet in het pakket zit; nieuwe bestanden via Media (stap 2) |
| `qti-card-entry` (+ `xml:lang`, `default`, `data-*`) | **Translate word…**: per taal een rij (Language, Translation, Default, Extra data-…) | één default (CAT-02 is zo niet te schenden); vrije `data-*` als `naam=waarde` (ADR 0014) |
| Glossary | Review › **Glossary…** op een geselecteerd woord (of getypt): Word, Meaning, "Every place this word appears" | catalog `glossary-<woord>` met kaart `glossary-on-screen` |
| Keyword translation | Review › **Translate word…** | kaart `keyword-translation` in dezelfde catalog als de glossary van dat woord |
| Gebarentaal, audiodescriptie, transcript, lange beschrijving, vereenvoudigde tekst, extra/toetsenbordinstructies, taalhulp, braille, `spoken`, tactiel, vereenvoudigde/hoog-contrast-afbeelding | Review › **Alternative…** | een kaart met bestand of tekst |
| Zien welke inhoud alternatieven heeft | **ballonnen in de kantlijn**: per catalog één ballon bij het eerste anker, met de supports als labels, en Edit en Go to; View › **Show only: <support>** filtert, zoals "laat één reviewer zien" in Word; Accessibility check › **Alternatives in this item**: een tabel van inhoud × support | |
| Catalog op andere plekken (stimulus, feedback, modal feedback, template-blocks, rubric, PCI, testfeedback) | dezelfde Review-commando's in die documenten en blokken (stap 2/5/8); de catalog hoort bij het document waarin hij staat | niet nagebouwd in dit prototype |
| Sluimerende inhoud voorvertonen | View/Review › **Preview as a student…** (§6) | |

## 2. Companion materials (spec-brief §2) — Insert › Materials for the student…

Bovenaan het item staat een kopregel: "Students may use: Calculator (basic) … [Materials…]".

| Spec | UI |
|---|---|
| `qti-calculator` (`qti-calculator-type`, `qti-description`) | Kind (basic/standard/scientific/graphing) en **Description**. Een lege beschrijving wordt geweigerd, want die is verplicht. |
| `qti-calculator-info` | Gelezen en bewaard; niet aangeboden (stap 9 gaat dieper). |
| `qti-rule` (`-system-si`/`-us`, `qti-minimum-length`, minor/major increment + `@unit`) | Description, System (Metric/US), Length (in de eenheid van de grote streepjes, zonder `@unit`), Small marks en Large marks met een eenheid. De eenheden volgen het systeem. |
| `qti-protractor` (`qti-increment-si`/`-us`) | Description en Marks (graden 1°/10° of radialen). |
| `qti-digital-material` (`@mime-type`, `@label`, `qti-file-href`) | File (uit het pakket) en Label. |
| `qti-physical-material` | What (vrije tekst). |
| Vaste volgorde | De editor zet elk materiaal op zijn plaats, in welke volgorde je ze ook toevoegt (test in `run7c`). |
| Eigen elementen in een andere namespace | Gelezen en bewaard. |

## 3. ARIA (spec-brief §3) — Properties › Accessibility (n)

| Spec | UI |
|---|---|
| `aria-label` | **Screen reader label** |
| `aria-describedby` | **Described by**: alleen bestaande id's (IDREF-01). |
| `aria-live` | **Announce changes** |
| `aria-hidden` | **Hide from screen readers** ("the content stays visible") |
| `role` en de andere 45 `aria-*` | **All ARIA attributes (46)…**: één veld per attribuut, plus `role` (ADR 0008). `aria-keyshorts` wordt niet aangeboden (ADR 0011). |
| ARIA-01/02 (role op source, h1) | Validatielaag (stap 2); de keuzelijst Role is beperkt zoals in vlak.md. |
| `data-qti-aria-*` | Genoemd in de dialoog: een attribuut dat QTI op het element niet kent, gaat via Advanced › data-… (stap 2). |
| `data-qti-a11y-content-role` | **Content role**: screen-reader-orientation of long-description. |
| *n* in de tab | Telt label, beschrijving, live, verborgen, role, voorlezen, uitspraak, alternatieven, content role en klassen. |

## 4. Voorlezen en SSML (spec-brief §4)

| Spec | UI |
|---|---|
| `data-qti-suppress-tts` | Review › **Do not read aloud…** of Accessibility › Read aloud › **Do not read aloud**: Read normally / Not by read-aloud / Not by screen readers / Not at all. Op een selectie maakt de editor een span. Een formule krijgt het op de span eromheen, want MathML kent geen `data-*`. Op de pagina krijgt het een gearceerde achtergrond: het blijft zichtbaar. |
| `data-ssml` (break, phoneme, prosody, say-as, sub) | Review › **Pronunciation…** op de selectie: **Say instead** (sub/alias), **Read as** (say-as: letter by letter, number, ordinal, date, time, telephone), **Sounds like** (phoneme ph, IPA/X-SAMPA), **Speed** (prosody rate) en **Pause after** (break strength). De dialoog toont "Will be read as: …", met **Listen** en **Listen as written**. Op de pagina staat een groene stippellijn. |
| JSON in het attribuut | Schrijven in één vorm: dubbele aanhalingstekens als `&quot;` (vorm 2 van data-ssml §4.1). Lezen in alle vier de vormen, want de XML-parser lost ze op. **SSML-01** staat in de check met "Fix pronunciation…". |
| SSML-elementen (`ssml:sub`, `say-as`, …) | Gelezen en bewaard. Op de pagina krijgen ze een stippellijn met een tooltip, en voorlezen gebruikt ze (sub, say-as characters). Bewerken alleen via More options (Alt+Q, ADR 0014). |
| Voorleestekst via de catalog (`spoken`) | Alternative… › **Text to read aloud** (ook vanuit de tip bij een formule: "Add a spoken text…"). |
| Controle hoe het klinkt | Review › **Read aloud** (Ctrl+Alt+Space, zoals Word). Het taakvenster toont een transcript van wat de stem zegt: overgeslagen delen doorgestreept met de reden, uitspraak met een noot. **Play** gebruikt de stem van de browser of het besturingssysteem en markeert het stuk dat wordt voorgelezen. Accessibility › **Listen to this** leest één element voor. |

## 5. Overige haken (spec-brief §5)

| Spec | UI |
|---|---|
| `alt` op `img` | Accessibility › **Alt text**: Description en **Mark as decorative** (`alt=""`). "Nog niet beschreven" (`data-qte-needs-description`) is **ALT-01** (error) in de check, met de oplossingen "Describe…" en "Mark as decorative". |
| `longdesc`, `track`, `hotspot-label`, `object-label` | Stap 2/3; AUTH-09 wordt in de check genoemd. |
| `qti-keyword-emphasis` | Accessibility › **Emphasise for students who need it** |
| `qti-visually-hidden` | Accessibility › **Only for screen readers** |
| `lang`, `dir`, ruby | Stap 2 (taalveld). De check meldt een item zonder taal. |

## 6. PNP en Simulate PNP (spec-brief §6, ADR 0014)

View/Review › **Preview as a student…** zet het vel in de studentweergave, zonder editormarkeringen. Het taakvenster
**Student profile (PNP)** bevat:
- **Profile**, met voorkeuzes: Sign language + text-to-speech, Glossary + translation, Screen reader, Long
  descriptions + emphasis;
- vinkjes per support, in drie groepen: *How it is read* (text-to-speech, screen reader), *Alternative
  content* (de 15) en *Other* (keyword emphasis, calculator on screen);
- **Translation into** (taal);
- **What changes for this student**: een lijst die zegt wat er voor deze leerling verandert. Bijvoorbeeld
  "Sign language video for Paragraph 1", "“km/h” is read as “kilometres per hour”" en "Read-aloud skips
  Formula". De lijst wordt gemeld via de ene statusregio.

In de preview:
- Kaarten met video staan als video onder hun inhoud.
- Tekstkaarten staan als kader.
- Elk blok heeft een knop **Read aloud**, met de tekst die gezegd wordt.
- Glossarywoorden zijn knoppen (`aria-expanded`) die de betekenis en de vertaling tonen.
- Keyword emphasis wordt vet.
- De calculator staat als knop in de kopregel.

PNP-supports zonder auteursinhoud (answer masking, magnification enz.) staan er niet in: de auteur levert
daarvoor niets. Een PNP-bestand maakt de editor niet.

## 7. Controle (brief 6) — Review › Check accessibility, statusbalk, F8

Zoals de checker van Word: **Errors**, **Warnings** en **Tips**. Elke melding heeft een knop naar de plek en de
"Recommended actions" als knoppen. De statusbalk toont "Accessibility: Investigate (n)" of "Good to go". F8 gaat
naar de volgende melding.

| Regel | Melding | Acties |
|---|---|---|
| ALT-01 | Picture not described yet | Describe…, Mark as decorative |
| CAT-01 | Refers to alternatives that do not exist | Remove the reference |
| CAT-02 | Two cards for one support / more than one default | (bij lezen; de UI maakt dit niet) |
| CAT-03 | The file is not in the package | — |
| SSML-01 | Pronunciation is not valid | Fix pronunciation… |
| IDREF-01 | Described by an id that does not exist | — |
| Taal | The item has no language | — |
| Tip | Formula: read-aloud will guess | Do not read aloud, Add a spoken text… |
| Tip | The question has no alternatives | Alternative… |
| Warning | Alternatives not used by any content | — |
| AUTH-09, ARIA-01/02, EXT-01, LABEL-01 | genoemd als "checked"; de validatielaag (stap 2/3) | |
