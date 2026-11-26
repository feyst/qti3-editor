# Rationale — item-documentvlak, variant B: "Word met weergave voor beoordeling"

Prototype: [index.html](index.html), binnen de definitieve schil (stap 1) en met de tokens uit
stap 0. Waar elk element en attribuut zit: [kaart.md](kaart.md).

## De richting in één zin

Je schrijft op het vel zoals in Word. Wat de leerling niet altijd ziet (feedback, instructies
voor een rol, templatetekst), zie je als omkaderd blok met een tabje in gewone taal. Met
**Show** in de statusbalk kijk je naar het vel zoals een leerling met een fout of goed
antwoord, of een beoordelaar, het ziet. Dat werkt zoals *Weergave voor beoordeling* (Alle
markeringen / Geen markeringen) in Word.

## Voor wie

- **De docent.**
  - Typt, plakt uit Word en voegt een afbeelding, tabel, formule of vraag in met de werkbalk.
  - Komt nooit HTML-namen tegen.
  - Het vel zegt in een zin waarom iets niet kan ("a question cannot be inside it").
  - Feedback heet "shown when Question 1 is answered wrong", niet `show-hide="show"
    identifier="Q1_WRONG"`.
- **De toetsconstructeur.**
  - ¶ (formatting marks) toont element, klasse en taal in de kantlijn.
  - Het kruimelpad in Properties maakt elk voorouder-element selecteerbaar met al zijn
    attributen.
  - De klassenkiezer heeft *All classes*.
  - Structure toont de hele inhoudsboom, XML de uitvoer.
  - Alt+Q vindt alles op QTI-naam.

## Waarom zo

### 1. Wat je niet altijd ziet, krijgt een kader en een zin, en je kunt ernaar kijken als leerling

Groep H en I zijn het lastigste deel van dit vlak: inhoud die er alleen soms is. Ik kies
voor twee lagen.

- **Op het vel in de weergave All content** is alles zichtbaar en bewerkbaar.
  - Een voorwaardelijk blok heeft een kader met een **dubbele linkerlijn**. Zo is het anders
    dan een vraag, die een gestippeld kader heeft.
  - Het tabje zegt de voorwaarde in gewone taal.
- **Show** (statusbalk en *View › Show content as*) toont het vel zoals een kandidaat met een
  bepaalde uitkomst, of een rol, het ziet.
  - Verborgen blokken verdwijnen niet; ze krimpen tot één regel ("Feedback hidden in this view
    (shown when …)"). De auteur raakt ze dus nooit kwijt.
  - Bewerken is gepauzeerd zolang Show niet op *All content* staat. Zo typ je nooit per
    ongeluk in een weergave die niet de echte is.

Dit is het Word-model voor "markeringen tonen of niet". Het is ook sneller dan Preview om
alleen te controleren *wat* er wanneer staat. Preview (stap 11) blijft de echte renderer met
scoring.

### 2. Geldigheid bij het invoegen, niet erna

De editor weigert niet stil en repareert niet achteraf. Hij **zet het op de dichtstbijzijnde
geldige plek en zegt dat**, of weigert met de regel erbij.

| Wat je doet | Wat de editor doet |
|---|---|
| Een vraag met de cursor in een quote | De vraag komt erna: "after the quote — a question cannot be inside it" |
| Een text entry in een prompt | Geweigerd: "A question cannot go inside another question (NEST-01)" |
| Een afbeelding | Wordt een `figure` |
| `Enter` | Maakt altijd een `p` |
| Een rubric block | Komt altijd op het hoogste niveau |

Zo kan het model nooit ongeldig worden (01, ADR 0013), en de docent leert de regels zonder ze
te lezen.

### 3. Plakken is een gesprek, geen verrassing

- Plakken uit Word, Google Docs of het web gaat door één opschoner.
- Daarna staat er een **niet-modale meldbalk** boven het vel: wat bleef, wat veranderde
  (underline → `qti-underline`, Word-lijst → lijst) en wat verviel (markering, kleur,
  doorhalen, afbeeldingen die niet mee kunnen). Per regel staat erbij waarom.
- De knoppen *Keep text only* en *Undo paste* staan ernaast, en de cursor blijft in de tekst.
- Dit vervangt de knop *Plakopties* van Word, maar is eerlijker over wat er verdwijnt. In QTI
  verdwijnt meer dan in Word, en dat moet de gebruiker horen (valkuil 5).

### 4. Attributen: vindbaar, niet in de weg

- **Taal en klassen** zijn de enige attributen die een docent echt gebruikt. Ze staan bovenaan
  in Properties (*Style and language*), met chips voor klassen.
- **Toegankelijkheid** (label, role, voorlezen) staat in een tweede sectie.
- **Technische attributen** (id, author label, xml:base, data-*) staan in *More options*.
- Het **kruimelpad** (Item text › Table › Row › Cell › Paragraph) maakt elk voorouder-element
  bewerkbaar, zonder dat je in de tekst precies op een grens moet klikken.
- De **statusbalk** toont de taal bij de cursor, zoals Word dat doet.

### 5. Klassen: eerst wat zichtbaar iets doet, dan alles

- De shared vocabulary heeft ±350 tokens. Een lijst van 350 is voor een docent onbruikbaar.
  Alleen een vrij tekstveld laat de constructeur raden.
- De kiezer toont daarom eerst 23 klassen in docententaal ("Shaded box", "Centre", "a, b,
  c"), daarna *All classes* met een filter, en daarna *Own class* voor de stylesheet van het
  item.
- De 21 twijfelachtige tokens staan alleen onder *All classes*, met "unclear in the spec".

### 6. Formules: typen, geen paletten

- `Alt+=` (zoals in Word) opent een vak waarin je **lineair** typt: `x^2`, `a/b`,
  `sqrt(x)`, `H_2O`, `->`. Je ziet live de MathML-weergave; `Enter` voegt hem in.
- Dat is snel voor wie Word's vergelijkingseditor of een rekenmachine kent.
- Voor MathML die het lineaire formaat niet dekt, is er *Edit MathML source…* (gevalideerd).
- Een palette-editor kan later naast het vak komen; het lineaire vak blijft de snelste weg.

### 7. Stylesheets: koppelen, niet in het vlak typen

- Het item koppelt CSS-bestanden uit het pakket en het vel past ze toe, net als Preview.
- CSS bewerken gebeurt in het bestand zelf, in een eigen tab.
- Zo blijft het vel een tekstverwerker en geen webeditor, en bestaat er maar één bron voor de
  stijl.

### 8. Structure toont de inhoudsboom

- In stap 1 toont Structure de onderdelen van het item. In dit vlak gaat hij onder *Item text*
  verder met de **inhoudsboom**: elk element met de gewone naam, de tagnaam, badges voor
  klasse, taal en voorwaarde ("when wrong", "scorer only"), en de eerste woorden van de
  tekst.
- Met de pijltjes loop je door de boom. `Enter` springt naar dat element op het vel en
  selecteert het.

## Wat het opoffert

- **Show pauzeert bewerken.** Wie in de leerlingweergave een typfout ziet, moet eerst terug
  naar *All content*. Dat kost een klik. Ik kies die klik bewust boven het risico dat iemand
  denkt dat hij in een gefilterde weergave alles ziet.
- **Een dubbele linkerlijn voor voorwaardelijke inhoud** is een nieuwe conventie; Word kent
  die niet. Het tabje met de zin moet het uitleggen. Of dat genoeg is, moet een hardop-denktest
  laten zien.
- **Het lineaire formuleformaat moet je leren.** Wie nooit `x^2` typte, heeft het voorbeeld in
  het vak nodig. Een knoppenpalet ontbreekt in deze variant.
- **Geen eigen CSS in het vlak.** Een constructeur die snel één regel stijl wil, moet het
  CSS-bestand openen.
- **Plakken verwijdert meer dan de gebruiker gewend is.** Markering, kleur en doorhalen
  verdwijnen, omdat QTI ze niet heeft. Bij doorhalen blijft de tekst staan. Dat kan een
  docent verrassen die met doorhalen "fout" aangaf. De meldbalk zegt het wel.
- **Verouderde elementen** (`big`, `tt`, `acronym`, `object`) worden bewaard, maar niet
  aangeboden.
- **De editor kiest zelf de plek** bij ongeldig invoegen (erna). Sommige gebruikers verwachten
  dat het geweigerd wordt.

## Spec-paragrafen geraakt

Alleen voor de plaatsing en de ontwerpbesluiten; de editors zelf horen bij stap 3–7.

- `info§5.79` (item body alleen blokken)
- `info§5.64`, `§5.43`, `§5.13`, `§5.42`, `§5.54` (A)
- `info§5.1`, `§5.125`, `§2.3.7` (B)
- `info§5.95`, `§5.81`, `§5.39` (C)
- `info§5.142`, `§5.140` (D)
- `info§5.69`, `§5.105`, `§5.9`, `§5.166`, `§5.163`, `§5.96` (E)
- `info§2.3.3` (F)
- NEST-01, SHOW-02, RUBRIC-01, SCOPE-01, BIND-01, IDREF-01 (G)
- `info§5.49`, `§5.52`, `§5.145`, `§5.155`, `§7.30`, SHOW-01, PV-01 (H)
- `info§5.120` (I)
- `info§5.20.x`, `§5.2`, `§2.14`, `§4.1.9`, ARIA-01/02, LABEL-01, EXT-01, `§2.13.2` (J)
- `vocab§1.1`, `§2`, `info§7.36`, `§2.3.5` (K)
- `info§2.12` (L)
- ADR 0006 (volgorde van tfoot), ADR 0008 (generiek attribuutcontrol), ADR 0011
  (aria-keyshorts)

De XML-weergave in het prototype is illustratief. Hij is gemaakt uit het vel, maar **niet
tegen de XSD gevalideerd**. Response processing en de FEEDBACK-regel staan er als commentaar
in (stap 4/5).

## Hoe getest

Getest met Playwright en headless Chrome op 1300 px breed: het gewone pad uit de brief, zoveel
mogelijk met het toetsenbord. Alle 39 controles slagen.

**Gewone pad:**

- Typen; *Picture* (*Insert* blijft uitgeschakeld zonder beschrijving; de afbeelding wordt
  een `figure › img` met alt).
- `Alt+=` met `6CO_2 + 6H_2O -> C_6H_12O_6 + 6O_2` wordt MathML met `msub`.
- *Table* met caption en kopregel, typen in de cellen; *+ Row* in de contextgroep.
- *Insert question › Multiple choice*: de cursor staat in de prompt; `Enter` gaat naar de
  volgende antwoorden; *Mark correct*.
- *Text entry in the sentence*: de focus staat in *Correct answer*.
- Een text entry in de prompt wordt geweigerd (NEST-01).
- `Alt+I` › Feedback › Feedback block: de cursor staat in de feedbacktekst.
- Show "answer right" laat de feedback krimpen; "answer wrong" toont hem.
- Plakken van een voorbeeld uit Word: underline wordt `qti-underline`, een Word-lijst wordt
  `ul`, opmaakstijlen verdwijnen, tabel en `sub` blijven, en de meldbalk verschijnt. Een
  echte `Ctrl+V` met HTML van een webpagina gaat door dezelfde opschoner.
- De klasse `qti-well` en de taal Dutch op een alinea. De XML bevat
  `<p class="qti-well" lang="nl" xml:lang="nl">`, het feedback-blok, de text entry,
  `m:math`, de `figure` met alt en de caption, en geen `u`/`font`/`mark`/`s`.

**Navigatie:**

- Structure: de focus staat in de boom; `Enter` gaat terug naar het vel.
- `Ctrl+Shift+8` zet ¶ aan.
- *Instructions for a role* komt op het hoogste niveau; de studentweergave verbergt het.
- Alle 9 stappen van het pad zijn gehaald en de console geeft geen fouten.

**Niet getest:**

- een schermlezer;
- Firefox en WebKit;
- plakken uit een echte Word- of Google Docs-installatie (het prototype gebruikt
  representatieve klembord-HTML; een echte `Ctrl+V` met HTML is wel getest);
- IME- en RTL-invoer;
- forced colors voor de nieuwe kaders. Het voorwaardelijke kader gebruikt randstijl
  (dubbel/gestippeld) en geen kleur, dus het zou moeten werken, maar dat is niet bekeken.
