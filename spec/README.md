# spec/

Spec-inventaris en validatie voor QTI 3.0. Eigenaar: `qti-spec-analist`. Bronnen en
licenties: [docs/bronnen.md](../docs/bronnen.md); uitleg van de inventaris:
[docs/spec-inventaris.md](../docs/spec-inventaris.md).

| Pad | In git | Inhoud |
|---|---|---|
| `sources.json` | ja | Welke officiële bestanden we gebruiken (URL's, gepinde voorbeeldcommit) |
| `sources.lock.json` | ja | Grootte, sha256 en `Last-Modified` per opgehaald bestand |
| `fetch.sh` | ja | Haalt alles op; `--verify` faalt als 1EdTech een bestand heeft gewijzigd |
| `xsd/`, `docs/`, `rptemplates/`, `examples/` | **nee** | 1EdTech-materiaal, niet herdistribueerbaar |
| `coverage/index.json`, `coverage/<categorie>.json` | ja | Dekkingsmatrix, gegenereerd + handmatige velden (ADR 0008) |
| `rules/catalog.json` | ja | Validatieregels bovenop de XSD (ADR 0007); `docs/validatieregels.md` wordt hieruit gegenereerd |
| `tools/` | ja | Node-scripts (zie hieronder) |

```bash
spec/fetch.sh                                         # bronnen ophalen (eenmalig, ~12 s)
node spec/tools/validate.mjs <bestand|map>...         # XSD-validatie, offline (libxml2/wasm)
node spec/tools/validate.mjs --schema asi-3.0.1 x.xml # schema forceren
node spec/tools/validate-xerces.mjs [--json] <bestand|map>...  # tweede validator (Xerces, Java 11+)
node spec/tools/generate-inventory.mjs                # spec/coverage/ opnieuw genereren
node spec/tools/generate-inventory.mjs --check        # faalt als spec/coverage/ verouderd is
node spec/tools/render-rules.mjs                      # docs/validatieregels.md uit de catalogus
node spec/tools/render-rules.mjs --check              # faalt als die verouderd is of een specRef niet bestaat
```

`validate.mjs` kiest het schema via `xsi:schemaLocation` (3.0.0 of 3.0.1) en anders via
de namespace van het root-element (dan altijd 3.0.1). Het compileren van de 18 MB grote
ASI-XSD kost ±3 s; documenten worden daarom per schema in batches gevalideerd. De
Schematron-regels die in de ASI-XSD zijn ingebed worden **niet** gecontroleerd (zie
docs/spec-inventaris.md).

`generate-inventory.mjs` bewaart `uiLocation`, `modelPath`, `tests` en `status` per `id`
bij opnieuw genereren en waarschuwt als rijen verdwijnen.

### Status in de dekkingsmatrix

| Status | Rij zonder uitzondering | Rij met een UI-uitzondering (`exception.scope = "ui"`) |
|---|---|---|
| `todo` | nog geen ontwerp | het model doet nog niet wat de uitzondering belooft |
| `ontwerp` | er is een ontwerp (`design`), nog niet gebouwd | — |
| `gebouwd` | `uiLocation` gezet, nog geen test | het model doet het (`modelPath`), maar geen test bewijst het |
| `getest` | `uiLocation` en minstens één test | een test bewijst wat de uitzondering belooft |

Wat de uitzondering belooft, staat in `exception.reason`. Meestal is dat lezen en verliesvrij
bewaren, en dan is de test een round trip. Soms is het lezen en het verlies melden; bij AfA DRD
(ADR 0015, aanvulling) is de test dan lezen plus de regel in het opslagverslag. Een rij met een
UI-uitzondering heeft geen `uiLocation` nodig. Deze afspraak is van 2026-12-11 (lead, notitie
`docs/ontwerpen/matrix-todo-rijen.md`).

Een attribuutrij die via een shared-dekking (`shared` in `coverage/index.json`, ADR 0008) erft,
telt de `uiLocation` en `tests` van die dekking mee voor haar status, net als de dekkingstest.
Een erfrij zonder eigen velden staat dus op `getest` zodra de shared-dekking UI en een test heeft
(lead, 2026-12-11).

`validate-xerces.mjs` heeft dezelfde interface, schemakeuze, JSON-vorm en exitcodes als
`validate.mjs`, maar gebruikt Xerces uit de JDK (`XercesValidate.java`, via de
single-file launcher). Xerces controleert, anders dan libxml2, ook ID/IDREF-integriteit
(regel IDREF-01). Bedoeld als tweede controle in CI op alle serializer- en
round-trip-output in één aanroep (compileren ±6–10 s per schema); libxml2 blijft de
primaire validator in de app en de tests.
