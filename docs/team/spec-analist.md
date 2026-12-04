# Overdracht — spec-analist

**Opdracht**: spec-oordeel stap 5 en 7 voor de jury; FB-01 in `packaging/feedbackTest` bevestigen;
ADR-concepten LANG, suppress-tts op MathML, stimulus links/rechts (opdracht lead 2026-12-04, zie
`docs/status.md` › Open taken).

**Klaar** (2026-12-04, niet gecommit; dat doet de lead):
- `docs/ontwerpen/05-feedback/jury-anon/spec-oordeel.md`; jury gemeld.
- `docs/ontwerpen/07-toegankelijkheid/jury-anon/spec-oordeel.md`; jury gemeld.
- FB-01 `packaging/feedbackTest/assessment.xml` bevestigd als fout in het voorbeeld (TEST_FB vs
  TEST_FB2; ook in de zip); notitie in `packages/conformance/validation-baseline.json` bijgewerkt,
  corpustest groen.
- ADR-concepten: `docs/besluiten/0038-ontbrekende-taal.md` (voorstel AUTH-16),
  `0039-toegankelijkheidsattributen-op-formules.md`, `0040-stimulus-links-of-rechts.md`.

**Bezig**: niets.

**Volgende stap**:
- Wacht op de lead: bevinding A1 uit het stap 5-oordeel. ADR 0029 §2b "per gekozen antwoord"
  (`FEEDBACK_<R> := R`) is alleen geldig voor identifier-responsen single/multiple; bij order,
  associate, match en gap match schendt het SHOW-01. ADR 0029 §2b moet een aanvulling krijgen.
- Als 0038 besloten wordt: AUTH-16 laten toevoegen door model-validatie. Als 0039 besloten wordt:
  `checkSerializable` laten melden bij `data-*`/`aria-*` op `m:math` (model-dev).
