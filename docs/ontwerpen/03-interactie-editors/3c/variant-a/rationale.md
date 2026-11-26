# Variant A (stap 3c) — rationale: "Elk object zegt wat de editor weet"

Prototype: [index.html](index.html), binnen de schil (ADR 0012), het vel (ADR 0019) en het patroon
van 3a en 3b (ADR 0023, 0027). Waar elk attribuut zit: [kaart.md](kaart.md). Bouwen en testen:
[bron/README.md](bron/README.md).

## De richting

Familie 4 is een mengsel. Bij een slider weet de editor alles, bij media en uploads weet hij wat
het antwoord *is* maar niet wat goed is, en bij een PCI kan hij het object niet eens uitvoeren.
Mijn variant behandelt dat verschil openlijk. Elk object zegt in zijn voetregel en in *Correct
answer* drie dingen:
- wat de leerling doet;
- wat het antwoord vastlegt ("Records how often students played it", "the drawing, as a picture
  file");
- wie het beoordeelt ("Scored by a person", "Not scored").

Wat de editor niet kan, staat er eerlijk ("The editor cannot run this module… check it in
Preview"). Wat hij niet begrijpt, laat hij precies zoals het was.

Verder geldt de 3a-anatomie: tabje, prompt, het object zoals de leerling het ziet, voetregel met
*Try it*, en Properties met *How students answer · Correct answer · Look · Answer variable and more*.

## Voor wie

- **De docent**:
  - zet bij een slider het juiste getal door de slider op het vel te verschuiven, zoals in 3a;
  - kiest een geluid en voegt ondertitels toe;
  - kiest bij een tekenopdracht een plattegrond en schrijft instructies voor de beoordelaar;
  - zet bij een upload een vinkje bij "PDF";
  - typt bij een hintknop de hint.

  Hij ziet nergens `external-scored`, `count-attempt` of `qti-feedback-block`.
- **De toetsconstructeur of technisch beheerder** opent een item uit een ander systeem met een PCI.
  Hij wijzigt één instelling, en is er zeker van dat de rest onaangeroerd blijft.

## Waarom zo

1. **De sleutel staat op het vel, ook bij de slider.** De slider in het kader *is* de sleutel: je
   sleept hem, of je gebruikt pijltjes, PageUp/PageDown, Home/End en Ctrl+Enter (dezelfde toets
   als *Mark correct* in 3a). Met *A range* worden het twee knoppen. Een bereik heeft een eigen
   RP-regel nodig (`qti-gte`/`qti-lte`); de editor schrijft die en verwijst voor punten naar
   stap 4.
2. **Externe beoordeling is één samenhangende keuze**:
   - Drawing, upload en (uit 3a) extended text delen *Who scores: A person / Another system*.
     Dat schrijft `external-scored` op SCORE, voor het hele item.
   - Daarbij horen *Maximum points* (`normal-maximum`) en de knop *Add scorer instructions*. Die
     zet een `qti-rubric-block view="scorer"` direct na de vraag, gemarkeerd "students do not see
     this".
   - Een drawing of upload zet de keuze standaard op *A person*, zodat AUTH-05 nooit hoeft te
     klagen. Een mix met automatisch gescoorde vragen geeft een waarschuwing die naar stap 4
     wijst.
3. **De hintknop is één gebaar met drie gevolgen.** *Show a hint* maakt in één transactie:
   - de knop in de zin;
   - het hintblok erna;
   - de outcome FEEDBACK en de RP-regels uit het officiële hintvoorbeeld;
   - en het item wordt adaptief.

   Ctrl+Z draait het in één stap terug. *Nothing yet* laat het aan stap 5.
4. **Media: toegankelijkheid zit in het gewone pad.** De ondertitels staan als rijen onder de
   speler, net als de antwoorden in 3a. Zonder track volgt een waarschuwing. Een track heet naar
   soort en taal, nooit naar `track/@label` (ADR 0019/0024).
5. **PCI: model C, eerlijk en zonder verlies.**
   - Op het vel staat een atoom dat zegt wat de module krijgt: type, modules, instellingen en
     variabelen, en de markup als inerte voorvertoning.
   - Alle onderdelen zijn in Properties te bewerken. De editor controleert URI, namen (EXT-01),
     PCI-01/02/03 en welgevormde markup.
   - `fallback-configuration` uit het Implementation Guide is in de XSD ongeldig. De editor toont
     het als fout met één herstelknop (ADR 0010) en zet het nooit stil om.
6. **Lossless door het DOM te bewaren.** Een geopend item blijft een DOM, en de editor past
   alleen aan wat de auteur verandert. Commentaar, namespaces (`xmlns:ext`), de oude
   `qti-custom-interaction` en de volgorde blijven staan. Opslaan meldt precies welke wijzigingen
   er zijn.
7. **Wat de spec rommelig laat, vangt de UI op.**
   - Slidergrenzen ≥ 0 (ADR 0011), met een negatieve waarde geweigerd met uitleg.
   - `max-plays` nooit onder `min-plays` (MINMAX-04, met 0 = onbeperkt).
   - `autostart` en `orientation` altijd geschreven (verplicht of zonder default).
   - Booleans op `audio`/`video` als `true`/`false`.

## Wat het opoffert

- **Lossless betekent "inhoudelijk gelijk", niet "byte-gelijk".** XMLSerializer zet attributen
  van een starttag op één regel en schrijft `<span></span>` als `<span/>`. Volgens C14N (de maat
  van de round-trip-tests in `packages/conformance`) is het resultaat gelijk aan origineel plus
  de bedoelde wijzigingen, maar een `diff` op tekst laat die opmaakverschillen zien.
  Byte-behoud kan alleen met tekstpatches op de bron. Dat is haalbaar voor attribuutwaarden,
  maar niet voor markup of nieuwe elementen.
- **Geen echte PCI-voorvertoning in de editor.** Een module draaien vraagt de player (Preview).
  Een sandbox in het vel zou het schermlezermodel en de focusregels doorbreken.
- **Externe beoordeling is per item, niet per vraag.** QTI kent `external-scored` alleen op een
  outcome. Wie in één item automatische en menselijke delen wil optellen, moet in stap 4 met
  eigen outcomes werken; de waarschuwing zegt dat.
- **De slider toont de sleutel horizontaal**, ook als de leerling hem verticaal ziet. Dat is
  rustiger op het vel, en een notitie zegt het.
- **Video zit niet in het pakket van het prototype**: alleen audio is uitgewerkt. Voor video
  zijn grootte en sporen er wel (in de XML getest via de proef).

## Hoe getest

Headless **Chromium** en **WebKit** (Playwright 1.65). `node bron/test.mjs` draait alles en
valideert alle XML.

1. **`run3c.mjs`, de zes paden toetsenbord-first:**
   - slider 0–100 in stappen van 5 met 35 als sleutel (PageDown, ←); Try it 1 van 1;
   - audio met max-plays 2 en Nederlandse ondertitels; Try it speelt tot de grens;
   - drawing op de plattegrond: de dialoog weigert eerst zonder beschrijving; daarna
     beoordelaarsinstructies, 2 punten, en tekenen in Try it met het toetsenbord;
   - upload van een PDF;
   - end attempt "Show hint" in het adaptieve item, met hinttekst en Try it in de popover;
   - File › Open van het PCI-item, de instelling *columns* van 4 naar 6, de ADR 0010-omzetting
     via Problems, en Ctrl+S.

   Uitkomst in beide engines: alle zeven vinkjes, **0× focus op body**, axe schoon in alle
   toestanden, 0 fouten.

   **Lossless**: het geopende item ongewijzigd opgeslagen is C14N-gelijk aan het origineel. Na
   de wijzigingen is het C14N-gelijk aan origineel + precies de twee bedoelde wijzigingen.
2. **`run3c-extra.mjs`, volledigheid** (de les van de 3b-jury): elke zeldzame optie via de UI
   gezet en daarna in de XML gecontroleerd, 0 ontbrekend. Het gaat om:
   - slider: bereik als sleutel, decimalen, step-label, verticaal, reverse, beginwaarde;
   - media: autostart, min/max-plays, loop, coords, de vier `data-qti-media-player-*`,
     captions en descriptions;
   - beoordeling: externalMachine, normal-maximum, andere MIME-types;
   - end attempt: `count-attempt="true"` zonder hint;
   - een nieuwe PCI;
   - in het geopende PCI-item: module, class, modulepaden, configuraties, een instelling
     toevoegen en verwijderen, het juiste antwoord, nieuwe markup (een kapotte markup wordt
     geweigerd), en Ctrl+Z.

   Ook hier 0× body en axe schoon.
3. **XSD**: alle 16 XML-bestanden van beide scripts in beide engines zijn **geldig** in
   `spec/tools/validate.mjs` en `validate-xerces.mjs`. Dat zijn de drie nieuwe items en het
   opgeslagen PCI-item, telkens na de paden én na de zeldzame opties. Een losse proef met
   `video`, `track default`, `qti-context-declaration` en `qti-rubric-block` was ook geldig.

**Tijdens het testen gevonden en opgelost:**
- Enter in een dialoog drukte de standaardknop niet in.
- Tab na een gewijzigde waarde in Properties zette de focus op body. De `change`-event komt vóór
  `focusout`; het paneel wordt in dat venster niet meer opnieuw opgebouwd.
- De XML-declaratie stond dubbel in het geopende item.
- Een merkteken in de alinea met de hintknop gaf een ongeldig teken in de XML.

**Niet getest:**
- echte schermlezers;
- Firefox;
- *From disk* bij audio en plaatjes (gebouwd, niet geautomatiseerd);
- echte PCI-modules in een player.
