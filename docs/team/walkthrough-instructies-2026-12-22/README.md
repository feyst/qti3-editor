# Walkthrough Instructions en rollen als docent (ontwerper-a, 2026-12-22)

Basis: main b469f4d met `frontend-properties-docenttaal.patch` (past zonder fouten). Webbuild in Chromium, 1440×900.
Script: `/home/mark/qti3-work/ontwerper-a/walk/zz-rubric-walk.spec.ts` (niet in de repo).

Stand 26-12-2026 (ontwerper-a, main 387cc969): de open punten in de kolom Status zijn opnieuw nagelopen in de webbuild; de oude doorloopscripts bestaan niet meer. Punten die al als opgelost stonden, zijn niet opnieuw nagelopen.

## Wat de docent doet

1. Een nieuw item met de vraag "Which planet is closest to the sun?".
2. Insert › Instructions for a role… en de tekst "Read the question twice before you answer." typen.
3. In het pad van Properties op *Instructions* klikken. Daar *Shown to* op Students zetten en *Kind of instructions* op Instructions.
4. Een tweede blok "Give 1 point for Mercury." toevoegen, alleen voor Scorers en van de soort Scoring.
5. Alle rollen uitzetten.
6. *Show as* bekijken, daarna de XML en Preview.

Ernst: **B** blokkeert, **H** hinderlijk, **K** klein. De eigenaar is een voorstel; de lead verdeelt.

## Wat goed werkt

- **Properties is in docenttaal.** *Shown to* heeft vinkjes: Students, Authors, Proctors, Scorers, Test constructors en Tutors. *Kind of instructions* biedt Not said, Instructions, Scoring en Navigation. Nergens staat "candidate" of "view" (03; log `PROPS-BLOCK`).
- Het label op het vel volgt de keuze: "Instructions for students", "Instructions for scorers" (03).
- De schermlezer hoort "Instructions for a role inserted.", en Properties heeft een group "Shown to" met echte checkboxes.
- De XML schrijft de juiste waarden: `view="candidate" use="instructions"` en `view="scorer" use="scoring"`. De XML is geldig in beide validators van `spec/tools`.
- In Preview ziet de leerling de instructies voor de beoordelaar niet (04). Dat klopt.

## Wat een docent hindert

| # | Ernst | Wat | Waar (schermafbeelding) | Eigenaar | Status |
|---|---|---|---|---|---|
| 1 | B | **De leerling ziet in Preview ook de instructies voor leerlingen niet.** Het blok "Read the question twice before you answer." staat op `view="candidate"`, maar Preview (Citolab) toont alleen de vraag en Submit (04). *What happened* en "0 differences between player and editor" zeggen er niets over. De docent denkt dus dat de leerling het ziet. Waarschijnlijk toont Citolab een `qti-rubric-block` alleen als de speler weet voor welke rol hij speelt. Voorstel: de preview geeft Citolab de rol "candidate" mee. Als dat niet kan, toont de preview het als *Players can differ*. | 04 | ontwerper-a (preview), met de Citolab-adapter | opgelost (nagelopen op 387cc969, 26-12): Preview toont het blok voor leerlingen, niet dat voor beoordelaars |
| 2 | H | **Insert › Instructions for a role… maakt instructies voor de beoordelaar.** Het nieuwe blok staat op Scorers en Scoring (01). Een docent die "Instructions" invoegt en daarin typt, bedoelt bijna altijd de leerling. De tekst komt dan ongemerkt niet bij de leerling. Voorstel: standaard Students en Instructions. Of een kleine keuze bij het invoegen ("For students / For scorers / …"), zoals de vraagsoort bij *New in this package*. | 01 | frontend-editor | opgelost (nagelopen op 387cc969, 26-12): het nieuwe blok is *Instructions for students* |
| 3 | H | **Zonder rol wordt `view=""` geschreven, zonder melding.** Als alle vinkjes uit staan, zegt Properties "Choose at least one.", maar de XML krijgt `view=""`. De statusbalk zegt "No problems". Volgens het informatiemodel heeft `view` een of meer rollen; de XSD laat een lege lijst toe. Het blok is dan voor niemand. Voorstel: het laatste vinkje niet uit laten gaan, of een Error in de kantlijn. De spec-analist beslist of een lege `view` ongeldig is. | log `NOROLE-XML` | qti-spec-analist, daarna frontend-properties | deels (387cc969): Properties zegt "Choose at least one." en de statusbalk "1 warning"; de XML krijgt nog `view=""` (wel XSD-geldig) |
| 4 | K | **Show as kent geen "Student".** Zolang er een blok voor scorers is, biedt *Show as* "Author (everything)" en "Scorer". Zodra beide blokken er zijn, is er alleen "Author (everything)". Een keuze "Student" ontbreekt, dus de docent kan in de editor niet zien wat de leerling krijgt. In "Scorer" staan ook de instructies voor leerlingen. | log `SHOWAS` | frontend-editor | opgelost (nagelopen op 387cc969, 26-12): *Student · before answering* |
| 5 | K | **Onder More staan nog QTI-woorden.** Identifier, Authoring label, Speech markup (SSML), Base address en "Name (starts with data-)". Ze staan ingeklapt onder More en storen het gewone pad niet. Woordenlijst regel 3 zegt wel dat QTI-namen alleen bij Show QTI names horen. | log `PROPS-BLOCK` | frontend-properties | opgelost (nagelopen op 387cc969, 26-12): onder More alleen Anchor name, Note for authors, Text direction en Attributes |

## Schermafbeeldingen

Uitsneden als WebP; alleen wat een punt bewijst.

| Nr | Wat |
|---|---|
| 01 | Net ingevoegd: het label zegt "Instructions for scorers" |
| 03 | Twee blokken en Properties in docenttaal: Shown to, Kind of instructions |
| 04 | Preview als leerling: de instructies voor leerlingen ontbreken |
