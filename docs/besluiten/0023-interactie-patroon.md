# 0023 — Interactie-editors: patroon (ontwerpstap 3a)

Datum: 2026-11-26 · Status: besloten (team, op advies van de jury)

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Drie varianten, blind beoordeeld met spec-oordeel en a11y-check
(`docs/ontwerpen/03-interactie-editors/jury.md`): A "Het antwoord staat op het vel" 61/75,
B "Antwoord het zelf" 60, C "Build · Answer key · Try it" 52. Toegankelijkheid adviseerde B;
de jury volgde dat niet omdat de blokkades van A benoemingsfouten zijn en die van B uit de
modelkeuze komen.

## Keuze
Variant A is het patroon voor alle interacties (ook 3b en 3c): het juiste antwoord staat bij de
inhoud — Mark correct op de rij (Ctrl+Enter / ⌘↩, ADR 0019-spike), volgorde op het vel is de
sleutel, parenraster op het vel, een geselecteerd woord wordt gap/dropdown/answer box. Vaste
anatomie: tabje, rijen met goot en sleutel, voetregel met samenvatting + Try it, Properties met
vier secties (How students answer · Correct answer · Look · Answer variable and more).

Overnemen uit B: gap match ontstaat nooit leeg; max-associations volgt het aantal rijen; rijke
wisseltabel (in de What/After/Why-vorm van A) met focus naar de sleutel na de wissel; meldingen
noemen de itemtekst; raster met kopcellen.
Overnemen uit C: "Answer storage" in gewone taal; Ctrl+G voor Make gap.
Herstellen in A: ADR 0020 §1/§2; knopnaam "Mark correct" met aria-pressed; meldingen met namen;
de axe-criticals (aria-allowed-attr, aria-prohibited-attr, select-name).

## Beslispunten
1. **Mark correct op de rij**, geen aparte Answer key-stand. Properties toont dezelfde sleutel;
   Try it › "Fill in the correct answer" controleert hem.
2. **Match:** rijen match-max 1, kolommen 0, max-associations = aantal rijen (multiple), volgt
   het aantal rijen tot de auteur het zelf instelt; zakt het onder het aantal sleutelparen, dan
   een probleemregel (ADR 0020).
3. **Gap match is nooit leeg:** ontstaat alleen uit een geselecteerd woord (galerij zonder selectie:
   "Select a word first"; in een lege alinea een plaatshoudende zin met één gap en één woord);
   verdwijnt de laatste gap, dan wordt het object weer tekst (met Undo); het laatste woord kan niet
   weg zolang er gaps zijn.
4. **Soort wisselen:** altijd dialoog What/After/Why; focus daarna naar de sleutel; Ctrl+Z zet terug.
   Regels per conversie in `jury.md`. Choice→order: huidige volgorde wordt de sleutel, met waarschuwing.
