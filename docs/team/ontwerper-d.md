# Overdracht ontwerper-d

## Opdracht
Varianten D in opdracht van de lead (2026-12-04), niet committen (de lead commit):
1. stap 6 template-items: `docs/ontwerpen/06-template-items/variant-d/`;
2. stap 9 stimuli en companion materials: `docs/ontwerpen/09-stimuli-companion/variant-d/`;
3. stap 10 pakketten en metadata: `docs/ontwerpen/10-pakketten-metadata/variant-d/` (brief.md + spec-brief.md
   van die stap, ADR 0038 en 0041, ADR 0015 met de aanvulling over AfA DRD).

## Klaar
Elke variant heeft `index.html`, `kaart.md`, `rationale.md`, `bron/README.md`; `node bron/test.mjs` is groen in
Chromium en WebKit, alle geschreven XML geldig in libxml2 en Xerces, `build.mjs --check` OK.
- **Stap 6, "Draws"**: samenvoegvelden, antwoord als formule, vijf trekkingen, Rules-blad. Na de eerste
  oplevering: ADR 0029 §2d (afgerond antwoord, veld "Decimals in the answer"), AUTH-17 in pad 4, radiogroep met
  pijlen in WebKit. Per engine 127 controles, 36 axe-staten, 16 XML.
- **Stap 9, "The sharing sheet"**: kruistabel items × gedeelde teksten en hulpmiddelen. Review van spec-analist
  verwerkt (ADR 0038 geen geraden `xml:lang`, en `xml:lang=""` blijft bewaard; ADR 0040 punt 4). Per engine
  123 controles, 40 axe-staten, 138 XML.
- **Stap 10, "The register"**: het pakket als kruistabel (rij per bestand plus de pakketrij; kolommen Name,
  Kind, Title, Language, Keywords, Learning goals, Used by, State), links weergaven, tab Report voor het
  import- en opslagverslag, manifest alleen op verzoek. Alles via `packages/qti-model/src/cp`. Per engine
  116 controles, 47 axe-staten, 40 XML. Opgeleverd aan de lead.

## Bezig
Niets.

## Volgende stap
Wachten op de jury. Open punten van stap 10 (zie `rationale.md`, "Bevindingen"):
- voorstel aan model-pakket: `retargetReference` / `removeReferences` (nu eigen code in `model.js`: `repoint`,
  `dropReferences`); Engelse tekst voor de `cp.*`-meldingen; DRD-waarden in `cp.variant-dropped`;
- vraag aan spec-analist: PKG-01 "bestand in geen enkele resource" als warning in plaats van error?
- het paneel links bevat weergaven in plaats van de bestandenlijst van ADR 0012 (bewuste afwijking);
- niet gebouwd: zie `kaart.md` ("beschreven").
Na een wijziging in `packages/qti-model` wijkt `index.html` af: `node bron/build.mjs` en opnieuw testen
(`node docs/ontwerpen/<stap>/variant-d/bron/test.mjs`, ± 5 minuten per stap).
