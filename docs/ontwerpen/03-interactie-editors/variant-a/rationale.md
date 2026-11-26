# Variant A (stap 3a) — rationale: "Het antwoord staat op het vel"

Prototype: [index.html](index.html), binnen de schil (ADR 0012) en het vlak (ADR 0019). Het
gebruikt de tokens uit stap 0. Waar elk attribuut zit: [kaart.md](kaart.md).

## De richting

Elke interactie wordt op het vel bewerkt in de vorm die de leerling ziet. Het juiste antwoord
wijs je aan **op de plek waar het staat**: een knop op de rij, de volgorde van de rijen, een vakje
in de parenraster, het woord in de gap.

Alles daaromheen volgt één vaste anatomie:
- het tabje;
- rijen met een goot en een sleutel;
- een voetregel met de samenvatting en *Try it*;
- Properties met steeds dezelfde vier secties.

Die anatomie werkt daarna door naar 3b en 3c.

## Voor wie

- **De docent.** Typt een vraag, drukt Enter voor elk volgend antwoord en klikt *Mark correct*.
  Bij een vraag in de tekst selecteert hij gewoon het juiste woord en kiest *Make gap*, *Make
  dropdown* of *Make answer box*. Het woord wordt meteen het juiste antwoord. Woorden als
  "declaration", "cardinality" of "identifier" komen nergens in zijn pad voor.
- **De toetsconstructeur.** Vindt elk attribuut in dezelfde vier secties, met *QTI names* aan.
  Ziet in *Answer variable* hoe de declaratie is afgeleid ("RESPONSE: answer choice, several
  values"). Kan identifiers en de antwoordnaam hernoemen, waarbij alles meegaat, en opent de
  volledige declaratie in Structure.

## Waarom zo

1. **De snelste weg naar het juiste antwoord is per soort anders. Het patroon is overal hetzelfde.**

   | Soort | Snelste weg |
   |---|---|
   | Choice | *Mark correct* op de rij (Ctrl+Enter (⌘↩)) |
   | Order | De volgorde op het vel **is** de sleutel. Je zet de antwoorden goed en de leerling krijgt ze geshuffeld. Shuffle staat standaard aan, want anders verklapt de vraag het antwoord. |
   | Match | Een parenraster, links × rechts, met pijltjes en Spatie. Het raster is meteen het toegankelijke alternatief voor slepen. |
   | Gap, dropdown, answer box | Selecteer het woord dat het antwoord is. Het juiste antwoord ontstaat tegelijk met de vraag. |
   | Text entry met varianten | Een lijst *Accepted answers* plus *Ignore capitals*. Dat wordt `qti-correct-response` + `qti-mapping`. Het paneel zegt eerlijk dat dit aan de scoring van stap 4 raakt. |

   Het patroon eromheen is overal gelijk: de sleutel zit rechts op de rij, de samenvatting in de
   voetregel, en dezelfde sectie *Correct answer* staat in Properties.
2. **Tegenstrijdige instellingen kunnen niet ontstaan.**
   - *Students pick* is één keuze (One / Up to… / Any number) met een gekoppeld bereik. Dat dekt
     `max-choices`, `min-choices` en de cardinality in één keer (BIND-03, MINMAX).
   - Een tweede juist antwoord bij "One answer" wordt niet stil vervangen. Het object vraagt:
     "Let students pick up to 2" of "replace".
   - `max-associations` groeit mee met het aantal gaps, en `match-max` met het aantal juiste
     partners.
   - Bij order wordt het bereik begrensd op het aantal antwoorden (ORDER-01).

   Wat dan nog overblijft (geen sleutel, lege antwoorden, order niet geshuffled), komt in
   Problems met een vlag op het object.
3. **De declaratie is een gevolg, geen instelling.** Base-type en cardinality volgen uit de soort
   en uit *How students answer*. Een docent ziet ze nooit; een expert leest ze in gewone taal in
   *Answer variable and more*, met de QTI-term erbij.
4. **Wisselen van soort laat eerst zien wat er gebeurt.** De dialoog *Change question type*
   heeft per onderdeel een regel: wat blijft, wat verandert, en waarom. Bijvoorbeeld:
   - "Correct answers (2): not kept — the order you list them in becomes the correct order";
   - "Pick up to 2: dropped".

   Ctrl+Z zet alles terug. Er gaat niets stil verloren.
5. **Try it op het object zelf.** Er is geen weergavewissel nodig. Het object klapt in place om
   naar de leerlingweergave, met *Check answer* en *Fill in the correct answer* (de score van de
   sleutel: "Score 1 of 1 · correct") en *Back to editing* (Esc).
   - Een docent ziet zo binnen een seconde of zijn sleutel klopt.
   - De echte renderer (Citolab) neemt dit in de bouw over; *Preview* van het hele item blijft
     voor het geheel.
6. **Het toetsenbord volgt het blokmodel van ADR 0019, één niveau dieper.**
   - In een antwoord: Enter gaat naar het volgende of maakt een nieuw antwoord, Backspace op een
     leeg antwoord verwijdert het, Alt+Shift+↑/↓ verplaatst het antwoord, Shift+F10 opent het
     antwoordmenu en Ctrl+Enter (⌘↩) zet *correct* aan of uit.
   - Op het object (na Esc) gelden dezelfde toetsen voor het hele object.
   - Gaps, chipjes en selecteerbare woorden zijn tabstops; Enter opent hun editor.
   - Het parenraster werkt als een raster (pijltjes, Spatie).
   - Elke actie meldt zich via `role=status` ("Moved to position 1 of 3. This is also its place
     in the correct order.").

   Er is niets dat alleen met slepen kan (WCAG 2.5.7).

## Wat het opoffert

- **Een kader per vraag kost hoogte.** Goot, sleutel en voetregel maken een object groter dan
  de leerling het ziet. Bij lange items wordt het vel langer, en Show as (stap 2) is nodig om
  het echte beeld te zien.
- **"Volgorde = sleutel" bij order** betekent dat de docent de juiste volgorde intikt en nooit
  de geshuffelde ziet. Wie een andere beginvolgorde wil, gaat naar *Starting order* (expert).
- **De parenraster is minder beeldend** dan lijnen trekken tussen twee kolommen. Hij is wel
  sneller, toegankelijk en schaalbaar. Lijnen kunnen later als weergave erbij, niet als enige
  weg.
- **"Selecteer het woord" vraagt dat de zin er al staat.** Wie eerst de gap wil en dan de
  tekst, gebruikt *Insert question › … in the text* op de cursor. Dat werkt, maar dan is er
  nog geen juist antwoord.
- **Meer geaccepteerde antwoorden lopen via een mapping.** Daarmee raakt de docent ongemerkt
  aan stap 4: "punten per antwoord". Het paneel zegt dat. De keuze voor volle punten per variant
  is een standaard die in stap 4 aanpasbaar moet zijn.
- **Schetsen.** Associate en hottext zijn alleen geschetst. Het patroon geldt, maar de
  invoeghandelingen (*Make selectable*, het driehoeksraster) zijn niet gebouwd.

## Hoe het patroon doorwerkt naar 3b en 3c

| Deel | 3b grafisch | 3c overig |
|---|---|---|
| **Rijen** | De afbeelding met gebieden op het vel, en ernaast de gebiedenlijst als rijen: goot = vorm (cirkel/rechthoek/veelhoek), tekst = **hotspot-label** (verplicht in het gewone pad), sleutel = *Mark correct* / positie / paar. De volgorde van de rijen is de tabvolgorde (HOT-01: *default* altijd onderaan). | Een slider heeft geen rijen; de "sleutel" is het juiste getal op de slider zelf. Media, drawing en upload hebben geen sleutel ("Scored by a person" of "counts plays"). |
| **Sleutel** | Een gebied aanklikken = correct; graphic order = volgorde van de rijen; graphic associate/gap match = hetzelfde parenraster als match | End attempt: knoptekst en *Counts as an attempt*; PCI: geen eigen sleutel, alleen de declaratie |
| **Voetregel + Try it** | Identiek, met de echte afbeelding | Identiek. Bij PCI laadt *Try it* de module via de player. |
| **Properties** | Dezelfde vier secties. *How students answer* dekt min/max (ook POS-01); *Look* de `qti-selections-*`. De gebiedentekenaar is dezelfde als voor *area mapping* in stap 4 (open punt 4 uit de spec-brief). | Dezelfde vier secties. Slider: grenzen (≥ 0, ADR 0011), stap en richting onder *How students answer*. PCI: modules, markup en variabelen onder *Answer variable and more*. |
| **Change question type** | Hotspot ↔ graphic order ↔ graphic associate (gebieden blijven); choice → hotspot (antwoorden worden lege gebieden met hun tekst als label) | Weinig wissels. De dialoog toont "not possible" met de reden. |

## Grens met stap 4

Hier staat alleen *wat* juist is: de sleutel, de volgorde, de paren, de geaccepteerde woorden.
**Hoeveel punten, deelscores, mapping-waarden en eigen regels** horen bij stap 4. Elke interactie
heeft daar dezelfde deur voor: *Correct answer › Points: Scoring…*, het objectmenu en de
voetregel van extended text. De standaard die het prototype schrijft is:
- 1 punt per interactie bij een volledig juist antwoord (match-correct);
- bij een tekstinvoer met varianten: een mapping met 1 punt per variant.

Het prototype schrijft dit als eigen RP-regels, omdat er meerdere interacties in één item staan.

## Hoe getest

Headless Chromium (Playwright) op 1300 × 960. Alle acht paden en de twee schetsen zijn
doorlopen, voor zover mogelijk met het toetsenbord:

1. **Meerkeuze**
   - Insert question met pijltjes en Enter; de cursor staat in de prompt.
   - Antwoorden met Enter: 4 antwoorden.
   - Ctrl+Enter (⌘↩) op A, daarna Ctrl+Enter (⌘↩) op B: de vraag "let students pick up to 2" verschijnt;
     Enter → max 2, twee juiste antwoorden.
   - Shuffle aan, pin op het laatste antwoord.
2. **Order**: Alt+Shift+↑ zet "Seed" op plaats 1, met de melding "This is also its place in the
   correct order".
3. **Match**: 2 × 3, twee paren gezet met pijltjes en Spatie in het raster.
4. **Gap match**: twee keer *Make gap* op een geselecteerd woord, plus een extra woord.
   `max-associations` gaat mee naar 2. Enter op een gap opent de woordkeuze; Esc gaat terug naar
   de gap.
5. **Inline choice**: *Make dropdown* op "sunlight" (correct), twee opties erbij met Enter.
6. **Text entry**: *Make answer box* op "chlorophyll", plus "chlorophyl" als tweede antwoord.
7. **Extended text**: 8 expected lines.
8. **Choice → order** via Shift+F10 › *Change question type*: de carry-over-tabel verschijnt;
   het resultaat is een order met 4 antwoorden.

**Try it** op match: Ctrl+Shift+F2, *Fill in the correct answer* → "Score 1 of 1 · correct";
Esc terug.

**Schetsen**: hottext, twee woorden correct gezet met Enter/Tab; associate, één paar.

**Uitkomsten:**
- **De XML van het hele item** (alle interacties, declaraties met `qti-correct-response`,
  mapping met `case-sensitive`, en RP) is **XSD-geldig** volgens libxml2 (`spec/tools/validate.mjs`)
  én Xerces (`validate-xerces.mjs`).
- Nul keer focus op `body`, ook na het opnieuw tekenen van objecten. Geen consolefouten.
- Alle paden zijn afgevinkt.

**Niet getest:** schermlezer, Firefox/WebKit, slepen (bestaat bewust niet als enige weg), echte
renderer in *Try it*, en de omzettingen van choice naar inline/hottext/match (alleen de tabel
in de dialoog).
