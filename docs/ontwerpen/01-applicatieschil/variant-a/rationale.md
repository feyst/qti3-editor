# Variant A — rationale: "Word met een pakketmap ernaast"

Prototype: [index.html](index.html) (bovenaan te schakelen tussen Windows, macOS, Linux,
web in Chrome/Edge en web in Firefox/Safari). Kaart van alle functies: [kaart.md](kaart.md).

## De richting

De schil gedraagt zich als een tekstverwerker met een map ernaast: een menubalk die álles
bevat, één werkbalk met het dagelijkse werk en een contextgroep voor de selectie, een
zoekveld in de titelbalk dat elke opdracht en elke instelling vindt, en links het pakket als
gewone boom. Er is één UI zonder modi: wat de docent niet nodig heeft, zit één klik dieper
en is daar altijd te vinden.

## Voor wie

- **Docent** (gewone pad): kent Word en Teams, niet QTI. Herkent het startscherm (tegels,
  recente bestanden), het vel, de werkbalk, *Insert*, de statusbalk en de
  spellingcontrole-achtige problemenlijst. Hoeft niet te weten wat een pakket, item of
  response-declaratie is.
- **Toetsconstructeur**: wil alles, snel. Krijgt het volledige menu met sneltoetsen, het
  zoekveld (ook op QTI-naam: `max-choices` vindt het veld), *Show QTI names*, het
  Variables-paneel en een alleen-lezen XML-tab die precies laat zien wat er opgeslagen
  wordt.

## Waarom zo

1. **Menubalk + één werkbalk, geen lint.** Het lint van Word is groot omdat Word honderden
   opmaakfuncties heeft. Hier is het dagelijkse werk klein: typen, opmaken, een vraag
   invoegen, het juiste antwoord aanwijzen, bekijken en opslaan. Dat past in één werkbalk.
   De rest (scoring, feedback, toetsen, toegankelijkheid) gaat over één object en hoort in het
   eigenschappenpaneel, niet in tabbladen vol knoppen. De menubalk is de volledige kaart. Hij
   is met het toetsenbord te bedienen (Alt/F10, pijltjes, Alt+letter) en hoort op macOS in de
   systeemmenubalk. Een lint kan dat niet.
2. **Zoeken als vangnet.** Word 365 heeft een zoekveld in de titelbalk ("Search", Alt+Q).
   Docenten kennen dat. Hier vindt het zoekveld ook instellingen diep in het paneel. Daarmee
   is "het zit één laag dieper" geen verstopplek: wie de plek niet weet, typt het woord.
3. **Eén UI met progressieve onthulling, geen eenvoudig/expert-schakelaar.** Een modus
   verbergt functies, en dan zegt een collega "zet expert aan" en vindt de docent het niet
   terug. Hier is de eerste laag altijd het gewone pad (Answer type, Correct answer, Points,
   Shuffle). Alles daarna staat in inklapbare secties met een teller ("More options · 6
   settings"). *Show QTI names* voegt alleen labels toe en haalt niets weg.
4. **Het juiste antwoord aanwijzen op het vel zelf.** Elke keuze heeft een knop *Mark
   correct*. Zolang er geen juist antwoord is, staan die knoppen zichtbaar; daarna alleen bij
   selectie. Er is ook de contextgroep in de werkbalk en het veld in het paneel. De voetregel
   van het object zegt wat er nog mist ("No correct answer yet") of wat er staat ("Correct
   answer: B · 1 point"). Zo voorkomt het object zelf een onscoorbare vraag.
5. **Een pakket is een map, een vraag is een document.** De docent maakt "een vraag". Onder
   water zit die altijd in een pakket. Daarom kan Opslaan meteen een uploadbare .zip
   opleveren, en kan een los .xml-item gewoon geopend worden (ADR 0004). Links staat het
   pakket als boom (Questions, Tests, Shared texts, Pictures and media). Open documenten
   worden tabs in het midden; een XML-weergave of een toets opent als extra tab.
6. **Preview op dezelfde plek, niet ernaast.** Editor en preview gebruiken dezelfde letter
   en dezelfde opmaak (ADR 0002 punt 8). Naast elkaar zou je twee keer hetzelfde vel zien op
   halve breedte. *Edit · Preview* rechts in de werkbalk wisselt in place. In preview geef je
   antwoord, druk je *Submit answer* en zie je de score. Het rechterpaneel toont dan
   *Result* (RESPONSE, SCORE, MAXSCORE). Esc brengt je terug. Wie een tweede scherm heeft,
   gebruikt op desktop *Preview in separate window*.
7. **Opslaan zegt altijd eerlijk waar je werk is.** De statusbalk toont één zin:
   - Desktop en Chrome/Edge: "Not saved yet · autosave for recovery on", daarna
     "Saved · C:\…\Photosynthesis.zip" of "Unsaved changes · …". Opslaan gebeurt in place
     (desktop: plugin-fs; Chrome/Edge: File System Access).
   - Firefox/Safari: "Kept in this browser 10:31 · not downloaded yet", daarna "changed since
     download at 10:31". Er is een vaste melding bovenaan ("This browser cannot save into a
     folder…"), en *Save* heet in het menu *Save (download .zip)*. Het werk staat
     doorlopend in browseropslag. Sluit je het tabblad, dan toont de browser zijn eigen
     waarschuwing; de tekst daarvan kunnen we niet bepalen. Bij terugkomst biedt het
     startscherm "Your work was kept in this browser" met *Open recovered version*. Werk gaat
     dus niet verloren, ook niet als iemand de waarschuwing wegklikt.
   - Crash op desktop: een herstelkopie elke 30 s, bij de volgende start een balk "QTI Editor
     closed unexpectedly. Your work was recovered." (zoals *Document Recovery* in Word).
8. **Eerste gebruik zonder uitleg.** Het startscherm toont tegels met een schets van het
   vel: Blank question, Multiple choice, Short answer, Test, Shared text. Daaronder staan de
   recente bestanden en een sleepvlak. Na *Blank question* staat de cursor op het vel, met de
   plaatshouder "Type your question here. Then use Insert question to add a way to answer."
   Onder de tekst staat een link *Insert question*. Het gewone pad (typen, invoegen, drie
   keuzes, Mark correct, Preview, Save) kost in het prototype zo'n 12 handelingen. Met het
   toetsenbord alleen gaat het ook: Enter, typen, Ctrl+Shift+Q, Enter, typen/Tab, F8, Tab,
   Enter, Ctrl+Shift+Enter, pijl, Enter, Esc, Ctrl+S.
9. **Validatie als spellingcontrole.** De statusbalk telt de problemen altijd
   ("1 warning"), en de pakketboom zet een badge bij de vraag. F8 opent de lijst en springt
   naar het volgende probleem. Daarbij selecteert hij het object en zet hij de focus op de
   plek waar je het oplost (bij "No correct answer" op de eerste *Mark correct*-knop).

## Wat het opoffert

- **Geen lint.** Een docent die alleen het Word-lint kent, moet *Insert question* en het
  paneel leren in plaats van tabbladen. Functies voor gevorderden staan niet in beeld maar in
  menu, paneel of zoekveld. Dat is minder ontdekbaar dan grote knoppen, en daarom het eerste
  om met docenten te testen.
- **Het paneel wordt lang bij complexe interacties.** Alles over één object staat in één
  paneel met secties. Bij bijvoorbeeld graphic-gap-match is dat veel scrollen. Grote
  onderwerpen (scoring-regels, template processing, toetsstructuur) gaan daarom naar een
  eigen documenttab of dialoog.
- **Geen preview naast de editor als standaard.** Wie tijdens het typen het kandidaatbeeld
  wil zien, moet wisselen of op desktop een tweede venster openen. Op het web is er geen
  tweede venster in dit ontwerp.
- **Altijd een pakket.** Een docent die "alleen één XML" wil, krijgt standaard een .zip. Dat
  kan anders via *Save as › Single question (.xml)*, maar het is een extra keuze.
- **Tabs naast een boom** is dubbel navigeren voor wie maar één document heeft. We
  accepteren dat, want toetsconstructeurs werken met item, stimulus en toets tegelijk.
- **Sneltoetsen op het web** moeten wijken voor de browser: geen Ctrl+N of Ctrl+W, en
  preview zit niet op F5 of Ctrl+P. De sneltoetsen verschillen daardoor iets tussen web en
  desktop. Ze komen wel uit één tabel, en het menu toont per platform de juiste.

## Platformconventies

- **Windows**: menubalk in het venster, Alt-mnemonics (Alt toont onderstreping, F10 opent de
  menubalk), *Tools › Options…*, Alt+F4, primaire dialoogknop links van Cancel.
- **macOS**: menu's in de systeemmenubalk met appmenu *QTI Editor* (About, Settings… ⌘,,
  Quit ⌘Q) en een *Window*-menu. Geen mnemonics. ⌘-sneltoetsen. Primaire knop rechts.
  Opslaan via een sheet.
- **Linux**: menubalk in het venster met Alt-mnemonics, *File › Settings…*, Ctrl+Q,
  Ctrl+Shift+Z voor Redo, GTK-bestandskiezer, primaire knop rechts.
- **Web**: geen titelbalk. Menubalk en zoekveld delen één rij onder de browserbalk.
  Sneltoetsen die de browser reserveert, laten we weg.

## Aannames en open punten

- Of docenten *Mark correct* op het vel zonder uitleg vinden. Het prototype toont de knoppen
  bij elke keuze zolang er geen juist antwoord is; testen met 1–2 docenten.
- Het herstelinterval (30 s) en de bewaartermijn (7 dagen) zijn voorstellen.
- De XML in de XML-tab is in het prototype een schets, geen gevalideerde output.
