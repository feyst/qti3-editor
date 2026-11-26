# Rationale — interactie-editors 3a, variant B: "Antwoord het zelf"

Prototype: [index.html](index.html), in de schil (stap 1) met het vlak van ADR 0019. Waar elk
attribuut zit: [kaart.md](kaart.md).

## De richting in drie zinnen

1. Elke vraag heeft op dezelfde plek drie gezichten, te wisselen met het tabje of de
   contextgroep: *Question* (je schrijft hem), *Answer key* (je beantwoordt hem zoals een
   leerling, en dat is het juiste antwoord) en *Try it* (de leerlingweergave met score).
2. Invullen-in-de-zin-vragen (gap, dropdown, tekstvak, selecteerbare tekst) maak je door een
   woord in je eigen tekst te selecteren en *Gap*, *Dropdown*, *Text box* of *Selectable* te
   kiezen; dat woord is meteen het juiste antwoord.
3. Wat QTI eist maar een docent niet hoeft te weten (declaratie, cardinality, `match-max`,
   min/max-regels) leidt de editor af en houdt hij bij; een expert ziet het in Props ›
   *Answer variable* en met *Show QTI names*.

## Voor wie

- **De docent** denkt niet in identifiers en cardinality, maar wel in "wat is het goede
  antwoord". De snelste en minst foutgevoelige manier om dat te vragen: laat hem de vraag
  beantwoorden. Wie een toets kan maken, kan dit. Dat werkt voor elke soort met dezelfde
  handeling: aanvinken, ordenen, paren aanvinken, een woord kiezen, een antwoord typen.
- **De toetsconstructeur** krijgt alle attributen in Props, in dezelfde volgorde bij elke
  soort, plus de declaratie onder *Answer variable* en de QTI-namen bij elk veld.

## Waarom zo

1. **De sleutel in de vorm van het antwoord.** Een apart "correct answer"-veld vraagt de
   docent om een vertaling: van vier paren naar "L1 R2", of van een volgorde naar een lijst.
   In *Answer key* gedraagt de vraag zich zoals voor de leerling, met native, toegankelijke
   bediening: vinkjes, keuzerondjes, een tabel met vinkjes, een lijst met *Move up/down*, een
   keuzelijst per gap. Wat je doet, is de sleutel. De editor schrijft daaruit de waarde in
   de juiste vorm (identifier, ordered, directedPair, pair).
2. **Volgorde = wat je typt.** Bij *Put in order* is de getypte volgorde de juiste volgorde.
   Shuffle staat standaard aan, want een niet-geschudde volgordevraag verraadt het antwoord.
   De meeste docenten hoeven de sleutel dus nooit te openen.
3. **Cloze vanuit je eigen zin.** Dit is het Word-gebaar van "selecteer en maak er iets
   van". Je hoeft geen gap op een lege plek te zetten en daarna te vertellen wat erin hoort:
   het woord stond er al. Voor een gap match gaat het woord naar de woordenbank; extra foute
   woorden voeg je toe in Props. Een zin met al een dropdown erin kan geen gap-match worden
   (NEST-01): de knop is uitgeschakeld met de reden.
4. **Grenzen als één gekoppeld bereik.** *Students choose: One answer / Several answers*,
   met daaronder *at least · at most (0 = no limit)*. Min kan niet boven max komen, en
   *at most 1* is weer "one answer". Cardinality volgt (BIND-03) en de sleutel past zich aan:
   een derde vinkje boven *at most 2* wordt geweigerd met de reden. Zo kunnen MINMAX- en
   BIND-fouten niet ontstaan.
5. **Wisselen van soort laat zien wat er gebeurt.** *Change to…* toont eerst wat blijft, wat
   verandert en wat niet past. Daarna opent het object in *Answer key*, zodat je het gevolg
   ziet (bij choice → order: de nieuwe juiste volgorde). Undo zet alles terug, ook wat "niet
   paste".
6. **Try it zit in het object.** Je hoeft niet naar de Preview van het hele item: *Try it*
   (`Ctrl+Shift+Enter`) toont alleen deze vraag zoals de leerling hem ziet, geschud. *Check*
   geeft de score met de regel erbij ("right answer = all points") en een link naar Scoring.
7. **De grens met stap 4 is overal dezelfde link.** In elke *Answer key*-sectie staat
   *Points per answer, partial credit…*. Bij een tekstvak met twee geaccepteerde antwoorden
   schrijft de editor mapping (beide 1 punt) en zegt hij dat; punten per antwoord wijzig je in
   Scoring.
8. **Toetsenbord en schermlezer.**
   - Esc selecteert het object, Enter gaat erin (ADR 0019).
   - `Alt+K` wisselt naar Answer key.
   - `Alt+↑/↓` verplaatst antwoorden en stappen, ook in de sleutel, met de melding "moved to
     position 2 of 3".
   - Paren zijn een tabel met kopcellen; elk vinkje heet "Leaf matches Makes food".
   - Elke wijziging van de sleutel wordt gemeld via `role=status`.
   - Er is geen sleepactie zonder alternatief.

## Wat het opoffert

- **Twee weergaven van één vraag.** Wie in *Question* staat, ziet de sleutel alleen als
  tint, label en de regel "Key: A, C" onderaan. Wie hem wil wijzigen, moet naar *Answer key*.
  Een docent die "Mark correct" naast elk antwoord verwacht, moet één keer leren dat de
  sleutel een eigen modus heeft. De statusregel en het tabje "No answer key" wijzen erheen.
- **Cloze begint bij tekst.** Een docent die eerst een lege gap wil plaatsen en later
  bedenkt wat erin hoort, kan dat niet direct. Hij typt een tijdelijk woord. *Insert question
  › Fill the gaps* legt dat uit.
- **Een gap-match-zin wordt één object.** Opmaak in die zin blijft, maar de zin kan geen
  andere vragen meer bevatten. Dat is de spec (NEST-01), maar het kan verrassen.
- **Afgeleide grenzen.** Bij match en gap match zet de editor `max-associations` op het
  aantal items of gaps in plaats van de spec-default 1. Dat is bewust (BIND-03), maar wijkt
  af van wat een expert verwacht. Het staat zichtbaar in Props.
- **Associate en hottext zijn alleen geschetst.** Volgens de brief mag dat.
- **Prototypebeperking.** Inline-objecten (dropdown, tekstvak) bewerk je in Props, niet in een
  popover op het vel. Dat is gekozen voor toegankelijkheid (één plek voor velden), maar kost
  op een smal scherm een lade (schil §12).

## Hoe het patroon doorwerkt naar 3b en 3c

| Onderdeel van het patroon | 3b (grafisch) | 3c (overig) |
|---|---|---|
| Question / Answer key / Try it op het object | Question: afbeelding plus gebieden tekenen (rechthoek, cirkel, polygoon; met het toetsenbord via coördinatenvelden en pijltjes). Answer key: klik de juiste gebieden of zet de juiste punten, zoals een leerling. Try it: idem. | Slider: Answer key = schuif naar de juiste waarde. Media: geen sleutel, *Try it* speelt af en telt. Drawing en upload: "scored by a person", met een scoring guide zoals bij extended text. End attempt: geen sleutel, Try it toont de knop. |
| Selecteer → maak er een vraag van | Een gebied op de afbeelding selecteren → *Hotspot* / *Gap target* / *Association point* | — |
| Gekoppelde grenzen + afgeleide cardinality | `max-choices` bij select point (spec-default 0 → de editor vraagt "One point / Several points"); `match-max` op gebieden | Slider: lower ≤ upper en ≥ 0 (ADR 0011); `max-plays` ≥ `min-plays` |
| *Change to…* met rapport | Hotspot ↔ graphic order ↔ graphic associate | Custom → alleen lezen en bewaren; PCI: modules en markup in Props, Try it via de player |
| Props-volgorde | Wat leerlingen doen · Answer key · Layout · Area (shape, coords, `hotspot-label` verplicht als "Description of the area") · Answer variable · Style and accessibility | Idem; PCI krijgt *Modules* en *Variables* |
| Scoring-link | Area mapping deelt de tekenfunctie met stap 4 (open punt 4 van de spec-brief) | — |

## Spec-paragrafen geraakt

- `info§5.30` (choice), `§5.97` (order), `§5.8` (associate), `§5.89` (match), `§5.57` (gap
  match), `§5.74` (inline choice), `§5.66`/`§5.65` (hottext), `§5.162` (text entry),
  `§5.48` (extended text), `§5.109` (prompt)
- `vocab` §1.2.1–§1.2.9
- Regels NEST-01, MINMAX-01/02/03, BIND-01/02/03, ORDER-01, STR-01, STRID-01, IDREF-01,
  ID-01, SCOPE-01, SHOW-01
- ADR 0011 (orientation dubbel, `aria-keyshorts`), ADR 0016 (alleen `lang`), ADR 0013
  (geen sleutel = waarschuwing, geen blokkade)

De XML in het prototype is illustratief: ze is gegenereerd uit het model, maar niet tegen de
XSD gevalideerd. Response processing staat er niet in (stap 4).

## Hoe getest

Getest met Playwright en headless Chrome op 1360 × 1060. Alle 37 controles slagen, en axe-core
4.10 (WCAG A/AA tot en met 2.2) geeft na alle paden geen overtredingen. Vinkjes en keuzerondjes
met hun label als doel heb ik uitgesloten van target-size, zoals in de schil.

**De paden, zoveel mogelijk met het toetsenbord:**

1. **Choice:** *Insert question* → Multiple choice; vraag typen, `Enter`, vier antwoorden met
   `Enter`. *Several answers*, *at most 2*, shuffle, speld op D. `Alt+K` zet de focus op het
   eerste vinkje; A en C aanvinken; een derde vinkje wordt geweigerd. *Try it* met A+C geeft
   "Correct — score 1 of 1".
2. **Order:** drie stappen; `Enter` op een lege laatste stap verlaat de lijst. De sleutel is de
   getypte volgorde.
3. **Match:** 2 × 3; twee paren aangevinkt in de tabel, en de paren worden gemeld.
4. **Gap match:** "glucose" en "oxygen" geselecteerd → *Gap*; de alinea wordt een gap match met
   2 gaps en 2 woorden; "nitrogen" toegevoegd als fout woord.
5. **Inline choice:** "chloroplasts" → *Dropdown*; de focus staat in *Add an option*, en twee
   opties zijn toegevoegd.
6. **Text entry:** "chlorophyll" → *Text box*; "chlorophyl" toegevoegd. De XML bevat
   `qti-mapping` met beide, `case-sensitive="false"`.
7. **Extended text:** *expected-lines* 6.
8. **Choice → order:** Esc selecteert het object; *Change to…* toont Kept en Changed; daarna
   staat de focus op de lijst met de juiste volgorde, en `Alt+↓` verplaatst met een melding.

**Ook gecontroleerd:**

- een zin met een dropdown kan niet *Selectable* worden (NEST-01);
- *Selectable* in een andere zin werkt (hottext-schets);
- in de XML: `max-choices="2"`, `fixed="true"` op D, `multiple` met sleutel A en C, `ordered`,
  `directedPair` "L1 R1", `qti-gap` en `qti-gap-text` met match-max, en `expected-lines="6"`;
- de XML bevat nergens `lang` en `xml:lang` samen.

**Niet getest:** een schermlezer, Firefox en WebKit, en touch.
