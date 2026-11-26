# 02 — Team, rollen en modelkeuze

Het team werkt met Claude Code-teammates. De **lead** (de hoofdsessie) coördineert, neemt
geen ontwerpbesluiten namens de opdrachtgever en legt elke stap-keuze voor. De
rolbeschrijvingen staan als agentdefinities in `.claude/agents/`.

## Modelkeuze: het principe

- **Opus** waar oordeel het product bepaalt en een fout duur is: spec-interpretatie,
  architectuur, UX-ontwerp en de jury die ontwerpen kiest. Een verkeerde lezing van de spec of
  een zwak UX-concept plant zich door in alles wat erna komt.
- **Sonnet** voor het bouwwerk: implementeren tegen een helder ontwerp en een duidelijke
  spec-referentie, tests schrijven. Snel, sterk in code, goedkoper per iteratie — en bouwen
  is waar de meeste tokens heen gaan.
- **Haiku** voor mechanisch, goed afgebakend werk met een controleerbaar resultaat:
  dekkingsmatrix bijwerken, XSD-validatie draaien en rapporteren, i18n-sleutels nalopen.
- **Fable** zetten we in als *bewuste variatie* bij het ontwerpen: één van de drie
  ontwerpvarianten wordt door een ander model gemaakt, zodat de alternatieven echt
  verschillen in plaats van drie variaties op één denkpatroon. Na de eerste ontwerpronde
  evalueren we of dat iets oplevert.

Escalatieregel: als een Sonnet- of Haiku-teamlid twee keer vastloopt op hetzelfde probleem,
gaat dat stuk naar een Opus-teamlid in plaats van een derde poging.

## Rollen

| Rol (agent) | Model | Verantwoordelijk voor | Levert op |
|---|---|---|---|
| `lead` (hoofdsessie) | Opus | Planning, briefs, samenvoegen, voorleggen van keuzes | Stappenplan, besluitenlog |
| `qti-spec-analist` | Opus | Eigenaar van "wat zegt de spec". Leest XSD + Information Model + Implementation Guide, beslecht interpretatievragen | Spec-inventaris, dekkingsmatrix-bron, interpretatiebesluiten |
| `architect` | Opus | Datamodel, XML-(de)serialisatie, editor-engine, Tauri/web-scheiding, pakketstructuur | Architectuurbesluiten (ADR's) |
| `ux-ontwerper-a` | Opus | Ontwerpvariant A per stap | Wireframes/klikbare prototypes + rationale |
| `ux-ontwerper-b` | Opus | Ontwerpvariant B per stap | idem |
| `ux-ontwerper-c` | Fable | Ontwerpvariant C per stap (bewust andere invalshoek) | idem |
| `ux-jury` | Opus | Beoordeelt varianten blind tegen de rubric, adviseert keuze | Beoordelingsrapport |
| `toegankelijkheid` | Sonnet | WCAG 2.2 AA van de editor + QTI-accessibility-features in de UI | Reviews, a11y-testcases |
| `frontend-dev` (1–3 instanties) | Sonnet | Editor-UI, interactie-editors, eigenschappenpanelen | Code + componenttests |
| `model-dev` | Sonnet | Typed model, parser/serializer, response-processing-engine voor preview | Code + round-trip-tests |
| `conformance-tester` | Sonnet | Spec-tests, e2e, conformance-suite, regressies | Testsuites, dekkingsrapport |
| `matrix-bijhouder` | Haiku | Dekkingsmatrix actueel houden, XSD-validatie draaien, rapporteren | Bijgewerkte matrix, validatierapport |

Maximaal ~8 teamleden tegelijk actief; ontwerpers en jury zijn vooral actief in de
ontwerpfase van een stap, ontwikkelaars in de bouwfase.

## Samenwerkingsregels

- **Eén eigenaar per bestand of map per taak.** Twee teamleden schrijven nooit tegelijk in
  hetzelfde bestand.
- **De spec-analist heeft het laatste woord over de spec**, de opdrachtgever over UX en
  scope, de architect over technische structuur.
- **Ontwerpers zien elkaars werk niet** tot de jury-ronde, om verankering te voorkomen.
- **De jury krijgt de ontwerpen geanonimiseerd** (A/B/C geschud, zonder model- of
  makernaam).
- Elk teamlid levert op met: wat gedaan is, wat bewust niet, welke spec-paragrafen geraakt
  zijn en hoe het getest is.
- Besluiten komen in `docs/besluiten/` als korte ADR (context, opties, keuze, waarom).
