# Stand van het team — 2026-12-11 (main 44e1c1f)

Alleen de lead commit. Elk teamlid houdt `docs/team/<naam>.md` bij. Na een sessieherstart worden de
teamleden opnieuw gespawnd met hun overdrachtsbestand. Teamleden werken in een eigen worktree en
leveren patches. De gedeelde werkmap loopt bewust achter op main: lees spec-bestanden uit
`git show main:…`.

## Dekkingsmatrix (`spec/coverage/report.md`, main 44e1c1f)
- **UI 95,0%** (7164 van 7542 elementen en attributen), was 93,5% op 6c791f3.
- **Tests 98,6%** (7597 van 7705), was 36,9% op 6c791f3.
- **Status:** getest 7771, gebouwd 121, ontwerp 274.
- **Regelcatalogus:** 111 regels op main (102 op 6c791f3). Een patch met 10 nieuwe regels ligt bij de lead (zie onder).
- **Waar de winst vandaan komt:**
  - een gedeelde test bewijst alle gedeelde attributen;
  - het synthetische corpus heeft een document per XSD-type;
  - rijen die de dekking van een gedeelde attribuutgroep erven, tellen die mee;
  - UI-naar-XML-tests dekken de toetseigenschappen, interactie-eigenschappen, formules en inhoud;
  - `xml:lang` op elementen met `lang` heeft een UI-uitzondering (ADR 0016 §1).
- **Zonder UI:** 378 rijen, alle met een eigenaar (zie "Open per eigenaar").

## Op main sinds 6c791f3 (42 commits)
- **Model en engine:**
  - validate-responses wordt afgedwongen en template-location gevolgd;
  - een template-blok is zichtbaar of verborgen volgens de templatewaarde, en show-hide via
    templatewaarden werkt ook op keuzes en gaps;
  - solution en review zijn bereikbaar volgens ADR 0053;
  - de engine-eisen uit de normatieve audit (QTI_CONTEXT, numAttempts, duration, completionStatus,
    selectie en ordening, power en contains) hebben tests;
  - de LOM-regels van het etiket staan in het model;
  - curriculum-standards-metadata is getest.
- **Validatie:**
  - nieuwe regels: tabellen, tracktaal, lege mediabron, taaltags, ongebruikte declaraties, patronen,
    bdo-richting, lege rubric-view en variabelen in template-attributen;
  - elke regel heeft een bijna-geldig geval, en elke fix levert een geldig resultaat;
  - een pakket wordt incrementeel opnieuw gecontroleerd; de schemacontrole blijft per document.
- **Pakket:**
  - versleutelde, beschadigde en kwaadaardige pakketten worden geweigerd;
  - een manifest met andere hoofdletters in de naam wordt gelezen;
  - herstelkopieën worden als geheel gewisseld, en oude tijdelijke bestanden worden bij de start opgeruimd;
  - een groot pakket wordt sneller opgeslagen;
  - metadata, dependencies en bestandspaden zijn getest.
- **Editor:**
  - problemen staan als kaarten in de marge en zijn met F8 te doorlopen;
  - Properties loopt gelijk met Structure en XML;
  - lange XML-regels worden afgebroken;
  - een afbeeldingsbestand is te kiezen;
  - test feedback is ter plekke te hernoemen.
- **Scoring:**
  - standaardscoring is terug te zetten, en de auteur kan regels bewerken;
  - feedback wordt via een dialoog toegevoegd;
  - de tabs Points en Variables bestaan, met omrekentabellen, cijfers en recordvelden;
  - voor een lege score kan nul worden gekozen.
- **Preview (Try it):**
  - feedback per element;
  - de oplossing in de interacties;
  - hulpmiddelen voor de afname;
  - duration;
  - een adaptieve afname kan worden beëindigd;
  - alleen getelde pogingen tellen;
  - een onbeantwoorde respons houdt zijn standaardwaarde.
- **Gedeelde tekst (ADR 0050):**
  - het pakketblad voor gedeelde teksten;
  - *Use in other questions…*;
  - een ontbrekende tekst herstellen;
  - een selectie krijgt dezelfde materialen;
  - de gedeelde tekst staat boven de vraag en is ter plekke of als kopie te bewerken.
- **Matrix:** zie boven; de testtitels vinden elke spec-verwijzing, ook getypeerde rij-id's en
  md-ankers.

## Nieuwe besluiten
- **ADR 0053** (besloten, spec-analist):
  - solution is alleen bereikbaar in de gesloten toestand (info§2.2.1, figuur 2.1);
  - allow-review=false geldt pas na de laatste poging (info§7.19.3);
  - show-solution staat los van allow-review (info§7.19.4).
- **ADR 0054** (besloten; ontwerper-a legt de afwijking van info§5.103 nog vast):
  - param-variable en math-variable worden twee vinkjes bij een templatewaarde;
  - *Variable names…* en *Template values…* komen op een item in de toets;
  - het outcome-processing-fragment wordt een *Group of rules*, zoals in het item. Dat gaat tegen de bedoeling
    van info§5.103 in, maar is conform de spec (best practice, geen eis).

## Ontwerp (ADR per stap)
| Stap | Stand |
|---|---|
| 0 / 0b Stijl | ADR 0031, toegepast |
| 1 Schil | ADR 0012/0013, gebouwd |
| 2 Documentvlak | ADR 0019, gebouwd; `xi:include` invoegen nog te bouwen (aanvulling 2026-12-05) |
| 3a/3b/3c Interacties | ADR 0023/0027/0032, gebouwd; restpunten in groep 15–17 van de UI-gaten |
| 4 Scoring | ADR 0034, grotendeels gebouwd (Points, Variables, regels) |
| 5 Feedback | ADR 0042; modal feedback en feedback-inline invoegen open |
| 6 Template-items | ADR 0045, deels gebouwd; template-blokken en -regels open |
| 7 Toegankelijkheid | ADR 0043, gebouwd; SSML-bewerking open |
| 8 Toets-samensteller | ADR 0046, gebouwd; aanvulling in ADR 0054 |
| 9 Stimuli | ADR 0050, grotendeels gebouwd; nieuwe gedeelde tekst en *Place…* open |
| 10 Pakketten | ADR 0051; lijst en etiket als patch bij de lead |
| 11 Preview/validatie | ADR 0052, gebouwd |

## Open per eigenaar
De UI-gaten staan per groep in `scratchpad/spec-analist/ui-gaten.md`. De rest komt uit de
overdrachtsbestanden in `docs/team/`. Die van frontend-overig, frontend-a11y-speech en ontwerper-d
zijn van 2026-12-05.

| Eigenaar | Open |
|---|---|
| lead | Controleren en op main zetten wat binnenkomt: catalogus + regels (spec-analist, model-validatie), pakketlijst + etiket (frontend-overig), inline-feedback (frontend-editor), template plak 2/2b (ontwerper-d), 3c-2 (ontwerper-b), WebKit-opstartfocus (conformance-tester), robuustheid XML (model-dev). |
| frontend-overig (incl. pakket/a11y) | 195 UI-rijen: etiket (LOM, csm, qtim, metadata per bestand), selectiemeldingen en overige interactie-eigenschappen, custom interaction, template-location, `param`, media `src`/`loop`, SSML, `data-*` op card-entry. Etiket: regels die het model kent maar het etiket nog niet toont. Register en *Send it* (met frontend-editor). Simulate PNP. |
| ontwerper-d | 116 UI-rijen: template-blokken, template-regels, zichtbaarheid via templatewaarden op keuzes, opmaak van printed variable; uitbreiding van Attributes (tabel, media) en *More formatting*. |
| ontwerper-b | 31 UI-rijen: `xml:lang` op de vijf elementen zonder `lang`, nieuwe gedeelde tekst en eigenschappen van de stimulus, *Item › Attributes*, `class`/`data-*` in de toets. ADR 0050 stap 2b en 3b (*Place…*). |
| ontwerper-a | 13 UI-rijen: declaraties (mapping-grenzen, interpretation, recordwaarden), ADR 0054 bouwen (groep 11, 23, 24). |
| frontend-editor | 23 UI-rijen: modal feedback, feedback-inline invoegen, attributen van position-object en simple-match-set, `xi:include` invoegen. replaceItem als één undo-stap, feedback-editor (#5). |
| model-validatie | De 10 regels uit de catalogpatch bouwen (batch A als varianten van SHOW-02, EXPR-04 en OUTCOME-01; MEDIA-02, TEST-10, PKG-08, TPL-05, PCI-05, BIND-05, INC-02, ARIA-03, ARIA-04, Q-01). Oordelen van de normatieve audit bijwerken. |
| model-dev | Round-trip lijst B (lossless bewijs voor o.a. `xml:lang`-uitzonderingsrijen). `extended-text/@base` in de preview aanroepen (via ontwerper-c). |
| model-pakket | UTF-16-bestanden lezen; pakketregels uit de normatieve audit. |
| spec-analist | Na het etiket: uiLocation van de LOM-rijen zetten en de rest van groep 3 terug naar ontwerp. Nieuwe UI op main in de matrix verwerken. |

## Openstaand bij de opdrachtgever
- Pushen naar een (privé) GitHub-repo voor CI.
- Echte schermlezertest (`docs/ontwerpen/02-item-documentvlak/schermlezer-spike.md`).
- Echte Word/Google Docs-klembordopnames.
- Vraag 15 en 16 in `docs/specs/07-open-vragen.md`.
