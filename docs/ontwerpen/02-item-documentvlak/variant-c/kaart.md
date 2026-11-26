# Kaart — documentvlak, variant C ("Margin and situations")

Waar elk element en attribuut uit `spec-brief.md` (groepen A–L) in de UI zit. **P** = in het
prototype te bedienen; de rest is geplaatst maar niet uitgewerkt.

## De vaste plekken

| Plek | Wat |
|---|---|
| **Pagina** | De inhoud zoals de kandidaat hem ziet. Op het vel staat geen editortekst, alleen objectkaders (ADR 0005). |
| **Kantlijn** (links naast het vel, op het bureau) | Per blok van het item body één label: soort blok in gewone taal, voorwaarde ("only if wrong", "for: Scorer"), vlaggen (geen beschrijving, geen juist antwoord, nakijken na plakken) en badges voor taal, richting, stijlklassen en naam. Het label is de greep van het blok: klik of `Esc` selecteert het blok, pijltjes gaan van blok naar blok, `Alt+Shift+↑/↓` verplaatst, `Shift+F10` of spatie opent het blokmenu, `Enter` gaat de tekst in. Aan/uit met *View › Margin* of het vinkje boven de pagina. **P** |
| **Show as** (balk boven de pagina) | De situatie waarin je de pagina bekijkt: *Everything*, *Student: before answering*, *Student: after a wrong/correct answer*, en per rubric-doelgroep (*Scorer*, *Proctor* …). De lijst wordt uit het item afgeleid. Wat in een situatie niet getoond wordt, klapt in tot één regel "Not shown in this situation … Show everything". **P** |
| **Properties** (rechts) | Volgt de selectie. Bovenaan de eigen velden van het element; daaronder voor elk element dezelfde drie secties *Language*, *Look*, *More options · 8* (groep J en K). **P** |
| **Item-tab** (rechts) | Stylesheets en taal van het item. **P** |
| **Contextgroep** (werkbalk) | Opdrachten voor de selectie (Table, Image, Feedback, Formula, Answer box, Block ▾). **P** |
| **Structure** | De inhoudsboom, ook met wat op de pagina geen vorm heeft. **P** |
| **Alt+Q** | Zoekt opdrachten én de velden van de huidige selectie, op gewone naam of QTI-naam, en zet de focus in het veld. **P** |

## A. Tekstblokken en structuur

| Element / attribuut | Waar |
|---|---|
| `p`, `h1`–`h6`, `pre`, `address`, `blockquote` | Stijlkeuzelijst in de werkbalk · Properties › Text › Style · blokmenu › Change to · *Format › Paragraph*. De lijst toont Normal text, Heading (niveaus 1–6 als Heading/Subheading/…), Quotation, Preformatted, Address. **P** (p, twee kopniveaus, quotation) |
| `blockquote/@cite` | Properties › Text › Source. **P** (veld) |
| `hr` | *Insert › Horizontal line*; eigen kantlijnlabel "Line" |
| `div`, `section`, `article`, `aside`, `header`, `footer`, `nav` | Blokmenu › *Put in a group or section…* (keuze van soort). Op de pagina een haak in de kantlijn over de omvatte blokken met de naam erbij; in Structure een eigen niveau. Soort wijzigen in Properties › Group › Kind |
| `details` (`@open`), `summary` | *Insert › Collapsible section*: blok met een verplichte titelregel (summary) en inhoud. Properties › Collapsible › Open at start. Interacties invoegen is daarin uitgeschakeld met uitleg |
| `figure`, `figcaption` | *Insert › Image…* maakt een figuur; Properties › Image › Caption below the image. **P** Een figuur om iets anders dan een afbeelding: blokmenu › *Put in a group…* › Figure |
| `role` op `h1` (ARIA-02) | Properties › More options › Screen reader › Role: de lijst toont op een kop alleen heading, tab, presentation |
| Plaatsingsregels (geen interactie/MathML direct in blockquote/figure/details) | Invoegen wordt geweigerd met uitleg in de statusbalk, of het object wordt eronder geplaatst en dat wordt gezegd. **P** (interactie in interactie, in feedback, in bijschrift) |

## B. Inline opmaak

| Element / attribuut | Waar |
|---|---|
| `b`, `i`, `em`, `strong` | Werkbalk B/I, `Ctrl/⌘+B/I`, *Format*. **P** (b, i). B en I schrijven `strong`/`em`; "alleen visueel vet/cursief" (`b`/`i`) staat in *More text marks…* |
| Onderstrepen | Werkbalk U, `Ctrl/⌘+U` → `span class="qti-underline"`; de statusbalk zegt dat één keer. **P** |
| `sub`, `sup`, `code` | *Format › Subscript / Superscript / Code* |
| `small`, `kbd`, `samp`, `var`, `cite`, `dfn`, `abbr`, `q` (`@cite`), `span`, `label` | *Format › More text marks…*: één dialoog met gewone namen (Small print, Keyboard key, Sample output, Variable, Title of a work, Term being defined, Abbreviation, Short quotation, Plain span, Field label). Staat de cursor in zo'n markering, dan toont Properties haar als laatste stap in het kruimelpad (Item › Paragraph › Abbreviation) met de eigen velden (`abbr`: Full form = `title`; `q`: Source = `cite`) |
| `big`, `tt`, `acronym` (verouderd) | Niet aangeboden voor nieuwe inhoud. Bij lezen bewaard, zichtbaar in Structure en met *View › Formatting marks*; Properties biedt "Convert to …" (`acronym` → Abbreviation, `tt` → Code) |
| `a` (`@href`, `@type`) | *Insert › Link…* (`Ctrl/⌘+K`): adres verplicht; Properties › Link › Address, File type |
| `br` | `Shift+Enter` · *Insert › Line break* |
| `bdi`, `bdo` (`@dir`, `@title`) | *Format › Text direction…* op een selectie: Isolate / Force left-to-right / Force right-to-left |
| `ruby`, `rb`, `rt`, `rtc`, `rp` | *Format › Pronunciation guide (ruby)…*: basistekst + uitspraak; haakjes (`rp`) worden automatisch geschreven |
| Zichtbaar maken van markeringen | *View › Formatting marks* onderstreept elke inline markering gestippeld met de naam bij hover en bij de cursor; standaard uit |

## C. Lijsten

| Element / attribuut | Waar |
|---|---|
| `ul`, `ol`, `li` | Werkbalk lijstknop, *Insert › List*. **P** (ul). Properties › List › Markers: Bullets, 1 2 3, a b c, A B C, i ii iii, *All 50 styles…* → `ul`/`ol` plus `qti-list-style-type-*` |
| Geen `start`/`reversed`/`type` | Niet aangeboden; de keuzelijst Markers is de enige weg |
| `dl`, `dt`, `dd` | *Insert › Definition list*: blok met paren Term / Description; `Tab` wisselt tussen term en beschrijving |

## D. Tabellen

| Element / attribuut | Waar |
|---|---|
| `table`, `tr`, `td`, `th` | *Insert › Table…* (kolommen, rijen, kopregel, titel). Cellen zijn op de pagina te typen, `Tab` gaat naar de volgende cel. Contextgroep: + Row, + Column, Merge cells, Delete… **P** (invoegen, typen, rij/kolom erbij) |
| `caption` | Dialoog · Properties › Table › Title · direct op de pagina. **P** |
| `thead`, `th scope="col"` | Properties › Table › First row is a header row. **P** |
| `th scope="row"` | Properties › Table › First column is a header column |
| `tfoot` | Properties › Table › Last row is a totals row; wordt altijd achteraan geschreven (3.0.1) |
| `tbody` (meerdere) | Structure: *Split rows into groups*; op de pagina een dikkere lijn tussen de groepen |
| `col`, `colgroup` (`@span`) | Properties › Complex tables › Group columns… |
| `@rowspan`, `@colspan` | Contextgroep › Merge cells · Properties › Selected cell › Spans |
| `@align`, `@valign` | Properties › Selected cell › Text position |
| `@abbr`, `@axis`, `@headers`, `@scope` colgroup/rowgroup | Properties › Selected cell › Short name · Complex tables › *Which headers belong to which cells…* (kiezen uit bestaande kopcellen, dus geen losse id's typen) |
| `table/@summary` | Properties › Complex tables › Summary |
| Interacties in cellen | Cursor in een cel → *Insert question* werkt zoals in een alinea |

## E. Media

| Element / attribuut | Waar |
|---|---|
| `img` `@src`, `@alt` | *Insert › Image…*: bestand uit het pakket of van de computer (wordt naar het pakket gekopieerd), Description verplicht tenzij Decorative; "Describe later" voegt in met een probleem. Properties › Image › File, Description, Decorative. **P** |
| `img` `@width`, `@height` | Properties › Image › Width / Size and versions › Height; alleen geheel getal of percentage, andere invoer wordt geweigerd met uitleg. **P** (width) |
| `@longdesc` | Properties › Size and versions › Long description |
| `picture`, `source` (`@srcset`, `@media`, `@sizes`, `@type`, `@src`) | Properties › Size and versions › *Versions for small screens…* |
| `audio`, `video` en hun attributen | *Insert › Audio… / Video…*; blok met kantlijnlabel. Properties › Playback: Show controls, Start automatically, Repeat, Start muted, Preload, Cross-origin, Media group; video ook Poster, Width, Height. Aan/uit schrijft `true`/`false` |
| `track` (`@kind`, `@src`, `@srclang`, `@default`) | Properties › Subtitles and descriptions: lijst met + Add (bestand, soort, taal, standaard) |
| `object`, `param` | Niet aangeboden voor afbeeldingen. *Insert › Other embedded file…* voor de rest; Properties › Embedded file › File, Type, Size, Parameters (naam, waarde, DATA/REF, type). Bestaande `object`-afbeeldingen: "Convert to image" |
| `aria-keyshorts` | Niet aangeboden, bij lezen bewaard (ADR 0011) |

## F. Wiskunde

| Onderdeel | Waar |
|---|---|
| `m:math` in een zin | *Insert › Formula…* of werkbalk Σ: typen als op een rekenmachine met directe weergave, knoppen voor macht, index, breuk, wortel, pijl, en *Paste MathML or LaTeX…*. `Enter` op een formule opent hem weer. **P** |
| `m:math` als blok | Vinkje "On its own line" in dezelfde dialoog; staat de cursor niet in een zin, dan wordt het vanzelf een blok. **P** |
| Plaatsingsregels | In blockquote/figure/details komt de formule in een alinea; als blok is het daar uitgeschakeld |
| Gesproken tekst | Properties › Formula › Spoken as |
| `math-variable` (templatewaarden) | Een `mi` die een templatevariabele is, krijgt in de formule-editor een keuzelijst "Variable"; op de pagina een gestippelde onderstreping; inhoud in stap 6 |

## G. Interacties plaatsen

| Onderdeel | Waar |
|---|---|
| Blokinteracties (18) en `qti-position-object-stage` | Werkbalk *Insert question*, *Insert › Questions*, snelrij op een lege vraag. Komt als blok na het huidige blok, met objectkader en kantlijnlabel (naam antwoord, vlag). **P** (multiple choice) |
| Inline: text-entry, inline-choice, end-attempt, custom | Zelfde menu's; komt op de cursorplek als inline object. `Tab` bereikt het, `Delete` verwijdert het. **P** (text-entry) |
| NEST-01, SHOW-02, rubric, bijschrift | Invoegen geweigerd of eronder geplaatst, met de reden in de statusbalk. **P** |
| `qti-gap`, `qti-hottext` | Niet in de menu's van het vlak; alleen binnen hun eigen interactie (stap 3) |
| `response-identifier` + declaratie (BIND-01) | Invoegen maakt de declaratie aan met een vrije naam (RESPONSE, RESPONSE2 …). Verwijderen haalt declaratie en scoring mee weg en zegt dat; Undo herstelt alles. **P** (melding) |
| Verplaatsen | Blok: `Alt+Shift+↑/↓`, blokmenu, slepen aan het label, Structure. Inline: knippen en plakken of slepen in de tekst. **P** (blok, toetsenbord) |

## H. Variabele inhoud

| Element / attribuut | Waar |
|---|---|
| `qti-feedback-block` | *Insert › Feedback…*: "About" (welke vraag) en "Show it when" (wrong / correct / a specific choice / a result variable). Komt direct onder die vraag. **P** |
| `@identifier`, `@outcome-identifier`, `@show-hide` | Properties › Shown when › Situation, Result variable (met link naar Scoring), Then: *Show this text (hidden otherwise)* / *Hide this text (shown otherwise)*. Kantlijn: "only if wrong" / "hidden if wrong". **P** |
| `qti-content-body`, eigen `qti-stylesheet`, `qti-catalog-info` | Inhoud typ je in het blok; Structure toont `qti-content-body`; Properties › Own stylesheet; catalog via More options › Alternatives. **P** (inhoud, Structure) |
| `qti-feedback-inline` | Selecteer woorden › *Insert › Feedback inside a sentence…*; op de pagina een gestippelde onderstreping, voorwaarde in Properties en als telling in het kantlijnlabel van de alinea ("1 conditional phrase") |
| `qti-template-block`, `-inline` (`@template-identifier`, `@identifier`, `@show-hide`) | *Insert › Text for some variants (template)…*; zelfde vorm als feedback, kantlijn "only for variant …"; *Show as* krijgt per waarde een situatie |
| `qti-printed-variable` en al zijn attributen | *Insert › Value of a variable…*: inline object dat de naam toont ({SCORE}); kiest alleen uit outcome- en templatevariabelen (PV-01). Properties › Value: Variable, Number format (`format`), Base, Power form, Item number (`index`, alleen bij ordered), Field (alleen bij record), Separator (`delimiter`), Mapping sign (`mapping-indicator`). In *Show as* toont het een voorbeeldwaarde |
| Zichtbaarheid tonen | Kantlijnlabel + *Show as* + stubregel. Contextgroep › *Show in this situation* springt naar de juiste situatie. **P** |
| Niet in een prompt | De opdrachten zijn uitgeschakeld als de cursor in een prompt staat |

## I. Rubric blocks

| Element / attribuut | Waar |
|---|---|
| `qti-rubric-block` | *Insert › Instructions for scorer or others (rubric)*; wordt altijd op het hoogste niveau geplaatst. **P** |
| `@view` | Properties › Who sees this: zes vinkjes; minstens één (anders fout). Kantlijn "for: Scorer". Per doelgroep een situatie in *Show as*. **P** |
| `@use` | Properties › Purpose: Instructions, Scoring guidance, Navigation help, Other (`ext:` wordt ervoor gezet). **P** |
| `qti-content-body`, eigen stylesheet, catalog | Als bij feedback |
| Geen interacties, geen geneste rubric (RUBRIC-01) | Invoegen geweigerd met reden. **P** |

## J. Gemeenschappelijke attributen

Voor elk element dezelfde secties onder de eigen velden, steeds op dezelfde plek:

| Attribuut | Waar |
|---|---|
| `lang` + `xml:lang` | Properties › Language › Language: één veld, schrijft beide gelijk. Badge in de kantlijn. Voor een selectie binnen een alinea: *Format › Language of selection…* (maakt een `span`). **P** |
| `dir` | Properties › Language › Direction. **P** |
| `class` | Properties › Look (zie K). **P** |
| `id` | Properties › More options › Name; uniekheid en botsing met antwoordnamen worden bij het typen geweigerd met uitleg (IDREF-01). **P** |
| `label` | Properties › More options › Author note; `tool-name`/`tool-version` schrijft de editor zelf (LABEL-01). **P** (veld) |
| `data-qti-suppress-tts` | Properties › More options › Read aloud: Yes / Not by read-aloud / Not by screen readers / Not by either; een kind kan niet ruimer dan de ouder. **P** (veld) |
| `data-ssml`, `ssml:*`-elementen | Properties › More options › Pronunciation › *Set pronunciation…* (stap 7); SSML-elementen in de tekst verschijnen met *View › Formatting marks* |
| `role`, `aria-*` (46) | Properties › More options › Screen reader › *Role and labels…*: rol uit de 74, de attributen die bij die rol horen bovenaan, de rest onder "All"; verwijzingen kies je uit bestaande benoemde onderdelen |
| `data-catalog-idref` | Properties › More options › Alternatives (stap 7) |
| `data-*` | Properties › More options › Custom data › *Add a data attribute…* (naamregel EXT-01 bij het typen) |
| `xml:base` | Properties › More options › Base path. **P** (veld) |
| Vinden | `Alt+Q` op gewone naam of QTI-naam zet de focus in het veld. **P** |

## K. Stijl

**Shared vocabulary — de keuze.**

1. **Als gewone bediening** (geen klassenaam te zien tenzij *Show QTI names* aan staat): onderstrepen
   en cursief (werkbalk), Box (`qti-bordered`, `qti-well`), Alignment (`qti-align-*`), Full width,
   Indent (`qti-text-indent-*`), lijstmarkers (`qti-list-style-type-*`), Only for screen readers
   (`qti-visually-hidden`), Hidden (`qti-hidden`), Keyword emphasis. Per element alleen wat
   daar zin heeft. **P** (Box, Alignment)
2. **Indeling** (`qti-layout-row`, `-col1`–`12`, `-offset1`–`11`): blokmenu › *Put side by side…*
   zet blokken in kolommen met een breedteverdeling; geen losse klassen kiezen.
3. **Al het andere** (verticaal schrijven, float, display/flex/margin/padding/height/width-utilities):
   Properties › Look › *More styles*: een zoekveld over alle ±350 tokens met omschrijving; ook
   eigen klassen uit de stylesheet van het item. **P** (zoekveld met een deel van de lijst)
4. **De 21 twijfelachtige tokens** staan niet in de zoeklijst. Bij lezen worden ze bewaard en
   getoond; wie er zelf een typt, krijgt een *Note* ("the QTI documents disagree on this name")
   en de waarde blijft staan. **P**
5. Elke gezette klasse staat als badge in de kantlijn, zodat stijl nooit onzichtbaar is. **P**

| Onderdeel | Waar |
|---|---|
| `qti-stylesheet` op het item (`@href`, `@type`, `@media`, `@title`) | Item-tab › Stylesheets: lijst, + Add stylesheet… (css-bestand uit het pakket of nieuw), Applies to, Title, volgorde, Edit CSS (opent het bestand als teksttab), Remove. **P** (toevoegen, verwijderen) |
| Doorwerking in het vlak | De pagina toont de stylesheet meteen; vinkje *Item stylesheet* boven de pagina zet hem tijdelijk uit om te zien wat een speler zonder stylesheet toont. **P** |
| Stylesheet op feedback-/template-/rubric-blok | Properties van dat blok › Own stylesheet |
| `data-qti-aria-*`, `data-qti-a11y-content-role` | Onder Custom data, met voorgestelde namen |

**Keuze:** stylesheets koppelen en als tekst bewerken; geen visuele CSS-bouwer.

## L. XInclude

| Onderdeel | Waar |
|---|---|
| `xi:include` | *Insert › Reused content from another file (include)…*. Op de pagina de ingevoegde inhoud, alleen-lezen, met kantlijnlabel "Reused · bestandsnaam" en in het blokmenu *Open the source file*. In Structure één knoop |

## Plakken (brief punt 5, open punt 3)

| Wat | Gedrag |
|---|---|
| Alinea's, koppen, lijsten, tabellen, vet, cursief, sub/sup, links | Blijft. Eerste tabelrij wordt kopregel als Word hem zo markeert |
| Onderstrepen | → `qti-underline`, automatisch |
| Lettertype, grootte, kleur, afstanden, markeerstift | Vervalt, automatisch; staat in het plakrapport |
| Doorhalen | Tekst blijft, opmaak vervalt; komt als *Note* in Problems omdat de betekenis kan omdraaien |
| Bijgehouden wijzigingen, opmerkingen | Eindtekst wordt geplakt, opmerkingen vervallen; *Warning* in Problems |
| Afbeeldingen | Worden naar het pakket gekopieerd; zonder beschrijving → *Warning* met F8 naar het veld |
| `svg`, formulieren, ingesloten pagina's | Vervallen; *Warning* met wat er stond |
| Formules uit Word | Worden MathML; lukt dat niet, dan een afbeelding met *Warning* |
| Hoe je het hoort | Niet-modaal **plakrapport** boven de pagina (Kept / Converted / Left out / Needs a look) met *Paste as plain text instead* en *Undo paste*; de statusbalk zegt het ook, `Shift+F6` gaat erheen. **P** |
| Platte tekst | `Ctrl/⌘+Shift+V`. **P** |

Niets vraagt vooraf om bevestiging: alles wordt geplakt in geldige vorm en wat aandacht nodig
heeft staat in Problems.

## Structure-weergave (brief punt 7)

Eén rij per element, ingesprongen: blokken in dezelfde gewone namen als de kantlijn, daaronder
hun onderdelen (caption, kopregel, rijen, prompt, antwoorden, content body, inline objecten),
met de voorwaarde erbij en rechts het begin van de tekst. Pijltjes bewegen, `Enter` toont het
onderdeel op de pagina, `Alt+Shift+↑/↓` verplaatst het blok, Properties volgt. Groepen, secties
en includes zijn hier als eigen niveau te zien en te maken. **P**

## Sneltoetsen van dit vlak

| Actie | Windows/Linux | macOS |
|---|---|---|
| Blok selecteren vanuit de tekst | Esc | Esc |
| Naar vorig/volgend blok (blok geselecteerd) | ↑ / ↓ | ↑ / ↓ |
| De tekst van het blok in | Enter | Enter |
| Blok verplaatsen (ook vanuit de tekst) | Alt+Shift+↑ / ↓ | ⌥⇧↑ / ↓ |
| Blokmenu | Shift+F10, spatie | ⇧F10, spatie |
| Blok verwijderen (blok geselecteerd) | Delete | Delete |
| Plakken als platte tekst | Ctrl+Shift+V | ⇧⌘V |
| Onderstrepen | Ctrl+U | ⌘U |
| Volgende regio / terug | F6 / Shift+F6 | F6 / ⇧F6 |

`Alt+Shift+↑/↓` is de Word-toets voor "alinea omhoog/omlaag". Geen nieuwe Ctrl+Alt+letter-toetsen
(AltGr).
