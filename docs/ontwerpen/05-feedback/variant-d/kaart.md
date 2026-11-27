# Kaart — stap 5 feedback, variant D "Who sees what"

Waar elke optie uit de brief en de spec-brief zit. "Gebouwd" = klikbaar in `index.html` en getest
(`bron/run5*.mjs`); "beschreven" = plek vastgelegd, niet in het prototype.

## Het gewone pad in één zin
Zet de cursor waar de student de feedback moet zien (vraag, antwoord, alinea, hintknop), druk
**Ctrl+Shift+F** (Insert › Feedback…, de knop *Add feedback*, Shift+F10 › *Add feedback…*), kies *Where* en
*When* in gewone taal, Enter, typ de tekst. De tabel **Who sees what** onder het vel laat direct zien welke
voorbeeldleerling hem krijgt; de item-sessie rekent dat uit.

## De elementen

| Element / onderdeel | Waar | Stand |
|---|---|---|
| `qti-modal-feedback` (info §5.93) | Add feedback › *In a pop-up after submitting*; staat op het vel onder de streep "After submitting (pop-ups)"; Properties › *Where and how* › *Pop-up after submitting* zet een blok om naar een pop-up en terug | gebouwd |
| `title` (modal) | Properties › *Where and how* › *Pop-up title*; standaard "Well done" / "Not quite" / "Feedback" naar de voorwaarde; melding dat een player hem mag weglaten (§5.93.4) | gebouwd |
| `qti-feedback-block` (§5.49) | Add feedback › *In the text, under …*; ook in een keuze (beschreven: Properties › *Where and how* › "A paragraph in the answer") | gebouwd (in de tekst) |
| `qti-feedback-inline` (§5.52) | Add feedback › *Inside the answer “…”* (vanaf een antwoord) of *Inside every answer* (vanaf een vraag); ook midden in een zin: Ctrl+Shift+F met een selectie in de tekst (beschreven) | gebouwd (in antwoorden) |
| `qti-feedback-block` in `qti-template-block` (§5.148) | zelfde dialoog, binnen een template-blok (stap 6) | beschreven |
| `qti-test-feedback` (§5.157), `access` | Insert › *Test feedback…* is uitgeschakeld met reden: "Test feedback belongs to a test: Test › Feedback (step 8)". Zelfde dialoog daar, met *When during the test / at the end* voor `access` | verwijzing |
| `qti-content-body` | altijd geschreven (verplicht in 3.0.1); bij openen van 3.0.0-materiaal zonder content body zichtbaar toegevoegd met een melding (ADR 0006) | geschreven; upgrade beschreven |
| `qti-stylesheet*` in feedback | Properties › *Feedback variable and more* › *Stylesheets…* (zelfde lijst als bij het item, stap 2) | beschreven |
| `qti-catalog-info?` in feedback | Properties › *Accessibility* › *Support content* (stap 7, catalogus) | beschreven |

## De attributen

| Attribuut | Waar | Stand |
|---|---|---|
| `outcome-identifier` | Properties › *Feedback variable and more* › *Feedback variable*. In de standaardlaag gevuld uit *Show it when* (FEEDBACK of FEEDBACK_&lt;vraag&gt;); zelf typen maakt de scoring "custom", met melding en Ctrl+Z | gebouwd |
| `identifier` | idem › *Value*; nooit nodig in het gewone pad (marks `<R>_RIGHT`, `<R>_WRONG`, `<R>_EMPTY`, `SCORE_AT_LEAST_n`, `SCORE_BELOW_n`, `HINT_<H>`, keuze-id) | gebouwd |
| `show-hide` | idem › *When it applies*: *Show it (usual)* / *Hide it; show it otherwise*. Op een pop-up altijd geschreven (geen default, valkuil 1); op blok/inline alleen bij `hide` | gebouwd |
| `id`, `class`, `xml:lang` | idem › *Id*, *Classes*, *Language* | gebouwd |
| `dir`, `label`, `role`, `xml:base`, `lang`, `data-*` | idem, onder de drie velden ("Also here in the full app"); `data-*` als vrije lijst (ADR 0019, groep J) | beschreven |
| `aria-live` | Properties › *Accessibility* › *Read it out when it appears* (standaard aan op blok en inline: `aria-live="polite"`) | gebouwd |
| overige `aria-*` (45 stuks) | Properties › *Accessibility* › *More ARIA…* (volledige lijst met QTI-naam, zoals stap 7) | beschreven |

## Voorwaarden ("When?") en wat de editor schrijft (ADR 0029 §2b, §2a)

| In gewone taal | Mark / outcome | Regel | Stand |
|---|---|---|---|
| Question n is answered right | FEEDBACK ∋ `<R>_RIGHT` | toets van de scoringsregel (match) | gebouwd |
| Question n is wrong or not answered | `<R>_WRONG` | `or(is-null, not(toets))` | gebouwd |
| Question n is not answered | `<R>_EMPTY` | `is-null`; WRONG wordt dan `and(not is-null, not toets)` en heet "is answered wrong" | gebouwd |
| The student chose “…” / in every answer | FEEDBACK_&lt;R&gt; (cardinaliteit van R) = keuze-id | `FEEDBACK_<R> := R` | gebouwd |
| The total score is at least / below n | `SCORE_AT_LEAST_n` / `SCORE_BELOW_n` | `gte`/`lt` op SCORE, ná scoring en lookups | gebouwd |
| The student asks for the hint “…” | `HINT_<H>` | hintregel met dubbel-guard (§2a) | gebouwd |
| After a wrong answer, let the student try again | item wordt adaptief met eigen regels (ADR 0029 §1) | regel achteraan; ADAPT-01 + snelle oplossing "Add a rule that ends the item…" | gebouwd |
| Eigen outcome/waarde | vrij | eigen regel (Rules) | gebouwd |
| Bereik, marge, mapping | goed/fout volgt de scoringsregel (§2b); bij mapping geen goed/fout, dan "Total score" (uitgeschakeld met reden) | — | beschreven (stap 4 levert de toets) |

Uitgeschakeld met reden in de dialoog: goed/fout bij een vraag zonder sleutel ("Mark one first"), score zonder
punten. In een prompt kan geen feedback (valkuil 4): vanuit de prompt kiest *Where* "under the question".

## Samenhang met scoring (ADR 0034, 0014, 0029)
- **Template → regels**: de eerste feedback op een template-item schrijft de template uit naar de standaardvorm,
  met melding op het vel en in de dialoog vooraf; Ctrl+Z draait terug; laatste feedback weg = weer template. Gebouwd.
- **Rules-tab**: in de standaardlaag groepen *Score · Feedback · Hints · Finish*, alleen-lezen; de kolom *In words*
  noemt per feedbackregel de feedback die hij toont. Gebouwd.
- **Eigen regels**: banner "Scoring is custom"; *Add a feedback rule…* (Ctrl+Shift+F in Rules) met kiezer
  *Which feedback* (bestaand of nieuw), *Start from* (gewone taal → formule) en formule met zin eronder.
  Feedback die op het vel wordt toegevoegd krijgt zijn regel **achteraan** de eigen regels (nooit ertussen),
  met melding. Properties zegt "Set by rule n: if …". Gebouwd.
- **Edit the rules myself…**: standaard → eigen regels, zelfde regels als beginpunt, Ctrl+Z terug. Gebouwd.
- **Herkennen bij openen**: de editor schrijft de standaardvorm voor wat hij las en vergelijkt letterlijk; het
  officiële voorbeeld `0029-adaptief-hint-feedback.xml` wordt herkend (pad 6). Gebouwd.

## Voorbeeldweergave
- **Who sees what** (onderpaneel, View › Who sees what, statusbalk *Feedback: n*): rijen = alle feedback van het
  item in documentvolgorde (ook de lijst "alle feedback" met springen), kolommen = voorbeeldleerlingen afgeleid uit
  het item (All right, per vraag fout, per gekozen antwoord, Nothing answered, Asked for the hint, Hint then
  right/wrong) plus eigen leerlingen uit Try it; voetregel score (en status bij adaptief). Gebouwd.
- **Show as** (werkbalk, ◀ ▶, kolomkop): het vel als die leerling, met zijn antwoorden ingevuld; verborgen
  feedback wordt één knopregel (ADR 0019 §8); banner met score; aankondiging via role=status. Gebouwd.
- **Try it** (Ctrl+F2): kandidaatweergave, hintknop en Submit lopen door de item-sessie; pop-up als echte dialoog
  met focus en terugkeer; Result-paneel met outcomes, pogingen en *Keep as example student*. Gebouwd.

## Toegankelijkheid
- Kandidaat: `aria-live="polite"` op feedback in de tekst (instelbaar); pop-up = dialoog van de player.
- Auteur: blokmodel (pijlen, Enter/Esc, Delete, Shift+F10), F6 tussen regio's, F8 naar het volgende probleem,
  één role=status, objectlabels in gewone taal ("Feedback, shown when question 2 is wrong").

## Validatieregels
SHOW-01, SHOW-02, FB-01, ADAPT-01, RP-02, DECL-01, AUTH-08 via de echte regelcatalogus in *Problems*. FB-01
aanvullend door de editor voor de vorm `qti-multiple(FEEDBACK, mark)` (zie rationale, bevinding). Daarnaast op
het object zelf: "Not shown to any example student" (uit de sessie).

## Buiten het item (verwijzingen)
`show-feedback` van item-session-control en `max-attempts` (stap 8), feedback in templates (stap 6),
schermlezertest (ADR 0019 vervolg).
