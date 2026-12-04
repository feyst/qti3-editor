# Overdracht — spec-analist

**Opdracht**: spec-analist van het team (lead 2026-12-04). Nu: spec-oordelen per ontwerpstap
(jury-anon), spec-vragen beslechten in ADR's; stap 9-d nakijken; stap 8 na het sein van de lead.

**Klaar** (2026-12-04):
- Spec-oordelen stap 5 en 7 (`docs/ontwerpen/0{5,7}-*/jury-anon/spec-oordeel.md`); jury gemeld.
- FB-01 feedbackTest bevestigd als fout in het voorbeeld (baseline-notitie).
- ADR 0038–0041 besloten (status gezet); ADR 0029 §2b aangevuld (per gekozen antwoord per soort
  respons); AUTH-16 in `spec/rules/catalog.json`, implementatie gevraagd aan model-validatie.
- Check stap 9/10 tegen ADR 0040/0041, gemeld aan de ontwerpers:
  - ontwerper-b (stap 9-b): de vorm klopt; mist breedtes 4/8 enz. en de melding over terugvallen.
  - ontwerper-c (stap 9-c): docking-div met kolomklasse op één element in plaats van genest; inhoud
    vóór de stimulusplek blijft buiten de rij. Stap 10-c volgt 0041; valt terug op taal 'en'
    (core.js r.193), en de dependency moet weg als extern naar manifest gaat.
  - ontwerper-d: vooraf de regels van 0040/0038 gestuurd; stap 9-d is nog niet binnen.

- ADR 0029 §2c "opnieuw proberen" (ADR 0042, B1/B2): `ATTEMPT_FEEDBACK` per inzending op NULL en
  opnieuw opgebouwd, hints in FEEDBACK, afronding bij goed of `numAttempts ≥ n`; nu een
  standaardvorm (§1, §4 aangepast). Voorbeeld `docs/besluiten/voorbeelden/0029-adaptief-opnieuw-proberen.xml`,
  XSD-geldig, regelcatalogus schoon, nagerekend met `rp.createItemSession` (sessies A–D). Lead gemeld.

- Stap 6 (2026-12-04): spec-oordeel `docs/ontwerpen/06-template-items/jury-anon/spec-oordeel.md`
  (jury gemeld). Spec-brief stap 6 §3: valkuil "identifier van de keuze zelf" (info§5.132.4) en
  float-sleutel. ADR 0029 §2d "afgerond": float-respons → `qti-equal-rounded` decimalPlaces d,
  berekende sleutel in `qti-round-to`; voorbeeld `docs/besluiten/voorbeelden/0029-float-sleutel-afgerond.xml`
  (XSD beide, catalogus schoon, engine-tabel in §2d). EXPR-03 in de catalogus uitgebreid naar
  match_correct/CC2_match* met float-RESPONSE; `validatieregels.md`, `generated/rules.ts` en
  `rules.generated.test.ts` opnieuw gegenereerd (404 tests groen). Implementatie van het
  template-geval gevraagd aan model-validatie.

**Bezig**: niets.

**Volgende stap**: stap 9 variant-d checken zodra die er staat
(`docs/ontwerpen/09-stimuli-companion/variant-d/`); de herstelde b- en c-varianten nakijken als de
ontwerpers dat melden; spec-oordeel stap 8 na het sein van de lead. Open voor de lead: AUTH-regel
"vaste sleutel in variërende vraag" (spec-oordeel stap 6, A2) — nog niet in de catalogus.
