# Variant B (stap 11): kaart van alle opties

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron en tests:
[bron/](bron/). Volledigheid volgt [spec-brief.md](../spec-brief.md) (§1–§5) en [brief.md](../brief.md).

De statussen:
- **Klikbaar**: zit in het prototype en is getest in `bron/paths.mjs`.
- **Getoond**: zit in het prototype, maar geen pad doorloopt het.
- **Ontwerp**: de plek staat vast, maar er is geen voorbeeldvraag die het laat zien.

## Leeswijzer

Twee Word-plekken dragen het hele ontwerp.
- **Print Preview** wordt *Try as student* (Ctrl+F2): het hele venster wordt de proefomgeving.
  - Links staan de instellingen, zoals de afdrukinstellingen van Word.
  - In het midden staat het vel in de echte player.
  - Rechts staat *What happened*, zoals *Reveal Formatting*.
  - Esc gaat terug.
- **De spellingcontrole** wordt de problemenlijst.
  - Problemen zijn kronkels op het vel: rood golvend voor een error, dubbel voor een warning, gestippeld voor een note.
  - De lijst staat in de dock onder het vel (F7).
  - F8 en Shift+F8 springen naar de volgende en vorige melding (ADR 0005).
  - Oplossingen staan er als suggesties, met *Ignore* bij een warning.

| Waar | Wat |
|---|---|
| Werkbalk | *Try as student* (Ctrl+F2), *Check* (F7), *QTI names* |
| Links (bewerken) | *Package*, met per vraag het aantal meldingen, het filter "only with problems" en *Try every question now* |
| Midden (bewerken) | Het vel met kronkels; een regel uit de scoring staat als "rule n" in de scorebalk |
| Dock (bewerken) | *Problems*: filters, *This question* / *Whole package*, rijen met kaart (oplossingen, *Ignore*, *Show on the page*, *Why?*); verder *Scoring* met voorbeeldkandidaten |
| Statusbalk | Het boekje (aantal meldingen, klik = F7), de laatste melding, de modus |
| Proberen, links | De instellingen (zie §2) |
| Proberen, midden | De balk *Answering / Review / Right answer*, *Show hidden* (¶), de player, *Submit answer* (Ctrl+Enter) |
| Proberen, rechts | *What happened*: *Result*, alle outcomes, feedback met waarom, *Scoring in the last attempt* (regels met hun uitkomst), *Attempts* |
| Toetsen | Ctrl+F2, Esc, F6 (volgend paneel), F7, F8/Shift+F8, F9 (*Draw again*), Ctrl+Enter, Ctrl+Shift+8, Ctrl+S, Ctrl+Z |

## 1. De itemsessie (spec-brief §1, `info§2.2.1`)

| Spec | Waar | Status |
|---|---|---|
| initial: template processing, dan responses NULL/default | Bij het openen van *Try as student* en bij *Start over* trekt `createItemSession` de waarden. Een vooringevuld default staat in de player | Klikbaar (p3) |
| interacting, `numAttempts` | De regel "Attempt 2 of 3" naast *Start over*; `numAttempts` onder *What happened* | Klikbaar (p1) |
| `duration` (alleen bij `time-dependent`) | *More settings… › Time per attempt*. Bij een vraag die niet tijdsafhankelijk is staat er waarom het niet kan, met TIME-01 als oplossing | Klikbaar (p6, TIME-01) / Getoond |
| suspended | Niet getoond. Een losse vraag in de preview wordt niet onderbroken | Ontwerp: hoort bij de toetspreview |
| einde poging: RP; niet-adaptief eerst terug naar default | *Submit answer* roept `session.submit`. *What happened › Scoring in the last attempt* toont elke regel met de tak die liep | Klikbaar (p1, p2) |
| feedback modal/block/inline, `show-hide` | De player toont wat volgens onze outcomes zichtbaar is. *What happened › Feedback* zegt per blok "shown" of "not shown", met de reden | Klikbaar (p1, p2) |
| verborgen feedback | *Show hidden* (¶, Ctrl+Shift+8) toont verborgen feedback gestippeld, met "Hidden · …", zoals verborgen tekst in Word | Klikbaar (p1) |
| adaptief, `completionStatus` | Bees 5: herhalen tot *completed*. *Attempts* vervalt dan ("until it says it is finished") | Klikbaar (adaptief pad) |
| end attempt | De hintknop in de player. Wij vangen het event; de knopresponse wordt `true` en RP draait. In de voorbeeldkandidaten heet het "asks for a hint" | Klikbaar (adaptief pad) |
| closed | Na de laatste poging staat de player op `readonly` en staat er "3 attempts · finished" | Klikbaar (p1) |
| review | Balk › *Review*: de eigen antwoorden, alleen lezen. Alleen als *Student may look back* aan staat | Klikbaar (p1) |
| solution | Balk › *Right answer*: `correctResponses` in de player. Bij een interactie zonder correct response staat er "no right answer for …" | Klikbaar (p1) |
| `completionStatus` not_attempted / unknown / completed / incomplete | *What happened › Result* en de outcomes | Klikbaar |

## 2. Instellingen (spec-brief §2)

Links bij *Try as student*. Onderaan staat dat ze niet in de vraag worden opgeslagen en dat een
losse vraag start met de QTI-defaults, met feedback, review en de juiste antwoorden aan (ADR 0015).

| Spec | Label (QTI-naam klein erachter) | Status |
|---|---|---|
| `max-attempts` (1, n, 0 = onbeperkt; genegeerd bij adaptief) | *Attempts*: 1 (default), 2, 3, 5, Unlimited; bij adaptief een zin in plaats van de keuzelijst | Klikbaar (p1) |
| `show-feedback` | *After the last attempt*: *Show feedback* / *No feedback* | Klikbaar (p1) |
| `allow-review` | *Afterwards › Student may look back* | Klikbaar |
| `show-solution` | *Afterwards › Show the right answer* | Klikbaar (p1) |
| `allow-skipping` | *More settings… › The student may skip the question*, met de uitleg dat het alleen in een toets uitmaakt | Getoond |
| `validate-responses` | *Answers*: *Accept any answer* / *Only valid answers* | Klikbaar (p5) |
| `shuffle` met `fixed` | *Order of the answers › Shuffle again* (ook bij *Start over*). Een vaste keuze blijft staan | Klikbaar (p1) |
| templatewaarden trekken | *Values*: tabel met de waarden, *Draw again* (F9), *Draws so far* | Klikbaar (p3) |
| templatewaarden vastzetten | Slotknop per waarde. Daarna kun je de waarde zelf typen; *Unlock all* | Klikbaar (p3) |
| constraint niet waar na 100 pogingen (PREV-01) | Een blok onder de waarden: geen waarden gevonden, welke voorwaarde faalt, welke waarde vastzit. Ook als *When tried*-melding in de lijst | Klikbaar (p3) |
| `QTI_CONTEXT` en contextvariabelen | *More settings… › Context*: *Student number*, *Test*, *Environment* | Getoond |
| PNP-supports | *Student*: *Default student*, *Has it read aloud*, *Uses a glossary*, *Read aloud and glossary*. De catalogtekst verschijnt als ballon in de marge (`readAs`), zoals een opmerking in Word | Klikbaar (p4) |
| `data-qti-suppress-tts` | Ballon "Not read aloud: (Figure 2)" bij *Has it read aloud* | Klikbaar (p4) |
| `qti-keyword-emphasis` | Ballon zoals bij de andere supports, uit `readAs` | Ontwerp |
| `view` | *Seen as*: Student, Scorer, Author, Tutor, Proctor, Test constructor | Klikbaar (p1, rubric voor de scorer) |
| taal van card-entries (`xml:lang`) | *Language*, alleen als de vraag meer talen heeft | Klikbaar (p4) |

## 3. Geldig antwoord (spec-brief §2, `info§7.19.7`)

| Spec | Waar | Status |
|---|---|---|
| `min-choices` / `max-choices` | Bij *Only valid answers* controleert `checkResponses` vóór het indienen. De poging telt niet. Onder de player staat de melding zoals de student die krijgt, met de regel eronder | Klikbaar (p5) |
| `data-min-selections-message` / `data-max-selections-message` | Eigen melding van de auteur ("Choose two animals."), met "(your message; the rule: …)" erachter; anders "(the player's own words …)" | Klikbaar (p5) |
| `min-associations`, `min-strings`, `required`, `match-min`, `min-plays` | Zelfde blok, tekst uit `responseMessagesEn` | Ontwerp |
| `pattern-mask` / `data-patternmask-message` | Zelfde blok | Ontwerp |
| melding van de player zelf | `validate(true)` op de player, zodat ook diens eigen melding zichtbaar is | Klikbaar (p5) |

## 4. Wat de preview niet bewijst (spec-brief §4)

| Spec | Waar | Status |
|---|---|---|
| één player | Onder de player: "This is one player: Citolab qti-components 9.6.2. Other players can show the question differently …" | Klikbaar |
| verschil tussen player en engine | Melding *Players can differ* met beide scores. De score van onze engine telt | Klikbaar (p2 bij een leeg antwoord) |
| `qti-custom-operator`, PCI zonder module (PREV-03) | *When tried*-melding met de tekst uit `previewMessagesEn` (`preview.custom-operator`, `preview.pci-module`) | Ontwerp |
| CAT, toetspreview | Niet in deze stap (ADR 0015 open punt 2) | Niet ontworpen |

## 5. Problemenlijst (spec-brief §5)

| Spec | Waar | Status |
|---|---|---|
| laag 1, XSD (`checkSerializable`) | Rij met "XSD" en ASI 3.0.1. Oplossing bijv. "Put the text in a content body" | Klikbaar (p6) |
| laag 2, regelcatalogus (`validate`) | Rij met regel-id, ernst en tekst. *Why?* opent `specRef` als link | Klikbaar (p6) |
| laag 3, preview-signalen (`previewScenarios`) | Filter *When tried*. De rij zegt welke voorbeeldkandidaten probeerden ("4 tries: right answer, no answer, …") | Klikbaar (p2) |
| FB-01 statisch en uitgevoerd | Eén rij. Is FB-01 statisch gevonden en ook bij proberen gezien, dan staat de proefuitkomst in de kaart | Klikbaar (p2, p6) |
| FB-01 oplossing | "Move rule 2 after rule 3": de feedbackregel verschuift na de regel die SCORE zet | Klikbaar (p2) |
| PREV-01 | Zie §2 | Klikbaar (p3) |
| PREV-02 (NULL-score) | Rij "With no answer the score is empty". Geen automatische oplossing; *Why?* legt `map-response` op NULL uit | Klikbaar (p2) |
| ernst error / warning / note | Kronkels (golvend, dubbel, gestippeld) en filters *Errors* / *Warnings* | Klikbaar (p6) |
| *Ignore* | Alleen bij een warning of note; teruggedraaid met Ctrl+Z | Klikbaar (p6) |
| drie gevallen literal-Schematron (PCI-02, MINMAX-04, BIND-02 bij record) | Warning met een eigen regel: "Valid by the specification. A validator that applies the embedded Schematron literally rejects it." (`literalSchematron`) | Ontwerp |
| correcties | Oplossingen voor XSD, AUTH-16, EXT-01, ALT-01, IDREF-01, MINMAX-01, AUTH-11, AUTH-02, BIND-01, BIND-02, TIME-01 en FB-01 | Klikbaar (p6, deels) |
| updates 3.0.0 (ADR 0006) | Eigen soort en filter *Updates*, met de zin "written as QTI 3.0.1 when you save" | Klikbaar (p6) |
| doorlopend | Na elke wijziging opnieuw; het boekje in de statusbalk telt mee | Klikbaar |
| volledig bij opslaan | Ctrl+S proeft ook elke vraag (*When tried*) en zegt hoeveel meldingen er zijn. Opslaan gaat altijd door (ADR 0022) | Klikbaar |
| klik naar het element | *Show on the page* en F8 zetten de cursor op het element en markeren het | Klikbaar (p6) |

## 6. Schaal

| Wat | Waar | Status |
|---|---|---|
| 30 meldingen in één vraag | Bij meer dan 12 meldingen groepeert de lijst per regel (dicht te klappen). F8 loopt in documentvolgorde | Klikbaar (p6) |
| 200 vragen | *Open the question bank (200)*. *Whole package* groepeert per regel, met het aantal vragen per groep. *Try every question now* proeft in stukken en blijft bedienbaar | Klikbaar (schaal) |
