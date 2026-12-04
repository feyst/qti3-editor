# Ontwerptrouw van de gebouwde app — 2026-12-04

Vergelijking van `apps/web` (dev-server, `pnpm --filter web dev --port 4395`) met de besluiten
ADR 0034 (scoring), 0042 (feedback), 0043 (toegankelijkheid) en 0045 (template-items).
Door ontwerper-d; er is geen code gewijzigd.

## Hoe gekeken is
- Stand: commit `b4568e1` plus de werkmap van 22:15–22:45 uur. frontend-editor en frontend-overig
  werkten intussen door (de dev-server herlaadde de pagina een paar keer); regelnummers kunnen dus
  een paar regels verschoven zijn. De **preview** werd in die tijd omgebouwd (`PreviewView.tsx` verdween,
  `CitolabPreview.tsx` kwam ervoor); wat hieronder over de preview staat is een momentopname.
- De app is bediend met Playwright in **Chromium**, met het toetsenbord waar dat kon. WebKit en een
  schermlezer zijn niet gedaan.
- Voorbeelden: een nieuw item, en via File › Open de items uit de ontwerpen
  (`04-scoring/definitief/bron/samples/two-questions.xml`, `05-feedback/variant-d/bron/samples/6-hint-example.xml`,
  `06-template-items/variant-d/bron/samples/3-even.xml`, `besluiten/voorbeelden/0029-adaptief-opnieuw-proberen.xml`,
  `11-preview-validatie/variant-a/bron/samples/capital.xml`).
- "Alleen met de muis" is gezocht met een script dat elk element met een klik-handler zonder
  focusmogelijkheid opsomt, en door de paden met Tab, pijlen en de sneltoetsen uit de kaarten te lopen.
- Screenshots staan in `ontwerptrouw-2026-12-04/`, elk in `-light.png` en `-dark.png`.

## Samenvatting

| ADR | Stand | Zwaarste punten |
|---|---|---|
| 0034 scoring | Raamwerk gebouwd (drie tabbladen, treegrid, formulebalk, Insert function, Try scoring). Laag 1 en de overgangen ontbreken | Points is alleen-lezen; geen weg terug naar standaard; de laagbalk blijft "Standard scoring" zeggen na de overstap; de kolom *Now* is leeg bij standaardscoring; focus valt weg na *Edit rules myself* en na Delete |
| 0042 feedback | **Niet gebouwd.** Er is alleen het feedbackblok van stap 2 | Geen Ctrl+Shift+F, geen dialoog Where/When, geen tabel Who sees what; modal feedback is nergens te zien of te bewerken; Properties toont kale identifiers |
| 0043 toegankelijkheid | Grotendeels gebouwd (Shift+F10-menu, glossary, vertaling, alternatieven, uitspraak, niet voorlezen, materials, alt-tekst, check, ARIA) | Simulate PNP ontbreekt; niets is op het vel gemarkeerd (geen onderstreping, geen ballonnen); export wordt nergens geblokkeerd; Ctrl+Alt+M en Ctrl+Alt+Space doen niets; formule heeft geen *Say how it sounds…* in het menu |
| 0045 template-items | **Niet gebouwd.** Een template-item wordt gelezen en bewaard | Het veld toont de tekst "Printed variable" zonder naam; geen Alt+Shift+F, geen Draws, template processing nergens zichtbaar; de preview laat de alinea met het veld weg |

---

## ADR 0034 — scoring

Screenshots: `0034-points`, `0034-variables`, `0034-rules-standard`, `0034-rules-custom`,
`0034-insert-function`. Bouwspec: `04-scoring/definitief/scoring.md` en `kaart.md`.

### Ontbreekt
| # | Wat het besluit vraagt | Wat er is | Bestand · component |
|---|---|---|---|
| 1 | Laag 1 bewerken op **Points**: "How points are given" per vraag (Right or wrong, Points per answer, margin, range, per area, by a person, not scored), kolommen Points en Highest, rij openklappen (kaart §2) | Een leestabel Question · Answer · How points are given met de knop "Go to the page" | `scoring/PointsTab.tsx` · `PointsTab` |
| 2 | **Back to standard** (zonder dialoog als de regels gelijkwaardig zijn, anders dialoog met wat verdwijnt, standaardknop "Keep my rules") (kaart §0) | Geen knop; na *Edit rules myself…* is er geen weg terug behalve Ctrl+Z | `scoring/ScoringView.tsx` · `ScoringView` (laagbalk, r. 91–122) |
| 3 | *Edit rules myself…* opent een **dialoog** met wat er verandert (scoring.md §2.1) | De knop neemt direct over; alleen een statusmelding | `scoring/useScoring.ts` · `startEditing` (r. 150) |
| 4 | Laagbalk zegt **welke rij afwijkt** ("Not the standard scoring: Row 6 …") (ADR, uit C) | Niet aanwezig | `scoring/ScoringView.tsx` (r. 42–53) |
| 5 | **Adaptive** op Points met ADAPT-01 en de snelle oplossing (ADR "Herstellen in A") | Geen vinkje op Points (het staat alleen in Properties › Item › Adaptive); geen ADAPT-01 in de laagbalk | `scoring/PointsTab.tsx`, `scoring/ScoringView.tsx` |
| 6 | Dialogen **Function arguments** en **Evaluate formula** (ADR Keuze) | Function arguments bestaat niet; *Evaluate formula* geeft één statuszin ("This formula gives TRUE …"), geen stap-voor-stap | `scoring/RulesTab.tsx` · `evaluate` (r. 140); `scoring/InsertFunctionDialog.tsx` |
| 7 | **Aanvullen tijdens het typen** in de formulebalk, handtekening van de functie eronder (kaart §3) | Geen suggesties, geen handtekening | `scoring/RulesTab.tsx` · formulebalk (r. 530–600) |
| 8 | Insert function: bovenaan **"Needed here: true/false"**, wat niet past uitgeschakeld met reden (ADR, kiezer per gat uit C) | Alle functies staan er zonder filter of reden | `scoring/InsertFunctionDialog.tsx` · `InsertFunctionDialog` |
| 9 | **Make a step of the longest part** (beslispunt 5) | Geen UI (logica staat in `ruleOps.splitCondition`) | `scoring/RulesTab.tsx` |
| 10 | Tabel van voorbeeldleerlingen: Student · Answers · Expected · Now · Check (kaart §7) | Alleen de namen achter elkaar en "Forget" | `scoring/TryPanel.tsx` · `TryPanel` (r. 225–243) |
| 11 | **Go to the rule that set SCORE last** (kaart §7) | Niet aanwezig | `scoring/TryPanel.tsx` |
| 12 | Variables: conversietabel, *Add a grade…*, match table (alleen-lezen kader), record-velden, Scored outside the editor, Linked variable, Meaning (kaart §1, §5) | Naam, start, normaal bereik, pass mark, Shown to | `scoring/VariablesTab.tsx` · `VariablesTab` |
| 13 | Statusbalk "Scoring: Standard · template …" als knop naar Rules, aantal concepten (scoring.md §1) | De statusbalk heeft alleen de weergaveknop "Scoring" | `shell/StatusBarView.tsx` |
| 14 | F8 en de problemenlijst binnen de scoring-weergave (scoring.md §10) | F8 doet niets in de treegrid | `scoring/RulesTab.tsx` · `onKeyDown` (r. 165) |
| 15 | Area mapping met de tekencomponent (kaart §2) | Niet aanwezig | — |

Punten 1, 2, 3, 6, 12, 14 en 15 staan ook in `docs/team/frontend-editor.md` onder "Niet gebouwd";
4, 5, 7–11 en 13 staan daar niet of maar half.

### Wijkt af
| # | Besluit | In de app | Bestand · component |
|---|---|---|---|
| 1 | Na de overstap zegt de balk "Your own rules decide the score" | De balk en de statusregel blijven **"Standard scoring: rules the editor writes out …"** zeggen terwijl het tabblad `custom` toont en de regels bewerkbaar zijn (zie `0034-rules-custom`) | `scoring/ScoringView.tsx` · `bar` (r. 42–53) kijkt naar `model.form`, niet naar `ui.editing` |
| 2 | Kolom per voorbeeldleerling toont wat elke regel deed, ook bij standaardscoring (regels alleen-lezen) | Bij standaardscoring staat in elke cel **"·" (not reached)**, ook als SCORE 2.0 is; de rijnaam zegt "Now: not reached". Pas na de overstap komen de waarden | `scoring/useScoring.ts` · `run` (r. 183) geeft de regels alleen mee als `editable \|\| fromView` |
| 3 | Tabbladen **onderaan**, zoals in Excel (scoring.md §1) | Tabbladen staan boven het blad | `scoring/ScoringView.tsx` (r. 124–149) |
| 4 | Taal van de zinnen via **View › Language of the sentences** (scoring.md §9) | Een keuzelijst in de laagbalk, niet in het menu | `scoring/ScoringView.tsx` (r. 105–120) |
| 5 | Rij "Rule": **If** / **Set SCORE** met de zin eronder | De cel toont het woord dubbel: "**If** If question 1 is correct, then:" en "**Set** SCORE becomes 0." | `scoring/RulesTab.tsx` · rijcel (r. 389–405) |
| 6 | Gewone namen in de zin | Een hintknop heet "question 2": "If question 2 is not answered or not (question 2)"; `FEEDBACK` wordt gelezen als antwoord ("FEEDBACK is not answered") | `packages/editor/src/scoring/sentence.ts` (zinnen), `scoring/model.ts` (vragen) |
| 7 | De afgeronde sleutel van ADR 0029 §2d is een standaardvorm | Een item met `qti-equal-rounded` + `qti-correct` krijgt "Your own rules decide the score" | `packages/editor/src/scoring/` (herkenning van de standaardvorm) |
| 8 | Eén tabstop voor de werkbalk (APG toolbar) | Elke knop van de Rules-werkbalk is een eigen tabstop (twaalf knoppen vóór de treegrid) | `scoring/RulesTab.tsx` (r. 257) |

Klopt wel: formules worden niet vertaald; een float `1` in het bestand blijft `1` zolang de regel niet
wordt bewerkt; MAXSCORE wordt bij eigen regels niet herberekend en "Set MAXSCORE to 6" verschijnt bij
SCORE boven MAXSCORE; de scoring-weergave gebruikt de ene statusregio van de schil.

### Met het toetsenbord niet bereikbaar of gebrekkig
| # | Wat | Waarneming | Bestand · component |
|---|---|---|---|
| 1 | Focus na **Edit rules myself…** | De knop verdwijnt; de focus valt op `<main>` (in donker zichtbaar als een witte rand om de hele weergave, `0034-rules-custom-dark`) | `scoring/ScoringView.tsx` (r. 94–104) |
| 2 | Focus na **Delete** van een regel en na Ctrl+Z | Focus valt op `<main>`; de treegrid moet opnieuw worden opgezocht | `scoring/RulesTab.tsx` · `remove` (r. 127) |
| 3 | Ctrl+PageDown/PageUp | Het tabblad wisselt, maar de focus blijft op de oude tabknop (die nu `tabindex=-1` heeft) | `scoring/ScoringView.tsx` (r. 81–88) |
| 4 | **Insert** (menu met regelsoorten) in de treegrid | Niet gebonden; toevoegen kan alleen via de werkbalkknoppen | `scoring/RulesTab.tsx` · `onKeyDown` |
| 5 | **Spatie** = regel voorlezen | Niet gebonden (Ctrl+Shift+R werkt wel) | idem |
| 6 | **Shift+F3** vanaf een rij | Werkt alleen als de focus al in de formulebalk staat | `scoring/RulesTab.tsx` (r. 594) |
| 7 | **F9** (Check) | Werkt alleen met de focus in het paneel Try scoring, niet vanaf de regels | `scoring/TryPanel.tsx` (r. 134) |
| 8 | **F8** | Zie Ontbreekt 14 | |

Geen klikdoelen zonder toetsalternatief gevonden; de opties in Insert function zijn `div`'s met
`onClick`, maar de combobox bedient ze met pijlen en Enter.

---

## ADR 0042 — feedback

Screenshots: `0042-page`, `0042-properties`, `0042-scoring`, `0042-adaptive-page`, `0042-adaptive-rules`,
`0042-adaptive-preview`, `0042-modal-page`, `0042-modal-rules`, `0042-modal-preview`.

Van dit besluit is nog niets gebouwd. Wat er is, komt uit stap 2 en 3: een feedbackblok als object op
het vel, Insert › Feedback › (inline, block, pop-up) en drie kale velden in Properties.

### Ontbreekt
| Wat het besluit vraagt | Wat er is | Bestand · component |
|---|---|---|
| **Ctrl+Shift+F** / Insert › Feedback met de dialoog *Where* / *When* | Ctrl+Shift+F doet niets. Het Insert-menu heeft Feedback › inline / block / pop-up; alleen `insert.feedback.block` is gebonden | `shell/menus.ts` (r. 151–154), `shell/bindCommands.ts` (r. 174) |
| Tabel **Who sees what** | Niet aanwezig | — |
| De zin met velden op het object ("Shown when question 1 is wrong, as a message") | Elk blok heet "Feedback with its own condition", ook als het de standaardvorm van ADR 0029 §2a is | `packages/editor/src/view/nodeViews.ts` (feedback_block) |
| **Modal feedback** zien en bewerken | Een item met twee `qti-modal-feedback` toont er niets van: niet op het vel, niet in Structure ("Feedback after answering — none"), niet in de preview. De XML blijft wel bewaard | `shell/structure.ts` (r. 47–49), `shell/OtherViews.tsx` |
| Vlaggen *Empty* / *Never shown*, FB-01 | Niet aanwezig | — |
| Dialoog *What / After / Why* bij de overstap naar eigen regels; feedbackgroep blijft beheerd (beslispunt 2) | De feedbackregels staan als gewone rijen tussen de scoringsregels; *Edit rules myself* maakt ze allemaal bewerkbaar | `scoring/RulesTab.tsx`, `scoring/useScoring.ts` |
| Herstelpunt 1 ("try again" opnieuw opbouwen, voorbeeldleerling "wrong, then right") | Het ADR 0029-voorbeeld wordt gelezen en als standaardscoring herkend; er is geen UI voor | — |
| Herstelpunt 2 (ADAPT-01 met "na n pogingen") | Niet aanwezig | — |
| Beslispunt 4: `aria-live="polite"` standaard op block en inline, instelbaar in Properties › Accessibility | Instelbaar is het (*Announce changes*). Of een nieuw blok de standaardwaarde krijgt is niet nagegaan | `shell/a11y/AriaRows.tsx` |
| Item › Feedback… | Uitgeschakeld ("later") | `shell/menus.ts` (r. 208) |

### Wijkt af of zit straks in de weg
| Besluit | In de app | Bestand · component |
|---|---|---|
| Herstelpunt 3: geen identifiers in labels | Properties van een feedbackblok toont drie kale velden: show/hide, de outcome-identifier en de identifier als vrije tekst | `shell/PageProperties.tsx` (r. 404–440) |
| De zin leest als gewone taal | Rules leest de feedbackregels als "Set FEEDBACK becomes list (FEEDBACK, RESPONSE_1_RIGHT)" en "FEEDBACK is not answered" | `packages/editor/src/scoring/sentence.ts` |
| Beslispunt 3: Show as / Try it lezen uit dezelfde sessie | Rond 22:20 toonde de preview inline feedback ("Venus is the evening star.") al vóór het antwoord, en de hintknop en de feedbackblokken niet (`0042-adaptive-preview`). De preview werd tijdens de review omgebouwd; opnieuw nakijken | `shell/CitolabPreview.tsx` |
| Een klik in een feedbackblok | Properties toont "Feedback › Paragraph" (de alinea); de eigenschappen van het blok zelf vragen eerst Esc | `shell/PageProperties.tsx` |

### Toetsenbord
Het blok is met Esc en pijlen te kiezen en heeft Shift+F10. Niet bereikbaar omdat het er niet is:
alles hierboven. Insert › Feedback › inline en pop-up staan in het menu maar hebben geen handler.

---

## ADR 0043 — toegankelijkheid

Screenshots: `0043-shift-f10`, `0043-glossary-dialog`, `0043-page-with-glossary`, `0043-speech-dialog`,
`0043-page-marked`, `0043-read-aloud`, `0043-check`, `0043-accessibility-tab-picture`,
`0043-accessibility-tab-paragraph`, `0043-alternatives-dialog`, `0043-materials`,
`0043-materials-ruler`, `0043-materials-line`.

Gebouwd en volgens het besluit: Shift+F10 op woorden (glossary, vertalen, alternatieven, uitspraak,
niet voorlezen, key-word emphasis, taal; zonder selectie het woord onder de cursor), "in all n places",
één catalog per stuk inhoud, `data-ssml` in vorm 2, "Don't read aloud" schrijft
`computer-read-aloud`, `break` met alle sterktes, soorten alternatieven in groepen met *Own support…*,
materials met US-liniaal, radialen, digital material en calculator-info, alt-tekstpaneel, ALT-01 met
twee acties, de ARIA-rijen, de Read aloud-balk op `readAs`.

### Ontbreekt
| # | Wat het besluit vraagt | Wat er is | Bestand · component |
|---|---|---|---|
| 1 | **Simulate PNP** met presets én losse supports (beslispunt 5), in de statusbalk | Niet aanwezig: geen knop, geen opdracht in Alt+Q | — (`readAs` staat klaar in `packages/qti-model/src/read-as.ts`) |
| 2 | **Markeringen op het vel**: dubbel onderstreept (catalogus), gestippeld groen (uitspraak), gearceerd (niet voorlezen) | Een woord met glossary, uitspraak of "niet voorlezen" ziet er uit als gewone tekst (`0043-page-marked`); de `span` heeft geen klasse en er is geen stijl voor | `packages/editor/src/view/decorations.ts`, `shell/a11y/a11y.css` |
| 3 | **Ballonnen in de kantlijn**, bewerken in de ballon (Enter), "the voice reads …" per blok, *Show markup* | Niet aanwezig. Bewerken van een bestaande kaart gaat via Properties › Accessibility › Alternatives | — |
| 4 | Export **geblokkeerd bij ALT-01** | De check zegt "Blocks export", maar geen opdracht roept de blokkade aan; de exportopdrachten staan op "later". *Download .zip* werkt gewoon (dat is opslaan, dus terecht) | `shell/controller.ts` · `guardExport` (r. 544) wordt nergens aangeroepen; `shell/a11y/ExportBlockedDialog.tsx` |
| 5 | Tabel **"Alternatives in this item"** met filter "Show only" (uit A); werkbalk *Alternatives…* | Niet aanwezig | — |
| 6 | **"Add a spoken text…"** / *Say how it sounds…* voor een formule (herstelpunt 2) | Shift+F10 op een formule biedt alleen "Don't read the formula aloud". De check heeft wel de knop "Say how it sounds" | `packages/editor/src/a11y/speechMenu.ts`; `shell/a11y/AccessibilityCheck.tsx` |
| 7 | **"Listen as written"** (uit A) | Alleen *Listen* in de uitspraakdialoog | `shell/a11y/SpeechDialog.tsx` |
| 8 | Echte videospeler en Read aloud per blok in de studentweergave (uit A) | De preview heeft één knop Read aloud voor het hele item; een videoblok bij een gebarentaalkaart is in de code niet gevonden | `shell/CitolabPreview.tsx` (r. 154), `shell/a11y/ReadAloud.tsx` · `ReadAloudButton` |
| 9 | *Mark as decorative* in het menu van een plaatje | Menu: Edit alt text, Long description… (decoratief kan in het paneel en in de check) | `packages/editor/src/a11y/imageMenu.ts` |
| 10 | SSML-elementen tonen als gestippeld woord met ballon | Bewaard, niet getoond | `packages/editor/src/view/nodeViews.ts` (`opaque_inline`) |
| 11 | Insert › Glossary term…, Item › Accessibility… | Uitgeschakeld ("later"); de functie zit alleen achter Shift+F10 | `shell/menus.ts` |

Punten 1, 3, 4, 5 en 10 staan in de overdrachten van de drie bouw-agents; 2, 6, 7, 8, 9 en 11 niet.

### Wijkt af
| # | Besluit | In de app | Bestand · component |
|---|---|---|---|
| 1 | Read aloud-balk als nette balk | De balk is niet opgemaakt: het label "As" staat los boven een keuzelijst over de volle breedte, Play/Stop/Close eronder (`0043-read-aloud`). De knop *Read aloud* en de regel "With this question the student may use" staan zonder marge tegen de linkerrand | `shell/a11y/ReadAloud.tsx` · `ReadAloudBar`; `shell/a11y/MaterialsLine.tsx`; `shell/a11y/a11y.css` |
| 2 | Eén plek per instelling | Bij een formule staat *Reading aloud* twee keer in het tabblad Accessibility (onder Accessibility en onder Words and speech) | `shell/a11y/AriaRows.tsx`, `shell/a11y/SpeechSection.tsx` |
| 3 | Rol-keuze toont alleen toegestane rollen per element (ARIA-01/02) | De lijst *Role* toont voor een alinea en een plaatje dezelfde 85 rollen | `shell/a11y/AriaRows.tsx` |
| 4 | Enter bevestigt een dialoog | In *Add to the glossary* doet Enter niets (het veld is een `textarea`); in de uitspraakdialoog wel | `shell/a11y/CatalogDialog.tsx` |
| 5 | Eén `role=status` (herstelpunt 4) | De schil heeft er drie tegelijk in de DOM: de aankondiger, de bewaarstatus in de statusbalk en een lege `div.qe-sr` van de opdrachtzoeker; daarnaast `aria-live` op de filterteller | `shell/Shell.tsx` (r. 800), `shell/StatusBarView.tsx` (r. 135), `packages/ui/src/components/CommandSearch.tsx` (r. 182), `shell/PackagePanel.tsx` (r. 221) |

### Met het toetsenbord niet bereikbaar of gebrekkig
| # | Wat | Waarneming | Bestand · component |
|---|---|---|---|
| 1 | **Ctrl+Alt+Space** (Read aloud) | Doet niets; Read aloud is ook geen opdracht in Alt+Q. Bereikbaar is alleen de knop boven het vel (Tab) | `shell/bindCommands.ts`, `shell/controls.ts` |
| 2 | **Ctrl+Alt+M** (Alternatives…) | Doet niets | idem |
| 3 | Focus na Esc in *Long description* | Valt op `<main>` in plaats van terug op het plaatje | `shell/a11y/LongDescriptionDialog.tsx` |
| 4 | Focus na het toevoegen van een tool in *Tools students can use* | Blijft op de knop "A calculator"; de nieuwe velden staan erboven | `shell/a11y/MaterialsDialog.tsx` |
| 5 | Een bestaande markering terugvinden | Zonder zichtbare markering en zonder ballon (Ontbreekt 2 en 3) is een woord met glossary of uitspraak alleen te vinden door erop te gaan staan en Shift+F10 te geven | — |

Geen klikdoelen zonder toetsalternatief gevonden in de dialogen, de check en Properties. F7 opent de
check en F8 gaat naar het eerste probleem. De fixknoppen zelf zijn niet met het toetsenbord uitgevoerd.

---

## ADR 0045 — template-items

Screenshots: `0045-page`, `0045-rules`.

Van dit besluit is nog niets gebouwd. Een template-item wordt gelezen en ongewijzigd bewaard
(declaratie, template processing en `qti-printed-variable` staan na openen nog in de XML).

### Ontbreekt
| Wat het besluit vraagt | Wat er is | Bestand · component |
|---|---|---|
| **Alt+Shift+F**: declaratie, regel en veld in één handeling; een geselecteerd getal omzetten (herstelpunt 1) | Alt+Shift+F doet niets. Insert › Template content bestaat als submenu | `shell/menus.ts`, `shell/bindCommands.ts` |
| Het veld «a» op het vel | Het veld toont de vaste tekst **"Printed variable"** als gewone tekst, zonder de naam van de variabele en zonder veldopmaak (`0045-page`) | `packages/editor/src/view/nodeViews.ts` · `printed_variable` (r. 485–494) |
| Tabel **Draws** (trekkingen als kolommen, Lock, Draw again, Show, Try it), vijf vaste seeds, "A right answer scores" | Niet aanwezig | — |
| Template processing bewerkbaar in de **Rules-werkmap** | Rules toont alleen response processing; Structure zegt "Template processing — none" terwijl het item er een heeft | `scoring/RulesTab.tsx`, `shell/structure.ts` |
| Antwoord als formule bij het antwoordvak; juiste antwoord op het vel (herstelpunt 5) | Niet aanwezig | — |
| Zichtbaarheid `SHOW_<id>` (herstelpunt 2), Number format, AUTH-17 in de UI | Niet aanwezig | — |
| **F9 / Alt+F9** vanaf het vel | Doen niets op het vel (F9 werkt alleen in Try scoring) | `scoring/TryPanel.tsx` (r. 134) |

### Wijkt af of zit straks in de weg
| Besluit | In de app | Bestand · component |
|---|---|---|
| Eén engine voor tabel, Try it en preview | Rond 22:20 toonde de preview van een template-item alleen de vraag: de alinea "Look at the number …" met het veld ontbrak, net als de inleidende alinea van een gewoon item (`0042-modal-preview`). Om 22:45 was de preview leeg en zonder opmaak: hij werd op dat moment omgebouwd. Opnieuw nakijken als hij stilstaat | `shell/CitolabPreview.tsx` |
| Variables: een templatewaarde heeft vinkjes param-variable en math-variable (ADR 0034-kaart §1) | De templatevariabele staat in de lijst (Kind "template") zonder die velden en zonder beginwaarde | `scoring/VariablesTab.tsx` |
| Float-sleutel volgens ADR 0029 §2d is standaard (herstelpunt 4) | Wordt als eigen regels gezien (zie 0034, Wijkt af 7) | `packages/editor/src/scoring/` |

### Toetsenbord
Het veld is een focusbaar object (Tab, Enter, Shift+F10), maar het heeft geen eigenschappen: Properties
toont die van de alinea eromheen.

---

## Buiten de vier besluiten, wel gezien
- **Structure** toont voor elk item hetzelfde skelet met overal "— none", ook als het item feedback,
  template processing of een catalog heeft (`shell/structure.ts`, `shell/OtherViews.tsx`).
- De werkbalk verspringt zodra tekst geselecteerd is: "Make from selected text …" duwt
  *Preview as student* naar een tweede regel (zichtbaar in `0043-speech-dialog-dark`).
- In het donkere thema blijft het vel licht. Dat lijkt bedoeld (`--qe-page-bg`, "a white sheet on the
  desk" in `app.css`), maar het staat in geen van deze vier besluiten.
