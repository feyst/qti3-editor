# Gebruikerstest van de app, 2026-12-04

Ontwerper-a heeft getest. Er is niets gerepareerd.

## Opzet

**Testversie.** Een vaste build van `apps/web` op het moment van de test (22:01). Basis is commit
`bcf2ca4`, plus de werkkopie met 76 nog niet gecommitte wijzigingen van de bouwers. De build is met
`vite preview` geserveerd op poort 5391. Eerst draaide `pnpm dev`, maar de bouwers herladen de
pagina tijdens hun werk, waardoor paden halverwege afbraken.

**Browsers.**
- Chromium 1440×900.
- WebKit: de paden voor meerkeuze, hotspot en feedback, plus de sneltoetsen.
- Licht en donker thema.

**Rollen.**
- *Docent*: geen QTI-kennis, werkt met muis en Word-gewoontes.
- *Constructeur*: let op de XML-weergave, de scoring, de problemenlijst en QTI-namen.

**Paden.**
1. Nieuwe meerkeuzevraag met feedback.
2. Invulvraag (woord selecteren en *Make answer box*, tweede geaccepteerd antwoord).
3. Hotspot (plaatje, drie gebieden, juist markeren, *Try it*).
4. Scoring (Points, Rules, Try scoring, *Edit rules myself…*).
5. XML-weergave.
6. Problemenlijst (statusbalk, klik, F8).
7. Licht en donker.
8. Preview: de standaardpreview en de Citolab-preview achter de vlag `citolabPreview`.

**XML.** De XML van de drie gemaakte vragen (meerkeuze met feedback, invulvraag, hotspot) is
**XSD-geldig** in libxml2 én Xerces. Alle bevindingen hieronder gaan over gedrag, niet over het
schema.

**Screenshots.** Bewijs staat in `gebruikerstest-2026-12-04/bevindingen/`. De galerij voor de
opdrachtgever staat in `gebruikerstest-2026-12-04/galerij/`.

**Ernst.**
- *Kritiek*: een leerling krijgt verkeerde inhoud, of werk gaat verloren zonder dat de docent het merkt.
- *Hoog*: het gewone pad van de docent loopt vast of misleidt.
- *Middel*: het werkt, maar wijkt af van een besluit of verwart.
- *Laag*: afwerking.

---

## Kritiek

### 1. Een feedbackblok werkt niet en verschijnt in een echte player bij elk antwoord
- **Wat ik deed.** Een meerkeuzevraag gemaakt, A als juist gemarkeerd, via *Insert › Feedback ›
  Feedback block* een blok ingevoegd en "Well done: Amsterdam is the capital." getypt. Daarna
  bekeken in Preview, eerst standaard en daarna met de Citolab-vlag.
- **Verwacht (ADR 0042, ADR 0029 §2a).**
  - Bij invoegen vraagt een dialoog *Where/When*.
  - De editor schrijft zelf de outcome `FEEDBACK` en de regel die hem zet.
  - Het blok verschijnt alleen bij een goed antwoord.
- **Wat er gebeurde.**
  - Het blok verwijst naar `outcome-identifier="FEEDBACK"`, maar die outcome wordt niet gedeclareerd.
  - De response processing blijft `match_correct`, dus niets zet `FEEDBACK`.
  - Op het vel staat direct de fout "The outcome variable "FEEDBACK" is not declared."; die heeft de editor zelf veroorzaakt.
  - In de Citolab-preview staat "Well done" ook bij het **foute** antwoord Rotterdam, en al vóór het antwoorden.
  - De vergelijkingstabel eronder zegt tegelijk "Feedback the player shows: –. Not shown: correct." De tabel klopt dus niet met wat de leerling ziet.
  - De XML is wel XSD-geldig, dus export zou dit item doorlaten naar leerlingen.
- **Screenshots.** `bevindingen/01a-feedbackblok-niet-gedeclareerd.png`,
  `01b-feedback-xml.png`, `01c-feedback-bij-fout-antwoord.png`.

## Hoog

### 2. Typen direct na een nieuwe meerkeuzevraag vervangt de hele vraag
- **Wat ik deed.** Op *Start › Multiple choice* geklikt en meteen de vraag getypt, zoals in Word.
- **Verwacht (ADR 0019, ADR 0023).** De cursor staat in een tekstveld: de vraag, de prompt of
  antwoord A. In elk geval verwijdert een gewone toetsaanslag geen object.
- **Wat er gebeurde.**
  - De nieuwe interactie staat als object geselecteerd (`qe-selected`).
  - De eerste letter vervangt de hele interactie; ook het waarschuwingslabel verdwijnt.
  - Ctrl+Z zet de vraag terug, maar een docent die doortypt ziet alleen een gewone alinea.
  - Hetzelfde gebeurt in Chromium en WebKit.
- **Screenshots.** `bevindingen/02a-nieuwe-meerkeuze-geselecteerd.png`, `02b-typen-vervangt-vraag.png`.

### 3. De standaardpreview toont alleen de eerste meerkeuzevraag, zonder vraagtekst
- **Wat ik deed.** *Preview as student* geopend bij drie items: een leeg item met tekst en een
  meerkeuzevraag, de invulvraag en de hotspot.
- **Verwacht (ADR 0001, brief stap 11 punt 1).** Het item zoals een kandidaat het krijgt, gerenderd
  met Citolab `qti-components`.
- **Wat er gebeurde.**
  - Zonder vlag draait een plaatshouder (`PreviewView.tsx`: "a plain choice list").
  - De alinea "Pick one." ontbreekt.
  - Bij een lege prompt staat er "Question", een tekst die de docent nooit schreef.
  - Invulvraag en hotspot tonen "There is no question to try yet."
  - Met de vlag `citolabPreview` werken alle drie goed (`03d`). De echte player is er dus al, maar staat niet standaard aan.
- **Screenshots.** `bevindingen/03a-preview-zonder-vraagtekst.png`, `03b-preview-invulvraag-leeg.png`,
  `03c-preview-hotspot-leeg.png`, `03d-citolab-preview-achter-vlag.png`.

### 4. *Try it* bij een hotspot toont het plaatje niet
- **Wat ik deed.** Een kaart ingevoegd, drie gebieden getekend en benoemd, Amsterdam juist
  gemarkeerd en op *Try it* gedrukt.
- **Verwacht (ADR 0023, ADR 0027).** Proberen als leerling: het plaatje met klikbare gebieden.
- **Wat er gebeurde.** Er verschijnen alleen drie knoppen: "Amsterdam", "The Hague" en "Rotterdam".
  De leerlingweergave verraadt zo de antwoorden als tekst, en de docent kan de plek niet testen.
- **Screenshot.** `bevindingen/04-hotspot-try-it-zonder-plaatje.png`.

### 5. Feedback toevoegen zoals besloten bestaat nog niet
- **Wat ik deed.**
  - Ctrl+Shift+F gedrukt.
  - Insert › Feedback geopend.
  - Gezocht hoe je kiest *wanneer* het blok verschijnt.
- **Verwacht (ADR 0042).**
  - Ctrl+Shift+F of *Insert › Feedback* opent de dialoog *Where/When*.
  - Een zin met velden op het object.
  - De tabel *Who sees what*.
- **Wat er gebeurde.**
  - Ctrl+Shift+F doet niets.
  - Het submenu heeft *Inline feedback (later)*, *Feedback block* en *Feedback after answering (later)*.
  - Het blok heet vast "shown when the answer is right"; in Properties is dat niet te veranderen (alleen alinea-opmaak).
  - Na invoegen blijft de focus op *Mark correct* in plaats van in het blok.
- **Screenshots.** `bevindingen/05a-insert-feedback-menu.png`, `05b-ctrl-shift-f-niets.png`.

## Middel

### 6. In de plaatjesdialoog kun je geen bestand kiezen
- **Wat ik deed.** *Insert question › Click areas on a picture*.
- **Verwacht.** Net als *Invoegen › Afbeelding* in Word: een knop om een bestand van de computer te
  kiezen, of een keuze uit *Media* in het pakket.
- **Wat er gebeurde.**
  - Er is alleen een tekstveld "Picture file or address"; een docent moet een pad of URL typen.
  - Het veld laadt bij elke toetsaanslag een plaatje. Tijdens het typen gaan er verzoeken naar
    `http://l/`, `http://lo/`, `http://loc/` enzovoort.
  - Dat geeft foutmeldingen in de console en verkeer naar willekeurige hosts.
- **Screenshot.** `bevindingen/06-plaatjesdialoog-zonder-bladeren.png`.

### 7. *Edit rules myself…* stapt meteen over, zonder uitleg en zonder weg terug
- **Wat ik deed.** In Scoring op *Edit rules myself…* geklikt.
- **Verwacht.**
  - ADR 0042 (overgenomen uit B): een dialoog *What / After / Why* bij de overstap.
  - ADR 0034 beslispunt 4: MAXSCORE blijft staan als "set by you".
- **Wat er gebeurde.**
  - De overstap gebeurt direct ("Your own rules decide the score.").
  - Er is geen knop om terug te gaan naar standaardscoring; alleen Ctrl+Z helpt.
  - "Highest score" staat op "unknown".
- **Screenshot.** `bevindingen/07-eigen-regels-zonder-dialoog.png`.

### 8. Hoogste score "unknown" bij standaardscoring
- **Wat ik deed.** Scoring › Points bekeken bij de meerkeuzevraag (match_correct) en de invulvraag
  (map_response, twee antwoorden van 1 punt).
- **Verwacht.** De editor weet het maximum (1). De preview zegt zelf "Maximum 1 MAXSCORE".
- **Wat er gebeurde.** Het Points-blad toont "Highest score: unknown". Dat spreekt de preview tegen
  en verwart de docent.
- **Screenshots.** `bevindingen/08a-hoogste-score-unknown.png`, `08b-preview-maximum-1.png`.

### 9. De statusbalk toont verouderde tellingen
- **Wat ik deed.** Gewisseld tussen weergaven, direct na een bewerking.
- **Verwacht (ADR 0012).** De statusbalk en de problemenlijst zeggen hetzelfde.
- **Wat er gebeurde.**
  - De statusbalk toont "1 error · 3 warnings" bij een item zonder problemen, onder andere in de XML-weergave.
  - Open je de lijst, dan staat er "No problems in this item." en verdwijnen de tellers.
  - Het lijkt erop dat de achtergrondcontrole pas bijwerkt bij een wissel.
- **Screenshot.** `bevindingen/09-verouderde-tellingen.png`.

### 10. Twee uitslagen in de preview spreken elkaar tegen
- **Wat ik deed.** Met de Citolab-vlag een meerkeuzevraag goed beantwoord.
- **Verwacht.** Eén uitslag.
- **Wat er gebeurde.**
  - Onder het vel staat "This player and the editor give the same score: 1".
  - Het paneel *Result* rechts blijft op "No answer yet".
  - In de vergelijkingstabel is de kolom *The editor* leeg bij RESPONSE en staat er "unknown" bij `completionStatus`.
- **Screenshot.** `bevindingen/10-twee-uitslagen.png`.

### 11. QTI-namen in de weergave voor de docent
- **Wat ik deed.** Scoring › Points en Preview › Result bekeken als docent.
- **Verwacht (ADR 0034 beslispunt 3, specs/01).** Gewone namen voor de docent. QTI-namen alleen met
  *Show QTI names*.
- **Wat er gebeurde.**
  - Points toont in de kolom *Answer* "choice" en "text-entry".
  - Result toont "Answer given ChoiceA RESPONSE".
  - De constructeur heeft hier wat aan, maar voor de docent zou het "A. Amsterdam" moeten zijn.
- **Screenshot.** `bevindingen/08a-hoogste-score-unknown.png`.

## Laag

12. **"If If" in de regelzin.**
    - Rules toont rij 1 als "If If question 1 is not answered, then:".
    - In de kolom *Now* staan formule- en zintaal door elkaar ("FALSE → no").
    - Screenshot: `bevindingen/12-if-if.png`.
13. **De ballon van de invulvraag.**
    - Er staat een veld zonder zichtbaar label. Het heet alleen via aria "Type an answer" (WCAG 3.3.2).
    - In donker heeft *Another accepted answer* een lichte achtergrond, anders dan de andere knoppen.
    - Het selectievakje *Ignore capitals* is een groot grijs vlak.
    - Screenshots: `bevindingen/13a-invulballon-donker.png`, `13b-invulballon-licht.png`.
14. **Uitlijning van de balk boven het vel.**
    - *Read aloud* en "With this question the student may use" staan tegen de linkerrand, zonder de marge van *Show as*.
    - Bij scrollen schuift het label van het objectkader ("Hotspot question") onder deze balk.
    - Screenshot: `bevindingen/02a-nieuwe-meerkeuze-geselecteerd.png`.
15. **De hotspot-samenvatting.**
    - Er staat een dubbele punt: "…and Utrecht..".
    - In Properties staat *Change picture…* twee keer.
    - Screenshot: `bevindingen/15-hotspot-dubbele-punt.png`.
16. **Properties in de weergaven Structure en XML.**
    - Properties blijft de laatste selectie van het vel tonen ("Feedback › Paragraph"), ook al is daar niets geselecteerd.
    - Screenshots: `bevindingen/16-structuur-en-oude-eigenschappen.png`, `01b-feedback-xml.png`.
17. **XML-weergave.**
    - De weergave is alleen-lezen. Dat is verwacht: *Edit XML of selection* staat op "later".
    - Lange regels lopen rechts van het vak af zonder terugloop.
    - Elk item eindigt met een lege `<p/>`.
18. **Structuurweergave.**
    - Het is een platte lijst zonder de interactie of het feedbackblok.
    - Er staat "Feedback after answering — none" terwijl er een feedbackblok is. Voor de docent is dat
      verwarrend, want modal feedback en feedbackblok zijn voor hem allebei "feedback".
    - Screenshot: `bevindingen/16-structuur-en-oude-eigenschappen.png`.
19. **Startscherm.**
    - Er staat "Short answer — Not built yet", maar een invulvraag maken werkt al: via *Insert
      question › Short answer* en via een woord selecteren en *Make answer box*.
    - Screenshot: `bevindingen/19-start-short-answer-not-built.png`.
20. **Sneltoetsen op de Mac.**
    - De volgorde wijkt af van Windows/Linux. Op de Mac is Scoring ⌥⌘5 en Preview ⌥⌘4; op Windows/Linux is Scoring Ctrl+Shift+4 en Preview Ctrl+F2.
    - Dat ⌥⌘ is gekozen om de macOS-schermafdruktoetsen te vermijden, is goed.
    - Screenshot: `bevindingen/20-mac-sneltoetsen.png`.

---

## Wat goed werkte
- **Invulvraag zoals in Word.** Een woord selecteren en *Make answer box* geeft direct een ballon
  met *Accepted answers*. Een tweede antwoord en *Ignore capitals* schrijven correct een
  `qti-mapping` met `case-sensitive="false"` en wisselen naar `map_response`. *Try scoring* rekent
  "amsterdam" en "a'dam" goed en "Rotterdam" fout.
- **Meerkeuze invullen.** Enter van prompt naar antwoord en van antwoord naar het volgende antwoord.
  *Mark correct* en Properties › *Correct answer* blijven gelijk.
- **Hotspot tekenen.** Eén sleep tekent een gebied, en een sleep in een bestaand gebied verplaatst
  het (ADR 0027). Benoemen en juist markeren gaan in de rij. De coördinaten zijn bewerkbaar in
  Properties.
- **Citolab-preview (achter de vlag).** Tekst, kaart en keuzes kloppen, met de vermelding "Another
  player may place and style things differently" en de vergelijking met de editor.
- **Lettertypen zijn zelf gehost.** Bij gewoon gebruik gaat er geen verzoek naar een externe host
  (ADR 0005). De uitzondering staat bij bevinding 6.
- **Donker thema.** Het vel blijft licht en is iets gedimd (ADR 0005, open punt 1). Verder is het
  consistent, op de ballon van bevinding 13 na.

## Galerij voor de opdrachtgever
In `gebruikerstest-2026-12-04/galerij/` staan tien screenshots op 1440×900:
- de startpagina (licht);
- meerkeuze, invulvraag met ballon, hotspot met drie gebieden en het scoringsblad, elk licht en donker;
- de preview van de hotspot na een goed antwoord (licht).

Let op: de preview-screenshot is gemaakt met de vlag `citolabPreview`, omdat de standaardpreview de
hotspot niet toont (bevinding 3).
