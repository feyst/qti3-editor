# Variant C — "Margin and situations"

## De richting in één zin

Het vel blijft schoon en toont wat de kandidaat ziet; alles wat de auteur daarnaast moet
weten staat in een **kantlijn naast het vel** (per blok: soort, voorwaarde, taal, stijl,
problemen), en met **Show as** bekijk je de pagina in één situatie tegelijk: vóór het
antwoord, na een fout antwoord, als beoordelaar.

## Voor wie

- **Docenten.** Zij typen zoals in Word. De kantlijn is de "stijlkolom" die Word in de
  conceptweergave heeft: je hoeft hem niet te lezen om te schrijven, maar hij zegt in gewone
  woorden wat een blok is en wanneer het te zien is ("Feedback — only if wrong").
- **Toetsconstructeurs.** Zij zien zonder te klikken welke blokken een taal, klasse of naam
  hebben, verplaatsen blokken met het toetsenbord en vinden elk attribuut op dezelfde plek in
  Properties of via Alt+Q op de QTI-naam.

## Waarom zo

1. **Het QTI-model ís een rij blokken.** Het item body bevat alleen blokken, en bijna elke
   plaatsingsregel uit de spec-brief gaat over "welk blok mag wat bevatten". Door de blokken
   zichtbaar te maken in de kantlijn, vallen de regels samen met wat de gebruiker ziet: een
   rubric is altijd een eigen blok op het hoogste niveau, een interactie kan niet ín een
   feedbackblok, en de editor kan dat bij het invoegen uitleggen in plaats van achteraf melden.
2. **Geen editortekst op het vel (ADR 0005), en toch niets verborgen.** De voor de hand
   liggende oplossing voor niet-kandidaat-inhoud is een kader met een kopje óp de pagina, of
   een schakelaar "verborgen inhoud tonen". Het eerste vervuilt de pagina, het tweede maakt
   dat je moet onthouden dat er iets is. Hier staat de voorwaarde altijd in de kantlijn, en
   het blok zelf heeft alleen een gestippelde lijn links.
3. **"Wat ziet wie wanneer" is een vraag over situaties, niet over elementen.** *Show as*
   leidt zijn lijst af uit het item: heeft het feedback bij een fout antwoord, dan bestaat
   de situatie "Student: after a wrong answer"; heeft het een rubric voor de beoordelaar, dan
   bestaat "Scorer". Wat in een situatie niet te zien is, klapt in tot één aanklikbare regel,
   zodat de auteur ziet dát er iets is en waarom het weg is. Dit is sneller dan Preview
   (antwoord geven, nakijken) en werkt ook voor doelgroepen die Preview niet heeft.
4. **Eén vaste plek voor de attributen die elk element heeft.** Onder de eigen velden staan
   altijd dezelfde drie secties: *Language*, *Look*, *More options · 8*. Ingeklapt, dus niet
   in de weg; overal gelijk, dus te leren. Wat gezet is, verschijnt als badge in de kantlijn:
   een Franse alinea of een grijze box is zichtbaar zonder het blok te selecteren.
5. **Shared vocabulary als gewone bediening.** De gebruiker kiest "Grey box", "Centre",
   "A, B, C", geen klassenamen. Een tiental veelgebruikte tokens zijn knoppen en keuzelijsten;
   kolomindeling is een opdracht ("Put side by side…"); de overige ±350 zitten in één zoekveld
   met omschrijving. De 21 twijfelachtige tokens worden niet aangeboden, wel bewaard, en
   krijgen een Note als iemand ze typt.
6. **Plakken onderbreekt niet.** Er is geen dialoog vooraf. Alles komt binnen in geldige vorm;
   een niet-modaal plakrapport zegt in vier regels wat bleef, wat is omgezet, wat is vervallen
   en wat een blik nodig heeft. Dat laatste staat ook in Problems, dus F8 brengt je erheen.
   Doorhalen is bewust een Note: de tekst blijft staan zonder streep en kan dan het
   omgekeerde zeggen.
7. **Blokken met het toetsenbord.** `Esc` in de tekst selecteert het blok, pijltjes lopen de
   blokken langs, `Alt+Shift+↑/↓` verplaatst (de Word-toets voor een alinea verplaatsen),
   `Shift+F10` opent het blokmenu. De labels staan niet in de Tab-volgorde, zodat Tab van
   object naar object blijft gaan zoals de richtlijn voorschrijft.
8. **Structure toont dezelfde blokken**, met dezelfde namen, plus wat op de pagina geen vorm
   heeft (groepen, secties, content body, includes). Wie de kantlijn kent, kent de boom.

## Wat het opoffert

- **Breedte.** De kantlijn kost ongeveer 140 px naast het vel. Op een smal venster moet hij
  uit (het vinkje boven de pagina) of versmallen tot alleen vlaggen; dat laatste is niet
  uitgewerkt.
- **Het is geen doorlopende tekst zoals in Word.** Het prototype maakt van elk blok een eigen
  invoerveld; een selectie over meerdere alinea's kan daar niet. In het echte product moet de
  editor-engine één doorlopend document bieden met de kantlijn ernaast. Lukt dat niet goed,
  dan voelt deze variant als een blokkeneditor en niet als Word.
- **Elke alinea heeft een label.** Gewone alinea's zijn grijs en klein gehouden, maar een lange
  tekst geeft een lange kolom "Paragraph". Wie dat stoort, zet de kantlijn uit en mist dan de
  voorwaarden en badges, tot hij een blok selecteert.
- **Inline voorwaardelijke inhoud is zwakker zichtbaar dan blokken.** Feedback in een zin krijgt
  alleen een gestippelde onderstreping en een telling in het label van de alinea.
- **Show as is geen Preview.** Het laat zien wat er staat, niet of de scoring klopt. Twee
  manieren om "als leerling" te kijken kan verwarren; daarom heet de ene "Show as" en blijft de
  pagina daarin bewerkbaar.
- **Een extra balk boven de pagina** (Show as, Margin, Item stylesheet) kost 30 px hoogte.
- **Geen visuele CSS-bouwer.** Stylesheets worden gekoppeld en als tekst bewerkt.

## Binnen de schil (ADR 0012)

Menubalk met zoekveld (Alt+Q), één werkbalk met contextgroep, documenttab, pakketpaneel,
eigenschappenpaneel met tabs, problemen onderaan, weergaven Page / Structure / XML / Preview in
de statusbalk, Ctrl+F2 en Esc voor Preview, F6 tussen regio's, F8. Nieuw in dit vlak zijn
alleen de balk boven de pagina en de kantlijn. De schil is nagebouwd uit de beschrijving en de
juryschermafbeelding; `01-applicatieschil/definitief/` bestond nog niet.

## Wat bewust niet is gedaan

- **Niet uitgewerkt, wel geplaatst** (zie `kaart.md`): audio/video met tracks, `object`,
  `picture`, links, definitielijsten, `details`, groepen/secties, ruby, bdo/bdi, de dialoog
  "More text marks", template-block/-inline, feedback-inline, printed variable, XInclude,
  cellen samenvoegen, kolomgroepen, de ARIA-dialoog, SSML en catalog (stap 7).
- **De interactie-editors** (stap 3): multiple choice en answer box zijn alleen ver genoeg
  gebouwd om plaatsing, selectie en verwijderen te tonen.
- **Echt klembord.** Plakken voegt altijd hetzelfde Word-voorbeeld in.
- **Undo/redo**, behalve "Undo paste".
- **Slepen** van blokken en van inline objecten.
- **Selectie over blokken heen** en opmaak over meerdere alinea's.
- **Nesting op de pagina.** Alle blokken in het prototype staan op het hoogste niveau.
- **De formule-invoer** herkent alleen machten, indices, breuken, wortels en een pijl.
- **XML-weergave** is een schets zonder declaraties; niet tegen de XSD gevalideerd.
- **Preview** is minimaal (stap 11).
- **Geen nieuwe stijl:** `definitief/tokens.css`; iconen uit mijn eerdere varianten.
- **i18n:** teksten hardcoded.

## QTI-spec

Geraakt (volgens `spec-brief.md`): `info§5.79` ItemBody en de content sets (plaatsing),
`info§5.49`/`§5.52` feedback-block/-inline (`show-hide`, `identifier`, `outcome-identifier`),
`info§5.120` rubric-block (`view`, `use`), `info§5.69` img (`alt`, `width`), `info§5.142`/`§5.140`
tabellen, `info§2.3.3` MathML, `info§5.20` gemeenschappelijke attributen, `vocab§1.1` shared
vocabulary, `info§7.36` stylesheet, regels NEST-01, SHOW-02, RUBRIC-01, IDREF-01. De paragraafnummers
zijn overgenomen uit de spec-brief, niet zelf in de spec nagelezen. Vragen voor de spec-analist:
of `lang` en `xml:lang` altijd samen geschreven mogen worden, en of B/I als `strong`/`em`
de juiste standaard is.

## Hoe getest

Playwright, headless Chromium, 1366×860, 81 controles, alle geslaagd, geen consolefouten. Het
pad van de brief is **met het toetsenbord** gelopen, op enkele keuzelijsten en twee klikken na:

- typen, Enter voor een nieuwe alinea;
- formule via Alt+I, letter, Enter; typen `H_2O`; Enter op de formule opent hem weer;
- afbeelding: lege beschrijving wordt geweigerd met melding, daarna ingevuld; focus in het bijschrift;
- tabel via Alt+Q "table"; cellen met Tab; contextgroep toont Table;
- Esc selecteert het blok, pijltjes, Alt+Shift+↑/↓ verplaatst, Shift+F10 opent het blokmenu,
  Escape terug;
- multiple choice invoegen; answer box in een vraag wordt geweigerd met reden; in een alinea
  lukt het; Properties volgt;
- F8 naar "Mark correct";
- feedback "when the answer is wrong": komt direct na de vraag, kantlijn "only if wrong";
  Show as verbergt en toont het; de stubregel brengt je terug;
- rubric: situatie "Scorer" verschijnt;
- plakken: 4 blokken, plakrapport, 2 problemen, XML bevat `qti-underline` en geen `<u>`;
  Shift+F6 naar het rapport; F8 naar het veld Description;
- Alt+Q "box" en Alt+Q "xml:lang" zetten de focus in het veld; badges in de kantlijn; XML
  heeft `class` en `lang`;
- `id` gelijk aan een antwoordnaam wordt geweigerd; twijfelachtig token krijgt een Note;
- stylesheet toevoegen; Structure met pijltjes en Enter; XML; Preview met fout antwoord toont
  de feedback en niet de rubric; Esc terug;
- op vijf gecontroleerde punten (dialoog annuleren, weigering, stylesheet toevoegen, terug uit Preview) valt de focus niet terug op `body`;
- macOS-stand, donker thema en 980 px breed bekeken.

Niet getest: schermlezer, Firefox/Safari/WebKit, forced colors, echte klembordinhoud, IME.
