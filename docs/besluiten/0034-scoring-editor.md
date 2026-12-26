# 0034 — Scoring-editor (ontwerpstap 4)

Datum: 2026-11-27 · Status: besloten (team, op advies van de jury)

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Drie varianten, blind beoordeeld met spec-oordeel (`docs/ontwerpen/04-scoring/jury.md`):
A "The score sheet" 68/75, C "Het scoreblad" 57, B "De score als leesbare lijst" 51.
Testregel "Q1 goed én (Q2 ±0,5 óf Q2 ≥ 20), dan 3, anders de som": A 15 toetsen + 144 tekens,
B 27 toetsen + 35 tekens, C ±44 toetsen + 65 tekens + 8 klikken.

## Keuze
Variant A: scoring als kleine werkmap met tabbladen Points (laag 1) · Variables (laag 2) · Rules
(laag 3, treegrid met formulebalk), Excel-dialogen Insert function / Function arguments / Evaluate
formula, RP-engine als enige rekenaar.

Overnemen uit C: voorbeeldleerlingen als kolommen (bron: de engine); gerichte kiezer per gat;
laagbalk die zegt welke regel afwijkt.
Overnemen uit B: Ctrl+Shift+I "Put in If … otherwise"; kant-en-klare waarden ("Q2 within ±0.5",
"Q1 answered"); voorlezen in zinnen — mét haakjes.
Herstellen in A: adaptive in de standaardlaag volgens ADR 0029 §1 (naar eigen regels + ADAPT-01,
nooit RP zonder `completionStatus`); minder live regions (één role=status); een float `1` blijft `1`
(geen herschrijven naar `1.0` zonder bewerking).

## Beslispunten
1. **Regel-editor:** treegrid van regels, expressie als formule met de zin eronder; kiezer per gat
   en wrap-handeling. Geen blokken/zinnen als bewerkingsvorm van de expressie zelf.
2. **Score-tester:** antwoorden in een paneel; resultaat per regel als kolommen (één per bewaarde
   antwoordset) plus Evaluate formula. Eén bron: de RP-engine met een trace-callback (model-dev).
3. **Functienamen:** formules niet vertalen (één canonieke notatie). Gewone namen, beschrijvingen,
   de zin en de samenvatting wel. Zoeken op alle drie de namen. Identifiers, base-types en
   enumeraties nooit vertalen.
4. **MAXSCORE bij eigen regels:** niet berekenen; bij de overstap blijft de laatste waarde staan als
   "set by you"; de tester waarschuwt bij SCORE > MAXSCORE met "Set MAXSCORE to x". Leeg mag, met een
   note (normalisatie op toetsniveau).
5. **Lange RP leesbaar:** inklappen per If en Group met samenvattende zin, "In short" met haakjes,
   groepen met een naam, springen vanuit Problems en de Test-kolom, tussenuitkomst voorstellen bij
   lange voorwaarden.
