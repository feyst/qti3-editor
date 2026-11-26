# Variant C — "Build · Answer key · Try it"

## De richting in één zin

Elke vraag heeft op haar kader drie standen: **Build** (schrijven), **Answer key** (de vraag
zelf beantwoorden; wat je antwoordt ís het juiste antwoord) en **Try it** (als leerling
antwoorden en de score zien) — voor alle interactiesoorten hetzelfde.

## Voor wie

- **Docenten.** Een antwoordmodel invullen kennen zij al: je maakt de toets zelf. Er is niets
  te leren per vraagsoort: bij volgorde zet je de volgorde goed, bij koppelen vink je de paren
  aan, bij een invulvak typ je het antwoord.
- **Toetsconstructeurs.** Zij krijgen dezelfde drie standen, plus per antwoord en per vraag
  alle attributen in Properties, de afgeleide opslagvorm in gewone taal met de QTI-vorm
  erachter, en Alt+Q op QTI-naam.

## Waarom zo

1. **Eén gebaar voor het juiste antwoord, in plaats van één per soort.** De voor de hand
   liggende oplossing is per interactie een eigen manier bedenken: "Mark correct" bij keuze,
   rangnummers bij volgorde, lijnen trekken bij koppelen, een tabel bij tekst. Dat zijn negen
   dingen om te leren in 3a en straks tweeëntwintig. Hier is het er één: beantwoord de vraag.
   De sleutel-editor is dezelfde widget als wat de leerling krijgt, dus hij kan niets
   vastleggen wat een leerling niet kan antwoorden.
2. **Toegankelijkheid komt mee.** Koppelen en ordenen moeten voor de leerling al zonder muis
   kunnen. Omdat de auteur dezelfde bediening gebruikt (raster met vinkjes, lijst met
   `Alt+Shift+↑/↓`, keuzelijst per gap), is er geen aparte sleepinteractie die alleen in de
   editor bestaat.
3. **Bouwen en sleutelen lopen niet door elkaar.** In Build staat geen enkele knop die de
   sleutel verandert; de sleutel is er wel te lezen (tint en "correct", rangnummers, een
   regel "Answer key: …"). Zo kan typen de sleutel nooit ongemerkt raken, en is op het vel
   altijd te zien wat de leerling ziet.
4. **Proberen is één toets verder.** `F2` gaat van Build naar Answer key naar Try it. De proef
   van één vraag toont de score en waarom, en verwijst vanaf daar naar de puntenverdeling van
   stap 4.
5. **Grenzen kunnen niet botsen.** "Students may pick: one / several" stuurt `max-choices` én
   de cardinality. At most en At least houden elkaar vast, en At most kan niet onder het
   aantal juiste antwoorden. Bij koppelen hoogt de editor "Pairs allowed" en "Can be used" op
   als de sleutel dat nodig heeft, en zegt dat. De gebruiker ziet wat er gebeurde en waarom;
   er ontstaat geen ongeldige tussenstand (MINMAX, BIND-03).
6. **De declaratie is "Answer storage".** Naam plus een zin als "a set of pairs, row → column",
   die meebeweegt. Wie de QTI-vorm wil zien, zet *Show QTI names* aan; wie haar wil bewerken,
   gaat naar Scoring.
7. **Gaps maak je uit de zin.** Typ de hele zin, selecteer een woord, `Ctrl+G`. Dat levert in
   één handeling de gap, het sleepwoord en het juiste antwoord. Afleiders voeg je los toe.
8. **Inline-vragen krijgen hetzelfde kader, onder de alinea.** Geen zwevende popover die tekst
   bedekt; het kader staat in de leesvolgorde en `Esc` brengt je terug naar het vakje.
9. **Van soort wisselen zegt vooraf wat er gebeurt:** Stays / Changes / Does not fit, per
   doelsoort, en waarom een doel niet kan. Wat niet past (zoals twee juiste antwoorden bij een
   volgorde) wordt gewist, maar Undo brengt het precies terug.

## Wat het opoffert

- **Eén stap extra bij de eenvoudigste vraag.** Bij meerkeuze met één juist antwoord is
  "Mark correct" op de rij één klik; hier zijn het er twee (Set the answer key, dan het
  antwoord) of `F2` en spatie. De richtlijn en ADR 0012 gaan uit van "Mark correct" op de
  rij; deze variant vervangt dat. Als de jury de winst van één patroon niet tegen die klik
  vindt opwegen, is een tussenvorm mogelijk: bij choice in Build de rij aanklikbaar maken als
  snelkoppeling naar dezelfde sleutel.
- **De sleutel is in Build alleen te lezen.** Wie een fout ziet, moet van stand wisselen.
- **Drie standen per vraag is meer kader.** Het tabblokje rechtsboven staat op elke vraag,
  ook als je alleen leest.
- **"Try it" naast "Preview as student".** Twee manieren om te proberen. De ene is voor één
  vraag, de andere voor de pagina; de namen en de toetsen (F2 en Ctrl+F2) houden ze uit
  elkaar, maar het blijft uit te leggen.
- **Automatisch ophogen van grenzen** is handig maar verandert een instelling die de auteur
  niet aanraakte. Het wordt gemeld; een strengere variant zou weigeren en om bevestiging vragen.
- **Tekstantwoorden met verschillende punten** vallen buiten Answer key; daarvoor moet je naar
  Scoring. Answer key kent alleen "goed".

## Doorwerking naar 3b en 3c

Het patroon vraagt per interactie drie dingen: een Build-vorm, de leerlingwidget (voor Answer
key en Try it) en de Properties-secties.

| Interactie | Answer key = |
|---|---|
| Hotspot, graphic order | de juiste gebieden aanklikken, resp. in volgorde aanklikken. Gebieden tekenen is Build |
| Select point, position object | het punt aanwijzen of het object neerzetten; de editor stelt voor er een gebied omheen te maken (area mapping, gedeelde tekenfunctie met stap 4) |
| Graphic associate, graphic gap match | paren maken zoals de leerling; daarnaast dezelfde rastervorm als bij Match als toetsenbordweg |
| Slider | de schuif op de juiste waarde zetten |
| Media, drawing, upload | geen sleutel: zelfde melding als bij Essay ("marked by a person" of "counts plays") |
| End attempt | geen sleutel; Try it laat zien wat de knop doet |
| PCI | de module zelf in de stand Answer key, als de PCI een antwoord teruggeeft; anders handmatig een waarde in Scoring |
| Custom (verouderd) | alleen tonen en bewaren; geen standen |

Voor grafische interacties is de leerlingwidget met de muis niet genoeg: elke heeft een
lijstvorm nodig (gebieden bij naam) als toetsenbordweg in Answer key.

## Wat bewust niet is gedaan

- **Hottext en associate** zijn een schets (tekst in het kader), zoals de brief toestaat.
- **Van soort wisselen** werkt alleen tussen choice en order; de andere doelen staan in de
  dialoog met de reden waarom ze (hier) niet kunnen.
- **Rijke inhoud in antwoorden** (opmaak, afbeeldingen, formules), `qti-gap-img`, `match-group`,
  `template-identifier`/`show-hide`: geplaatst in `kaart.md`, niet gebouwd.
- **Shuffle in Try it**: de proef toont de geschreven volgorde.
- **Punten, mapping, response processing** (stap 4): alleen de verwijzingen.
- **Undo** wordt beloofd in de meldingen maar bestaat niet in het prototype.
- **Slepen** met de muis (ordenen, koppelen, gaps vullen): alleen de toetsenbord- en klikvorm.
- **Structure-weergave en Preview van de pagina**: knoppen geven een melding.
- **Het vlak** is een eenvoudige nabouw (alinea's als losse velden), niet het ProseMirror-vlak
  van ADR 0019. `02-item-documentvlak/definitief/` bestond nog niet; ik heb mijn eigen
  schilcode uit stap 2 hergebruikt en het objectkader met tabje gevolgd.
- **XML-weergave** is een schets zonder outcome-declaraties en response processing; niet tegen
  de XSD gevalideerd. De mapping bij text entry is erin gezet om te laten zien waar meerdere
  antwoorden terechtkomen; de vorm hoort bij stap 4.

## QTI-spec

Geraakt volgens `spec-brief.md`: choice, order, match, gap match, inline choice, text entry,
extended text; regels BIND-01/02/03, MINMAX-01/02/03, ORDER-01, STR-01, STRID-01, ID-01, NEST-01.
Paragraafnummers staan in de spec-brief; ik heb ze niet zelf nagelezen. Vragen voor de
spec-analist:

1. Mag de editor bij inline choice `required` en `min-choices` altijd samen zetten?
2. Is `match-max="0"` (geen limiet) een goede standaard voor de kolommen van een match, en `1`
   voor de rijen?
3. Meerdere geaccepteerde tekstantwoorden: eerste als `qti-correct-response` plus alle als
   `qti-map-entry` met waarde 1 — is dat de vorm die stap 4 wil?

## Hoe getest

Playwright, headless Chromium, 1366×900, 82 controles, alle geslaagd, geen consolefouten.
De acht paden zijn gelopen, grotendeels met het toetsenbord:

1. Meerkeuze: vier antwoorden met Enter; laatste "stays in place" via Shift+F10; "Several
   answers", At most 2 en Shuffle via Alt+Q; F2 naar Answer key, twee vinkjes met spatie, het
   derde wordt geweigerd; At most kan niet naar 1; Try it geeft 1 of 1; XML heeft
   `multiple`, `max-choices="2"`, `fixed`, twee juiste waarden.
2. Volgorde: antwoorden verplaatsen in Build; sleutel zetten met Alt+Shift+pijl; waarschuwing
   "geschreven in de juiste volgorde zonder shuffle", F8 zet de focus op Shuffle.
3. Match 2 × 3: raster met benoemde vakjes; twee paren; "Pairs allowed" gaat naar 2 en kan
   niet terug naar 1; XML `directedPair`, `multiple`.
4. Gap match: zin typen, woord selecteren, Ctrl+G; tweede gap met de knop; afleider; Try it 1 of 1.
5. Inline choice: opties met Enter, sleutel met de dropdown, het vakje toont de juiste optie.
6. Text entry: twee geaccepteerde antwoorden met Enter, dubbele geweigerd, hoofdletters
   genegeerd in Try it, waarschuwing bij `^…$` in het patroon; Esc sluit het kader.
7. Essay: `expected-lines` via Alt+Q op de QTI-naam, 8 regels op het vel; "several answers"
   geeft `max-strings`; geen sleutel en geen probleem.
8. Choice → order: dialoog noemt wat niet past; antwoorden, fixed en shuffle blijven; sleutel leeg.

Ook: hernoemen van een antwoord werkt door in de sleutel, dubbele naam geweigerd, vraag
verwijderen met Delete, en op zeven punten gecontroleerd dat de focus niet op `body` valt.
Niet getest: schermlezer, Firefox/Safari/WebKit, forced colors, macOS-stand, slepen.
