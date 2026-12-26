# 0020 — Inline choice `required`, match-standaarden en meerdere goede antwoorden bij text entry

Datum: 2026-11-26 · Status: besloten (team, op advies van de spec-analist)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: spec-vragen uit ontwerpstap 3a.

## 1. Inline choice: `required` en `min-choices`

**Spec.** `required` (default false): "a choice must be selected … to form a valid response"
(`info§5.74.2#DataCharacteristic_InlineChoiceInteraction.Attr_required`). `min-choices` (default 0): het
minimum aantal te kiezen keuzes (`info§5.74.3#DataCharacteristic_InlineChoiceInteraction.Attr_min-choices`).
De interactie is altijd single (BIND-02), dus alleen 0 of 1 is zinvol. De spec zegt niets over de
verhouding tussen de twee; inhoudelijk betekenen `required="true"` en `min-choices="1"` hetzelfde.

**Besluit.**
- De UI heeft één schakelaar "Answer required". Die schrijft beide consistent: aan =
  `required="true" min-choices="1"`, uit = beide weglaten (defaults). Zo werkt het item met players
  die maar één van de twee kennen.
- Bij lezen geldt de strengste: als een van beide een keuze eist, is de schakelaar aan. Als ze elkaar
  tegenspreken, volgt een waarschuwing (regel INLINE-01).
- `min-choices` > 1 is een fout (INLINE-01): bij single cardinality kun je niet meer dan één kiezen.

## 2. Match: `match-max` en `max-associations`

**Spec.** `match-max` (verplicht, 0 = onbeperkt) geldt per keuze: hoe vaak die keuze gekoppeld mag
worden (`info§5.131.6`). `max-associations` (default 1, 0 = onbeperkt) geldt voor de hele interactie
(`info§5.89.2#DataCharacteristic_MatchInteraction.Attr_max-associations`). Boven 1 (of 0) moet de
respons multiple zijn (BIND-03). De eerste set is de bron, de tweede het doel; in tabelweergave zijn
de eerste set de rijen en de tweede de kolommen (`vocab§1.2.8.2`).

**Besluit.** Beide varianten zijn geldige QTI; "correct" hangt af van de bedoelde vraag. Als
standaard voor een nieuwe match-interactie (gewone vorm "elke rij één antwoord"):
- rijen (set 1): `match-max="1"`;
- kolommen (set 2): `match-max="0"` (een kolom mag bij meerdere rijen horen);
- `max-associations` = **aantal rijen**, en de respons multiple. De default 1 laat de kandidaat maar
  één koppeling maken in de hele tabel; dat is vrijwel nooit bedoeld.
- `min-associations` 0.
- De editor houdt `max-associations` gelijk aan het aantal rijen als er rijen bijkomen of
  verdwijnen, tenzij de auteur hem zelf heeft ingesteld.

## 3. Text entry met meerdere goede antwoorden

**Spec.** Een text entry is gebonden aan een respons met single cardinality (BIND-02). Bij single mag
`qti-correct-response` maar **één** waarde hebben (VAL-01, `info§5.35`). "Meerdere correct-response-
waarden met match_correct" is dus ongeldig. `match_correct` vergelijkt met `qti-match` en vindt
alleen die ene waarde (`info§2.5.1#RPTemplate`).

**Besluit.** De vorm is:
- `qti-correct-response` = het **eerste** (canonieke) antwoord; dat toont de oplossing;
- `qti-mapping` met een `qti-map-entry` per geaccepteerd antwoord (`mapped-value` = de volle score),
  `default-value` 0;
- `qti-response-processing template=".../map_response.xml"`, met SCORE float (OUT-01);
- `case-sensitive` per entry expliciet schrijven, omdat de default false is (`info§7.21.3`); de UI
  toont "Match case" als één instelling voor alle antwoorden;
- bij base-type integer/float: geen mapping op float (MAP-01, waarschuwing); voor getallen met marge
  eigen regels met `qti-equal` en tolerantie (stap 4).

Players: `map_response` is een van de drie standaardtemplates en wordt door elke conforme player
ondersteund (ook die zonder vrije response processing).

## Gevolgen
- Nieuwe regel **INLINE-01** in `spec/rules/catalog.json`: `min-choices` ≤ 1 (fout) en
  `required`/`min-choices` consistent (waarschuwing).
