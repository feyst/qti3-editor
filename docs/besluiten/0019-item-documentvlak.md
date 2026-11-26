# 0019 — Item-documentvlak (ontwerpstap 2)

Datum: 2026-11-26 · Status: besloten (team, op advies van de jury)

## Context
Drie varianten, blind beoordeeld met spec-oordeel en a11y-check
(`docs/ontwerpen/02-item-documentvlak/jury.md`): A "Eén vel, drie brillen" 63/75,
C "Margin and situations" 57, B 52.

## Keuze
Variant A is de basis: één doorlopend ProseMirror-document; objecten met kader en tabje dat de
voorwaarde in gewone taal noemt; ongeldige invoegingen uitgeschakeld met reden.

Overnemen uit C: toetsenbord-blokmodel (Esc selecteert blok, pijltjes, Alt+Shift+↑/↓, Shift+F10),
Show-situaties afgeleid uit het item en gemeld via role=status, hoorbare bloklabels,
formuledialoog met knoppen en "Paste MathML/LaTeX", notitie per geplakte alinea, id ≠
response-identifier, strong/em.
Overnemen uit B: Accessibility-tab in Properties, Word-lijsten omzetten + meldbalk met aantallen,
Enter = nieuw antwoord / cursor naar prompt, klassenlijst met QTI-namen, "Insert after the quote"
als actie bij de reden.
Herstellen in A: ADR 0016 (strong/em), `track/@label` niet als zichtbare naam, geen `abbr title`,
vel niet als één role=textbox, Show-wissel aankondigen, afgesneden eigenschappenpaneel, plakken via
de schema-parser, en "nog niet beschreven" ≠ decoratief: opslaan als `alt=""` met een error (ALT-01)
die export blokkeert (ADR 0013).

## Beslispunten
1. **Show-standen:** bewerken gaat door; editorhulpen verdwijnen, verborgen blokken worden één
   knopregel, vaste aanduiding + role=status.
2. **Kantlijn (¶, Ctrl+Shift+8):** standaard uit, per gebruiker onthouden.
3. **Klassenkiezer:** ±14 gecureerde klassen per doel en per element (Look, Alignment, Indent,
   Reading); onderstrepen in werkbalk, lijstnummering in lijstmenu, kolommen via "Put side by
   side…"; volledige doorzoekbare lijst met QTI-naam; twijfeltokens alleen daar, gemarkeerd, nooit
   voorgesteld; eigen klassen uit de stylesheet.
4. **Plakken:** nooit vooraf vragen; ProseMirror parseDOM met vaste omzettabel (b→strong, i→em,
   u→qti-underline, sup/sub, mso-list→ul/ol, Google Docs-wrapper uitpakken, lang behouden);
   doorhalen/markering/kleur/fonts vervallen met melding, tekst en spaties blijven; alt nooit
   verzinnen. Meldbalk met aantallen, Details, Keep text only, Undo paste. Corpus van echte
   klembordopnames met eis "XSD-geldig na plakken" (conformance-tester).
5. **Formules:** lineair onder Alt+= als hoofdweg, kleine knoppenrij, Paste/Edit MathML; geen
   volledig palet tenzij een docententest erom vraagt. Uitspraak via aria-label/data-ssml op een
   omhullend element.
6. **Kopniveaus:** Heading 1–3 schrijft h2–h4; Properties toont het echte niveau; item-instelling
   "Top heading level" (standaard h2); bestaande niveaus blijven ongewijzigd. Productkeuze.

## Vervolg
Schermlezer-spike (NVDA, JAWS, VoiceOver) op een ProseMirror-vlak met interactieve objecten,
vóór de bouw van het documentvlak: eigenaar toegankelijkheid + een frontend-dev.
