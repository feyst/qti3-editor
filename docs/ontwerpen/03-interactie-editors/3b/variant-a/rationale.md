# Variant A (stap 3b) — rationale: "Het plaatje met een gebiedenlijst"

Prototype: [index.html](index.html), binnen de schil (ADR 0012) en het vlak (ADR 0019), met de
tokens uit stap 0. Waar elk attribuut zit: [kaart.md](kaart.md).

## De richting

Het patroon van 3a (ADR 0023), toegepast op een plaatje.

- **Het plaatje staat op het vel**, met de gebieden eroverheen. Daar teken, verschuif en vergroot
  je ze, met de muis of het toetsenbord.
- **Elk gebied is ook een rij**, onder het plaatje. Een rij heeft dezelfde delen als in 3a:
  - een goot met de vorm en het nummer;
  - de **naam** van het gebied, die je direct typt;
  - de sleutel *Mark correct*.

  De lijst is tegelijk de toetsenbordweg voor de auteur en de volgorde waarin een leerling met
  toetsenbord of schermlezer de gebieden tegenkomt.
- Daaronder, waar de soort dat vraagt, de sleutel zoals in 3a: een lijst *Correct order*, of
  het parenraster.
- Daarna de voetregel met de samenvatting en *Try it*, en rechts Properties met dezelfde vier
  secties.

## Voor wie

- **De docent.** Kiest *Click areas on a picture* en eerst het plaatje, met een beschrijving.
  Het object begint met één rechthoek in het midden. Die sleept hij op de bladeren en noemt hem
  "Leaves". Met *Circle* maakt hij er een op de zon. Daarna klikt hij *Mark correct* bij
  "Leaves". Hij ziet nergens *coords*, *hotspot-label* of *area mapping*.
- **De toetsconstructeur.** Vindt per gebied de exacte coördinaten, pixels of procenten,
  `match-max` en `match-group`. Kan de leesvolgorde zelf bepalen en ziet in *Answer storage* hoe
  de declaratie is afgeleid.
- **De leerling die niet kijkt.** Krijgt het werk van de auteur: een beschrijving van het
  plaatje (verplicht), een naam per gebied (gevraagd) en een leesvolgorde die het antwoord niet
  verraadt.

## Waarom zo

1. **Zonder plaatje geen vraag.** Een grafische interactie is ongeldig zonder achtergrond.
   Daarom komt de plaatjesdialoog vóór het invoegen. *Cancel* voegt niets in. De dialoog sluit
   niet zonder beschrijving: "Students answer on it, so it is never only decoration." Zo kan
   ALT-01 alleen nog ontstaan bij plakken of importeren.

   Hetzelfde principe als de gap match in 3a: het object is nooit leeg.
   - Hotspot, graphic order, graphic associate en graphic gap match beginnen met één gebied.
   - Het laatste gebied kan niet weg.
   - Graphic gap match begint met één leeg label. Het laatste label of plaatje kan niet weg.

2. **De naam van het gebied is het belangrijkste veld.** `hotspot-label` is de alternatieve
   tekst van het gebied. Daarom staat hij als eerste, bewerkbare tekst in de rij, met de
   plaatshouder "Name this area (students hear it)". Zonder naam volgt een waarschuwing
   (AUTH-09). De naam is ook wat de auteur zelf ziet in de rasters en de *Correct order*.

3. **Leesvolgorde en sleutel staan los van elkaar.** De volgorde van de gebieden in de XML is de
   tabvolgorde van de leerling.
   - Standaard sorteert de editor ze **op positie** (boven naar beneden, links naar rechts).
     Een gebied *Whole picture* staat altijd onderaan (HOT-01).
   - Bij graphic order staat de juiste volgorde in een eigen lijst. Valt die samen met de
     leesvolgorde, dan volgt een waarschuwing (AUTH-10).

   Dit is een bewuste **afwijking van 3a**. Bij order was "volgorde op het vel = sleutel"
   veilig, omdat shuffle aan staat. Een graphic order kent geen shuffle.

4. **Alles kan met het toetsenbord** (WCAG 2.5.7). Het plaatje is één tabstop.
   - [ en ] kiezen een gebied.
   - Pijltjes verschuiven het (Shift = 10 px); Alt+pijltjes veranderen de grootte.
   - Een polygoon teken je met een kruisje: pijltjes verplaatsen het, Spatie zet een punt,
     Backspace haalt het laatste weg, Enter sluit de vorm.
   - P bewerkt de punten van een bestaande polygoon: [ en ] kiezen een punt, Insert voegt er een
     toe, Delete haalt er een weg.

   Elke stap meldt de coördinaten. Properties heeft dezelfde getallen als velden. De muis doet
   hetzelfde met slepen, handvatten en klikken; een dubbelklik sluit een polygoon.

5. **De sleutel zit waar hij in 3a zat.**
   - Hotspot: *Mark correct* op de rij, of Ctrl+Enter, met dezelfde vraag ("Let students pick up
     to 2") en dezelfde weigering als 3a.
   - Graphic order: een lijst.
   - Graphic associate en graphic gap match: het parenraster uit 3a, nu met gebiedsnamen en
     miniaturen.

   Klikken op het plaatje **selecteert** een gebied om het te bewerken; het zet het niet goed.
   Anders zou slepen per ongeluk de sleutel veranderen.

6. **Select point en position object: het juiste antwoord is een gebied.** Je tekent waar het
   goede antwoord ligt.
   - Het gebied is groen gestippeld, met "not shown to students".
   - Het wordt een `qti-area-mapping` (1 punt binnen, 0 buiten), en het middelpunt wordt de
     `qti-correct-response`.
   - Punten per gebied en tolerantie horen bij stap 4. Die gebruikt dezelfde tekenfunctie (open
     punt 4 van de spec-brief).
   - Select point begint op *One point* (`max-choices="1"`), niet op de spec-default 0
     (onbeperkt). Die staat er wel bij.

7. **Try it laat binnen en buiten zien.** Je klikt of zet met pijltjes en Spatie een punt. De
   uitslag noemt de plek en het gebied: "Point at 240, 160: outside every correct area. Score 0
   of 1". Bij hotspot en graphic order zijn de gebieden in Try it echte knoppen met hun naam.
   Zo test de auteur ook de schermlezerweg.

8. **Grenzen zoals 3a.**
   - Hotspot volgt choice (vraag of weigering).
   - Graphic order volgt order (ORDER-01).
   - Graphic associate: `max-associations` volgt ⌊gebieden / 2⌋ en de respons is altijd multiple,
     zoals associate (ADR 0026 §1).
   - Graphic gap match: `max-associations` volgt het aantal gebieden, wordt altijd geschreven en
     blijft altijd multiple (ADR 0026 §3).
   - Een sleutel buiten de grenzen is AUTH-11 (error); de editor voorkomt hem waar het kan.
   - Position object: `max-choices` 1, en *At least* leeg of ≥ 1 (POS-01).

   Overal blijft de waarde staan zodra de auteur hem zelf zet.

## Wat het opoffert

- **Een nieuw gebied verschijnt in het midden.** Je trekt het niet meteen op de goede plek; je
  verschuift en vergroot het daarna. Dat is één handeling meer voor muisgebruikers. Het werkt
  wel voor toetsenbord en muis gelijk, en er ontstaat nooit een vorm van 0 pixels.
- **Sorteren op positie hernummert.** Verschuif je een gebied ver, dan kan zijn nummer
  veranderen. De melding zegt dat; wie dat niet wil, kiest *As listed*.
- **De lijst kost hoogte.** Plaatje, gebiedenlijst, sleutel en voetregel samen zijn hoger dan
  wat de leerling ziet. Show as (stap 2) geeft het echte beeld.
- **Procenten worden hele getallen.** Bij een klein plaatje kan dat een paar pixels schelen.
  Het prototype rekent intern in pixels.
- **Een ellips maak je niet.** Hij is verouderd. Bij lezen blijft hij bewaard, met een aanbod om
  hem om te zetten.
- **`picture`, `object`, en `object-label`/`top`/`left` op `qti-gap-img`** staan in de kaart, maar
  niet in het prototype.
- **Hotspot → multiple choice** (gebiedsnamen worden antwoorden, het plaatje gaat naar de prompt)
  staat in de dialoog genoemd, maar is in dit prototype niet uitgevoerd.

## Hoe het doorwerkt (3c en stap 4)

- **3c**: dezelfde plaatjesdialoog voor drawing (achtergrond); de gebiedentekenaar is niet
  nodig. Media en upload hebben geen sleutel.
- **Stap 4**: area mapping voor select point en position object gebruikt hetzelfde plaatje,
  dezelfde gebiedslijst en dezelfde toetsen. Stap 4 voegt per gebied een puntwaarde toe.

## Hoe getest

Headless **Chromium** en **WebKit** (Playwright 1.65, 1300 × 1000, via een lokale HTTP-server).
De scripts staan in [bron/](bron/); `node bron/test.mjs` draait ze in beide engines en valideert
alle XML. `node bron/build.mjs` bouwt `index.html` uit `shell.html` en `app.js`.

1. **De zes paden, met het toetsenbord** (`run3b.mjs`):
   - De plaatjesdialoog eerst zonder beschrijving: blijft open met de foutmelding.
   - **Hotspot** met drie gebieden (rechthoek, cirkel, rechthoek), genoemd en verplaatst met
     ] en pijltjes. Eén juist via Ctrl+Enter, de vraag bij een tweede, *replace*. Een gebied
     verwijderd en met Ctrl+Z teruggezet. Try it: 1 of 1.
   - **Select point** met een correct gebied op de zon. Try it met pijltjes en Spatie: midden
     0 of 1 ("outside"), op de zon 1 of 1 ("inside").
   - **Graphic order** met vier gebieden, waarvan een **polygoon helemaal met het toetsenbord**:
     kruisje, Spatie, Backspace, Enter. Daarna punten bewerkt met P, Insert en Delete, en de
     juiste volgorde met Alt+Shift+↑.
   - **Graphic gap match** met drie plaatjes (zon, druppel, blad) via de dialoog, het lege label
     verwijderd, drie plaatsen in het raster. *Whole picture* is uitgeschakeld (HOT-01). Try it:
     1 of 1.
   - **Position object** met één object (twee dialogen), de juiste plek met pijltjes. Try it:
     "inside its correct place", 1 of 1.
   - Hotspot → graphic order via de dialoog, en Ctrl+Z.

   Uitkomst in beide engines: alle zeven vinkjes, **0× focus op body**, **axe schoon** in negen
   toestanden (onder meer de dialoog met fout, elk object, Try it en de XML-weergave), 0 fouten.
2. **Muis en randgevallen** (`run3b-extra.mjs`), in beide engines:
   - graphic associate met de muis: slepen en twee paren; `max-associations` volgt 4 gebieden → 2;
   - *Whole picture* staat onderaan en kan maar één keer;
   - een polygoon met klikken en een dubbelklik;
   - een hoekhandvat slepen;
   - coördinaten in procenten;
   - het laatste gebied wordt geweigerd;
   - het plaatje gehalveerd, en de gebieden schalen mee.
   - AUTH-11: *at most* van graphic associate onder het aantal paren geeft de error, terug haalt hem
     weg; de declaratie is `cardinality="multiple"`.

   0× body, axe schoon.
3. **XSD**: de XML na beide scripts, in beide engines, is **geldig** in `spec/tools/validate.mjs`
   (libxml2) en `validate-xerces.mjs`. Dat geldt ook voor `qti-area-mapping`, `qti-gap-img`,
   `qti-position-object-stage`, `coords` in procenten, `default` als `0,0,100%,100%`, en RP met
   `qti-map-response-point`.

**Niet getest:**
- echte schermlezers en Firefox;
- *From disk* (bestandskeuze; gebouwd, niet geautomatiseerd);
- de echte renderer in Try it;
- touch.
