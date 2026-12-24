# Doorloop eerste gebruik met een schermlezer (23 dec 2026)

frontend-overig, op a7f97cb, web-build, Chromium met Playwright. Geen echte NVDA: de toegankelijkheidsboom (`locator.ariaSnapshot()`
van `body`) is per stap gelezen zoals NVDA in bladermodus doet: kopjes, landmarks, live regions, namen en rollen van alle knoppen.
Route: Start, nieuw item, vraag typen, Multiple choice met drie antwoorden, goed antwoord, Scoring, Structure, XML,
feedback-dialoog, Preview, Save-dialoog, paklijst, opdrachtzoeker, Bestandsmenu. Per stap is ook gemeten of een zichtbare knop,
invoer of tab zonder naam is, en of een knopnaam meer dan twee keer voorkomt (geen enkele stap had dat). Regressietest:
`apps/web/e2e/screen-reader-first-use.spec.ts`.

## Wat goed is

Landmarks zijn benoemd en niet dubbel: Commands (met Skip-links), Main menu, search, toolbar "Edit and insert", tablist
"Open documents", navigation "Package", main "Document", complementary "Properties", contentinfo "Status bar", navigation "Where this
is". Kopjes lopen goed (Package, Document, Selection op 2, de onderdelen daaronder op 3). Elke knop heeft een naam; de
antwoordknoppen zeggen welk antwoord ("Mark correct, answer A", "Picture for Answer B"). Live regions: één omroeper voor het hele
scherm, één opslagstatus, één "Item 1 of 1"; de zinnen zijn zinnig ("Multiple choice inserted. Type the question, Enter goes to
the first answer.", "“The Rhine” is correct. 1 correct.", "Scoring view", "Feedback inserted.", "The preview started. Answer the
question and choose Submit.", "No problems in the XML.", "Saved 14:00"). Dialogen hebben een naam en een kop.

## H-punten (gedaan)

- H1 Preview: de keuzes van de speler (Citolab) hebben in hun shadow-DOM geen rol: een schermlezer zei "Rhine Meuse IJssel" zonder
  dat het keuzes zijn en zonder gekozen-toestand. `packages/preview-citolab/src/choice-roles.ts` zet radiogroup/group op de
  interactie (benoemd door de prompt), radio of checkbox op elke keuze en houdt `aria-checked` bij op klik, toets en antwoord.
- H2 Paklijst: de kop heette "Contents (1 line) Add files…" doordat de knop in de `h3` stond. De knop staat nu naast de kop.
- H3 Scoring: twee landmarks met dezelfde naam in elkaar (`complementary "Try scoring"` met daarin `region "Try scoring"`); de
  binnenste is een gewone `div`.
- H4 XML-weergave: het tekstveld heette "XML of Untitled item" terwijl de tab de vraag al "Which river is the longest?" noemde;
  het veld volgt nu dezelfde naam als de tab (`controller.itemNameOf`).
- H5 Statusbalk: de knop "1 to do" zegt niet wat hij doet. Hij heeft nu een omschrijving (en tooltip) "Shows them in the Problems
  panel".

## K-punten (kennisgeving)

- K1 Geen `h1` in een geopend document (alleen de Start-pagina heeft er een). Het eerste kopniveau is overal `h2`; een
  gebruiker die met `1` naar de hoofdkop springt komt niet in het document. Voorstel voor de ontwerper: de naam van het item of
  pakket als `h1`. Niet veranderd: raakt het ontwerp van alle weergaven.
- K2 De groepsnaam van een meerkeuzevraag is "Multiple choice, 3 answers. Multiple choice, 0 correct · students pick one": het
  soort staat er twee keer in. Voorstel: "Multiple choice, 3 answers, 0 correct, students pick one".
- K3 De speler zet de keuzemarkering ook als tweede focusbare `div` in zijn shadow-DOM (`tabindex=0`); met de rollen van H1 is
  het gedrag goed, maar de bibliotheek zelf is hier de eigenaar (Citolab, ADR 0003).
- K4 De omroeper (`div[status]`) behoudt zijn laatste zin ("Page view") na afloop; een schermlezer leest alleen wijzigingen,
  dus geen probleem, wel zichtbaar voor wie de regio terugleest.
- K5 Menu-titels hebben een `aria-label` en de onderstreepte eerste letter staat als losse tekst ("F" + "ile"); omdat een
  `menuitem` zijn kinderen niet toont is dit geen probleem, vermeld voor de volledigheid.

## Besluiten van de lead en wat ervan gedaan is

- K1 opgelost: een geopend document heeft een `h1` met zijn naam (dezelfde als de tab), visueel verborgen (`Shell.tsx`).
- K2 opgelost: de groepsnaam noemt het soort één keer, "Multiple choice, 3 answers, 0 correct · students pick one"
  (`frameLabel` in `packages/editor/src/view/nodeViews.ts`, met unittest).
- K3 was geen fout: de speler geeft de focus van de keuze door aan het merkteken in zijn shadow root (`delegatesFocus`), dus
  er is één tabstop per keuze (gemeten: Tab gaat van de ene keuze naar de volgende). Het merkteken op `tabindex=-1` zetten
  maakte de keuzes juist onbereikbaar met Tab; dat is teruggedraaid. Geen melding C4 nodig. De test bewaakt één tabstop per keuze.
