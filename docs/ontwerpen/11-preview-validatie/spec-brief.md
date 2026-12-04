# Spec-brief ontwerpstap 11 — preview en validatie

Spec-kant van de brief, door de `qti-spec-analist` (2026-11-26). Bron: Information Model (`info`
§2.2, §2.5, §2.8–2.9, klassebeschrijvingen), Implementation Guide (`impl` §4–5) en de regelcatalogus
(`spec/rules/catalog.json`, [validatieregels.md](../../validatieregels.md)). Uitgangspunten:
preview-renderer is Citolab `qti-components` (ADR 0001), de preview gebruikt dezelfde
response-processing-engine als de tests (`docs/specs/06-teststrategie.md`, laag 4), en ADR 0014
legt vast: "Draw again"/"Lock values", "Simulate PNP", stoppen na 100 constraint-pogingen.

Afbakening: QTI beschrijft wat een **delivery engine** moet doen, niet hoe een authoring-preview
werkt. Deze brief zegt welke spec-toestanden en -instellingen de preview moet kunnen tonen of
simuleren om een auteur te laten zien wat een kandidaat krijgt. Het ontwerp kiest wat in het
gewone pad komt.

## 1. De itemsessie (wat de preview moet kunnen doorlopen)

Toestanden (`info§2.2.1#Lifecycle`): **initial** → **interacting** (een poging loopt) →
(**suspended**) → einde poging: response processing → nieuwe poging of **closed** → eventueel
**review** en **solution**.

| Wat | Gedrag volgens de spec | Wat de preview moet tonen/doen |
|---|---|---|
| Begin | template processing (stap 6), dan responsevariabelen op NULL; bij de eerste poging krijgen ze hun default | templatewaarden tonen; vooringevulde defaults tonen als zodanig |
| Poging | `numAttempts` +1 bij elke poging; `duration` loopt (alleen bruikbaar als `time-dependent`, TIME-01) | teller en (bij time-dependent) tijd tonen |
| Einde poging | response processing; niet-adaptief: outcomes eerst terug naar default (numeriek zonder default: 0); adaptief: niet | alle outcomes na RP tonen, inclusief welke regels zijn uitgevoerd |
| Feedback | modal, block en inline volgens `show-hide` en de outcome (stap 5) | getoonde en verborgen feedback onderscheiden |
| Adaptief | herhalen tot `completionStatus` = `completed` | cyclus kunnen doorlopen; `completionStatus` tonen |
| End attempt | response van die knop wordt `true`, de rest `false`; RP start | knop werkt in de preview |
| Closed | antwoorden staan vast | |
| Review | item met eigen antwoorden, niet meer wijzigbaar | aparte weergave |
| Solution | antwoorden tijdelijk vervangen door de correct responses (of NULL als er geen is) | aparte weergave; laten zien welke interacties geen correct response hebben |
| `completionStatus` | begint als `not_attempted`, wordt `unknown` bij de eerste poging; waarden completed/incomplete/not_attempted/unknown | tonen |

## 2. Instellingen die de preview moet kunnen simuleren

**Item session control** (stap 8; `info§7.19#Derived_ItemSessionControl`): `max-attempts` (afwezig =
1, 0 = onbeperkt, genegeerd bij adaptief), `show-feedback` (na de laatste poging), `allow-review`,
`show-solution`, `allow-skipping` en `validate-responses` (alleen bij individual). Een los item
heeft geen item-session-control; de preview moet die dus als **instelbaar scenario** aanbieden,
met de spec-defaults als uitgangspunt.

**Geldig antwoord** (`validate-responses`, `info§7.19.7`): een antwoord is ongeldig als het de
eisen van de interactie schendt: `min-choices`/`min-associations`/`min-strings`, `required` op gaps
en inline choice, `pattern-mask`, `match-min`, `min-plays`. De preview moet kunnen laten zien of
een antwoord geldig is en welke `data-*-selections-message`/`data-patternmask-message` de kandidaat
dan krijgt.

**Overige variatie**:
- `shuffle` (met `fixed`) per interactie: meerdere keren schudden kunnen laten zien.
- Templatewaarden: opnieuw trekken en vastzetten (ADR 0014); melden als de constraint na 100
  pogingen niet waar werd.
- `QTI_CONTEXT` en eigen contextvariabelen: waarden kunnen invullen.
- PNP-supports: catalog-inhoud zichtbaar maken per support (ADR 0014), `qti-keyword-emphasis`,
  `data-qti-suppress-tts` (aangeven wat niet wordt voorgelezen).
- `view` van rubric blocks en outcomes: wisselen tussen candidate, scorer, author, …
- Taal (`xml:lang`) bij card-entries met meerdere talen.

## 3. Toetsniveau (later, met stap 8)
Een toetspreview moet volgens de spec ook kunnen: navigation- en submission-mode afdwingen,
selectie en ordening per sessie (inclusief `with-replacement`), pre-conditions en branch rules
(alleen linear), tijdslimieten (incl. `allow-late-submission`), outcome processing na elke
indiening met toets-outcomes die telkens worden teruggezet, test feedback `during`/`atEnd`,
gewichten en variable mappings. Adaptive selection (CAT) kan de preview niet simuleren zonder
externe engine. Advies: toetspreview als aparte, latere uitbreiding (open punt 2).

## 4. Interoperabiliteit: wat de preview níet bewijst
- `qti-components` is één player. Wat daar werkt, werkt niet per se elders; de spec laat veel
  presentatie vrij (stimulus-plaatsing, oriëntatie, shared-vocabulary-klassen, `title` van modal
  feedback, labels van slider-stappen). De preview moet duidelijk zijn dat het één weergave is.
- Waar `qti-components` en onze eigen engine verschillen (scoring, NULL-gedrag), is dat een
  bevinding voor de conformance-tester, geen keuze van de auteur.
- Delen die geen player kan uitvoeren zonder externe component: `qti-custom-operator`,
  `qti-custom-interaction`, PCI's zonder beschikbare module, CAT. De preview moet die als "niet
  voorvertoonbaar" markeren.

## 5. Validatie en de rol van de regelcatalogus

Drie lagen, alle drie met spec-verwijzing in de melding:

| Laag | Wat | Bron | Waar zichtbaar |
|---|---|---|---|
| 1. XSD | structuur, datatypen, verplichte attributen | ASI 3.0.1 / CP 3.0.1 (ADR 0006); libxml2 in de app, Xerces als tweede controle in CI | problemenlijst; output nooit ongeldig opslaan zonder melding |
| 2. Regelcatalogus | 93 regels (stand 2026-12-04; het actuele aantal staat in `validatieregels.md`) met id (bijv. NEST-01, BIND-02, TEST-03), ernst error/warning/note, correctievermelding; plus de preview-signalen PREV-01..03 (laag 3) | `spec/rules/catalog.json` (ADR 0007) | problemenlijst met regel-id en `specRef`; klik → het element |
| 3. Preview-signalen | wat alleen bij uitvoeren blijkt: feedback die nooit verschijnt (FB-01), constraint die niet haalbaar is, NULL-scores, expressies buiten hun domein | RP-engine | in de preview en als waarschuwing |

Uit de catalogus volgt voor het ontwerp:
- **Elke melding draagt een regel-id en een `specRef`**; de UI kan "waarom" tonen met een link naar
  de spec-paragraaf.
- **Ernst**: `error` = de editor slaat niet stil ongeldig op; `warning` = toegestaan maar
  waarschijnlijk niet bedoeld. Drie gevallen keuren wij goed terwijl een letterlijke
  Schematron-validator ze afkeurt (PCI-02, MINMAX-04, BIND-02 bij record); die krijgen een
  waarschuwing met die uitleg (ADR 0007).
- **Upgrades** van 3.0.0-materiaal verschijnen als aparte soort melding (ADR 0006).
- **Voorkomen gaat voor melden**: een groot deel van de regels (BIND-02/03, MINMAX-*, NEST-01,
  SCOPE-01, ORDER-01) is in de editors van stap 2–4 te voorkomen. De problemenlijst is voor wat
  overblijft en voor geïmporteerd materiaal.
- **Niet alles is statisch te controleren**: EXPR-01 (typen) wel, FB-01 en ADAPT-01 alleen
  benaderend; die zijn daarom `warning`.

## Validatieregels die deze stap raakt
Alle; in het bijzonder FB-01, ADAPT-01, TIME-01, EXPR-01, BIND-02, en de regels met een correctie
(EXT-01, NEST-01, MINMAX-04, BIND-02, PCI-02, OUTCOME-01, ARIA-02, COORDS-01, IDREF-01, PKG-02).

## Open punten
Alle open punten hieronder zijn besloten volgens het advies in [ADR 0015](../../besluiten/0015-spec-onduidelijkheden-ronde-3.md).
1. **Standaardscenario voor een los item.** Zonder toets is er geen item-session-control. Advies:
   de preview start met de spec-defaults (max-attempts 1, show-feedback **aan** in de preview
   ondanks default false, zodat de auteur feedback ziet, allow-review aan, show-solution aan) en
   zegt dat duidelijk; de auteur kan elk ervan omzetten.
2. **Toetspreview.** Advies: niet in deze stap; eerst itempreview volledig, toetspreview bij stap 8
   als vervolg, zonder CAT.
3. **Verschillen tussen `qti-components` en onze engine.** Advies: de preview toont bij elk antwoord
   de score van onze engine; als de player een andere score rapporteert, verschijnt een melding
   "players kunnen verschillen" en wordt het verschil gelogd voor de conformance-tester.
4. **Validatie tijdens typen of bij opslaan.** De spec zegt niets. Advies: XSD en regels
   doorlopend op de achtergrond (zoals spellingcontrole, F8 uit ADR 0005), met een volledige run
   bij opslaan en export.
