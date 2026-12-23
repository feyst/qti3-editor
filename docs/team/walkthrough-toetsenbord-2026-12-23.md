# Doorloop eerste gebruik met alleen het toetsenbord (23 dec 2026)

Gelopen door frontend-overig op 7a33916 + ontwerper-d (first-use), web-build (`vite --mode e2e`), Chromium,
met Playwright en uitsluitend `page.keyboard`. Per stap: actief element (rol, naam), focusring, wat de
statusregel/aria-live zegt. Schermafbeeldingen: `e2e/kb-NN.png` in de werkmap van frontend-overig
(niet ingecheckt). Regressietest: `apps/web/e2e/keyboard-first-use.spec.ts`.

Eindoordeel: de hele route is zonder muis te lopen en de focus is overal zichtbaar (2 px zwarte ring,
bij selects en invoervelden extra blauwe inset). Er is geen plek waar je vastloopt. De punten hieronder
zijn kleiner.

## Stappen

| Stap | Toets | Focus daarna | Aria-live |
| --- | --- | --- | --- |
| Start | (laden) | tegel "Item" | niets (de tegel heeft een naam) |
| Nieuw item | Enter | "Item text" (document) | "Not saved yet" |
| Vraag typen | tekst | idem | "Unsaved changes · kept for recovery" |
| Multiple choice | Alt+Q, "Multiple choice", Pijl-omlaag, Enter | invoer "Question or instruction (optional prompt)" | "Multiple choice inserted. Type the question, Enter goes to the first answer." |
| Antwoorden | Enter, tekst, Enter, tekst, Enter, tekst | "Answer A", "B", "C" | (niets nieuws, de naam van het veld zegt het) |
| Goed antwoord | 4x Shift+Tab, Spatie | knop "Mark correct, answer A" `[pressed]` | "“The Rhine” is correct. 1 correct." |
| Scoring | Ctrl+Shift+4 | tab "Points"; Tab: "How points are given for Question 1", "Points for Question 1" | geen (de weergave wisselt; zie K2) |
| Feedback | Alt+Q, "Add feedback" | dialoog "Add feedback"; Tab: radio "Under the question", "When", knop "Add feedback" | "Feedback inserted." |
| Preview | Ctrl+F2 | zie K1 | "The preview started. Answer the question and choose Submit." |
| Terug | Ctrl+Shift+1 | "Item text" | idem |
| Opslaan | Ctrl+S, naam typen, Enter | "Item text" | "Saved 14:00" |
| Opnieuw openen | Ctrl+O | pakketlijst, focus op de eerste regel | "Saved" |

## H-punten (handelen: nu gedaan of niet nodig)

- H1 Het kleine `0 differences between player and editor logged in this session.` onder de preview kleefde
  zonder marge tegen de rand van het paneel (en tegen de focusring van `main`). Gedaan: marge in
  `apps/web/src/app.css` (`.qe-preview > [data-player-log]`).
- H2 De volledige route is als regressietest vastgelegd zonder één klik:
  `apps/web/e2e/keyboard-first-use.spec.ts` (Chromium en WebKit).

## K-punten (kennisgeving; niet in mijn gebied of bewust niet gedaan)

- K1 (Preview, Shell/preview) Na Ctrl+F2 staat de focus op het `main`-gebied "Document" en niet op een knop;
  in een andere stand (met de feedback-dialoog nog open) was het "Back to editing". Eerste Tab gaat naar
  "Start again". Een schermlezer zegt "Document, main" en daarna de aria-live "The preview started."; dat is
  begrijpelijk, maar de focus zou voorspelbaar op "Back to editing" of op de eerste vraag moeten landen.
  Eigenaar: preview (frontend-editor).
- K2 (Scoring) Ctrl+Shift+4 verandert de weergave zonder aria-live-melding; de focus gaat wel logisch naar de
  tab "Points". Een melding "Scoring view" zou helpen; eigenaar: frontend-editor (weergavewissel).
- K3 (Add feedback-dialoog) De focus start in de dialoog, maar niet altijd op hetzelfde element (in de ene
  run op de dialoog zelf, in de andere op de eerste keuzelijst). Beide blijven binnen de dialoog; de naam
  "Add feedback" wordt voorgelezen. Gelijktrekken is een kleine klus voor wie de dialoogbasis beheert.
- K4 (Opslaan) De suggestie in het naamveld is nog "Untitled item"; dat is K8 van ontwerper-d (naam uit de
  titel voorstellen).
- K5 (Opnieuw openen) Het eigen pakket opent met een "Arrival report" met `Adapted (0)` open en "Nothing had to
  be adapted." ook als er niets is aangepast. Dat is het ontwerp van ADR 0051 (alleen "kept" is dicht);
  voorstel voor de ontwerper: lege lijsten standaard dicht. Niet door mij veranderd, omdat e2e's en het ontwerp
  het open verwachten.
- K6 (Aria-live) "Feedback inserted." blijft in de statusregio staan tot de volgende melding; geen probleem
  voor een schermlezer (leest alleen wijzigingen), wel voor wie de regio terugleest.
- K7 De Escape-toets na "Accepted answers" bij Short answer (popover) is hier niet doorlopen; zie handtest in
  `docs/testen.md` stap 4.

## Opgelost op 04dd3b2 (batch 29)

K1 (focus na Ctrl+F2 valt niet meer op de pagina: eerst naar de eerste bedienbare plek van de preview), K2
(melding "Scoring view" enz. bij het wisselen van weergave), K3 (Add feedback opent altijd op het eerste veld) en
K5 (lege lijsten van het aankomstverslag blijven dicht tot je ze opent). Gedekt door
`apps/web/e2e/keyboard-first-use.spec.ts`.
