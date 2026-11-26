# 03 — Ontwerpproces per stap

Elke stap met een gebruikerskant (zie de stappen onderaan) doorloopt dezelfde cyclus.

## De cyclus

1. **Brief** (lead + spec-analist). Wat moet de gebruiker kunnen, welke QTI-elementen en
   -attributen vallen eronder (uit de dekkingsmatrix), welke taken zijn het gewone pad en
   welke de uitzondering.
2. **Drie varianten, onafhankelijk** (`ux-ontwerper-a/b/c`). Elke variant is een *wezenlijk
   andere* aanpak, geen kleurvariatie. Per variant:
   - een klikbaar HTML-prototype (statisch, geen productiecode) van het gewone pad;
   - een schets van waar elke geavanceerde optie uit de brief te vinden is — geen enkele
     optie mag ontbreken;
   - een korte rationale: voor wie, waarom zo, wat het opoffert.
3. **Jury** (`ux-jury`, met advies van spec-analist en toegankelijkheid). Geanonimiseerd,
   gescoord op de rubric hieronder. Mag ook adviseren om onderdelen van varianten te
   combineren.
4. **Keuze.** Het team kiest op basis van de jury en neemt ook de open beslispunten zelf
   (ADR 0001, herzien: autonoom). De ontwerper van de winnende variant werkt die af met de
   overnames uit de andere varianten.
5. **Vastleggen.** Gekozen ontwerp + rationale in `docs/ontwerpen/<stap>/`, besluit als ADR.

## Rubric (elk 1–5, gewogen)

| Criterium | Gewicht | Vraag |
|---|---|---|
| Leerbaarheid | 3× | Kan een docent zonder uitleg het gewone pad doorlopen? |
| Efficiëntie | 2× | Hoeveel handelingen kost de meest voorkomende taak? Zijn er sneltoetsen? |
| Volledigheid | 3× | Is elke QTI-optie uit de brief bereikbaar, en vindbaar? |
| Consistentie | 2× | Past het bij eerder gekozen ontwerpen en bij Word-conventies? |
| Foutpreventie | 2× | Voorkomt het ongeldige QTI en maakt het problemen zichtbaar? |
| Toegankelijkheid | 2× | Toetsenbord, schermlezer, contrast, focus — voor de editor zelf |
| Uitstraling | 1× | Rustig vakgereedschap, géén AI-/SaaS-uiterlijk (zie 01) |

## Waar mogelijk: met echte gebruikers

Een korte "hardop denken"-test met één of twee docenten op het prototype zegt meer dan de
rubric. Zie open vraag over beschikbaarheid van testgebruikers.

## Stappen die deze cyclus doorlopen

0. **Visuele richtlijn** — kleur, typografie, iconen, dichtheid, componentstijl.
1. **Applicatieschil** — venster, menu/lint, document- en projectnavigatie, panelen.
2. **Item-documentvlak** — tekst, opmaak, media, MathML, tabellen, invoegen van interacties.
3. **Interactie-editors** — per familie: keuze/volgorde/koppeling, tekst-invoer,
   grafisch, overig (slider, media, tekenen, upload, endAttempt, PCI).
4. **Scoring** — juiste antwoord, mapping, area mapping, templates én vrije response
   processing (visuele regel-editor voor de volledige expressietaal).
5. **Feedback** — modal, block, inline; koppeling aan outcomes.
6. **Template-items** — template-variabelen, template processing, printed variables.
7. **Toegankelijkheid & catalogus** — catalog-info, PNP-ondersteuning, ARIA, SSML, glossary.
8. **Toets-samensteller** — assessmentTest: testParts, secties, selectie/ordening,
   tijdslimieten, item-session-control, branching, precondities, outcome processing, test-feedback.
9. **Stimuli & companion materials** — gedeelde stimulus, rekenmachine, liniaal, etc.
10. **Pakketten & metadata** — content package, manifest, LOM/QTI-metadata, import/export.
11. **Preview & validatie** — kandidaatweergave, scoring proberen, problemenlijst.
